import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { connect, frames, type Link } from '../src/connect.ts'
import { LIMITS, createHub, type Hub } from '../src/hub.ts'
import type { Config, Message } from '../src/model.ts'

const config: Config = { title: 'Test', staleAfterMs: 300, zones: [{ kind: 'queue', id: 'in', label: 'In' }, { kind: 'done', id: 'out', label: 'Out' }] }
const item = (id: string, label = id) => ({ id, label, place: 'in' })
const first: Message = { type: 'snapshot', items: [item('a')], seats: {}, counts: { in: 1, out: 0 } }
const move: Message = { type: 'move', id: 'a', from: 'in', to: 'out' }
async function setup(t: TestContext, wrap = (hub: Hub): RequestListener => hub.stream) {
  const hub = createHub(config)
  const server = createServer(wrap(hub)).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  return { hub, server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}
async function open(url: string) {
  const reader = frames((await fetch(url)).body!)
  return (n: number) => Array.fromAsync({ length: n }, async () => (await reader.next()).value!)
}
test('a client gets the config, then the state with the age of the source, then messages', async (t) => {
  const { hub, url } = await setup(t)
  const early = await open(url)
  assert.deepEqual(await early(1), [{ ageMs: null, message: { type: 'config', config } }])
  hub.publish(first)
  assert.deepEqual(await early(1), [{ ageMs: 0, message: first }])
  await sleep(120)
  const late = await open(url)
  const [hello, state] = await late(2)
  assert.deepEqual([hello?.message.type, state?.message], ['config', first])
  assert.ok(state!.ageMs! >= 110, `the age is ${state?.ageMs}, not 0`)
  hub.publish(structuredClone(first))
  hub.publish(move)
  assert.deepEqual(await late(2), [{ ageMs: 0, message: { type: 'same' } }, { ageMs: 0, message: move }])
})
test('a rejected or oversized message changes nothing', () => {
  const hub = createHub(config)
  hub.publish(first)
  assert.throws(() => hub.publish({ ...move, from: 'out' }), /from/)
  assert.throws(() => hub.publish({ type: 'add', item: item('b', 'x'.repeat(LIMITS.messageBytes)) }), /message.*bytes/)
  assert.deepEqual(hub.state()?.items, [item('a')])
  const grow = () => { for (let i = 0; i < 9; i++) hub.publish({ type: 'add', item: item(`${i}`, 'x'.repeat(LIMITS.messageBytes / 3)) }) }
  assert.throws(grow, /snapshot.*bytes/, 'many small messages cannot build a huge snapshot')
})
test('request 61 and stream 6 get 429 with Retry-After', async (t) => {
  const { url } = await setup(t, (hub) => (req, res) => (req.url === '/stream' ? hub.stream(req, res) : void (hub.admit(req, res) && res.end())))
  const answers = await Array.fromAsync({ length: 61 }, (_, i) => fetch(url + (i < 6 ? '/stream' : '/')))
  assert.deepEqual(answers.map((r) => r.status), [...Array(5).fill(200), 429, ...Array(54).fill(200), 429])
  const [stream, request] = answers.filter((r) => r.status === 429).map((r) => Number(r.headers.get('retry-after')))
  assert.ok(stream! > 0 && request! > 50 && request! <= 60, `Retry-After ${stream} and ${request}`)
})
test('a reader that stops reading is disconnected, not buffered', async (t) => {
  const { hub, url } = await setup(t)
  await fetch(url) // Nobody reads the body.
  assert.equal(hub.streams(), 1)
  for (let i = 0; i < 1000 && hub.streams(); i++) {
    hub.publish({ ...first, items: [item('a', `${i}`.padEnd(50_000))] } as Message)
    await new Promise(setImmediate)
  }
  assert.equal(hub.streams(), 0)
})
test('the client never retries before Retry-After, then marks what follows a gap', async (t) => {
  const asked: number[] = []
  const busyFirst = (hub: Hub): RequestListener => (req, res) => (asked.push(performance.now()) > 1 ? hub.stream(req, res) : res.writeHead(429, { 'retry-after': '2' }).end())
  const { hub, server, url } = await setup(t, busyFirst)
  hub.publish(first)
  const [heard, links] = [[] as string[], [] as Link[]]
  t.after(connect(url, {
    receive(message, gap) { if (heard.push(message.type + (gap ? ' after a gap' : '')) === 8) throw new Error('it does not fit') },
    status(link) { if (link !== 'connecting' && links.at(-1) !== link) links.push(link) },
  }))
  const until = async (n: number) => { for (let i = 0; heard.length < n; i++) { assert.ok(i < 400, `only heard ${heard}`); await sleep(10) } }
  await until(2)
  assert.ok(asked[1]! - asked[0]! >= 2000, `waited ${asked[1]! - asked[0]!} ms`)
  hub.publish({ type: 'same' })
  hub.publish(move)
  await until(4)
  await sleep(500) // The socket stays open, but the source is silent.
  hub.publish({ ...move, from: 'out', to: 'in' })
  await until(5)
  server.closeAllConnections()
  await until(7)
  hub.publish({ type: 'same' })
  await until(10)
  const back = ['config after a gap', 'snapshot after a gap']
  assert.deepEqual(heard, [...back, 'same after a gap', 'move', 'move after a gap', ...back, 'same after a gap', ...back])
  assert.deepEqual(links, ['stale', 'live', 'stale', 'live', 'lost', 'stale', 'lost', 'stale'])
})
