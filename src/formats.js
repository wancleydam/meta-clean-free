/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Lista única de formatos e limite. Usada pela tela, pelo gerador de páginas e pelos testes.
export const LIMIT = 1073741824 // 1 GB

export const GROUPS = {
  fotos: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'heif', 'avif'],
  midia: ['mp4', 'mov', 'm4v', 'm4a', 'mp3'],
  documentos: ['pdf', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'],
}
export const EXTENSIONS = Object.values(GROUPS).flat()

/** Confere nome e tamanho. Devolve a extensão ou lança um Error com o texto para o usuário. */
export function validate(name, size) {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase()
  if (!EXTENSIONS.includes(ext))
    throw Error('Este formato ainda não é aceito. Veja a lista de formatos ou exporte em outro tipo.')
  if (!size) throw Error('O arquivo está vazio. Escolha outro.')
  if (size > LIMIT) throw Error('O arquivo passa de 1 GB. Divida ou reduza antes de limpar.')
  return ext
}

/** Tamanho como o Windows e os celulares mostram. */
export function readable(size) {
  const units = ['B', 'KB', 'MB', 'GB']
  let unit = 0
  while (size >= 1000 && unit < 3) {
    size /= 1024
    unit++
  }
  const digits = !unit || size >= 100 ? 0 : size < 10 ? 2 : 1
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits }).format(size) + ' ' + units[unit]
}
