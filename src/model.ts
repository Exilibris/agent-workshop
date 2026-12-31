import { z } from 'zod'

const text = z.string().min(1)
/** Zone ids and places share one namespace: `inbox` is a zone, `desk/2` is seat 2 of `desk`. */
const zone = { id: z.string().regex(/^[^/]+$/, 'zone id must be non-empty and contain no "/"'), label: text }
const Counts = z.record(text, z.number().int().nonnegative().nullable())
/** `null` = known to be empty. A place that is missing from `seats` is unknown. */
const Seat = z.strictObject({ agent: text, state: z.enum(['working', 'idle', 'stuck']).nullable() }).nullable()
const Item = z.strictObject({ id: text, label: text, place: text })
const Snapshot = z.strictObject({ type: z.literal('snapshot'), items: z.array(Item), seats: z.record(text, Seat), counts: Counts, cut: z.boolean().optional() })
const Zone = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(['queue', 'done']), ...zone }),
  z.strictObject({ kind: z.literal('station'), ...zone, seats: z.number().int().positive() }),
])
const unique = (zones: Zone[]) => new Set(zones.map((z) => z.id)).size === zones.length
export const Config = z.strictObject({ title: text, staleAfterMs: z.number().positive(), zones: z.array(Zone).min(1).refine(unique, 'duplicate zone id') })
export const Message = z.discriminatedUnion('type', [
  Snapshot,
  z.strictObject({ type: z.literal('move'), id: text, from: text, to: text, counts: Counts.optional() }),
  z.strictObject({ type: z.literal('add'), item: Item, counts: Counts.optional() }),
  z.strictObject({ type: z.literal('remove'), id: text, from: text, counts: Counts.optional() }),
  z.strictObject({ type: z.literal('seat'), place: text, seat: Seat }),
  z.strictObject({ type: z.literal('count'), counts: Counts }),
  z.strictObject({ type: z.literal('same') }),
])
const PlayerStatus = z.strictObject({ type: z.literal('player'), positionMs: z.number(), durationMs: z.number(), speed: z.number(), paused: z.boolean() })
/** One SSE frame. `ageMs` is the time since the source last published, `null` before it ever did. */
const Payload = z.union([Message, PlayerStatus, z.strictObject({ type: z.literal('config'), config: Config })])
export const Frame = z.strictObject({ ageMs: z.number().nonnegative().nullable(), message: Payload })

type Zone = z.infer<typeof Zone>
export type Config = z.infer<typeof Config>
export type Message = z.infer<typeof Message>
export type PlayerStatus = z.infer<typeof PlayerStatus>
export type Frame = z.infer<typeof Frame>
export type State = Omit<z.infer<typeof Snapshot>, 'type' | 'cut'>
export type Item = State['items'][number]
export type Flight = { id: string; from: string; to: string }

export const seatsOf = (zone: Zone) => (zone.kind === 'station' ? Array.from({ length: zone.seats }, (_, i) => `${zone.id}/${i + 1}`) : [])

function check(config: Config, { items, seats, counts }: State) {
  const known = config.zones.flatMap(seatsOf)
  const racks = config.zones.filter((zone) => zone.kind !== 'station').map((zone) => zone.id)
  const listed = Map.groupBy(items, (item) => item.place)
  for (const [id, same] of Map.groupBy(items, (item) => item.id)) if (same.length > 1) throw new Error(`id: item ${id} is listed twice`)
  for (const [place, here] of listed) {
    if (!known.includes(place) && !racks.includes(place)) throw new Error(`place: item ${here[0]!.id} is at unknown place ${place}`)
    if (known.includes(place) && here.length > 1) throw new Error(`place: two items in ${place}`)
  }
  for (const place of Object.keys(seats)) if (!known.includes(place)) throw new Error(`seats: unknown seat ${place}`)
  for (const [id, count] of Object.entries(counts)) {
    if (!racks.includes(id)) throw new Error(`counts: ${id} is not a queue or done zone`)
    const least = listed.get(id)?.length ?? 0
    if (count !== null && count < least) throw new Error(`counts: ${id} is ${count} but lists ${least} items`)
  }
}

/** The only place where state changes and the only source of flights. Throws instead of repairing. */
export function apply(config: Config, state: State | null, message: Message): { state: State; flights: Flight[] } {
  if (!state && message.type !== 'snapshot') throw new Error(`type: ${message.type} came before the first snapshot`)
  if (state && message.type === 'same') return { state, flights: [] }
  const before = new Map(state?.items.map((item) => [item.id, item]))
  let { items, seats, counts } = message.type === 'snapshot' ? message : state!
  if (message.type !== 'snapshot') {
    const leaving = 'from' in message ? before.get(message.id) : null
    if (leaving === undefined) throw new Error('id: unknown item ' + ('id' in message && message.id))
    if ('from' in message && leaving?.place !== message.from) throw new Error(`from: item ${message.id} is at ${leaving?.place}, not ${message.from}`)
    const arriving = message.type === 'add' ? message.item : message.type === 'move' ? { ...leaving!, place: message.to } : null
    if (leaving && leaving.place === arriving?.place) throw new Error(`to: item ${leaving.id} is already at ${leaving.place}`)
    if (leaving || arriving) items = [...(arriving ? [arriving] : []), ...items.filter((item) => item !== leaving)]
    if (message.type === 'seat') seats = { ...seats, [message.place]: message.seat }
    // A touched count is unknown until the source says otherwise. It is never computed here.
    const touched = [leaving?.place, arriving?.place].filter((place) => place && !place.includes('/'))
    counts = { ...counts, ...Object.fromEntries(touched.map((place) => [place, null])), ...('counts' in message ? message.counts : {}) }
  } else if (state && !message.cut) {
    // Listing order means nothing, so items that stayed keep their slots and arrivals go first.
    const rank = new Map(state.items.map((item, i) => [`${item.id} ${item.place}`, i]))
    const slot = (item: Item) => rank.get(`${item.id} ${item.place}`) ?? -1
    items = items.toSorted((a, b) => slot(a) - slot(b))
  }
  check(config, { items, seats, counts })
  const cut = message.type === 'snapshot' && message.cut
  const moved = cut ? [] : items.filter(({ id, place }) => before.has(id) && before.get(id)!.place !== place)
  return { state: { items, seats, counts }, flights: moved.map(({ id, place }) => ({ id, from: before.get(id)!.place, to: place })) }
}
