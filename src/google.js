/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Escolha de privacidade, Google Analytics 4 e AdSense. Só é carregado nas páginas em que o
// painel liga algum desses serviços. Nada do Google é pedido antes da resposta do visitante.
const box = document.querySelector('#consent')
if (box) {
  const { ga, client, endpoint } = box.dataset
  const form = box.querySelector('form')
  const nonce = document.querySelector('script[nonce]')?.nonce
  const saved = () => /(?:^|; )mcf_privacidade=e([01])a([01])/.exec(document.cookie)
  const dataLayer = (window.dataLayer ||= [])
  window.gtag = function () {
    dataLayer.push(arguments)
  }
  const consent = (stats, ads) => ({
    analytics_storage: stats ? 'granted' : 'denied',
    ad_storage: ads ? 'granted' : 'denied',
    ad_user_data: ads ? 'granted' : 'denied',
    ad_personalization: ads ? 'granted' : 'denied',
  })
  gtag('consent', 'default', consent(false, false))

  const loaded = new Set()
  function load(src) {
    if (loaded.has(src)) return
    loaded.add(src)
    const script = document.createElement('script')
    script.async = true
    script.crossOrigin = 'anonymous'
    if (nonce) script.nonce = nonce
    script.src = src
    document.head.append(script)
    return script
  }
  let measured = false
  function measure() {
    measured = true
    const params = {
      // Sem consulta na URL e só com o domínio de origem: o suficiente para saber de onde vêm as visitas.
      page_location: location.origin + location.pathname,
      page_referrer: document.referrer ? new URL(document.referrer).origin + '/' : '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    }
    const query = new URLSearchParams(location.search)
    for (const key of ['source', 'medium', 'campaign', 'term', 'content']) {
      const value = query.get('utm_' + key)
      if (/^[a-z0-9-]{1,80}$/.test(value || '')) params['campaign_' + (key === 'campaign' ? 'name' : key)] = value
    }
    gtag('js', new Date())
    gtag('config', ga, params)
    load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga))
  }
  function advertise(personal) {
    const queue = (window.adsbygoogle ||= [])
    queue.requestNonPersonalizedAds = personal ? 0 : 1
    const script = load(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client),
    )
    if (!script) return
    for (const area of document.querySelectorAll('.advert')) {
      area.hidden = false
      script.addEventListener('error', () => (area.hidden = true))
      queue.push({})
    }
  }
  function apply(stats, ads) {
    gtag('consent', 'update', consent(stats, ads))
    if (ga) {
      window['ga-disable-' + ga] = !stats
      if (stats && !measured) measure()
    }
    if (client) advertise(ads)
  }
  function open() {
    const now = saved()
    if (form.stats) form.stats.checked = now?.[1] === '1'
    if (form.ads) form.ads.checked = now?.[2] === '1'
    box.hidden = false
  }

  form.onsubmit = (e) => {
    e.preventDefault()
    const action = e.submitter?.value
    const pick = (field) => !!field && (action === 'accept' || (action === 'save' && field.checked))
    const stats = pick(form.stats),
      ads = pick(form.ads)
    const body = new FormData()
    if (stats) body.set('stats', '1')
    if (ads) body.set('ads', '1')
    fetch(endpoint, { method: 'POST', body, headers: { 'X-MCF': '1' } }).catch(() => {})
    box.hidden = true
    apply(stats, ads)
  }
  const manage = document.querySelector('#privacy-choices')
  if (manage) {
    manage.hidden = false
    manage.onclick = () => {
      open()
      box.querySelector('details').open = true
      box.querySelector('input')?.focus()
    }
  }
  // A barra é fixa no fim da tela. A página ganha o mesmo espaço, para o rodapé não ficar coberto.
  new ResizeObserver(() => (document.body.style.paddingBottom = box.offsetHeight ? box.offsetHeight + 'px' : '')).observe(box)
  const now = saved()
  if (now) apply(now[1] === '1', now[2] === '1')
  else open()
}
