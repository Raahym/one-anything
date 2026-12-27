// A worker that keeps `connections` requests in flight for `ms`, each for another note, so nothing can answer from a cache.
import { Agent, get } from 'node:http'
import { parentPort, workerData } from 'node:worker_threads'

const { port, connections, ms, offset } = workerData
const agent = new Agent({ keepAlive: true, maxSockets: connections })
const times = []
const end = performance.now() + ms
let wrong = 0
let next = offset

const one = () => new Promise((resolve) => {
  const id = next++
  const start = performance.now()
  get({ host: '127.0.0.1', port, path: `/note/${id}`, agent }, (res) => {
    let body = ''
    res.setEncoding('utf8').on('data', (part) => (body += part)).on('end', () => {
      times.push(performance.now() - start)
      if (res.statusCode !== 200 || !body.includes(`Note ${id}</title>`)) wrong++
      resolve()
    })
  }).on('error', () => { wrong++; resolve() })
})

await Promise.all(Array.from({ length: connections }, async () => { while (performance.now() < end) await one() }))
agent.destroy()
parentPort.postMessage({ times, wrong })
