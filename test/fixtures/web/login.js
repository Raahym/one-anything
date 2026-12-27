import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'

export const login = ['open /login', 'type Email = $TEST_EMAIL', 'type Password = $TEST_PASSWORD', 'click Sign in']
export const account = { TEST_EMAIL: 'ada+test@example.com', TEST_PASSWORD: 't<&>"\' /+é!' }
const escaped = 't&lt;&amp;&gt;&quot;&#39; /+é!'
const toast = `<div style="position:fixed;inset:0;background:white">We sent a sign-in code to ${account.TEST_EMAIL}. Check your inbox.</div>`

export function sensitiveForms(sessions) {
  return [...Object.values(account), escaped, ...sessions].flatMap((v) => [
    v, JSON.stringify(v).slice(1, -1), encodeURIComponent(v), new URLSearchParams({ v }).toString().slice(2),
    v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
  ])
}

export function privateApp(fault) {
  const sessions = new Set()
  const server = createServer(async (req, res) => {
    const send = (status, body, headers) => {
      res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers })
      res.end(body)
    }
    if (req.url === '/favicon.ico') return send(204)
    if (req.url === '/login/?next=home') return send(200, 'Sign in again')
    if (req.url === '/login' || (fault === 'hash' && req.url === '/')) {
      if (req.headers.cookie) return send(409, 'Context was already used')
      const submit = fault === '422' ? 'onsubmit="fetch(\'/refused\'); return false"' : ''
      return send(200, `<form action="/session" method="post" ${submit}>
        <label>Email<input name="email"></label>
        <label>Password<input type="password" name="password"></label>
        <button>${fault === 'missing button' ? account.TEST_EMAIL : 'Sign in'}</button>
        </form>${fault === 'login toast' ? toast : ''}
        <script>if (location.hash === '#/account') location.hash = '#/login/?next=home'
        console.error('Only on login')</script>`)
    }
    if (req.url === '/refused') return send(422, 'Wrong password')
    if (req.url === '/billing') return send(403, 'Admins only')
    if (req.url === '/session') {
      let data = ''
      for await (const chunk of req) data += chunk
      const form = new URLSearchParams(data)
      if (fault === 'rejected' || form.get('email') !== account.TEST_EMAIL || form.get('password') !== account.TEST_PASSWORD) {
        return send(403, 'Try again')
      }
      if (fault === 'nested') return send(200, '<iframe src="/nested"></iframe>')
      if (['no cookie', 'slash', 'hash'].includes(fault)) return send(200, 'Welcome')
      const cookie = 'session=' + randomUUID()
      sessions.add(cookie)
      return send(303, '', { location: '/welcome', 'set-cookie': cookie + '; HttpOnly; Path=/' })
    }
    if (req.url === '/nested') return send(200, `<div id="host"></div>
      <script>host.attachShadow({mode:'open'}).innerHTML = '<input type="password">'</script>`)
    if (fault === '422') return req.url === '/' ? send(200, 'Welcome') : send(302, '', { location: '/' })
    if (!sessions.has(req.headers.cookie)) {
      const location = fault === 'slash' ? '/login/?next=home' : '/login'
      return send(302, '', { location })
    }
    if (req.url === '/welcome') return send(200, `<h1>Welcome</h1><button>Sign out</button><input hidden type="password">
      <script>fetch('/billing'); ${fault === 'busy' ? 'setInterval(() => document.title = performance.now(), 100)' : ''}</script>`)
    if (req.url === '/change') return send(200, '<label>New password<input type="password"></label>')
    const label = fault === 'other account' ? 'Other account' : 'Signed in'
    return send(200, `<h1>${label} as ${account.TEST_EMAIL}</h1>
      <p>Account owner: ${fault === 'other account' ? 'bob@example.com' : account.TEST_EMAIL}</p>
      <input aria-label="Echo" value="${escaped}">
      <button onclick="this.textContent='Done'">Finish</button>${fault === 'flow toast' ? toast : ''}
      <script>
        const email = ${JSON.stringify(account.TEST_EMAIL)}, password = ${JSON.stringify(account.TEST_PASSWORD)}
        document.title = '${label} ' + password
        history.replaceState(null, '', '?' + new URLSearchParams({ email, password }))
        console.error('${label}', '${escaped}', encodeURIComponent(password))
      </script>`)
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}`, sessions,
    close: () => new Promise((done) => { server.close(done); server.closeAllConnections() }),
  })))
}
