/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Guarda só o necessário para limpar arquivos sem internet. `files` e `version` vêm do build.
// Páginas visitadas ficam disponíveis depois. API, painel e arquivos do usuário nunca entram.
const scope = self.registration.scope
const prefix = 'mcf1:' + scope + ':'
const key = prefix + version
const shell = new Set(files.map((path) => new URL(path, scope).href))

self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((cache) => cache.addAll([...shell].map((u) => new Request(u, { headers: { 'X-MCF-Cache': '1' } })))),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const old of await caches.keys())
        if (/^mcf\d:/.test(old) && old.includes(':' + scope + ':') && old !== key) await caches.delete(old)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (e) => {
  if (e.data === 'activate') self.skipWaiting()
})
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || !url.href.startsWith(scope)) return
  // Uma página nova pede arquivos novos: o cache antigo não responde por eles.
  const asked = url.searchParams.get('v')
  url.search = ''
  if (request.mode === 'navigate') {
    if (/\/admin(?:\/|$)|\.php$/.test(url.pathname)) return
    // Rede primeiro, sem aceitar página antiga do cache do navegador. A cópia guardada aqui só aparece
    // quando não há conexão.
    e.respondWith(
      fetch(request.url, { credentials: 'include', redirect: 'manual', cache: 'no-cache' })
        .then((response) => {
          if (response.ok && response.type === 'basic' && !shell.has(url.href)) {
            const copy = response.clone()
            caches.open(key).then((cache) => cache.put(url.href, copy))
          }
          return response
        })
        .catch(async () => {
          const cache = await caches.open(key)
          return (await cache.match(url.href)) || (await cache.match(scope)) || Response.error()
        }),
    )
  } else if (shell.has(url.href) && (!asked || asked === version))
    e.respondWith(caches.open(key).then(async (cache) => (await cache.match(url.href)) || fetch(request)))
})
