/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// HEIC, HEIF, AVIF, MP4, MOV, M4V e M4A usam a mesma estrutura de caixas (ISO BMFF).
// As posições internas são absolutas, então a limpeza troca caixas por espaço livre do mesmo
// tamanho: nada muda de lugar e o conteúdo de imagem e som é copiado por referência.
import { bytes, check } from './core.js'
import { readExif, readText } from './meta.js'

const FREE = bytes('free')
const TOP = new Set('ftyp styp moov moof mdat meta sidx ssix mfra pdin'.split(' '))
const MOOV = new Set('mvhd trak mvex iods pssh'.split(' '))
const PICTURE = new Set('hdlr pitm iinf iloc iref iprp idat grpl dinf ipro free skip'.split(' '))
// Propriedades da foto que só descrevem: título e etiquetas, texto alternativo e datas.
const NOTES = { udes: 'text', altt: 'text', crtt: 'date', mdft: 'date' }
const TRAK = new Set('tkhd tref trgr edts mdia tapt load matt clip'.split(' '))

function box(src, p, end) {
  check(p + 8 <= end)
  let size = src.u32(p),
    head = 8
  if (size === 1) {
    size = src.u64(p + 8)
    head = 16
  } else if (size === 0) size = end - p
  check(size >= head && p + size <= end)
  return { type: src.tag(p + 4), start: p, data: p + head, end: p + size }
}
function boxes(src, p, end) {
  const list = []
  while (p + 8 <= end) {
    const b = box(src, p, end)
    list.push(b)
    p = b.end
  }
  return list
}
const DATA_TRACK = new Set(['meta', 'tmcd', 'fdsc', 'priv'])
// Exige um número com casas decimais para não confundir com uma legenda que cite "GPS".
const COORDS = /(?:GPS|HOME|lat\w*|lon\w*)\W{0,4}(?:[NSEW]\W{0,3})?-?\d{1,3}\.\d{3,}/i

const child = (src, b, type, skip = 0) =>
  boxes(src, b.data + skip, b.end).find((k) => k.type === type)

export function iso(src, out, { found, notes }) {
  const edits = [] // { at, data } ou { at, zero }
  const blank = (at, end) => end > at && edits.push({ at, zero: end - at })
  const used = (at, end) => {
    for (let p = at; p < end; p++) if (src.at(p)) return true
    return false
  }
  // Apaga um trecho pequeno somente quando há algo nele.
  const erase = (at, end, code) => {
    if (!used(at, end)) return
    blank(at, end)
    if (code) found.add(code)
  }
  const wipe = (b, code) => {
    if (b.type === 'free' && b.end - b.data < 1 << 20 && !used(b.data, b.end)) return
    edits.push({ at: b.start + 4, data: FREE })
    blank(b.data, b.end)
    if (code) found.add(code)
    else readText(src.sub(b.data, b.end - b.data), found)
  }
  const dates = (b) => {
    const wide = src.at(b.data) === 1 ? 8 : 4
    erase(b.data + 4, b.data + 4 + wide * 2, 'date')
  }

  const top = []
  let limit = src.size
  for (let p = 0; p < src.size; ) {
    let b
    try {
      b = box(src, p, src.size)
    } catch (e) {
      // Câmeras acrescentam blocos próprios depois da última caixa válida.
      if (!top.some((k) => k.type === 'moov' || k.type === 'meta')) throw e
      limit = p
      found.add('tail')
      break
    }
    top.push(b)
    p = b.end
  }
  const has = (type) => top.some((b) => b.type === type)
  const picture = top.find((b) => {
    if (b.type !== 'meta') return false
    const hdlr = child(src, b, 'hdlr', 4)
    return hdlr && src.tag(hdlr.data + 8) === 'pict'
  })
  check(picture || has('moov'), 'O arquivo não tem uma imagem, um vídeo ou um áudio reconhecível.')

  for (const b of top) {
    if (b.type === 'moov') movie(b)
    else if (b === picture) items(b)
    else if (b.type === 'moof') {
      for (const k of boxes(src, b.data, b.end)) if (k.type === 'udta' || k.type === 'meta') wipe(k)
    } else if (b.type === 'uuid')
      wipe(b, src.u32(b.data) === 0xd8fec3d6 ? 'c2pa' : undefined)
    else if (!TOP.has(b.type) || b.type === 'meta') {
      if (['free', 'skip', 'wide'].includes(b.type)) {
        if (b.end - b.data > 0 && used(b.data, Math.min(b.end, b.data + 65536))) wipe(b, 'other')
      } else wipe(b)
    }
  }

  function movie(moov) {
    const tracks = []
    for (const b of boxes(src, moov.data, moov.end)) {
      check(b.type !== 'cmov', 'Este MOV usa um cabeçalho compactado. Exporte novamente antes de limpar.')
      if (b.type === 'mvhd') dates(b)
      else if (b.type === 'trak') tracks.push(track(b))
      else if (!MOOV.has(b.type) && b.type !== 'free') wipe(b)
    }
    const gone = new Set(tracks.filter((t) => t.drop).map((t) => t.id))
    if (!gone.size) return
    check(!has('moof'), 'Este vídeo fragmentado tem uma trilha de telemetria que não pode ser separada.')
    found.add('telemetry')
    for (const t of tracks) {
      if (t.drop) {
        samples(t.stbl)
        edits.push({ at: t.box.start + 4, data: FREE })
        blank(t.box.data, t.box.end)
      } else if (t.tref)
        for (const ref of boxes(src, t.tref.data, t.tref.end)) {
          const ids = []
          for (let p = ref.data; p < ref.end; p += 4) ids.push(src.u32(p))
          if (!ids.some((id) => gone.has(id))) continue
          edits.push({ at: ref.start + 4, data: FREE })
          blank(ref.data, ref.end)
        }
    }
    check(tracks.some((t) => !t.drop))
  }

  function track(trak) {
    const kids = boxes(src, trak.data, trak.end)
    const get = (type) => kids.find((k) => k.type === type)
    const tkhd = get('tkhd'),
      mdia = get('mdia')
    check(tkhd && mdia)
    const mdhd = child(src, mdia, 'mdhd'),
      hdlr = child(src, mdia, 'hdlr'),
      minf = child(src, mdia, 'minf')
    check(mdhd && hdlr && minf)
    const stbl = child(src, minf, 'stbl')
    const kind = src.tag(hdlr.data + 8)
    const id = src.u32(tkhd.data + (src.at(tkhd.data) === 1 ? 20 : 12))
    if (DATA_TRACK.has(kind) || (/^(?:text|sbtl|subt)$/.test(kind) && tracker(stbl)))
      return { box: trak, id, stbl, drop: true }

    dates(tkhd)
    dates(mdhd)
    for (const k of kids) if (!TRAK.has(k.type) && k.type !== 'free') wipe(k)
    // Fabricante e nome do gravador ("Core Media Video", "GPAC", "DJI").
    erase(hdlr.data + 12, hdlr.end, 'software')
    const link = child(src, minf, 'hdlr')
    if (link) erase(link.data + 12, link.end, 'software')
    const stsd = stbl && child(src, stbl, 'stsd')
    if (stsd && (kind === 'vide' || kind === 'soun'))
      for (const entry of boxes(src, stsd.data + 8, stsd.end)) {
        if (entry.end - entry.start < 36) continue
        erase(entry.start + 20, entry.start + 24, 'software')
        if (kind === 'vide' && entry.end - entry.start >= 86)
          erase(entry.start + 50, entry.start + 82, 'software')
      }
    return { box: trak, id, tref: get('tref') }
  }

  /** Percorre os blocos de amostras de uma trilha: visit(posição, tamanho). */
  function chunks(stbl, visit) {
    if (!stbl) return
    const stsz = child(src, stbl, 'stsz'),
      stsc = child(src, stbl, 'stsc'),
      co64 = child(src, stbl, 'co64'),
      stco = co64 || child(src, stbl, 'stco')
    check(stsz && stsc && stco)
    const fixed = src.u32(stsz.data + 4),
      total = src.u32(stsz.data + 8),
      count = src.u32(stco.data + 4),
      rules = src.u32(stsc.data + 4)
    let sample = 0
    for (let c = 1, r = 0; c <= count && sample < total; c++) {
      while (r + 1 < rules && src.u32(stsc.data + 8 + (r + 1) * 12) <= c) r++
      const per = src.u32(stsc.data + 12 + r * 12)
      let size = 0
      for (let i = 0; i < per && sample < total; i++, sample++)
        size += fixed || src.u32(stsz.data + 12 + sample * 4)
      const at = co64 ? src.u64(stco.data + 8 + (c - 1) * 8) : src.u32(stco.data + 8 + (c - 1) * 4)
      check(at + size <= src.size)
      if (visit(at, size) === false) return
    }
  }
  function samples(stbl) {
    chunks(stbl, (at, size) => void blank(at, at + size))
  }
  /** Legendas de drones trazem coordenadas em texto. */
  function tracker(stbl) {
    let hit = false
    let seen = 0
    try {
      chunks(stbl, (at, size) => {
        hit = COORDS.test(src.tag(at, Math.min(size, 2048)))
        return !hit && ++seen < 5
      })
    } catch {
      return false
    }
    return hit
  }

  /** Fotos HEIC e AVIF: retira os itens Exif e XMP do índice e apaga os bytes deles. */
  function items(meta) {
    const kids = boxes(src, meta.data + 4, meta.end)
    const get = (type) => kids.find((k) => k.type === type)
    const iinf = get('iinf'),
      iloc = get('iloc'),
      iref = get('iref'),
      idat = get('idat'),
      hdlr = get('hdlr')
    for (const k of kids) if (!PICTURE.has(k.type)) wipe(k)
    if (hdlr) erase(hdlr.data + 12, hdlr.end, 'software')
    const list = get('iprp') && child(src, get('iprp'), 'ipco')
    if (list) for (const b of boxes(src, list.data, list.end)) if (NOTES[b.type]) erase(b.data + 4, b.end, NOTES[b.type])
    if (!iinf || !iloc) return
    // Regrava a caixa menor e completa a diferença com espaço livre.
    const rewrite = (b, parts) => {
      const size = parts.reduce((n, p) => n + p.length, 8)
      const rest = b.end - b.start - size
      if (rest && rest < 8) return
      const data = new Uint8Array(b.end - b.start)
      const view = new DataView(data.buffer)
      view.setUint32(0, size)
      data.set(bytes(b.type), 4)
      let p = 8
      for (const part of parts) {
        data.set(part, p)
        p += part.length
      }
      if (rest) {
        view.setUint32(p, rest)
        data.set(FREE, p + 4)
      }
      edits.push({ at: b.start, data })
    }
    const wide = src.at(iinf.data) !== 0
    const listAt = iinf.data + (wide ? 8 : 6)
    const gone = new Map()
    const kept = []
    for (const e of boxes(src, listAt, iinf.end)) {
      const v = src.at(e.data)
      if (v >= 2) {
        const at = e.data + 4
        const id = v === 2 ? src.u16(at) : src.u32(at)
        const type = src.tag(at + (v === 2 ? 4 : 6))
        if (type === 'Exif' || type === 'mime') {
          gone.set(id, type)
          continue
        }
        // O nome do item pode trazer o nome do arquivo ou do programa.
        const name = at + (v === 2 ? 8 : 10)
        if (type !== 'uri ') erase(name, e.end)
      }
      kept.push(src.bytes(e.start, e.end - e.start))
    }
    if (!gone.size) return
    const n = kept.length
    rewrite(iinf, [
      src.bytes(iinf.data, 4),
      wide ? Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n) : Uint8Array.of(n >> 8, n),
      ...kept,
    ])

    if (iref) {
      const big = src.at(iref.data) !== 0
      const refs = boxes(src, iref.data + 4, iref.end)
      const left = refs.filter((r) => {
        if (gone.has(big ? src.u32(r.data) : src.u16(r.data))) return false
        const count = src.u16(r.data + (big ? 4 : 2))
        for (let i = 0, p = r.data + (big ? 6 : 4); i < count; i++, p += big ? 4 : 2)
          if (!gone.has(big ? src.u32(p) : src.u16(p))) return true
        return false
      })
      if (left.length < refs.length) {
        if (left.length)
          rewrite(iref, [src.bytes(iref.data, 4), ...left.map((r) => src.bytes(r.start, r.end - r.start))])
        else {
          edits.push({ at: iref.start + 4, data: FREE })
          blank(iref.data, iref.end)
        }
      }
    }

    const v = src.at(iloc.data)
    const [offSize, lenSize, baseSize, indexSize] = [
      src.at(iloc.data + 4) >> 4,
      src.at(iloc.data + 4) & 15,
      src.at(iloc.data + 5) >> 4,
      v ? src.at(iloc.data + 5) & 15 : 0,
    ]
    const read = (p, size) => (size === 8 ? src.u64(p) : size === 4 ? src.u32(p) : size ? src.u16(p) : 0)
    let p = iloc.data + 6
    const count = v < 2 ? src.u16(p) : src.u32(p)
    p += v < 2 ? 2 : 4
    const rows = []
    for (let i = 0; i < count; i++) {
      const start = p
      const id = v < 2 ? src.u16(p) : src.u32(p)
      p += v < 2 ? 2 : 4
      const method = v ? src.u16(p) & 15 : 0
      p += v ? 4 : 2
      const base = read(p, baseSize)
      p += baseSize
      const extents = src.u16(p)
      p += 2
      let first = true
      for (let j = 0; j < extents; j++) {
        p += indexSize
        const at = base + read(p, offSize) + (method === 1 && idat ? idat.data : 0)
        p += offSize
        const size = read(p, lenSize)
        p += lenSize
        if (!gone.has(id) || method > 1 || !size) continue
        check(at + size <= src.size)
        if (first) {
          const skip = gone.get(id) === 'Exif' ? 4 + src.u32(at) : 0
          if (skip && skip < size) readExif(src.sub(at + skip, size - skip), found)
          else readText(src.sub(at, size), found)
        }
        first = false
        blank(at, at + size)
      }
      check(p <= iloc.end)
      if (!gone.has(id)) rows.push(src.bytes(start, p - start))
    }
    const total = rows.length
    rewrite(iloc, [
      src.bytes(iloc.data, 6),
      v < 2 ? Uint8Array.of(total >> 8, total) : Uint8Array.of(total >>> 24, total >>> 16, total >>> 8, total),
      ...rows,
    ])
  }

  // Aplica as trocas em ordem. As contidas em um trecho já apagado são ignoradas.
  edits.sort((a, b) => a.at - b.at || (b.zero || 0) - (a.zero || 0))
  let p = 0
  for (const e of edits) {
    const size = e.zero || e.data.length
    if (e.at + size <= p) continue
    check(e.at >= p || e.zero)
    const from = Math.max(p, e.at)
    if (from >= limit) break
    out.copy(src, p, from - p)
    if (e.zero) out.zeros(e.at + size - from)
    else out.write(e.data)
    p = e.at + size
  }
  out.copy(src, p, limit - p)
  if (found.has('c2pa')) notes.add('A credencial de origem (C2PA) deixa de acompanhar a cópia.')
}

const RATES = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]
const isFrame = (src, p) =>
  src.at(p) === 255 &&
  (src.at(p + 1) & 0xe0) === 0xe0 &&
  (src.at(p + 1) & 0x18) !== 0x08 &&
  (src.at(p + 1) & 0x06) !== 0 &&
  RATES[src.at(p + 2) >> 4] &&
  (src.at(p + 2) & 0x0c) !== 0x0c

export function mp3(src, out, { found }) {
  const sync = (p) => src.at(p) * 2097152 + src.at(p + 1) * 16384 + src.at(p + 2) * 128 + src.at(p + 3)
  let start = 0,
    end = src.size
  // Etiquetas ID3v2 do início, inclusive repetidas.
  while (end - start > 10 && src.tag(start, 3) === 'ID3') {
    const size = 10 + sync(start + 6) + (src.at(start + 5) & 16 ? 10 : 0)
    check(start + size < end)
    readText(src.sub(start, size), found)
    tags(src.sub(start, size))
    start += size
  }
  // Etiquetas do fim: ID3v1, Lyrics3, APE e ID3v2 com rodapé.
  for (let again = true; again; ) {
    again = false
    const cut = (n) => {
      check(end - n >= start)
      end -= n
      found.add('text')
      again = true
    }
    if (end - start > 128 && src.tag(end - 128, 3) === 'TAG')
      cut(end - start > 355 && src.tag(end - 355, 4) === 'TAG+' ? 355 : 128)
    else if (end - start > 32 && src.tag(end - 32, 8) === 'APETAGEX')
      cut(src.u32(end - 20, true) + (src.u32(end - 12, true) & 0x80000000 ? 32 : 0))
    else if (end - start > 15 && src.tag(end - 9, 9) === 'LYRICS200')
      cut(parseInt(src.tag(end - 15, 6), 10) + 15)
    else if (end - start > 10 && src.tag(end - 10, 3) === '3DI') cut(sync(end - 4) + 20)
  }
  const stop = Math.min(end - 4, start + 1048576)
  const first = start
  while (start < stop && !isFrame(src, start)) start++
  check(start < stop, 'Não encontramos áudio MP3 neste arquivo.')
  if (start > first) found.add('tail')
  out.copy(src, start, end - start)

  function tags(tag) {
    const text = tag.tag(0, Math.min(tag.size, 1 << 18))
    if (/TPE\d|TCOM|TCOP|TP\d/.test(text)) found.add('author')
    if (/TIT\d|TALB|COMM|USLT|TT\d/.test(text)) found.add('text')
    if (/TSSE|TENC|TEN/.test(text)) found.add('software')
    if (/TYER|TDRC|TDEN|TYE/.test(text)) found.add('date')
    if (/APIC|PIC/.test(text)) found.add('thumb')
    if (found.size > 1) found.delete('other')
  }
}
