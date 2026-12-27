// An MCP server over stdio: newline-delimited JSON-RPC 2.0, written by hand.
// Only protocol messages go to stdout. Everything else goes to stderr.
import { readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { parseArgs } from 'node:util'
import { UsageError } from './cli.js'
import { launch } from './browser.js'
import { verdict } from './check.js'
import { FIELDS } from './compare.js'
import { loadConfig } from './config.js'
import { plan } from './play.js'

const HELP = `Usage: one-anything mcp

Runs an MCP server on stdin and stdout for a coding agent. Tools: scan, record, check, differences.
Register it with: one-anything setup
`

export const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const PERSON = 'There is no tool to edit the recording or to accept a difference: accepting one is a decision for a person, who adds it to one-anything.json.'

const DIR = { type: 'string', description: 'Absolute path of the folder (for record, check and differences: where one-anything.json is).' }
const ONLY = { type: 'string', description: 'Play one route or flow from one-anything.json instead of all.' }

export const TOOLS = [
  {
    name: 'scan',
    title: 'Scan an app',
    description: 'Read a React app without running it and list what moving it to One involves: routes and the One file each becomes, packages, React Native primitives, client env, and what needs a person. Ask the user about every item under needsPerson.',
    inputSchema: { type: 'object', properties: { dir: { ...DIR, description: 'Absolute path of the app folder.' } }, required: ['dir'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'record',
    title: 'Record the original',
    description: `Play every route and flow in one-anything.json on the original app twice in headless Chrome and keep what it shows in recording/. Replaces the previous recording (with only: that part of it). Serve the original first. ${PERSON}`,
    inputSchema: { type: 'object', properties: { dir: DIR, url: { type: 'string', description: 'URL of the original, instead of "original" in one-anything.json.' }, only: ONLY }, required: ['dir'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'check',
    title: 'Check the port',
    description: `Play the port the same way and compare it with the recording. passed: false is a normal result: read the differences tool, then fix the port. Never change the recording, the flows or the viewports to get a pass. ${PERSON}`,
    inputSchema: { type: 'object', properties: { dir: DIR, url: { type: 'string', description: 'URL of the port, instead of "port" in one-anything.json.' }, only: ONLY }, required: ['dir'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'differences',
    title: 'Read the differences',
    description: `Read the differences from the last check (.one-anything/check.json), a page at a time. Filter by route or flow and by field. Accepted differences are not listed. ${PERSON}`,
    inputSchema: {
      type: 'object',
      properties: {
        dir: DIR,
        route: { type: 'string', description: 'A route ("/about") or a flow name from one-anything.json.' },
        what: { type: 'string', enum: ['screen', ...FIELDS], description: 'Only differences in this field.' },
        offset: { type: 'integer', minimum: 0, description: 'Skip this many matching differences. Default 0.' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'At most this many. Default 20.' },
      },
      required: ['dir'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
]

/** Check arguments against a tool's input schema. Returns a message for the agent, or null. */
export function invalid(tool, args) {
  const schema = tool.inputSchema
  const allowed = Object.keys(schema.properties)
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return `Arguments for ${tool.name} must be an object.`
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) return `Unknown argument "${key}" for ${tool.name}. Allowed: ${allowed.join(', ')}.`
  }
  for (const key of schema.required) if (args[key] === undefined) return `Missing argument "${key}" for ${tool.name}.`
  for (const [key, value] of Object.entries(args)) {
    const p = schema.properties[key]
    if (p.type === 'string' && (typeof value !== 'string' || !value)) return `"${key}" must be a non-empty string.`
    if (p.type === 'integer' && (!Number.isInteger(value) || value < (p.minimum ?? -Infinity) || value > (p.maximum ?? Infinity))) {
      return `"${key}" must be a whole number${p.maximum ? ` from ${p.minimum} to ${p.maximum}` : ` of at least ${p.minimum}`}.`
    }
    if (p.enum && !p.enum.includes(value)) return `"${key}" must be one of: ${p.enum.join(', ')}.`
  }
  if (!isAbsolute(args.dir)) return `"dir" must be an absolute path, not ${JSON.stringify(args.dir)}.`
  return null
}

const show = (v) => (v === null ? '(none)' : JSON.stringify(v))
const at = (s) => `${s.where} (${s.viewport} ${s.scheme})`

function readCheck(dir) {
  try { return JSON.parse(readFileSync(join(dir, '.one-anything', 'check.json'), 'utf8')) } catch {
    throw new UsageError(`No check in ${dir}. Call check first.`)
  }
}

/** The differences tool: filtered, paged, accepted ones left out. */
export function differences(args) {
  const check = readCheck(args.dir)
  const offset = args.offset ?? 0
  const limit = args.limit ?? 20
  const inRoute = (s) => args.route === undefined || s.where === args.route || s.where.startsWith(`${args.route} › `)
  const all = (check.screens ?? []).filter(inRoute).flatMap((s) => s.differences ?? [])
    .filter((d) => args.what === undefined || d.what === args.what)
    .map(({ where, viewport, scheme, what, was, now }) => ({ where, viewport, scheme, what, was, now }))
  const page = all.slice(offset, offset + limit)
  const next = offset + page.length < all.length ? offset + page.length : null
  const lines = [all.length
    ? `${all.length} differences match${page.length ? `; showing ${offset + 1} to ${offset + page.length}` : `; none at offset ${offset}`}.${next === null ? '' : ` Next page: offset ${next}.`}`
    : `No differences match. The last check ${check.passed ? 'passed' : 'did not pass'}.`]
  let last = ''
  for (const d of page) {
    if (at(d) !== last) lines.push(at(d))
    last = at(d)
    lines.push(`  ${d.what}: ${show(d.was)} → ${show(d.now)}`)
  }
  if (check.unused?.length) lines.push(`${check.unused.length} accept entries matched nothing; a person should remove them from one-anything.json.`)
  return { text: lines.join('\n'), structured: { passed: check.passed, total: all.length, offset, limit, next, differences: page } }
}

/** Run a CLI command module and keep what it prints. */
async function command(name, argv, browser) {
  const mod = await import(name === 'record' ? './record.js' : './check.js')
  let out = ''
  const code = await mod.run(argv, { out: (s) => (out += s), err: (s) => (out += s), browser })
  return { code, out }
}

/**
 * Serve MCP over two streams. Returns a promise that resolves when input ends,
 * after any Chrome this server started is stopped.
 */
export function serve({ input, write, log = () => {}, launchBrowser = launch }) {
  let protocol = null
  let initialized = false
  let busy = false
  let stopped = false
  const browsers = new Set()

  const send = (msg) => { if (!stopped) write(`${JSON.stringify({ jsonrpc: '2.0', ...msg })}\n`) }
  const reply = (id, result) => send({ id, result })
  const fail = (id, code, message) => send({ id, error: { code, message } })
  const newer = (version) => VERSIONS.indexOf(protocol) <= VERSIONS.indexOf(version)

  // A browser that starts Chrome only when a page is first needed, so a config error starts nothing.
  // After shutdown every page call throws, so a half-played check never writes its result.
  function lazyBrowser(onPageDone) {
    let real = null
    const gone = () => { if (stopped) throw new Error('The MCP server is shutting down.') }
    const browser = {
      async newPage() {
        gone()
        if (!real) { real = launchBrowser(); browsers.add(real) }
        const page = await (await real).newPage()
        return { ...page, async close() { await page.close(); gone(); onPageDone() } }
      },
      async close() {
        if (!real) return
        browsers.delete(real)
        const b = await real.catch(() => null)
        await b?.close()
      },
    }
    return browser
  }

  async function play(name, args, progressToken) {
    if (busy) throw new UsageError('A record or check is already running in this server. Wait for it to finish, then call again.')
    busy = true
    const argv = [`--dir=${args.dir}`]
    if (args.url !== undefined) argv.push(`--url=${args.url}`)
    if (args.only !== undefined) argv.push(`--only=${args.only}`)
    let total = 0
    try { total = plan(loadConfig(args.dir), args.only).length * (name === 'record' ? 2 : 1) } catch {} // the command reports it
    let done = 0
    const progress = () => {
      done++
      if (progressToken === undefined) return
      const params = { progressToken, progress: done, total }
      if (newer('2025-03-26')) params.message = `Played ${done} of ${total} routes and flows${name === 'record' ? ' (twice over)' : ''}.`
      send({ method: 'notifications/progress', params })
    }
    const browser = lazyBrowser(progress)
    try {
      const { code, out } = await command(name, argv, browser)
      if (name === 'record') {
        const rec = JSON.parse(readFileSync(join(args.dir, 'recording', 'recording.json'), 'utf8'))
        return { text: out.trim(), structured: { recorded: true, screens: rec.screens.length, unstable: rec.unstable.length } }
      }
      const check = readCheck(args.dir)
      const different = check.screens.filter((s) => s.differences.length)
      const lines = out.trim().split('\n').filter((l) => /screens the same|^Played \d+ screens? after login/.test(l))
      if (!lines.length) lines.push(`Exit ${code}.`)
      // Never a plain pass when only a part was checked or something was not judged.
      lines.push(check.passed ? verdict(check) : 'The port behaves differently.')
      for (const s of different.slice(0, 10)) lines.push(`  ${at(s)}: ${s.differences.length} different`)
      if (different.length > 10) lines.push(`  and ${different.length - 10} more screens`)
      if (check.unused.length) lines.push(`${check.unused.length} accept entries matched nothing; a person should remove them from one-anything.json.`)
      if (!check.passed) lines.push('Next: call differences to read them, then fix the port. Do not change the recording or the flows to get a pass.')
      return {
        text: lines.join('\n'),
        structured: { passed: check.passed, ...(check.only !== undefined && { only: check.only }), summary: check.summary, differentScreens: different.map((s) => ({ where: s.where, viewport: s.viewport, scheme: s.scheme, differences: s.differences.length })), unused: check.unused },
      }
    } finally {
      await browser.close()
      busy = false
    }
  }

  async function callTool(id, params) {
    const tool = TOOLS.find((t) => t.name === params?.name)
    if (!tool) return fail(id, -32602, `Unknown tool ${JSON.stringify(params?.name)}. Tools: ${TOOLS.map((t) => t.name).join(', ')}.`)
    const args = params.arguments ?? {}
    const result = (text, structured, isError = false) => {
      const r = { content: [{ type: 'text', text }], isError }
      if (structured && newer('2025-06-18')) r.structuredContent = structured
      return r
    }
    const problem = invalid(tool, args)
    if (problem) return reply(id, result(problem, null, true))
    try {
      let out
      if (tool.name === 'scan') {
        const { scan, formatHuman } = await import('./scan/index.js')
        const r = scan(args.dir)
        out = { text: formatHuman(r).trim(), structured: r }
      } else if (tool.name === 'differences') out = differences(args)
      else out = await play(tool.name, args, params._meta?.progressToken)
      reply(id, result(out.text, out.structured))
    } catch (error) {
      if (!(error instanceof UsageError)) log(`${tool.name} failed: ${error.stack ?? error}\n`)
      reply(id, result(error.message, null, true))
    }
  }

  function handle(msg) {
    const id = msg.id
    const isRequest = id !== undefined
    if (isRequest && (id === null || !['string', 'number'].includes(typeof id))) return fail(null, -32600, 'The id must be a string or a number.')
    if (typeof msg.method !== 'string') {
      if (!isRequest || 'result' in msg || 'error' in msg) return // a response, or nothing: this server sends no requests
      return fail(id, -32600, 'A request needs a "method".')
    }
    if (!isRequest) return // notifications/initialized, notifications/cancelled and others need no answer
    if (msg.method === 'initialize') {
      const asked = msg.params?.protocolVersion
      protocol = VERSIONS.includes(asked) ? asked : VERSIONS[0]
      initialized = true
      return reply(id, {
        protocolVersion: protocol,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'one-anything', title: 'one-anything', version: VERSION },
        instructions: `Checks that a port to One behaves like the original. Loop: scan, write one-anything.json, record the original, port, check, read differences, fix the port. ${PERSON}`,
      })
    }
    if (msg.method === 'ping') return reply(id, {})
    if (!initialized) return fail(id, -32600, 'Call initialize first.')
    if (msg.method === 'tools/list') {
      // title came with 2025-06-18, annotations with 2025-03-26.
      const shape = ({ title, annotations, ...t }) => ({ ...t, ...(newer('2025-06-18') && { title }), ...(newer('2025-03-26') && { annotations }) })
      return reply(id, { tools: TOOLS.map(shape) })
    }
    if (msg.method === 'tools/call') return callTool(id, msg.params)
    return fail(id, -32601, `Unknown method ${JSON.stringify(msg.method)}.`)
  }

  function line(text) {
    if (!text.trim()) return
    let msg
    try { msg = JSON.parse(text) } catch { return fail(null, -32700, 'Not valid JSON. Send one JSON-RPC message per line.') }
    if (Array.isArray(msg)) return fail(null, -32600, 'Batches are not supported. Send one message per line.')
    if (msg === null || typeof msg !== 'object' || msg.jsonrpc !== '2.0') {
      return fail(typeof msg?.id === 'string' || typeof msg?.id === 'number' ? msg.id : null, -32600, 'Not a JSON-RPC 2.0 message.')
    }
    try { handle(msg) } catch (error) {
      log(`${error.stack ?? error}\n`)
      if (msg.id !== undefined) fail(msg.id, -32603, error.message)
    }
  }

  return new Promise((resolve) => {
    let buffer = ''
    input.setEncoding('utf8')
    input.on('data', (chunk) => {
      buffer += chunk
      let nl
      while ((nl = buffer.indexOf('\n')) !== -1) {
        line(buffer.slice(0, nl).replace(/\r$/, ''))
        buffer = buffer.slice(nl + 1)
      }
    })
    const end = async () => {
      if (stopped) return
      line(buffer)
      stopped = true
      await Promise.all([...browsers].map(async (b) => (await b.catch(() => null))?.close()))
      resolve()
    }
    input.on('end', end)
    input.on('close', end)
  })
}

export async function run(argv, io) {
  const { values } = parseArgs({ args: argv, options: { help: { type: 'boolean', short: 'h' } } })
  if (values.help) { io.out(HELP); return 0 }
  // Keep stdout for protocol messages: anything else that writes there goes to stderr.
  const stdout = process.stdout.write.bind(process.stdout)
  const stderr = process.stderr.write.bind(process.stderr)
  process.stdout.write = (...a) => stderr(...a)
  for (const name of ['log', 'info', 'debug']) console[name] = console.error
  process.stdout.on('error', () => {}) // the client went away; stdin will end too
  io.err(`one-anything ${VERSION} MCP server on stdio. Waiting for a client.\n`)
  await serve({ input: process.stdin, write: (s) => stdout(s), log: (s) => stderr(s) })
  // Input ended and Chrome is stopped. Leave now, so no half-played command writes anything.
  process.exit(0)
}
