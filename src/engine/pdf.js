/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// PDF sem biblioteca externa. O motor segue as referências a partir do catálogo atual e copia só
// os objetos alcançados, sem renumerar. Páginas, fontes e imagens vão por referência ao original.
import { FileError, bytes, check, deflate, inflate, latin } from './core.js'
import { Sink, Source, fromBytes } from './io.js'

const MEDIA_MAX = 256 * 1048576

class Broken extends Error {}
const SPACE = new Uint8Array(256)
for (const c of [0, 9, 10, 12, 13, 32]) SPACE[c] = 1
const STOP = new Uint8Array(256)
for (const c of '()<>[]{}/%') STOP[c.charCodeAt(0)] = 1

const MARKUP = new Set(
  'Text FreeText Line Square Circle Polygon PolyLine Highlight Underline Squiggly StrikeOut Stamp Caret Ink Popup FileAttachment Sound Movie Redact'.split(
    ' ',
  ),
)

/** Lê um valor PDF e devolve um nó com as posições, sem copiar o conteúdo. */
function parse(src, p, depth = 0) {
  check(depth < 256)
  p = skip(src, p)
  const c = at(src, p)
  if (c === 47) {
    const e = word(src, p + 1)
    return { t: 'name', s: p, e, v: src.tag(p + 1, e - p - 1).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) }
  }
  if (c === 60 && at(src, p + 1) === 60) {
    const node = { t: 'dict', s: p, e: 0, k: [] }
    for (p += 2; ; ) {
      p = skip(src, p)
      if (at(src, p) === 62) {
        if (at(src, p + 1) !== 62) throw new Broken()
        node.e = p + 2
        return node
      }
      const key = parse(src, p, depth + 1)
      if (key.t !== 'name') throw new Broken()
      const v = parse(src, key.e, depth + 1)
      node.k.push({ name: key.v, s: key.s, v })
      p = v.e
    }
  }
  if (c === 91) {
    const node = { t: 'list', s: p, e: 0, k: [] }
    for (p++; ; ) {
      p = skip(src, p)
      if (at(src, p) === 93) {
        node.e = p + 1
        return node
      }
      const v = parse(src, p, depth + 1)
      node.k.push(v)
      p = v.e
    }
  }
  if (c === 40) {
    let q = p + 1
    for (let open = 1; open; q++) {
      const b = at(src, q)
      if (b < 0) throw new Broken()
      if (b === 92) q++
      else if (b === 40) open++
      else if (b === 41) open--
    }
    return { t: 'text', s: p, e: q }
  }
  if (c === 60) {
    const e = src.indexOf(62, p)
    if (e < 0) throw new Broken()
    return { t: 'text', s: p, e: e + 1 }
  }
  const e = word(src, p)
  if (e === p) throw new Broken()
  const v = src.tag(p, Math.min(e - p, 64))
  if (/^\d+$/.test(v)) {
    // Referência indireta: "12 0 R".
    const g = skip(src, e)
    const ge = word(src, g)
    if (ge > g && ge - g < 6 && /^\d+$/.test(src.tag(g, ge - g))) {
      const r = skip(src, ge)
      if (at(src, r) === 82 && word(src, r) === r + 1) return { t: 'ref', s: p, e: r + 1, n: +v }
    }
  }
  return { t: 'atom', s: p, e, v }
}
const at = (src, p) => (p < src.size ? src.at(p) : -1)
function skip(src, p) {
  for (;;) {
    const c = at(src, p)
    if (c >= 0 && SPACE[c]) p++
    else if (c === 37) while (at(src, p) >= 0 && at(src, p) !== 10 && at(src, p) !== 13) p++
    else return p
  }
}
function word(src, p) {
  for (let c; (c = at(src, p)) >= 0 && !SPACE[c] && !STOP[c]; ) p++
  return p
}
const get = (dict, name) => dict.k.find((k) => k.name === name)?.v
const nameOf = (node) => (node?.t === 'name' ? node.v : '')

// Nomes curtos que alguns geradores usam.
const FILTERS = { DCT: 'DCTDecode', A85: 'ASCII85Decode', AHx: 'ASCIIHexDecode', Fl: 'FlateDecode' }
/** Bytes escritos como texto, em base 85. */
function ascii85(data) {
  let zeros = 0
  for (const b of data) if (b === 122) zeros++
  const out = new Uint8Array(Math.ceil(data.length * 0.8) + zeros * 4 + 4)
  let p = 0,
    n = 0,
    word = 0
  const flush = (count) => {
    check(word < 4294967296)
    for (let i = 0, unit = 16777216; i < count; i++, unit /= 256) out[p++] = Math.floor(word / unit) % 256
    n = word = 0
  }
  for (const b of data) {
    if (b === 126) break
    if (SPACE[b]) continue
    if (b === 122 && !n) p += 4
    else {
      check(b > 32 && b < 118)
      word = word * 85 + b - 33
      if (++n === 5) flush(4)
    }
  }
  if (n > 1) {
    const count = n - 1
    for (; n < 5; n++) word = word * 85 + 84
    flush(count)
  }
  return out.subarray(0, p)
}
/** Bytes escritos como texto, em hexadecimal. */
function asciiHex(data) {
  const digits = latin(data).split('>')[0].replace(/[^0-9a-f]/gi, '')
  return Uint8Array.from({ length: Math.ceil(digits.length / 2) }, (_, i) => parseInt(digits.slice(i * 2, i * 2 + 2).padEnd(2, '0'), 16))
}

function unpredict(data, columns) {
  const row = columns + 1
  const out = new Uint8Array(Math.floor(data.length / row) * columns)
  for (let r = 0, i = 0; i + row <= data.length; r++, i += row) {
    const kind = data[i],
      o = r * columns
    for (let c = 0; c < columns; c++) {
      const a = c ? out[o + c - 1] : 0,
        b = r ? out[o + c - columns] : 0,
        d = c && r ? out[o + c - columns - 1] : 0
      let add = 0
      if (kind === 1) add = a
      else if (kind === 2) add = b
      else if (kind === 3) add = (a + b) >> 1
      else if (kind === 4) {
        const t = a + b - d,
          x = Math.abs(t - a),
          y = Math.abs(t - b),
          z = Math.abs(t - d)
        add = x <= y && x <= z ? a : y <= z ? b : d
      }
      out[o + c] = data[i + 1 + c] + add
    }
  }
  return out
}

export async function pdf(src, out, ctx, clean) {
  const { found, notes } = ctx
  const intro = src.tag(0, Math.min(1024, src.size)).indexOf('%PDF-')
  check(intro >= 0)
  const doc = src.sub(intro, src.size - intro)
  if (intro) found.add('tail')

  let table = new Map() // número → [1, posição] ou [2, contêiner, índice]
  let root = null
  let info = null
  let boxes = new Map()
  let held = 0

  // ---------- Leitura da estrutura ----------
  const number = async (node) => {
    if (node?.t === 'ref') node = await fetch(node.n)
    return node?.t === 'atom' ? Number(node.v) : NaN
  }
  const fetch = async (n) => {
    const entry = table.get(n)
    if (!entry) return null
    if (entry[0] === 1) return object(n, entry[1]).node
    const { inner, index } = await locate(n, entry)
    return parse(inner.src, inner.list[index][1])
  }
  /** Lê "n g obj" e o valor que vem em seguida. */
  function object(num, p) {
    const s = skip(doc, p)
    const a = word(doc, s),
      g = skip(doc, a),
      b = word(doc, g),
      o = skip(doc, b)
    if (!/^\d+$/.test(doc.tag(s, Math.min(a - s, 11))) || doc.tag(o, Math.min(3, doc.size - o)) !== 'obj')
      throw new Broken()
    const n = Number(doc.tag(s, a - s))
    if (num !== null && n !== num) throw new Broken()
    const node = parse(doc, o + 3)
    return { n, g: Number(doc.tag(g, b - g)), s, node }
  }
  /** Limites dos dados de um fluxo, com correção quando /Length está errado. */
  async function stream(node) {
    let p = skip(doc, node.e)
    if (doc.tag(p, Math.min(6, doc.size - p)) !== 'stream') return null
    p += 6
    if (at(doc, p) === 13) p++
    if (at(doc, p) === 10) p++
    let size = await number(get(node, 'Length'))
    let end = p + size
    let q = Number.isInteger(size) && size >= 0 && end <= doc.size ? skipBlank(end) : -1
    let exact = true
    if (q < 0 || doc.tag(q, Math.min(9, doc.size - q)) !== 'endstream') {
      exact = false
      for (q = p; ; q++) {
        q = doc.indexOf(101, q)
        if (q < 0 || q + 9 > doc.size) throw new Broken()
        if (doc.at(q + 1) === 110 && doc.tag(q, 9) === 'endstream') break
      }
      end = q
      if (at(doc, end - 1) === 10) end--
      if (at(doc, end - 1) === 13) end--
      size = Math.max(0, end - p)
    }
    return { at: p, size, after: q + 9, exact }
  }
  const skipBlank = (p) => {
    while (at(doc, p) >= 0 && SPACE[at(doc, p)]) p++
    return p
  }
  async function decode(node, data) {
    const raw = doc.bytes(data.at, data.size)
    let filter = get(node, 'Filter'),
      parms = get(node, 'DecodeParms') || get(node, 'DP')
    if (filter?.t === 'list') {
      check(filter.k.length < 2)
      filter = filter.k[0]
      if (parms?.t === 'list') parms = parms.k[0]
    }
    if (!filter) return raw
    check(nameOf(filter) === 'FlateDecode', 'O PDF usa uma compactação interna que não é compatível.')
    const plain = await inflate(raw, 'deflate', 512 * 1048576)
    if (parms?.t !== 'dict' || !(Number(get(parms, 'Predictor')?.v) >= 10)) return plain
    return unpredict(plain, Number(get(parms, 'Columns')?.v) || 1)
  }

  function trailer(node, queue) {
    check(!get(node, 'Encrypt'), 'O PDF está protegido por senha. Salve uma cópia sem senha.')
    if (root === null && get(node, 'Root')?.t === 'ref') root = get(node, 'Root').n
    info ||= get(node, 'Info')
    for (const key of ['XRefStm', 'Prev']) {
      const v = get(node, key)
      if (v?.t === 'atom') key === 'XRefStm' ? queue.unshift(+v.v) : queue.push(+v.v)
    }
  }
  async function index() {
    const from = Math.max(0, doc.size - 4096)
    const tail = doc.tag(from, doc.size - from)
    const mark = tail.lastIndexOf('startxref')
    const start = Number(/^startxref[\s\0]+(\d+)/.exec(tail.slice(mark))?.[1])
    if (mark < 0 || !Number.isInteger(start)) throw new Broken()
    const queue = [start],
      seen = new Set()
    let free = []
    const first = (n, entry) => table.has(n) || table.set(n, entry)
    while (queue.length) {
      const place = queue.shift()
      if (seen.has(place)) continue
      seen.add(place)
      if (!(place < doc.size)) throw new Broken()
      let p = skip(doc, place)
      if (doc.tag(p, 4) !== 'xref') {
        for (const n of free) first(n, null)
        free = []
        const { node } = object(null, p)
        const data = node.t === 'dict' && (await stream(node))
        if (!data) throw new Broken()
        const rows = await decode(node, data)
        const w = get(node, 'W')?.k?.map((k) => +k.v)
        if (w?.length !== 3 || w.some((n) => !(n >= 0 && n <= 8))) throw new Broken()
        const ranges = get(node, 'Index')?.k?.map((k) => +k.v) || [0, +get(node, 'Size')?.v]
        let i = 0
        const field = (n, value) => {
          if (n) for (value = 0; n--; ) value = value * 256 + rows[i++]
          return value
        }
        for (let r = 0; r < ranges.length; r += 2)
          for (let n = ranges[r], end = n + ranges[r + 1]; n < end && i + w[0] + w[1] + w[2] <= rows.length; n++) {
            const type = field(w[0], 1),
              a = field(w[1], 0),
              b = field(w[2], 0)
            first(n, type === 1 ? [1, a] : type === 2 ? [2, a, b] : null)
          }
        trailer(node, queue)
        continue
      }
      for (p += 4; ; ) {
        p = skip(doc, p)
        if (at(doc, p) === 116) break
        const int = () => {
          p = skip(doc, p)
          const e = word(doc, p)
          const v = Number(doc.tag(p, Math.min(e - p, 20)))
          if (e === p || !Number.isInteger(v)) throw new Broken()
          p = e
          return v
        }
        let n = int()
        const count = int()
        for (let i = 0; i < count; i++, n++) {
          const pos = int(),
            gen = int()
          p = skip(doc, p)
          const kind = at(doc, p++)
          // Erro comum: tabela que começa em 1 com o registro do objeto zero.
          if (!i && n === 1 && kind === 102 && gen === 65535) n = 0
          if (kind === 110 && pos) first(n, [1, pos])
          else if (n) free.push(n)
        }
      }
      const node = parse(doc, p + 7)
      if (node.t !== 'dict') throw new Broken()
      const before = queue.length
      trailer(node, queue)
      // Objetos marcados como livres podem estar descritos no fluxo complementar.
      if (queue.length === before || !get(node, 'XRefStm')) {
        for (const n of free) first(n, null)
        free = []
      }
    }
    if (root === null || !table.get(root)) throw new Broken()
  }

  /** Índice ausente ou errado: localiza os objetos pela varredura do arquivo. */
  async function rebuild() {
    if (ctx.again) throw new FileError('A cópia do PDF não passou na conferência.')
    table = new Map()
    boxes = new Map()
    root = null
    const queue = []
    const size = 1048576
    const roots = []
    for (let p = 0; p < doc.size; p += size) {
      const from = Math.max(0, p - 40)
      const text = doc.tag(from, Math.min(size + p - from, doc.size - from))
      for (const m of text.matchAll(/(?:^|[^\d])(\d{1,10})[\s\0]+\d{1,5}[\s\0]+obj(?![a-z])|trailer/g)) {
        const place = from + m.index
        if (m[1]) table.set(+m[1], [1, place + m[0].indexOf(m[1])])
        else roots.push(place + 7)
      }
    }
    for (const p of roots.reverse()) {
      try {
        const node = parse(doc, p)
        if (node.t === 'dict') trailer(node, queue)
      } catch (e) {
        if (e instanceof FileError) throw e
      }
    }
    let catalog = null
    for (const [n, entry] of [...table].sort((a, b) => a[1][1] - b[1][1])) {
      let node
      try {
        node = object(n, entry[1]).node
      } catch {
        table.delete(n)
        continue
      }
      if (node.t !== 'dict') continue
      const type = nameOf(get(node, 'Type'))
      if (type === 'Catalog') catalog = n
      else if (type === 'XRef') trailer(node, queue)
      else if (type === 'ObjStm')
        try {
          const { list } = await container(n)
          list.forEach(([num], i) => {
            if (table.get(num)?.[0] !== 1) table.set(num, [2, n, i])
          })
        } catch {
          // Um contêiner ilegível não impede a leitura dos demais.
        }
    }
    if (root === null || !table.get(root)) root = catalog
    check(root !== null)
  }

  /** Abre um contêiner de objetos comprimidos. Mantém até 64 MiB abertos. */
  async function container(n) {
    let inner = boxes.get(n)
    if (inner) return inner
    const entry = table.get(n)
    if (entry?.[0] !== 1) throw new Broken()
    const { node } = object(n, entry[1])
    const data = node.t === 'dict' && (await stream(node))
    if (!data) throw new Broken()
    const plain = await decode(node, data)
    const count = await number(get(node, 'N')),
      first = await number(get(node, 'First'))
    const head = latin(plain.subarray(0, first)).trim().split(/[\s\0]+/).map(Number)
    if (!(first <= plain.length) || head.length < count * 2) throw new Broken()
    const list = Array.from({ length: count }, (_, i) => [head[i * 2], first + head[i * 2 + 1]])
    inner = { src: new Source(fromBytes(plain)), list, size: plain.length }
    held += inner.size
    for (const [key, old] of boxes) {
      if (held <= 67108864) break
      boxes.delete(key)
      held -= old.size
    }
    boxes.set(n, inner)
    return inner
  }
  async function locate(num, entry) {
    const inner = await container(entry[1])
    let index = entry[2]
    if (inner.list[index]?.[0] !== num) index = inner.list.findIndex((k) => k[0] === num)
    if (index < 0) throw new Broken()
    return { inner, index }
  }

  // ---------- Limpeza ----------
  let pages = 0
  /** Marca os trechos que saem e reúne as referências do que fica. */
  function review(node, cuts, refs) {
    if (node.t === 'ref') refs.push(node.n)
    else if (node.t === 'list') for (const k of node.k) review(k, cuts, refs)
    else if (node.t === 'dict') {
      const type = nameOf(get(node, 'Type')),
        sub = nameOf(get(node, 'Subtype'))
      check(
        type !== 'Sig' && !get(node, 'ByteRange'),
        'O PDF tem assinatura digital. Limpar invalidaria a assinatura.',
      )
      if (type === 'Page') pages++
      if (type === 'EmbeddedFile' || get(node, 'EmbeddedFiles'))
        notes.add('O PDF tem arquivos anexados. Eles seguem na cópia sem revisão.')
      const comment = MARKUP.has(sub) && !!get(node, 'Rect')
      for (const { name, s, v } of node.k) {
        let code = null
        if (name === 'Metadata' && v.t !== 'atom') code = 'props'
        else if (name === 'PieceInfo' || name === 'SpiderInfo') code = 'software'
        else if (name === 'CreatorInfo') code = 'software'
        else if (name === 'Thumb' && type === 'Page') code = 'thumb'
        else if (name === 'LastModified' || name === 'ModDate' || name === 'CreationDate') code = 'date'
        else if (comment && name === 'T') code = 'author'
        else if (comment && (name === 'M' || name === 'NM')) code = 'date'
        if (code) {
          found.add(code)
          cuts.push([s, v.e, ''])
        } else review(v, cuts, refs)
      }
    }
  }

  const direct = [] // objetos comuns: { n, g, s, e, cuts, data, sink }
  const packed = [] // objetos de contêineres, já limpos: [número, bytes]
  async function walk() {
    pages = 0
    direct.length = packed.length = 0
    const seen = new Set()
    let wave = [root]
    while (wave.length) {
      const list = []
      for (const n of wave) {
        if (seen.has(n)) continue
        seen.add(n)
        const entry = table.get(n)
        if (!entry) continue
        const base = entry[0] === 1 ? entry[1] : (table.get(entry[1])?.[1] ?? 0) + entry[2] / 65536
        list.push([base, n, entry])
      }
      // Ler em ordem de posição evita idas e voltas no disco.
      list.sort((a, b) => a[0] - b[0])
      wave = []
      for (const [, n, entry] of list) {
        const cuts = [],
          refs = []
        if (entry[0] === 2) {
          const { inner, index } = await locate(n, entry)
          const node = parse(inner.src, inner.list[index][1])
          review(node, cuts, refs)
          packed.push([n, trim(inner.src, node.s, node.e, cuts)])
        } else {
          const { g, s, node } = object(n, entry[1])
          review(node, cuts, refs)
          const data = node.t === 'dict' ? await stream(node) : null
          const item = { n, g, s, e: node.e, cuts, data, sink: null }
          if (data) {
            const length = get(node, 'Length')
            if (nameOf(get(node, 'Subtype')) === 'Image' && data.size) item.sink = await photo(node, data, cuts)
            if (item.sink || !data.exact) {
              const size = ' ' + (item.sink ? item.sink.size : data.size)
              if (length) cuts.push([length.s, length.e, size])
              else cuts.push([node.e - 2, node.e - 2, '/Length' + size])
            }
          }
          // Inclui "endobj" e a quebra de linha: objetos vizinhos viram um único trecho.
          let p = skipBlank(data ? data.after : node.e)
          item.closed = doc.tag(p, Math.min(6, doc.size - p)) === 'endobj'
          if (item.closed) {
            p += 6
            if (at(doc, p) === 13) p++
            if (at(doc, p) === 10) p++
            item.e = p
          } else if (data) item.e = data.after
          direct.push(item)
        }
        wave.push(...refs)
      }
    }
    if (!pages) throw new Broken()
  }
  /** Fotos dentro do PDF mantêm o EXIF original, inclusive GPS. Algumas vêm escritas como texto. */
  async function photo(node, data, cuts) {
    const real = async (n) => (n?.t === 'ref' ? await fetch(n.n) : n)
    const filter = await real(get(node, 'Filter'))
    const kinds = []
    for (const k of filter?.t === 'list' ? filter.k : [filter]) kinds.push(nameOf(await real(k)))
    const chain = kinds.map((k) => FILTERS[k] || k)
    const last = chain.pop()
    if (last !== 'DCTDecode' && last !== 'JPXDecode') return null
    const sink = new Sink()
    const mark = { found: new Set(), notes: new Set(), depth: ctx.depth + 1 }
    let image = doc.sub(data.at, data.size)
    try {
      if (chain.length) {
        check(data.size <= MEDIA_MAX)
        let raw = image.bytes(0, image.size)
        for (const kind of chain) {
          check(/^(?:ASCII85|ASCIIHex|Flate)Decode$/.test(kind))
          raw = kind === 'FlateDecode' ? await inflate(raw, 'deflate', MEDIA_MAX) : kind === 'ASCII85Decode' ? ascii85(raw) : asciiHex(raw)
        }
        image = new Source(fromBytes(raw))
      }
      await clean(image, sink, mark)
    } catch (e) {
      if (!(e instanceof FileError)) throw e
      // Só avisa quando a imagem ilegível tem mesmo cara de carregar metadados.
      if (chain.length || /Exif\0|ns\.adobe\.com|Photoshop 3/.test(latin(image.bytes(0, Math.min(image.size, 65536)))))
        notes.add('Uma imagem do PDF não pôde ser revisada por dentro.')
      return null
    }
    if (!mark.found.size) return null
    for (const code of mark.found) found.add(code)
    if (chain.length) {
      // A foto limpa é gravada direto, sem as camadas de texto.
      const place = get(node, 'Filter')
      const parms = get(node, 'DecodeParms') || get(node, 'DP')
      cuts.push([place.s, place.e, '/' + last])
      if (parms?.t === 'list' && parms.k.length) {
        const own = parms.k.at(-1)
        cuts.push([parms.s, own.s, ' '], [own.e, parms.e, ''])
      } else if (parms?.t === 'ref') cuts.push([parms.s, parms.e, ' null'])
    }
    return sink
  }
  function trim(from, s, e, cuts) {
    if (!cuts.length) return from.bytes(s, e - s).slice()
    const sink = new Sink()
    copy(sink, from, s, e, cuts)
    return new Source(sink.origin()).bytes(0, sink.size)
  }
  function copy(sink, from, s, e, cuts) {
    cuts.sort((a, b) => a[0] - b[0])
    for (const [a, b, text] of cuts) {
      sink.copy(from, s, a - s)
      if (text) sink.write(bytes(text))
      s = b
    }
    sink.copy(from, s, e - s)
  }

  try {
    await index()
    await walk()
  } catch (e) {
    if (!(e instanceof Broken)) throw e
    await rebuild()
    try {
      await walk()
    } catch (again) {
      if (again instanceof Broken) check(false)
      throw again
    }
  }
  if (info) await describe()

  /** O dicionário Info não vai para a cópia. Serve só para dizer o que havia nele. */
  async function describe() {
    const kinds = { Author: 'author', Creator: 'software', Producer: 'software', CreationDate: 'date', ModDate: 'date' }
    let any = false
    try {
      const node = info.t === 'ref' ? await fetch(info.n) : info
      for (const { name } of node?.k || []) {
        found.add(kinds[name] || 'text')
        any = true
      }
    } catch {
      // Info ilegível também é descartado.
    }
    if (!any) found.add('props')
  }

  // ---------- Gravação ----------
  const line = /^%PDF-\d\.\d/.exec(doc.tag(0, 8))?.[0] || '%PDF-1.7'
  const start = out.size
  out.write(bytes(line + '\n%\xe2\xe3\xcf\xd3\n'))
  const places = new Map()
  direct.sort((a, b) => a.s - b.s)
  for (const item of direct) {
    places.set(item.n, [1, out.size - start, item.g])
    if (item.sink) {
      copy(out, doc, item.s, item.data.at, item.cuts)
      out.append(item.sink)
      out.write(bytes('\nendstream\nendobj\n'))
    } else {
      copy(out, doc, item.s, item.e, item.cuts)
      if (!item.closed) out.write(bytes('\nendobj\n'))
    }
  }
  let next = root
  for (const d of direct) next = Math.max(next, d.n)
  for (const k of packed) next = Math.max(next, k[0])
  next++
  for (let i = 0; i < packed.length; i += 200) {
    const group = packed.slice(i, i + 200)
    let head = '',
      size = 0
    group.forEach(([n, data], index) => {
      head += n + ' ' + size + ' '
      size += data.length + 1
      places.set(n, [2, next, index])
    })
    const body = new Uint8Array(head.length + size).fill(10)
    body.set(bytes(head))
    let p = head.length
    for (const [, data] of group) {
      body.set(data, p)
      p += data.length + 1
    }
    const zipped = await deflate(body, 'deflate')
    places.set(next, [1, out.size - start, 0])
    out.write(
      bytes(
        `${next} 0 obj\n<</Type/ObjStm/N ${group.length}/First ${head.length}/Filter/FlateDecode/Length ${zipped.length}>>\nstream\n`,
      ),
    )
    out.write(zipped)
    out.write(bytes('\nendstream\nendobj\n'))
    next++
  }
  const xref = out.size - start
  if (packed.length) {
    // Índice em fluxo, exigido quando há objetos em contêineres.
    places.set(next, [1, xref, 0])
    const rows = new Uint8Array((next + 1) * 8)
    let last = [0, 0, 0, 0, 0, 0, 0]
    for (let n = 0; n <= next; n++) {
      const [kind, a, b] = places.get(n) || [0, 0, n ? 0 : 65535]
      const row = [kind, a >>> 24, (a >>> 16) & 255, (a >>> 8) & 255, a & 255, b >> 8, b & 255]
      rows[n * 8] = 2
      for (let i = 0; i < 7; i++) rows[n * 8 + 1 + i] = row[i] - last[i]
      last = row
    }
    const zipped = await deflate(rows, 'deflate')
    out.write(
      bytes(
        `${next} 0 obj\n<</Type/XRef/Size ${next + 1}/W[1 4 2]/Root ${root} ${places.get(root)[0] === 1 ? places.get(root)[2] : 0} R/Filter/FlateDecode/DecodeParms<</Predictor 12/Columns 7>>/Length ${zipped.length}>>\nstream\n`,
      ),
    )
    out.write(zipped)
    out.write(bytes('\nendstream\nendobj\n'))
  } else {
    let text = `xref\n0 ${next}\n0000000000 65535 f \n`
    for (let n = 1; n < next; n++) {
      const place = places.get(n)
      text += place
        ? String(place[1]).padStart(10, '0') + ' ' + String(place[2]).padStart(5, '0') + ' n \n'
        : '0000000000 65535 f \n'
      if (text.length > 1 << 20) {
        out.write(bytes(text))
        text = ''
      }
    }
    out.write(bytes(text + `trailer\n<</Size ${next}/Root ${root} ${places.get(root)[2]} R>>\n`))
  }
  out.write(bytes(`startxref\n${xref}\n%%EOF\n`))
  return pages
}
