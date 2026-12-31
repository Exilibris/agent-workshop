import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Config, Message, apply, type State } from '../src/model.ts'

const config = Config.parse({ title: 'Test', staleAfterMs: 3000, zones: [
  { kind: 'queue', id: 'in', label: 'In' }, { kind: 'station', id: 'desk', label: 'Desk', seats: 2 }, { kind: 'done', id: 'out', label: 'Out' }] })
const item = (id: string, place: string) => ({ id, label: id, place })
const start: State = { items: [item('a', 'in'), item('b', 'desk/1')], seats: { 'desk/1': { agent: 'Wren', state: null } }, counts: { in: 4, out: 0 } }
const snapshot = { type: 'snapshot', ...start }
const move = { type: 'move', id: 'a', from: 'in', to: 'desk/2' }
/** Every message passes the same door as in the hub: shape first, then meaning. */
const step = (message: unknown, state: State | null = start) => apply(config, state, Message.parse(message))
test('a move from a confirmed place is one flight, and the touched count becomes unknown', () => {
  const { state, flights } = step(move)
  assert.deepEqual(flights, [{ id: 'a', from: 'in', to: 'desk/2' }])
  assert.deepEqual(state, { ...start, items: [item('a', 'desk/2'), item('b', 'desk/1')], counts: { in: null, out: 0 } })
  assert.deepEqual(step({ ...move, counts: { in: 3 } }).state.counts, { in: 3, out: 0 })
  assert.equal(start.counts.in, 4, 'the previous state is not modified')
})
test('add, remove, seat, count and same change what they name and never fly', () => {
  const [added, removed, seated, counted, same] = [{ type: 'add', item: item('c', 'out') }, { type: 'remove', id: 'a', from: 'in', counts: { in: 3 } },
    { type: 'seat', place: 'desk/2', seat: null }, { type: 'count', counts: { out: null } }, { type: 'same' }].map((m) => step(m))
  assert.deepEqual([added!.state.items.length, added!.state.counts], [3, { in: 4, out: null }])
  assert.deepEqual([removed!.state.items, removed!.state.counts.in], [[item('b', 'desk/1')], 3])
  assert.deepEqual([seated!.state.seats['desk/2'], start.seats['desk/2']], [null, undefined], 'empty is not unknown')
  assert.deepEqual([counted!.state.counts.out, same!.state], [null, start])
  for (const result of [added, removed, seated, counted, same]) assert.deepEqual(result!.flights, [])
})
test('a snapshot flies only items it moved; new ones, a first message and a cut never fly', () => {
  const next = { ...snapshot, items: [item('new', 'in'), item('b', 'out'), item('a', 'in')], counts: { in: 4, out: 1 } }
  assert.deepEqual(step(next).flights, [{ id: 'b', from: 'desk/1', to: 'out' }])
  assert.deepEqual([step(next, null).flights, step({ ...next, cut: true }).flights], [[], []])
  assert.deepEqual(step({ ...snapshot, counts: {} }).state.counts, {}, 'a missing count stays missing')
  assert.deepEqual(step({ ...snapshot, items: start.items.toReversed() }).state, start, 'listing order carries no meaning')
})
const seat = (place: string, state = 'idle') => ({ type: 'seat', place, seat: { agent: 'Wren', state } })
const rejected: [message: unknown, reason: RegExp][] = [
  [{ ...move, to: 'attic' }, /unknown place attic/], [seat('desk/3'), /unknown seat desk\/3/], [seat('in'), /unknown seat in/],
  [{ type: 'add', item: item('a', 'out') }, /a is listed twice/], [{ ...move, to: 'desk/1' }, /two items in desk\/1/],
  [{ ...move, from: 'out' }, /from: .* in, not out/], [{ type: 'remove', id: 'a', from: 'out' }, /from: .* in, not out/],
  [{ ...move, id: 'z' }, /unknown item z/], [{ type: 'remove', id: 'z', from: 'in' }, /unknown item z/], [{ ...move, to: 'in' }, /to: .* already/],
  [{ type: 'count', counts: { out: -1 } }, /counts/], [{ type: 'count', counts: { out: 0.5 } }, /counts/], [{ type: 'count', counts: { desk: 1 } }, /desk is not/],
  [{ ...snapshot, counts: { in: 0 } }, /in is 0 but lists 1/], [seat('desk/1', 'busy'), /state/], [{ type: 'teleport' }, /type/],
]
for (const [message, reason] of rejected) test(`rejected whole: ${JSON.stringify(message).slice(0, 90)}`, () => { assert.throws(() => step(message), reason) })
test('nothing but a snapshot can come first, and zone ids are unique and have no slash', () => {
  for (const message of [move, { type: 'same' }]) assert.throws(() => step(message, null), /snapshot/)
  const [zone] = config.zones
  for (const zones of [[zone, zone], [{ ...zone, id: 'a/1' }]]) assert.throws(() => Config.parse({ ...config, zones }), /zone id/)
})
