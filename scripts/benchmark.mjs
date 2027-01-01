/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Mede tempo e memória do motor com arquivos de 1 GB criados na hora.
// Cada formato roda em um processo separado. Uso: npm run benchmark [-- tamanhoEmMiB]
import { execFileSync } from 'node:child_process'
import { closeSync, mkdtempSync, openSync, rmSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { cleanFile } from '../src/engine/index.js'
import { crc32 } from '../src/engine/core.js'
import { openFile } from '../tests/files.mjs'

const MiB = 1048576
const SECRET = 'TESTE-AUTOR'
const text = (s) => Buffer.from(s, 'latin1')
const be32 = (n) => Buffer.from([n >>> 24, n >>> 16, n >>> 8, n])
const be16 = (n) => Buffer.from([n >> 8, n])
const le32 = (n) => be32(n).reverse()
const box = (type, ...body) => {
  const data = Buffer.concat(body)
  return Buffer.concat([be32(data.length + 8), text(type), data])
}
// Bloco pseudoaleatório fixo: ocupa disco de verdade e não comprime.
const filler = Buffer.alloc(MiB)
for (let i = 0, s = 12345; i < MiB; i++) filler[i] = (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 24

const exif = Buffer.concat([
  text('MM\0*'), be32(8), be16(1), be16(315), be16(2), be32(12), be32(26), be32(0), text(SECRET + '\0'),
])
const app1 = Buffer.concat([text('Exif\0\0'), exif])

/** Cada receita escreve um arquivo com `size` bytes de conteúdo. */
const recipes = {
  mp4(put, size) {
    const full = (...b) => Buffer.concat([be32(0), ...b])
    const start = 32 + 8
    const dates = Buffer.concat([be32(3e9), be32(3e9)])
    put(box('ftyp', text('isom'), be32(512), text('isomiso2avc1mp41')))
    put(Buffer.concat([be32(size + 8), text('mdat')]))
    fill(put, size)
    const stbl = box('stbl', box('stsd', full(be32(0))), box('stsz', full(be32(MiB), be32(size / MiB))),
      box('stsc', full(be32(1), be32(1), be32(size / MiB), be32(1))), box('stco', full(be32(1), be32(start))))
    const mdia = box('mdia', box('mdhd', full(dates, be32(1000), be32(1000), be32(0))),
      box('hdlr', full(be32(0), text('vide'), Buffer.alloc(12), text(SECRET + '\0'))), box('minf', stbl))
    put(box('moov', box('mvhd', full(dates, Buffer.alloc(88))), box('trak', box('tkhd', full(dates, be32(1), Buffer.alloc(68))), mdia),
      box('udta', box('\xa9xyz', text('+00.0000+000.0000/' + SECRET)))))
  },
  pdf(put, size) {
    const places = []
    let at = 0
    const add = (data) => (put(data), (at += data.length))
    const obj = (body) => (places.push(at), add(text(`${places.length} 0 obj\n${body}\nendobj\n`)))
    add(text('%PDF-1.7\n'))
    const pages = 32
    const kids = Array.from({ length: pages }, (_, i) => `${5 + i * 2} 0 R`).join(' ')
    obj('<</Type/Catalog/Pages 2 0 R/Metadata 4 0 R>>')
    obj(`<</Type/Pages/Count ${pages}/Kids[${kids}]>>`)
    obj(`<</Author(${SECRET})>>`)
    obj(`<</Type/Metadata/Subtype/XML/Length ${SECRET.length}>>\nstream\n${SECRET}\nendstream`)
    for (let i = 0; i < pages; i++) {
      const bytes = size / pages
      obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 9 9]/Resources<</XObject<</I ${6 + i * 2} 0 R>>>>>>`)
      places.push(at)
      add(text(`${places.length} 0 obj\n<</Type/XObject/Subtype/Image/Width 1/Height 1/Length ${bytes}>>\nstream\n`))
      fill(put, bytes)
      at += bytes
      add(text('\nendstream\nendobj\n'))
    }
    const rows = places.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')
    put(text(`xref\n0 ${places.length + 1}\n0000000000 65535 f \n${rows}trailer\n<</Size ${places.length + 1}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${at}\n%%EOF\n`))
  },
  jpg(put, size) {
    const seg = (m, body) => Buffer.concat([Buffer.from([255, m]), be16(body.length + 2), body])
    put(Buffer.from([255, 216]))
    put(seg(225, app1))
    put(seg(192, Buffer.from([8, 255, 0, 255, 0, 1, 1, 17, 0])))
    put(seg(218, Buffer.from([1, 1, 0, 0, 63, 0])))
    // Dados de varredura válidos: todo 0xFF é seguido de zero.
    const scan = Buffer.from(filler)
    for (let i = 0; i < MiB - 1; i++) if (scan[i] === 255) scan[++i] = 0
    if (scan[MiB - 1] === 255) scan[MiB - 1] = 0
    fill(put, size, scan)
    put(Buffer.from([255, 217]))
  },
  png(put, size) {
    const chunk = (type, data) => {
      const body = Buffer.concat([text(type), data])
      return Buffer.concat([be32(data.length), body, be32(crc32(body))])
    }
    put(text('\x89PNG\r\n\x1a\n'))
    put(chunk('IHDR', Buffer.concat([be32(9e4), be32(9e4), Buffer.from([8, 2, 0, 0, 0])])))
    put(chunk('tEXt', text('Author\0' + SECRET)))
    // Blocos de 8 KiB, como fazem os programas mais comuns: são mais de 130 mil.
    const many = Buffer.concat(Array.from({ length: 128 }, (_, i) => chunk('IDAT', filler.subarray(i * 8192, i * 8192 + 8180))))
    fill(put, size, many)
    put(chunk('IEND', Buffer.alloc(0)))
  },
  gif(put, size) {
    put(Buffer.concat([text('GIF89a'), Buffer.from([255, 0, 255, 0, 0, 0, 0]), Buffer.from([33, 254, SECRET.length]), text(SECRET + '\0')]))
    put(Buffer.from([44, 0, 0, 0, 0, 255, 0, 255, 0, 0, 8]))
    const blocks = Buffer.from(filler)
    for (let i = 0; i < MiB; i += 256) blocks[i] = 255
    fill(put, size, blocks)
    put(Buffer.from([0, 59]))
  },
  tif(put, size) {
    const strips = 16384
    const entry = (tag, type, n, value) => Buffer.concat([be16(tag), be16(type), be32(n), be32(value)])
    const rows = 5
    const head = 8 + 2 + (rows + 1) * 12 + 4
    const data = head + strips * 8 + 12
    put(Buffer.concat([text('MM\0*'), be32(8), be16(rows + 1), entry(256, 4, 1, 21845), entry(257, 4, 1, strips),
      entry(258, 3, 1, 8 << 16), entry(273, 4, strips, head), entry(279, 4, strips, head + strips * 4),
      entry(315, 2, 12, head + strips * 8), be32(0)]))
    const each = size / strips
    put(Buffer.concat(Array.from({ length: strips }, (_, i) => be32(data + i * each))))
    put(Buffer.concat(Array.from({ length: strips }, () => be32(each))))
    put(text(SECRET + '\0'))
    fill(put, size)
  },
  webp(put, size) {
    const extra = Buffer.concat([text('EXIF'), le32(exif.length), exif])
    put(Buffer.concat([text('RIFF'), le32(4 + 18 + 8 + size + extra.length), text('WEBPVP8X'), le32(10), Buffer.from([8, 0, 0, 0, 255, 0, 0, 255, 0, 0])]))
    put(Buffer.concat([text('VP8 '), le32(size)]))
    fill(put, size)
    put(extra)
  },
  mp3(put, size) {
    const frame = Buffer.alloc(MiB)
    filler.copy(frame)
    Buffer.from([255, 251, 144, 0]).copy(frame)
    put(Buffer.concat([text('ID3\x03\0\0\0\0\0\x20'), text('TPE1\0\0\0\x0c\0\0\0' + SECRET), Buffer.alloc(9)]))
    fill(put, size, frame)
    put(Buffer.concat([text('TAG' + SECRET), Buffer.alloc(125 - SECRET.length)]))
  },
  docx(put, size) {
    // Documento com uma foto interna de 1 GB, gravada sem compressão, e autoria no pacote.
    const files = []
    let at = 0
    const send = (d) => (put(d), (at += d.length))
    const add = (name, parts, total, crc) => {
      const head = Buffer.concat([Buffer.from([20, 0, 0, 0, 0, 0, 0, 0, 33, 0]), le32(crc), le32(total), le32(total), Buffer.from([name.length, 0, 0, 0])])
      files.push([head, name, at])
      send(Buffer.concat([text('PK\x03\x04'), head, text(name)]))
      parts(send)
    }
    const small = (name, xml) => add(name, (w) => w(text(xml)), xml.length, crc32(text(xml)))
    small('[Content_Types].xml', '<Types><Default Extension="jpg" ContentType="image/jpeg"/></Types>')
    small('_rels/.rels', '<Relationships><Relationship Id="r" Type="x/core-properties" Target="docProps/core.xml"/></Relationships>')
    small('docProps/core.xml', `<a>${SECRET}</a>`)
    small('word/document.xml', '<w:document xmlns:w="w"><w:body/></w:document>')
    const chunks = []
    let crc = 0,
      total = 0
    const track = (d) => ((crc = crc32(d, crc)), (total += d.length))
    recipes.jpg((d) => (track(d), chunks.push(d)), size)
    add('word/media/image1.jpg', (w) => chunks.forEach(w), total, crc)
    const from = at
    for (const [head, name, place] of files) send(Buffer.concat([text('PK\x01\x02\x14\0'), head, Buffer.alloc(10), le32(place), text(name)]))
    put(Buffer.concat([text('PK\x05\x06'), Buffer.alloc(4), Buffer.from([files.length, 0, files.length, 0]), le32(at - from), le32(from), Buffer.alloc(2)]))
  },
}
function fill(put, size, block = filler) {
  for (let left = size; left > 0; left -= block.length) put(left < block.length ? block.subarray(0, left) : block)
}

/** Grava um arquivo do formato pedido com cerca de `size` bytes. */
export function writeBig(kind, path, size = 1023 * MiB) {
  const fd = openSync(path, 'w')
  try {
    recipes[kind]((data) => writeSync(fd, data), size)
  } finally {
    closeSync(fd)
  }
}

async function measure(kind, path) {
  const { origin, close } = openFile(path)
  const start = performance.now()
  const { out, found } = await cleanFile(origin)
  const ms = performance.now() - start
  close()
  console.log(
    `${kind.padEnd(5)} ${String(Math.round(origin.size / MiB)).padStart(5)} MB  ${(ms / 1000).toFixed(2).padStart(6)} s  ` +
      `pico ${String(Math.round(process.resourceUsage().maxRSS / 1024)).padStart(4)} MB  ${found.size} categorias, cópia de ${Math.round(out.size / MiB)} MB`,
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , kind, path] = process.argv
  if (path) await measure(kind, path)
  else {
    const dir = mkdtempSync(join(tmpdir(), 'mcf-1gb-'))
    try {
      for (const name of Object.keys(recipes)) {
        const file = join(dir, 'grande.' + name)
        writeBig(name, file, (Number(kind) || 1023) * MiB)
        execFileSync(process.execPath, [fileURLToPath(import.meta.url), name, file], { stdio: 'inherit' })
        rmSync(file)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}
