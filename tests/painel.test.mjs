/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Instala o pacote em um banco vazio e percorre o painel como uma pessoa faria.
// Exige MCF_TEST_PASS e, se a porta não for 3306, MCF_TEST_PORT. Usa sempre o banco mcf_test.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { PHP, launch, startSite } from './site.mjs'

const bank = process.env.MCF_TEST_PASS
const port = process.env.MCF_TEST_PORT || '3306'
const EMAIL = 'dona@example.org'
let password = 'uma senha longa de teste'
let site, browser, page
const errors = []

const pdo = `$db=new PDO('mysql:host=127.0.0.1;port=${port};dbname=mcf_test;charset=utf8mb4','mcf_test',getenv('MCF_TEST_PASS'),[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);`
const sql = (query) =>
  JSON.parse(execFileSync(PHP, ['-r', pdo + '$q=$db->query($argv[1]);echo json_encode($q->columnCount()?$q->fetchAll(PDO::FETCH_ASSOC):[]);', '--', query], { encoding: 'utf8' }))
const wipe = () => {
  for (const row of sql('SHOW TABLES')) sql('DROP TABLE ' + Object.values(row)[0])
}
const photo = (name, width = 1440) =>
  process.env.MCF_TELAS && page.setViewportSize({ width, height: 900 }).then(() => page.screenshot({ path: join(process.env.MCF_TELAS, name + '.png'), fullPage: true }))
const press = (text) => Promise.all([page.waitForNavigation(), page.getByRole('button', { name: text, exact: true }).first().click()])
const open = (screen = '') => page.goto(site.url + 'admin/' + screen)
const main = () => page.innerText('main')

before(async () => {
  assert.ok(bank, 'Defina MCF_TEST_PASS para o usuário mcf_test de um banco descartável.')
  wipe()
  site = await startSite()
  // Códigos fictícios no lugar dos valores iniciais do pacote, que são do dono do site.
  writeFileSync(
    site.private('mcf-padroes.php'),
    "<?php return ['google.verificacao' => 'codigo_de_teste', 'google.medicao' => 'G-TESTE12345', 'adsense.cliente' => 'ca-pub-1234567890123456', 'adsense.fase' => 'analise'];",
  )
  browser = await launch()
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
})
after(async () => {
  await browser?.close()
  await site?.stop()
  if (bank) wipe()
})

test('sem instalação, o site abre e o painel orienta', async () => {
  await page.goto(site.url)
  assert.equal(await page.getAttribute('body', 'data-registro'), null)
  assert.equal((await page.context().cookies()).length, 0)
  await open()
  assert.match(await main(), /install\.php/)
  await page.goto(site.url + 'privacidade/')
  assert.match(await main(), /não registra as visitas/)
})

test('instalador recusa dados errados e conclui com os certos', async () => {
  await page.goto(site.url + 'install.php')
  const fill = async (values) => {
    for (const [name, value] of Object.entries(values)) await page.fill(`[name=${name}]`, value)
  }
  await page.click('summary')
  const good = { base: 'mcf_test', usuario: 'mcf_test', banco_senha: bank, host: '127.0.0.1', porta: port, email: EMAIL, senha: password, repetir: password }
  await fill({ ...good, repetir: password + 'x' })
  await press('Instalar')
  assert.match(await main(), /senhas estão diferentes/)
  await fill({ ...good, banco_senha: 'errada-de-proposito' })
  await press('Instalar')
  assert.match(await main(), /recusou o usuário ou a senha/)
  assert.ok(!existsSync(site.private('mcf-config.php')))
  await fill(good)
  await photo('install')
  await press('Instalar')
  assert.match(await main(), /Instalação concluída/)
  const config = readFileSync(site.private('mcf-config.php'), 'utf8')
  assert.ok(config.startsWith('<?php exit;') && !config.includes(password))
  assert.notEqual(sql('SELECT segredo FROM mcf_conta')[0].segredo, password)
  await press('Apagar instalador e abrir o painel')
  assert.ok(!site.has('public_html/install.php'))
  // Nada privado sai pela web.
  for (const path of ['mcf-config.php', '../arquivos_seguros/mcf-config.php', '.htaccess', '.user.ini']) {
    const r = await fetch(site.url + path)
    assert.ok(r.status >= 400, path + ' ' + r.status)
  }
})

test('entrada protegida contra senha errada, falsificação e dados soltos', async () => {
  const login = async (secret) => {
    await page.fill('[name=email]', EMAIL)
    await page.fill('[name=senha]', secret)
    await press('Entrar')
  }
  await photo('entrar', 900)
  await login('senha errada mesmo')
  assert.match(await main(), /incorretos/)
  const before = (await page.context().cookies()).find((c) => c.name === 'MCFPAINEL')
  assert.equal((await page.request.post(site.url + 'admin/', { form: { acao_painel: 'csv' } })).status(), 403)
  await login(password)
  assert.match(await main(), /Visão geral/)
  const cookie = (await page.context().cookies()).find((c) => c.name === 'MCFPAINEL')
  assert.ok(cookie.httpOnly && cookie.sameSite === 'Strict' && cookie.path === '/admin/' && cookie.value !== before.value)
  const stranger = await (await fetch(site.url + 'admin/')).text()
  assert.doesNotMatch(stranger, /Visão geral|dona@example/)
})

test('todas as telas abrem sem erro, em cinco larguras', async () => {
  const screens = ['inicio', 'relatorio', 'contato', 'seo', 'google', 'adsense', 'utm', 'revisao', 'temas', 'criador', 'config', 'smtp', 'copias', 'diagnostico', 'conta']
  const wide = []
  for (const name of screens) {
    await page.setViewportSize({ width: 1440, height: 900 })
    const response = await open('?t=' + name)
    assert.equal(response.status(), 200, name)
    assert.ok((await page.innerText('h1')).length > 3, name)
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(`${name} em ${width}`)
    }
    await photo('painel-' + name)
  }
  await open()
  await photo('painel-inicio-cel', 390)
  assert.deepEqual(wide, [])
  assert.deepEqual(site.problems(), [])
})

const enter = async (secret = password) => {
  await open()
  await page.fill('[name=email]', EMAIL)
  await page.fill('[name=senha]', secret)
  await press('Entrar')
}
const set = (values) => {
  for (const [key, value] of Object.entries(values))
    sql(`REPLACE INTO mcf_ajustes (chave, valor, atualizado_em) VALUES ('${key}', '${value}', UTC_TIMESTAMP())`)
  for (const name of ['ajustes', 'seo', 'revisoes']) rmSync(site.private(`mcf-cache-${name}.json`), { force: true })
}
const count = (where) => Number(sql('SELECT COUNT(*) n FROM mcf_eventos WHERE ' + where)[0].n)
const until = async (check, what) => {
  for (let i = 0; i < 40; i++) {
    if (check()) return
    await wait(100)
  }
  assert.fail(what)
}

test('uso da ferramenta: registra etapas, sem nome nem conteúdo do arquivo', async () => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const visitor = await context.newPage()
  const bodies = []
  visitor.on('request', (r) => r.method() === 'POST' && bodies.push([r.url(), r.postData() || '']))
  await visitor.goto(site.url + '?privado=SEGREDO')
  assert.equal(await visitor.getAttribute('body', 'data-registro'), 'on')
  const cookie = (await context.cookies()).find((c) => c.name === 'mcf_visita')
  assert.ok(cookie?.httpOnly, 'o cookie sai antes do conteúdo')
  await visitor.goto(site.url + 'guias/')
  await visitor.goto(site.url)
  await visitor.setInputFiles('#file', { name: 'SEGREDO.png', mimeType: 'image/png', buffer: readFileSync('public/icon-192.png') })
  await visitor.waitForSelector('#download[href]')
  await Promise.all([visitor.waitForEvent('download'), visitor.click('#download')])
  await visitor.click('#done [data-reset]')
  await visitor.setInputFiles('#file', { name: 'SEGREDO.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('SEGREDO') })
  await visitor.waitForSelector('#error:not(:empty)')
  await until(() => count("acao='descarte'") && count("resultado='negado' AND acao='validacao'"), 'eventos do motor')
  for (const op of ['selecao', 'validacao', 'leitura', 'imagem', 'conferencia', 'limpeza', 'download', 'descarte'])
    assert.ok(count(`acao='${op}' AND resultado='ok'`), op)
  const rows = sql("SELECT * FROM mcf_eventos WHERE grupo IN ('motor','pagina')")
  assert.equal(new Set(rows.map((r) => r.visitante)).size, 1, 'um navegador, um identificador')
  assert.equal(rows.filter((r) => r.grupo === 'pagina').length, 3)
  assert.doesNotMatch(JSON.stringify([bodies, rows]), /SEGREDO|\.exe/)
  assert.ok(bodies.every(([url]) => url.endsWith('registro.php')))
  await context.close()
})

test('registro recusa origem estranha e qualquer texto fora da lista', async () => {
  const id = 'a'.repeat(32)
  const send = (body, headers = {}) =>
    fetch(site.url + 'registro.php', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'X-MCF': '1', 'Content-Type': 'application/json', ...headers } })
  assert.equal((await fetch(site.url + 'registro.php')).status, 405)
  assert.equal((await send([], { Origin: 'https://example.org' })).status, 403)
  assert.equal((await send([], { 'X-MCF': '' })).status, 403)
  for (const bad of [[], [['login', 'ok', '', id, 0]], [['download', 'ok', 'nome do arquivo', id, 0]], [['download', 'ok', 'png', id, -1]], [['download', 'ok', 'png', 'x', 1]], { a: 1 }])
    assert.equal((await send(bad)).status, 422, JSON.stringify(bad))
  assert.equal((await send('z'.repeat(9000))).status, 413)
  assert.equal((await send([['download', 'ok', 'mp4', id, 5]])).status, 204)
})

// ---------- Horários ----------
const SP = 'America/Sao_Paulo'
/** Um momento escrito no relógio de um fuso: '31/12/2026 21:43:10'. */
const clock = (ms, timeZone = SP) => new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'short', timeStyle: 'medium' }).format(ms).replace(',', '')
const utcText = (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 23)
const moment = (row) => Date.parse(row.momento.replace(' ', 'T') + 'Z')

test('horários: o dia vai de meia-noite a meia-noite em Brasília, na tela, no filtro e no CSV', async () => {
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: SP }).format(Date.now() - 864e5) // ontem, AAAA-MM-DD
  const start = Date.parse(day + 'T00:00:00-03:00')
  const end = start + 864e5
  for (const at of [start - 1, start, end - 1, end])
    sql(`INSERT INTO mcf_eventos (momento,grupo,acao,resultado,pagina,formato,tarefa,origem,ip,visitante,dispositivo) VALUES ('${utcText(at)}','motor','download','ok','/','bmp','','navegador','10.0.0.9',REPEAT('9',32),'Móvel')`)
  await open('?t=relatorio')
  await page.fill('[name=de]', day)
  await page.fill('[name=ate]', day)
  await page.selectOption('select[name=formato]', 'bmp')
  await press('Aplicar filtros')
  const shown = day.split('-').reverse().join('/')
  assert.deepEqual((await page.locator('tbody tr td:first-child').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').replace(/ · #\d+/, '')), [`${shown} 23:59:59,999`, `${shown} 00:00:00,000`])
  assert.equal((await page.innerText('.bars')).replace(/\s+/g, ' ').trim(), `2 ${shown.slice(0, 5)}`)
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar CSV' }).click()])
  const csv = readFileSync(await file.path(), 'utf8').trim().split('\n')
  assert.equal(csv.length, 3)
  assert.ok(csv[2].includes(`"${shown} 00:00:00,000";"${utcText(start)}"`), csv[2])
  await press('Limpar filtros')
  sql("DELETE FROM mcf_eventos WHERE formato = 'bmp'")
  assert.doesNotMatch(await main(), /horário UTC/)
})

test('fuso do visitante: chega já na primeira página, acompanha as etapas e aparece com a hora local', async () => {
  const visit = async (timezoneId, run) => {
    const context = await browser.newContext({ timezoneId, serviceWorkers: 'block' })
    const visitor = await context.newPage()
    const posts = []
    visitor.on('request', (r) => r.url().endsWith('registro.php') && posts.push(JSON.parse(r.postData())))
    await visitor.goto(site.url)
    await run(visitor, posts)
    const cookie = (await context.cookies()).find((c) => c.name === 'mcf_visita')
    await context.close()
    return cookie && decodeURIComponent(cookie.value)
  }
  const zones = (where) => sql(`SELECT fuso, COUNT(*) n FROM mcf_eventos WHERE ${where} GROUP BY fuso`).map((r) => [r.fuso, Number(r.n)])
  const cookie = await visit('America/Manaus', async (visitor, posts) => {
    await until(() => zones("fuso='America/Manaus'").length, 'fuso da primeira página')
    await visitor.goto(site.url + 'ajuda/')
    assert.equal(await visitor.getAttribute('body', 'data-fuso'), 'America/Manaus')
    await visitor.waitForTimeout(1300)
    assert.deepEqual(posts, [{ fuso: 'America/Manaus', eventos: [] }], 'informa uma vez só')
    await visitor.goto(site.url + 'contato/')
    await visitor.fill('[name=name]', 'Ana')
    await visitor.fill('[name=email]', 'ana@example.org')
    await visitor.fill('[name=message]', 'Escrevo de Manaus, uma hora antes.')
    await visitor.check('[name=consent]')
    await visitor.click('#contact button')
    await visitor.waitForFunction(() => /enviada/.test(document.querySelector('#answer').textContent))
  })
  assert.match(cookie, /^[a-f0-9]{32}\.\d{10}\.America\/Manaus\.[a-f0-9]{64}$/)
  assert.deepEqual(zones(`visitante='${cookie.slice(0, 32)}' AND grupo='pagina'`), [['America/Manaus', 3]])
  // Quem sai antes de um segundo também conta.
  await visit('Asia/Tokyo', async (visitor) => {
    await visitor.goto('about:blank')
    await until(() => zones("fuso='Asia/Tokyo'").length, 'fuso de quem saiu logo')
  })
  await open('?t=relatorio')
  const text = await main()
  assert.match(text, /Fuso dos visitantes[\s\S]+Manaus, UTC−4[\s\S]+Tóquio, UTC\+9/)
  await page.selectOption('select[name=fuso]', 'America/Manaus')
  await press('Aplicar filtros')
  const row = await page.locator('tbody tr', { hasText: '/ajuda/' }).innerText()
  const at = moment(sql("SELECT momento FROM mcf_eventos WHERE fuso='America/Manaus' AND pagina='/ajuda/'")[0])
  assert.ok(row.includes(clock(at).slice(11)) && row.includes('Hora local: ' + clock(at, 'America/Manaus').slice(11)), row)
  assert.equal(await page.locator('tbody tr', { hasText: 'Tóquio' }).count(), 0)
  await press('Limpar filtros')
  await open('?t=contato')
  const sent = Date.parse(sql("SELECT criado_em FROM mcf_contatos WHERE nome='Ana'")[0].criado_em.replace(' ', 'T') + 'Z')
  assert.ok((await main()).includes(`${clock(sent)} em Brasília · ${clock(sent, 'America/Manaus').slice(11)} para quem escreveu (Manaus, UTC−4)`))
  sql("DELETE FROM mcf_contatos WHERE nome='Ana'")
  sql("DELETE FROM mcf_limites")
})

test('instante real: cada etapa leva a hora em que aconteceu, não a hora em que chegou', async () => {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const visitor = await context.newPage()
  await visitor.goto(site.url)
  await visitor.setInputFiles('#file', { name: 'a.png', mimeType: 'image/png', buffer: readFileSync('public/icon-512.png') })
  await visitor.waitForSelector('#download[href]')
  // O navegador trava logo depois do clique: o aviso sai com mais de um segundo de atraso.
  const clicked = await visitor.evaluate(() => {
    document.querySelector('#download').click()
    const at = Date.now()
    while (Date.now() - at < 1200);
    return at
  })
  const last = () => sql("SELECT * FROM mcf_eventos WHERE acao='download' ORDER BY id DESC LIMIT 1")[0]
  await until(() => last() && Math.abs(moment(last()) - clicked) < 60000 && last().formato === 'png', 'download registrado')
  assert.ok(Math.abs(moment(last()) - clicked) < 300, `${moment(last()) - clicked} ms de erro`)
  const steps = Object.fromEntries(sql(`SELECT * FROM mcf_eventos WHERE tarefa='${last().tarefa}'`).map((r) => [r.acao, r]))
  const order = ['selecao', 'leitura', 'imagem', 'conferencia', 'limpeza', 'download'].map((op) => moment(steps[op]))
  assert.deepEqual(order, order.toSorted((a, b) => a - b))
  const measured = moment(steps.limpeza) - moment(steps.selecao)
  assert.ok(Math.abs(measured - Number(steps.limpeza.duracao)) < 80, `${measured} ms entre os registros, ${steps.limpeza.duracao} ms medidos`)
  await context.close()
})

test('relógio do painel: hora de Brasília, igual à do banco e comparada à do aparelho', async () => {
  await open('?t=diagnostico')
  const seconds = (text) => Date.parse(text.replace(/(\d+)\/(\d+)\/(\d+) /, '$3-$2-$1T') + '-03:00') / 1000
  const first = seconds(await page.innerText('[data-relogio]'))
  assert.ok(Math.abs(first - Date.now() / 1000) < 2, 'diferença de ' + (first - Date.now() / 1000))
  await page.waitForTimeout(2100)
  assert.ok(Math.abs(seconds(await page.innerText('[data-relogio]')) - Date.now() / 1000) < 2, 'o relógio anda')
  assert.match(await page.innerText('tr:has-text("Relógio do PHP e do banco")'), /Iguais, com \d+ ms[\s\S]+Certo/)
  assert.match(await page.innerText('[data-precisao]'), /menos de 3 segundos[\s\S]+Certo/)
  assert.match(await main(), /3h daqui, programe 6h, ou 0 6 \* \* \*/)
  // Aparelho com o relógio errado: o painel avisa e continua mostrando a hora certa.
  const device = await browser.newContext({ storageState: await page.context().storageState() })
  const wrong = await device.newPage()
  await wrong.addInitScript(() => {
    const real = Date.now
    Date.now = () => real() + 600000
  })
  await wrong.goto(site.url + 'admin/?t=diagnostico')
  assert.match(await wrong.innerText('[data-precisao]'), /está 600 s adiantado[\s\S]+Atenção/)
  assert.ok(Math.abs(seconds(await wrong.innerText('[data-relogio]')) - Date.now() / 1000) < 2)
  await device.close()
})

test('contato: valida, guarda no painel e limita o envio', async () => {
  const visitor = await browser.newPage()
  await visitor.goto(site.url + 'contato/')
  const write = async () => {
    await visitor.fill('[name=name]', 'Maria <b>Silva</b>')
    await visitor.fill('[name=email]', 'maria@example.org')
    await visitor.selectOption('[name=subject]', 'Privacidade e LGPD')
    await visitor.fill('[name=message]', 'Quero saber quais dados existem. <script>alert(1)</script>')
    await visitor.check('[name=consent]')
    await visitor.click('#contact button')
    await visitor.waitForFunction(() => !/^(?:Enviando…)?$/.test(document.querySelector('#answer').textContent))
    return visitor.textContent('#answer')
  }
  assert.match(await write(), /Mensagem enviada/)
  for (const patch of [{ website: 'x' }, { subject: 'Compre agora' }, { email: 'a@b' }, { message: 'curta' }, { consent: '' }]) {
    const body = new URLSearchParams({ name: 'Maria', email: 'maria@example.org', subject: 'Sugestão', message: 'mensagem com tamanho certo', consent: '1', ...patch })
    const r = await fetch(site.url + 'api.php?action=contact', { method: 'POST', body, headers: { 'X-MCF': '1' } })
    assert.equal(r.status, 422, JSON.stringify(patch))
  }
  assert.match(await write(), /Mensagem enviada/)
  assert.match(await write(), /Mensagem enviada/)
  assert.match(await write(), /há pouco/)
  assert.equal(Number(sql('SELECT COUNT(*) n FROM mcf_contatos')[0].n), 3)
  assert.equal((await fetch(site.url + 'api.php?action=clean', { method: 'POST', headers: { 'X-MCF': '1' } })).status, 404, 'não existe rota para enviar arquivo')
  await visitor.close()
  await open('?t=contato')
  assert.match(await main(), /Maria <b>Silva<\/b>/)
  await photo('painel-contato')
  await press('Marcar como lida')
  assert.match(await main(), /marcada como lida/)
})

test('senha do e-mail não aparece no histórico, no espelho em disco nem na tela', async () => {
  await open('?t=smtp')
  await page.fill('[name=smtp_google_email]', 'conta@gmail.com')
  await page.fill('[name=smtp_google_senha]', 'abcd efgh ijkl mnop')
  await press('Salvar SMTP do Google')
  assert.match(await main(), /salvo/)
  assert.equal(sql("SELECT valor FROM mcf_ajustes WHERE chave='smtp.google_senha'")[0].valor, 'abcdefghijklmnop')
  assert.match(sql("SELECT detalhe FROM mcf_historico WHERE alvo='smtp.google_senha'")[0].detalhe, /oculto/)
  await page.goto(site.url)
  assert.ok(existsSync(site.private('mcf-cache-ajustes.json')))
  assert.ok(!readFileSync(site.private('mcf-cache-ajustes.json'), 'utf8').includes('abcdefghijklmnop'))
  await open('?t=smtp')
  assert.ok(!(await page.content()).includes('abcdefghijklmnop'))
  await page.check('[name=smtp_limpar_senha]')
  await press('Salvar SMTP do Google')
})

test('filtros, vínculo entre eventos e CSV', async () => {
  await open('?t=relatorio')
  await page.selectOption('select[name=grupo]', 'motor')
  await press('Aplicar filtros')
  assert.equal(await page.inputValue('select[name=grupo]'), 'motor')
  assert.ok((await page.locator('tbody tr').count()) > 5)
  assert.doesNotMatch(await page.innerText('tbody'), /Administração/)
  await page.locator('button[name=ver_tarefa]').first().click()
  await page.waitForSelector('.fields input[name=tarefa]:not([value=""])')
  assert.equal(new Set(await page.locator('[name=ver_tarefa]').allInnerTexts()).size, 1)
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar CSV' }).click()])
  const csv = readFileSync(await file.path(), 'utf8')
  assert.match(csv, /^\ufeffEvento;"Data e hora \(Brasília\)";"Data e hora \(UTC\)"/)
  assert.doesNotMatch(csv, /SEGREDO|Administração/)
  await page.fill('[name=ip]', 'texto inválido')
  await press('Aplicar filtros')
  assert.match(await main(), /Confira o IP/)
  await press('Limpar filtros')
})

test('backup cifrado, restauração, rotina e prazo de 90 dias', async () => {
  await open('?t=copias')
  const key = await page.innerText('pre')
  await press('Criar backup cifrado agora')
  assert.match(await main(), /criado e conferido/)
  const name = (await main()).match(/manual-[\w-]+\.mcfb/)[0]
  // O nome leva a hora de Brasília. Os de versões anteriores, em UTC, aparecem convertidos.
  const stamp = name.match(/^manual-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-brt-/)
  const made = `${stamp[3]}/${stamp[2]}/${stamp[1]} ${stamp[4]}:${stamp[5]}:${stamp[6]}`
  assert.ok(Math.abs(Date.parse(`${stamp[1]}-${stamp[2]}-${stamp[3]}T${stamp[4]}:${stamp[5]}:${stamp[6]}-03:00`) - Date.now()) < 20000, name)
  const legacy = site.private('mcf-copias/manual-20261230-020000-aaaaaa.mcfb')
  writeFileSync(legacy, readFileSync(site.private('mcf-copias/' + name)))
  await open('?t=copias')
  assert.ok((await main()).includes(made) && (await main()).includes('29/12/2026 23:00:00'))
  rmSync(legacy)
  assert.ok(!readFileSync(site.private('mcf-copias/' + name)).includes(EMAIL))
  set({ 'site.nome': 'Nome trocado' })
  await open('?t=copias')
  await page.fill('[name=chave]', 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA')
  await page.click('button[data-confirmar^="Restaurar"]')
  await Promise.all([page.waitForNavigation(), page.click('dialog [value=sim]')])
  assert.match(await main(), /Chave incorreta/)
  await page.fill('[name=chave]', key)
  await page.click('button[data-confirmar^="Restaurar"]')
  await Promise.all([page.waitForNavigation(), page.click('dialog [value=sim]')])
  assert.match(await main(), /restaurado/)
  await open('?t=config')
  assert.equal(await page.inputValue('[name=site_nome]'), 'Meta Clean Free')
  sql("UPDATE mcf_eventos SET momento = UTC_TIMESTAMP() - INTERVAL 91 DAY WHERE acao = 'visita'")
  const out = execFileSync(PHP, [site.private('rotina.php')], { encoding: 'utf8' })
  assert.match(out, /removidos: [1-9]\d*\. Backup criado: diaria-/)
  assert.equal(count("acao='visita'"), 0)
  await open('?t=diagnostico')
  await press('Executar agora')
  assert.match(await main(), /já existe/)
})

test('buscadores: cabeçalho, dados estruturados, sitemap, robots e ads.txt', async () => {
  set({ 'site.url': 'https://exemplo.com.br/', 'site.responsavel': 'Empresa Exemplo', 'site.email': 'privacidade@example.org' })
  const get = async (path) => (await fetch(site.url + path)).text()
  const map = await get('sitemap.xml')
  const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  assert.equal(urls.length, 40)
  assert.match(await get('robots.txt'), /Disallow: \/admin\/[\s\S]+Sitemap: https:\/\/exemplo\.com\.br\/sitemap\.xml/)
  assert.equal(await get('ads.txt'), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n')
  const titles = new Set()
  await Promise.all(
    urls.map(async (url) => {
      const path = url.replace('https://exemplo.com.br/', '')
      const html = await get(path)
      const pick = (re) => re.exec(html)?.[1]
      const title = pick(/<title>([^<]+)/)
      assert.ok([...title].length <= 65, title)
      titles.add(title)
      assert.equal(pick(/rel="canonical" href="([^"]+)/), url)
      assert.equal(pick(/og:url" content="([^"]+)/), url)
      assert.match(pick(/name="robots" content="([^"]+)/), /^index, follow/)
      const graph = JSON.parse(pick(/ld\+json">(.+?)<\/script>/))['@graph']
      const types = graph.map((n) => n['@type'])
      assert.ok(types.includes('Organization') && types.includes('WebSite'))
      if (path) assert.equal(graph.find((n) => n['@type'] === 'BreadcrumbList').itemListElement.at(-1).item, url)
      if (/^guias\/./.test(path)) {
        // Data com fuso: sem ele, o buscador usaria o do robô.
        assert.match(graph.find((n) => n['@type'] === 'Article').datePublished, /^20\d\d-\d\d-\d\dT00:00:00-0[23]:00$/)
        assert.match(pick(/article:modified_time" content="([^"]+)/), /T00:00:00-0[23]:00$/)
      }
      if (path === '' || path.startsWith('remover-')) assert.ok(types.includes('WebApplication'))
      assert.equal(html.includes('google-site-verification'), path === '')
      assert.doesNotMatch(html, /<!--\/?[a-z-]+-->/, 'marcador esquecido em /' + path)
    }),
  )
  assert.equal(titles.size, 40)
  // Imagem usada quando o endereço é colado em um aplicativo de mensagens.
  const share = Buffer.from(await (await fetch(site.url + 'compartilhar.png')).arrayBuffer())
  assert.deepEqual([share.toString('latin1', 1, 4), share.readUInt32BE(16), share.readUInt32BE(20)], ['PNG', 1200, 630])
  for (const path of ['privacidade/', 'lgpd/', 'sobre/', 'contato/']) assert.match(await get(path), /Empresa Exemplo[\s\S]+privacidade@example\.org/)
  // Ocultar uma página tira do mapa e da busca.
  await open('?t=seo&rota=/ajuda/')
  await page.fill('[name=titulo]', 'Ajuda <nova> & "melhor"')
  await page.check('[name=oculta]')
  await press('Salvar página')
  assert.ok(!(await get('sitemap.xml')).includes('/ajuda/'))
  const hidden = await get('ajuda/')
  assert.match(hidden, /noindex, follow/)
  assert.match(hidden, /Ajuda &lt;nova&gt; &amp; &quot;melhor&quot;/)
  assert.equal((await fetch(site.url + 'nao-existe/')).status, 404)
  assert.equal((await fetch(site.url + 'pages/lgpd.php', { redirect: 'manual' })).headers.get('location'), '/lgpd/')
})

test('Google: nada antes da escolha, recusa sem perfil, aprovação por guia e política coerente', async () => {
  const guide = 'guias/o-que-e-exif/'
  set({ 'adsense.fase': 'aprovado', 'adsense.consentimento_ok': '1', 'adsense.meio': '1234567890', 'adsense.fim': '1234567891' })
  const html = async (path) => (await fetch(site.url + path)).text()
  assert.doesNotMatch(await html(guide), /adsbygoogle/, 'guia sem aprovação não tem anúncio')
  await open('?t=revisao')
  await page.click('button[data-confirmar^="Marcar todos"]')
  await Promise.all([page.waitForNavigation(), page.click('dialog [value=sim]')])
  assert.match(await main(), /27 guias aprovados/)
  assert.equal((await html(guide)).match(/class="adsbygoogle"/g).length, 2)
  for (const path of ['', 'remover-metadados-de-pdf/', 'privacidade/', 'contato/']) assert.doesNotMatch(await html(path), /adsbygoogle|data-client="ca-pub/)
  assert.match(await html('privacidade/'), /Google AdSense[\s\S]+sem personalização/)
  assert.match(await html('cookies/'), /Google Analytics/)

  const context = await browser.newContext({ serviceWorkers: 'block' })
  const visitor = await context.newPage()
  const asked = [],
    problems = []
  visitor.on('pageerror', (e) => problems.push(e.message))
  visitor.on('console', (m) => /Content Security Policy/i.test(m.text()) && problems.push(m.text()))
  await context.route(/^https:\/\//, (route) => {
    asked.push(new URL(route.request().url()).hostname)
    return route.fulfill({ contentType: 'text/javascript', body: 'window.__google=(window.__google||0)+1', headers: { 'access-control-allow-origin': '*' } })
  })
  const response = await visitor.goto(site.url + guide + '?utm_source=teste&utm_campaign=foto&nome=pessoal')
  assert.match(response.headers()['content-security-policy'], /'strict-dynamic'.*'unsafe-eval'/)
  await visitor.waitForSelector('#consent')
  if (process.env.MCF_TELAS) await visitor.screenshot({ path: join(process.env.MCF_TELAS, 'consentimento.png') })
  assert.deepEqual(asked, [])
  // Com a barra aberta, o rodapé continua ao alcance.
  for (const width of [390, 1366]) {
    await visitor.setViewportSize({ width, height: 768 })
    for (const link of ['Contato', 'LGPD']) await visitor.locator('footer a', { hasText: link }).click({ trial: true })
  }
  await visitor.click('#consent [value=reject]')
  assert.equal(await visitor.evaluate(() => document.body.style.paddingBottom), '')
  await visitor.waitForFunction(() => window.__google === 1)
  assert.deepEqual(asked, ['pagead2.googlesyndication.com'])
  assert.equal(await visitor.evaluate(() => window.adsbygoogle.requestNonPersonalizedAds), 1)
  await visitor.waitForTimeout(150)
  await visitor.reload()
  await visitor.waitForFunction(() => window.__google === 1)
  assert.ok(await visitor.isHidden('#consent'), 'a escolha é lembrada')
  await visitor.click('#privacy-choices')
  await visitor.check('#consent [name=stats]')
  await visitor.click('#consent [value=save]')
  await visitor.waitForFunction(() => window.__google === 2)
  const config = await visitor.evaluate(() => [...window.dataLayer].find((x) => x[0] === 'config')[2])
  assert.equal(config.campaign_source, 'teste')
  assert.ok(!JSON.stringify(config).includes('pessoal'))
  assert.deepEqual(problems, [])
  await context.close()
  // Página sem anúncio mantém a lista fechada de origens.
  assert.match((await fetch(site.url)).headers.get('content-security-policy'), /default-src 'self'/)
  assert.match((await fetch(site.url, { headers: { 'X-MCF-Cache': '1' } }).then((r) => r.text())), /<body>/)
})

test('conta: troca de senha derruba as outras sessões e a recuperação exige a hospedagem', async () => {
  const other = await browser.newContext()
  const second = await other.newPage()
  await second.goto(site.url + 'admin/')
  await second.fill('[name=email]', EMAIL)
  await second.fill('[name=senha]', password)
  await Promise.all([second.waitForNavigation(), second.click('button.primary')])
  assert.match(await second.innerText('main'), /Visão geral/)
  await open('?t=conta')
  const fresh = 'outra senha longa de teste'
  const form = page.locator('form', { has: page.locator('[name=confirmar]') })
  await form.locator('[name=atual]').fill(password)
  await form.locator('[name=senha]').fill(fresh)
  await form.locator('[name=confirmar]').fill(fresh)
  await press('Salvar e sair')
  assert.match(await main(), /sessões foram encerradas/)
  await second.reload()
  assert.match(await second.innerText('main'), /Entre de novo|Entrar no painel/)
  await other.close()
  await enter()
  assert.match(await main(), /incorretos/)
  // Sem o arquivo na pasta privada, a recuperação não anda.
  await page.click('text=Esqueci minha senha')
  const code = await page.innerText('pre')
  const recover = async () => {
    await page.fill('[name=email]', EMAIL)
    await page.fill('[name=senha]', password)
    await page.fill('[name=confirmar]', password)
    await press('Salvar novo acesso')
  }
  await recover()
  assert.match(await main(), /não foi encontrado/)
  writeFileSync(site.private('mcf-recuperar.txt'), code + '\n')
  await recover()
  assert.match(await main(), /Novo acesso salvo/)
  assert.ok(!existsSync(site.private('mcf-recuperar.txt')))
  await enter()
  assert.match(await main(), /Visão geral/)
})

test('atualização de uma instalação anterior: cria o que falta, esconde a senha antiga e mantém os ajustes', async () => {
  rmSync(site.private('mcf-esquema.txt'))
  sql('DROP TABLE mcf_contatos')
  sql("INSERT INTO mcf_historico (acao, alvo, detalhe) VALUES ('ajuste', 'smtp.google_senha', 'Senha de app do Google (16 dígitos): abcdefghijklmnop')")
  sql("DELETE FROM mcf_ajustes WHERE chave = 'adsense.cliente'")
  set({ 'motor.exiftool_path': '/usr/bin/exiftool', 'google.medicao': 'G-DODONO123' })
  const shared = (name) => join(site.dir, 'public_html', name)
  mkdirSync(shared('outro'))
  writeFileSync(shared('outro/index.html'), 'Página do dono, sem relação com o sistema')
  for (const old of ['index.html', 'contato/index.html', 'guias/o-que-e-exif/index.html']) writeFileSync(shared(old), '<title>Meta Clean Free</title>')
  for (const table of ['mcf_eventos']) sql(`ALTER TABLE ${table} DROP COLUMN fuso`)
  // As datas móveis de 2026 que o painel gravava saem; a que o dono escolheu fica.
  set({ 'tema.calendario': JSON.stringify({ carnaval: { ativo: true, inicio: '02-03', fim: '02-18' }, natal: { ativo: true, inicio: '11-20', fim: '12-31' } }) })
  // Dez visitas ao mesmo tempo, sem ninguém abrir o painel: a primeira atualiza o banco, as outras esperam.
  const visits = count("grupo='pagina'")
  const answers = await Promise.all(Array.from({ length: 10 }, () => fetch(site.url + 'ajuda/')))
  assert.ok(answers.every((r) => r.status === 200))
  await until(() => count("grupo='pagina'") === visits + 10, 'visitas registradas depois da atualização')
  assert.equal(sql("SHOW COLUMNS FROM mcf_contatos LIKE 'fuso'").length, 1)
  const calendar = JSON.parse(sql("SELECT valor FROM mcf_ajustes WHERE chave='tema.calendario'")[0].valor)
  assert.deepEqual([calendar.carnaval, calendar.natal.inicio], [{ ativo: true }, '11-20'])
  await open()
  assert.match(await main(), /Visão geral/)
  assert.equal(Number(sql('SELECT COUNT(*) n FROM mcf_contatos')[0].n), 0)
  assert.equal(Number(sql("SELECT COUNT(*) n FROM mcf_historico WHERE detalhe LIKE '%abcdefghijklmnop%'")[0].n), 0)
  const now = Object.fromEntries(sql('SELECT chave, valor FROM mcf_ajustes').map((r) => [r.chave, r.valor]))
  assert.equal(now['google.medicao'], 'G-DODONO123')
  assert.equal(now['motor.exiftool_path'], undefined)
  assert.equal(now['adsense.cliente'], 'ca-pub-1234567890123456', 'valor inicial que faltava')
  assert.ok(existsSync(site.private('mcf-esquema.txt')))
  for (const old of ['index.html', 'contato/index.html', 'guias/o-que-e-exif/index.html']) assert.ok(!existsSync(shared(old)), old)
  assert.ok(existsSync(shared('outro/index.html')), 'arquivo que não é do sistema fica')
  // Depois de uma troca de versão, o navegador de quem administra esquece as páginas antigas, uma vez.
  writeFileSync(site.private('core/versao.php'), "<?php return 'depois';")
  const cleared = async () => (await page.request.get(site.url + 'admin/')).headers()['clear-site-data']
  assert.deepEqual([await cleared(), await cleared()], ['"cache"', undefined])
})

test('aparência: salvar a tela não congela as datas que mudam a cada ano', async () => {
  await open('?t=temas')
  await page.fill('[name=saz_inicio_natal]', '11-25')
  await press('Salvar aparência')
  const saved = JSON.parse(sql("SELECT valor FROM mcf_ajustes WHERE chave='tema.calendario'")[0].valor)
  assert.equal(saved.natal.inicio, '11-25')
  for (const name of ['carnaval', 'maes', 'pais', 'blackfriday', 'halloween']) assert.equal(saved[name].inicio, undefined, name)
})

test('tentativas de senha são limitadas e nada ficou no registro de erros', async () => {
  await page.click('button[aria-label="Sair"]')
  for (let i = 0; i < 9; i++) await enter('tentativa ' + i)
  assert.match(await main(), /Muitas tentativas/)
  assert.deepEqual(site.problems(), [])
  assert.deepEqual(errors, [])
})
