import { memo, useSyncExternalStore, type CSSProperties } from 'react'
import { Harbour } from './art/Harbour.tsx'
import { Bird, Envelope, Perch } from './art/Postal.tsx'
import { seatsOf, type Config, type Item, type State } from './model.ts'

const [LOOP_MS, SLOTS] = [1600, 6]
const paths = {
  play: 'M7 4L20 12 7 20Z', pause: 'M6 4h3v16H6zM15 4h3v16h-3z', replay: 'M3 11A9 9 0 1 1 6 19M3 4v7h7', check: 'M4 13l5 5L20 6',
  live: 'M4 18v-2m5 2v-6m5 6V8m5 10V4', time: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18m0 4v5l4 2', alert: 'M8 3h8l5 5v8l-5 5H8l-5-5V8ZM12 8v5m0 3v.1',
  up: 'M12 20V4m-7 7 7-7 7 7', down: 'M12 4v16m-7-7 7 7 7-7', idle: 'M4 12h16', working: 'M3 12l5 5 5-10 4 5h4',
  empty: 'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0', unknown: 'M7 8c0-7 11-7 11 0 0 4-6 4-6 7m0 4v.1',
}
export type IconName = keyof typeof paths
export const Icon = ({ name, size = 21 }: { name: IconName; size?: number }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" width={size} height={size} fill={name === 'play' || name === 'pause' ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth={name === 'live' ? 3 : 2.2} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
)
const Letter = ({ item: { id, label }, moved }: { item: Item; moved: string[] }) => (
  <span className="letter" tabIndex={-1} data-item={id} data-moved={moved.includes(id) || undefined} role="img" aria-label={label} title={label}><Envelope id={id} /></span>
)
type RackProps = { zone: Config['zones'][number]; letters: Item[]; total: number | null; moved: string[] }
function Rack({ zone, letters, total, moved }: RackProps) {
  const overflow = Math.max(letters.length, total ?? 0) > SLOTS
  const room = overflow ? SLOTS - 1 : SLOTS
  const visible = letters.slice(0, room)
  return (
    <section data-zone={zone.id} aria-labelledby={`zone-${zone.id}`} className={`rack ${zone.kind}`}>
      <h2 className="sign" id={`zone-${zone.id}`}><span>{zone.label}</span><b aria-label={total === null ? 'Unknown count' : undefined}>{total ?? '—'}</b></h2>
      <div className="case">
        <div className="slots">{/* Keyed by letter, so a letter in the air keeps its element when a neighbour arrives. */}
          {visible.map((item) => <div key={item.id} className="slot"><Letter item={item} moved={moved} /></div>)}
          {Array.from({ length: room - visible.length }, (_, i) => <div key={`/${i}`} className="slot" />)}
          {overflow && <div key="/more" className="slot"><span className="excess">{total === null ? 'more' : `+${total - visible.length}`}</span></div>}
        </div>
        <div className="badge" aria-hidden="true" />
      </div>
    </section>
  )
}

const signs = { unknown: ['unknown', 'Unknown'], empty: ['empty', 'Empty'], unset: ['unknown', 'State unknown'],
  idle: ['idle', 'Idle'], working: ['working', 'Working'], stuck: ['alert', 'Stuck'] } as const
function Desk({ place, seat, item, moved }: { place: string; seat: State['seats'][string] | undefined; item: Item | undefined; moved: string[] }) {
  const state = seat === undefined ? 'unknown' : seat === null ? 'empty' : seat.state ?? 'unset'
  const [icon, label] = signs[state]
  return (
    <div className="seat" data-state={state} data-place={place}>
      <div className="figure">
        {seat ? <Bird name={seat.agent} state={state} /> : <Perch unknown={state === 'unknown'} />}
        <div className="block" />
        {item && <Letter key={item.id} item={item} moved={moved} />}
      </div>
      <div className="plate">
        <strong>{seat ? seat.agent : seat === null ? `Seat ${place.split('/')[1]}` : '—'}</strong><span><Icon name={icon} size={16} />{label}</span>
      </div>
    </div>
  )
}

const narrow = matchMedia('(max-width: 699px)')
const onNarrow = (change: () => void) => { narrow.addEventListener('change', change); return () => narrow.removeEventListener('change', change) }
type FloorProps = { config: Config | null; state: State | null; moved: string[]; moving: boolean; dim: boolean }
export const Floor = memo(function Floor({ config, state, moved, moving, dim }: FloorProps) {
  const { items, seats, counts } = state ?? { items: [], seats: {}, counts: {} }
  return (
    <main className={dim ? 'quiet' : ''} data-motion={moving ? 'on' : 'off'} style={{ '--period': `${LOOP_MS}ms` } as CSSProperties}>
      <Harbour tall={useSyncExternalStore(onNarrow, () => narrow.matches)} />
      <div className="floor">
        {config?.zones.map((zone) => zone.kind !== 'station'
          ? <Rack key={zone.id} zone={zone} total={counts[zone.id] ?? null} letters={items.filter((i) => i.place === zone.id)} moved={moved} />
          : <section key={zone.id} data-zone={zone.id} aria-labelledby={`zone-${zone.id}`} className={`station ${zone.seats === 1 ? 'solo' : 'crew'}`} style={{ '--seats': zone.seats } as CSSProperties}>
              <h2 className="sign" id={`zone-${zone.id}`}><span>{zone.label}</span></h2>
              <div className="workers">{seatsOf(zone).map((place) =>
                <Desk key={place} place={place} seat={seats[place]} item={items.find((i) => i.place === place)} moved={moved} />)}</div>
            </section>)}
      </div>
    </main>
  )
})
