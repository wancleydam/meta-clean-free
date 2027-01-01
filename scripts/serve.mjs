/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Servidor local sem PHP, para desenvolvimento e testes: junta a pasta pública e o HTML das páginas,
// que saem com os textos reserva. O painel exige PHP e MySQL.
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}
/** Também responde em /metacleanfree/, para testar a instalação em subpasta. */
export function serve(port = 0, headers = { 'Cache-Control': 'no-cache' }) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/metacleanfree\//, '/')
    const page = path.endsWith('/')
    const dir = resolve(page ? 'dist/arquivos_seguros/paginas' : 'dist/public_html')
    const file = resolve(dir, '.' + path + (page ? 'index.html' : ''))
    const type = TYPES[extname(file)]
    let stat
    try {
      stat = type && file.startsWith(dir + sep) && statSync(file)
    } catch {
      stat = null
    }
    if (!stat?.isFile()) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, ...headers })
    createReadStream(file).pipe(res)
  })
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await serve(4173)
  console.log('http://127.0.0.1:4173/')
}
