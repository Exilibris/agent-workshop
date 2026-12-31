import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { createPlayer, fold } from '../demo/player.ts'
import { config, tape } from '../demo/server.ts'
import { config as folders, pass } from '../examples/folder-source.ts'
import { createHub } from '../src/hub.ts'
import { apply, type Config, type Message } from '../src/model.ts'

const end = tape.at(-1)!.t
const same = (n: number) => Array(n).fill({ type: 'same' })
function record(config: Config) {
  const hub = createHub(config)
  const sent: Message[] = []
  return { ...hub, sent, publish(m: Message) { hub.publish(m); sent.push(m) } }
}
/** The real hub and a clock that the test moves. */
function setup() {
  const hub = record(config)
  let now = 0
  const player = createPlayer(tape, config, hub, () => now)
  const run = (ms: number) => { for (const stop = now + ms; now < stop;) { now += 25; player.tick() } }
  return { ...hub, ...player, run }
}
test('1× and 8× end in the same state, both keep speaking after the end, and Play restarts', () => {
  const [slow, fast] = [setup(), setup()]
  fast.control({ speed: 8 })
  slow.run(end + 100)
  fast.run(end / 8 + 100)
  assert.deepEqual([slow.state(), fast.state()], Array(2).fill(fold(config, tape, end)))
  const before = fast.sent.length
  fast.run(3000)
  assert.deepEqual(fast.sent.slice(before), same(3))
  fast.control({ paused: false })
  assert.deepEqual([fast.status().positionMs, fast.sent.at(-1)], [0, { type: 'snapshot', ...fold(config, tape, 0), cut: true }])
})
test('seek equals folding to that moment, in both directions, and is always a cut', () => {
  const { state, sent, control, run } = setup()
  for (const seekMs of [90_000, 30_500, end, 0]) {
    control({ seekMs })
    const folded = fold(config, tape, seekMs)
    assert.deepEqual([state(), sent.at(-1)], [folded, { type: 'snapshot', ...folded, cut: true }])
  }
  run(20_000)
  assert.deepEqual(state(), fold(config, tape, 20_000), 'playback goes on from the target')
})
test('pause holds the position while the source keeps saying "same"', () => {
  const { sent, control, status, run } = setup()
  run(4000)
  control({ paused: true })
  const [held, before] = [status(), sent.length]
  run(10_000)
  assert.deepEqual([status(), sent.slice(before)], [held, same(10)])
})
test('folders: moving a file is one flight, an unreadable folder publishes nothing', (t) => {
  const root = mkdtempSync(`${tmpdir()}/folders-`)
  t.after(() => rmSync(root, { recursive: true }))
  for (const place of ['inbox', 'desk/1', 'desk/2', 'done']) mkdirSync(`${root}/${place}`, { recursive: true })
  writeFileSync(`${root}/inbox/a`, '')
  const hub = record(folders)
  pass(hub, root)
  const before = hub.state()
  renameSync(`${root}/inbox/a`, `${root}/desk/2/a`)
  pass(hub, root)
  assert.deepEqual(apply(folders, before, hub.sent.at(-1)!).flights, [{ id: 'a', from: 'inbox', to: 'desk/2' }])
  renameSync(`${root}/done`, `${root}/gone`)
  t.mock.method(console, 'warn', () => {})
  pass(hub, root)
  assert.equal(hub.sent.length, 2)
})
