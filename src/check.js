import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UsageError } from './cli.js'
import { launch } from './browser.js'
import { compare, notJudged, screenKey, unusedAccepts } from './compare.js'
import { loadConfig, loginSteps, parseOptions } from './config.js'
import { play, plan } from './play.js'
import { madeWith, reachable, readRecording } from './record.js'

const HELP = `Usage: one-anything check [-C <dir>] [--url <port>] [--only <route or flow>]

Plays the port the same way as the recording and lists every place it behaves differently.
Writes .one-anything/check.json. Exit 0 when nothing differs, 1 when something does.
`

const show = (v) => (v === null ? '(none)' : JSON.stringify(v))
const at = (s) => `${s.where} (${s.viewport} ${s.scheme})`

// localhost, 127.x.x.x and ::1 are one machine: the same port there is the same app.
const LOOPBACK = /^(localhost|127(\.\d+){3}|\[::1\]|0\.0\.0\.0)$/
function sameApp(a, b) {
  if (!a || !b) return false
  const [x, y] = [new URL(a), new URL(b)]
  const host = (u) => (LOOPBACK.test(u.hostname) ? 'loopback' : u.hostname)
  return x.protocol === y.protocol && host(x) === host(y) && (x.port || x.protocol) === (y.port || y.protocol)
}

/** The last line of a check: never a plain pass when only a part was checked or something was not judged. */
export function verdict({ passed, only, summary }) {
  const part = only === undefined ? '' : `Only ${only} was checked; run check without --only for the rest. `
  if (!passed) return `${part}Next: fix the port, or accept a difference in one-anything.json. one-anything report shows it all in one page.`
  const parts = part ? [part.trim()] : []
  if (summary.notJudged) parts.push(`${summary.notJudged} screens had lines or fields that were unstable on the original and were not judged.`)
  return parts.length ? `No differences in what was judged. ${parts.join(' ')}` : 'The port behaves like the recording.'
}

export async function run(argv, io) {
  const opts = parseOptions(argv)
  if (opts.help) { io.out(HELP); return 0 }
  const config = loadConfig(opts.dir)
  const base = opts.url ?? config.port
  if (!base) throw new UsageError('Set "port" in one-anything.json or pass --url.')
  const recording = readRecording(opts.dir, config)
  if (sameApp(recording.original, base) || sameApp(config.original, base)) {
    throw new UsageError(`The port URL ${base} is the original's URL. Point "port" or --url at the port.`)
  }
  plan(config, opts.only)
  const wanted = recording.screens.filter((s) => opts.only === undefined || s.source === opts.only)
  const login = loginSteps(config)
  await reachable(base)
  const browser = io.browser ?? (await launch())
  const env = {}
  let port
  try {
    io.out(`Playing ${base}...\n`)
    port = await play(browser, config, base, { only: opts.only, login, secrets: recording.secrets ?? [], recorded: recording.screens, env })
  } finally {
    if (!io.browser) await browser.close()
  }

  if (login.length) io.out(`Played ${port.length} screen${port.length === 1 ? '' : 's'} after login.\n`)
  const accept = config.accept.filter((e) => opts.only === undefined || e.where === '*' || wanted.some((s) => s.where === e.where))
  const differences = compare(wanted, port, { accept, unstable: recording.unstable })
  // A "*" entry may match a route or flow that --only left out.
  const unused = unusedAccepts(differences, accept).filter((e) => opts.only === undefined || e.where !== '*')
  const skipped = notJudged(wanted, recording.unstable)

  const out = join(opts.dir, '.one-anything')
  rmSync(join(out, 'shots'), { recursive: true, force: true })
  mkdirSync(join(out, 'shots'), { recursive: true })
  const shots = new Map()
  port.forEach((s, i) => {
    if (!s.png) return
    const shot = `.one-anything/shots/${String(i + 1).padStart(4, '0')}.png`
    writeFileSync(join(opts.dir, shot), s.png)
    shots.set(screenKey(s), shot)
  })
  const screens = wanted.map((s) => {
    const mine = (d) => screenKey(d) === screenKey(s)
    return {
      where: s.where, viewport: s.viewport, scheme: s.scheme,
      original: s.shot ? `recording/${s.shot}` : null, port: shots.get(screenKey(s)) ?? null,
      differences: differences.filter((d) => mine(d) && !d.accepted),
      accepted: differences.filter((d) => mine(d) && d.accepted),
      notJudged: skipped.filter(mine).map(({ what, lines }) => (lines ? { what, lines } : { what })),
    }
  })
  // Each screen is counted once: different, else partly not judged, else the same.
  const different = screens.filter((s) => s.differences.length).length
  const partly = screens.filter((s) => !s.differences.length && s.notJudged.length).length
  const summary = {
    same: screens.length - different - partly, different,
    accepted: differences.filter((d) => d.accepted).length, notJudged: partly, unusedAccept: unused.length,
  }
  const passed = screens.length > 0 && different === 0 && unused.length === 0
  const ran = madeWith(env.browser)
  const result = { version: 2, original: recording.original, port: base, checkedAt: new Date().toISOString(), only: opts.only, passed, summary, madeWith: ran, recordedWith: recording.madeWith, screens, unused }
  writeFileSync(join(out, 'check.json'), `${JSON.stringify(result, null, 2)}\n`)

  const was = recording.madeWith ?? {}
  if (['browser', 'platform', 'tool'].some((k) => was[k] !== ran[k])) {
    io.out(`Warning: recorded with ${was.browser} on ${was.platform} (one-anything ${was.tool}), checked with ${ran.browser} on ${ran.platform} (one-anything ${ran.tool}). `
      + 'Text widths, overflow and accessible names can differ between them; record again on this system if a difference looks like that.\n')
  }
  for (const s of screens.filter((s) => s.differences.length)) {
    io.out(`\n${at(s)}\n`)
    for (const d of s.differences) io.out(`  ${d.what}: ${show(d.was)} → ${show(d.now)}\n`)
  }
  const accepted = screens.flatMap((s) => s.accepted)
  if (accepted.length) io.out(`\nAccepted:\n${accepted.map((d) => `  ${at(d)} ${d.what}: ${show(d.was)} → ${show(d.now)} (${d.accepted})\n`).join('')}`)
  if (skipped.length) {
    io.out('\nNot judged, unstable on the original:\n')
    for (const u of skipped) io.out(`  ${at(u)}: ${u.what}${u.lines ? ` ${u.lines.map(show).join(', ')}` : ''}\n`)
  }
  if (unused.length) {
    io.out(`\nThese accept entries matched nothing. Remove them from one-anything.json:\n`)
    for (const e of unused) io.out(`  ${e.where} ${e.what}: ${show(e.was)} → ${show(e.now)}\n`)
  }
  io.out(`\n${summary.same} screens the same, ${different} different, ${summary.accepted} accepted, ${summary.notJudged} not judged.\n`)
  if (!screens.length) io.out('No screens were compared, so this is not a pass. Add routes or flows and record again.\n')
  io.out(`${verdict(result)}\n`)
  return passed ? 0 : 1
}
