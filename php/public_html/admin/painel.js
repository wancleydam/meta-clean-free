/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
(() => {
  'use strict'

  // 1. Menu lateral mobile (abrir/fechar + tecla Escape)
  const body = document.body
  const setMenu = (open) => {
    body.classList.toggle('menu-aberto', open)
    for (const b of document.querySelectorAll('[aria-controls="lateral"]')) {
      b.setAttribute('aria-expanded', open ? 'true' : 'false')
    }
  }
  for (const btn of document.querySelectorAll('[data-lateral]')) {
    btn.addEventListener('click', () => setMenu(!body.classList.contains('menu-aberto')))
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && body.classList.contains('menu-aberto')) setMenu(false)
  })

  // 2. Contadores de caracteres + prévia ao vivo do Google (SERP preview)
  const amostra = document.querySelector('[data-amostra]')
  const marca = amostra?.dataset.marca || 'Meta Clean Free'
  const outTitulo = amostra?.querySelector('[data-amostra-titulo]')
  const outDesc = amostra?.querySelector('[data-amostra-descricao]')

  for (const el of document.querySelectorAll('[data-conta]')) {
    const limite = Number(el.dataset.conta) || 60
    const badge = document.createElement('small')
    badge.className = 'contador'
    el.insertAdjacentElement('afterend', badge)
    const update = () => {
      const val = el.value.trim() || el.placeholder || ''
      const len = [...val].length
      badge.textContent = len + ' / ' + limite + ' caracteres'
      badge.classList.toggle('excedeu', len > limite + 5)
      if (amostra) {
        if (el.hasAttribute('data-src-titulo') && outTitulo) {
          const full = val + ' | ' + marca
          outTitulo.textContent =
            val.toLowerCase().includes(marca.toLowerCase()) || [...full].length > 65 ? val : full
        }
        if (el.hasAttribute('data-src-descricao') && outDesc) {
          outDesc.textContent = val
        }
      }
    }
    el.addEventListener('input', update)
    update()
  }

  // 3. Gerador de UTM em tempo real (minúsculas, sem acento e hífens)
  const utmBox = document.querySelector('[data-utm-box]')
  if (utmBox) {
    const destino = utmBox.querySelector('[data-utm-destino]')
    const canal = utmBox.querySelector('[data-utm-canal]')
    const out = utmBox.querySelector('[data-utm-url]')
    const copyBtn = utmBox.querySelector('[data-copiar-utm]')
    const fields = Object.fromEntries(
      [...utmBox.querySelectorAll('[data-utm-field]')].map((i) => [i.dataset.utmField, i]),
    )
    const norm = (s) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80)

    const rebuild = () => {
      if (!destino || !out) return
      try {
        const u = new URL(destino.value)
        for (const key of ['source', 'medium', 'campaign', 'content', 'term']) {
          const v = norm(fields[key]?.value || '')
          if (v) u.searchParams.set('utm_' + key, v)
          else u.searchParams.delete('utm_' + key)
        }
        out.textContent = u.href
      } catch {
        out.textContent = destino.value
      }
    }

    canal?.addEventListener('change', () => {
      const opt = canal.selectedOptions[0]
      if (!opt) return
      if (opt.dataset.source && fields.source) fields.source.value = opt.dataset.source
      if (opt.dataset.medium && fields.medium) fields.medium.value = opt.dataset.medium
      rebuild()
    })
    destino?.addEventListener('change', rebuild)
    for (const input of Object.values(fields)) input.addEventListener('input', rebuild)
    copyBtn?.addEventListener('click', () => copyText(out?.textContent || '', copyBtn))
    rebuild()
  }

  // 4. Botões de cópia rápida com fallback seguro
  function copyText(text, btn) {
    if (!text) return
    const feedback = () => {
      const old = btn.textContent
      btn.textContent = 'Copiado!'
      setTimeout(() => {
        btn.textContent = old
      }, 1600)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(feedback).catch(() => fallbackCopy(text, feedback))
    } else {
      fallbackCopy(text, feedback)
    }
  }
  function fallbackCopy(text, onOk) {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      if (document.execCommand('copy')) onOk()
    } finally {
      ta.remove()
    }
  }
  for (const btn of document.querySelectorAll('[data-copiar-texto]')) {
    btn.addEventListener('click', () => copyText(btn.dataset.copiarTexto || '', btn))
  }

  // 5. Confirmação via <dialog> nativo (com fechamento ao clicar fora)
  const dialog = document.querySelector('[data-dialogo]')
  const pergunta = dialog?.querySelector('[data-pergunta]')
  if (dialog) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close('nao')
    })
  }
  for (const btn of document.querySelectorAll('[data-confirmar]')) {
    btn.addEventListener('click', (e) => {
      if (!dialog || !pergunta || btn.dataset.ok === '1') {
        btn.dataset.ok = ''
        return
      }
      e.preventDefault()
      pergunta.textContent = btn.dataset.confirmar || 'Confirmar ação?'
      dialog.showModal()
      dialog.addEventListener(
        'close',
        () => {
          if (dialog.returnValue === 'sim') {
            btn.dataset.ok = '1'
            btn.click()
          }
        },
        { once: true },
      )
    })
  }

  // 6. Relógio do servidor na hora de Brasília, e comparação com o deste aparelho
  const relogio = document.querySelector('[data-relogio]')
  if (relogio) {
    // A hora que veio na página, somada ao tempo que passou desde que ela começou a chegar.
    const chegada = performance.getEntriesByType('navigation')[0]?.responseStart ?? 0
    const agora = () => Number(relogio.dataset.relogio) + performance.now() - chegada
    const formato = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium' })
    const andar = () => {
      const hora = agora()
      relogio.textContent = formato.format(hora).replace(',', '')
      setTimeout(andar, 1000 - (hora % 1000))
    }
    andar()
    const linha = document.querySelector('[data-precisao]')
    if (linha) {
      const segundos = (Date.now() - agora()) / 1000
      const certo = Math.abs(segundos) < 3
      linha.cells[1].textContent = certo
        ? 'Iguais, com menos de 3 segundos de diferença'
        : `O seu aparelho está ${Math.round(Math.abs(segundos)).toLocaleString('pt-BR')} s ${segundos > 0 ? 'adiantado' : 'atrasado'} em relação ao servidor. Confira os dois.`
      const selo = linha.querySelector('.selo')
      selo.textContent = certo ? 'Certo' : 'Atenção'
      selo.className = 'selo ' + (certo ? 'ok' : 'aviso')
    }
  }
})()
