/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// JPEG, PNG, WebP, GIF, BMP, TIFF e JPEG 2000. Os pixels nunca são recomprimidos.
// Cada função recebe a origem, a cópia em montagem e o contexto { found, notes }.
import { bytes, check, crc32 } from './core.js'
import { isMinimal, orientationExif, readExif, readText } from './meta.js'

const be16 = (n) => [n >> 8, n & 255]
const be32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const le32 = (n) => be32(n).reverse()

export function jpeg(src, out, { found }) {
  check(src.u16(0) === 0xffd8)
  out.copy(src, 0, 2)
  let frame = false,
    scans = 0,
    jfif = false,
    rotated = false,
    p = 2
  while (p < src.size) {
    if (src.at(p) !== 255) {
      // Lixo entre segmentos: os decodificadores ignoram, a cópia não leva.
      const next = src.indexOf(255, p)
      found.add('tail')
      if (next < 0) break
      p = next
    }
    let q = p + 1
    while (q < src.size && src.at(q) === 255) q++
    if (q >= src.size) break
    const m = src.at(q++)
    if (m === 217) {
      check(frame && scans)
      out.write(Uint8Array.of(255, 217))
      if (q < src.size) found.add('tail')
      return
    }
    if (m < 192 || (m >= 208 && m <= 215)) {
      p = q
      continue
    }
    check(m !== 216)
    const len = src.u16(q),
      end = q + len,
      body = q + 2
    check(len >= 2 && end <= src.size)
    const id = src.tag(body, Math.min(12, len - 2))
    if (m === 224 && id.startsWith('JFIF\0') && len >= 16) {
      // Mantém a densidade de impressão e descarta a miniatura.
      if (!jfif) {
        const head = src.bytes(body, 12).slice()
        out.write(Uint8Array.of(255, 224, 0, 16, ...head, 0, 0))
      }
      if (jfif || src.u16(body + 12)) found.add('thumb')
      jfif = true
    } else if (m === 225 && id.startsWith('Exif\0')) {
      const exif = src.sub(body + 6, len - 8)
      if (!rotated && isMinimal(exif)) out.copy(src, p, end - p)
      else {
        const n = readExif(exif, found)
        if (n > 1 && !rotated)
          out.write(Uint8Array.of(255, 225, 0, 34, ...bytes('Exif\0\0'), ...orientationExif(n)))
      }
      rotated = true
    } else if (m === 225) readText(src.sub(body, len - 2), found)
    else if (m === 237) found.add('author')
    else if (m === 235 && id.startsWith('JP')) found.add('c2pa')
    else if (m === 254) found.add('text')
    else if (m === 226 && id.startsWith('ICC_PROFILE\0')) out.copy(src, p, end - p)
    else if (m === 238 && id.startsWith('Adobe') && len === 14) out.copy(src, p, end - p)
    else if (m >= 224 && m <= 239) found.add(id.startsWith('MPF\0') ? 'thumb' : 'other')
    else {
      if (m >= 192 && m <= 207 && m !== 196 && m !== 200 && m !== 204) {
        check(len >= 8 && src.u16(body + 3) > 0, 'A imagem não tem dimensões válidas.')
        frame = true
      }
      let stop = end
      if (m === 218) {
        check(frame)
        scans++
        // Avança até o próximo marcador real, inclusive entre varreduras progressivas.
        for (;;) {
          stop = src.indexOf(255, stop)
          if (stop < 0 || stop + 1 >= src.size) {
            stop = src.size
            break
          }
          const n = src.at(stop + 1)
          if (n === 0 || (n >= 208 && n <= 215)) stop += 2
          else if (n === 255) stop++
          else break
        }
      }
      out.copy(src, p, stop - p)
      p = stop
      continue
    }
    p = end
  }
  // Fotos sem a marca de fim abrem normalmente; a cópia sai com a marca.
  check(frame && scans)
  out.write(Uint8Array.of(255, 217))
}

const PNG_KEEP = new Set(
  'IHDR PLTE IDAT IEND tRNS acTL fcTL fdAT cHRM gAMA sRGB iCCP cICP mDCV cLLI sBIT bKGD pHYs'.split(' '),
)
function pngText(src, found) {
  const key = src.tag(0, Math.min(src.size, 80)).split('\0')[0]
  if (/exif|iptc|xmp/i.test(key)) readText(src, found)
  else if (/author|copyright/i.test(key)) found.add('author')
  else if (/software/i.test(key)) found.add('software')
  else if (/time|date/i.test(key)) found.add('date')
  else found.add('text')
}
export function png(src, out, { found }) {
  check(src.tag(0, 8) === '\x89PNG\r\n\x1a\n')
  out.copy(src, 0, 8)
  let data = false
  for (let p = 8; ; ) {
    const n = src.u32(p),
      name = src.tag(p + 4),
      end = p + 12 + n
    check(end <= src.size)
    if (p === 8) {
      check(
        name === 'IHDR' && n === 13 && crc32(src.bytes(p + 4, 17)) === src.u32(end - 4),
        'O cabeçalho do PNG está danificado.',
      )
      check(src.u32(p + 8) && src.u32(p + 12), 'A imagem não tem dimensões válidas.')
    }
    if (PNG_KEEP.has(name)) {
      out.copy(src, p, end - p)
      if (name === 'IDAT') data = true
    } else if (name === 'eXIf') {
      const exif = src.sub(p + 8, n)
      if (isMinimal(exif)) out.copy(src, p, end - p)
      else {
        const turn = readExif(exif, found)
        if (turn > 1) {
          const body = Uint8Array.of(...bytes('eXIf'), ...orientationExif(turn))
          out.write(Uint8Array.of(...be32(26), ...body, ...be32(crc32(body))))
        }
      }
    } else {
      check(name.charCodeAt(0) & 32, 'O PNG usa um recurso que ainda não é compatível.')
      if (/^(?:tEXt|zTXt|iTXt)$/.test(name)) pngText(src.sub(p + 8, n), found)
      else found.add({ tIME: 'date', caBX: 'c2pa' }[name] || 'other')
    }
    p = end
    if (name !== 'IEND') continue
    check(data)
    if (p < src.size) found.add('tail')
    return
  }
}

export function webp(src, out, { found }) {
  check(src.tag(0) === 'RIFF' && src.tag(8) === 'WEBP')
  const limit = Math.min(src.size, src.u32(4, true) + 8)
  const keep = [] // bytes prontos ou [início, bytes disponíveis, tamanho com preenchimento]
  let total = 4,
    pixels = false,
    flags = null,
    turn = 1
  const add = (item, size) => {
    keep.push(item)
    total += size
  }
  const block = (p, n, end) => {
    const size = 8 + n + (n & 1)
    add([p, Math.min(size, end - p), size], size)
  }
  // Serve para o arquivo e para os blocos internos de cada quadro animado.
  const walk = (p, end, visit) => {
    while (p + 8 <= end) {
      const n = src.u32(p + 4, true)
      check(p + 8 + n <= end)
      visit(src.tag(p), p, n)
      p += 8 + n + (n & 1)
    }
  }
  walk(12, limit, (name, p, n) => {
    if (name === 'VP8X') {
      check(n === 10)
      flags = src.bytes(p, 18).slice()
      add(flags, 18)
    } else if (name === 'ANMF') {
      pixels = true
      const head = src.bytes(p, 24).slice()
      add(head, 24)
      const before = total
      walk(p + 24, p + 8 + n, (sub, q, m) => {
        if (['ALPH', 'VP8 ', 'VP8L'].includes(sub)) block(q, m, p + 8 + n)
        else found.add('other')
      })
      head.set(le32(16 + total - before), 4)
    } else if (['VP8 ', 'VP8L', 'ALPH', 'ANIM', 'ICCP'].includes(name)) {
      if (name.startsWith('VP8')) pixels = true
      block(p, n, limit)
    } else if (name === 'EXIF') {
      const skip = src.tag(p + 8, Math.min(6, n)) === 'Exif\0\0' ? 6 : 0
      const exif = src.sub(p + 8 + skip, n - skip)
      turn = isMinimal(exif) ? exif.at(18) : readExif(exif, found)
    } else if (name === 'XMP ') readText(src.sub(p + 8, n), found)
    else found.add(name === 'C2PA' ? 'c2pa' : 'other')
  })
  check(pixels)
  if (limit < src.size) found.add('tail')
  if (flags) {
    flags[8] = (flags[8] & ~12) | (turn > 1 ? 8 : 0)
    if (turn > 1) add(Uint8Array.of(...bytes('EXIF'), ...le32(26), ...orientationExif(turn)), 34)
  }
  out.write(Uint8Array.of(...bytes('RIFF'), ...le32(total), ...bytes('WEBP')))
  for (const item of keep) {
    if (item instanceof Uint8Array) out.write(item)
    else {
      out.copy(src, item[0], item[1])
      out.zeros(item[2] - item[1])
    }
  }
}

/** JPEG 2000, comum em PDF digitalizado. Saem as caixas de texto e de dados próprios. */
export function jp2(src, out, { found }) {
  // Imagem sem caixas em volta: não há onde guardar textos.
  if (src.u16(0) === 0xff4f) return out.copy(src, 0, src.size)
  for (let p = 0; p < src.size; ) {
    const short = src.u32(p)
    const size = short === 1 ? src.u64(p + 8) : short || src.size - p
    check(size >= 8 && p + size <= src.size)
    if (/^(?:xml |uuid|uinf)$/.test(src.tag(p + 4))) readText(src.sub(p + 8, size - 8), found)
    else out.copy(src, p, size)
    p += size
  }
}

export function gif(src, out, { found }) {
  check(/^GIF8[79]a$/.test(src.tag(0, 6)))
  const palette = (b) => (b & 128 ? 3 * (2 << (b & 7)) : 0)
  let p = 13 + palette(src.at(10)),
    frames = 0
  out.copy(src, 0, p)
  while (p < src.size) {
    const start = p,
      type = src.at(p++)
    if (type === 59) {
      check(frames)
      out.copy(src, start, 1)
      if (p < src.size) found.add('tail')
      return
    }
    // Zeros soltos entre blocos: os decodificadores ignoram.
    if (type === 0) continue
    let keep = true
    if (type === 44) {
      p += 9 + palette(src.at(p + 8)) + 1
      frames++
    } else {
      check(type === 33)
      const label = src.at(p++)
      const app = label === 255 ? src.tag(p + 1, 11) : ''
      keep = label === 249 || label === 1 || app === 'NETSCAPE2.0' || app === 'ANIMEXTS1.0'
      if (!keep) found.add(label === 254 ? 'text' : app.startsWith('XMP') ? 'software' : 'other')
    }
    for (let n; (n = src.at(p++)); ) p += n
    check(p <= src.size)
    if (keep) out.copy(src, start, p - start)
  }
  // GIF sem o byte final: comum em arquivos cortados na última imagem.
  check(frames)
  out.write(Uint8Array.of(59))
}

export function bmp(src, out, { found }) {
  check(src.tag(0, 2) === 'BM')
  const dib = src.u32(14, true)
  check([12, 40, 52, 56, 108, 124].includes(dib), 'Esta variante de BMP não é compatível. Exporte para PNG.')
  const core = dib === 12
  const width = core ? src.u16(18, true) : src.u32(18, true) | 0
  const height = Math.abs(core ? src.u16(20, true) : src.u32(22, true) | 0)
  const bits = src.u16(core ? 24 : 28, true)
  const mode = core ? 0 : src.u32(30, true)
  check(width > 0 && height > 0 && [1, 2, 4, 8, 16, 24, 32].includes(bits) && mode <= 6)
  const masks = dib === 40 ? { 3: 12, 6: 16 }[mode] || 0 : 0
  const colors = (core ? 0 : src.u32(46, true)) || (bits <= 8 ? 1 << bits : 0)
  const head = 14 + dib + masks + colors * (core ? 3 : 4)
  const raw = mode === 0 || mode === 3 || mode === 6
  const size = raw ? 4 * Math.ceil((width * bits) / 32) * height : src.u32(34, true)
  const from = src.u32(10, true)
  check(size > 0 && from >= head && from + size <= src.size)
  const top = src.bytes(0, head).slice()
  const put = (p, n) => top.set(le32(n), p)
  put(2, head + size)
  if (src.u32(6, true)) found.add('other')
  put(6, 0)
  put(10, head)
  if (dib === 124 && src.u32(14 + 112, true)) {
    // Perfil de cor vinculado ou embutido fora da área de pixels.
    put(14 + 56, 0x73524742)
    put(14 + 112, 0)
    put(14 + 116, 0)
    found.add('other')
  }
  if (from > head || from + size < src.size) found.add('tail')
  out.write(top)
  out.copy(src, from, size)
}

const UNIT = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4, 0, 0, 8, 8, 8]
// Só entra o que descreve como desenhar a página.
const TIFF_KEEP = new Set([
  254, 255, 256, 257, 258, 259, 262, 263, 264, 265, 266, 273, 274, 277, 278, 279, 280, 281, 282, 283,
  284, 286, 287, 290, 291, 292, 293, 296, 297, 301, 317, 318, 319, 320, 321, 322, 323, 324, 325, 326,
  327, 328, 332, 334, 336, 338, 339, 340, 341, 347, 529, 530, 531, 532, 34675,
])
const TIFF_FOUND = {
  270: 'text',
  271: 'device',
  272: 'device',
  305: 'software',
  306: 'date',
  315: 'author',
  316: 'device',
  330: 'thumb',
  33432: 'author',
  33550: 'gps',
  33723: 'author',
  33922: 'gps',
  34264: 'gps',
  34665: 'device',
  34735: 'gps',
  34853: 'gps',
  37724: 'history',
}
const BLOCKS = { 273: 279, 324: 325 }

export function tiff(src, out, { found, notes }) {
  const le = src.tag(0, 2) === 'II'
  const big = src.u16(2, le) === 43
  check((le || src.tag(0, 2) === 'MM') && (big ? src.u16(4, le) === 8 : src.u16(2, le) === 42))
  const word = (p) => (big ? src.u64(p, le) : src.u32(p, le))
  const step = big ? 20 : 12
  const number = (type, p) =>
    type === 3 ? src.u16(p, le) : type === 4 || type === 13 ? src.u32(p, le) : type >= 16 ? src.u64(p, le) : src.at(p)
  const list = (f) => Array.from({ length: f.n }, (_, i) => number(f.type, f.pos + i * UNIT[f.type]))

  const pages = [],
    seen = new Set()
  for (let at = word(big ? 8 : 4); at; ) {
    check(!seen.has(at) && pages.length < 65536)
    seen.add(at)
    const count = big ? src.u64(at, le) : src.u16(at, le)
    const first = at + (big ? 8 : 2)
    check(count > 0 && count <= 4096)
    const fields = new Map()
    for (let i = 0; i < count; i++) {
      const p = first + i * step
      const tag = src.u16(p, le),
        type = src.u16(p + 2, le),
        n = word(p + 4)
      check(tag !== 50706, 'Este arquivo é um RAW DNG. Exporte para TIFF ou JPEG antes de limpar.')
      if (!TIFF_KEEP.has(tag)) {
        if (tag !== 700) found.add(TIFF_FOUND[tag] || 'other')
        if (tag === 700) readText(src.sub(word(p + (big ? 12 : 8)), Math.min(n, src.size)), found)
        if (tag === 37724) notes.add('As camadas do Photoshop não acompanham a cópia.')
        continue
      }
      const unit = UNIT[type] || 0
      const size = n * unit,
        slot = p + (big ? 12 : 8)
      check(unit && n > 0)
      const pos = size <= (big ? 8 : 4) ? slot : word(slot)
      check(pos + size <= src.size)
      fields.set(tag, { type, n, pos, size })
    }
    check(fields.has(256) && fields.has(257) && list(fields.get(256))[0] && list(fields.get(257))[0])
    check(
      !fields.has(259) || list(fields.get(259))[0] !== 6,
      'Este TIFF usa uma compressão JPEG antiga. Exporte novamente antes de limpar.',
    )
    pages.push(fields)
    at = word(first + count * step)
  }
  check(pages.length)

  const u16 = (n) => (le ? be16(n).reverse() : be16(n))
  const u32 = (n) => (le ? le32(n) : be32(n))
  const pad = () => out.size & 1 && out.zeros(1)
  out.write(Uint8Array.of(...bytes(le ? 'II' : 'MM'), ...u16(42), ...u32(8)))
  let budget = src.size
  pages.forEach((fields, index) => {
    // Planeja a página: diretório, valores longos e, por fim, os blocos de imagem.
    const values = new Map()
    const moves = []
    for (const [offTag, sizeTag] of Object.entries(BLOCKS)) {
      const off = fields.get(+offTag)
      if (!off) continue
      check(fields.has(sizeTag), 'O TIFF não informa o tamanho dos blocos da imagem.')
      const starts = list(off),
        sizes = list(fields.get(sizeTag))
      check(starts.length === sizes.length)
      values.set(+offTag, starts)
      values.set(sizeTag, sizes)
      moves.push([starts, sizes])
    }
    check(moves.length)
    const tags = [...fields.keys()].sort((a, b) => a - b)
    const long = (f) => values.has(f) || fields.get(f).type >= 16
    const sizeOf = (t) => (long(t) ? fields.get(t).n * 4 : fields.get(t).size)
    const start = out.size
    let cursor = start + 2 + tags.length * 12 + 4
    const place = new Map()
    for (const t of tags) {
      const size = sizeOf(t)
      if (size <= 4) continue
      place.set(t, cursor)
      cursor += size + (size & 1)
    }
    // Blocos vizinhos no original continuam vizinhos: a cópia usa poucas fatias.
    const runs = []
    for (const [starts, sizes] of moves) {
      let run = null
      const known = new Map()
      for (let i = 0; i < starts.length; i++) {
        const from = starts[i],
          size = sizes[i]
        if (!size) {
          starts[i] = 0
          continue
        }
        check(from + size <= src.size)
        const key = from + ':' + size
        if (known.has(key)) {
          starts[i] = known.get(key)
          continue
        }
        if (!run || run.from + run.size !== from) {
          cursor += cursor & 1
          runs.push((run = { from, size: 0, at: cursor }))
        }
        starts[i] = run.at + run.size
        known.set(key, starts[i])
        run.size += size
        cursor += size
        budget -= size
        check(budget >= 0)
      }
    }
    cursor += cursor & 1
    const next = index + 1 < pages.length ? cursor : 0
    check(cursor < 4294967296)

    const inline = (data) => [...data, 0, 0, 0, 0].slice(0, 4)
    const numbers = (t) => (values.get(t) || list(fields.get(t))).flatMap(u32)
    const dir = [...u16(tags.length)]
    for (const t of tags) {
      const f = fields.get(t)
      dir.push(...u16(t), ...u16(long(t) ? 4 : f.type), ...u32(f.n))
      if (place.has(t)) dir.push(...u32(place.get(t)))
      else dir.push(...inline(long(t) ? numbers(t) : src.bytes(f.pos, f.size)))
    }
    dir.push(...u32(next))
    out.write(Uint8Array.from(dir))
    for (const t of tags) {
      if (!place.has(t)) continue
      if (long(t)) out.write(Uint8Array.from(numbers(t)))
      else out.copy(src, fields.get(t).pos, fields.get(t).size)
      pad()
    }
    for (const run of runs) {
      pad()
      check(out.size === run.at)
      out.copy(src, run.from, run.size)
    }
    pad()
  })
}
