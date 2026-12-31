import { expect, test as base, type Page } from '@playwright/test'
import { createPlayer, fold } from '../demo/player.ts'
import { config as shift, serve, tape } from '../demo/server.ts'
import { LIMITS, createHub } from '../src/hub.ts'
import type { Config, Message } from '../src/model.ts'

const second: Config = { title: 'Second', staleAfterMs: 700, zones: [
  { kind: 'queue', id: 'in', label: 'Orders' }, { kind: 'station', id: 'desk', label: 'Oven', seats: 3 }, { kind: 'done', id: 'out', label: 'Served' }] }
const snapshot = { type: 'snapshot' as const, items: [{ id: 'a', label: 'A', place: 'in' }], counts: { in: 1, out: 0 },
  seats: { 'desk/1': { agent: 'Ada', state: 'working' as const }, 'desk/2': null } }
const move = (from: string, to: string): Message => ({ type: 'move', id: 'a', from, to })
/** The demo as shipped, and a hub of our own whose source says "same" while `beats` is on. */
async function start(page: Page, config: Config) {
  await watch(page)
  const [hub, source] = [createHub(config), { beats: true }]
  const player = createPlayer(tape, shift, config === shift ? hub : createHub(shift))
  const { url, close } = await serve(hub, config === shift ? { player } : {})
  const beat = () => { if (source.beats && hub.state()) hub.publish({ type: 'same' }) }
  const timer = setInterval(config === shift ? player.tick : beat, 25)
  const open = async () => { hub.publish(snapshot); await page.goto(url); await expect(status(page)).toContainText('Live') }
  return { hub, player, source, url, open, stop: async () => { clearInterval(timer); await close() } }
}
type Stage = Awaited<ReturnType<typeof start>>
const stage = (config: Config) => async ({ page }: { page: Page }, use: (stage: Stage) => Promise<void>) => { const s = await start(page, config); await use(s); await s.stop() }
const test = base.extend<{ demo: Stage; own: Stage }>({ demo: stage(shift), own: stage(second) })
/** Logs every flight the page starts and, on every frame, every running animation that nobody can account for. */
const watch = (page: Page) => page.addInitScript(() => {
  const log = Object.assign(window, { log: { flights: [] as string[], strays: [] as string[], loops: 0 } }).log
  const animate = Element.prototype.animate
  Element.prototype.animate = function (frames, options) {
    const { place, zone } = this.closest<HTMLElement>('[data-place], [data-zone]')!.dataset
    log.flights.push(`${(options as KeyframeAnimationOptions).id} ${place ?? zone}`)
    const slow = zone === 'out' ? { duration: 60_000 } : {} // Still in the air when the news stops.
    return animate.call(this, frames, { ...(options as KeyframeAnimationOptions), ...slow })
  }
  requestAnimationFrame(function sample() {
    for (const a of document.getAnimations().filter((a) => a.playState === 'running')) {
      if (!a.id && (a.effect as KeyframeEffect).target?.closest('[data-state="working"]')) log.loops++
      else if (!log.flights.some((flight) => flight.startsWith(`${a.id} `))) log.strays.push(a.id || 'unknown')
    }
    requestAnimationFrame(sample)
  })
})
const log = (page: Page) => page.evaluate(() => (window as unknown as { log: { flights: string[]; strays: string[]; loops: number } }).log)
const running = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.id))
const counts = (page: Page) => page.locator('.sign b')
const status = (page: Page) => page.locator('.status')
const letter = (page: Page, place: string) => page.locator(`:is([data-place="${place}"], [data-zone="${place}"]) [data-item="a"]`)
test('a second config draws its own zones; unknown is a dash and zero is zero', async ({ page, own: { hub, url } }) => {
  await page.goto(url)
  await expect(status(page)).toContainText('No data yet')
  await expect(counts(page)).toHaveText(['—', '—'])
  hub.publish({ ...snapshot, counts: { out: 0 } })
  await expect(counts(page)).toHaveText(['—', '0'])
  await expect(page.locator('.sign span, .plate span')).toHaveText(['Orders', 'Oven', 'Working', 'Empty', 'Unknown', 'Served'])
  await expect(page.locator('footer')).toHaveCount(0)
  hub.publish({ type: 'count', counts: { in: 1 } })
  await expect(counts(page)).toHaveText(['1', '0'])
  hub.publish(move('in', 'out'))
  await expect(counts(page)).toHaveText(['—', '—'])
})
test('one flight per confirmed move, none for news, cuts and gaps', async ({ page, own: { hub, source, open } }) => {
  await open()
  hub.publish({ type: 'add', item: { id: 'b', label: 'B', place: 'out' } })
  hub.publish(move('in', 'desk/2'))
  hub.publish(move('desk/2', 'out'))
  await expect(letter(page, 'out')).toBeVisible()
  expect((await log(page)).flights).toEqual(['flight:a desk/2', 'flight:a out'])
  hub.publish({ ...snapshot, cut: true })
  await expect(letter(page, 'in')).toBeVisible()
  expect(await running(page)).not.toContain('flight:a')
  source.beats = false
  await expect(status(page)).toContainText('Stale')
  hub.publish(move('in', 'desk/2'))
  await expect(letter(page, 'desk/2')).toBeVisible()
  expect((await log(page)).flights).toHaveLength(2)
})
for (const loss of ['Connection lost', 'Stale']) test(`${loss} in mid-flight: everything stops, the age grows`, async ({ page, own: { hub, source, open, stop } }) => {
  await open()
  source.beats = false
  hub.publish(move('in', 'out'))
  await expect.poll(() => running(page)).toContain('flight:a')
  if (loss !== 'Stale') await stop()
  await expect(status(page)).toContainText(loss)
  expect(await running(page)).toEqual([])
  const [there, slot] = [(await letter(page, 'out').boundingBox())!, (await page.locator('.done .slot').first().boundingBox())!]
  expect(there.x > slot.x && there.x + there.width < slot.x + slot.width).toBe(true)
  for (const age of [2, 3]) await expect(status(page)).toContainText(`Data is ${age} s old`)
  if (loss !== 'Stale') return
  await page.reload() // A late page shows the age of the source, not of its own connection.
  await expect(status(page)).toHaveText(/StaleData is [3-9] s old/)
  expect((await log(page)).loops).toBe(0)
})
test('the whole shift on two screens: every movement is a recorded move or a working seat', async ({ page, browser, demo: { player, url } }) => {
  const other = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await watch(other)
  for (const p of [page, other]) { await p.goto(url); await expect(status(p)).toContainText('Live') }
  player.control({ speed: 8, seekMs: 0 })
  for (const p of [page, other]) {
    await expect(status(p)).toContainText('Ended', { timeout: 40_000 })
    const { flights, strays, loops } = await log(p)
    expect(flights).toEqual(tape.flatMap(({ message: m }) => (m.type === 'move' ? [`flight:${m.id} ${m.to}`] : [])))
    expect([strays, await running(p), loops > 100]).toEqual([[], [], true])
  }
})
for (const width of [390, 1440]) test(`${width} px: fits, works by keyboard, seeks without flights`, async ({ page, demo: { player, url } }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text())).on('pageerror', (e) => errors.push(`${e}`))
  await page.setViewportSize({ width, height: 844 })
  await page.goto(url)
  await expect(page.getByLabel('Pause')).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const press = async (name: string, ...keys: string[]) => {
    while (!(await page.getByLabel(name).evaluate((e) => e === document.activeElement))) await page.keyboard.press('Tab')
    await expect(page.getByLabel(name)).toHaveCSS('outline-style', 'solid')
    for (const key of keys) await page.keyboard.press(key)
  }
  await press('Pause', 'Enter')
  await expect(status(page)).toContainText('Paused')
  const { flights } = await log(page)
  await press('Seek', 'End', 'ArrowLeft')
  await expect(counts(page)).toHaveText(Object.values(fold(shift, tape, 179_000)!.counts).map(String))
  await press('Seek', 'Home')
  await expect(counts(page)).toHaveText(['9', '1'])
  await page.waitForTimeout(1200)
  expect([player.status().positionMs, (await log(page)).flights], 'pause holds, seek does not fly').toEqual([0, flights])
  await press('Speed 1×', 'Space')
  await expect(page.getByLabel('Speed 8×')).toBeVisible()
  expect(errors).toEqual([])
})
test('reduced motion: nothing moves, the moved letter is marked instead', async ({ page, demo: { url } }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(url)
  await expect(page.locator('[data-moved]')).toHaveAttribute('data-item', 'm2')
  expect(await log(page)).toEqual({ flights: [], strays: [], loops: 0 })
})
test('a refused control says Busy and keeps the confirmed position; a bad body gets 400', async ({ page, request, demo: { player, url } }) => {
  await page.goto(url)
  const post = async (data: unknown) => (await request.post(`${url}/control`, { data })).status()
  for (const data of [{ speed: 3 }, { seekMs: -1 }, 'nonsense']) expect(await post(data)).toBe(400)
  await Promise.all(Array.from({ length: LIMITS.requestsPerMinute }, () => post({})))
  await page.getByLabel('Seek').press('End')
  await expect(status(page)).toContainText('Busy')
  await expect.poll(async () => Number(await page.getByLabel('Seek').inputValue()) + player.status().positionMs).toBeLessThan(40_000)
})
