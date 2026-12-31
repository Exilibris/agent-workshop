import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { Crest } from './art/Postal.tsx'
import { control, ended, live, moving, reveal, type View } from './live.ts'
import type { PlayerStatus } from './model.ts'
import { Floor, Icon, type IconName } from './scene.tsx'

function Status({ view }: { view: View }) {
  const [icon, title]: [IconName, string] = view.link === 'lost' ? ['alert', 'Connection lost'] : view.link === 'stale' ? ['time', 'Stale'] : view.link === 'connecting' ? ['time', 'Connecting']
    : view.busy ? ['alert', 'Busy'] : ended(view) ? ['check', 'Ended'] : view.player?.paused ? ['pause', 'Paused'] : ['live', 'Live']
  const detail = view.link !== 'live' ? (view.age === null ? 'No data yet' : `Data is ${view.age} s old`) : view.reduced ? 'Reduced motion' : null
  return <div className={`status ${icon}`}><strong role="status"><Icon name={icon} size={17} />{title}</strong>{detail && <span>{detail}</span>}</div>
}
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
function Controls({ player, blocked, done }: { player: PlayerStatus; blocked: boolean; done: boolean }) {
  const slider = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const action = done ? 'Replay' : player.paused ? 'Play' : 'Pause'
  const t = drag ?? player.positionMs
  useEffect(() => {
    // The DOM "change" event fires on release. Arrow keys fire one each, so they wait for the last.
    const input = slider.current!
    let timer = 0
    const send = () => void control({ seekMs: input.valueAsNumber }).then(() => setDrag(null))
    input.addEventListener('change', () => { clearTimeout(timer); timer = window.setTimeout(send, 150) })
  }, [])
  return (
    <footer><div className="controls">
      <button className="start" disabled={blocked} aria-label={action} onClick={() => control({ paused: action === 'Pause' })}><Icon name={action.toLowerCase() as IconName} size={22} /></button>
      <span>{clock(t)}</span>
      <input ref={slider} type="range" min="0" max={player.durationMs} step="1000" value={t} aria-label="Seek" aria-valuetext={clock(t)} disabled={blocked}
        style={{ '--t': `${(t / player.durationMs) * 100}%` } as CSSProperties} onChange={(e) => setDrag(e.target.valueAsNumber)} />
      <span>{clock(player.durationMs)}</span>
      <button className="speed" disabled={blocked} aria-label={`Speed ${player.speed}×`} aria-pressed={player.speed > 1} onClick={() => control({ speed: player.speed > 1 ? 1 : 8 })}>{player.speed}×</button>
    </div></footer>
  )
}

function Page() {
  const view = useSyncExternalStore(live.subscribe, live.read)
  const { config, state, player, link, arrival } = view
  return (
    <div className="app" data-link={link}>
      <header><h1><Crest />{config?.title ?? 'Agent Workshop'}</h1><Status view={view} /></header>
      <Floor config={config} state={state} moved={view.moved} moving={moving(view)} dim={link !== 'live'} />
      {arrival && link === 'live' && <button className={`arrival ${arrival.above ? 'above' : 'below'}`} onClick={reveal}>
        <Icon name={arrival.above ? 'up' : 'down'} size={18} />{config?.zones.find((zone) => zone.id === arrival.to.split('/')[0])?.label}
      </button>}
      {player && link !== 'connecting' && <Controls player={player} blocked={link !== 'live'} done={ended(view)} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
