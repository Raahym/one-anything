import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { prepare, settle } from '../src/capture.js'
import { BASE, harness, readJson, skip } from './fixtures/web/harness.js'
import { MORE_FAULTS, part, serve } from './fixtures/web/apps.js'

// Frames, slots, states, hit tests and origins. The timing, dialog and secret pages are in late.test.js.
const SOURCES = ['/widgets', '/states', '/filters', '/week', '/marks', '/spaces', '/go', '/share', '/ticker', 'overlay', 'hover a link', 'a name with a gap', 'link named like an option']

test('a request of a page that was left does not hold up the next page', async () => {
  const on = new Map()
  const page = {
    on: (method, fn) => on.set(method, [...(on.get(method) ?? []), fn]),
    send: async (method) => (method === 'Page.getFrameTree' ? { frameTree: { frame: { id: 'main' } } } : {}),
  }
  const t = await prepare(page, { viewport: { width: 390, height: 844 }, scheme: 'light', origin: 'http://localhost' })
  const emit = (method, params) => { for (const fn of on.get(method)) fn(params) }
  const request = (requestId, loaderId) => emit('Network.requestWillBeSent', { requestId, loaderId, type: 'Fetch', request: { url: 'http://localhost/' } })
  request('old', 'first page') // Chrome never says how it ended
  request('document', 'second page')
  emit('Page.frameNavigated', { frame: { id: 'inner', parentId: 'main', loaderId: 'other' } })
  assert.deepEqual([...t.inflight.keys()], ['old', 'document'])
  emit('Page.frameNavigated', { frame: { id: 'main', loaderId: 'second page' } })
  assert.deepEqual([...t.inflight.keys()], ['document'])
})

test('a page that was quiet before a step still gets time to react to it', async () => {
  const on = new Map()
  const page = {
    on: (method, fn) => on.set(method, [...(on.get(method) ?? []), fn]),
    send: async (method) => (method === 'Page.getFrameTree' ? { frameTree: { frame: { id: 'main' } } }
      : method === 'Runtime.evaluate' ? { result: { value: [60_000, 0] } } : {}),
  }
  const t = await prepare(page, { viewport: { width: 390, height: 844 }, scheme: 'light', origin: 'http://localhost' })
  t.lastNet = 0
  const emit = (method) => { for (const fn of on.get(method)) fn({ frameId: 'main' }) }
  // On a busy computer a click's navigation starts late.
  let left = false
  setTimeout(() => { left = true; emit('Page.frameStartedLoading') }, 150)
  setTimeout(() => emit('Page.frameStoppedLoading'), 600)
  assert.equal(await settle(page, t), true)
  assert.ok(left && t.loaded, 'settled before the click opened the next page')
})

// The tests share only the recording, which each check copies: they run side by side.
describe('what a screen captures, in headless Chrome', { skip, concurrency: true }, () => {
  const h = harness()
  let original, honest, recorded, base, rec
  const screen = (where) => rec.screens.find((s) => s.where === where)?.capture

  before(async () => {
    ;[original, honest] = await Promise.all([serve('original'), serve('port'), h.start()])
    base = { ...BASE, original: original.url, port: honest.url, ...part(SOURCES) }
    recorded = h.folder(base)
    const { code, out } = await h.call(recorded, 'record')
    assert.equal(code, 0, out)
    rec = readJson(recorded, 'recording', 'recording.json')
  })

  after(async () => {
    await h.stop()
    await Promise.all([original?.close(), honest?.close()])
  })

  test('the honest port passes all of it', async () => {
    const { code, out } = await h.call(h.copy(recorded, base), 'check')
    assert.equal(code, 0, out)
    assert.match(out, /The port behaves like the recording\.\n$/)
  })

  // Finding 3: slotted light DOM, same-origin frames with a prefix, other-origin frames by title and origin.
  test('slots and frames are read', () => {
    const w = screen('/widgets')
    assert.deepEqual(w.text, ['Card', 'Hello', 'frame "Payment" › Card details', 'frame "Payment" › Total: 10 USD', 'frame "Payment" › Pay'])
    assert.ok(w.controls.includes('frame "Payment" › button "Pay"'), w.controls)
    assert.deepEqual(w.frames, ['iframe "Payment" /frame', 'iframe "Ad" http://127.0.0.1:9'])
  })

  // Finding 4: states and kinds of control.
  test('control states, options, progress, description and aria-current are read', () => {
    const s = screen('/states')
    for (const line of [
      'button "Bold" pressed', 'tab "One" selected', 'tab "Two"',
      'textbox "Name" = "Ann" required read-only invalid description="Your full name"',
      'combobox "Size" = "M" collapsed', 'option "S"', 'option "M" selected', 'option "L"',
      'progressbar "Upload" = "40"', 'meter "Disk" = "6"',
    ]) assert.ok(s.controls.includes(line), `${line} in ${JSON.stringify(s.controls)}`)
    assert.ok(s.links.includes('"States" → /states current="page"'), s.links)
  })

  test('marks name the choice, ignoring actions, focus, disabled, explicit and ambiguous states', () => {
    const s = screen('/filters')
    assert.equal(s.focus, 'link "A"')
    assert.deepEqual(s.marks, [
      'marked "Active" among "All", "Active", "Completed"',
      'marked "Day" among "Day", "Week", "Month"',
      'marked "Grid" among "List", "Grid"',
    ])
    const hovered = screen('hover a link › 2. hover More')
    assert.deepEqual(hovered.marks, s.marks)
    for (const group of ['"A", "B", "C"', '"D", "E", "F"', '"G", "H", "I"', '"Up", "Down"', '"More", "News", "Help"']) {
      assert.ok(hovered.uncertain.includes(group), group)
    }
    assert.ok(screen('/marks').uncertain.includes('"Sun", "Moon"'))
  })

  test('marks can move to a child or pseudo-element, and on must be a whole class', () => {
    assert.deepEqual(screen('/marks').marks, [
      'marked "Red" among "Red", "Blue", "Green"',
      'marked "Milk" among "Tea", "Milk", "Jam"',
      'marked "East" among "East", "West", "North"',
      ...['on', 'tab--active', 'is-active', 'nav-item_selected'].map((c) => `marked "${c}" among "${c}", "Other"`),
    ])
  })

  test('a restored space belongs only to its element, even across frames', () => {
    const s = screen('/spaces')
    assert.deepEqual(s.headings, ['h2 "Check out"'])
    assert.deepEqual(s.links, ['"Checkout" → /'])
    assert.deepEqual(s.controls, ['button "Signin"', 'button "Paynow"', 'frame "Order" › button "Pay now"'])
  })

  test('spaces in many rows read the whole table only once per capture', async () => {
    const dir = h.folder({ ...BASE, original: original.url, routes: ['/rows'] })
    const r = await h.call(dir, 'record')
    assert.equal(r.code, 0, r.out)
    assert.ok(readJson(dir, 'recording', 'recording.json').screens[0].capture.text.includes('1 kg'))
  })

  test('a name keeps its space when a server puts a comment before it', async () => {
    assert.ok(screen('/filters').controls.includes('button "Left 4"'))
    const { code, out } = await h.call(h.copy(recorded, base), 'check', '--only', 'a name with a gap')
    assert.equal(code, 0, out)
  })

  test('a mark that moved between buttons is still checked with --only', async () => {
    assert.ok(screen('/week').marks.includes('marked "Week" among "Day", "Week", "Month"'))
    const { code, out } = await h.call(h.copy(recorded, base), 'check', '--only', '/week')
    assert.equal(code, 0, out)
  })

  // Finding 9: the browser's own hit test; pointer-events: none and a label's parts are fine.
  test('a click through pointer-events: none and on a covered label part reaches its control', () => {
    const last = screen('overlay › 3. click Remember me')
    assert.ok(last.text.includes('Went on'), last.text)
    assert.ok(last.controls.includes('checkbox "Remember me" checked'), last.controls)
  })

  // Finding 11: the app's own origin is not part of its text or values.
  test('the app origin is taken out of text and values', () => {
    const s = screen('/share')
    assert.deepEqual(s.text, ['Share: /note/1', '/note/1'])
    assert.ok(s.controls.includes('textbox "Link" = "/note/1" read-only'), s.controls)
    assert.ok(s.links.includes('"/note/1" → /note/1'), s.links)
  })

  // Review: a value keeps its spaces; only control characters go.
  test('field values keep their spaces', () => {
    assert.ok(screen('/share').controls.includes('textbox "Spaced" = "  two  spaces "'), screen('/share').controls)
  })

  // Review: options are captured, but a click on a name finds the link, not an option with that name.
  test('a click target is not an option unless the step says so', () => {
    assert.equal(screen('link named like an option › 2. click M').step, '')
  })

  // Review: a timeout that keeps setting a new one is not a reason to wait 10 s.
  test('an endless chain of timeouts still settles', () => {
    assert.equal(screen('/ticker').settled, 'yes')
  })

  test('each planted fault is caught by the expected what', { concurrency: true }, async (t) => {
    const faults = Object.entries(MORE_FAULTS).filter(([, [, only]]) => SOURCES.includes(only))
    await Promise.all(faults.map(([fault, [what, only]]) => t.test(fault, async () => {
      const app = await serve('port', fault)
      try {
        const { code, out } = await h.call(h.copy(recorded, base), 'check', '--url', app.url, '--only', only)
        assert.equal(code, 1, out)
        assert.match(out, new RegExp(`^  ${what}: `, 'm'), out)
      } finally {
        await app.close()
      }
    })))
  })
})
