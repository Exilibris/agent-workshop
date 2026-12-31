# Agent Workshop

A small React scene of agents at work: queues, seats, finished items, fed by a server over SSE. Birds sort the mail, letters fly from the inbox to a desk to the outgoing rack. The one hard idea is **honest motion**: every movement on the screen traces back to a fact in the data. When the data stops, so does the scene, and it says how old its last fact is.

![A harbour post office: birds stamp letters at their desks, one letter flies from a desk to the outgoing rack](docs/scene.png)

```mermaid
flowchart LR
  source["source<br/>player, folder, yours"] -->|"publish()"| hub["hub<br/>validates, keeps the last state"]
  hub -->|SSE| client["connect<br/>age, gaps, reconnect"]
  client --> apply["apply()<br/>next state + flights"]
  apply --> scene["React scene"]
```

## Run it

Node 24.2 or newer. No key, no account.

```bash
npm install
npm run demo      # http://127.0.0.1:4310, an invented three-minute shift
npm run example   # http://127.0.0.1:4311, a folder on your disk: mv a file and it flies
```

In the demo, press 8× or drag the slider. At 0:27 the Inbox count is unknown and shows a dash, at 0:50 a bird is stuck, at 1:30 the state of one bird is unknown. Then stop the server and watch the page: the letters settle, the scene dims, the age grows.

```bash
npm test                                              # Node: contract, hub, player, folder
npx playwright install chromium && npm run test:browser
npm run typecheck
```

## The rules

1. An item flies from A to B only if the previous state had it at A and the message puts it at B. New items appear in place, vanished ones disappear.
2. Nothing flies on the first message after connecting, after a stale period, on a cut (seek, restart) or in a hidden tab.
3. If the stream closes or the source falls silent, motion stops at once. Flights settle at their confirmed destination, because no data confirms a place in mid-air.
4. A bird stamps only while its seat is reported as `working`. The sea, the clouds and the lighthouse never move.
5. One message is one React commit, so A→B→C is never drawn as A→C.
6. With `prefers-reduced-motion` nothing moves. The last moved letter gets a ring instead.

`apply(config, state, message)` in `src/model.ts` is a pure function used by both the hub and the browser. Nothing else can produce a flight.

## The contract

You describe the floor as a list of zones: `queue`, `station` with seats, `done`. A place is a string, `inbox` or `desk/2`. The page has no other knowledge of your world.

| Message | Fields | Meaning |
|---|---|---|
| `snapshot` | `items, seats, counts, cut?` | the whole truth now; `cut` means it does not continue the previous state |
| `move` | `id, from, to, counts?` | a listed item changed place |
| `add`, `remove` | `item, counts?` and `id, from, counts?` | an item came into view or left it |
| `seat` | `place, seat` | `null` for empty, or `{ agent, state }` |
| `count` | `counts` | new totals |
| `same` | | the source checked, nothing changed |

**Unknown is a value.** A count that is `null` or missing shows `—`, a real zero shows `0`. A missing seat is dimmed and says "Unknown", an empty one says "Empty". Counts come only from the source: after a move, the counts it touched are unknown until the source sends new ones.

**Bad messages are rejected whole.** An unknown place, a wrong `from`, two items in one seat, a count below the number of listed items: `publish()` throws, names the field and keeps the old state.

On the wire each frame is `{ ageMs, message }`, where `ageMs` is the time since the source last published. A page that opens late sees the age of the data, not the age of its own connection. The hub sends no heartbeat, because an open socket does not prove fresh data. Besides the messages above there are two frames: `config`, always first, and `player`, sent only by a source with playback controls.

## Connect your own source

```ts
const hub = createHub(config)
hub.publish({ type: 'snapshot', items, seats, counts })
await serve(hub)
```

[`examples/folder-source.ts`](examples/folder-source.ts) does it in under 30 lines. If you only have snapshots, that is enough: `apply` finds what moved. Publish something at least every `staleAfterMs`, `same` if nothing changed. If your source fails, publish nothing.

## Limits

| What | Value |
|---|---|
| Open streams per address | 5; the sixth gets 429 with `Retry-After` |
| Requests per address, both endpoints together | 60 a minute, then 429 with `Retry-After` |
| Largest message, and largest state | 64 KB |
| Reconnect | after 1 s, doubling to 30 s, never before `Retry-After` |
| Source speaks every, stale after | 1 s, 3 s |

A reader that does not keep up is disconnected and gets a fresh snapshot when it returns. An idle page receives one small frame a second, about 4 MB a day.

## Decisions and what they cost

- **`fetch` streaming, not `EventSource`.** `EventSource` hides the status code and `Retry-After` and reconnects on its own terms. Cost: a ten-line parser.
- **A full snapshot on reconnect, no history.** Moves during a gap are not shown.
- **Letters behind "+N" are not drawn.** If several items land in a full rack at once, those behind the number arrive without a flight.
- **No animation or state library.** The Web Animations API and one store are enough. Cost: the flight path is hand-written.
- **All tabs share one playback.** The player is a source like any other, so pausing in one tab pauses it everywhere.
- **Vite serves the page in the demo too.** That keeps it one command. Build the page yourself if you deploy it.

## Prior art

Checked on 2026-12-31, READMEs and project pages only. I did not run these projects or read their code.

- [Pixel Agents](https://github.com/pablodelucca/pixel-agents): an animated office for Claude Code, as a VS Code extension or a local web page. Fed by hooks, with transcripts as the fallback.
- [Claude Office](https://github.com/paulrobello/claude-office): an office with a boss, employees and many live displays, over WebSocket.
- [Agent Flow](https://github.com/patoles/agent-flow): an interactive graph of agent runs. It can replay a JSONL log and has an SSE relay.
- [pixtuoid](https://github.com/IvanWng97/pixtuoid): a pixel-art office that lives in the terminal.
- [Star Office UI](https://github.com/ringhyacinth/Star-Office-UI): a status board where any script can push a state. Its changelog says a stale state goes back to idle by itself. Here it stays visibly stale.
- [OpenClaw Office](https://github.com/WW-AI-Lab/openclaw-office) and [Open Office](https://github.com/longyangxi/bit-office): offices that are also a console for running the agents.
- [Motion](https://motion.dev/docs/react-layout-animations) and [AutoAnimate](https://github.com/formkit/auto-animate) animate layout changes for you. Here a layout change is not enough, a letter also needs a confirmed origin.
- [Animated Transitions in Statistical Data Graphics](https://idl.uw.edu/papers/animated-transitions) (Heer and Robertson, 2007) studies when animated transitions help people follow data.

If you want to watch your coding agents today, take one of the first five: they are richer and ready to use. This is a teaching example with a contract that does not care about the source, and tests for when *not* to move.

## What it does not prove

- **That the source tells the truth.** The scene is as honest as its messages. If a source says `working`, the bird works.
- **The delay on the way.** The age starts when the hub sends a frame. Time spent in a slow network is not measured.
- **Anything about a public server.** The hub has no sign-in and listens on 127.0.0.1. On a network it needs authentication, and behind a proxy all visitors share one address and one budget.
- **Other browsers.** The browser tests run in Chromium only.
- **Large floors.** The scene is meant for a handful of zones, not for thousands of items.

The shift, the names and the letters are invented. The drawings are original and made for this example. MIT license.
