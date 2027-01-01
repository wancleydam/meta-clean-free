/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Acesso a arquivos do disco com a mesma interface usada pelo motor no navegador.
import { closeSync, fstatSync, openSync, readSync, writeSync } from 'node:fs'
import { fromReader } from '../src/engine/io.js'

export function openFile(path) {
  const fd = openSync(path, 'r')
  const size = fstatSync(fd).size
  const read = (a, b) => {
    const data = new Uint8Array(b - a)
    for (let p = 0; p < data.length; ) {
      const n = readSync(fd, data, p, data.length - p, a + p)
      if (!n) throw Error('fim inesperado')
      p += n
    }
    return data
  }
  const origin = fromReader(size, read, null)
  return { origin, close: () => closeSync(fd) }
}

/** Grava a cópia montada pelo motor, trecho por trecho. */
export function saveSink(sink, path) {
  const fd = openSync(path, 'w')
  try {
    for (const part of sink.done()) {
      if (part.data) writeSync(fd, part.data)
      else
        for (let p = 0; p < part.size; p += 8388608) {
          const end = Math.min(part.size, p + 8388608)
          writeSync(fd, part.origin.load(part.start + p, part.start + end))
        }
    }
  } finally {
    closeSync(fd)
  }
}
