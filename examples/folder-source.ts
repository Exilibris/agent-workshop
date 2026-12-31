// Connect your own source: folders are places, files are items. `mv` a file and it flies.
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '../demo/server.ts'
import { createHub, type Hub } from '../src/hub.ts'
import type { Config } from '../src/model.ts'

export const config: Config = { title: 'Folders', staleAfterMs: 3000, zones: [
  { kind: 'queue', id: 'inbox', label: 'Inbox' }, { kind: 'station', id: 'desk', label: 'Desks', seats: 2 }, { kind: 'done', id: 'done', label: 'Done' }] }
const places = ['inbox', 'desk/1', 'desk/2', 'done']

export function pass(hub: Hub, root: string) {
  try {
    const items = places.flatMap((place) => readdirSync(join(root, place)).filter((name) => !name.startsWith('.')).map((id) => ({ id, label: id, place })))
    const count = (place: string) => items.filter((item) => item.place === place).length
    // Folders do not know who sits at a desk, so `seats` stays empty and the page says "Unknown".
    hub.publish({ type: 'snapshot', items, seats: {}, counts: { inbox: count('inbox'), done: count('done') } })
  } catch (error) { console.warn(`Nothing published. ${error}`) } // Silence is honest: the scene goes stale.
}
if (import.meta.main) {
  const [root, hub] = [mkdtempSync(join(tmpdir(), 'workshop-')), createHub(config)]
  for (const place of places) mkdirSync(join(root, place), { recursive: true })
  for (const name of ['report', 'invoice', 'letter']) writeFileSync(join(root, 'inbox', name), '')
  setInterval(() => pass(hub, root), 1000)
  console.log(`${(await serve(hub, { port: 4311 })).url}\nTry: mv ${root}/inbox/report ${root}/desk/1/`)
}
