/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Identifica o que há nos blocos de metadados que serão descartados.
// Nada daqui é copiado: só as categorias aparecem na tela e a orientação é recriada do zero.
import { bytes, latin } from './core.js'

const EXIF = {
  270: 'text',
  271: 'device',
  272: 'device',
  305: 'software',
  306: 'date',
  315: 'author',
  316: 'device',
  33432: 'author',
  33434: 'device',
  36867: 'date',
  36868: 'date',
  37500: 'device',
  37510: 'text',
  40091: 'text',
  40092: 'text',
  40093: 'author',
  40094: 'text',
  40095: 'text',
  42032: 'author',
  42033: 'device',
  42036: 'device',
}

/** Lê os diretórios EXIF. Devolve a orientação (1 quando ausente ou inválida). */
export function readExif(src, found) {
  let orientation = 1
  const before = found.size
  try {
    const le = src.tag(0, 2) === 'II'
    const walk = (start, deep) => {
      const count = Math.min(src.u16(start, le), 512)
      for (let i = 0; i < count; i++) {
        const p = start + 2 + i * 12
        const tag = src.u16(p, le)
        if (tag === 274 && !deep) {
          const n = src.u16(p + 8, le)
          if (n >= 2 && n <= 8) orientation = n
        } else if (tag === 34665 && !deep) walk(src.u32(p + 8, le), true)
        else if (tag === 34853 && src.u16(src.u32(p + 8, le), le) > 1) found.add('gps')
        else if (EXIF[tag]) found.add(EXIF[tag])
      }
      if (!deep && src.u32(start + 2 + count * 12, le)) found.add('thumb')
    }
    walk(src.u32(4, le), false)
  } catch {
    // EXIF danificado também é descartado.
  }
  if (found.size === before && orientation === 1) found.add('other')
  return orientation
}

const TEXT = [
  [/GPSL(?:atitude|ongitude)|location\.ISO6709|\xa9xyz|loci/, 'gps'],
  [/tiff:M(?:ake|odel)|quicktime\.m(?:ake|odel)|\xa9m(?:ak|od)|SerialNumber/, 'device'],
  [/dc:creator|dc:rights|photoshop:(?:Credit|AuthorsPosition)|\xa9ART|\xa9aut|artist/i, 'author'],
  [/xmp:(?:Create|Modify|Metadata)Date|photoshop:DateCreated|creationdate|\xa9day/, 'date'],
  [/CreatorTool|pdf:Producer|\xa9(?:too|swr|enc)|quicktime\.software/, 'software'],
  [/xmpMM:History|xmpMM:DerivedFrom|DocumentAncestors/, 'history'],
  [/dc:(?:title|description|subject)|\xa9(?:nam|cmt|des|lyr)|desc|cprt/, 'text'],
  [/xmpGImg|covr/, 'thumb'],
]
/** Classifica XMP, udta e blocos de texto por amostra dos primeiros 256 KiB. */
export function readText(src, found) {
  const text = latin(src.bytes(0, Math.min(src.size, 1 << 18)))
  let any = false
  for (const [rule, code] of TEXT)
    if (rule.test(text)) {
      found.add(code)
      any = true
    }
  if (!any) found.add('other')
}

/** EXIF mínimo com um único campo: a orientação da imagem. */
export const orientationExif = (n) =>
  bytes('II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0' + String.fromCharCode(n) + '\0\0\0\0\0\0\0')

/** Verdadeiro se o EXIF já é o mínimo criado por este motor. */
export const isMinimal = (src) =>
  src.size === 26 && latin(src.bytes(0, 18)) === 'II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0'
