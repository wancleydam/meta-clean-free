/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { EXTENSIONS, readable, validate } from './formats.js'
import { auditTrail, timeZone } from './audit.js'

const $ = (selector) => document.querySelector(selector)
const base = new URL('./', import.meta.url)
const trail = auditTrail()

// ---------- Ferramenta ----------
const zone = $('#drop')
if (zone) {
  const input = $('#file'),
    bar = $('#bar'),
    link = $('#download')
  let worker, url, timer

  const release = () => {
    clearTimeout(timer)
    worker?.terminate()
    worker = null
    if (url) URL.revokeObjectURL(url)
    url = null
    link.removeAttribute('href')
    input.value = ''
  }
  const show = (state) => {
    zone.dataset.state = state
    for (const part of zone.querySelectorAll('[data-on]')) part.hidden = !part.dataset.on.split(' ').includes(state)
  }
  /** Registra o que aconteceu com a tarefa anterior antes de começar outra. */
  const leave = () => {
    if (zone.dataset.state === 'done') trail?.log('descarte')
    else if (zone.dataset.state === 'busy') trail?.log('limpeza', 'cancelado')
    trail?.end()
  }
  const reset = () => {
    leave()
    release()
    $('#error').textContent = ''
    show('idle')
  }
  const fail = (message, op) => {
    trail?.log(op, op === 'validacao' ? 'negado' : 'erro')
    trail?.end()
    release()
    show('idle')
    $('#error').textContent = message
  }
  const list = (node, items) =>
    node.replaceChildren(...items.map((text) => Object.assign(document.createElement('li'), { textContent: text })))

  function done(file, { blob, removed, notes }) {
    clearTimeout(timer)
    worker.terminate()
    worker = null
    trail?.log('limpeza')
    url = URL.createObjectURL(blob)
    link.href = url
    link.download = file.name.replace(/(\.[^.]+)$/, '-limpo$1')
    $('#title').textContent = removed.length ? 'Cópia limpa pronta' : 'Este arquivo já estava limpo'
    $('#summary').textContent = removed.length ? 'Removido da cópia:' : 'Nenhum metadado conhecido foi encontrado.'
    list($('#removed'), removed)
    list($('#notes'), notes)
    $('#sizes').textContent = readable(file.size) + ' → ' + readable(blob.size)
    show('done')
    link.focus({ preventScroll: true })
  }
  function start(file) {
    leave()
    release()
    $('#error').textContent = ''
    const suffix = file.name.split('.').pop().toLowerCase()
    trail?.begin(EXTENSIONS.includes(suffix) ? suffix : '')
    try {
      validate(file.name, file.size)
    } catch (e) {
      return fail(e.message, 'validacao')
    }
    trail?.log('validacao')
    $('#name').textContent = file.name
    bar.value = 0
    show('busy')
    // Sem avanço por um minuto, a tarefa é encerrada.
    const wait = () => {
      clearTimeout(timer)
      timer = setTimeout(() => fail('A limpeza parou de avançar. Tente de novo ou use outro navegador.', 'limpeza'), 60000)
    }
    try {
      const current = (worker = new Worker(new URL('worker.js' + new URL(import.meta.url).search, base)))
      wait()
      current.onerror = () => fail('O motor não carregou. Atualize a página e tente de novo.', 'limpeza')
      current.onmessage = ({ data }) => {
        if (worker !== current) return
        if (data.progress !== undefined) {
          bar.value = data.progress
          return wait()
        }
        // As etapas chegam juntas, no fim. Cada uma terminou antes das que vieram depois dela.
        let ago = data.steps.reduce((sum, [, , ms]) => sum + ms, 0)
        for (const step of data.steps) trail?.log(...step, (ago -= step[2]))
        if (data.error) fail(data.error, 'limpeza')
        else done(file, data)
      }
      current.postMessage(file)
    } catch {
      fail('Use um navegador atualizado para limpar arquivos.', 'limpeza')
    }
  }

  input.accept = EXTENSIONS.map((x) => '.' + x).join(',')
  input.onchange = () => input.files[0] && start(input.files[0])
  $('#choose').onclick = () => input.click()
  for (const button of zone.querySelectorAll('[data-reset]')) button.onclick = reset
  link.addEventListener('click', () => trail?.log('download'))

  // Soltar funciona em qualquer ponto da página.
  let depth = 0
  const over = (on) => zone.classList.toggle('drag', on)
  document.addEventListener('dragenter', (e) => {
    if (e.dataTransfer?.types.includes('Files')) over(++depth > 0)
  })
  document.addEventListener('dragleave', () => over((depth = Math.max(0, depth - 1)) > 0))
  document.addEventListener('dragover', (e) => e.preventDefault())
  document.addEventListener('drop', (e) => {
    e.preventDefault()
    over((depth = 0) > 0)
    const files = e.dataTransfer?.files
    if (!files?.length) return
    if (files.length > 1) {
      reset()
      $('#error').textContent = 'Solte um arquivo por vez.'
    } else start(files[0])
  })
  window.addEventListener('pagehide', reset)
  show('idle')
}

// ---------- Aplicativo instalado e atualização ----------
let installer
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installer = e
})
const help = $('#installation')
$('#install').onclick = async () => {
  if (!installer) return help.showModal()
  const prompt = installer
  installer = null
  await prompt.prompt()
}
help.onclick = (e) => {
  if (e.target === help || e.target.closest('[data-close]')) help.close()
}
navigator.serviceWorker
  ?.register(new URL('sw.js', base))
  .then((reg) => {
    const offer = () => {
      const button = $('#update')
      button.hidden = false
      button.onclick = () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
        reg.waiting?.postMessage('activate')
      }
    }
    if (reg.waiting) offer()
    reg.onupdatefound = () => {
      const next = reg.installing
      next.onstatechange = () => next.state === 'installed' && navigator.serviceWorker.controller && offer()
    }
  })
  .catch(() => {})
const network = () => ($('#offline').hidden = navigator.onLine)
window.addEventListener('online', network)
window.addEventListener('offline', network)
network()

// ---------- Busca nos guias ----------
const search = $('#search')
if (search) {
  const plain = (text) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  search.oninput = () => {
    const words = plain(search.value).split(/\s+/).filter(Boolean)
    let count = 0
    for (const group of document.querySelectorAll('[data-group]')) {
      let any = false
      for (const item of group.querySelectorAll('.card')) {
        item.hidden = !words.every((w) => plain(item.textContent).includes(w))
        any ||= !item.hidden
        if (!item.hidden) count++
      }
      group.hidden = !any
    }
    $('#empty').hidden = count > 0
  }
}

// ---------- Contato ----------
const contact = $('#contact')
if (contact) {
  const answer = $('#answer')
  contact.onsubmit = async (e) => {
    e.preventDefault()
    const button = contact.querySelector('button')
    button.disabled = true
    answer.textContent = 'Enviando…'
    const body = new FormData(contact)
    body.set('fuso', timeZone)
    try {
      const response = await fetch(new URL('api.php?action=contact', base), {
        method: 'POST',
        body,
        headers: { 'X-MCF': '1' },
        redirect: 'error',
      })
      if (response.status === 429) throw Error('Você já enviou mensagens há pouco. Tente de novo em uma hora.')
      if (!response.ok) throw Error('A mensagem não foi enviada. Confira os campos e tente de novo.')
      const { confirmed } = await response.json()
      answer.textContent = confirmed
        ? 'Mensagem enviada. Mandamos uma confirmação para o seu e-mail.'
        : 'Mensagem enviada. Responderemos pelo e-mail informado.'
      contact.reset()
    } catch (error) {
      answer.textContent = error instanceof TypeError ? 'Sem conexão. Tente de novo mais tarde.' : error.message
    } finally {
      button.disabled = false
    }
  }
}
