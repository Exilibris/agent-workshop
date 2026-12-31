import type { IncomingMessage, ServerResponse } from 'node:http'
import { isDeepStrictEqual } from 'node:util'
import { Config, Message, apply, type Frame, type PlayerStatus, type State } from './model.ts'

export const LIMITS = { streamsPerAddress: 5, requestsPerMinute: 60, messageBytes: 64 * 1024 }
const WINDOW_MS = 60_000
const STREAM_RETRY_S = 10 // Nobody knows when a stream will free up: a polite guess.
/** Holds the last confirmed state and passes on what the source says. It never speaks for the source. */
export function createHub(rawConfig: Config) {
  const config = Config.parse(rawConfig)
  let [state, player, publishedAt] = [null as State | null, null as PlayerStatus | null, 0]
  const clients = new Map<ServerResponse, string>()
  const windows = new Map<string, { startedAt: number; requests: number }>()

  function send(client: ServerResponse, message: Frame['message']) {
    const frame: Frame = { ageMs: state && Math.round(performance.now() - publishedAt), message }
    if (client.writableLength > LIMITS.messageBytes) client.destroy() // It gets a fresh snapshot when it returns.
    else client.write(`data: ${JSON.stringify(frame)}\n\n`)
  }
  const broadcast = (message: Frame['message']) => clients.forEach((_, client) => send(client, message))
  function limitSize(message: Message) {
    const bytes = Buffer.byteLength(JSON.stringify(message))
    if (bytes > LIMITS.messageBytes) throw new Error(`message: ${message.type} has ${bytes} bytes, the limit is ${LIMITS.messageBytes}`)
  }
  /** Throws, naming the field, and keeps the old state if the message does not fit it. */
  function publish(raw: Message) {
    const message = Message.parse(raw)
    limitSize(message)
    const next = apply(config, state, message).state
    limitSize({ type: 'snapshot', ...next })
    const unchanged = message.type === 'snapshot' && isDeepStrictEqual(next, state)
    state = next
    publishedAt = performance.now()
    broadcast(unchanged ? { type: 'same' } : message)
  }
  const refuse = (res: ServerResponse, seconds: number) => void res.writeHead(429, { 'retry-after': String(Math.ceil(seconds)) }).end()
  /** One budget per remote address for every endpoint. Returns false if it already answered 429. */
  function admit(req: IncomingMessage, res: ServerResponse) {
    const address = req.socket.remoteAddress ?? ''
    const current = windows.get(address) ?? { startedAt: performance.now(), requests: 0 }
    if (!windows.has(address)) setTimeout(() => windows.delete(address), WINDOW_MS).unref()
    windows.set(address, current)
    const admitted = ++current.requests <= LIMITS.requestsPerMinute
    if (!admitted) refuse(res, Math.max(1, (current.startedAt + WINDOW_MS - performance.now()) / 1000))
    return admitted
  }
  function stream(req: IncomingMessage, res: ServerResponse) {
    if (!admit(req, res)) return
    const address = req.socket.remoteAddress ?? ''
    if ([...clients.values()].filter((a) => a === address).length >= LIMITS.streamsPerAddress) return refuse(res, STREAM_RETRY_S)
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
    clients.set(res, address)
    res.on('close', () => clients.delete(res))
    send(res, { type: 'config', config })
    if (state) send(res, { type: 'snapshot', ...state })
    if (player) send(res, player)
  }
  /** Playback controls, for a source that has them. They say nothing about the scene. */
  const showPlayer = (status: PlayerStatus) => broadcast(player = status)
  return { publish, showPlayer, admit, stream, state: () => state, streams: () => clients.size }
}
export type Hub = ReturnType<typeof createHub>
