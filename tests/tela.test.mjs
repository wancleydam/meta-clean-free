/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// A ferramenta no navegador, com o site estático: fluxo completo, uso sem internet,
// acessibilidade, telas pequenas e arquivos de 1 GB.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { writeBig } from '../scripts/benchmark.mjs'
import { serve } from '../scripts/serve.mjs'
import { EXTENSIONS } from '../src/formats.js'
import { launch } from './site.mjs'

const dir = mkdtempSync(join(tmpdir(), 'mcf-tela-'))
const errors = []
let server, browser, url
before(async () => {
  server = await serve()
  url = `http://127.0.0.1:${server.address().port}/metacleanfree/`
  browser = await launch()
})
after(async () => {
  await browser?.close()
  server?.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
})
async function open(path = '', options = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block', ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load/.test(m.text()) && errors.push(m.text()))
  await page.goto(url + path)
  return page
}
const finish = (page) =>
  page.waitForFunction(() => document.querySelector('#drop').dataset.state === 'done' || document.querySelector('#error').textContent)
const upload = async (page, file) => {
  await page.setInputFiles('#file', file)
  await finish(page)
}
const virtual = (name, data) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(data) })
const png = () => readFileSync('public/icon-192.png')

describe('tela', { concurrency: 4 }, () => {
  test('escolher, ver o que saiu, baixar e recomeçar', async () => {
    const page = await open()
    assert.equal(await page.getAttribute('#file', 'accept'), EXTENSIONS.map((x) => '.' + x).join(','))
    const data = png()
    const text = Buffer.from('Author\0MARCA-DE-TESTE')
    const chunk = Buffer.concat([Buffer.from([0, 0, 0, text.length]), Buffer.from('tEXt'), text, Buffer.alloc(4)])
    await upload(page, virtual('férias 2026.png', Buffer.concat([data.subarray(0, 33), chunk, data.subarray(33)])))
    assert.equal(await page.textContent('#title'), 'Cópia limpa pronta')
    assert.deepEqual(await page.locator('#removed li').allInnerTexts(), ['Autoria'])
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
    assert.equal(download.suggestedFilename(), 'férias 2026-limpo.png')
    assert.deepEqual(readFileSync(await download.path()), data)
    await page.click('#done [data-reset]')
    assert.equal(await page.getAttribute('#download', 'href'), null)
    assert.ok(await page.isVisible('#choose'))
    await upload(page, virtual('limpo.png', data))
    assert.equal(await page.textContent('#title'), 'Este arquivo já estava limpo')
  })
  test('mensagens de erro claras e volta ao início', async () => {
    const page = await open('remover-metadados-de-pdf/')
    for (const [file, reason] of [
      [virtual('nota.txt', 'oi'), /não é aceito/],
      [virtual('vazio.pdf', ''), /vazio/],
      [virtual('falso.pdf', 'isto não é um PDF de verdade'), /não corresponde/],
    ]) {
      await upload(page, file)
      assert.match(await page.textContent('#error'), reason)
      assert.ok(await page.isVisible('#choose'))
    }
    await upload(page, virtual('bom.png', png()))
    assert.equal(await page.textContent('#error'), '')
  })
  test('soltar na página, recusar vários e cancelar', async () => {
    const page = await open()
    const drop = (names) =>
      page.evaluate(([names, b64]) => {
        const box = new DataTransfer()
        for (const name of names) box.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], name))
        document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: box, bubbles: true, cancelable: true }))
      }, [names, png().toString('base64')])
    await drop(['a.png', 'b.png'])
    assert.match(await page.textContent('#error'), /um arquivo por vez/)
    await drop(['a.png'])
    await finish(page)
    assert.ok(await page.isVisible('#download'))
    // Cancelar no meio não deixa resultado atrasado aparecer.
    await page.evaluate((b64) => {
      const box = new DataTransfer()
      box.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'c.png'))
      document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: box, bubbles: true, cancelable: true }))
      document.querySelector('#busy [data-reset]').click()
    }, png().toString('base64'))
    await page.waitForTimeout(300)
    assert.equal(await page.getAttribute('#drop', 'data-state'), 'idle')
  })
  test('sem internet: limpa, não envia nada e não guarda arquivo', async () => {
    const page = await open('', { serviceWorkers: 'allow' })
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.waitForFunction(async () => (await caches.keys()).length === 1)
    await page.goto(url + 'guias/o-que-e-exif/')
    await page.reload()
    const outside = []
    page.on('request', (r) => (r.method() !== 'GET' || !/^(?:blob:|http:\/\/127)/.test(r.url())) && outside.push(r.url()))
    await page.context().setOffline(true)
    await page.reload()
    assert.match(await page.textContent('h1'), /EXIF/, 'guia visitado abre sem internet')
    await page.goto(url)
    assert.ok(await page.isVisible('#offline'))
    await upload(page, virtual('SEGREDO.png', png()))
    assert.ok(await page.isVisible('#download'))
    const kept = await page.evaluate(async () => {
      const list = []
      for (const key of await caches.keys()) for (const r of await (await caches.open(key)).keys()) list.push(r.url)
      return list
    })
    assert.ok(kept.length < 20 && !JSON.stringify(kept).includes('SEGREDO'))
    assert.deepEqual(outside, [])
  })
  test('página antiga guardada pelo navegador não volta depois de uma atualização', async () => {
    // Sem regra de cache e com data de 1980, o navegador guardaria a página por anos.
    const headers = { 'Last-Modified': 'Tue, 01 Jan 1980 00:00:00 GMT' }
    const old = await serve(0, headers)
    const context = await browser.newContext({ serviceWorkers: 'allow' })
    try {
      const page = await context.newPage()
      const at = `http://127.0.0.1:${old.address().port}/`
      await page.goto(at + 'ajuda/')
      await page.evaluate(() => navigator.serviceWorker.ready)
      await page.waitForFunction(() => navigator.serviceWorker.controller)
      const asked = []
      old.on('request', (req) => asked.push(req.url))
      await page.goto(at)
      await page.goto(at + 'ajuda/')
      assert.ok(asked.includes('/ajuda/'), 'a página precisa ser pedida de novo ao servidor')
    } finally {
      await context.close()
      old.close()
    }
  })
  test('acessibilidade e largura em todas as páginas', async () => {
    const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
    const paths = readdirSync('dist/arquivos_seguros/paginas', { recursive: true })
      .map((p) => String(p).replaceAll('\\', '/'))
      .filter((p) => p.endsWith('index.html'))
      .map((p) => p.replace(/index\.html$/, ''))
    assert.equal(paths.length, 40)
    const queue = [...paths]
    const bad = []
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        const page = await open()
        for (let path; (path = queue.pop()) !== undefined; ) {
          await page.goto(url + path)
          await page.setViewportSize({ width: 1366, height: 900 })
          if (/^$|^(?:remover|guias\/$|contato|guias\/o-que-e)/.test(path)) {
            await page.evaluate(axe)
            const found = await page.evaluate(async () =>
              (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] })).violations.map((v) => v.id + ' ' + v.nodes.map((n) => n.target)),
            )
            if (found.length) bad.push([path, found])
          }
          for (const width of [320, 390, 768, 1920]) {
            await page.setViewportSize({ width, height: 800 })
            if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push([path, width])
          }
        }
      }),
    )
    assert.deepEqual(bad, [])
  })
  test('teclado, busca nos guias e ajuda de instalação', async () => {
    const page = await open('guias/')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.className), 'skip')
    await page.fill('#search', 'localizacao celular')
    assert.ok((await page.locator('.card:visible').count()) >= 1)
    await page.fill('#search', 'zzzz')
    assert.ok(await page.isVisible('#empty'))
    await page.click('#install')
    assert.ok(await page.isVisible('#installation'))
    await page.keyboard.press('Escape')
    assert.ok(await page.isHidden('#installation'))
  })
})

test('arquivos de 1 GB no navegador, com pouca memória', async () => {
  // Navegador próprio: a medida não se mistura com a dos outros testes.
  const alone = await launch()
  const info = await alone.newBrowserCDPSession()
  const memory = async () => {
    const { processInfo } = await info.send('SystemInfo.getProcessInfo')
    const ids = processInfo.map((p) => p.id).join(',')
    const [command, ...args] =
      process.platform === 'win32'
        ? ['powershell', '-NoProfile', '-Command', `[long]((Get-Process -Id ${ids} -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum)`]
        : ['sh', '-c', `ps -o rss= -p ${ids} | awk '{s+=$1} END {printf "%d", s*1024}'`]
    const value = Number(execFileSync(command, args, { encoding: 'utf8' }).trim())
    assert.ok(value > 1e7, 'medida de memória inválida')
    return value / 1048576
  }
  try {
    const page = await alone.newPage()
    await page.goto(url)
    await page.waitForTimeout(500)
    const lines = []
    for (const kind of ['mp4', 'jpg', 'pdf']) {
      const file = join(dir, 'grande.' + kind)
      writeBig(kind, file)
      const base = await memory()
      const since = performance.now()
      await page.setInputFiles('#file', file)
      let peak = 0
      while ((await page.getAttribute('#drop', 'data-state')) !== 'done') {
        assert.equal(await page.textContent('#error'), '', kind)
        peak = Math.max(peak, await memory())
        assert.ok(performance.now() - since < 60000, kind + ' demorou demais')
      }
      const seconds = (performance.now() - since) / 1000
      peak = Math.max(peak, await memory())
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
      assert.ok(Math.abs(statSync(await download.path()).size - statSync(file).size) < 4096, kind)
      lines.push(`${kind} ${seconds.toFixed(1)} s, +${Math.round(peak - base)} MB`)
      assert.ok(peak - base < 400, `${kind} usou ${peak - base} MB a mais`)
      await download.delete()
      rmSync(file)
      await page.click('#done [data-reset]')
    }
    console.log('1 GB no navegador:', lines.join('; '))
  } finally {
    await alone.close()
  }
})

test('nenhum erro no console durante os testes', () => assert.deepEqual(errors, []))
