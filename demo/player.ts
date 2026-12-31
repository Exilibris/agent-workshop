import { z } from 'zod'
import type { Hub } from '../src/hub.ts'
import { Message, apply, type Config, type PlayerStatus, type State } from '../src/model.ts'

export const FAST = 8
const BEAT_MS = 1000
const Entry = z.strictObject({ t: z.number().nonnegative(), message: Message })
export type Tape = z.infer<typeof Entry>[]
export const Control = z.strictObject({ paused: z.boolean(), speed: z.literal([1, FAST]), seekMs: z.number().nonnegative() }).partial()

export const readTape = (jsonl: string): Tape => jsonl.trim().split('\n').map((line) => Entry.parse(JSON.parse(line)))
export const fold = (config: Config, tape: Tape, until: number) =>
  tape.filter((entry) => entry.t <= until).reduce<State | null>((state, { message }) => apply(config, state, message).state, null)

/** An ordinary source: it publishes what is due and says "same" in between, also while paused. */
export function createPlayer(tape: Tape, config: Config, hub: Pick<Hub, 'publish' | 'showPlayer'>, clock = () => performance.now()) {
  const durationMs = tape.at(-1)!.t
  let [positionMs, speed, paused, next] = [0, 1, false, 0]
  let [ticked, spoke, shown] = [clock(), -Infinity, -1]
  const status = (): PlayerStatus => ({ type: 'player', positionMs, durationMs, speed, paused })
  function show() {
    shown = Math.floor(positionMs / 1000)
    hub.showPlayer(status())
  }
  function publish(message: Message) {
    hub.publish(message)
    spoke = clock()
  }
  function seek(target: number) {
    positionMs = Math.min(durationMs, target)
    next = tape.filter((entry) => entry.t <= positionMs).length
    publish({ type: 'snapshot', ...fold(config, tape, positionMs)!, cut: true })
  }
  function tick() {
    const now = clock()
    if (!paused) positionMs = Math.min(durationMs, Math.round(positionMs + (now - ticked) * speed))
    ticked = now
    while (next < tape.length && tape[next]!.t <= positionMs) publish(tape[next++]!.message)
    if (now - spoke >= BEAT_MS) publish({ type: 'same' })
    if (Math.floor(positionMs / 1000) !== shown) show()
  }
  function control({ seekMs, ...change }: z.infer<typeof Control>) {
    tick()
    const replay = change.paused === false && positionMs === durationMs
    if (replay || seekMs !== undefined) seek(seekMs ?? 0)
    ;[paused, speed] = [change.paused ?? paused, change.speed ?? speed]
    show()
  }
  return { tick, control, status }
}
export type Player = ReturnType<typeof createPlayer>
