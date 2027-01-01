/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Motor de limpeza: casos montados byte a byte, corrupção ao acaso e uma bateria de arquivos reais
// conferida por leitores independentes (ExifTool, FFmpeg, Pillow, PyMuPDF e bibliotecas do Office).
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { promisify } from 'node:util'
import { inflateRawSync } from 'node:zlib'
import { FileError, bytes, crc32, latin } from '../src/engine/core.js'
import { readZip } from '../src/engine/documents.js'
import { cleanFile } from '../src/engine/index.js'
import { Sink, Source, fromBytes } from '../src/engine/io.js'
import { EXTENSIONS, LIMIT, readable, validate } from '../src/formats.js'
import { openFile, saveSink } from './files.mjs'

const run = promisify(execFile)
const SECRET = 'SEGREDO7788'
const be = (n, size = 4) => Uint8Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** (size - 1 - i)) % 256)
const join8 = (...parts) => Uint8Array.from(parts.flatMap((p) => [...(typeof p === 'string' ? bytes(p) : p)]))
const box = (type, ...body) => {
  const data = join8(...body)
  return join8(be(data.length + 8), type, data)
}
/** Conteúdo de cada item de um ZIP, já descompactado. */
const unpack = (data) =>
  Object.fromEntries(
    readZip(new Source(fromBytes(data))).map((i) => {
      const raw = data.subarray(i.at, i.at + i.packed)
      return [i.name, latin(i.method ? inflateRawSync(raw) : raw)]
    }),
  )
/** ZIP sem compressão. Cada item é um nome ou [nome, conteúdo]. */
const pack = (entries, at = null) => {
  const local = [],
    central = []
  let p = 0
  for (const entry of entries) {
    const [name, body] = Array.isArray(entry) ? entry : [entry, '<a/>']
    const size = be(body.length).reverse()
    const head = join8([20, 0, 0, 0, 0, 0, 0, 0, 33, 0], be(crc32(bytes(body))).reverse(), size, size, [name.length, 0, 0, 0])
    const item = join8('PK\x03\x04', head, name, body)
    central.push(join8('PK\x01\x02\x14\0', head, be(0, 10), be(at ?? p).reverse(), name))
    local.push(item)
    p += item.length
  }
  const dir = join8(...central)
  return join8(...local, dir, 'PK\x05\x06', be(0), [entries.length, 0, entries.length, 0], be(dir.length).reverse(), be(p).reverse(), [0, 0])
}
const clean = async (data) => {
  const { out, found, notes, type } = await cleanFile(fromBytes(data))
  return { data: new Uint8Array(await out.blob(type).arrayBuffer()), found, notes, type }
}

describe('regras de entrada', () => {
  test('formatos aceitos, limite de 1 GB e mensagens', () => {
    assert.equal(LIMIT, 1024 ** 3)
    for (const ext of EXTENSIONS) {
      assert.equal(validate('Foto.' + ext.toUpperCase(), LIMIT), ext)
      assert.throws(() => validate('a.' + ext, LIMIT + 1), /1 GB/)
      assert.throws(() => validate('a.' + ext, 0), /vazio/)
    }
    for (const name of ['jpeg', 'a.doc', 'a.png.exe', 'a.', 'a.xlsm', '']) assert.throws(() => validate(name, 9), /aceito/)
  })
  test('tamanhos legíveis', () => {
    assert.deepEqual([12, 1536, 5 * 1048576, 1023 * 1048576, 1.5 * 1024 ** 3].map(readable), ['12 B', '1,5 KB', '5 MB', '1 GB', '1,5 GB'])
  })
  test('CRC32 inteiro e em partes', () => {
    assert.equal(crc32(bytes('123456789')), 0xcbf43926)
    assert.equal(crc32(bytes('56789'), crc32(bytes('1234'))), 0xcbf43926)
  })
})

describe('leitura e montagem', () => {
  const data = Uint8Array.from({ length: 1300000 }, (_, i) => (i * 7) % 256)
  test('números, busca entre páginas e limites', () => {
    const src = new Source(fromBytes(data))
    for (const p of [0, 262143, 262144, 1048575, 262142]) {
      const v = new DataView(data.buffer)
      assert.equal(src.u32(p), v.getUint32(p))
      assert.equal(src.u16(p, true), v.getUint16(p, true))
    }
    const mark = data.slice().fill(0)
    mark[1200000] = 9
    assert.equal(new Source(fromBytes(mark)).indexOf(9, 0), 1200000)
    assert.equal(new Source(fromBytes(mark)).indexOf(8, 0), -1)
    assert.throws(() => src.at(data.length), FileError)
    assert.throws(() => src.sub(10, data.length), FileError)
  })
  test('trechos vizinhos viram um só e a releitura é fiel', () => {
    const src = new Source(fromBytes(data))
    const out = new Sink()
    out.write(bytes('início'))
    for (let p = 0; p < 900000; p += 1000) out.copy(src, p, 1000)
    out.zeros(70000)
    out.copy(src, 5, 3)
    const again = new Source(out.origin())
    assert.equal(out.done().filter((p) => p.origin).length, 1)
    assert.equal(out.size, 6 + 900000 + 70000 + 3)
    assert.deepEqual(again.bytes(6 + 450000, 64), data.subarray(450000, 450064))
    assert.deepEqual(again.bytes(out.size - 3, 3), data.subarray(5, 8))
  })
})

describe('casos montados à mão', () => {
  test('HEIC com EXIF guardado no índice (idat)', async () => {
    const exif = join8(be(0), 'II*\0\x08\0\0\0\x01\0\x3b\x01\x02\0\x0c\0\0\0\x1a\0\0\0\0\0\0\0', SECRET, '\0')
    const picture = 'IMAGEM-INTACTA'
    const infe = (id, type) => box('infe', be(0x02000000), be(id, 2), be(0, 2), type, '\0')
    const build = (at) =>
      join8(
        box('ftyp', 'heic', be(0), 'mif1heic'),
        box('meta', be(0), box('hdlr', be(0), be(0), 'pict', be(0, 12), SECRET + '\0'), box('pitm', be(0), be(1, 2)),
          box('iprp', box('ipco', box('ispe', be(0), be(9), be(7)), box('udes', be(0), 'pt\0', SECRET + '\0', SECRET + '\0\0'), box('crtt', be(0), be(3e9, 8)))),
          box('xml ', be(0), SECRET),
          box('iinf', be(0), be(2, 2), infe(1, 'hvc1'), infe(2, 'Exif')),
          box('iref', be(0), box('cdsc', be(2, 2), be(1, 2), be(1, 2))),
          box('iloc', be(0x01000000), [0x44, 0], be(2, 2), be(1, 2), be(0, 2), be(0, 2), be(1, 2), be(at), be(picture.length),
            be(2, 2), be(1, 2), be(0, 2), be(1, 2), be(0), be(exif.length)),
          box('idat', exif)),
        box('mdat', picture),
      )
    const at = build(0).length - picture.length
    const { data, found } = await clean(build(at))
    const text = latin(data)
    assert.ok(!text.includes(SECRET) && !text.includes('Exif') && !text.includes('cdsc'))
    assert.equal(text.slice(at, at + picture.length), picture, 'a imagem não muda de lugar')
    assert.ok(text.includes(latin(box('ispe', be(0), be(9), be(7)))), 'a dimensão continua')
    assert.deepEqual([...found].sort(), ['author', 'date', 'other', 'software', 'text'])
  })
  test('MP4 com tamanho de 64 bits e índice co64', async () => {
    const full = (...b) => join8(be(0), ...b)
    const media = 'VIDEO-INTACTO'
    const top = box('ftyp', 'isom', be(0), 'isom')
    const at = top.length + 16
    const stbl = box('stbl', box('stsd', full(be(0))), box('stsz', full(be(media.length), be(1))), box('stsc', full(be(1), be(1), be(1), be(1))), box('co64', full(be(1), be(at, 8))))
    const file = join8(top, be(1), 'mdat', be(16 + media.length, 8), media,
      box('moov', box('mvhd', be(0x01000000), be(3e9, 8), be(3e9, 8), be(0, 88)),
        box('trak', box('tkhd', full(be(3e9), be(3e9), be(1), be(0, 68))), box('mdia', box('mdhd', full(be(3e9), be(3e9), be(0, 12))), box('hdlr', full(be(0), 'vide', be(0, 12), SECRET + '\0')), box('minf', stbl))),
        box('udta', box('\xa9xyz', '+10.0-20.0/' + SECRET))))
    const { data, found } = await clean(file)
    assert.equal(data.length, file.length)
    assert.equal(latin(data.subarray(at, at + media.length)), media)
    assert.ok(!latin(data).includes(SECRET))
    for (const code of ['gps', 'date', 'software']) assert.ok(found.has(code), code)
  })
  test('JPEG aceita lixo entre segmentos e bytes de preenchimento', async () => {
    const seg = (m, ...b) => join8([255, 255, m], be(join8(...b).length + 2, 2), ...b)
    const file = join8([255, 216], seg(254, SECRET), 'xx', seg(192, [8], be(1, 2), be(1, 2), [1, 1, 17, 0]), seg(218, [1, 1, 0, 0, 63, 0]), [1, 255, 0, 2, 255, 208, 3, 255, 217], SECRET)
    const { data, found } = await clean(file)
    assert.ok(!latin(data).includes(SECRET))
    assert.ok(latin(data).endsWith('\x01\xff\0\x02\xff\xd0\x03\xff\xd9'))
    assert.deepEqual([...found].sort(), ['tail', 'text'])
  })
  test('limpar duas vezes dá o mesmo arquivo', async () => {
    const png = new Uint8Array(readFileSync('public/icon-192.png'))
    const first = await clean(png)
    const second = await clean(first.data)
    assert.deepEqual(second.data, first.data)
    assert.equal(second.found.size, 0)
  })
  test('recusas dizem o motivo', async () => {
    const cases = [
      ['texto comum, sem formato algum', /formato aceito/],
      ['\xd0\xcf\x11\xe0' + '0'.repeat(600), /senha ou está em um formato antigo/],
      ['PK\x03\x04' + '0'.repeat(200), /danificado/],
      ['%PDF-1.7\nsem nada dentro\n%%EOF', /danificado/],
      ['GIF89a\x01\0\x01\0\0\0\0', /danificado/],
      ['curto', /pequeno/],
    ]
    for (const [text, reason] of cases) await assert.rejects(clean(bytes(text)), (e) => e instanceof FileError && reason.test(e.message), text.slice(0, 12))
  })
  test('ZIP com membros sobrepostos ou caminho perigoso é recusado', async () => {
    const base = ['[Content_Types].xml', '_rels/.rels', 'word/document.xml']
    assert.equal((await clean(pack(base))).type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    for (const extra of ['../fora.xml', '/raiz.xml', 'C:/x.xml', 'WORD/document.xml']) await assert.rejects(clean(pack([...base, extra])), FileError, extra)
    await assert.rejects(clean(pack([...base, 'word/vbaProject.bin'])), /macros/)
    await assert.rejects(clean(pack([...base, '_xmlsignatures/sig1.xml'])), /assinatura/)
  })
})

describe('partes raras de documentos', () => {
  const base = ['[Content_Types].xml', ['_rels/.rels', `<Relationships><Relationship Id="a" Type="x/label" Target="docMetadata/LabelInfo.xml"/></Relationships>`]]
  test('etiqueta da organização no Office e versões antigas no OpenDocument', async () => {
    const word = await clean(pack([...base, ['docMetadata/LabelInfo.xml', `<l siteId="${SECRET}"/>`], 'word/document.xml']))
    assert.ok(word.found.has('props'))
    assert.doesNotMatch(JSON.stringify(unpack(word.data)), /SEGREDO|LabelInfo/)
    const odt = await clean(
      pack([
        ['mimetype', 'application/vnd.oasis.opendocument.text'],
        'content.xml',
        ['VersionList.xml', `<v creator="${SECRET}"/>`],
        ['Versions/Version1', SECRET],
        ['META-INF/manifest.xml', '<m:manifest><m:file-entry m:full-path="Versions/Version1"/><m:file-entry m:full-path="content.xml"/></m:manifest>'],
      ]),
    )
    assert.ok(odt.found.has('history'))
    assert.doesNotMatch(JSON.stringify(unpack(odt.data)), /SEGREDO|Version/)
  })
  test('desenhos SVG e VML dentro do documento', async () => {
    const svg = `<svg xmlns:s="s" s:docname="C:/${SECRET}.svg"><metadata><creator>${SECRET}</creator></metadata><path s:export-filename="${SECRET}" d="M0 0h9"/></svg>`
    const { data, found } = await clean(pack([...base, 'word/document.xml', ['word/media/image1.svg', svg], ['xl/drawings/vmlDrawing1.vml', `<xml><v:imagedata o:relid="rId1" o:title="${SECRET}"/><br></xml>`]]))
    assert.ok(found.has('text'))
    const parts = unpack(data)
    assert.doesNotMatch(JSON.stringify(parts), /SEGREDO/)
    assert.match(parts['word/media/image1.svg'], /<path d="M0 0h9"\/>/)
    assert.match(parts['xl/drawings/vmlDrawing1.vml'], /o:relid="rId1" o:title=""/)
  })
  test('avisa o que não pôde ser revisado', async () => {
    const strange = await clean(pack([...base, ['word/document.xml', '<w:document>\xff\xfe\xfd</w:document>']]))
    assert.deepEqual([...strange.notes], ['Uma parte interna do documento não pôde ser revisada.'])
    const sheet = await clean(pack([...base, 'xl/workbook.xml', 'xl/connections.xml']))
    assert.match([...sheet.notes].join(), /fontes de dados/)
  })
})

describe('bateria de arquivos', { concurrency: true }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcf-motor-'))
  const from = join(dir, 'original'),
    to = join(dir, 'limpo')
  const python = process.env.PYTHON || 'python'
  const files = []
  before(async () => {
    mkdirSync(to)
    await run(python, ['tests/fixtures.py', 'generate', from], { env: { ...process.env, PYTHONUTF8: '1' } })
    files.push(...readdirSync(from))
  })
  after(() => rmSync(dir, { recursive: true, force: true }))

  test('limpa todos e os leitores independentes aprovam', async () => {
    assert.ok(files.length > 95)
    const refused = []
    for (const name of files) {
      const { origin, close } = openFile(join(from, name))
      try {
        const { out, found } = await cleanFile(origin)
        saveSink(out, join(to, name))
        if (!/^(?:bmp-(?!sobra)|simples)/.test(name)) assert.ok(found.size, name + ': nada encontrado')
      } catch (e) {
        if (!(e instanceof FileError)) throw e
        refused.push([name, e.message])
      } finally {
        close()
      }
    }
    assert.deepEqual(refused.map(([n]) => n), ['assinado.pdf', 'com-senha.pdf'])
    assert.match(refused[0][1], /assinatura/)
    assert.match(refused[1][1], /senha/)
    const { stdout } = await run(python, ['tests/fixtures.py', 'verify', from, to], { env: { ...process.env, PYTHONUTF8: '1' } })
    assert.match(stdout, new RegExp(`^${files.length - 2} cópias conferidas; ${files.length - 2} lidas`))
  })
  test('arquivos corrompidos: cópia válida ou recusa, nunca erro imprevisto', async () => {
    let seed = 7
    const random = (n) => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) % n
    let copies = 0,
      refusals = 0
    for (const name of files) {
      const original = new Uint8Array(readFileSync(join(from, name)))
      for (let i = 0; i < 24; i++) {
        let data = original.slice()
        if (i % 4 === 0) data = data.slice(0, 1 + random(data.length))
        else if (i % 4 === 1) for (let k = 0; k <= random(8); k++) data[random(data.length)] = random(256)
        else if (i % 4 === 2) for (let k = 0; k < 4; k++) data[random(Math.min(data.length, 2048))] = [0, 255, 127, 128][random(4)]
        else data.copyWithin(random(data.length), random(data.length), Math.min(data.length, random(data.length) + 64))
        try {
          await cleanFile(fromBytes(data))
          copies++
        } catch (e) {
          assert.ok(e instanceof FileError, `${name}: ${e.stack}`)
          refusals++
        }
      }
    }
    assert.ok(copies > 500 && refusals > 300, `${copies} cópias, ${refusals} recusas`)
  })
})
