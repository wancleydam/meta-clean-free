/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Conferência manual em outro navegador instalado. Compara cada cópia com a do motor no Node.
// Uso: node tests/navegadores.mjs edge|firefox PASTA_DE_AMOSTRAS [arquivo grande]
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox } from 'playwright'
import { serve } from '../scripts/serve.mjs'
import { cleanFile } from '../src/engine/index.js'
import { fromBytes } from '../src/engine/io.js'

const [, , which, dir, big] = process.argv
const browser =
  which === 'firefox'
    ? await firefox.launch({ channel: 'moz-firefox', args: ['--wait-for-browser'] })
    : await chromium.launch({ channel: 'msedge' })
const server = await serve()
const page = await browser.newPage()
const problems = []
page.on('pageerror', (e) => problems.push(e.message))
await page.goto(`http://127.0.0.1:${server.address().port}/`)
const finish = () =>
  page.waitForFunction(() => document.querySelector('#drop').dataset.state === 'done' || document.querySelector('#error').textContent, null, { timeout: 60000 })
let total = 0
for (const name of readdirSync(dir)) {
  await page.setInputFiles('#file', join(dir, name))
  await finish()
  const error = await page.textContent('#error')
  if (error) {
    if (!/senha|assinatura/.test(error)) problems.push(name + ': ' + error)
    continue
  }
  const got = await page.evaluate(async () => {
    const response = await fetch(document.querySelector('#download').href)
    const hash = await crypto.subtle.digest('SHA-256', await response.arrayBuffer())
    return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('')
  })
  const { out, type } = await cleanFile(fromBytes(new Uint8Array(readFileSync(join(dir, name)))))
  const want = createHash('sha256').update(Buffer.from(await out.blob(type).arrayBuffer())).digest('hex')
  // Documentos e PDF são recomprimidos pelo navegador; o tamanho dos blocos varia entre eles.
  if (got !== want && !/\.(?:docx|xlsx|pptx|od[tsp]|pdf)$/.test(name)) problems.push(name + ': resultado diferente')
  total++
}
if (big) {
  const since = performance.now()
  await page.setInputFiles('#file', big)
  await finish()
  console.log(`arquivo grande: ${((performance.now() - since) / 1000).toFixed(1)} s`, await page.textContent('#error'))
}
console.log(which, browser.version(), total, 'cópias;', problems.length ? problems : 'sem erros nem diferenças')
await browser.close()
server.close()
