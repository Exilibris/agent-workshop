import { Frame } from './model.ts'

export const BACKOFF = { firstMs: 1000, maxMs: 30_000 }
export type Link = 'connecting' | 'live' | 'stale' | 'lost'

/** `Retry-After` in milliseconds: seconds or a date, 0 if absent. */
export function retryAfter({ headers }: Response) {
  const value = headers.get('retry-after') ?? ''
  return Math.max(0, Number(value) * 1000 || Date.parse(value) - Date.now() || 0)
}

/** `EventSource` hides the status code and `Retry-After`, so this reads the stream itself. */
export async function* frames(body: ReadableStream<Uint8Array<ArrayBuffer>>) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let events = ['']
  for (let chunk; !(chunk = await reader.read()).done;) {
    events = (events[0] + chunk.value).split('\n\n')
    while (events.length > 1) yield Frame.parse(JSON.parse(events.shift()!.replace(/^data: /, '')))
  }
}

type Listener = { receive: (message: Frame['message'], gap: boolean) => void; status: (link: Link, ageMs: number | null) => void }
/** Keeps one stream open and always knows how old the data is. Returns a function that stops it.
 *  `gap`: the scene was not live just before this message, so nothing may fly because of it. */
export function connect(url: string, { receive, status }: Listener) {
  let [open, confirmed, stopped] = [false, false, false] // `confirmed`: this connection has delivered a snapshot.
  let [staleAfterMs, attempt] = [Infinity, new AbortController()]
  let last: { ageMs: number; at: number } | null = null
  const age = () => last && last.ageMs + performance.now() - last.at
  const link = (): Link => (!open && last ? 'lost' : !confirmed ? 'connecting' : age()! > staleAfterMs ? 'stale' : 'live')
  const report = () => status(link(), age())
  const clock = setInterval(report, 100)
  async function read(response: Response) {
    for await (const { ageMs, message } of frames(response.body!)) {
      const at = performance.now()
      receive(message, link() !== 'live') // If it throws, the frame does not count as confirmed data.
      if (message.type === 'config') staleAfterMs = message.config.staleAfterMs
      confirmed ||= message.type === 'snapshot'
      if (confirmed && ageMs !== null) last = { ageMs, at }
      report()
    }
  }
  async function run() {
    for (let failures = 0; !stopped; failures++) {
      let wait = 0
      attempt = new AbortController()
      try {
        const response = await fetch(url, { cache: 'no-store', signal: attempt.signal })
        open = response.ok
        if (open) await read(response)
        else wait = retryAfter(response)
      } catch (error) { // A dropped stream, a frame that does not parse or a message that does not fit: start over.
        if (!stopped) console.warn(`Reconnecting. ${error}`)
      }
      attempt.abort()
      if (confirmed) failures = 0
      open = confirmed = false
      if (!stopped) report()
      await new Promise((resolve) => setTimeout(resolve, Math.max(wait, Math.min(BACKOFF.maxMs, BACKOFF.firstMs * 2 ** failures))))
    }
  }
  void run()
  return () => { stopped = true; attempt.abort(); clearInterval(clock) }
}
