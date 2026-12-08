// Bundle size guard (docs/dev/MOBIL.md, "Performans"). Run after `npm run build`: lists every JS chunk in dist/assets,
// largest first, marks the ones index.html loads at startup, and fails when the main chunk or the whole startup set (every
// file index.html loads: main plus React) is over its budget, or any chunk is over the ceiling. Sizes are uncompressed
// bytes (kB = 1000 bytes, as Vite prints them); gzip is shown for reference.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

// Budgets sit about 5% above the measured size (H3b with E3: main 431.0 kB, startup 649.6 kB); raise only with a reason in the plan.
const MAIN_BUDGET_KB = 450 // the app's own startup code (React is in its own chunk)
const STARTUP_BUDGET_KB = 680 // every JS file index.html loads before the first paint
const CHUNK_CEILING_KB = 700 // no single JS file above this

const dist = join(process.cwd(), 'dist')
let html
try {
  html = readFileSync(join(dist, 'index.html'), 'utf8')
} catch {
  console.error('dist/index.html yok: önce `npm run build` çalıştır.')
  process.exit(1)
}
const entry = html.match(/<script[^>]*type="module"[^>]*src="\/?(assets\/[^"]+\.js)"/)?.[1]
if (!entry) {
  console.error('index.html içinde giriş betiği bulunamadı.')
  process.exit(1)
}
const startup = new Set([entry, ...Array.from(html.matchAll(/rel="modulepreload"[^>]*href="\/?(assets\/[^"]+\.js)"/g), (m) => m[1])])

const kb = (bytes) => (bytes / 1000).toFixed(1)
const chunks = readdirSync(join(dist, 'assets'))
  .filter((name) => name.endsWith('.js'))
  .map((name) => {
    const path = join(dist, 'assets', name)
    return { file: `assets/${name}`, bytes: statSync(path).size, gzip: gzipSync(readFileSync(path)).length }
  })
  .sort((a, b) => b.bytes - a.bytes)

const width = Math.max(...chunks.map((c) => c.file.length))
console.log(`${'JS parçası'.padEnd(width)}  ${'kB'.padStart(7)}  ${'gzip'.padStart(7)}`)
for (const c of chunks) {
  const tag = c.file === entry ? '  ana paket' : startup.has(c.file) ? '  açılışta' : ''
  console.log(`${c.file.padEnd(width)}  ${kb(c.bytes).padStart(7)}  ${kb(c.gzip).padStart(7)}${tag}`)
}
const atStartup = chunks.filter((c) => startup.has(c.file))
const sum = (list, key) => list.reduce((total, c) => total + c[key], 0)
console.log(`\n${chunks.length} parça, toplam ${kb(sum(chunks, 'bytes'))} kB. Açılışta ${atStartup.length} dosya: ${kb(sum(atStartup, 'bytes'))} kB (gzip ${kb(sum(atStartup, 'gzip'))} kB).`)

const failures = []
const main = chunks.find((c) => c.file === entry)
if (!main) failures.push(`ana paket ${entry} dist/assets içinde yok`)
else if (main.bytes > MAIN_BUDGET_KB * 1000) failures.push(`ana paket ${kb(main.bytes)} kB, bütçe ${MAIN_BUDGET_KB} kB`)
const startupBytes = sum(atStartup, 'bytes')
if (startupBytes > STARTUP_BUDGET_KB * 1000) failures.push(`açılış dosyaları ${kb(startupBytes)} kB, bütçe ${STARTUP_BUDGET_KB} kB`)
for (const c of chunks) if (c.bytes > CHUNK_CEILING_KB * 1000) failures.push(`${c.file} ${kb(c.bytes)} kB, tavan ${CHUNK_CEILING_KB} kB`)

if (failures.length) {
  console.error(`\nBoyut sınırı aşıldı:\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log(`Ana paket ${kb(main.bytes)} / ${MAIN_BUDGET_KB} kB, açılış ${kb(startupBytes)} / ${STARTUP_BUDGET_KB} kB, en büyük parça ${kb(chunks[0].bytes)} / ${CHUNK_CEILING_KB} kB: tamam.`)
