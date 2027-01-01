/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Partes do PHP que não precisam de banco: entrega das páginas em cada tipo de servidor, endereço do
// site, datas móveis, proxy, sintaxe e e-mail.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer as createPlain } from 'node:net'
import { after, before, describe, test } from 'node:test'
import { TLSSocket, createServer as createTls } from 'node:tls'
import { EXTENSIONS } from '../src/formats.js'
import { buildPages } from '../scripts/pages.mjs'
import { PHP, startSite } from './site.mjs'

const dir = mkdtempSync(join(tmpdir(), 'mcf-php-'))
before(() => cpSync('dist', dir, { recursive: true }))
after(() => rmSync(dir, { recursive: true, force: true }))
const code = (body) => `require ${JSON.stringify(join(dir, 'arquivos_seguros/bootstrap.php').replaceAll('\\', '/'))};${body}`
const php = (body, settings = {}) => {
  writeFileSync(join(dir, 'arquivos_seguros/mcf-cache-ajustes.json'), JSON.stringify(settings))
  return JSON.parse(execFileSync(PHP, ['-r', code(`echo json_encode((static function () {${body}})());`)], { encoding: 'utf8' }))
}

test('todo o PHP do pacote é válido', () => {
  const files = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.php'))
  assert.ok(files.length > 35)
  const list = files.map((f) => join('dist', f))
  const out = execFileSync(PHP, ['-r', `foreach (array_slice($argv, 1) as $f) { $t = file_get_contents($f); try { token_get_all($t, TOKEN_PARSE); } catch (Throwable $e) { echo $f, ' ', $e->getMessage(), "\\n"; } if (!str_starts_with($t, '<?php')) echo $f, " saída antes do código\\n"; }`, '--', ...list], { encoding: 'utf8' })
  assert.equal(out, '')
})
// Uma página entregue sem passar pelo PHP perde formulário, privacidade, dados de busca e anúncios.
describe('toda página passa pelo painel', { concurrency: true }, () => {
  const routes = buildPages().catalog.map((p) => p.path)
  for (const [name, env, options] of [
    ['LiteSpeed', { MCF_SERVIDOR: 'litespeed' }],
    ['Apache', { MCF_SERVIDOR: 'apache' }],
    ['servidor sem .htaccess', {}, { rules: false }],
  ])
    test(name, async () => {
      const site = await startSite(env, options)
      try {
        assert.equal(routes.length, 40)
        for (const route of routes) {
          const response = await fetch(site.url + route.slice(1), { redirect: 'manual' })
          const html = await response.text()
          assert.equal(response.status, 200, route)
          assert.match(response.headers.get('content-security-policy') || '', /nonce-/, route + ' saiu sem o PHP')
          assert.doesNotMatch(html, /<!--\/?[a-z-]+-->|não está disponível nesta instalação/, route)
        }
        const direct = await fetch(site.url + 'contato/index.php', { redirect: 'manual' })
        assert.deepEqual([direct.status, direct.headers.get('location')], [301, '/contato/'])
        if (!options) assert.equal((await fetch(site.url + 'contato')).url, site.url + 'contato/')
        assert.equal((await fetch(site.url + 'pagina.php')).status, 404)
        assert.deepEqual(site.problems(), [])
      } finally {
        await site.stop()
      }
    })
  test('página fixa de versão anterior não toma o lugar da atual', async () => {
    const site = await startSite()
    try {
      writeFileSync(join(site.dir, 'public_html/contato/index.html'), 'Meta Clean Free antigo')
      assert.doesNotMatch(await (await fetch(site.url + 'contato/')).text(), /antigo/)
    } finally {
      await site.stop()
    }
  })
  test('.htaccess de versão anterior que ficou no servidor não derruba o site', async () => {
    const site = await startSite()
    try {
      const file = join(site.dir, 'public_html/.htaccess')
      const rule = `  RewriteCond %{REQUEST_FILENAME}index.html -f [OR]
  RewriteCond %{REQUEST_FILENAME} -f
  RewriteRule ^((?:[a-z0-9-]+/)*)(?:index\\.html)?$ pagina.php [END]
  RewriteRule ^(?:index|clean|download)\\.php$ ./ [R=301,L]
  RewriteRule ^guias/index\\.php$ guias/ [R=301,L]
</IfModule>
`
      writeFileSync(file, readFileSync(file, 'utf8').replace('index.php index.html', 'index.html index.php').replace(/<\/IfModule>\s*$/, rule))
      const check = async () => {
        for (const route of ['', 'contato/', 'guias/', 'guias/o-que-e-exif/']) {
          const response = await fetch(site.url + route, { redirect: 'manual' })
          assert.equal(response.status, 200, route)
          assert.match(response.headers.get('content-security-policy') || '', /nonce-/, route)
        }
      }
      await check()
      // Com a página fixa antiga na raiz, aquela regra chama pagina.php sem informar a rota.
      writeFileSync(join(site.dir, 'public_html/index.html'), 'Meta Clean Free antigo')
      await check()
    } finally {
      await site.stop()
    }
  })
  test('nenhum HTML de página fica na pasta pública', () => {
    const files = readdirSync('dist/public_html', { recursive: true }).map(String)
    assert.deepEqual(files.filter((f) => f.endsWith('.html')), ['404.html'])
  })
})
test('endereço do site, na raiz e em subpasta', () => {
  const path = (script, route) => php(`${route ? `define('MCF_ROTA', '${route}');` : ''} $_SERVER['SCRIPT_NAME'] = '${script}'; return Audit::path();`)
  for (const [script, route, want] of [
    ['/index.php', '/', '/'],
    ['/contato/index.php', '/contato/', '/'],
    ['/guias/o-que-e-exif/index.php', '/guias/o-que-e-exif/', '/'],
    ['/admin/index.php', '/admin/', '/'],
    ['/api.php', '', '/'],
    ['/loja/index.php', '/', '/loja/'],
    ['/loja/contato/index.php', '/contato/', '/loja/'],
    ['/loja/admin/index.php', '/admin/', '/loja/'],
    ['/loja/arquivos.php', '', '/loja/'],
  ])
    assert.equal(path(script, route), want, script)
})
test('navegador e servidor conhecem os mesmos formatos', () => {
  assert.deepEqual(php('return Audit::FORMATS;').sort(), [...EXTENSIONS].sort())
})
test('datas comemorativas de 2027, com o dia virando à meia-noite de Brasília', () => {
  assert.deepEqual(php('return array_map(static fn($s) => Temas::janelaMovel($s, 2027), ["carnaval" => "carnaval", "maes" => "maes", "pais" => "pais", "bf" => "blackfriday"]);'), {
    carnaval: ['01-26', '02-10'],
    maes: ['04-25', '05-09'],
    pais: ['07-25', '08-08'],
    bf: ['11-15', '11-29'],
  })
  assert.deepEqual(php('return [Temas::naJanela("12-31","12-20","01-05"), Temas::naJanela("01-03","12-20","01-05"), Temas::naJanela("06-01","12-20","01-05"), Temas::naJanela("06-01","00-00","00-00")];'), [true, true, false, false])
  const theme = (utc) => php(`return Temas::ativo(null, new DateTimeImmutable("${utc} UTC"))["sazonal"]["slug"] ?? null;`)
  assert.equal(theme('2026-12-25 12:00'), 'natal')
  assert.equal(theme('2027-01-01 02:59:59'), 'natal', '23:59:59 de 31/12 em Brasília')
  assert.equal(theme('2027-01-01 03:00:00'), 'aniversario', 'meia-noite em Brasília')
  assert.equal(theme('2026-03-15 12:00'), null, 'fora de época o site fica limpo')
  // Na última noite do ano, as datas móveis ainda são as do ano que termina.
  assert.equal(theme('2027-01-26 02:59:59'), null)
  assert.equal(theme('2027-01-26 03:00:00'), 'carnaval')
})
describe('hora de Brasília e fuso de quem acessa', () => {
  test('converte do banco, inclusive na virada do dia e em anos com horário de verão', () => {
    const show = (utc) => php(`return Hora::mostrar("${utc}", "d/m/Y H:i:s,v");`)
    assert.equal(show('2026-12-31 23:43:10.123'), '31/12/2026 20:43:10,123')
    assert.equal(show('2027-01-01 02:59:59.999'), '31/12/2026 23:59:59,999')
    assert.equal(show('2027-01-01 03:00:00'), '01/01/2027 00:00:00,000')
    assert.equal(show('2018-12-01 12:00:00'), '01/12/2018 10:00:00,000', 'em 2018 havia horário de verão')
    assert.equal(php('return date_default_timezone_get();'), 'America/Sao_Paulo')
    assert.equal(php('return Hora::utc(DateTimeImmutable::createFromFormat("!Y-m-d", "2026-12-31", new DateTimeZone(Hora::BRASILIA)));'), '2026-12-31 03:00:00')
    assert.equal(php('return Hora::iso("2026-06-11");'), '2026-06-11T00:00:00-03:00')
  })
  test('soma por dia de Brasília o que o banco agrupou por hora UTC', () => {
    // O mesmo número que TO_SECONDS(momento) DIV 3600 devolve no banco.
    const hour = (utc) => (Date.parse(utc + ':00:00Z') / 1000 + 62167219200) / 3600
    const sum = (list) => Object.entries(php(`return Hora::porDia([${list.map(([utc, n]) => hour(utc) + '=>' + n)}]);`))
    assert.deepEqual(sum([['2026-12-31T02', 1], ['2026-12-31T03', 2], ['2027-01-01T02', 4], ['2027-01-01T03', 8]]), [['2027-01-01', 8], ['2026-12-31', 6], ['2026-12-30', 1]])
    // Com horário de verão o dia começa às 2h UTC.
    assert.deepEqual(sum([['2018-12-01T01', 1], ['2018-12-01T02', 2]]), [['2018-12-01', 2], ['2018-11-30', 1]])
  })
  test('fuso do visitante: nome, diferença e hora local', () => {
    const at = '2027-01-01 02:00:00' // 23:00 de 31/12 em Brasília
    const zone = (name) => php(`return [Hora::nomeDoFuso("${name}", "${at}"), Hora::doVisitante("${at}", "${name}")];`)
    assert.deepEqual(zone('America/Sao_Paulo'), ['Brasília, UTC−3', ''])
    assert.deepEqual(zone('America/Belem'), ['Belém, UTC−3', ''], 'mesma hora de Brasília')
    assert.deepEqual(zone('America/Manaus'), ['Manaus, UTC−4', '22:00:00'])
    assert.deepEqual(zone('America/Noronha'), ['Fernando de Noronha, UTC−2', '01/01/2027 00:00:00'])
    assert.deepEqual(zone('Asia/Calcutta'), ['Calcutta, UTC+5:30', '01/01/2027 07:30:00'])
    assert.deepEqual(zone(''), ['Fuso não informado', ''])
  })
  test('só aceita fusos da base mundial', () => {
    const valid = (v) => php(`return Hora::fusoValido(${v});`)
    for (const good of ['America/Sao_Paulo', 'America/Argentina/ComodRivadavia', 'Etc/GMT+3', 'UTC']) assert.equal(valid(`"${good}"`), good)
    for (const bad of ['"<script>"', '"+03:00"', '"America/Nada"', '"../../etc"', '["x"]', '5', 'null']) assert.equal(valid(bad), '', bad)
  })
})
test('o endereço informado pelo visitante só vale com proxy declarado, e vale o último', () => {
  const body = `$_SERVER['REMOTE_ADDR']='10.0.0.1';$_SERVER['HTTP_X_FORWARDED_FOR']='6.6.6.6, 203.0.113.9';return Audit::ip();`
  assert.equal(php(body), '10.0.0.1')
  assert.equal(php(body, { 'sistema.ip_cdn': '1' }), '203.0.113.9')
})
test('ajustes inválidos não são aceitos', () => {
  const check = (key, value) => php(`try { return Ajustes::conferir(${JSON.stringify(key)}, ${JSON.stringify(value)}); } catch (DomainException) { return false; }`)
  assert.equal(check('google.verificacao', '<meta name="google-site-verification" content="abc_123-XYZ" />'), 'abc_123-XYZ')
  assert.equal(check('google.verificacao', '<script>alert(1)</script>'), false)
  assert.equal(check('google.medicao', 'g-abc1234567'), 'G-ABC1234567')
  assert.equal(check('adsense.cliente', 'pub-123'), false)
  assert.equal(check('site.url', 'http://semhttps.com'), false)
  assert.equal(check('site.url', 'https://site.com.br'), 'https://site.com.br/')
})

describe('e-mail de confirmação', () => {
  const cert = join(dir, 'cert.pem'),
    key = join(dir, 'key.pem')
  before(() => {
    const openssl = process.env.OPENSSL_BIN || (process.platform === 'win32' ? 'C:/Program Files/Git/usr/bin/openssl.exe' : 'openssl')
    execFileSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], {
      stdio: 'ignore',
      env: { ...process.env, MSYS_NO_PATHCONV: '1', MSYS2_ARG_CONV_EXCL: '*' },
    })
  })
  /** Servidor de e-mail de mentira. `ssl` já começa cifrado; `tls` começa aberto e cifra depois do STARTTLS. */
  async function mailbox(mode) {
    const pair = { key: readFileSync(key), cert: readFileSync(cert) }
    const log = []
    const talk = (socket, greet) => {
      let rest = '',
        body = false
      socket.on('error', () => {})
      if (greet) socket.write('220 teste\r\n')
      socket.on('data', function listen(data) {
        rest += data
        for (let i; (i = rest.indexOf('\r\n')) >= 0; ) {
          const line = rest.slice(0, i)
          rest = rest.slice(i + 2)
          log.push((socket.encrypted ? '' : 'ABERTO ') + line)
          if (line === 'STARTTLS') {
            socket.removeListener('data', listen)
            socket.write('220 pode cifrar\r\n')
            return talk(new TLSSocket(socket, { isServer: true, ...pair }), false)
          }
          if (body && line !== '.') continue
          body = line === 'DATA'
          const auth = line === 'AUTH LOGIN' || line === Buffer.from('usuario').toString('base64')
          socket.write(line.startsWith('EHLO') ? '250-teste\r\n250 AUTH LOGIN\r\n' : auth ? '334 diga\r\n' : line === Buffer.from('segredo').toString('base64') ? '235 certo\r\n' : line === 'QUIT' ? '221 tchau\r\n' : body ? '354 envie\r\n' : '250 certo\r\n')
        }
      })
    }
    const server = mode === 'ssl' ? createTls(pair, (s) => talk(s, true)) : createPlain((s) => talk(s, true))
    server.on('tlsClientError', () => {})
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return { log, server, port: server.address().port, mode }
  }
  const run = async (body, args, env = {}, trusted = true) => {
    const child = spawn(PHP, [...(trusted ? ['-d', 'openssl.cafile=' + cert] : []), '-r', code(`echo json_encode((static function () use ($argv) {${body}})());`), '--', ...args], { env: { ...process.env, ...env } })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    await once(child, 'close')
    return JSON.parse(out)
  }
  const send = ({ port, mode }, name, trusted) =>
    run(`return ContactMailer::sendConfirmation('maria@example.org', $argv[1]);`, [name], { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(port), SMTP_SECURE: mode, SMTP_USERNAME: 'usuario', SMTP_PASSWORD: 'segredo', CONTACT_SENDER_EMAIL: 'site@example.org' }, trusted)

  for (const mode of ['ssl', 'tls'])
    test(`modo ${mode}: cifra antes da senha, não repete texto do visitante e recusa certificado estranho`, async () => {
      const box = await mailbox(mode)
      try {
        assert.deepEqual(await send(box, 'Maria Clara'), { sent: true, error: '' })
        assert.match(box.log.find((l) => l.startsWith('Date: ')), /-0300$/, 'hora de Brasília no e-mail')
        assert.ok(box.log.includes('RCPT TO:<maria@example.org>') && box.log.includes('Olá Maria Clara,') && box.log.includes('.'))
        assert.deepEqual(box.log.filter((l) => l.startsWith('ABERTO')), mode === 'ssl' ? [] : ['ABERTO EHLO example.org', 'ABERTO STARTTLS'])
        box.log.length = 0
        assert.equal((await send(box, 'Ganhe dinheiro em http://golpe.example')).sent, true)
        assert.ok(box.log.includes('Olá,') && !box.log.join().includes('golpe'))
        box.log.length = 0
        assert.equal((await send(box, 'Maria', false)).sent, false)
        assert.ok(!box.log.join().includes('AUTH'), 'a senha não sai sem certificado válido')
      } finally {
        box.server.close()
      }
    })
  test('se uma porta não responde, usa a outra', async () => {
    const box = await mailbox('tls')
    const closed = createPlain().listen(0, '127.0.0.1')
    await once(closed, 'listening')
    const dead = closed.address().port
    closed.close()
    try {
      const body = `$m = new ReflectionMethod('ContactMailer', 'conectar'); return $m->invoke(null, ['host' => '127.0.0.1', 'portas' => [(int) $argv[1] => 'ssl', (int) $argv[2] => 'tls']])[1];`
      assert.equal(await run(body, [String(dead), String(box.port)]), 'tls')
    } finally {
      box.server.close()
    }
  })
})
