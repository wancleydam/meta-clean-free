/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Executa o motor fora da tela. Recebe um File e devolve a cópia ou uma mensagem de erro.
import { FOUND, FileError } from './engine/core.js'
import { fromBlob } from './engine/io.js'
import { cleanFile } from './engine/index.js'

self.onmessage = async ({ data: file }) => {
  const steps = []
  let stage = 'leitura',
    since = performance.now(),
    last = 0
  const step = (next, result = 'ok') => {
    steps.push([stage, result, performance.now() - since])
    stage = next
    since = performance.now()
  }
  try {
    const origin = fromBlob(file)
    // Avanço real: metade para a limpeza, metade para a conferência.
    origin.onread = (part, again) => {
      const now = performance.now()
      if (now - last < 80) return
      last = now
      self.postMessage({ progress: (part + (again ? 1 : 0)) / 2 })
    }
    const { out, type, found, notes } = await cleanFile(origin, step)
    const blob = out.blob(type)
    step('')
    const removed = Object.keys(FOUND)
      .filter((k) => found.has(k))
      .map((k) => FOUND[k])
    self.postMessage({ blob, removed, notes: [...notes], steps })
  } catch (e) {
    step('', 'erro')
    const error =
      e instanceof FileError
        ? e.message
        : e?.name === 'NotReadableError' || e?.name === 'NotFoundError'
          ? 'Não foi possível ler o arquivo. Se ele está na nuvem, baixe para o aparelho e escolha de novo.'
          : 'Não foi possível limpar este arquivo. O original não foi alterado.'
    self.postMessage({ error, steps })
  }
}
