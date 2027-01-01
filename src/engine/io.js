/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Leitura por páginas e escrita por referência. Um arquivo de 1 GB ocupa poucos MB de memória:
// só a estrutura é lida, e o conteúdo vai para a cópia como fatias do original.
import { check, latin } from './core.js'

const PAGE = 1 << 18 // 256 KiB: barato para acessos espalhados
const AHEAD = 16 // 4 MiB por vez quando a leitura é em sequência
const PAGES = 48 // até 12 MiB retidos
const SMALL = 1 << 14 // trechos menores que 16 KiB são copiados em vez de referenciados

/** Origem de bytes com cache de páginas. `read` é síncrono; `slice` devolve uma parte de Blob. */
class Origin {
  constructor(size, read, slice) {
    this.size = size
    this.load = read
    this.slice = slice
    this.cache = new Map()
    this.next = 0
    this.onread = null
  }
  page(index) {
    let data = this.cache.get(index)
    if (data) return data
    const start = index * PAGE
    const count = index === this.next ? AHEAD : 1
    const end = Math.min(this.size, start + PAGE * count)
    const block = this.load(start, end)
    for (let p = 0; p < block.length; p += PAGE) {
      if (this.cache.size >= PAGES) this.cache.delete(this.cache.keys().next().value)
      this.cache.set(index + p / PAGE, block.subarray(p, p + PAGE))
    }
    this.next = index + count
    this.onread?.(end / this.size)
    return this.cache.get(index)
  }
  read(start, end) {
    const index = Math.floor(start / PAGE)
    const from = start - index * PAGE
    if (end - start <= PAGE - from) return this.page(index).subarray(from, from + end - start)
    return this.load(start, end)
  }
}

export const fromBytes = (data) =>
  new Origin(
    data.length,
    (a, b) => data.subarray(a, b),
    (a, b) => data.subarray(a, b),
  )

/** Exclusivo de Web Worker, onde a leitura síncrona não trava a tela. */
export function fromBlob(blob) {
  const reader = new FileReaderSync()
  return new Origin(
    blob.size,
    (a, b) => new Uint8Array(reader.readAsArrayBuffer(blob.slice(a, b))),
    (a, b) => blob.slice(a, b),
  )
}

/** Para testes e outros ambientes com leitura síncrona. */
export const fromReader = (size, read, slice) => new Origin(size, read, slice)

/** Janela de leitura sobre uma origem. Passar do fim gera um erro controlado. */
export class Source {
  constructor(origin, base = 0, size = origin.size - base) {
    this.origin = origin
    this.base = base
    this.size = size
    this.low = 0
    this.high = -1 // página corrente vazia
    this.data = null
  }
  sub(start, size) {
    check(start >= 0 && size >= 0 && start + size <= this.size)
    return new Source(this.origin, this.base + start, size)
  }
  at(p) {
    const a = this.base + p
    if (a >= this.low && a < this.high) return this.data[a - this.low]
    check(p >= 0 && p < this.size)
    const index = Math.floor(a / PAGE)
    this.data = this.origin.page(index)
    this.low = index * PAGE
    this.high = Math.min(this.low + this.data.length, this.base + this.size)
    return this.data[a - this.low]
  }
  u16(p, le) {
    const a = this.at(p),
      b = this.at(p + 1)
    return le ? a | (b << 8) : (a << 8) | b
  }
  u32(p, le) {
    const a = this.u16(p, le),
      b = this.u16(p + 2, le)
    return (le ? a | (b << 16) : (a << 16) | b) >>> 0
  }
  u64(p, le) {
    const a = this.u32(p, le),
      b = this.u32(p + 4, le)
    const n = le ? b * 4294967296 + a : a * 4294967296 + b
    check(Number.isSafeInteger(n))
    return n
  }
  bytes(p, n) {
    check(p >= 0 && n >= 0 && p + n <= this.size)
    return this.origin.read(this.base + p, this.base + p + n)
  }
  tag(p, n = 4) {
    return latin(this.bytes(p, n))
  }
  /** Próxima ocorrência de um byte, com a busca nativa do navegador. -1 se não houver. */
  indexOf(byte, p, end = this.size) {
    while (p < end) {
      this.at(p)
      const from = this.base + p - this.low
      const i = this.data.indexOf(byte, from)
      const found = i < 0 ? -1 : this.low + i - this.base
      if (found >= 0) return found < end ? found : -1
      p = this.low + this.data.length - this.base
    }
    return -1
  }
}

/** Cópia em montagem. Trechos vizinhos do original viram uma única fatia. */
export class Sink {
  constructor() {
    this.size = 0
    this.parts = [] // { at, size, data } ou { at, size, origin, start }
    this.run = null
    this.chunk = null
    this.used = 0
  }
  copy(src, start, size) {
    if (!size) return
    check(start >= 0 && size > 0 && start + size <= src.size)
    const a = src.base + start
    const run = this.run
    if (run && run.origin === src.origin && run.start + run.size === a) run.size += size
    else {
      this.settle()
      this.run = { at: this.size, size, origin: src.origin, start: a }
    }
    this.size += size
  }
  write(data) {
    this.settle()
    this.put(data)
    this.size += data.length
  }
  zeros(n) {
    for (; n > 0; n -= 65536) this.write(new Uint8Array(Math.min(n, 65536)))
  }
  /** Junta outra cópia, como uma imagem interna já limpa. */
  append(sink) {
    for (const part of sink.done()) {
      if (part.data) this.write(part.data)
      else this.copy(new Source(part.origin), part.start, part.size)
    }
  }
  settle() {
    const run = this.run
    if (!run) return
    this.run = null
    if (run.size < SMALL) return this.put(run.origin.read(run.start, run.start + run.size), run.at)
    this.close()
    this.parts.push(run)
  }
  put(data, at = this.size) {
    if (data.length >= SMALL) {
      this.close()
      this.parts.push({ at, size: data.length, data })
      return
    }
    if (this.chunk && this.used + data.length > this.chunk.length) this.close()
    if (!this.chunk) {
      this.chunk = new Uint8Array(65536)
      this.used = 0
      this.from = at
    }
    this.chunk.set(data, this.used)
    this.used += data.length
  }
  close() {
    if (!this.chunk) return
    this.parts.push({ at: this.from, size: this.used, data: this.chunk.slice(0, this.used) })
    this.chunk = null
  }
  done() {
    this.settle()
    this.close()
    return this.parts
  }
  blob(type) {
    const parts = this.done().map((p) => p.data || p.origin.slice(p.start, p.start + p.size))
    return new Blob(parts, { type })
  }
  /** Permite reler a cópia antes de criar o Blob, sem gravar nada. */
  origin() {
    const parts = this.done()
    const read = (a, b) => {
      let low = 0,
        high = parts.length - 1
      while (low < high) {
        const mid = (low + high + 1) >> 1
        if (parts[mid].at <= a) low = mid
        else high = mid - 1
      }
      const out = new Uint8Array(b - a)
      for (let i = low, p = a; p < b; i++) {
        const part = parts[i],
          from = p - part.at,
          n = Math.min(part.size - from, b - p)
        out.set(
          part.data
            ? part.data.subarray(from, from + n)
            : part.origin.read(part.start + from, part.start + from + n),
          p - a,
        )
        p += n
      }
      return out
    }
    return new Origin(this.size, read, null)
  }
}
