/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Conversor de Markdown usado nos guias e na documentação. Cobre só o que os textos usam:
// títulos, parágrafos, listas, tabelas, citações, blocos de código, negrito, código e links.
export const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Separa o cabeçalho "chave: valor" do texto. */
export function frontMatter(source) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replaceAll('\r\n', '\n'))
  if (!m) throw Error('O texto precisa começar com um cabeçalho entre ---')
  const data = {}
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':')
    data[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return { data, body: m[2].trim() }
}

export function inline(text, link = (href) => href) {
  const codes = []
  return esc(text)
    .replace(/`([^`]+)`/g, (_, c) => `\0${codes.push(c) - 1}\0`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      const url = link(href)
      const out = /^https?:/.test(url) ? ' rel="noopener"' : ''
      return `<a href="${url}"${out}>${label}</a>`
    })
    .replace(/\0(\d+)\0/g, (_, i) => `<code>${codes[i]}</code>`)
}

/** Devolve o HTML e a lista de títulos de nível 2. */
export function markdown(source, { link, stack = false } = {}) {
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  const out = []
  const heads = []
  const text = (s) => inline(s, link)
  const cells = (line) =>
    line
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((c) => text(c.trim().replaceAll('\\|', '|')))
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    let m
    if (!line.trim()) i++
    else if ((m = /^```(\w*)/.exec(line))) {
      const from = ++i
      while (i < lines.length && !lines[i].startsWith('```')) i++
      out.push(`<pre><code>${esc(lines.slice(from, i++).join('\n'))}</code></pre>`)
    } else if ((m = /^(#{1,4}) (.+)/.exec(line))) {
      const level = m[1].length,
        id = slug(m[2])
      if (level === 2) heads.push([id, m[2]])
      out.push(`<h${level} id="${id}">${text(m[2])}</h${level}>`)
      i++
    } else if (line.startsWith('|')) {
      const rows = []
      while (lines[i]?.startsWith('|')) rows.push(lines[i++])
      const names = cells(rows[0]).map((c) => c.replace(/<[^>]+>/g, ''))
      // No celular a linha vira um bloco, e cada valor mostra o nome da sua coluna.
      const row = (tag) => (r) =>
        `<tr>${cells(r).map((c, n) => `<${tag}${stack && tag === 'td' && n ? ` data-l="${names[n]}"` : ''}>${c}</${tag}>`).join('')}</tr>`
      out.push(
        `<div class="scroll"><table${stack ? ' class="stack"' : ''}><thead>${row('th')(rows[0])}</thead><tbody>${rows.slice(2).map(row('td')).join('')}</tbody></table></div>`,
      )
    } else if ((m = /^(?:[-*]|\d+\.) /.exec(line))) {
      const tag = /^\d/.test(line) ? 'ol' : 'ul'
      const items = []
      while (i < lines.length && /^(?:[-*]|\d+\.) |^ {2,}\S/.test(lines[i])) {
        if (/^ /.test(lines[i])) items[items.length - 1] += ' ' + lines[i].trim()
        else items.push(lines[i].replace(/^(?:[-*]|\d+\.) (?:\[[ x]\] )?/, ''))
        i++
      }
      out.push(`<${tag}>${items.map((t) => `<li>${text(t)}</li>`).join('')}</${tag}>`)
    } else if (line.startsWith('> ')) {
      const from = i
      while (lines[i]?.startsWith('> ')) i++
      out.push(`<blockquote>${text(lines.slice(from, i).map((l) => l.slice(2)).join(' '))}</blockquote>`)
    } else {
      const from = i
      while (i < lines.length && lines[i].trim() && !/^(?:#|\||```|> |[-*] |\d+\. )/.test(lines[i])) i++
      if (i === from) i++
      out.push(`<p>${text(lines.slice(from, i).join(' '))}</p>`)
    }
  }
  return { html: out.join('\n'), heads }
}
