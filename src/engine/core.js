/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Peças comuns a todos os formatos: erros, conferência, texto, CRC32 e compressão nativa.

export class FileError extends Error {}

export function check(
  ok,
  message = 'O arquivo está incompleto ou danificado. Abra o original para conferir e tente outra cópia.',
) {
  if (!ok) throw new FileError(message)
}

/** Categorias mostradas ao usuário. A ordem é a de exibição. */
export const FOUND = {
  gps: 'Localização (GPS)',
  device: 'Câmera ou aparelho',
  author: 'Autoria',
  date: 'Datas',
  software: 'Programa usado',
  history: 'Histórico de edição',
  text: 'Textos e comentários internos',
  thumb: 'Miniaturas',
  c2pa: 'Credenciais de origem (C2PA)',
  telemetry: 'Telemetria do vídeo',
  props: 'Propriedades do documento',
  tail: 'Dados depois do fim do arquivo',
  other: 'Outros metadados',
}

/** Converte bytes em texto de um byte por caractere, sem perda. */
export function latin(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192))
  return text
}
export const bytes = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0))

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
/** Aceita o valor anterior para calcular em partes. */
export function crc32(data, crc = 0) {
  crc = ~crc
  for (let i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 255] ^ (crc >>> 8)
  return ~crc >>> 0
}

async function pump(data, stream, max) {
  const writer = stream.writable.getWriter()
  // A leitura abaixo devolve o mesmo erro da escrita.
  writer.write(data).then(() => writer.close()).catch(() => {})
  const reader = stream.readable.getReader()
  const parts = []
  let size = 0
  for (;;) {
    let step
    try {
      step = await reader.read()
    } catch {
      check(false)
    }
    if (step.done) break
    size += step.value.length
    if (size > max) {
      reader.cancel().catch(() => {})
      check(false, 'O conteúdo interno é grande demais depois de descompactado.')
    }
    parts.push(step.value)
  }
  const out = new Uint8Array(size)
  let p = 0
  for (const part of parts) {
    out.set(part, p)
    p += part.length
  }
  return out
}
/** format: 'deflate-raw' (ZIP) ou 'deflate' (PDF). O teto evita bombas de descompressão. */
export const inflate = (data, format, max) => pump(data, new DecompressionStream(format), max)
export const deflate = (data, format) => pump(data, new CompressionStream(format), Infinity)
