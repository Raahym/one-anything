// The same front for every app: HTTP/2 with brotli, as a CDN would send it. Without it the numbers
// would compare the frameworks' local servers, and one of them does not compress at all.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createSecureServer } from 'node:http2'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const dropped = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-length', 'content-encoding', 'host', 'accept-encoding', 'upgrade'])

function certificate() {
  const dir = mkdtempSync(join(tmpdir(), 'bench-cert-'))
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', join(dir, 'key'), '-out', join(dir, 'cert')], { stdio: 'ignore' })
  const pair = { key: readFileSync(join(dir, 'key')), cert: readFileSync(join(dir, 'cert')) }
  rmSync(dir, { recursive: true })
  return pair
}

const ask = (port, method, path, headers) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, method, path, headers: { ...headers, host: `localhost:${port}`, 'accept-encoding': 'identity' } }, (res) => {
    const parts = []
    res.on('data', (part) => parts.push(part)).on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) })).on('error', reject)
  })
  req.on('error', reject).end()
})

/** Serve the app on `port` through the front. sizes maps a path to its raw and compressed bytes. */
export async function front(port) {
  const files = new Map()
  const sizes = new Map()
  const server = createSecureServer({ ...certificate(), allowHTTP1: false }, async (req, res) => {
    try {
      const path = req.url
      let answer = files.get(path)
      if (!answer) {
        const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !k.startsWith(':') && !dropped.has(k)))
        const from = await ask(port, req.method, path, headers)
        const packed = brotliCompressSync(from.body, { params: { [constants.BROTLI_PARAM_QUALITY]: /\.js(\?|$)/.test(path) ? 11 : 5 } })
        const kept = Object.entries(from.headers).filter(([k]) => !dropped.has(k))
        answer = { status: from.status, body: packed, headers: { ...Object.fromEntries(kept), 'content-encoding': 'br', 'content-length': packed.length } }
        sizes.set(path, { raw: from.body.length, sent: packed.length, js: /javascript/.test(from.headers['content-type'] ?? '') })
        if (/\.(js|css)(\?|$)/.test(path)) files.set(path, answer)
      }
      res.writeHead(answer.status, answer.headers)
      res.end(answer.body)
    } catch (error) {
      res.writeHead(502)
      res.end(String(error))
    }
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  return { url: `https://localhost:${server.address().port}`, sizes, close: () => server.close() }
}
