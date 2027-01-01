/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Gera em dist/ exatamente o que vai para o servidor: arquivos_seguros/ e public_html/.
// Cada página é uma pasta pública com um index.php, e o HTML dela fica em arquivos_seguros/paginas.
// Assim nenhum servidor consegue entregar a página sem passar pelo painel, com ou sem .htaccess.
import { build, transform } from 'esbuild'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { buildPages } from './pages.mjs'

const PUBLIC = 'dist/public_html'
const SAFE = 'dist/arquivos_seguros'
const PAGES = SAFE + '/paginas'
const put = (file, data) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, data)
}

rmSync('dist', { recursive: true, force: true })
cpSync('public', PUBLIC, { recursive: true })
cpSync('php/public_html', PUBLIC, { recursive: true })
cpSync('php/arquivos_seguros', SAFE, { recursive: true })
cpSync('LICENSE', PUBLIC + '/LICENSE')
cpSync('LICENSE', SAFE + '/LICENSE')

// ---------- JavaScript e CSS ----------
const banner = { js: '/* Meta Clean Free 1.0.0 | GPL-3.0-or-later | https://www.gnu.org/licenses/gpl-3.0.html */' }
const bundle = (names, format) =>
  build({
    entryPoints: names.map((n) => `src/${n}.js`),
    outdir: PUBLIC,
    bundle: true,
    minify: true,
    format,
    target: ['chrome103', 'firefox113', 'safari16.4'],
    charset: 'utf8',
    banner,
  })
await bundle(['app', 'google'], 'esm')
await bundle(['worker'], 'iife')
for (const file of readdirSync(PUBLIC, { recursive: true }).map(String)) {
  if (!/\.(?:css|js)$/.test(file) || /^(?:app|google|worker)\.js$/.test(file)) continue
  const path = join(PUBLIC, file)
  const { code } = await transform(readFileSync(path, 'utf8'), {
    loader: file.endsWith('.css') ? 'css' : 'js',
    minify: true,
    charset: 'utf8',
    legalComments: 'none',
  })
  put(path, banner.js + '\n' + code)
}

// ---------- Páginas ----------
const { html, catalog, guides } = buildPages()
// Uma versão só para todos os arquivos com endereço fixo: mudou algo, o navegador baixa de novo.
const version = createHash('sha256')
for (const file of ['app.js', 'worker.js', 'google.js', 'style.css', 'inter.woff2', 'manrope.woff2'])
  version.update(readFileSync(join(PUBLIC, file)))
const tag = version.digest('hex').slice(0, 10)
for (const [file, source] of html) {
  put(join(PAGES, file), source.replaceAll('{version}', tag))
  const route = '/' + file.replace('index.html', '')
  const up = route.split('/').length - 2
  const root = ['__DIR__', 'dirname(__DIR__)'][up] ?? `dirname(__DIR__, ${up})`
  put(join(PUBLIC, route, 'index.php'), `<?php\n// Gerado por scripts/build.mjs.\nconst MCF_ROTA = '${route}';\nrequire ${root} . '/pagina.php';\n`)
}

const string = (s) => "'" + String(s).replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'"
const row = (o) =>
  '[' + Object.entries(o).map(([k, v]) => `'${k}' => ${typeof v === 'number' ? v : string(v)}`).join(', ') + ']'
put(
  SAFE + '/core/Catalogo.php',
  `<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Gerado por scripts/build.mjs a partir de content/. Não edite aqui.
return [
${catalog.map((p) => `    ${string(p.path)} => ${row(p)},`).join('\n')}
];
`,
)
put(SAFE + '/core/versao.php', `<?php\n// Gerado por scripts/build.mjs.\nreturn '${tag}';\n`)

// Valores iniciais do painel, como os códigos do Google. O arquivo local não vai para o Git.
if (existsSync('padroes.local.json')) {
  const values = JSON.parse(readFileSync('padroes.local.json', 'utf8'))
  put(
    SAFE + '/mcf-padroes.php',
    `<?php\n// Aplicados uma vez, na instalação ou na atualização, sem trocar o que já foi configurado.\nreturn ${row(values)};\n`,
  )
}

const icons = [192, 512].flatMap((n) =>
  ['any', 'maskable'].map((purpose) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose })),
)
put(
  PUBLIC + '/site.webmanifest',
  JSON.stringify({
    name: 'Meta Clean Free',
    short_name: 'Meta Clean',
    description: 'Remova metadados de fotos, vídeos, PDFs e documentos sem enviar o arquivo.',
    id: './',
    lang: 'pt-BR',
    display: 'standalone',
    start_url: './',
    scope: './',
    theme_color: '#ffffff',
    background_color: '#ffffff',
    icons,
    shortcuts: [
      { name: 'Limpar arquivo', url: './' },
      { name: 'Guias', url: './guias/' },
      { name: 'Ajuda', url: './ajuda/' },
    ],
  }),
)
put(
  PUBLIC + '/404.html',
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Página não encontrada</title><link rel="stylesheet" href="/style.css?v=${tag}"></head><body><main class="wrap page"><h1>Página não encontrada</h1><p>O endereço mudou ou foi digitado com erro.</p><p><a class="more" href="/">Limpar um arquivo</a></p></main></body></html>`,
)

// ---------- Uso sem internet ----------
// Só a ferramenta: menos de 200 KB. Guias visitados entram depois, um a um.
const shell = ['', 'app.js', 'worker.js', 'style.css', 'inter.woff2', 'manrope.woff2', 'mark.svg', 'files.svg', 'logo-wd.webp', 'icon-192.png', 'site.webmanifest']
const { code } = await transform(
  `const files=${JSON.stringify(shell)},version="${tag}";\n` + readFileSync('src/sw.js', 'utf8'),
  { minify: true, charset: 'utf8' },
)
put(PUBLIC + '/sw.js', banner.js + '\n' + code)

const size = (names) => names.reduce((n, f) => n + statSync(f ? join(PUBLIC, f) : PAGES + '/index.html').size, 0)
console.log(
  `${html.size} páginas, ${guides.length} guias, versão ${tag}. ` +
    `Sem internet: ${(size(shell) / 1024).toFixed(0)} KB. Motor: ${(size(['worker.js']) / 1024).toFixed(1)} KB. Tela: ${(size(['app.js', 'style.css']) / 1024).toFixed(1)} KB.`,
)
