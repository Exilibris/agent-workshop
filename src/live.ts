import { flushSync } from 'react-dom'
import { connect, retryAfter, type Link } from './connect.ts'
import { fly, letter, origin, settle } from './flights.ts'
import { apply, type Config, type Flight, type Frame, type PlayerStatus, type State } from './model.ts'

const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let view = {
  config: null as Config | null, state: null as State | null, player: null as PlayerStatus | null,
  link: 'connecting' as Link, age: null as number | null, busy: false, reduced: reduce.matches, hidden: document.hidden,
  moved: [] as string[], // Marked instead of flown under reduced motion.
  arrival: null as (Flight & { above: boolean }) | null, // The last one a phone reader cannot see.
}
export type View = typeof view
let listener = () => {}
export const live = { read: () => view, subscribe: (onChange: () => void) => { listener = onChange; return () => { listener = () => {} } } }
export const ended = ({ player }: View) => player !== null && player.positionMs === player.durationMs
export const moving = (v: View) => v.link === 'live' && !v.hidden && !v.reduced && !v.player?.paused && !ended(v)

function set(change: Partial<View>) {
  view = { ...view, ...change }
  if (!moving(view)) settle() // The one gate for flights. Loops read the same `moving` in the scene.
  listener()
}
let config: Config
function receive(message: Frame['message'], gap: boolean) {
  if (message.type === 'player') return set({ player: message })
  if (message.type === 'config') {
    config = message.config
    return set(view.state ? { player: null } : { config, player: null }) // The old scene stays until there is a new one.
  }
  const cut = message.type === 'snapshot' && (gap || message.cut)
  const { state, flights } = apply(config, cut ? null : view.state, message)
  if (state === view.state) return
  const moves = gap || view.hidden ? [] : flights
  settle(cut ? undefined : moves.map((move) => move.id))
  const origins = moves.map(origin)
  // One message, one commit: A→B→C is never drawn as A→C.
  flushSync(() => set({ config, state, moved: view.reduced ? moves.map((move) => move.id) : [], arrival: cut ? null : view.arrival }))
  look([...moves].reverse().concat(view.arrival ?? []))
  if (moving(view)) moves.forEach((move, i) => fly(move.id, origins[i]))
}

/** On a phone the destination may be off screen. The page never scrolls by itself, it shows where to look. */
function look(arrivals: Flight[]) {
  const top = document.querySelector('header')!.getBoundingClientRect().bottom
  const bottom = document.querySelector('footer')?.getBoundingClientRect().top ?? innerHeight
  const current = arrivals.filter(({ id, to }) => view.state!.items.some((item) => item.id === id && item.place === to))
  for (const arrival of innerWidth < 700 ? current : []) {
    const holder = letter(arrival.id)?.parentElement
    const rect = (holder?.querySelector('.block') ?? holder)?.getBoundingClientRect() // The letter itself may be in the air.
    if (rect && (rect.top < top || rect.bottom > bottom)) return set({ arrival: { ...arrival, above: rect.top < top } })
  }
  if (view.arrival) set({ arrival: null })
}
export function reveal() {
  const node = view.arrival && letter(view.arrival.id)
  settle()
  set({ arrival: null })
  node?.scrollIntoView({ block: 'center', behavior: 'instant' })
  node?.focus({ preventScroll: true })
}
let sending = false
/** One request at a time. Only the player frame moves the controls, so a refusal leaves them as they were. */
export async function control(change: { paused?: boolean; speed?: number; seekMs?: number }) {
  if (sending || view.busy) return
  sending = true
  const response = await fetch('/control', { method: 'POST', body: JSON.stringify(change) }).catch(() => null) // The stream reports an outage.
  sending = false
  if (response?.status !== 429) return
  set({ busy: true })
  setTimeout(set, Math.max(1000, retryAfter(response)), { busy: false })
}

for (const event of ['scroll', 'resize']) addEventListener(event, () => { if (event === 'resize') settle(); if (view.arrival) look([view.arrival]) })
document.addEventListener('visibilitychange', () => set({ hidden: document.hidden, moved: [], arrival: null }))
reduce.addEventListener('change', () => set({ reduced: reduce.matches, moved: [] }))
connect('/stream', { receive, status(link, ageMs) {
  const age = ageMs === null ? null : Math.floor(ageMs / 1000)
  if (link !== view.link || (link !== 'live' && age !== view.age)) set({ link, age })
} })
