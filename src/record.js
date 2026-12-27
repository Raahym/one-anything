import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UsageError } from './cli.js'
import { launch } from './browser.js'
import { compare, screenKey, unstableBetween } from './compare.js'
import { loadConfig, loginSteps, parseOptions, parseStep } from './config.js'
import { play, plan, shown } from './play.js'
import { clean } from './capture.js'

export const VERSION = 3
export const TOOL = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const LOCKED = ['routes', 'viewports', 'schemes', 'clock', 'flows', 'login']
// What must be the same in both runs of the original, or the recording is not worth keeping.
const FIRM = ['screen', 'step', 'status', 'path', 'settled']
const SHOT = /^shots\/\d{4}\.png$/
const AGAIN = 'Record again: one-anything record'
const sha = (buf) => createHash('sha256').update(buf).digest('hex')

export const HELP = `Usage: one-anything record [-C <dir>] [--url <original>] [--only <route or flow>]

Plays every route and flow in one-anything.json on the original app twice in headless Chrome
and keeps what it shows in recording/. Lines and fields that differ between the two runs are
unstable and not judged by check.
`

/** The config parts that shape a recording. Text typed into a password field becomes a salted hash. */
function locked(config, secrets, salt) {
  const parts = Object.fromEntries(LOCKED.map((k) => [k, config[k]]))
  parts.flows = Object.fromEntries(Object.entries(config.flows).map(([name, steps]) => [name, steps.map((text, i) => {
    if (!secrets.some((s) => s.source === name && s.step === i)) return text
    return `${shown(parseStep(text), true)} sha256:${sha(`${salt}${parseStep(text).value}`).slice(0, 16)}`
  })]))
  return parts
}

/** This system, to tell a check on another one apart. */
export const madeWith = (browser) => ({ browser, platform: `${process.platform} ${process.arch}`, tool: TOOL })

/** Fail early, with a plain message, when nothing answers at the URL. */
export async function reachable(url) {
  try {
    await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5000) })
  } catch {
    throw new UsageError(`Nothing answers at ${url}. Start the app there, then run this again.`)
  }
}

/** Read the recording after checking its lock against the files and the config. */
export function readRecording(dir, config) {
  const root = join(dir, 'recording')
  let lock
  try { lock = JSON.parse(readFileSync(join(root, 'lock.json'), 'utf8')) } catch {
    throw new UsageError(`No recording in ${dir}. Run one-anything record first.`)
  }
  const files = lock.files ?? {}
  const shots = existsSync(join(root, 'shots')) ? readdirSync(join(root, 'shots')).map((f) => `shots/${f}`) : []
  for (const name of new Set([...Object.keys(files), ...shots, 'recording.json'])) {
    const path = join(root, name)
    const safe = name === 'recording.json' || SHOT.test(name)
    if (!safe || !files[name] || !existsSync(path) || sha(readFileSync(path)) !== files[name]) {
      throw new UsageError(`recording/${name} changed since it was recorded. ${AGAIN}`)
    }
  }
  const recording = JSON.parse(readFileSync(join(root, 'recording.json'), 'utf8'))
  if (recording.version !== VERSION) throw new UsageError(`The recording was made by an older one-anything. ${AGAIN}`)
  for (const s of recording.screens) {
    if (s.shot !== null && !SHOT.test(s.shot)) throw new UsageError(`recording/recording.json changed since it was recorded. ${AGAIN}`)
  }
  const now = locked(config, recording.secrets ?? [], lock.salt ?? '')
  for (const key of LOCKED) {
    if (JSON.stringify(lock.config?.[key]) !== JSON.stringify(now[key])) {
      throw new UsageError(`"${key}" in one-anything.json changed since the recording. ${AGAIN}`)
    }
  }
  return recording
}

function writeRecording(dir, recording, config) {
  const root = join(dir, 'recording')
  rmSync(join(root, 'shots'), { recursive: true, force: true })
  for (const f of ['recording.json', 'lock.json']) rmSync(join(root, f), { force: true })
  mkdirSync(join(root, 'shots'), { recursive: true })
  const files = {}
  const screens = recording.screens.map(({ png, ...screen }, i) => {
    if (!png) return { ...screen, shot: null }
    const shot = `shots/${String(i + 1).padStart(4, '0')}.png`
    writeFileSync(join(root, shot), png)
    files[shot] = sha(png)
    return { ...screen, shot }
  })
  const json = `${JSON.stringify({ ...recording, screens }, null, 2)}\n`
  writeFileSync(join(root, 'recording.json'), json)
  files['recording.json'] = sha(json)
  const note = 'Written by one-anything record. Do not edit this folder by hand: record again instead.'
  const salt = randomBytes(16).toString('hex')
  writeFileSync(join(root, 'lock.json'), `${JSON.stringify({ note, salt, config: locked(config, recording.secrets, salt), files }, null, 2)}\n`)
}

/** Why two runs of the original cannot make a recording, or an empty list. */
function disagreements(first, second) {
  const at = (s) => `${s.where} (${s.viewport} ${s.scheme})`
  const out = []
  for (const [run, screens] of [[1, first], [2, second]]) {
    for (const s of screens) if (s.capture.step) out.push(`  ${at(s)}, run ${run}: ${s.capture.step}`)
  }
  const show = (v) => (v === null ? 'missing' : JSON.stringify(v))
  for (const d of compare(first, second)) {
    if (FIRM.includes(d.what) && d.what !== 'step') out.push(`  ${at(d)}: ${d.what} was ${show(d.was)} in run 1 and ${show(d.now)} in run 2`)
  }
  return out.map(clean).map((l) => `  ${l}`)
}

export async function run(argv, io) {
  const opts = parseOptions(argv)
  if (opts.help) { io.out(HELP); return 0 }
  const config = loadConfig(opts.dir)
  const base = opts.url ?? config.original
  if (!base) throw new UsageError('Set "original" in one-anything.json or pass --url.')
  if (!plan(config, opts.only).length) throw new UsageError('one-anything.json lists no routes or flows, so there is nothing to record.')
  let previous = null
  if (opts.only !== undefined) {
    try { previous = readRecording(opts.dir, config) } catch (e) {
      throw new UsageError(`--only adds to a full recording, and there is none that fits: ${e.message}`)
    }
    // Keep the old screens' PNGs in memory: the folder is rewritten. readRecording checked each name.
    for (const s of previous.screens) s.png = s.shot ? readFileSync(join(opts.dir, 'recording', s.shot)) : null
  }
  const login = loginSteps(config)
  if (login.length && login.at(-1).kind !== 'hover') {
    io.out('The last login step does not prove that the login worked. End with a step like: hover Sign out\n')
  }
  await reachable(base)
  const browser = io.browser ?? (await launch())
  const env = {}
  let first
  let second
  try {
    io.out(`Playing ${base} twice...\n`)
    first = await play(browser, config, base, { only: opts.only, login, recorded: previous?.screens, env })
    second = await play(browser, config, base, { only: opts.only, login, recorded: previous?.screens, env: {} })
  } finally {
    if (!io.browser) await browser.close()
  }
  const wrong = disagreements(first, second)
  if (wrong.length) {
    throw new UsageError(`The two runs of the original did not do the same, so nothing was recorded:\n${wrong.join('\n')}\n`
      + 'Fix the flow, reset the app\'s server state between runs (data the first run saved), or add a wait step, then record again.')
  }
  let unstable = unstableBetween(first, second)
  let screens = first
  let secrets = env.secrets
  if (previous) {
    const keep = (s) => s.source !== opts.only
    screens = [...previous.screens.filter(keep), ...first].sort((a, b) => order(config, a) - order(config, b))
    unstable = [...previous.unstable.filter((u) => previous.screens.some((s) => keep(s) && screenKey(s) === screenKey(u))), ...unstable]
    secrets = [...(previous.secrets ?? []).filter(keep), ...secrets]
  }
  writeRecording(opts.dir, { version: VERSION, original: base, clock: config.clock, madeWith: madeWith(env.browser), secrets, screens, unstable }, config)
  io.out(`Recorded ${first.length} screens of ${base} in ${join(opts.dir, 'recording')}.\n`)
  for (const s of first) if (s.capture.settled === 'no') io.out(`  Never settled: ${s.where} (${s.viewport} ${s.scheme}). It kept changing for 10 s; captured as it was.\n`)
  if (unstable.length) {
    io.out('Unstable on the original, so check will not judge these:\n')
    for (const u of unstable) io.out(`  ${u.where} (${u.viewport} ${u.scheme}): ${u.what}${u.lines ? ` ${u.lines.map((l) => JSON.stringify(l)).join(', ')}` : ''}\n`)
  }
  io.out('Next: one-anything check plays the port and compares it with this recording.\n')
  return 0
}

// Keep screens in plan order when --only merges new ones into an old recording.
function order(config, screen) {
  const sources = [...config.routes, ...Object.keys(config.flows)]
  const step = Number(screen.where.match(/ › (\d+)\. /)?.[1] ?? 0)
  return sources.indexOf(screen.source) * 1000 + step
}
