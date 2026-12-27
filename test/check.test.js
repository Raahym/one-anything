import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { BASE, harness, readJson, skip } from './fixtures/web/harness.js'
import { serve } from './fixtures/web/apps.js'

// The tests share only the recording, which each one copies: they run side by side.
describe('check: what it refuses and how it reports a part', { skip, concurrency: true }, () => {
  const h = harness()
  let original, honest, recorded, base
  const copy = (change = {}) => h.copy(recorded, { ...base, ...change })

  before(async () => {
    ;[original, honest] = await Promise.all([serve('original'), serve('port'), h.start()])
    base = { ...BASE, original: original.url, port: honest.url, routes: ['/about', '/missing'] }
    recorded = h.folder(base)
    const { code, out } = await h.call(recorded, 'record')
    assert.equal(code, 0, out)
  })

  after(async () => {
    await h.stop()
    await Promise.all([original?.close(), honest?.close()])
  })

  // Finding 7: another name for the same loopback server is the same app.
  test('the original under another loopback name is refused as the port', async () => {
    const r = await h.call(copy(), 'check', '--url', original.url.replace('127.0.0.1', 'localhost'))
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /is the original's URL/)
  })

  test('a recording of an older format asks to record again', async () => {
    const dir = copy()
    const file = join(dir, 'recording', 'recording.json')
    const rec = readJson(file)
    rec.version = 2
    writeFileSync(file, JSON.stringify(rec))
    const lock = readJson(dir, 'recording', 'lock.json')
    lock.files['recording.json'] = createHash('sha256').update(readFileSync(file)).digest('hex')
    writeFileSync(join(dir, 'recording', 'lock.json'), JSON.stringify(lock))
    const r = await h.call(dir, 'check')
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /older .*record again/i)
  })

  // Finding 8: a check of one route never reads as a full pass.
  test('check --only says what was checked, in the output and check.json', async () => {
    const dir = copy()
    const r = await h.call(dir, 'check', '--only', '/about')
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /Only \/about was checked/)
    assert.doesNotMatch(r.out, /^The port behaves like the recording\.$/m)
    assert.equal(readJson(dir, '.one-anything', 'check.json').only, '/about')
  })

  test('check --only says what was checked when it fails too', async () => {
    const app = await serve('port', 'wrong title')
    try {
      const r = await h.call(copy(), 'check', '--url', app.url, '--only', '/about')
      assert.equal(r.code, 1, r.out)
      assert.match(r.out, /Only \/about was checked/)
    } finally {
      await app.close()
    }
  })

  // Finding 10: a "*" accept entry only fails as unused when everything was checked.
  test('an unused "*" accept entry does not fail check --only', async () => {
    const accept = [{ where: '*', what: 'requests', was: '404 /learn.json', now: null, why: 'not in the build' }]
    const only = await h.call(copy({ accept }), 'check', '--only', '/about')
    assert.equal(only.code, 0, only.out)
    const all = await h.call(copy({ accept }), 'check')
    assert.equal(all.code, 1, all.out)
    assert.match(all.out, /matched nothing/)
  })
})
