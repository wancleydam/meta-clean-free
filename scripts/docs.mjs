/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Reúne README.md e docs/ em um único HTML, que abre sem internet. Falha se algum arquivo ou
// função do projeto não estiver explicado em docs/CODIGO.md, ou se a explicação sobrar.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { esc, inline, markdown, slug } from './markdown.mjs'
import { buildPages, readGuides } from './pages.mjs'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const CHAPTERS = [
  ['README.md', 'Início'],
  ['docs/INSTALACAO.md', 'Instalar e atualizar'],
  ['docs/PAINEL.md', 'Painel'],
  ['docs/MARKETING.md', 'SEO, Google e marketing'],
  ['docs/MOTOR.md', 'Motor de limpeza'],
  ['docs/ARQUITETURA.md', 'Arquitetura'],
  ['docs/ANALISE.md', 'Análise e mudanças'],
  ['docs/PLANO.md', 'Plano de ação'],
  ['docs/TESTES.md', 'Testes'],
  ['docs/CODIGO.md', 'Código'],
]
const chapterId = (file) => slug(file.replace(/^docs\/|\.md$/g, ''))
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`

/** Funções de um arquivo: nome => [linha, assinatura]. */
function functions(path) {
  const found = new Map()
  let inClass = false
  readFileSync(path, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      let m
      if (path.endsWith('.php')) m = /^\s*(?:(?:final|public|private|protected|static) )+function (\w+)/.exec(line)
      else if (path.endsWith('.py')) m = /^def (\w+)/.exec(line)
      else {
        if (/^(?:export )?class /.test(line)) inClass = true
        else if (/^\}/.test(line)) inClass = false
        m =
          /^\s*(?:export )?(?:async )?function\*? (\w+)/.exec(line) ||
          /^(?:export )?const (\w+) = (?:async )?(?:\(.*?\)|\w+) =>/.exec(line) ||
          (inClass && /^  (?!if|for|while|switch|constructor)(\w+)\(.*\) \{$/.exec(line))
      }
      if (m && !found.has(m[1])) found.set(m[1], [i + 1, line.trim().replace(/\s*(?:=>.*|\{)$/, '')])
    })
  return found
}

/** Arquivos que precisam de explicação. Imagens, fontes e textos do site ficam de fora. */
function sources() {
  const list = ['package.json']
  for (const dir of ['.github', 'php', 'public', 'scripts', 'src', 'tests'])
    for (const file of readdirSync(dir, { recursive: true })) {
      const path = join(dir, String(file)).replaceAll('\\', '/')
      if (statSync(path).isFile() && !/\.(?:png|webp|woff2|svg)$|__pycache__|^public\/temas\//.test(path)) list.push(path)
    }
  return [...list, 'public/temas', 'public/compartilhar.png']
}

/** Junta as explicações de docs/CODIGO.md ao que existe no código. */
function reference(source) {
  const problems = []
  const files = new Set(sources())
  const [intro, ...blocks] = source.split(/\n## /)
  const parts = blocks.map((block) => {
    const [path, ...body] = block.split('\n')
    if (!files.delete(path)) problems.push(`Explicação sem arquivo: ${path}`)
    const text = body.filter((l) => l && !l.startsWith('- '))
    const code = /\.(?:m?js|php|py)$/.test(path) ? functions(path) : new Map()
    const rows = body
      .filter((l) => l.startsWith('- '))
      .map((l) => {
        const [, name, what] = /^- `(\w+)`: (.+)$/.exec(l) || problems.push(`Linha fora do padrão em ${path}: ${l}`) && []
        const place = code.get(name)
        if (!place) problems.push(`Função que não existe em ${path}: ${name}`)
        code.delete(name)
        return [`<code title="${esc(place?.[1] ?? '')}">${name}</code>`, inline(what ?? ''), place?.[0] ?? '']
      })
    for (const name of code.keys()) problems.push(`Função sem explicação em ${path}: ${name}`)
    const lines = statSync(path).isFile() && !/\.png$/.test(path) ? readFileSync(path, 'utf8').trimEnd().split('\n').length : 0
    return (
      `<details class="file"><summary><code>${path}</code><span>${inline(text.join(' '))}</span><small>${[lines && lines + ' linhas', rows.length && rows.length + (rows.length > 1 ? ' funções' : ' função')].filter(Boolean).join(' · ')}</small></summary>` +
      (rows.length ? table(['Função', 'O que faz', 'Linha'], rows) : '') +
      '</details>'
    )
  })
  for (const path of files) problems.push(`Arquivo sem explicação: ${path}`)
  if (problems.length) throw Error('Documentação incompleta:\n' + problems.join('\n'))
  return markdown(intro).html + `<p><button type="button" id="all">Abrir todos</button></p>` + parts.join('')
}

const keywords = () =>
  '<h3>Guias</h3>' +
  table(
    ['Guia', 'Busca principal', 'Outras buscas'],
    readGuides().map((g) => [esc(g.titulo), esc(g.palavra), esc(g.outras)]),
  )
const routes = () => {
  const names = { home: 'Início', ferramenta: 'Ferramenta', lista: 'Índice', artigo: 'Guia', legal: 'Institucional', contato: 'Contato' }
  return table(
    ['Endereço', 'Título', 'Tipo'],
    buildPages().catalog.map((p) => [`<code>${esc(p.path)}</code>`, esc(p.title), names[p.type] ?? 'Institucional']),
  )
}

export function buildDocs() {
  const known = new Map(CHAPTERS.map(([file]) => [file.replace('docs/', ''), chapterId(file)]))
  const menu = []
  const body = CHAPTERS.map(([file, name]) => {
    const id = chapterId(file)
    const source = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
    const link = (href) => {
      if (href === 'LICENSE') return 'https://www.gnu.org/licenses/gpl-3.0.html'
      const target = known.get(href.replace(/^docs\//, ''))
      return target ? '#' + target : href
    }
    let { html, heads } = markdown(source, { link })
    if (file.endsWith('CODIGO.md')) {
      html = reference(source)
      heads = [['enderecos', 'Endereços do site']]
      html += `<h2 id="enderecos">Endereços do site</h2>${routes()}`
    }
    html = html.replace('<p>&lt;!-- palavras --&gt;</p>', keywords)
    // Permite quebrar caminhos longos no celular.
    html = html.replace(/(?<!<pre>)<code([^>]*)>([^<]+)<\/code>/g, (_, attrs, text) => `<code${attrs}>${text.replace(/[/_]/g, '$&<wbr>')}</code>`)
    menu.push([id, name, heads.map(([h, text]) => [`${id}--${h}`, text])])
    return `<section class="chapter" id="${id}">${html.replace(/(<h[1-4] id=")/g, `$1${id}--`)}</section>`
  }).join('\n')
  const data = (file, type) => `data:${type};base64,` + readFileSync('public/' + file).toString('base64')
  const nav = menu
    .map(([id, name, heads]) => `<li><a href="#${id}">${esc(name)}</a><ul>${heads.map(([h, text]) => `<li><a href="#${h}">${inline(text)}</a></li>`).join('')}</ul></li>`)
    .join('')
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">
<title>Manual do Meta Clean Free ${version}</title><link rel="icon" href="${data('mark.svg', 'image/svg+xml')}">
<style>@font-face{font-family:Inter;src:url(${data('inter.woff2', 'font/woff2')}) format('woff2');font-weight:400 700}@font-face{font-family:Manrope;src:url(${data('manrope.woff2', 'font/woff2')}) format('woff2');font-weight:600 800}
${STYLE}</style></head><body>
<header><button type="button" id="menu" aria-controls="side" aria-expanded="false">Menu</button><strong>Meta Clean Free <span>${version}</span></strong></header>
<nav id="side" aria-label="Capítulos"><label for="q">Buscar no manual</label><input id="q" type="search" autocomplete="off"><ul id="results" hidden></ul><ul id="chapters">${nav}</ul></nav>
<main>${body}</main>
<script>${SCRIPT}</script></body></html>
`
}

const STYLE = `
:root{color-scheme:light dark;--bg:#fff;--side:#f5f9ff;--ink:#12213e;--muted:#4d5f7c;--line:#dde5f2;--link:#2058da;--soft:#f0f5ff}
@media(prefers-color-scheme:dark){:root{--bg:#0f1829;--side:#0b1321;--ink:#e8eefb;--muted:#a9b8d3;--line:#263450;--link:#8db4ff;--soft:#182440}}
*{box-sizing:border-box}html{scroll-padding-top:24px}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 Inter,system-ui,sans-serif}
a{color:var(--link)}h1,h2,h3{font-family:Manrope,Inter,system-ui,sans-serif;line-height:1.25;text-wrap:balance}h1{margin:0 0 20px;font-size:2rem}h2{margin:44px 0 10px;font-size:1.35rem}h3{margin:28px 0 8px;font-size:1.08rem}
p,ul,ol{margin:0 0 14px}li{margin:4px 0}code{font:.88em ui-monospace,Consolas,monospace;overflow-wrap:break-word}:not(pre)>code{padding:1px 5px;border-radius:5px;background:var(--soft)}
pre{margin:0 0 16px;padding:14px 16px;overflow-x:auto;border-radius:10px;background:var(--soft)}blockquote{margin:0 0 18px;padding:12px 16px;border-radius:10px;background:var(--soft)}
.scroll{margin:0 0 18px;overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:.94rem}th,td{padding:8px 12px 8px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{color:var(--muted);font-weight:600}
nav{position:fixed;inset:0 auto 0 0;width:300px;padding:22px 18px;overflow-y:auto;border-right:1px solid var(--line);background:var(--side)}nav label{display:block;margin-bottom:6px;font-weight:600}
nav ul{margin:0;padding:0;list-style:none}nav a{display:block;padding:6px 10px;border-radius:8px;color:inherit;text-decoration:none}nav a:hover{background:var(--soft)}nav a[aria-current]{background:var(--soft);color:var(--link);font-weight:600}
#chapters{margin-top:16px}#chapters ul{display:none;margin:2px 0 8px 12px;font-size:.92rem}#chapters li.on>ul{display:block}#results{margin-top:10px}#results small{display:block;color:var(--muted)}
input,button{font:inherit;color:inherit}input{width:100%;min-height:42px;padding:8px 12px;border:1px solid #8593ab;border-radius:9px;background:var(--bg)}button{min-height:42px;padding:8px 14px;border:1px solid #8593ab;border-radius:9px;background:var(--bg);cursor:pointer}
main{max-width:820px;margin-left:300px;padding:44px 40px 90px;box-sizing:content-box}.chapter[hidden]{display:none}header{display:none}
.file{margin:0;border-bottom:1px solid var(--line)}.file summary{position:relative;display:grid;gap:2px;padding:12px 28px 12px 0;cursor:pointer;list-style:none}.file summary::after{content:'';position:absolute;right:8px;top:22px;width:8px;height:8px;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(45deg)}.file[open] summary::after{transform:rotate(225deg)}.file summary::-webkit-details-marker{display:none}.file summary>code{justify-self:start;font-weight:600}.file small{color:var(--muted)}.file td:last-child,.file th:last-child{text-align:right;color:var(--muted)}
:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(max-width:900px){header{position:sticky;top:0;z-index:2;display:flex;gap:14px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--bg)}html{scroll-padding-top:76px}nav{z-index:3;width:min(320px,88vw);transform:translateX(-101%);visibility:hidden}.open nav{transform:none;visibility:visible;box-shadow:0 0 0 100vmax #0007}main{margin:0;padding:26px 16px 70px;box-sizing:border-box}h1{font-size:1.6rem}}
@media print{nav,header,#all{display:none}main{margin:0;max-width:none}.chapter[hidden]{display:block!important}.chapter{break-before:page}}
`
const SCRIPT = `
const $=(s)=>document.querySelector(s),all=(s)=>[...document.querySelectorAll(s)]
const plain=(t)=>t.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()
const menu=(on)=>{document.body.classList.toggle('open',on);$('#menu').setAttribute('aria-expanded',on)}
function go(){
  const id=decodeURIComponent(location.hash.slice(1))||all('.chapter')[0].id,target=document.getElementById(id)||all('.chapter')[0],chapter=target.closest('.chapter')
  for(const c of all('.chapter'))c.hidden=c!==chapter
  for(const a of all('#chapters a')){const on=a.hash==='#'+chapter.id;a.toggleAttribute('aria-current',on);if(on)a.parentElement.classList.add('on');else if(a.parentElement.parentElement.id==='chapters')a.parentElement.classList.remove('on')}
  if(target===chapter)scrollTo(0,0);else{const d=target.closest('details');if(d)d.open=true;target.scrollIntoView()}
  menu(false)
}
addEventListener('hashchange',go);go()
$('#menu').onclick=()=>menu(true)
$('main').onclick=()=>menu(false)
addEventListener('keydown',(e)=>{if(e.key==='Escape')menu(false)})
$('#all').onclick=()=>{const open=$('#all').textContent==='Abrir todos';for(const d of all('.file'))d.open=open;$('#all').textContent=open?'Fechar todos':'Abrir todos'}
const index=[]
all('.chapter').forEach((c)=>{let name=c.querySelector('h1').textContent,id=c.id,sub='';for(const n of c.children){if(n.tagName==='H2'){sub=n.textContent;id=n.id}
  if(n.className==='file'){const code=n.querySelector('summary code').textContent;n.id=c.id+'--'+code;index.push([n.id,code,name,plain(n.textContent)])}else index.push([id,sub||name,name,plain(sub+' '+n.textContent)])}})
$('#q').oninput=()=>{
  const words=plain($('#q').value).split(/\\s+/).filter(Boolean),seen=new Set(),list=$('#results')
  const hits=words.length?index.filter(([id,,,text])=>words.every((w)=>text.includes(w))&&!seen.has(id)&&seen.add(id)).slice(0,20):[]
  list.hidden=!words.length;$('#chapters').hidden=!!words.length
  list.replaceChildren(...(hits.length?hits.map(([id,title,chapter])=>{const li=document.createElement('li'),a=document.createElement('a'),s=document.createElement('small');a.href='#'+id;a.textContent=title;s.textContent=chapter;a.append(s);li.append(a);return li}):[Object.assign(document.createElement('li'),{textContent:words.length?'Nada encontrado. Tente outra palavra.':''})]))
}
`

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = buildDocs()
  const file = `release/documentacao/Documentacao-${version}.html`
  mkdirSync('release/documentacao', { recursive: true })
  writeFileSync(file, html)
  console.log(`${file}: ${Math.round(html.length / 1024)} KB`)
}
