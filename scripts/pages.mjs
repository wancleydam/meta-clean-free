/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Monta todas as páginas públicas. Os trechos entre <!--nome--> e <!--/nome--> têm um conteúdo
// padrão, válido sem servidor; em PHP, pagina.php troca cada um pelo valor do painel.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { icon } from './icons.mjs'
import { esc, frontMatter, inline, markdown } from './markdown.mjs'

const NAME = 'Meta Clean Free'
const TOPICS = ['Fundamentos', 'Fotos', 'Vídeo e áudio', 'Documentos', 'Compartilhar com segurança']
const slot = (name, content = '') => `<!--${name}-->${content}<!--/${name}-->`
const words = (html) => (html.replace(/<[^>]+>/g, ' ').match(/[\p{L}\p{N}]+/gu) || []).length
const day = (iso) => iso.split('-').reverse().join('/')

export function readGuides(dir = 'content/guias') {
  const guides = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((file) => {
      const source = readFileSync(dir + '/' + file, 'utf8')
      const { data, body } = frontMatter(source)
      for (const key of ['titulo', 'descricao', 'tema', 'palavra', 'publicado', 'atualizado'])
        if (!data[key]) throw Error(file + ': falta ' + key)
      if (!TOPICS.includes(data.tema)) throw Error(file + ': tema desconhecido')
      const [lead, ...rest] = body.split(/\n(?=## )/)
      const faqAt = rest.findIndex((s) => s.startsWith('## Perguntas'))
      const faq = faqAt < 0 ? '' : rest.splice(faqAt, 1)[0]
      return {
        ...data,
        slug: file.slice(0, -3),
        lead: lead.trim(),
        body: rest.join('\n'),
        faq,
        related: (data.relacionados || '').split(',').map((s) => s.trim()).filter(Boolean),
        digest: createHash('sha256').update(source.replaceAll('\r\n', '\n')).digest('hex'),
      }
    })
  const order = (g) => TOPICS.indexOf(g.tema) * 1000 + Number(g.ordem || 500)
  return guides.sort((a, b) => order(a) - order(b) || a.slug.localeCompare(b.slug))
}
export function readTools(file = 'content/ferramentas.md') {
  return readFileSync(file, 'utf8')
    .replaceAll('\r\n', '\n')
    .split(/^===$/m)
    .slice(1)
    .map((block) => {
      const { data, body } = frontMatter('---' + block.replace(/\n\n/, '\n---\n'))
      return { ...data, related: data.relacionados.split(',').map((s) => s.trim()), body }
    })
}

/** Perguntas em ### viram blocos que abrem e fecham. */
function questions(source, link) {
  const [title, ...items] = source.split(/\n(?=### )/)
  const list = items.map((item) => {
    const [q, ...a] = item.split('\n')
    return `<details><summary>${inline(q.slice(4))}</summary>${markdown(a.join('\n'), { link }).html}</details>`
  })
  return { title: title.replace(/^## /, '').trim(), html: list.join('') }
}

const tool = `<div class="tool">
<div id="drop" data-state="idle"><input type="file" id="file" hidden>
<div data-on="idle"><img src="{root}files.svg" alt="" width="172" height="115"><h2><span class="mouse">Arraste um arquivo para cá</span><span class="touch">Escolha um arquivo</span></h2>
<button type="button" class="button" id="choose">${icon('enviar')}Escolher arquivo</button><p class="limits">Um arquivo por vez, até 1 GB</p>
<noscript><p>Ative o JavaScript: é ele que limpa o arquivo dentro do navegador.</p></noscript></div>
<div id="busy" data-on="busy" hidden role="status"><strong id="name"></strong><label class="limits" for="bar">Limpando e conferindo a cópia</label><progress id="bar" max="1" value="0"></progress><button type="button" class="quiet" data-reset>Cancelar</button></div>
<div id="done" data-on="done" hidden>${icon('pronto')}<h2 id="title" role="status"></h2><p id="summary"></p><ul id="removed"></ul><ul id="notes"></ul><p id="sizes"></p>
<a id="download" class="button">${icon('baixar')}Baixar cópia</a><button type="button" class="quiet" data-reset>Limpar outro arquivo</button></div>
<p id="error" role="alert"></p></div>
<p class="trust">${icon('escudo')}O arquivo não sai do seu aparelho. A limpeza acontece no navegador.</p></div>`

const helpInstall = `<dl><dt>Computador (Chrome, Edge, Brave)</dt><dd>Clique no ícone de instalação da barra de endereço.</dd><dt>Android</dt><dd>Abra o menu do navegador e toque em Instalar aplicativo.</dd><dt>iPhone e iPad</dt><dd>No Safari, toque em Compartilhar e em Adicionar à Tela de Início.</dd></dl>`

export function buildPages() {
  const guides = readGuides(),
    tools = readTools()
  const bySlug = new Map(guides.map((g) => [g.slug, g]))
  const out = new Map(),
    catalog = []
  const legalPages = readTexts()

  function page({ path, title, description, body, type, extra = {} }) {
    const depth = path.split('/').length - 1
    const root = depth ? '../'.repeat(depth) : './'
    const here = (href) => (href === (path.startsWith('guias/') ? 'guias/' : path) ? ' aria-current="page"' : '')
    const a = (href, text) => `<a href="${root}${href}"${here(href)}>${text}</a>`
    const li = (href, text) => `<li>${a(href, text)}</li>`
    const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${slot('head', `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">`)}
<meta name="theme-color" content="#ffffff"><link rel="icon" href="${root}mark.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${root}icon-180.png"><link rel="manifest" href="${root}site.webmanifest">
<link rel="preload" href="${root}manrope.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${root}style.css?v={version}"><script type="module" src="${root}app.js?v={version}"></script>${slot('estilo')}</head>
<body><a class="skip" href="#main">Ir para o conteúdo</a>${slot('faixa')}
<header class="top"><div class="wrap"><a class="brand" href="${root}"><img src="${root}mark.svg" alt="" width="38" height="38"><span>Meta Clean <b>Free</b></span></a>${slot('marca', '<span class="sign" aria-hidden="true"></span>')}
<nav aria-label="Principal">${a('', 'Ferramenta')}${a('guias/', 'Guias')}${a('ajuda/', 'Ajuda')}</nav><button type="button" id="install" aria-label="Instalar aplicativo">${icon('instalar')}<span>Instalar</span></button></div></header>
<p class="notice" id="offline" hidden>Sem internet. A limpeza de arquivos continua funcionando.</p><button type="button" class="notice" id="update" hidden>Há uma versão nova. Atualizar agora</button>
<main id="main">${body.replaceAll('{root}', root)}</main>${slot('cartaz')}
<footer class="foot"><div class="wrap"><nav aria-label="Rodapé"><div><h2>Limpar arquivos</h2><ul>${tools.map((t) => li(t.caminho + '/', t.nome)).join('')}</ul></div>
<div><h2>Aprender</h2><ul>${li('guias/', 'Todos os guias')}${li('guias/o-que-sao-metadados/', 'O que são metadados')}${li('guias/como-verificar-arquivo-limpo/', 'Conferir um arquivo')}${li('ajuda/', 'Ajuda')}</ul></div>
<div><h2>O site</h2><ul>${li('sobre/', 'Sobre')}${li('contato/', 'Contato')}${li('termos/', 'Termos de uso')}</ul></div>
<div><h2>Privacidade</h2><ul>${li('privacidade/', 'Política de privacidade')}${li('cookies/', 'Cookies')}${li('lgpd/', 'LGPD')}<li><button type="button" id="privacy-choices" hidden>Rever minhas escolhas</button></li></ul></div></nav>
<div class="legal"><span>© ${NAME}. Software livre, licença GPL.</span>${slot('credito', `<a class="credit" href="https://github.com/wancleydam" rel="noopener">Desenvolvido por <strong>Wancley Dambrovski</strong><span class="sign live" aria-hidden="true"></span></a>`)}</div></div></footer>${slot('consentimento')}
<dialog id="installation" aria-labelledby="installTitle"><h2 id="installTitle">Instalar no aparelho</h2>${helpInstall}<button type="button" class="button" data-close>Entendi</button></dialog></body></html>`
    out.set(path + 'index.html', html)
    catalog.push({
      path: '/' + path,
      slug: '',
      type,
      category: '',
      title,
      description,
      published: '',
      updated: '',
      digest: '',
      words: words(body),
      ...extra,
    })
  }
  const trail = (...steps) =>
    `<nav class="trail" aria-label="Você está em">${steps.map(([href, text]) => `<a href="{root}${href}">${text}</a>`).join('<span aria-hidden="true">›</span>')}</nav>`
  const card = (g, level = 'h3') =>
    `<a class="card" href="{root}guias/${g.slug}/"><${level}>${esc(g.titulo)}</${level}><span>${esc(g.descricao)}</span></a>`
  const pick = (list) =>
    list.map((s) => {
      if (!bySlug.has(s)) throw Error('Guia relacionado não existe: ' + s)
      return bySlug.get(s)
    })
  /** Links entre textos usam o nome da página; o caminho relativo é resolvido aqui. */
  const link = (href) => {
    if (/^(?:https?:|mailto:|#)/.test(href)) return href
    const clean = href.replace(/\/$/, '')
    if (bySlug.has(clean)) return '{root}guias/' + clean + '/'
    if (tools.some((t) => t.caminho === clean) || legalPages.has(clean) || clean === 'guias') return '{root}' + clean + '/'
    if (clean === '') return '{root}'
    throw Error('Link interno sem destino: ' + href)
  }

  // ---------- Início ----------
  const home = readFileSync('content/inicio.md', 'utf8').replaceAll('\r\n', '\n')
  const start = frontMatter(home)
  const parts = Object.fromEntries(
    start.body.split(/\n(?=## )/).map((s) => {
      const [head, ...rest] = s.split('\n')
      return [head.replace('## ', ''), rest.join('\n').trim()]
    }),
  )
  const blocks = (source, draw) =>
    source
      .split(/\n(?=### )/)
      .filter((s) => s.startsWith('### '))
      .map((s) => {
        const [head, ...rest] = s.split('\n')
        const [, name, title] = /^### (?:\[(\w+)\] )?(.+)/.exec(head)
        return draw(name, title, inline(rest.join(' ').trim(), link))
      })
      .join('')
  const before = (source) => inline(source.split(/\n### /)[0].trim(), link)
  const [k1, k2, k3, k4, k5] = Object.keys(parts)
  page({
    path: '',
    type: 'home',
    title: start.data.titulo,
    description: start.data.descricao,
    body: `<section class="hero"><div class="wrap"><h1>${inline(start.data.h1)}</h1><p>${inline(start.data.intro)}</p>${tool}</div></section>
<section class="section plain"><div class="wrap"><h2>${k1}</h2><p class="intro">${before(parts[k1])}</p><ul class="items">${blocks(parts[k1], (n, t, p) => `<li>${icon(n)}<h3>${t}</h3><p>${p}</p></li>`)}</ul></div></section>
<section class="section"><div class="wrap"><h2>${k2}</h2><ol class="steps">${blocks(parts[k2], (_, t, p) => `<li><h3>${t}</h3><p>${p}</p></li>`)}</ol></div></section>
<section class="section plain"><div class="wrap"><h2>${k3}</h2>${markdown(parts[k3], { link, stack: true }).html}
<div class="cards four">${tools.map((t) => `<a class="card" href="{root}${t.caminho}/"><h3>${esc(t.nome)}</h3><span>${esc(t.resumo)}</span></a>`).join('')}</div></div></section>
<section class="section"><div class="wrap"><h2>${k4}</h2><div class="faq">${questions('\n' + parts[k4], link).html}</div></div></section>
<section class="section plain"><div class="wrap"><h2>${k5}</h2><p class="intro">${before(parts[k5])}</p><div class="cards">${pick(start.data.guias.split(',').map((s) => s.trim())).map((g) => card(g)).join('')}</div><a class="more" href="{root}guias/">Ver os ${guides.length} guias</a></div></section>`,
  })

  // ---------- Ferramenta por tipo de arquivo ----------
  for (const t of tools) {
    const sections = t.body.split(/\n(?=## )/)
    const faq = questions(sections.pop(), link)
    page({
      path: t.caminho + '/',
      type: 'ferramenta',
      title: t.titulo,
      description: t.descricao,
      body: `<section class="hero"><div class="wrap"><h1>${inline(t.h1)}</h1><p>${esc(t.intro)}</p>${tool}</div></section>
<div class="wrap page"><div class="article">${markdown(sections.join('\n'), { link, stack: true }).html}<h2>${faq.title}</h2>${faq.html}</div>
<div class="group"><h2>Leia também</h2><div class="cards">${pick(t.related).map((g) => card(g)).join('')}</div></div></div>`,
      extra: { updated: guides.reduce((d, g) => (g.atualizado > d ? g.atualizado : d), '') },
    })
  }

  // ---------- Guias ----------
  page({
    path: 'guias/',
    type: 'lista',
    title: 'Guias de metadados e privacidade de arquivos',
    description: `São ${guides.length} guias sobre EXIF, GPS, PDF, Word, vídeo e LGPD: o que cada arquivo revela e como revisar antes de compartilhar.`,
    body: `<div class="wrap page"><h1>Guias de metadados e privacidade</h1><p class="intro">O que cada tipo de arquivo revela, como conferir e o que fazer antes de enviar.</p>
<label class="field" for="search">Buscar por assunto ou formato</label><input type="search" id="search" placeholder="Ex.: GPS, PDF, WhatsApp" autocomplete="off"><p id="empty" hidden role="status">Nenhum guia encontrado. Tente outra palavra.</p>
${TOPICS.map((topic) => `<section class="group" data-group><h2>${topic}</h2><div class="cards">${guides.filter((g) => g.tema === topic).map((g) => card(g)).join('')}</div></section>`).join('')}${slot('anuncio-lista')}</div>`,
  })
  guides.forEach((g, index) => {
    const { html, heads } = markdown(g.body, { link, stack: true })
    const faq = g.faq && questions(g.faq, link)
    // O anúncio do meio, quando existe, fica entre duas seções, longe dos botões da ferramenta.
    const cut = html.indexOf('<h2', html.indexOf('<h2', html.length / 3) + 1)
    const middle = cut < 0 ? html : html.slice(0, cut) + slot('anuncio-meio') + '\n' + html.slice(cut)
    const same = guides.filter((o) => o !== g && o.tema === g.tema)
    const near = [...new Set([...pick(g.related), ...same, guides[(index + 1) % guides.length]])].slice(0, 3)
    const helper = tools.find((t) => t.caminho === g.ferramenta)
    page({
      path: 'guias/' + g.slug + '/',
      type: 'artigo',
      title: g.titulo,
      description: g.descricao,
      body: `<div class="wrap page">${trail(['', 'Início'], ['guias/', 'Guias'])}<div class="reading"><article class="article"><h1>${esc(g.titulo)}</h1><p class="lead">${inline(g.lead, link)}</p>
<small>Equipe ${NAME} · Atualizado em <time datetime="${g.atualizado}">${day(g.atualizado)}</time></small>
${middle}${faq ? `<h2>${faq.title}</h2>${faq.html}` : ''}
<aside class="callout"><h2>${helper ? 'Limpar agora: ' + esc(helper.nome) : 'Limpar um arquivo agora'}</h2><p>Grátis, sem cadastro e sem enviar o arquivo.</p><a class="button" href="{root}${helper ? helper.caminho + '/' : ''}">Abrir a ferramenta</a></aside>${slot('anuncio-fim')}</article>
<nav class="toc" aria-label="Neste guia"><strong>Neste guia</strong><ul>${heads.map(([id, t]) => `<li><a href="#${id}">${inline(t)}</a></li>`).join('')}</ul></nav></div>
<div class="group"><h2>Continue lendo</h2><div class="cards">${near.map((o) => card(o)).join('')}</div></div></div>`,
      extra: { slug: g.slug, category: g.tema, published: g.publicado, updated: g.atualizado, digest: g.digest },
    })
  })

  // ---------- Institucionais ----------
  for (const [path, { data, body }] of legalPages) {
    const html = markdown(body, { link, stack: true }).html
    page({
      path: path + '/',
      type: path === 'contato' ? 'contato' : path === 'ajuda' ? 'info' : 'legal',
      title: data.titulo,
      description: data.descricao,
      body: `<div class="wrap page"><div class="article"><h1>${esc(data.h1 || data.titulo)}</h1>${html.replace(/<p>\{(\w[\w-]*)\}<\/p>/g, (_, name) => slot(name, DEFAULTS[name] ?? ''))}</div></div>`,
      extra: { updated: data.atualizado },
    })
  }

  const titles = new Set(catalog.map((p) => p.title)),
    texts = new Set(catalog.map((p) => p.description))
  if (titles.size !== catalog.length || texts.size !== catalog.length) throw Error('Há título ou descrição repetidos.')
  return { html: out, catalog, guides, tools }
}

function readTexts(dir = 'content/paginas') {
  return new Map(
    ['ajuda', 'sobre', 'contato', 'privacidade', 'cookies', 'lgpd', 'termos'].map((name) => [
      name,
      frontMatter(readFileSync(`${dir}/${name}.md`, 'utf8')),
    ]),
  )
}

/** Textos usados quando não há painel instalado. */
const DEFAULTS = {
  servicos: '<p>Nesta instalação o site não usa estatísticas nem publicidade do Google.</p>',
  registro: '<p>Nesta instalação o site não registra as visitas nem o uso da ferramenta.</p>',
  responsavel: '<p>O responsável por esta instalação ainda não informou um canal público.</p>',
  formulario: '<p>O formulário não está disponível nesta instalação. Consulte a página de ajuda.</p>',
}
