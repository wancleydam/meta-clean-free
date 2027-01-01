/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Sobe uma cópia descartável do pacote, com PHP e as regras reais do .htaccess.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'

export const PHP = process.env.PHP_BIN || 'php'
export const launch = () => chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined })

export async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  probe.close()
  return port
}
/** `rules: false` ignora o .htaccess, como faz um servidor sem suporte a ele. */
export async function startSite(env = {}, { rules = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'mcf-site-'))
  cpSync('dist', dir, { recursive: true })
  const port = await freePort()
  const log = []
  // O servidor embutido não lê .user.ini; os mesmos limites entram pela linha de comando.
  const limits = [...readFileSync(join(dir, 'public_html/.user.ini'), 'utf8').matchAll(/^(\w[\w.]*=\S+)$/gm)].flatMap((m) => ['-d', m[1]])
  const child = spawn(PHP, [...limits, '-S', '127.0.0.1:' + port, '-t', join(dir, 'public_html'), ...(rules ? [resolve('tests/router.php')] : [])], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  child.stderr.on('data', (d) => log.push(String(d)))
  const url = `http://127.0.0.1:${port}/`
  for (let i = 0; i < 100; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) break
    if (i === 99) throw Error('O PHP não iniciou: ' + log.join(''))
    await wait(50)
  }
  return {
    url,
    dir,
    private: (name) => join(dir, 'arquivos_seguros', name),
    has: (name) => existsSync(join(dir, name)),
    /** Avisos e erros do PHP durante o teste. */
    problems: () => log.join('').split('\n').filter((l) => /PHP (?:Warning|Notice|Fatal|Deprecated|Parse)|Meta Clean Free,/.test(l)),
    async stop() {
      child.kill()
      await once(child, 'exit')
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    },
  }
}
