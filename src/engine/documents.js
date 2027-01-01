/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// DOCX, XLSX, PPTX, ODT, ODS e ODP são pacotes ZIP. Os membros sem alteração são copiados já
// comprimidos, por referência. Só o XML que guarda autoria e as mídias internas são abertos.
import { FileError, bytes, check, crc32, deflate, inflate, latin } from './core.js'
import { Sink, Source, fromBytes } from './io.js'

const XML_MAX = 128 * 1048576
const MEDIA_MAX = 256 * 1048576
const FIXED_DATE = '2000-01-01T00:00:00'

/** Lê o diretório central. Nada é descompactado aqui. */
export function readZip(src) {
  let e = src.size - 22
  for (const low = Math.max(0, src.size - 65557); e >= low && src.u32(e, true) !== 0x06054b50; ) e--
  check(e >= 0 && src.u32(e, true) === 0x06054b50)
  let count = src.u16(e + 10, true),
    size = src.u32(e + 12, true),
    p = src.u32(e + 16, true)
  if (e >= 20 && src.u32(e - 20, true) === 0x07064b50) {
    const z = src.u64(e - 12, true)
    check(src.u32(z, true) === 0x06064b50)
    count = src.u64(z + 32, true)
    size = src.u64(z + 40, true)
    p = src.u64(z + 48, true)
  }
  check(count > 0 && count <= 65535 && p + size <= e)
  const list = [],
    names = new Set()
  let total = 0
  for (let i = 0; i < count; i++) {
    check(src.u32(p, true) === 0x02014b50)
    const flags = src.u16(p + 8, true),
      method = src.u16(p + 10, true),
      n = src.u16(p + 28, true),
      extra = src.u16(p + 30, true)
    const raw = src.bytes(p + 46, n).slice()
    const name = flags & 2048 ? new TextDecoder().decode(raw) : latin(raw)
    const item = {
      name,
      raw,
      utf8: flags & 2048,
      method,
      crc: src.u32(p + 16, true),
      packed: src.u32(p + 20, true),
      size: src.u32(p + 24, true),
    }
    let at = src.u32(p + 42, true)
    // Campos de 64 bits, quando o programa de origem os usa.
    for (let q = p + 46 + n, end = q + extra; q + 4 <= end; q += 4 + src.u16(q + 2, true)) {
      if (src.u16(q, true) !== 1) continue
      let z = q + 4
      const next = () => src.u64((z += 8) - 8, true)
      if (item.size === 0xffffffff) item.size = next()
      if (item.packed === 0xffffffff) item.packed = next()
      if (at === 0xffffffff) at = next()
    }
    check(
      n > 0 &&
        !names.has(name.toLowerCase()) &&
        !/^\/|[\\:\0]|(?:^|\/)\.\.?(?:\/|$)/.test(name) &&
        src.u32(at, true) === 0x04034b50,
    )
    check(!(flags & 1), 'O documento está protegido por senha. Salve uma cópia sem senha.')
    check(method === 0 || method === 8, 'O documento usa uma compactação que não é compatível.')
    names.add(name.toLowerCase())
    item.at = at + 30 + src.u16(at + 26, true) + src.u16(at + 28, true)
    check(item.at + item.packed <= src.size && (method || item.packed === item.size))
    list.push(item)
    total += item.packed
    check(total <= src.size)
    p += 46 + n + extra + src.u16(p + 32, true)
  }
  return list
}

/** Escreve um ZIP simples, com data fixa e sem campos extras. */
function zipWriter(out) {
  const central = []
  const start = out.size
  const record = (item, crc, packed, size, method) => {
    const head = new DataView(new ArrayBuffer(26))
    head.setUint16(0, 20, true)
    head.setUint16(2, item.utf8, true)
    head.setUint16(4, method, true)
    head.setUint16(8, 33, true) // 1980-01-01
    head.setUint32(10, crc, true)
    head.setUint32(14, packed, true)
    head.setUint32(18, size, true)
    head.setUint16(22, item.raw.length, true)
    return new Uint8Array(head.buffer)
  }
  return {
    add(item, crc, packed, size, method, body) {
      const at = out.size - start
      const head = record(item, crc, packed, size, method)
      out.write(bytes('PK\x03\x04'))
      out.write(head)
      out.write(item.raw)
      body()
      central.push([head, item.raw, at])
    },
    end() {
      const from = out.size - start
      for (const [head, raw, at] of central) {
        out.write(bytes('PK\x01\x02\x14\0'))
        out.write(head)
        const tail = new DataView(new ArrayBuffer(14))
        tail.setUint32(10, at, true)
        out.write(new Uint8Array(tail.buffer))
        out.write(raw)
      }
      const end = new DataView(new ArrayBuffer(22))
      end.setUint32(0, 0x06054b50, true)
      end.setUint16(8, central.length, true)
      end.setUint16(10, central.length, true)
      end.setUint32(12, out.size - start - from, true)
      end.setUint32(16, from, true)
      out.write(new Uint8Array(end.buffer))
    },
  }
}

// ---------- XML ----------
// O texto é percorrido por marcas. O que não é alterado sai idêntico, byte a byte.
const MARKUP = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<(?:[^>"']|"[^"]*"|'[^']*')*>/g
const local = (tag) => /^<\/?(?:[\w.-]+:)?([\w.-]+)/.exec(tag)?.[1] || ''
const attr = (tag, name) => {
  const m = new RegExp('\\s(?:[\\w.-]+:)?' + name + '\\s*=\\s*("[^"]*"|\'[^\']*\')').exec(tag)
  return m && m[1].slice(1, -1)
}
const setAttr = (tag, name, value) =>
  tag.replace(
    new RegExp('(\\s(?:[\\w.-]+:)?' + name + '\\s*=\\s*)(?:"[^"]*"|\'[^\']*\')', 'g'),
    (_, head) => head + '"' + value + '"',
  )
const dropAttr = (tag, name) =>
  tag.replace(new RegExp('\\s(?:[\\w.-]+:)?' + name + '\\s*=\\s*(?:"[^"]*"|\'[^\']*\')', 'g'), '')
const mapTags = (xml, fn) =>
  xml.replace(MARKUP, (tag) => (tag[1] === '!' || tag[1] === '?' ? tag : fn(tag, local(tag))))

/** Retira elementos inteiros, com o conteúdo, quando `test` aprova a marca de abertura. */
function dropElements(xml, test) {
  let out = '',
    last = 0,
    skip = '',
    depth = 0
  for (const m of xml.matchAll(MARKUP)) {
    const tag = m[0]
    if (tag[1] === '!' || tag[1] === '?') continue
    const name = local(tag)
    if (skip) {
      if (name !== skip || tag.endsWith('/>')) continue
      depth += tag[1] === '/' ? -1 : 1
      if (depth) continue
      skip = ''
      last = m.index + tag.length
    } else if (tag[1] !== '/' && test(name, tag)) {
      out += xml.slice(last, m.index)
      last = m.index + tag.length
      if (tag.endsWith('/>')) continue
      skip = name
      depth = 1
    }
  }
  check(!skip)
  return out + xml.slice(last)
}
/** Troca o texto de elementos simples, como <dc:creator>Nome</dc:creator>. `name` aceita regex. */
const setText = (xml, name, fn) =>
  xml.replace(
    new RegExp('(<' + name + '(?:\\s[^<>]*)?>)([^<]*)(?=</)', 'g'),
    (_, open, text) => open + fn(text, open),
  )

// ---------- Regras por formato ----------
const KINDS = {
  'word/': ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  'xl/': ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  'ppt/': ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
}
// Propriedades, etiquetas da organização, histórico de coautoria e lista de pessoas.
const DROP = /^docProps\/|^docMetadata\/|^ppt\/(?:changesInfos\/|revisionInfo\.xml$)|^word\/people\.xml$/i
// Planilhas podem ter centenas de MB de células: só é aberto o XML que tem alguma regra.
const EDIT =
  /\.rels$|^\[Content_Types\]\.xml$|^META-INF\/manifest\.xml$|^word\/.*\.xml$|^xl\/(?:workbook\.xml|comments|persons\/|threadedComments\/|revisions\/|drawings\/)|^ppt\/(?:commentAuthors|authors|comments\/|slides\/|notesSlides\/|slideLayouts\/|slideMasters\/)|(?:^|\/)(?:content|styles|settings)\.xml$|\.(?:svg|vml)$/
const NESTED =
  /\.(?:jpe?g|png|gif|bmp|tiff?|webp|heic|heif|avif|mp4|mov|m4v|m4a|mp3|docx|xlsx|pptx|odt|ods|odp|pdf)$|\/embeddings\/[^/]+\.bin$/i

export async function documentType(src) {
  const items = readZip(src)
  const mime = items.find((i) => i.name === 'mimetype')
  if (mime) {
    const type = latin(await open(src, mime, 256))
    const m = /^application\/vnd\.oasis\.opendocument\.(text|spreadsheet|presentation)$/.exec(type)
    if (m) return { items, odf: true, type, ext: { text: 'odt', spreadsheet: 'ods', presentation: 'odp' }[m[1]] }
  }
  const dir = Object.keys(KINDS).find((d) => items.some((i) => i.name.startsWith(d)))
  check(
    dir && items.some((i) => i.name === '[Content_Types].xml') && items.some((i) => i.name === '_rels/.rels'),
    'Este pacote não é um documento DOCX, XLSX, PPTX, ODT, ODS ou ODP.',
  )
  return { items, odf: false, ext: KINDS[dir][0], type: KINDS[dir][1] }
}

async function open(src, item, max) {
  check(item.size <= max, 'O documento tem uma parte interna grande demais para ser revisada.')
  const raw = src.bytes(item.at, item.packed)
  const data = item.method ? await inflate(raw, 'deflate-raw', max) : raw
  check(data.length === item.size && crc32(data) === item.crc)
  return data
}

export async function office(src, out, ctx, clean) {
  const { items, odf } = await documentType(src)
  const { found, notes } = ctx
  check(
    !items.some((i) => /_xmlsignatures\/|documentsignatures\.xml|macrosignatures\.xml/i.test(i.name)),
    'O documento tem assinatura digital. Limpar invalidaria a assinatura.',
  )
  check(
    !items.some((i) => /vbaProject\.bin$/i.test(i.name)),
    'O documento contém macros. Salve uma cópia sem macros antes de limpar.',
  )

  // Cada pessoa vira "Autor 1", "Autor 2"… para manter a conversa legível nos comentários.
  const people = new Map()
  const person = (name) => {
    if (!name || /^Autor \d+$/.test(name)) return name
    if (!people.has(name)) people.set(name, 'Autor ' + (people.size + 1))
    found.add('author')
    return people.get(name)
  }
  /** Troca o "Nome:" que o Excel grava no começo do comentário. */
  const signature = (t) => {
    const end = Math.max(0, t.indexOf(':'))
    const name = t.slice(0, end).trim()
    return people.has(name) ? people.get(name) + t.slice(end) : t
  }
  const initials = (value) => {
    if (!value || value === 'A') return value
    found.add('author')
    return 'A'
  }
  const gone = new Set()
  const drop = (name, code) => {
    gone.add(name)
    if (code) found.add(code)
  }
  for (const { name } of items) {
    if (odf) {
      if (/(?:^|\/)meta\.xml$/i.test(name)) drop(name, 'props')
      else if (/^Thumbnails\//i.test(name)) drop(name, 'thumb')
      // Versões antigas guardadas dentro do próprio documento, com autor e data.
      else if (/^Versions\/|^VersionList\.xml$/i.test(name)) drop(name, 'history')
    } else if (DROP.test(name))
      drop(name, /thumbnail/i.test(name) ? 'thumb' : /^doc/i.test(name) ? 'props' : 'history')
  }
  /** XML como texto. UTF-16 volta como UTF-8; outra codificação fica sem revisão e gera aviso. */
  const text = (data) => {
    const wide = data[0] + data[1] === 509 && (data[0] === 255 ? 'utf-16le' : data[0] === 254 && 'utf-16be')
    try {
      const xml = new TextDecoder(wide || 'utf-8', { fatal: true, ignoreBOM: true }).decode(data)
      return wide ? xml.slice(1).replace(/^(<\?xml[^>]*?)\s+encoding=(["'])[^"']*\2/, '$1') : xml
    } catch {
      return null
    }
  }
  if (items.some((i) => i.name === 'xl/connections.xml'))
    notes.add('Há conexões com fontes de dados externas. O endereço delas continua no documento.')
  if (!odf)
    // Partes do SharePoint guardam nomes, e-mails e campos internos da organização.
    for (const item of items) {
      const m = /^customXml\/item(\d+)\.xml$/.exec(item.name)
      if (!m || item.size > 4194304) continue
      if (!/schemas\.microsoft\.com\/(?:office\/2006\/metadata|sharepoint)/.test(latin(await open(src, item, 4194304))))
        continue
      drop(item.name, 'props')
      drop('customXml/itemProps' + m[1] + '.xml')
      drop('customXml/_rels/item' + m[1] + '.xml.rels')
    }

  const resolve = (from, target) => {
    if (target.startsWith('/')) return target.slice(1)
    const path = from.replace(/_rels\/[^/]*$/, '').split('/').slice(0, -1)
    for (const step of target.split('/')) step === '..' ? path.pop() : step !== '.' && path.push(step)
    return path.join('/')
  }

  const rules = (name, xml) => {
    if (/\.rels$/.test(name))
      return dropElements(xml, (n, tag) => {
        if (n !== 'Relationship') return false
        const target = attr(tag, 'Target') || ''
        if (/\/attachedTemplate$/.test(attr(tag, 'Type') || '')) {
          found.add('software')
          return true
        }
        if (attr(tag, 'TargetMode') === 'External') {
          if (/^file:|^[a-z]:|^\\\\/i.test(target))
            notes.add('Há vínculos para outros arquivos. O caminho deles continua no documento.')
          return false
        }
        return gone.has(resolve(name, target))
      })
    if (/\.svg$/.test(name)) return svgRules(xml)
    if (/\.vml$/.test(name)) return mapTags(xml, paths)
    if (name === '[Content_Types].xml')
      return dropElements(xml, (n, tag) => n === 'Override' && gone.has((attr(tag, 'PartName') || '').slice(1)))
    if (name === 'META-INF/manifest.xml') {
      check(!/encryption-data/.test(xml), 'O documento está protegido por senha. Salve uma cópia sem senha.')
      return dropElements(xml, (n, tag) => {
        const path = attr(tag, 'full-path') || ''
        return n === 'file-entry' && (gone.has(path) || /^Thumbnails\//i.test(path))
      })
    }
    if (odf) return odfRules(name, xml)
    if (/^word\/.*\.xml$/.test(name)) return wordRules(name, xml)
    if (/^xl\/.*\.xml$/.test(name)) return sheetRules(name, xml)
    if (/^ppt\/.*\.xml$/.test(name)) return slideRules(name, xml)
    return xml
  }

  /** Desenhos SVG guardam nome do arquivo, pasta de exportação e autor. */
  function svgRules(xml) {
    const clean = mapTags(
      dropElements(xml, (n) => n === 'metadata' || n === 'namedview'),
      (tag) => dropAttr(dropAttr(tag, 'docname'), 'export-filename'),
    )
    if (clean !== xml) found.add('text')
    return clean
  }
  function wordRules(name, xml) {
    xml = mapTags(xml, (tag, n) => {
      if (tag.includes(':rsid')) tag = tag.replace(/\s[\w.-]+:rsid\w*="[^"]*"/g, '')
      if (tag.includes(':author=')) {
        tag = setAttr(tag, 'author', person(attr(tag, 'author')))
        tag = dropAttr(dropAttr(tag, 'date'), 'dateUtc')
        if (attr(tag, 'initials')) tag = setAttr(tag, 'initials', initials(attr(tag, 'initials')))
      } else if (tag.includes(':dateUtc=')) tag = dropAttr(tag, 'dateUtc')
      // Nome original da foto inserida e caminhos gravados como descrição.
      if (n === 'cNvPr' && tag.startsWith('<pic:') && attr(tag, 'name') !== 'Imagem') {
        found.add('text')
        tag = setAttr(tag, 'name', 'Imagem')
      }
      return paths(tag, n)
    })
    if (/^word\/settings\.xml$/.test(name)) {
      if (/<w:rsids>/.test(xml)) found.add('history')
      xml = dropElements(xml, (n) => n === 'rsids' || n === 'docId' || n === 'attachedTemplate')
    }
    return xml
  }
  function sheetRules(name, xml) {
    if (name === 'xl/workbook.xml') {
      if (/absPath\s/.test(xml)) found.add('author')
      xml = dropElements(xml, (n) => n === 'absPath' || n === 'revisionPtr')
      return mapTags(xml, (tag, n) => (n === 'fileSharing' ? names(tag) : tag))
    }
    if (/^xl\/comments[^/]*\.xml$|^xl\/comments\//.test(name)) {
      xml = setText(xml, '(?:\\w+:)?author', person)
      // O Excel repete o nome da pessoa no início do balão.
      return setText(xml, '(?:\\w+:)?t', signature)
    }
    if (/^xl\/persons\//.test(name))
      return mapTags(xml, (tag, n) => {
        if (n !== 'person') return tag
        tag = setAttr(tag, 'displayName', person(attr(tag, 'displayName')))
        return setAttr(setAttr(tag, 'userId', ''), 'providerId', 'None')
      })
    if (/^xl\/threadedComments\//.test(name))
      return mapTags(xml, (tag) => (attr(tag, 'dT') ? setAttr(tag, 'dT', FIXED_DATE + '.00') : tag))
    if (/^xl\/revisions\//.test(name)) return mapTags(xml, names)
    if (/^xl\/drawings\//.test(name)) return mapTags(xml, paths)
    return xml
  }
  function slideRules(name, xml) {
    if (/^ppt\/(?:commentAuthors|authors)\.xml$/.test(name))
      return mapTags(xml, (tag, n) => {
        if (n !== 'cmAuthor' && n !== 'author') return tag
        tag = setAttr(tag, 'name', person(attr(tag, 'name')))
        tag = setAttr(tag, 'initials', initials(attr(tag, 'initials')))
        return setAttr(setAttr(tag, 'userId', ''), 'providerId', 'None')
      })
    if (/^ppt\/comments\//.test(name))
      return mapTags(xml, (tag) =>
        setAttr(dropAttr(tag, 'dt'), 'created', FIXED_DATE + '.000'),
      )
    return /^ppt\/(?:slides|notesSlides|slideLayouts|slideMasters)\//.test(name) ? mapTags(xml, paths) : xml
  }
  function odfRules(name, xml) {
    if (/(?:^|\/)settings\.xml$/.test(name))
      return setText(xml, 'config:config-item', (value, open) => {
        if (!/config:name="(?:Printer(?:Name|Setup)|CurrentDatabase\w+|Rsid(?:Root)?)"/.test(open)) return value
        if (value && /PrinterName/.test(open)) found.add('device')
        return /Rsid/.test(open) ? '0' : ''
      })
    if (!/(?:^|\/)(?:content|styles)\.xml$/.test(name)) return xml
    if (xml.includes(':rsid') || xml.includes('paragraph-rsid'))
      xml = mapTags(xml, (tag) => tag.replace(/\s[\w.-]+:(?:paragraph-)?rsid="[^"]*"/g, ''))
    xml = setText(xml, 'svg:(?:title|desc)', (value) => {
      if (!automatic(value)) return value
      found.add('text')
      return ''
    })
    if (/<dc:creator>/.test(xml)) {
      xml = setText(xml, 'dc:creator', person)
      xml = setText(xml, 'dc:date', () => FIXED_DATE)
      xml = setText(xml, '[\\w-]+:(?:creator|sender)-initials', initials)
      xml = setText(xml, 'text:(?:p|span)', signature)
    }
    return xml
  }
  const names = (tag) => (attr(tag, 'userName') ? setAttr(tag, 'userName', person(attr(tag, 'userName'))) : tag)
  // Descrição automática com o caminho ou o nome original do arquivo.
  const automatic = (value) =>
    /^(?:[a-z]:[\\/]|\\\\|file:)|^[^\s\\/]+\.(?:jpe?g|png|gif|bmp|tiff?|webp|hei[cf])$/i.test(value || '')
  const paths = (tag, n) => {
    // Desenhos antigos (VML) guardam o nome original da imagem no título.
    if (n === 'imagedata' && attr(tag, 'title')) {
      found.add('text')
      return setAttr(tag, 'title', '')
    }
    if (n !== 'cNvPr' && n !== 'docPr') return tag
    if (!automatic(attr(tag, 'descr'))) return tag
    found.add('text')
    return setAttr(tag, 'descr', '')
  }

  /** Configuração da impressora no Windows: apaga o nome do equipamento e os dados do driver. */
  const printer = (data) => {
    const view = new DataView(data.buffer, data.byteOffset, data.length)
    const size = data.length > 72 ? view.getUint16(68, true) : 0
    if (size < 72 || size > data.length) return null
    if (size === data.length && data.subarray(0, 64).every((b) => !b)) return null
    const copy = data.slice(0, size)
    copy.fill(0, 0, 64)
    copy[70] = copy[71] = 0
    found.add('device')
    return copy
  }

  const zip = zipWriter(out)
  // O OpenDocument exige que o tipo venha primeiro e sem compressão.
  if (odf) items.sort((a, b) => (b.name === 'mimetype') - (a.name === 'mimetype'))
  let failed = 0
  for (const item of items) {
    if (gone.has(item.name)) continue
    const raw = () =>
      zip.add(item, item.crc, item.packed, item.size, item.method, () => out.copy(src, item.at, item.packed))
    if (item.name === 'mimetype' && odf) {
      const data = (await open(src, item, 256)).slice()
      zip.add(item, item.crc, data.length, data.length, 0, () => out.write(data))
      continue
    }
    if (/\.(?:xml|rels|svg|vml)$/i.test(item.name)) {
      if (!EDIT.test(item.name)) {
        raw()
        continue
      }
      const data = await open(src, item, XML_MAX)
      const xml = text(data)
      if (xml !== null) {
        const edited = rules(item.name, xml)
        if (edited !== xml) {
          const plain = new TextEncoder().encode(edited)
          const packed = await deflate(plain, 'deflate-raw')
          zip.add(item, crc32(plain), packed.length, plain.length, 8, () => out.write(packed))
          continue
        }
      } else failed++
    } else if (/^xl\/printerSettings\/.*\.bin$/i.test(item.name) && item.size < 1048576) {
      const data = printer(await open(src, item, 1048576))
      if (data) {
        zip.add(item, crc32(data), data.length, data.length, 0, () => out.write(data))
        continue
      }
    } else if (NESTED.test(item.name) && item.size > 0 && ctx.depth < 3) {
      const sub = new Sink()
      const mark = { found: new Set(), notes: new Set(), depth: ctx.depth + 1 }
      try {
        // Membro sem compressão: a limpeza lê direto do arquivo original.
        const inner = item.method
          ? new Source(fromBytes(await open(src, item, MEDIA_MAX)))
          : src.sub(item.at, item.packed)
        await clean(inner, sub, mark)
      } catch (e) {
        if (!(e instanceof FileError)) throw e
        failed++
        mark.found.clear()
      }
      if (mark.found.size) {
        for (const code of mark.found) found.add(code)
        const view = new Source(sub.origin())
        let crc = 0
        for (let p = 0; p < view.size; p += 1048576)
          crc = crc32(view.bytes(p, Math.min(1048576, view.size - p)), crc)
        zip.add(item, crc, sub.size, sub.size, 0, () => out.append(sub))
        continue
      }
    }
    raw()
  }
  zip.end()
  if (failed)
    notes.add(
      failed === 1
        ? 'Uma parte interna do documento não pôde ser revisada.'
        : failed + ' partes internas do documento não puderam ser revisadas.',
    )
}
