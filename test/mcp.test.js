import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { findChrome } from '../src/browser.js'
import { serve } from './fixtures/web/apps.js'
import { account, login, privateApp, sensitiveForms } from './fixtures/web/login.js'

const BIN = new URL('../bin/one-anything.js', import.meta.url).pathname
const FIXTURE = new URL('./fixtures/scan/expo-router', import.meta.url).pathname
const skipChrome = !findChrome() && !process.env.CI ? 'No Chrome found. Install Chrome or set CHROME_PATH to run the browser tests.' : false
const dirs = []
const tempDir = () => { const d = mkdtempSync(join(tmpdir(), 'one-anything-mcp-')); dirs.push(d); return d }
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }) })

/** Spawn the real server and speak to it. Every stdout line must be a JSON-RPC message. */
function start(env = process.env) {
  const proc = spawn(process.execPath, [BIN, 'mcp'], { env, stdio: ['pipe', 'pipe', 'pipe'] })
  const messages = []
  const impure = []
  const waiters = []
  let buffer = ''
  let stderr = ''
  let last = 0
  const check = () => {
    for (const w of [...waiters]) {
      const hit = messages.find(w.match)
      if (hit) { waiters.splice(waiters.indexOf(w), 1); w.resolve(hit) }
    }
  }
  proc.stdout.setEncoding('utf8')
  proc.stdout.on('data', (chunk) => {
    buffer += chunk
    let nl
    while ((nl = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, nl)
      buffer = buffer.slice(nl + 1)
      try {
        const msg = JSON.parse(line)
        if (msg.jsonrpc !== '2.0') impure.push(line)
        messages.push(msg)
      } catch { impure.push(line) }
    }
    check()
  })
  proc.stderr.on('data', (chunk) => { stderr += chunk })
  const exited = new Promise((resolve) => proc.on('exit', (code) => resolve(code)))
  const wait = (match, ms = 20_000) => new Promise((resolve, reject) => {
    const w = { match, resolve }
    waiters.push(w)
    check()
    setTimeout(() => reject(new Error(`No answer in ${ms} ms. stderr:\n${stderr}`)), ms).unref()
  })
  const client = {
    proc, messages, impure, exited, wait,
    get stderr() { return stderr },
    raw: (text) => proc.stdin.write(`${text}\n`),
    notify: (method, params) => proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`),
    request(method, params) {
      const id = ++last
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
      return wait((m) => m.id === id)
    },
    async init(protocolVersion = '2025-06-18') {
      const r = await client.request('initialize', { protocolVersion, capabilities: {}, clientInfo: { name: 'test', version: '1' } })
      client.notify('notifications/initialized')
      return r
    },
    call: (name, args, meta) => client.request('tools/call', { name, arguments: args, ...(meta && { _meta: meta }) }).then((m) => m.result),
    async stop() {
      proc.stdin.end()
      const code = await exited
      assert.deepEqual(impure, [], 'nothing but protocol messages on stdout')
      return code
    },
  }
  return client
}

test('handshake, ping and the tool list', async () => {
  const c = start()
  const { result } = await c.init()
  assert.equal(result.protocolVersion, '2025-06-18')
  assert.deepEqual(result.capabilities, { tools: { listChanged: false } })
  assert.equal(result.serverInfo.name, 'one-anything')
  assert.deepEqual((await c.request('ping')).result, {})
  const { tools } = (await c.request('tools/list')).result
  assert.deepEqual(tools.map((t) => t.name), ['scan', 'record', 'check', 'differences'])
  for (const t of tools) {
    assert.equal(t.inputSchema.additionalProperties, false)
    assert.deepEqual(t.inputSchema.required, ['dir'])
    assert.ok(t.annotations && t.title)
  }
  for (const name of ['record', 'check', 'differences']) assert.match(tools.find((t) => t.name === name).description, /accepting one is a decision for a person/)
  assert.equal(c.messages.length, 3, 'the initialized notification gets no answer')
  assert.equal(await c.stop(), 0)
})

test('protocol version: the client\'s when supported, otherwise the newest', async () => {
  await Promise.all([['2025-06-18', '2025-06-18'], ['2025-03-26', '2025-03-26'], ['2024-11-05', '2024-11-05'], ['1999-01-01', '2025-06-18']].map(async ([asked, got]) => {
    const c = start()
    assert.equal((await c.init(asked)).result.protocolVersion, got)
    const { tools } = (await c.request('tools/list')).result
    assert.equal('annotations' in tools[0], asked !== '2024-11-05', 'annotations only from 2025-03-26')
    const scan = await c.call('scan', { dir: FIXTURE })
    assert.equal('structuredContent' in scan, got === '2025-06-18', 'structuredContent only from 2025-06-18')
    assert.equal(await c.stop(), 0)
  }))
})

test('arguments are strict, and a bad call is an error result the agent can read', async () => {
  const c = start()
  await c.init()
  const cases = [
    [{ dir: FIXTURE, folder: 'x' }, /Unknown argument "folder" for scan\. Allowed: dir\./],
    [{}, /Missing argument "dir"/],
    [{ dir: 'test/fixtures' }, /"dir" must be an absolute path/],
    [{ dir: 5 }, /"dir" must be a non-empty string/],
  ]
  for (const [args, message] of cases) {
    const r = await c.call('scan', args)
    assert.equal(r.isError, true)
    assert.match(r.content[0].text, message)
  }
  const page = await c.call('differences', { dir: FIXTURE, limit: 500 })
  assert.match(page.content[0].text, /"limit" must be a whole number from 1 to 100/)
  const what = await c.call('differences', { dir: FIXTURE, what: 'colour' })
  assert.match(what.content[0].text, /"what" must be one of: screen, status/)
  const noCheck = await c.call('differences', { dir: FIXTURE })
  assert.equal(noCheck.isError, true)
  assert.match(noCheck.content[0].text, /No check in .*Call check first/)
  const unknown = await c.request('tools/call', { name: 'accept', arguments: {} })
  assert.equal(unknown.error.code, -32602)
  assert.equal(await c.stop(), 0)
})

test('malformed input gets a JSON-RPC error and the server lives on', async () => {
  const c = start()
  const early = await c.request('tools/list')
  assert.equal(early.error.code, -32600, 'tools need initialize first')
  await c.init()
  c.raw('{not json')
  assert.equal((await c.wait((m) => m.error?.code === -32700)).id, null)
  c.raw('[{"jsonrpc":"2.0","id":90,"method":"ping"}]')
  assert.match((await c.wait((m) => m.error?.message.includes('Batches'))).error.message, /one message per line/)
  c.raw('{"jsonrpc":"1.0","id":91,"method":"ping"}')
  assert.equal((await c.wait((m) => m.id === 91)).error.code, -32600)
  c.raw('{"jsonrpc":"2.0","id":92}')
  assert.equal((await c.wait((m) => m.id === 92)).error.code, -32600)
  assert.equal((await c.request('nope/nothing')).error.code, -32601)
  c.raw('')
  c.raw('{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}}')
  assert.deepEqual((await c.request('ping')).result, {})
  assert.equal(await c.stop(), 0)
})

test('scan returns short text and the full result', async () => {
  const c = start()
  await c.init()
  const r = await c.call('scan', { dir: FIXTURE })
  assert.equal(r.isError, false)
  assert.match(r.content[0].text, /^Scanned .*\nSource: Expo Router/)
  assert.equal(r.structuredContent.source.kind, 'expo-router')
  assert.ok(Array.isArray(r.structuredContent.needsPerson))
  assert.equal(await c.stop(), 0)
})

test('login uses only the server environment and masks MCP results', { skip: skipChrome }, async () => {
  const [original, port] = await Promise.all([privateApp(), privateApp('other account')])
  const dir = tempDir()
  writeFileSync(join(dir, 'one-anything.json'), JSON.stringify({
    original: original.url, port: port.url, routes: ['/account'], login, viewports: [{ width: 390, height: 844 }],
  }))
  const c = start({ ...process.env, ...account })
  try {
    await c.init()
    for (const tool of ['record', 'check']) {
      const bad = await c.call(tool, { dir, env: account })
      assert.equal(bad.isError, true)
      assert.match(bad.content[0].text, /Unknown argument "env"/)
    }
    const rec = await c.call('record', { dir })
    assert.equal(rec.isError, false, rec.content[0].text)
    assert.match(rec.content[0].text, /End with a step like: hover Sign out/)
    const check = await c.call('check', { dir })
    assert.equal(check.isError, false, check.content[0].text)
    assert.equal(check.structuredContent.passed, false)
    assert.match(check.content[0].text, /after login/)
    const diff = await c.call('differences', { dir })
    assert.match(diff.content[0].text, /Other account as <\$TEST_EMAIL>/)
  } finally {
    await c.stop()
    await Promise.all([original.close(), port.close()])
  }
  const output = JSON.stringify(c.messages) + c.stderr
  for (const form of sensitiveForms([...original.sessions, ...port.sessions])) assert.ok(!output.includes(form), 'found a login value in MCP output')
})

describe('record, check and differences in headless Chrome', { skip: skipChrome }, () => {
  let original, honest, faulty, dir, c
  before(async () => {
    ;[original, honest, faulty] = await Promise.all([serve('original'), serve('port'), serve('port', 'wrong title')])
    dir = tempDir()
    writeFileSync(join(dir, 'one-anything.json'), JSON.stringify({
      original: original.url, port: honest.url, routes: ['/', '/about', '/old', '/missing'],
      viewports: [{ width: 390, height: 844 }], clock: '2026-01-15T09:00:00Z',
    }))
    c = start()
    await c.init()
  })
  after(async () => {
    if (c) assert.equal(await c.stop(), 0)
    await Promise.all([original, honest, faulty].map((a) => a?.close()))
  })

  test('record sends progress when asked, and one record or check runs at a time', async () => {
    const recording = c.call('record', { dir }, { progressToken: 'rec' })
    const busy = await c.call('check', { dir })
    assert.equal(busy.isError, true)
    assert.match(busy.content[0].text, /already running/)
    const r = await recording
    assert.equal(r.isError, false, r.content[0].text)
    assert.deepEqual(r.structuredContent, { recorded: true, screens: 4, unstable: 0 })
    const progress = c.messages.filter((m) => m.method === 'notifications/progress').map((m) => m.params)
    assert.equal(progress.length, 8, 'four routes, played twice')
    assert.deepEqual(progress.map((p) => p.progress), [1, 2, 3, 4, 5, 6, 7, 8])
    assert.ok(progress.every((p) => p.progressToken === 'rec' && p.total === 8 && p.message))
  })

  test('a failed check is a normal result; differences come a page at a time', async () => {
    const failed = await c.call('check', { dir, url: faulty.url })
    assert.equal(failed.isError, false)
    assert.equal(failed.structuredContent.passed, false)
    assert.deepEqual(failed.structuredContent.differentScreens.map((s) => s.where), ['/about', '/old'])
    assert.match(failed.content[0].text, /2 screens the same, 2 different[^]*call differences/)

    const first = await c.call('differences', { dir, what: 'title', limit: 1 })
    assert.equal(first.structuredContent.total, 2)
    assert.equal(first.structuredContent.next, 1)
    assert.deepEqual(first.structuredContent.differences, [{ where: '/about', viewport: '390x844', scheme: 'light', what: 'title', was: 'About us', now: 'About' }])
    assert.match(first.content[0].text, /2 differences match; showing 1 to 1\. Next page: offset 1\./)
    const second = await c.call('differences', { dir, what: 'title', limit: 1, offset: 1 })
    assert.equal(second.structuredContent.differences[0].where, '/old')
    assert.equal(second.structuredContent.next, null)
    const route = await c.call('differences', { dir, route: '/old' })
    assert.deepEqual(route.structuredContent.differences.map((d) => d.where), ['/old'])
    const none = await c.call('differences', { dir, route: '/', what: 'title' })
    assert.equal(none.structuredContent.total, 0)
  })

  test('a passing check', async () => {
    const r = await c.call('check', { dir })
    assert.equal(r.isError, false, r.content[0].text)
    assert.equal(r.structuredContent.passed, true)
    assert.equal(r.structuredContent.summary.same, 4)
    assert.match(r.content[0].text, /The port behaves like the recording/)
  })

  // Finding 8: a check of one route is never reported as a full pass.
  test('a check with only says what was checked', async () => {
    const r = await c.call('check', { dir, only: '/about' })
    assert.equal(r.isError, false, r.content[0].text)
    assert.equal(r.structuredContent.passed, true)
    assert.equal(r.structuredContent.only, '/about')
    assert.match(r.content[0].text, /Only \/about was checked/)
    assert.doesNotMatch(r.content[0].text, /^The port behaves like the recording\.$/m)
  })

  test('a usage error is an error result', async () => {
    const r = await c.call('check', { dir, url: original.url })
    assert.equal(r.isError, true)
    assert.match(r.content[0].text, /is the original's URL/)
  })

  test('stdin end during a record stops the server and leaves no Chrome behind', async () => {
    const slow = tempDir()
    writeFileSync(join(slow, 'one-anything.json'), JSON.stringify({
      original: original.url, routes: [], viewports: [{ width: 390, height: 844 }], flows: { slow: ['open /', 'wait 20s'] },
    }))
    const own = start()
    await own.init()
    own.call('record', { dir: slow }).catch(() => {})
    // Find this server's Chrome and its profile, then hang up.
    let profile = null
    for (let i = 0; i < 200 && !profile; i++) {
      await new Promise((r) => setTimeout(r, 50))
      if (process.platform === 'win32') { profile = 'n/a'; break }
      let pids = ''
      try { pids = execFileSync('pgrep', ['-P', String(own.proc.pid)], { encoding: 'utf8' }) } catch { continue }
      for (const pid of pids.split('\n').filter(Boolean)) {
        const args = execFileSync('ps', ['-o', 'args=', '-p', pid], { encoding: 'utf8' })
        profile = args.match(/--user-data-dir=(\S+)/)?.[1] ?? profile
      }
    }
    assert.ok(profile, `Chrome never started. stderr:\n${own.stderr}`)
    const started = Date.now()
    assert.equal(await own.stop(), 0)
    assert.ok(Date.now() - started < 8000, 'stops without waiting for the record to finish')
    assert.equal(existsSync(join(slow, 'recording', 'recording.json')), false, 'a half-played record writes nothing')
    if (process.platform !== 'win32') {
      await new Promise((r) => setTimeout(r, 200))
      assert.equal(existsSync(profile), false)
      assert.throws(() => execFileSync('pgrep', ['-f', profile]), { status: 1 })
    }
  })
})
