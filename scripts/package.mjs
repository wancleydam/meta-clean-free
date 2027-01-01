/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// Monta o pacote final em um ZIP com três pastas: github/, metacleanfree/ e documentacao/.
// Só chega ao fim se dependências, testes, manual e conferência de conteúdo passarem.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib'
import { readZip } from '../src/engine/documents.js'
import { Source, fromBytes } from '../src/engine/io.js'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const REPO = ['.gitattributes', '.github', '.gitignore', 'LICENSE', 'README.md', 'content', 'docs', 'package-lock.json', 'package.json', 'php', 'public', 'scripts', 'src', 'tests']
// Códigos do dono do site: vão só no pacote do servidor.
const OWN = existsSync('padroes.local.json')
  ? Object.entries(JSON.parse(readFileSync('padroes.local.json', 'utf8'))).filter(([k]) => k !== 'adsense.fase').map(([, v]) => v.replace(/^ca-/, ''))
  : []
const LEIAME = `Meta Clean Free ${version}

metacleanfree   Site pronto para o servidor.
                public_html vai para a pasta publica da hospedagem.
                arquivos_seguros fica ao lado dela, fora do acesso publico.
github          Codigo-fonte, testes e textos. Pode ser publico.
documentacao    Manual completo. Abra Documentacao-${version}.html no navegador.

Comece pelo manual, capitulo "Instalar e atualizar".
Ja tem o site no ar? Faca uma copia das pastas e do banco antes de trocar os arquivos.
`

/** Executa uma etapa e interrompe tudo se ela falhar. */
function step(name, command, args, save) {
  console.log('> ' + name)
  const options = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26, shell: !args }
  const { status, stdout } = args ? spawnSync(command, args, options) : spawnSync(command, options)
  if (save) writeFileSync(save, stdout)
  if (status !== 0) {
    console.error(stdout)
    throw Error('Etapa reprovada: ' + name)
  }
  return stdout
}

/** Todos os arquivos de um caminho, em ordem. */
function walk(path) {
  if (!statSync(path).isDirectory()) return [path]
  return readdirSync(path)
    .sort()
    .filter((n) => n !== '__pycache__' && !n.endsWith('.local.json'))
    .flatMap((n) => walk(join(path, n)))
}

/** O repositório pode ser público: nada que identifique o dono do site ou a máquina entra nele. */
function inspect(name, data) {
  const text = data.toString('latin1')
  const rules = [
    [/ca-pub-(?!1234567890123456|0{16})\d{16}|\bG-(?!TESTE|ABC|X{10})[A-Z0-9]{10}\b/g, 'código do Google'],
    [/-----BEGIN [A-Z ]*PRIVATE KEY|\bgh[pousr]_\w{30,}/g, 'credencial'],
    [/(?:[A-Z]:[\\/]+Users[\\/]+|\/(?:home|Users)\/)(?!(?:usuario|ana|maria|nome)\b)\w+/g, 'caminho pessoal'],
    [/(?<![\w.])(?!(?:conta|seuemail)@)[\w.+-]+@(?:gmail|hotmail|outlook|yahoo|icloud)\.\w+/gi, 'e-mail pessoal'],
  ]
  for (const [rule, what] of rules) for (const [hit] of text.matchAll(rule)) throw Error(`${what} em ${name}: ${hit.slice(0, 40)}`)
  for (const value of OWN) if (text.includes(value)) throw Error(`código deste site em ${name}`)
}

/**
 * Grava um ZIP com a data de agora. O servidor usa a data de cada arquivo para dizer ao navegador se
 * ele mudou: uma data fixa faria versões diferentes parecerem iguais.
 */
function zip(files) {
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const parts = [],
    index = []
  let at = 0
  for (const [name, data] of files) {
    const path = Buffer.from(name)
    const packed = deflateRawSync(data, { level: 9 })
    const small = packed.length < data.length
    const body = small ? packed : data
    // Versão, nomes em UTF-8, método, hora, data, CRC e tamanhos.
    const info = Buffer.alloc(26)
    info.writeUInt16LE(20, 0)
    info.writeUInt16LE(0x800, 2)
    info.writeUInt16LE(small ? 8 : 0, 4)
    info.writeUInt16LE(time, 6)
    info.writeUInt16LE(date, 8)
    info.writeUInt32LE(crc32(data), 10)
    info.writeUInt32LE(body.length, 14)
    info.writeUInt32LE(data.length, 18)
    info.writeUInt16LE(path.length, 22)
    parts.push(Buffer.from('PK\x03\x04'), info, path, body)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE((0o100644 << 16) >>> 0, 6) // permissão de leitura no Linux
    tail.writeUInt32LE(at, 10)
    index.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 3]), info, tail, path)
    at += 30 + path.length + body.length
  }
  const directory = Buffer.concat(index)
  const end = Buffer.alloc(18)
  end.writeUInt16LE(files.length, 4)
  end.writeUInt16LE(files.length, 6)
  end.writeUInt32LE(directory.length, 8)
  end.writeUInt32LE(at, 12)
  return Buffer.concat([...parts, directory, Buffer.from('PK\x05\x06'), end])
}

const files = [['LEIA-ME.txt', Buffer.from(LEIAME.replaceAll('\n', '\r\n'))]]
const add = (from, to, check) => {
  for (const file of walk(from)) {
    const name = to + file.slice(from.length).replaceAll('\\', '/')
    const data = readFileSync(file)
    check?.(name, data)
    files.push([name, data])
  }
}

// O que é rápido vem antes dos testes, para falhar logo.
rmSync('release', { recursive: true, force: true })
mkdirSync('release/documentacao', { recursive: true })
step('Dependências', 'npm audit --audit-level=high')
step('Compilação', process.execPath, ['scripts/build.mjs'])
step('Manual', process.execPath, ['scripts/docs.mjs'])
for (const root of REPO) add(root, 'github/' + root, inspect)
add('dist', 'metacleanfree', (name) => {
  if (/mcf-(?!padroes\.php$)|\.(?:pem|log|sql|zip)$/.test(name)) throw Error('Arquivo privado no pacote do servidor: ' + name)
})
const tests = readdirSync('tests').filter((f) => f.endsWith('.test.mjs')).map((f) => 'tests/' + f)
const report = step('Testes', process.execPath, ['--test', '--test-reporter=spec', ...tests], 'release/documentacao/resultado-dos-testes.txt')
console.log(report.split('\n').filter((l) => /^ℹ (?:tests|pass|fail)/.test(l)).join('\n'))
add('release/documentacao', 'documentacao')

console.log('> Pacote')
const bytes = zip(files)
const saved = `release/meta-clean-free-${version}.zip`
writeFileSync(saved, bytes)
// Reabre o arquivo gravado e compara cada item com a origem.
const disk = readFileSync(saved)
const items = readZip(new Source(fromBytes(disk)))
if (items.length !== files.length) throw Error('O pacote saiu incompleto.')
items.forEach((item, i) => {
  const raw = disk.subarray(item.at, item.at + item.packed)
  if (item.name !== files[i][0] || !(item.method ? inflateRawSync(raw) : raw).equals(files[i][1])) throw Error('Conferência falhou em ' + item.name)
})
console.log(`${saved}: ${files.length} arquivos, ${(bytes.length / 1048576).toFixed(2)} MB\nSHA-256 ${createHash('sha256').update(disk).digest('hex')}`)
