import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { UsageError } from '../src/cli.js'
import { loginSteps, validate } from '../src/config.js'
import { mask } from '../src/play.js'
import { BASE, harness, readJson, skip } from './fixtures/web/harness.js'
import { account, login, privateApp, sensitiveForms } from './fixtures/web/login.js'

test('login starts with open and never prints a bad typed value', () => {
  for (const steps of [null, [], 'open /', ['click Go']]) assert.throws(() => validate({ login: steps }), /login/)
  for (const typed of ['Password = literal', 'Email = literal$NAME', 'Password = $NAME literal', 'Password=literal']) {
    assert.throws(() => validate({ login: ['open /', 'type ' + typed] }), (e) =>
      e instanceof UsageError && /login step 2.*\$APP_PASSWORD/.test(e.message) && !e.message.includes('literal'))
  }
})

test('missing, empty and very short variables fail before the browser is needed', () => {
  const config = validate({ login: ['open /', 'type Email = $ONE_TEST_LOGIN'] })
  for (const value of [undefined, '', 'abc']) {
    if (value === undefined) delete process.env.ONE_TEST_LOGIN
    else process.env.ONE_TEST_LOGIN = value
    assert.throws(() => loginSteps(config), (e) => e instanceof UsageError && /ONE_TEST_LOGIN/.test(e.message))
  }
  delete process.env.ONE_TEST_LOGIN
})

test('mask handles overlapping values, mixed URL escapes and HTML entities', () => {
  const steps = [{ kind: 'type', name: 'SHORT', value: 'user' }, { kind: 'type', name: 'LONG', value: 'user+<&' }]
  assert.deepEqual(mask(['user%2b%3C&', 'user+&lt;&amp;', 'user+&#60;&#x26;', 'user'], [], steps),
    ['<$LONG>', '<$LONG>', '<$LONG>', '<$SHORT>'])
})

test('mask hides case changes, repeated URL escapes, JSON and non-breaking spaces', () => {
  const value = 'Ada "a\\b/c"@é.test'
  const json = JSON.stringify(value).slice(1, -1).replace('/', '\\/')
  const url = encodeURIComponent(encodeURIComponent(encodeURIComponent(json)))
  for (const form of [value.toLowerCase(), value.toUpperCase(), value.replace(' ', '\u00a0'), json,
    json.replace('A', '\\u0041').replace('é', '\\u00e9'), url, encodeURIComponent(value.toUpperCase())]) {
    assert.equal(mask('x:' + form + ':y', [value]), 'x:(secret):y')
  }
})

test('mask covers the union of overlapping values without eating adjacent text', () => {
  const values = ['admin', 'min-Tr0ub4dor']
  for (const s of ['admin-Tr0ub4dor', 'AD%256din-Tr0ub4dor']) {
    assert.equal(mask('[' + s + ']admin', values), '[(secret)](secret)')
  }
  assert.equal(mask('abababa', ['ababa']), '(secret)')
})

test('a secret can contain literal URL, JSON or HTML escapes', () => {
  const value = 'test%20&amp;\\u0041"'
  for (const s of [encodeURIComponent(encodeURIComponent(value)), JSON.stringify(value).slice(1, -1), value.replace('&', '&amp;')]) {
    assert.equal(mask(s, [value]), '(secret)')
  }
})

test('a long token is masked even in a large capture', () => {
  const token = 'secret'.repeat(2000)
  const prefix = 'row &lt; %61 '.repeat(125000)
  assert.equal(mask(prefix + token, [token]).slice(prefix.length), '(secret)')
})

function noLeaks(dir, output, sessions) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  for (const file of files) {
    assert.ok(!file.name.endsWith('.png'), 'a screenshot could show a secret')
    output += readFileSync(join(file.parentPath, file.name), 'utf8')
  }
  for (const form of sensitiveForms(sessions)) assert.ok(!output.includes(form), 'found a login value in output or a file')
}

describe('pages behind a login', { skip, concurrency: true }, () => {
  const h = harness()
  let original, honest, base, recorded
  before(async () => {
    Object.assign(process.env, account)
    await h.start()
    ;[original, honest] = await Promise.all([privateApp(), privateApp()])
    base = { ...BASE, original: original.url, port: honest.url, login, routes: ['/account', '/notes'], flows: { finish: ['open /notes', 'click Finish'] } }
    recorded = h.folder(base)
    const r = await h.call(recorded, 'record')
    noLeaks(recorded, r.out, original.sessions)
    assert.equal(r.out.match(/^The last login step does not prove that the login worked\. End with a step like: hover Sign out$/gm)?.length, 1)
    assert.equal(r.code, 0, r.out)
  })
  after(async () => {
    await h.stop()
    await Promise.all([original?.close(), honest?.close()])
  })

  test('each route and flow signs in afresh, with no login screens or events', async () => {
    assert.equal(original.sessions.size, 6)
    const rec = readJson(recorded, 'recording', 'recording.json')
    assert.equal(rec.screens.length, 4)
    assert.deepEqual(readJson(recorded, 'recording', 'lock.json').config.login, login)
    const first = rec.screens[0].capture
    assert.ok(first.text.includes('Signed in as <$TEST_EMAIL>'))
    assert.equal(first.title, 'Signed in <$TEST_PASSWORD>')
    assert.equal(first.path, '/account?email=<$TEST_EMAIL>&password=<$TEST_PASSWORD>')
    assert.deepEqual(first.console, ['Signed in <$TEST_PASSWORD> <$TEST_PASSWORD>'])
    assert.match(first.controls[0], /<\$TEST_PASSWORD>/)
    assert.ok(rec.screens.at(-1).capture.text.includes('Done'))
    const dir = h.copy(recorded, base)
    const r = await h.call(dir, 'check')
    noLeaks(dir, r.out, honest.sessions)
    assert.equal(r.code, 0, r.out)
    assert.equal(honest.sessions.size, 3)
    assert.match(r.out, /4 screens after login/)
  })

  test('changing login requires a new recording, even with --only', async () => {
    const dir = h.copy(recorded, { ...base, login: [...login, 'wait 10ms'] })
    const r = await h.call(dir, 'check', '--only', '/account')
    assert.equal(r.code, 2)
    assert.match(r.out, /"login".*changed.*record again/i)
  })

  for (const fault of ['missing button', 'rejected', 'no cookie', '422', 'slash', 'nested', 'login toast']) {
    test(`login stops at one error on either app: ${fault}`, async () => {
      const app = await privateApp(fault)
      try {
        for (const cmd of ['record', 'check']) {
          const dir = cmd === 'record' ? h.folder(base) : h.copy(recorded, base)
          const r = await h.call(dir, cmd, '--url', app.url)
          noLeaks(dir, r.out, app.sessions)
          assert.equal(r.code, 2, r.out)
          assert.equal(r.out.match(/Login failed/g)?.length, 1)
          assert.match(r.out, cmd === 'record' ? /original.*step 4/ : /port.*step 4/)
          if (fault === '422' || fault === 'nested') assert.match(r.out, /password field is still visible/)
          if (fault === 'login toast') {
            assert.match(r.out, /covered by .*<\$TEST_EMAIL>/)
            assert.doesNotMatch(r.out, /ada\+test/)
          }
          assert.ok(!existsSync(join(dir, cmd === 'record' ? 'recording' : '.one-anything')))
        }
      } finally { await app.close() }
    })
  }

  test('a hash redirect and a requested login page still showing the form both fail', async () => {
    for (const [fault, path, route] of [['hash', '/#/login', '/#/account'], ['no cookie', '/login', '/login']]) {
      const app = await privateApp(fault)
      try {
        const dir = h.folder({ ...BASE, original: app.url, login: ['open ' + path, ...login.slice(1)], routes: [route] })
        const r = await h.call(dir, 'record')
        assert.equal(r.code, 2, r.out)
        assert.match(r.out, /back to login/)
      } finally { await app.close() }
    }
  })

  test('a refused widget and a change-password page are fine, and hover proves login', async () => {
    const app = await privateApp()
    try {
      const dir = h.folder({ ...BASE, original: app.url, login: [...login, 'hover Sign out'], routes: ['/change'] })
      const r = await h.call(dir, 'record')
      assert.equal(r.code, 0, r.out)
      assert.doesNotMatch(r.out, /does not prove/)
    } finally { await app.close() }
  })

  test('a login page that keeps changing can still sign in', async () => {
    const app = await privateApp('busy')
    try {
      const r = await h.call(h.copy(recorded, base), 'check', '--url', app.url, '--only', '/account')
      assert.equal(r.code, 0, r.out)
    } finally { await app.close() }
  })

  test('a cover in a flow is masked before shortening it in differences and the report', async () => {
    const app = await privateApp('flow toast')
    try {
      const dir = h.copy(recorded, base)
      const r = await h.call(dir, 'check', '--url', app.url, '--only', 'finish')
      assert.equal(r.code, 1, r.out)
      assert.match(r.out, /covered by .*<\$TEST_EMAIL>/)
      assert.equal((await h.call(dir, 'report')).code, 0)
      for (const file of ['check.json', 'report.html']) {
        assert.doesNotMatch(r.out + readFileSync(join(dir, '.one-anything', file), 'utf8'), /ada\+test/)
      }
    } finally { await app.close() }
  })

  test('a different account is caught without leaking values in differences or the report', async () => {
    const app = await privateApp('other account')
    try {
      const dir = h.copy(recorded, base)
      const check = await h.call(dir, 'check', '--url', app.url)
      const report = await h.call(dir, 'report')
      noLeaks(dir, check.out + report.out, app.sessions)
      assert.equal(check.code, 1, check.out)
      assert.match(check.out, /Other account as <\$TEST_EMAIL>/)
      assert.match(check.out, /Account owner: bob@example.com/)
      assert.equal(report.code, 0, report.out)
      assert.match(readFileSync(join(dir, '.one-anything', 'report.html'), 'utf8'), /Other account as &#60;\$TEST_EMAIL&#62;/)
    } finally { await app.close() }
  })
})
