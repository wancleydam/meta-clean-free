/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Entrada única do motor. O formato é reconhecido pelo conteúdo, não pela extensão.
import { check } from './core.js'
import { Sink, Source } from './io.js'
import { bmp, gif, jp2, jpeg, png, tiff, webp } from './images.js'
import { iso, mp3 } from './media.js'
import { documentType, office } from './documents.js'
import { pdf } from './pdf.js'

/** Reconhece o arquivo pelos primeiros bytes e devolve [função, tipo MIME, etapa]. */
async function detect(src) {
  check(src.size >= 12, 'O arquivo é pequeno demais para ser válido.')
  const head = src.tag(0, 12)
  const type = head.slice(4, 8)
  if (head.startsWith('\xff\xd8\xff')) return [jpeg, 'image/jpeg', 'imagem']
  if (head.startsWith('\x89PNG')) return [png, 'image/png', 'imagem']
  if (head.startsWith('RIFF') && head.endsWith('WEBP')) return [webp, 'image/webp', 'imagem']
  if (head.startsWith('GIF8')) return [gif, 'image/gif', 'imagem']
  if (/^(?:II[*+]\0|MM\0[*+])/.test(head)) return [tiff, 'image/tiff', 'imagem']
  if (/^(?:\0\0\0\x0cjP|\xffO\xffQ)/.test(head)) return [jp2, 'image/jp2', 'imagem']
  if (head.startsWith('PK\x03\x04')) return [office, (await documentType(src)).type, 'documento']
  if (type === 'ftyp') {
    const brand = head.slice(8)
    if (/^avi[fs]/.test(brand)) return [iso, 'image/avif', 'imagem']
    if (/^(?:hei|hev|mif1|msf1)/.test(brand)) return [iso, 'image/heic', 'imagem']
    if (/^M4[AB]/.test(brand)) return [iso, 'audio/mp4', 'midia']
    return [iso, brand === 'qt  ' ? 'video/quicktime' : 'video/mp4', 'midia']
  }
  if (/^(?:moov|mdat|wide|free|skip|pnot)$/.test(type)) return [iso, 'video/quicktime', 'midia']
  if (src.tag(0, Math.min(1024, src.size)).includes('%PDF-')) return [pdf, 'application/pdf', 'pdf']
  if (head.startsWith('BM')) return [bmp, 'image/bmp', 'imagem']
  if (head.startsWith('ID3') || (src.at(0) === 255 && src.at(1) >= 224))
    return [mp3, 'audio/mpeg', 'midia']
  check(
    !head.startsWith('\xd0\xcf\x11\xe0'),
    'O documento tem senha ou está em um formato antigo do Office. Salve como DOCX, XLSX ou PPTX sem senha.',
  )
  check(false, 'O conteúdo não corresponde a um formato aceito.')
}

/** Limpa um trecho para dentro de outra cópia. Usado também em mídias dentro de documentos. */
async function clean(src, out, ctx) {
  const [run] = await detect(src)
  return run(src, out, ctx, clean)
}

/**
 * Limpa um arquivo inteiro e confere o resultado.
 * A cópia é relida pelo mesmo motor e só é liberada se não restar nada removível.
 */
export async function cleanFile(origin, step = () => {}) {
  const src = new Source(origin)
  const [run, type, stage] = await detect(src)
  step(stage)
  const out = new Sink()
  const ctx = { found: new Set(), notes: new Set(), depth: 0 }
  const pages = await run(src, out, ctx, clean)

  step('conferencia')
  const again = { found: new Set(), notes: new Set(), depth: 0, again: true }
  const copy = out.origin()
  copy.onread = origin.onread && ((part) => origin.onread(part, true))
  const second = await run(new Source(copy), new Sink(), again, clean)
  check(
    !again.found.size && pages === second,
    'A conferência encontrou dados que não puderam ser removidos. A cópia foi descartada.',
  )
  return { out, type, found: ctx.found, notes: ctx.notes }
}
