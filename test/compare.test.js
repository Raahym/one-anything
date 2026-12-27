import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compare, diffLists, notJudged, unstableBetween, unusedAccepts } from '../src/compare.js'

const screen = (capture, where = '/') => ({ where, viewport: '390x844', scheme: 'light', capture: { status: '200', path: where, title: 'T', ...capture } })

test('one missing line is one difference, not everything after it', () => {
  const a = ['a', 'b', 'c', 'd', 'e']
  assert.deepEqual(diffLists(a, ['a', 'c', 'd', 'e']), [['b', null]])
  assert.deepEqual(diffLists(a, ['a', 'b', 'x', 'c', 'd', 'e']), [[null, 'x']])
  assert.deepEqual(diffLists(a, ['a', 'b', 'C', 'd', 'e']), [['c', 'C']])
  assert.deepEqual(diffLists(a, a), [])
})

test('swapped lines are caught', () => {
  assert.equal(diffLists(['a', 'b', 'c'], ['b', 'a', 'c']).length, 2)
})

test('extra emphasis on the port is fine, but a changed or missing mark fails', () => {
  const a = [screen({ marks: ['A'] })]
  const diff = (marks) => compare(a, [screen({ marks })]).map((d) => [d.what, d.was, d.now])
  assert.deepEqual(diff(['Extra', 'A']), [])
  assert.deepEqual(diff(['B']), [['marks', 'A', 'B']])
  assert.deepEqual(diff([]), [['marks', 'A', null]])
})

test('only an uncertain group on the port excuses its missing mark', () => {
  const group = '"All", "Done"'
  const mark = 'marked "Done" among ' + group
  const original = [screen({ marks: [mark] })]
  const port = (uncertain, marks = []) => [screen({ marks, uncertain })]
  assert.deepEqual(compare(original, port([group])), [])
  assert.equal(unstableBetween(original, port([group]))[0].what, 'marks')
  assert.equal(compare(original, port([]))[0].was, mark)
  assert.equal(compare(original, port(['frame "X" › ' + group]))[0].was, mark)
  assert.equal(compare(original, port([group], ['marked "All" among ' + group]))[0].was, mark)
})

test('a mark in only one original run is unstable, even if it appeared second', () => {
  const a = [screen({ marks: ['A'] })]
  const b = [screen({ marks: ['Extra', 'A'] })]
  for (const unstable of [unstableBetween(a, b), unstableBetween(b, a)]) {
    assert.deepEqual(unstable.map((u) => [u.what, u.lines]), [['marks', ['Extra']]])
    assert.deepEqual(compare(b, [screen({ marks: [] })], { unstable }).map((d) => d.was), ['A'])
  }
})

test('the same screens give no differences', () => {
  const s = screen({ text: ['Hello'], links: ['"Home" → /'] })
  assert.deepEqual(compare([s], [structuredClone(s)]), [])
})

test('single fields and list fields are reported with where, viewport, scheme, what, was, now', () => {
  const diffs = compare([screen({ text: ['a', 'b'] })], [screen({ title: 'U', text: ['a'] })])
  assert.deepEqual(diffs, [
    { where: '/', viewport: '390x844', scheme: 'light', what: 'text', was: 'b', now: null },
    { where: '/', viewport: '390x844', scheme: 'light', what: 'title', was: 'T', now: 'U' },
  ])
})

test('a screen the port never reached is a difference', () => {
  const diffs = compare([screen({}), screen({}, '/about')], [screen({})])
  assert.deepEqual(diffs.map((d) => [d.where, d.what]), [['/about', 'screen']])
})

test('accept must match was and now exactly; unused entries are found', () => {
  const diffs = compare([screen({})], [screen({ title: 'U' })], {
    accept: [
      { where: '/', what: 'title', was: 'T', now: 'U', why: 'renamed' },
      { where: '/', what: 'title', was: 'T', now: 'u', why: 'case differs, must not match' },
    ],
  })
  assert.equal(diffs.length, 1)
  assert.equal(diffs[0].accepted, 'renamed')
  const unused = unusedAccepts(diffs, [{ where: '/', what: 'title', was: 'T', now: 'U', why: 'x' }, { where: '/x', what: 'title', was: 'a', now: 'b', why: 'y' }])
  assert.deepEqual(unused.map((e) => e.where), ['/x'])
})

test('unstable fields are not judged, other fields still are', () => {
  const unstable = [{ where: '/', viewport: '390x844', scheme: 'light', what: 'text' }]
  const diffs = compare([screen({ text: ['Served 1 times'] })], [screen({ text: ['Served 9 times'], title: 'U' })], { unstable })
  assert.deepEqual(diffs.map((d) => d.what), ['title'])
  assert.equal(notJudged([screen({})], unstable).length, 1)
  assert.equal(notJudged([screen({}, '/other')], unstable).length, 0)
})

// Finding 1: an unstable list keeps the lines that changed; only differences from those lines are skipped.
test('an unstable line hides only itself, not the rest of the list', () => {
  const unstable = [{ where: '/', viewport: '390x844', scheme: 'light', what: 'text', lines: ['Served 3 times', 'Served 4 times'] }]
  const was = screen({ text: ['Served 3 times', 'Terms apply', 'Price: 10 USD'] })
  const diffs = compare([was], [screen({ text: ['Served 9 times', 'Price: 99 USD'] })], { unstable })
  assert.ok(diffs.length > 0, 'the price and the terms still differ')
  assert.ok(diffs.every((d) => d.was !== 'Served 3 times'), 'the unstable line is not judged')
  assert.deepEqual(compare([was], [screen({ text: ['Served 4 times', 'Terms apply', 'Price: 10 USD'] })], { unstable }), [])
  const added = (line) => compare([screen({ text: ['A'] })], [screen({ text: ['A', line] })], { unstable }).length
  assert.equal(added('Served 4 times'), 0, 'an added line that was unstable is skipped')
  assert.equal(added('Served 9 times'), 1, 'an added line that never appeared is judged')
  assert.equal(notJudged([was], unstable).length, 1)
})

// Review: an unstable line skips as many differences as it was seen, not every equal line.
test('an unstable line is used up once per time it was seen', () => {
  const at = { where: '/', viewport: '390x844', scheme: 'light' }
  const unstable = unstableBetween([{ ...at, capture: { text: ['Item', '1 like', 'Item', '1 like'] } }], [{ ...at, capture: { text: ['Item', '2 likes', 'Item', '1 like'] } }])
  const diffs = compare([screen({ text: ['Item', '1 like', 'Item', '1 like'] })], [screen({ text: ['Item', 'ERR', 'Item', 'ERR', 'Item', 'ERR'] })], { unstable })
  assert.ok(diffs.some((d) => d.was === '1 like'), `the second "1 like" was seen once, so it is judged: ${JSON.stringify(diffs)}`)
})

test('an accept entry for every screen still has to match what changed', () => {
  const screen = (where, title) => ({ where, viewport: '390x844', scheme: 'light', capture: { title } })
  const accept = [{ where: '*', what: 'title', was: 'A', now: 'B', why: 'renamed' }]
  const found = compare([screen('/', 'A'), screen('/x', 'A'), screen('/y', 'A')], [screen('/', 'B'), screen('/x', 'B'), screen('/y', 'C')], { accept })
  assert.deepEqual(found.map((d) => d.accepted ?? null), ['renamed', 'renamed', null])
})
