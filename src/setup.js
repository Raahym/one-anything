import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { UsageError } from './cli.js'

const HELP = `Usage: one-anything setup [-C <project>] [--write] [--force]

Registers the one-anything MCP server and skill for Claude Code, Cursor and Codex in a project.
Without --write it only lists what it would change.

  -C <project>  The project folder. Default: the current folder.
  --write       Make the changes: merge into existing JSON, keep every other entry.
  --force       Replace a skill file that differs from this version's.
`

const NAME = 'one-anything'
const BIN = fileURLToPath(new URL('../bin/one-anything.js', import.meta.url))
const SKILL = fileURLToPath(new URL('../skills/one-anything/SKILL.md', import.meta.url))

const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version

/** The command every client runs: this checkout's bin, or, from npx's cache (which npm may clear), npx with this version's tag. */
export const server = (bin = BIN) => /[\\/]_npx[\\/]/.test(bin)
  ? { command: 'npx', args: ['-y', `github:fatihuzuntas/one-anything#v${VERSION}`, 'mcp'] }
  : { command: 'node', args: [bin, 'mcp'] }

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// One JSON config with an "mcpServers" object. Returns the planned change, or throws when the file is not safe to touch.
function mcpFile(root, file, entry) {
  const path = join(root, file)
  if (!existsSync(path)) return { file, path, action: 'create', note: `server "${NAME}"`, text: `${JSON.stringify({ mcpServers: { [NAME]: entry } }, null, 2)}\n` }
  let json
  try { json = JSON.parse(readFileSync(path, 'utf8')) } catch (e) {
    throw new UsageError(`${file} is not valid JSON (${e.message}). Fix it or move it away, then run setup again. Nothing was written.`)
  }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  if (!isObject(json) || (json.mcpServers !== undefined && !isObject(json.mcpServers))) {
    throw new UsageError(`${file} has no "mcpServers" object where one is expected. Fix it, then run setup again. Nothing was written.`)
  }
  const servers = json.mcpServers ?? {}
  if (same(servers[NAME], entry)) return { file, path, action: 'unchanged', note: `server "${NAME}"` }
  const others = Object.keys(servers).filter((k) => k !== NAME).length
  const action = servers[NAME] ? 'update' : 'add to'
  const merged = { ...json, mcpServers: { ...servers, [NAME]: entry } }
  return { file, path, action, note: `server "${NAME}", keep ${others} other${others === 1 ? '' : 's'}`, text: `${JSON.stringify(merged, null, 2)}\n` }
}

function skillFile(root, force) {
  const file = '.claude/skills/one-anything/SKILL.md'
  const path = join(root, file)
  const text = readFileSync(SKILL, 'utf8')
  if (!existsSync(path)) return { file, path, action: 'create', note: 'the skill', text }
  if (readFileSync(path, 'utf8') === text) return { file, path, action: 'unchanged', note: 'the skill' }
  if (force) return { file, path, action: 'replace', note: 'the skill (--force)', text }
  return { file, path, action: 'keep', note: 'differs from this version; pass --force to replace it', conflict: true }
}

const toml = (s) => JSON.stringify(s) // a JSON string is a valid TOML basic string

export async function run(argv, io) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { dir: { type: 'string', short: 'C' }, write: { type: 'boolean' }, force: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  })
  if (values.help) { io.out(HELP); return 0 }
  if (positionals.length) throw new UsageError(`setup takes no folder argument. Use -C <project>.\n\n${HELP}`)
  const root = resolve(values.dir ?? '.')
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new UsageError(`No folder at ${root}. Pass the project folder with -C.`)

  const entry = server()
  const groups = [
    ['Claude Code', [mcpFile(root, '.mcp.json', { type: 'stdio', ...entry }), skillFile(root, values.force)]],
    ['Cursor', [mcpFile(root, '.cursor/mcp.json', entry)]],
  ]
  const changes = groups.flatMap(([, list]) => list).filter((c) => c.text !== undefined)
  const conflicts = groups.flatMap(([, list]) => list).filter((c) => c.conflict)

  const lines = [`Project: ${root}`, `Server command: ${entry.command} ${entry.args.join(' ')}`, '']
  for (const [name, list] of groups) {
    lines.push(name)
    for (const c of list) lines.push(`  ${c.action.padEnd(9)} ${c.file}  (${c.note})`)
  }
  lines.push('Codex (setup never writes outside the project; add this to ~/.codex/config.toml yourself)')
  lines.push(`  [mcp_servers.${NAME}]`, `  command = ${toml(entry.command)}`, `  args = [${entry.args.map(toml).join(', ')}]`, '')

  if (!values.write) {
    lines.push(changes.length ? `Dry run: nothing written. Run with --write to change ${changes.length} file${changes.length === 1 ? '' : 's'}.` : 'Everything is set up already.')
    io.out(`${lines.join('\n')}\n`)
    return 0
  }
  if (conflicts.length) {
    io.out(`${lines.join('\n')}\n`)
    throw new UsageError(`${conflicts.map((c) => c.file).join(', ')} differs from this version. Pass --force to replace it. Nothing was written.`)
  }
  for (const c of changes) {
    mkdirSync(dirname(c.path), { recursive: true })
    writeFileSync(c.path, c.text)
  }
  lines.push(changes.length ? `Wrote ${changes.length} file${changes.length === 1 ? '' : 's'}. Next: restart Claude Code or Cursor in this folder and approve the "${NAME}" server.` : 'Everything is set up already.')
  io.out(`${lines.join('\n')}\n`)
  return 0
}
