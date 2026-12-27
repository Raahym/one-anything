import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { main } from '../src/cli.js'
import { server } from '../src/setup.js'

const BIN = new URL('../bin/one-anything.js', import.meta.url).pathname
const SKILL = readFileSync(new URL('../skills/one-anything/SKILL.md', import.meta.url), 'utf8')
const dirs = []
const project = () => { const d = mkdtempSync(join(tmpdir(), 'one-anything-setup-')); dirs.push(d); return d }
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }) })
const readJson = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'))

async function setup(dir, ...argv) {
  let out = ''
  const code = await main(['setup', '-C', dir, ...argv], { out: (s) => (out += s), err: (s) => (out += s) })
  return { code, out }
}

test('the default is a dry run that lists every file and writes none', async () => {
  const dir = project()
  const { code, out } = await setup(dir)
  assert.equal(code, 0)
  assert.match(out, /create +\.mcp\.json/)
  assert.match(out, /create +\.claude\/skills\/one-anything\/SKILL\.md/)
  assert.match(out, /create +\.cursor\/mcp\.json/)
  assert.match(out, /Dry run: nothing written\. Run with --write to change 3 files\./)
  assert.ok(out.includes(`[mcp_servers.one-anything]\n  command = "node"\n  args = [${JSON.stringify(BIN)}, "mcp"]`), out)
  assert.deepEqual(readdirSync(dir), [])
})

test('run through npx, it registers the tagged version and not a path in the npx cache', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const entry = server('/home/me/.npm/_npx/1a2b/node_modules/one-anything/bin/one-anything.js')
  assert.deepEqual(entry, { command: 'npx', args: ['-y', `github:fatihuzuntas/one-anything#v${version}`, 'mcp'] })
})

test('--write creates the files, and a second run changes nothing', async () => {
  const dir = project()
  assert.equal((await setup(dir, '--write')).code, 0)
  assert.deepEqual(readJson(dir, '.mcp.json'), { mcpServers: { 'one-anything': { type: 'stdio', command: 'node', args: [BIN, 'mcp'] } } })
  assert.deepEqual(readJson(dir, '.cursor', 'mcp.json'), { mcpServers: { 'one-anything': { command: 'node', args: [BIN, 'mcp'] } } })
  assert.equal(readFileSync(join(dir, '.claude', 'skills', 'one-anything', 'SKILL.md'), 'utf8'), SKILL)
  assert.ok(existsSync(BIN))
  const again = await setup(dir, '--write')
  assert.equal(again.code, 0)
  assert.equal(again.out.match(/unchanged/g).length, 3)
  assert.match(again.out, /Everything is set up already/)
})

test('--write merges into existing JSON and keeps every other entry', async () => {
  const dir = project()
  const mine = { mcpServers: { other: { command: 'other-server' }, 'one-anything': { command: 'old' } }, extra: [1, 2] }
  writeFileSync(join(dir, '.mcp.json'), JSON.stringify(mine))
  const dry = await setup(dir)
  assert.match(dry.out, /update +\.mcp\.json +\(server "one-anything", keep 1 other\)/)
  assert.equal((await setup(dir, '--write')).code, 0)
  const merged = readJson(dir, '.mcp.json')
  assert.deepEqual(merged.mcpServers.other, { command: 'other-server' })
  assert.deepEqual(merged.extra, [1, 2])
  assert.deepEqual(merged.mcpServers['one-anything'].args, [BIN, 'mcp'])
})

test('invalid JSON is refused and nothing at all is written', async () => {
  const dir = project()
  mkdirSync(join(dir, '.cursor'))
  writeFileSync(join(dir, '.cursor', 'mcp.json'), '{ "mcpServers": { ')
  for (const argv of [[], ['--write']]) {
    const { code, out } = await setup(dir, ...argv)
    assert.equal(code, 2)
    assert.match(out, /\.cursor\/mcp\.json is not valid JSON .*Nothing was written/)
  }
  writeFileSync(join(dir, '.mcp.json'), '{ "mcpServers": [] }')
  assert.match((await setup(dir, '--write')).out, /no "mcpServers" object/)
  assert.deepEqual(readdirSync(dir).sort(), ['.cursor', '.mcp.json'])
  assert.equal(readFileSync(join(dir, '.cursor', 'mcp.json'), 'utf8'), '{ "mcpServers": { ')
})

test('a skill file that differs is kept unless --force', async () => {
  const dir = project()
  const skill = join(dir, '.claude', 'skills', 'one-anything', 'SKILL.md')
  mkdirSync(join(dir, '.claude', 'skills', 'one-anything'), { recursive: true })
  writeFileSync(skill, 'my own notes\n')
  const dry = await setup(dir)
  assert.equal(dry.code, 0)
  assert.match(dry.out, /keep +\.claude\/skills\/one-anything\/SKILL\.md +\(differs from this version; pass --force/)
  const refused = await setup(dir, '--write')
  assert.equal(refused.code, 2)
  assert.match(refused.out, /Pass --force to replace it\. Nothing was written\./)
  assert.equal(existsSync(join(dir, '.mcp.json')), false)
  assert.equal(readFileSync(skill, 'utf8'), 'my own notes\n')
  const forced = await setup(dir, '--write', '--force')
  assert.equal(forced.code, 0)
  assert.match(forced.out, /replace +\.claude\/skills/)
  assert.equal(readFileSync(skill, 'utf8'), SKILL)
})

test('a missing project folder is a usage error', async () => {
  const { code, out } = await setup(join(project(), 'nope'))
  assert.equal(code, 2)
  assert.match(out, /No folder at/)
})
