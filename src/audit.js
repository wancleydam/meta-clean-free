/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Envia ao próprio site o fuso do aparelho e as etapas da limpeza, quando o painel está instalado.
// Nome, conteúdo e mensagens nunca entram na fila.

/** Fuso do aparelho pelo nome mundial, como America/Manaus. Vazio se o navegador não souber. */
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''

export function auditTrail() {
  if (document.body.dataset.registro !== 'on') return null
  const url = new URL('registro.php', import.meta.url)
  let queue = [],
    timer,
    job
  // O servidor escreve na página o fuso que já conhece deste navegador.
  let news = timeZone !== '' && document.body.dataset.fuso !== timeZone
  function flush() {
    clearTimeout(timer)
    const batch = queue.splice(0, 40)
    if ((!batch.length && !news) || !navigator.onLine) return
    news = false
    // Cada etapa diz há quanto tempo aconteceu. O servidor desconta do relógio dele, e o do aparelho
    // não entra na conta: pode estar errado.
    const now = performance.now()
    const events = batch.map(({ at, row }) => [...row, Math.max(0, Math.round(now - at))])
    fetch(url, {
      method: 'POST',
      headers: { 'X-MCF': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fuso: timeZone, eventos: events }),
      redirect: 'error',
      cache: 'no-store',
      keepalive: true,
    }).catch(() => {})
  }
  window.addEventListener('pagehide', flush)
  if (news) timer = setTimeout(flush, 1000)
  return {
    begin(ext) {
      if (!globalThis.crypto?.randomUUID) return
      job = { id: crypto.randomUUID().replaceAll('-', ''), ext, start: performance.now() }
      this.log('selecao')
    },
    /** `ago`: há quantos milissegundos a etapa terminou. */
    log(op, result = 'ok', ms = performance.now() - (job?.start ?? 0), ago = 0) {
      if (!job || queue.length >= 40) return
      const row = [op, result, job.ext, job.id, Math.min(86400000, Math.max(0, Math.round(ms)))]
      queue.push({ at: performance.now() - ago, row })
      if (queue.length === 1) {
        clearTimeout(timer)
        timer = setTimeout(flush, 100)
      }
      if (queue.length === 40) flush()
    },
    end() {
      job = null
    },
  }
}
