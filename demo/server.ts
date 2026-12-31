import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createServer as createVite } from 'vite'
import { createHub, type Hub } from '../src/hub.ts'
import type { Config } from '../src/model.ts'
import { Control, createPlayer, readTape, type Player } from './player.ts'

export const config: Config = { title: 'Air Mail', staleAfterMs: 3000, zones: [
  { kind: 'queue', id: 'inbox', label: 'Inbox' }, { kind: 'station', id: 'sort', label: 'Sorting', seats: 2 },
  { kind: 'station', id: 'seal', label: 'Dispatch', seats: 1 }, { kind: 'done', id: 'sent', label: 'Sent' }] }
export const tape = readTape(readFileSync(new URL('shift.jsonl', import.meta.url), 'utf8'))
const html = readFileSync(new URL('../index.html', import.meta.url)) // Sent as it is, so Vite adds no reload client.

async function control(player: Player, req: IncomingMessage, res: ServerResponse) {
  let body = ''
  for await (const chunk of req) if (body.length < 1000) body += chunk
  try {
    player.control(Control.parse(JSON.parse(body)))
    res.writeHead(204).end()
  } catch { res.writeHead(400).end() }
}

/** The hub, the page and, if the source has one, its player: one process, this machine only. */
export async function serve(hub: Hub, { player, port = 0 }: { player?: Player; port?: number } = {}) {
  const cacheDir = `node_modules/.vite/${process.env.TEST_PARALLEL_INDEX ?? 'demo'}` // Parallel tests must not share it.
  const page = await createVite({ root: `${import.meta.dirname}/..`, cacheDir, configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, hmr: false } })
  const server = createServer((req, res) => {
    if (req.url === '/stream') hub.stream(req, res)
    else if (req.url === '/control' && player) void (hub.admit(req, res) && control(player, req, res))
    else if (req.url === '/') res.setHeader('content-type', 'text/html').end(html)
    else page.middlewares(req, res)
  }).listen(port, '127.0.0.1')
  await once(server, 'listening')
  const close = async () => { server.close(); server.closeAllConnections(); await page.close() }
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close }
}

if (import.meta.main) {
  const hub = createHub(config)
  const player = createPlayer(tape, config, hub)
  setInterval(player.tick, 25)
  console.log(`Air Mail: ${(await serve(hub, { player, port: Number(process.env.PORT ?? 4310) })).url}`)
}
