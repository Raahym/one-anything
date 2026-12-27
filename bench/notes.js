#!/usr/bin/env node
// Measures the Notes app in four frameworks. Usage: node bench/notes.js [build] [page] [server]. Results go to bench/results.json.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, release } from 'node:os'
import { Worker } from 'node:worker_threads'
import { launch } from '../src/browser.js'
import { front } from './front.js'

const HERE = new URL('../examples/notes/', import.meta.url).pathname
const OUT = new URL('./results.json', import.meta.url).pathname
const ONE = process.env.ONE_BIN ?? 'one'
const env = { ...process.env, NODE_ENV: 'production', CI: '1', EXPO_NO_TELEMETRY: '1', NEXT_TELEMETRY_DISABLED: '1' }
// The servers are started without npm, whose own memory would count against them.
const APPS = [
  { name: 'One', dir: 'one', port: 4378, build: [ONE, 'build'], made: ['dist', '.one'], serve: [ONE, 'serve', '--port', '4378'] },
  { name: 'Next.js', dir: 'next', port: 4382, build: ['npm', 'run', 'build'], made: ['.next'], serve: ['node', 'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '4382'] },
  { name: 'React Router', dir: 'react-router', port: 4383, build: ['npm', 'run', 'build'], made: ['build', 'node_modules/.vite', '.react-router'], serve: ['node', 'node_modules/@react-router/serve/bin.cjs', './build/server/index.js'], env: { HOST: '127.0.0.1', PORT: '4383' } },
  // Its own preview server: Expo documents it for local testing, so its speed is not measured.
  { name: 'Expo', dir: 'expo', port: 4379, build: ['npx', 'expo', 'export', '-p', 'web', '--clear'], made: ['dist'], serve: ['npx', 'expo', 'serve', '--port', '4379'], preview: true },
]
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const sorted = (list) => [...list].sort((a, b) => a - b)
const at = (list, q) => sorted(list)[Math.min(list.length - 1, Math.floor(q * list.length))]
const round = (n, digits = 0) => Number(n.toFixed(digits))
const spread = (list, digits) => ({ median: round(at(list, 0.5), digits), low: round(Math.min(...list), digits), high: round(Math.max(...list), digits) })
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x)

function family(pid) {
  const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,rss=,time=']).toString().trim().split('\n').map((line) => line.trim().split(/\s+/))
  const mine = new Set([String(pid)])
  for (let grew = true; grew;) {
    grew = false
    for (const [id, parent] of rows) if (mine.has(parent) && !mine.has(id)) { mine.add(id); grew = true }
  }
  const seconds = (time) => time.split(/[:-]/).reduce((sum, part) => sum * 60 + Number(part), 0)
  const list = rows.filter(([id]) => mine.has(id))
  return { mb: list.reduce((sum, row) => sum + Number(row[2]), 0) / 1024, cpu: list.reduce((sum, row) => sum + seconds(row[3]), 0) }
}

const running = new Set()
process.on('exit', () => { for (const stop of running) stop() })

async function serve(app) {
  await fetch(`http://127.0.0.1:${app.port}/`).then(() => { throw new Error(`Port ${app.port} is in use. Stop what runs there first.`) }, () => {})
  const proc = spawn(app.serve[0], app.serve.slice(1), { cwd: HERE + app.dir, env: { ...env, HOST: '127.0.0.1', ...app.env }, stdio: 'ignore', detached: true })
  const stop = () => { running.delete(stop); try { process.kill(-proc.pid, 'SIGKILL') } catch {} }
  running.add(stop)
  for (let i = 0; i < 300; i++) {
    if (await fetch(`http://127.0.0.1:${app.port}/note/1`).then((r) => r.ok, () => false)) return { pid: proc.pid, stop }
    await sleep(100)
  }
  stop()
  throw new Error(`${app.name} did not answer on port ${app.port} within 30 s`)
}

function build(rounds = 3) {
  const times = Object.fromEntries(APPS.map((app) => [app.name, []]))
  for (let i = 0; i < rounds; i++) {
    for (const app of shuffled(APPS)) {
      for (const path of app.made) rmSync(`${HERE}${app.dir}/${path}`, { recursive: true, force: true })
      const start = performance.now()
      execFileSync(app.build[0], app.build.slice(1), { cwd: HERE + app.dir, env, stdio: ['ignore', 'ignore', 'pipe'] })
      times[app.name].push((performance.now() - start) / 1000)
    }
  }
  const mb = (path) => Number(execFileSync('du', ['-skL', path]).toString().split('\t')[0]) / 1024
  return Object.fromEntries(APPS.map((app) => {
    const modules = `${HERE}${app.dir}/node_modules`
    const tool = existsSync(modules) ? modules : execFileSync('which', [ONE]).toString().trim()
    return [app.name, { seconds: spread(times[app.name], 2), toolsMb: round(mb(tool)) }]
  }))
}

// Runs in the page before anything else.
const WATCH = `(() => {
  const m = (window.__bench = {})
  const look = () => {
    if (!m.usable && document.querySelector('[aria-label="Done: Buy milk"]')) requestAnimationFrame(() => { m.usable ??= performance.now() })
    if (m.clicked && !m.arrived && [...document.querySelectorAll('h1,[role=heading]')].some((h) => h.textContent === 'About')) requestAnimationFrame(() => { m.arrived ??= performance.now() })
  }
  new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true })
  addEventListener('click', () => { m.clicked = performance.now() }, true)
})()`

async function visit(browser, web, slow) {
  const page = await browser.newPage()
  try {
    const paths = new Set()
    page.on('Network.requestWillBeSent', ({ request }) => { if (request.url.startsWith(web.url)) paths.add(request.url.slice(web.url.length)) })
    const value = async (expression) => (await page.send('Runtime.evaluate', { expression, returnByValue: true })).result.value
    const until = async (expression) => { for (let i = 0; i < 1500; i++) { if (await value(expression)) return; await sleep(20) } throw new Error(`${web.url}: never saw ${expression}`) }
    await page.send('Page.enable')
    await page.send('Network.enable')
    await page.send('Security.setIgnoreCertificateErrors', { ignore: true })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
    if (slow) {
      await page.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      await page.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 })
    }
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH })
    await page.send('Page.navigate', { url: `${web.url}/` })
    await until('window.__bench?.usable')
    await sleep(1500)
    const files = [...paths].map((path) => web.sizes.get(path)).filter(Boolean)
    const sum = (key, list) => list.reduce((total, file) => total + file[key], 0) / 1024
    await page.send('HeapProfiler.collectGarbage')
    const { usedSize } = await page.send('Runtime.getHeapUsage')
    const js = files.filter((file) => file.js)
    const result = {
      paint: await value(`performance.getEntriesByName('first-contentful-paint')[0].startTime`),
      usable: await value('window.__bench.usable'),
      jsKb: sum('sent', js), jsRawKb: sum('raw', js), allKb: sum('sent', files), heapMb: usedSize / 1048576,
    }
    const { x, y } = await value(`(() => { const r = document.querySelector('a[href="/about"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 })
    await until('window.__bench?.arrived')
    result.about = await value('window.__bench.arrived - window.__bench.clicked')
    return result
  } finally { await page.close() }
}

async function page(rounds = 15) {
  const webs = []
  for (const app of APPS) webs.push({ app, server: await serve(app), web: await front(app.port) })
  const runs = {}
  const browser = await launch()
  try {
    for (const { web } of webs) await visit(browser, web, false) // fills the front; not counted
    for (let i = 0; i < rounds; i++) {
      for (const slow of [true, false]) {
        for (const { app, web } of shuffled(webs)) ((runs[app.name] ??= { slow: [], fast: [] })[slow ? 'slow' : 'fast']).push(await visit(browser, web, slow))
      }
    }
  } finally {
    await browser.close()
    for (const { server, web } of webs) { server.stop(); web.close() }
  }
  const digits = { paint: 0, usable: 0, about: 0, jsKb: 1, jsRawKb: 1, allKb: 1, heapMb: 2 }
  const table = (list) => Object.fromEntries(Object.keys(digits).map((key) => [key, spread(list.map((run) => run[key]), digits[key])]))
  return { chrome: browser.version, rounds, apps: Object.fromEntries(Object.entries(runs).map(([name, both]) => [name, { slow: table(both.slow), fast: table(both.fast) }])) }
}

async function server(rounds = 3, ms = 6000) {
  const load = (port, time, offset) => Promise.all([0, 1, 2].map((n) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./load.js', import.meta.url), { workerData: { port, connections: 16, ms: time, offset: offset + n * 1e6 } })
    worker.once('message', resolve).once('error', reject)
  })))
  const runs = {}
  for (let i = 0; i < rounds; i++) {
    for (const app of shuffled(APPS.filter((one) => !one.preview))) {
      const { pid, stop } = await serve(app)
      try {
        await sleep(1000)
        const idle = family(pid).mb
        await load(app.port, 2000, 1e7) // warm-up
        const before = family(pid).cpu
        const parts = await load(app.port, ms, 2e7)
        const after = family(pid)
        const times = parts.flatMap((part) => part.times)
        const run = (runs[app.name] ??= { idleMb: [], loadedMb: [], perSecond: [], p50: [], p99: [], cpuMs: [], wrong: 0 })
        run.idleMb.push(idle); run.loadedMb.push(after.mb)
        run.perSecond.push(times.length / (ms / 1000)); run.p50.push(at(times, 0.5)); run.p99.push(at(times, 0.99))
        run.cpuMs.push(((after.cpu - before) * 1000) / times.length)
        run.wrong += parts.reduce((sum, part) => sum + part.wrong, 0)
      } finally { stop() }
      await sleep(500)
    }
  }
  return Object.fromEntries(Object.entries(runs).map(([name, { wrong, ...rest }]) => [name, { ...Object.fromEntries(Object.entries(rest).map(([key, list]) => [key, spread(list, key === 'cpuMs' ? 3 : 1)])), wrong }]))
}

const phases = { build, page, server }
const asked = process.argv.slice(2)
if (asked.some((name) => !phases[name])) { console.error('Usage: node bench/notes.js [build] [page] [server]'); process.exit(2) }
const results = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}
results.machine = { cpu: cpus()[0].model, cores: cpus().length, os: `${process.platform} ${release()}`, node: process.version, one: execFileSync(ONE, ['--version']).toString().trim() }
for (const name of asked.length ? asked : Object.keys(phases)) {
  results[name] = await phases[name]()
  writeFileSync(OUT, `${JSON.stringify(results, null, 2)}\n`)
  console.log(name, JSON.stringify(results[name], null, 1))
}
process.exit(0)
