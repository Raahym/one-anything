import { setTimeout as sleep } from 'node:timers/promises'

const KEY = '__oneAnything'
const QUIET = 300
const CONTROLS = ['button', 'checkbox', 'radio', 'switch', 'textbox', 'searchbox', 'combobox', 'listbox', 'option', 'slider', 'spinbutton', 'progressbar', 'meter', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'treeitem']

/** Control characters out, whitespace collapsed: page text is printed to a terminal. */
export const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim()
// A field value keeps its spaces: a port that trims typed text must show. Newlines are written \n.
const raw = (s) => String(s ?? '').replace(/\r?\n/g, '\\n').replace(/[\x00-\x1f\x7f-\x9f]/g, '')
// The app's own origin out of a string, but not out of a longer one (:3000 in :30001).
const stripper = (origin) => {
  const pattern = new RegExp(`${origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d])`, 'g')
  return (s) => String(s).replace(pattern, '')
}

/**
 * Runs before any page script: fixed clock, seeded Math.random, a DOM-quiet timer, and a count
 * of pending timeouts of at most 1 s, so a debounce or a short delay is waited for.
 */
export function initScript(clock, seed = 1) {
  return `(() => {
  const RealDate = Date, offset = ${Date.parse(clock)} - RealDate.now()
  class FixedDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset) }
    static now() { return RealDate.now() + offset }
  }
  globalThis.Date = new Proxy(FixedDate, { apply: () => new FixedDate().toString() })
  let s = ${seed >>> 0}
  Math.random = () => {
    s = (s + 0x6D2B79F5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  let last = performance.now()
  new MutationObserver(() => { last = performance.now() }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
  const setT = setTimeout, clearT = clearTimeout, clearI = clearInterval, pending = new Set()
  let watch = true
  // A timeout set from inside a tracked one is a chain; after three links (a clock, a poll) it is not waited for.
  let depth = 0
  globalThis.setTimeout = function (fn, delay, ...args) {
    if (!watch || depth >= 3 || typeof fn !== 'function' || !((Number(delay) || 0) <= 1000)) return setT(fn, delay, ...args)
    const link = depth + 1
    const id = setT(function (...a) {
      pending.delete(id)
      depth = link
      try { return fn.apply(this, a) } finally { depth = 0 }
    }, delay, ...args)
    pending.add(id)
    return id
  }
  globalThis.clearTimeout = (id) => { pending.delete(id); return clearT(id) }
  globalThis.clearInterval = (id) => { pending.delete(id); return clearI(id) }
  Object.defineProperty(globalThis, '${KEY}', { value: Object.freeze({
    quiet: () => performance.now() - last,
    timers: () => pending.size,
    // A chain of timeouts that never ends is not waited for again.
    ignoreTimers: () => { watch = false; pending.clear() },
  }) })
})()`
}

// Runs in the page. Only the names leave it. Chrome hides :visited colours from getComputedStyle.
function marked(items) {
  const style = (el) => {
    const view = el.ownerDocument.defaultView
    const s = view.getComputedStyle(el)
    const pseudo = (part) => {
      const p = view.getComputedStyle(el, part)
      if (p.content === 'none' || p.content === 'normal') return null
      return [p.content, p.color, p.background, p.borderTop, p.borderRight, p.borderBottom, p.borderLeft, p.width, p.height]
    }
    return [s.color, s.backgroundColor, s.backgroundImage, s.borderTop, s.borderRight, s.borderBottom,
      s.borderLeft, s.outline, s.fontWeight, s.textDecoration, s.opacity, s.boxShadow, pseudo('::before'), pseudo('::after')]
  }
  const uncertain = (el) => el.matches(':hover, :focus-within, :disabled, [disabled], [aria-disabled="true"], [aria-current], [aria-selected], [aria-pressed]')
    || el.getAnimations().some((a) => a.playState === 'running' || a.pending)
  const hint = (el) => [...el.classList].some((c) => /^on$|(?:^|[-_])(active|selected|current|chosen)$/i.test(c))
  const first = items[0]
  if (items.length < 2 || items.some((i) => i.kind !== first.kind || i.markup !== first.markup)) return
  const names = items.map((i) => i.name)
  if (names.includes('') || new Set(names).size !== names.length) return
  const among = names.map((n) => `"${n}"`).join(', ')
  const styles = []
  const hints = []
  for (const { parts } of items) {
    // A port can draw the underline inside the link. Bound the work for large cards.
    const walker = parts[0].ownerDocument.createTreeWalker(parts[0], NodeFilter.SHOW_ELEMENT)
    for (let i = 0; i < 20 && walker.nextNode(); i++) parts.push(walker.currentNode)
    if (parts.some(uncertain)) return { uncertain: first.prefix + among }
    styles.push(JSON.stringify(parts.map(style)))
    hints.push(parts.some(hint))
  }
  if (new Set(styles).size !== 2) return
  const hinted = hints.filter(Boolean).length === 1 ? hints.indexOf(true) : -1
  // With two different looks in a pair, either could be the mark.
  let index = hinted
  if (items.length > 2) {
    const common = styles[0] === styles[1] ? styles[0] : styles[2]
    index = styles.findIndex((s) => s !== common)
  }
  if (index < 0 || styles.indexOf(styles[index]) !== styles.lastIndexOf(styles[index])) return
  const line = first.prefix + `marked "${names[index]}" among ${among}`
  const tentative = first.kind === 'button' && hinted !== index
  return { line, group: tentative ? first.prefix + among : '' }
}

// Runs in the page. Returns plain data only.
function collect(marked) {
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim()
  const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SELECT', 'TEXTAREA', 'svg'])
  const lines = []
  const images = []
  const frames = []
  let prefix = ''
  let line = ''
  const flush = () => { const t = clean(line); if (t) lines.push(prefix + t); line = '' }
  const groups = new Map()
  const selector = 'a[href], button, [role="link"], [role="button"], [role="tab"]'
  const group = (el) => {
    const parent = el.parentElement
    if (!parent || !el.checkVisibility({ opacityProperty: true })) return
    const kind = el.getAttribute('role') || (el.tagName === 'A' ? 'link' : 'button')
    if (!['link', 'button', 'tab'].includes(kind)) return
    const wrapped = parent.parentElement?.matches('ul, ol, nav, [role="list"], [role="navigation"], [role="tablist"]')
      && parent.querySelectorAll(selector).length === 1
    const container = wrapped ? parent.parentElement : parent
    if (!groups.has(container)) groups.set(container, [])
    groups.get(container).push({
      prefix, kind, name: clean(el.getAttribute('aria-label') || el.innerText),
      markup: wrapped ? parent.tagName + '>' + el.tagName : el.tagName, parts: wrapped ? [el, parent] : [el],
    })
  }
  // The same label as the accessibility lists use: the frame's title, else its name.
  const label = (frame) => `frame "${clean(frame.title || frame.name)}" › `
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.nodeType === 3) { line += node.data; continue }
      if (node.nodeType !== 1 || skip.has(node.tagName) || node.getAttribute('aria-hidden') === 'true') continue
      // A slot shows what is assigned to it, or its own content when nothing is.
      if (node.tagName === 'SLOT') { walk(node.assignedNodes({ flatten: true })); continue }
      const display = node.ownerDocument.defaultView.getComputedStyle(node).display
      if (display === 'contents') { walk(node.childNodes); continue }
      if (!node.checkVisibility({ visibilityProperty: true })) continue
      if (node.matches(selector)) group(node)
      if (node.tagName === 'BR') { flush(); continue }
      if (node.tagName === 'IMG' || node.getAttribute('role') === 'img') {
        const alt = node.tagName === 'IMG' ? node.getAttribute('alt') : node.getAttribute('aria-label')
        images.push(prefix + (alt === null ? 'img (no alt)' : `img "${clean(alt)}"`))
      }
      if (node.tagName === 'IFRAME') {
        flush()
        let src = node.getAttribute('src') ? new URL(node.getAttribute('src'), node.baseURI) : null
        const own = node.contentDocument
        const where = !src ? 'about:blank' : src.origin === location.origin ? src.pathname + src.search : src.protocol === 'about:' ? src.href : src.origin
        frames.push(`${prefix}iframe "${clean(node.title || node.name)}" ${where}`)
        if (own?.body && (!src || src.origin === location.origin || src.protocol === 'about:')) {
          const outer = prefix
          prefix += label(node)
          walk(own.body.childNodes)
          flush()
          prefix = outer
        }
        continue
      }
      if (node.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes(node.type)) line += ` ${node.value} `
      const block = !display.startsWith('inline')
      if (block) flush(); else if (display !== 'inline') line += ' '
      walk((node.shadowRoot ?? node).childNodes)
      if (block) flush(); else if (display !== 'inline') line += ' '
    }
  }
  walk((document.body ?? document.documentElement).childNodes)
  flush()
  const canonical = document.querySelector('link[rel="canonical"]')?.href
  const root = document.documentElement
  return {
    lines,
    marks: [...groups.values()].map(marked).filter(Boolean),
    images,
    frames,
    origin: location.origin,
    pathname: location.pathname,
    path: location.pathname + location.search + location.hash,
    title: clean(document.title),
    lang: root.lang,
    description: clean(document.querySelector('meta[name="description"]')?.content),
    canonical: canonical ? new URL(canonical).pathname + new URL(canonical).search : '',
    overflow: root.scrollWidth > root.clientWidth,
  }
}

async function evaluate(page, expression) {
  const r = await page.send('Runtime.evaluate', { expression, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}

// Runs in the page. A hidden frame can contain fields that look visible inside it.
function hasPassword(root = document) {
  const visible = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getClientRects().length
  for (const el of root.querySelectorAll('*')) {
    if (el.matches('input[type=password]') && visible(el)) return true
    if (el.shadowRoot && hasPassword(el.shadowRoot)) return true
    if (el.tagName === 'IFRAME' && visible(el) && el.contentDocument && hasPassword(el.contentDocument)) return true
  }
  return false
}

export const visiblePassword = (page) => evaluate(page, `(${hasPassword})()`)

/** Set up a fresh page: emulation, the init script, and listeners for status, errors, dialogs and requests. */
export async function prepare(page, { clock, viewport, scheme, origin }) {
  const t = { inflight: new Map(), urls: new Map(), lastNet: Date.now(), status: null, docPath: null, loaded: true, errors: [], console: [], dialogs: [], failed: new Set() }
  const local = (url) => { try { return new URL(url).origin === origin } catch { return false } }
  const pathOf = (url) => { const u = new URL(url); return u.pathname + u.search }
  const active = () => { t.lastNet = Date.now() }
  const done = (p) => { t.inflight.delete(p.requestId); active() }
  page.on('Network.requestWillBeSent', (p) => {
    // "Other" is the browser's own fetching, such as the favicon.
    if (p.type === 'Other' || !/^https?:/.test(p.request.url)) return
    t.inflight.set(p.requestId, p.loaderId) // an event stream counts until it answers, then by its messages
    if (p.type !== 'EventSource') t.urls.set(p.requestId, p.request.url)
    active()
  })
  page.on('Network.loadingFinished', done)
  page.on('Network.loadingFailed', (p) => {
    done(p)
    const url = t.urls.get(p.requestId)
    if (!p.canceled && url && local(url)) t.failed.add(`failed ${pathOf(url)}`)
  })
  // A socket counts as a request until its handshake is answered; after that its frames are activity.
  page.on('Network.webSocketCreated', (p) => { t.inflight.set(p.requestId); active() })
  for (const event of ['webSocketHandshakeResponseReceived', 'webSocketClosed']) page.on(`Network.${event}`, done)
  for (const event of ['webSocketFrameReceived', 'eventSourceMessageReceived']) page.on(`Network.${event}`, active)
  page.on('Network.responseReceived', (p) => {
    if (p.type === 'EventSource') done(p)
    if (p.type === 'Document' && p.frameId === t.frameId) {
      t.status = p.response.status
      t.docPath = new URL(p.response.url).pathname
    } else if (p.type !== 'Other' && p.response.status >= 400 && local(p.response.url)) t.failed.add(`${p.response.status} ${pathOf(p.response.url)}`)
  })
  // Chrome does not always report the end of a request whose page was left. Only the new page's count.
  page.on('Page.frameNavigated', ({ frame }) => {
    if (frame.parentId) return
    for (const [id, loader] of t.inflight) if (loader !== frame.loaderId) t.inflight.delete(id)
  })
  page.on('Page.frameStartedLoading', (p) => { if (p.frameId === t.frameId) t.loaded = false })
  page.on('Page.frameStoppedLoading', (p) => { if (p.frameId === t.frameId) t.loaded = true })
  page.on('Page.javascriptDialogOpening', (p) => {
    if (p.type !== 'beforeunload') t.dialogs.push(`${p.type}: ${p.message}`)
    page.send('Page.handleJavaScriptDialog', { accept: true, promptText: p.defaultPrompt ?? '' }).catch(() => {})
  })
  page.on('Runtime.exceptionThrown', (p) => t.errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text))
  page.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') t.console.push(p.args.map((a) => a.value ?? a.description ?? '').join(' '))
  })
  await Promise.all(['Page.enable', 'Network.enable', 'Runtime.enable', 'DOM.enable'].map((m) => page.send(m)))
  t.frameId = (await page.send('Page.getFrameTree')).frameTree.frame.id
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: initScript(clock) })
  await page.send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: false })
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
  await page.send('Emulation.setTimezoneOverride', { timezoneId: 'UTC' })
  await page.send('Emulation.setLocaleOverride', { locale: 'en-US' })
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  return t
}

/**
 * Wait until loaded, no request in flight, no socket data, no DOM change for 300 ms and no
 * timeout of at most 1 s pending. False after `max` ms; a page that keeps setting timeouts is
 * then no longer waited for on later steps.
 */
export async function settle(page, t, max = 10_000) {
  // Count from the step: a quiet page needs a moment to react to it.
  const start = Date.now()
  const end = start + max
  let timers = 0
  while (Date.now() < end) {
    await sleep(50)
    if (!t.loaded || t.inflight.size || Date.now() - Math.max(t.lastNet, start) < QUIET) continue
    const state = await evaluate(page, `(() => { const k = globalThis.${KEY}; return k ? [k.quiet(), k.timers()] : [${QUIET}, 0] })()`).catch(() => [0, 0])
    timers = state[1]
    if (state[0] >= QUIET && !timers) return true
  }
  if (timers) await evaluate(page, `globalThis.${KEY}?.ignoreTimers()`).catch(() => {})
  return false
}

const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value

// Runs in the page. Server-rendered React writes {a} {b} as "a<!-- --> <!-- -->b", and Chrome leaves
// a space next to a comment out of accessible names. Keep each text with the element it names.
function spaced() {
  const seen = new Set()
  const pairs = []
  const read = (doc) => {
    const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.data.trim() || (n.previousSibling?.nodeType !== 8 && n.nextSibling?.nodeType !== 8)) continue
      for (let el = n.parentElement; el && el !== doc.body && !seen.has(el); el = el.parentElement) {
        // Remember large ancestors too. Reading a whole table once per row is quadratic.
        seen.add(el)
        const text = el.textContent
        if (text.length >= 1000) break
        if (el.matches('a, button, h1, h2, h3, h4, h5, h6, summary, label, option, li, td, th, legend, caption, [role]')) {
          pairs.push(text, el)
        }
      }
    }
    for (const frame of doc.querySelectorAll('iframe')) try { if (frame.contentDocument) read(frame.contentDocument) } catch {}
  }
  read(document)
  return pairs.length ? pairs : null
}

/**
 * Accessibility tree nodes in document order, without ignored ones. Same-origin frames are
 * read too, where they sit, with a prefix that names the frame.
 */
async function axNodes(page, role) {
  const { frameTree } = await page.send('Page.getFrameTree')
  const owners = new Map()
  const findOwners = async (tree) => {
    for (const child of tree.childFrames ?? []) {
      if (child.frame.securityOrigin !== frameTree.frame.securityOrigin) continue
      try { owners.set((await page.send('DOM.getFrameOwner', { frameId: child.frame.id })).backendNodeId, child) } catch {}
      await findOwners(child)
    }
  }
  await findOwners(frameTree)
  const out = []
  const read = async (frameId, prefix) => {
    const { nodes } = await page.send('Accessibility.getFullAXTree', frameId ? { frameId } : {})
    const byId = new Map(nodes.map((n) => [n.nodeId, n]))
    const stack = nodes.filter((n) => !n.parentId || !byId.has(n.parentId)).reverse()
    while (stack.length) {
      const n = stack.pop()
      if (!n.ignored) {
        out.push({
          prefix, role: n.role?.value ?? '', name: clean(n.name?.value), value: raw(n.value?.value), description: clean(n.description?.value),
          id: n.backendDOMNodeId, level: prop(n, 'level'), url: prop(n, 'url'), checked: prop(n, 'checked'), pressed: prop(n, 'pressed'),
          selected: prop(n, 'selected'), disabled: prop(n, 'disabled'), required: prop(n, 'required'), readonly: prop(n, 'readonly'),
          invalid: prop(n, 'invalid'), expanded: prop(n, 'expanded'), focused: prop(n, 'focused'),
        })
      }
      const frame = n.role?.value === 'Iframe' && owners.get(n.backendDOMNodeId)
      if (frame) await read(frame.frame.id, `${prefix}frame "${clean(n.name?.value) || clean(frame.frame.name)}" › `)
      for (const id of [...(n.childIds ?? [])].reverse()) if (byId.has(id)) stack.push(byId.get(id))
    }
  }
  await read(null, '')
  await restoreNames(page, out, role)
  return out
}

async function restoreNames(page, nodes, role) {
  const objectGroup = 'spaces'
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression: `(${spaced})()`, objectGroup })
  if (!result.objectId) return
  try {
    if (exceptionDetails) throw new Error(result.description)
    // Skip cells and other names nobody reads. Only resolve likely matches, in parallel.
    const byId = new Map(nodes.filter((n) => n.id && n.name && (n.focused || n.role === role ||
      CONTROLS.includes(n.role) || ['link', 'heading', 'dialog', 'alertdialog'].includes(n.role))).map((n) => [n.id, n]))
    const squeeze = (s) => s.replace(/\s+/g, '')
    const names = new Set([...byId.values()].map((n) => squeeze(n.name)))
    const props = await page.send('Runtime.getProperties', { objectId: result.objectId, ownProperties: true })
    const pairs = new Map(props.result.map((p) => [p.name, p.value]))
    const pending = []
    for (let i = 0; i < pairs.get('length').value; i += 2) {
      const text = clean(pairs.get(String(i)).value)
      const key = squeeze(text)
      if (text === key || !names.has(key)) continue
      const { objectId } = pairs.get(String(i + 1))
      pending.push(page.send('DOM.describeNode', { objectId }).then(({ node }) => {
        const n = byId.get(node.backendNodeId)
        if (n && text.length > n.name.length && squeeze(n.name) === key) n.name = text
      }))
    }
    await Promise.all(pending)
  } finally {
    await page.send('Runtime.releaseObjectGroup', { objectGroup })
  }
}

// Captured as controls, but a step only aims at them when it names the role.
const ONLY_BY_ROLE = ['option', 'progressbar', 'meter']

/** What a flow step can act on: controls and links, or everything with the role the step names. */
export async function targets(page, role) {
  const nodes = (await axNodes(page, role)).map((n) => (n.role === 'StaticText' ? { ...n, role: 'text' } : n))
  return nodes.filter((n) => (role ? n.role === role : (CONTROLS.includes(n.role) && !ONLY_BY_ROLE.includes(n.role)) || n.role === 'link'))
}

/** aria-current values by backendNodeId, read from the main document; the tree does not carry them. */
async function ariaCurrent(page) {
  const current = new Map()
  try {
    const { root } = await page.send('DOM.getDocument', { depth: 0 })
    const { nodeIds } = await page.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[aria-current]:not([aria-current="false"])' })
    for (const nodeId of nodeIds) {
      const { node } = await page.send('DOM.describeNode', { nodeId })
      const attrs = node.attributes ?? []
      current.set(node.backendNodeId, clean(attrs[attrs.indexOf('aria-current') + 1]))
    }
  } catch {}
  return current
}

/** Is this node a password field? Works in frames too. When in doubt, yes. */
export async function isPassword(page, backendNodeId) {
  try {
    const { node } = await page.send('DOM.describeNode', { backendNodeId })
    const attrs = node.attributes ?? []
    for (let i = 0; i < attrs.length; i += 2) if (attrs[i] === 'type' && attrs[i + 1].toLowerCase() === 'password') return true
    return false
  } catch {
    return true
  }
}

function states(n, current) {
  const on = (v) => v === true || v === 'true'
  let text = ''
  if (n.checked !== undefined) text += on(n.checked) ? ' checked' : n.checked === 'mixed' ? ' mixed' : ' not checked'
  if (n.pressed !== undefined) text += on(n.pressed) ? ' pressed' : n.pressed === 'mixed' ? ' mixed' : ' not pressed'
  if (on(n.selected)) text += ' selected'
  if (on(n.disabled)) text += ' disabled'
  if (on(n.required)) text += ' required'
  if (on(n.readonly)) text += ' read-only'
  if (n.invalid !== undefined && n.invalid !== 'false' && n.invalid !== false) text += ' invalid'
  if (n.expanded !== undefined) text += n.expanded ? ' expanded' : ' collapsed'
  if (!n.prefix && current.has(n.id)) text += ` current="${current.get(n.id)}"`
  if (n.description) text += ` description="${n.description}"`
  return text
}

export function clearEvents(t) {
  for (const list of [t.errors, t.console, t.dialogs]) list.length = 0
  t.failed.clear()
}

/** Everything compared for one screen. Signed-in pages can show secrets in pixels. */
export async function capture(page, t, origin, screenshot = true) {
  const dom = await evaluate(page, `(${collect})(${marked})`)
  const strip = stripper(origin)
  // Names, descriptions and frame labels lose the app's own origin too, like text.
  const ax = (await axNodes(page)).map((n) => ({ ...n, prefix: strip(n.prefix), name: strip(n.name), description: strip(n.description) }))
  const current = await ariaCurrent(page)
  const named = (n) => `${n.prefix}${n.role} "${n.name}"`
  const controls = []
  for (const n of ax.filter((n) => CONTROLS.includes(n.role))) {
    const secret = n.value && ['textbox', 'searchbox'].includes(n.role) && (await isPassword(page, n.id))
    const value = secret ? '(filled)' : strip(n.value)
    controls.push(named(n) + (value ? ` = "${value}"` : '') + states(n, current))
  }
  const focused = ax.find((n) => n.focused && n.role !== 'RootWebArea')
  const shot = screenshot && await page.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })
  // Keep whole messages until play has masked the typed values.
  const taken = { errors: t.errors.map(strip), console: t.console.map(strip), requests: [...t.failed].sort() }
  const dialogs = t.dialogs.map(strip) // two alerts are two lines
  clearEvents(t)
  return {
    capture: {
      // A client-side move to another path never asked the server for it.
      status: t.status === null || dom.pathname !== t.docPath ? '' : String(t.status),
      // Another origin, even the original's, is shown in full.
      path: dom.origin === origin ? dom.path : clean(dom.origin + dom.path),
      title: strip(dom.title), lang: dom.lang, description: strip(dom.description), canonical: dom.canonical,
      text: dom.lines.map(strip),
      headings: ax.filter((n) => n.role === 'heading').map((n) => `${n.prefix}h${n.level ?? '?'} "${n.name}"`),
      links: ax.filter((n) => n.role === 'link').map((n) => `${n.prefix}"${n.name}" → ${n.url ? strip(clean(n.url)) || '/' : '(no href)'}${states(n, current)}`),
      controls,
      marks: dom.marks.filter((m) => m.line).map(({ line, group }) => ({ line: strip(line), group: strip(group) })),
      uncertain: dom.marks.filter((m) => m.uncertain).map((m) => strip(m.uncertain)),
      images: dom.images.map(strip),
      frames: dom.frames,
      dialogs: [...ax.filter((n) => n.role === 'dialog' || n.role === 'alertdialog').map(named), ...dialogs],
      ...taken,
      overflow: dom.overflow ? 'yes' : 'no',
      focus: focused ? named(focused) : '',
    },
    png: shot ? Buffer.from(shot.data, 'base64') : null,
  }
}
