/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Temas de cor e enfeites de datas. Não usa banco: os ajustes são gravados no espelho em disco,
// que é de onde o site os lê a cada visita.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { launch, startSite } from './site.mjs'

const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const photo = (page, name) =>
  process.env.MCF_TELAS && page.waitForTimeout(500).then(() => page.screenshot({ path: join(process.env.MCF_TELAS, name + '.png') }))
let browser
before(async () => (browser = await launch()))
after(() => browser?.close())

/** Cada grupo tem o próprio site, para rodar ao mesmo tempo que os outros. */
async function visit(run) {
  const site = await startSite()
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  const problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  const set = (values) => writeFileSync(site.private('mcf-cache-ajustes.json'), JSON.stringify(values))
  try {
    await run({ site, page, set, open: (path = '') => page.goto(site.url + path) })
    assert.deepEqual([...problems, ...site.problems()], [])
  } finally {
    await page.close()
    await site.stop()
  }
}
describe('aparência', { concurrency: true }, () => {
  for (const group of [['padrao', 'claro', 'nevoa'], ['noite', 'marca', 'menta'], ['areia', 'rosa', 'grafite']])
    test('contraste nos temas ' + group.join(', '), () =>
      visit(async ({ page, set, open }) => {
        for (const base of group)
          for (const path of ['', 'guias/o-que-e-exif/', 'contato/']) {
            set({ 'tema.base': base, 'tema.sazonal_auto': '0' })
            await open(path)
            await page.evaluate(axe)
            const bad = await page.evaluate(async () =>
              (await axe.run(document, { runOnly: ['color-contrast'] })).violations.flatMap((v) => v.nodes.map((n) => n.target + ' ' + n.any[0].message)),
            )
            assert.deepEqual(bad, [], base + ' em /' + path)
            if (!path) await photo(page, 'tema-' + base)
          }
      }))
  for (const group of [['carnaval', 'maes', 'namorados', 'saojoao', 'pais'], ['halloween', 'blackfriday', 'natal', 'aniversario', 'padrao']])
    test('enfeites de ' + group.join(', '), () =>
      visit(async ({ page, set, open }) => {
        for (const day of group) {
          set({ 'tema.sazonal_forcar': day })
          await open()
          await page.waitForSelector('.campanha-ar')
          await photo(page, 'data-' + day)
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), day)
          assert.equal(await page.locator('.cartaz').count(), 1)
        }
        await page.click('[data-pausa]')
        assert.equal(await page.textContent('[data-pausa]'), 'Ligar efeitos')
        await open('guias/o-que-e-exif/')
        assert.equal(await page.locator('.campanha').count(), 1)
        assert.equal(await page.locator('.cartaz, .campanha-ar, #campanha-dados').count(), 0, 'leitura sem animação')
        await open('privacidade/')
        assert.equal(await page.locator('.campanha').count(), 0)
      }))
})
