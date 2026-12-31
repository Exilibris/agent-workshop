import type { Flight } from './model.ts'

const FLIGHT_MS = 740
const running = new Map<string, Animation>()
export const letter = (id: string) => document.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)

/** Drops flights where they are: the letter is already drawn at its confirmed place. */
export const settle = (ids = [...running.keys()]) => ids.forEach((id) => running.get(id)?.cancel())
/** Where a flight starts: the letter, or the "+N" slot it is hidden behind. Measured before the commit. */
export const origin = ({ id, from }: Flight) =>
  (letter(id) ?? document.querySelector(`[data-zone="${CSS.escape(from)}"] .excess`))?.getBoundingClientRect()

export function fly(id: string, from: DOMRect | undefined) {
  const node = letter(id)
  if (!from || !node) return // It landed behind "+N": nothing to draw, so nothing flies.
  const to = node.getBoundingClientRect()
  const [dx, dy] = [from.x + from.width / 2 - to.x - to.width / 2, from.y + from.height / 2 - to.y - to.height / 2]
  const lift = Math.min(118, Math.hypot(dx, dy) * 0.3)
  const steep = Math.abs(dx) < Math.abs(dy) // A steep flight, as on a phone, swings sideways towards the middle.
  const side = to.x + to.width / 2 > innerWidth / 2 ? -1 : 1
  const path = Array.from({ length: 25 }, (_, i) => {
    const [t, rise] = [i / 24, (i / 6) * (1 - i / 24)]
    const x = dx * (1 - t) + (steep ? side * lift * 0.65 * rise : 0)
    const y = dy * (1 - t) - (steep ? lift * 0.24 : lift) * rise
    const turn = (dx > 0 ? -1 : 1) * rise * (26 * t - 17)
    return { transform: `translate(${x}px,${y}px) rotate(${turn}deg) scale(${(from.width / to.width) * (1 - t) + t + rise * 0.35})` }
  })
  const flight = node.animate(path, { id: `flight:${id}`, duration: FLIGHT_MS, easing: 'cubic-bezier(.36,.03,.22,1)' })
  node.dataset.airborne = 'true'
  running.set(id, flight)
  flight.oncancel = flight.onfinish = () => {
    if (running.get(id) === flight) running.delete(id) && delete node.dataset.airborne
  }
}
