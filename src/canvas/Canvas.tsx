import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  Copy,
  FastForward,
  Info,
  Lightbulb,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  StepBack,
  StepForward,
  Timer,
} from 'lucide-react'
import { Modal } from '../Details'
import { Lane } from './Routes'
import {
  at,
  firstClear,
  link,
  original,
  readLink,
  replay,
  saleEnd,
  seconds,
  trace,
  type Side,
  type Design,
} from './replay'

const sides: Side[] = ['A', 'B']
const percent = (p: number) => ({
  background:
    'linear-gradient(to right,var(--accent) ' +
    p +
    '%,var(--rail) ' +
    p +
    '%) center/100% 5px no-repeat',
})
const traceOptions = Array.from({ length: 100 }, (_, i) => (
  <option key={i} value={i + 1}>
    Search #{i + 1}
  </option>
))

function Switch({ name, enabled, change }: { name: string; enabled: boolean; change: () => void }) {
  return (
    <button className="designToggle" role="switch" aria-checked={enabled} onClick={change}>
      {name}
      <i />
    </button>
  )
}

export function Canvas({ guide, blocked }: { guide: () => void; blocked: boolean }) {
  const [start] = useState(() => readLink(location.hash))
  const [design, setDesign] = useState(start.design)
  const [id, select] = useState(start.id)
  const [tick, move] = useState(start.tick)
  const [speed, setSpeed] = useState(0.25)
  const [until, playTo] = useState<number | null>(null)
  const [view, setView] = useState<Side>('A')
  const [details, show] = useState<{ title: string; body: string } | null>(null)
  const [queue, openQueue] = useState<Side | null>(null)
  const [sharing, share] = useState(false)
  const [copied, setCopied] = useState('Copy link')
  const sim = useMemo(() => replay(design), [design])
  const minHits = useMemo(
    () => firstClear(design),
    [design.capacity, design.replica, design.outage, design.burst],
  )
  const playing = until !== null && tick < until && !blocked
  const arrivals = sim.A.requests[id - 1].arrival
  const finishOrder = [...sides].sort(
    (a, b) => sim[a].requests[id - 1].finish - sim[b].requests[id - 1].finish,
  )
  const aWaiting = at(sim.A, saleEnd).waiting.length
  const bWaiting = at(sim.B, saleEnd).waiting.length
  const url = location.origin + location.pathname + link(design, tick, id)
  useEffect(() => {
    if (blocked || until === tick) {
      playTo(null)
      return
    }
    if (!playing) return
    const timeout = setTimeout(() => move(tick + 1), 100 / speed)
    return () => clearTimeout(timeout)
  }, [playing, tick, speed, until, blocked])
  function seek(target: number) {
    playTo(null)
    move(Math.max(0, Math.min(sim.end, target)))
  }
  function change(patch: Partial<Design>) {
    playTo(null)
    setDesign({ ...design, ...patch })
    move(Math.min(tick, saleEnd))
  }
  function reset() {
    change(original)
    select(87)
    move(saleEnd)
    setView('A')
    setSpeed(0.25)
  }
  function pick(next: number) {
    playTo(null)
    select(next)
  }
  function inspectQueue(side: Side) {
    playTo(null)
    openQueue(side)
  }
  function inspect(title: string, body: string) {
    playTo(null)
    show({ title, body })
  }
  function toggle() {
    if (playing) {
      playTo(null)
      return
    }
    if (tick === saleEnd || tick === sim.end) move(0)
    playTo(tick > saleEnd && tick < sim.end ? sim.end : saleEnd)
  }
  const nextAction = playing ? 'Pause' : tick === saleEnd || tick === sim.end ? 'Replay' : 'Play'
  const nextHit = design.cache && design.hits === minHits ? 0 : minHits
  return (
    <main className="wrap canvasPage" id="canvas">
      <div className="intro">
        <div>
          <div className="title">
            <h1>Flash sale replay</h1>
            <button className="badge" onClick={guide}>
              Simulated <Info />
            </button>
          </div>
          <p>Follow the same 100 searches through two store designs.</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={reset}>
            <RotateCcw />
            Reset
          </button>
          <button
            className="btn"
            onClick={() => {
              playTo(null)
              setCopied('Copy link')
              share(true)
            }}
          >
            <Share2 />
            Share moment
          </button>
        </div>
      </div>
      <div
        className={'studio show' + view + (playing ? ' running' : '')}
        style={{ '--beat': 100 / speed + 'ms' } as CSSProperties}
      >
        <div className="board">
          <div className="scenario">
            <div className="arrivalOptions" role="group" aria-label="Search arrivals">
              <button onClick={() => change({ burst: false })} aria-pressed={!design.burst}>
                <Activity />
                Steady
              </button>
              <button onClick={() => change({ burst: true })} aria-pressed={design.burst}>
                Late burst
              </button>
            </div>
            <label>
              Per reader{' '}
              <select
                aria-label="Database capacity per reader"
                value={design.capacity}
                onChange={(e) => change({ capacity: Number(e.target.value) })}
              >
                {Array.from({ length: 15 }, (_, i) => (
                  <option key={i} value={(i + 2) * 10}>
                    {(i + 2) * 10} reads/s
                  </option>
                ))}
              </select>
            </label>
            <button
              className="outage"
              aria-pressed={design.outage}
              onClick={() => change({ outage: !design.outage })}
              title="Pause all database readers from 0.4 to 0.7 s"
            >
              <CirclePause />
              0.3 s outage
            </button>
          </div>
          <div className="laneSwitch">
            {sides.map((side) => (
              <button key={side} aria-pressed={view === side} onClick={() => setView(side)}>
                {side} · {at(sim[side], tick).waiting.length} waiting
              </button>
            ))}
          </div>
          {sides.map((side) => (
            <Lane
              key={side}
              side={side}
              route={sim[side]}
              {...{ design, tick, id, inspect, pick, inspectQueue }}
            />
          ))}
        </div>
        <aside className="tools">
          <section className="inspector">
            <div className="eyebrow">
              <ListOrdered />
              Follow a request
            </div>
            <div className="pickRequest">
              <select
                value={id}
                onChange={(e) => pick(Number(e.target.value))}
                aria-label="Search to follow"
              >
                {traceOptions}
              </select>
              <button
                className="icon"
                aria-label="Previous search"
                disabled={id === 1}
                onClick={() => pick(id - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="icon"
                aria-label="Next search"
                disabled={id === 100}
                onClick={() => pick(id + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            <button
              className="jumpArrival"
              onClick={() => seek(arrivals + 1)}
              title="Show the end of this search’s first step"
            >
              <Timer />
              Arrival · {seconds(arrivals)} <ArrowRight />
            </button>
            {sides.map((side) => {
              const result = trace(sim[side], id, tick)
              return (
                <div className={'trace ' + result.state} key={side}>
                  <strong>
                    <span>{side}</span>
                    {result.label}
                  </strong>
                  <p>{result.detail}</p>
                </div>
              )
            })}
          </section>
          <section className="designTools">
            <div className="eyebrow">
              <SlidersHorizontal />
              Edit route B
            </div>
            <Switch
              name="Price cache"
              enabled={design.cache}
              change={() => change({ cache: !design.cache })}
            />
            {design.cache && (
              <div className="hitControl">
                <label htmlFor="canvasHits">
                  Cache hit rate <output htmlFor="canvasHits">{design.hits}%</output>
                </label>
                <input
                  type="range"
                  id="canvasHits"
                  min="0"
                  max="100"
                  step="1"
                  value={design.hits}
                  aria-valuetext={design.hits + '%'}
                  style={percent(design.hits)}
                  onChange={(e) => change({ hits: e.target.valueAsNumber })}
                />
              </div>
            )}
            <Switch
              name="Second reader"
              enabled={design.replica}
              change={() => change({ replica: !design.replica })}
            />
          </section>
        </aside>
        <section className="transport" aria-label="Playback">
          <div className="playerControls">
            <button className="btn primary" onClick={toggle}>
              {playing ? <Pause /> : <Play />}
              {nextAction}
            </button>
            <button
              className="icon"
              aria-label="Step back"
              disabled={tick === 0}
              onClick={() => seek(tick - 1)}
            >
              <StepBack />
            </button>
            <button
              className="icon"
              aria-label="Step forward"
              disabled={tick === sim.end}
              onClick={() => seek(tick + 1)}
            >
              <StepForward />
            </button>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {[0.25, 0.5, 1, 2].map((value) => (
                <option key={value} value={value}>
                  {value}×
                </option>
              ))}
            </select>
          </div>
          <div className="scrub">
            <input
              type="range"
              aria-label="Replay time"
              aria-valuetext={seconds(tick)}
              min="0"
              max={sim.end}
              value={tick}
              style={percent((100 * tick) / sim.end)}
              onChange={(e) => seek(e.target.valueAsNumber)}
            />
            <div className="clockLabels">
              <span>0 s</span>
              <button
                style={{ left: Math.min(94, (100 * saleEnd) / sim.end) + '%' }}
                onClick={() => seek(saleEnd)}
              >
                Sale ends
              </button>
              {sim.end > saleEnd + 2 && <span>{seconds(sim.end)}</span>}
            </div>
          </div>
          <div className="clock">
            <output>{seconds(tick)}</output>
            {sim.end > saleEnd && tick >= saleEnd && tick < sim.end ? (
              <button onClick={() => playTo(sim.end)} disabled={playing}>
                Finish queue <FastForward />
              </button>
            ) : (
              <small>
                {tick === sim.end ? 'All complete' : tick < saleEnd ? 'Sale active' : 'Draining'}
              </small>
            )}
          </div>
        </section>
      </div>
      <section className="advice">
        <Lightbulb />
        <div>
          <h3>
            At one second · {aWaiting} waiting in A, {bWaiting} in B
          </h3>
          <p>
            {minHits === 0
              ? 'Route B has enough database capacity to finish without a cache.'
              : 'Route B needs at least ' +
                minHits +
                '% cache hits to finish all 100 searches by the end of the sale.'}
            {design.outage ? ' Readers pause from 0.4 to 0.7 s.' : ''}
            {design.burst ? ' All 100 arrive at 0.9 s.' : ''}
          </p>
        </div>
        <button
          onClick={() => {
            change(minHits === 0 ? { cache: !design.cache } : { cache: true, hits: nextHit })
            move(saleEnd)
            setView('B')
          }}
        >
          {minHits === 0
            ? design.cache
              ? 'Try without cache'
              : 'Add cache'
            : 'Try ' + nextHit + '% hits'}
          <ArrowRight />
        </button>
      </section>
      <details className="history">
        <summary>Step-by-step log for search #{id}</summary>
        <ol>
          <li>
            {seconds(arrivals)} · Search #{id} enters both routes.
          </li>
          {finishOrder.map((side) => {
            const req = sim[side].requests[id - 1]
            return (
              <li key={side}>
                <button
                  onClick={() => {
                    seek(req.finish)
                    setView(side)
                  }}
                >
                  {seconds(req.finish)}
                </button>{' '}
                · {side} replies from the {req.hit ? 'cache' : 'database'} after{' '}
                {(req.finish - req.arrival) * 100} ms.
              </li>
            )
          })}
        </ol>
      </details>
      <footer>
        Benchrift · Flash sale model v1{' '}
        <button onClick={guide}>
          How it works <Info />
        </button>
      </footer>
      {queue && (
        <Modal
          title={'Route ' + queue + ' · Waiting line'}
          wide={false}
          close={() => openQueue(null)}
        >
          <p>
            {at(sim[queue], tick).waiting.length} searches are waiting at {seconds(tick)}, first in
            line to last. Choose one to follow it in both routes.
          </p>
          <div className="waitingGrid">
            {at(sim[queue], tick).waiting.map((number) => (
              <button
                key={number}
                aria-pressed={number === id}
                onClick={() => {
                  pick(number)
                  openQueue(null)
                }}
              >
                #{number}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {details && (
        <Modal title={details.title} wide={false} close={() => show(null)}>
          <p>{details.body}</p>
        </Modal>
      )}
      {sharing && (
        <Modal title="Share this moment" wide={false} close={() => share(false)}>
          <p>
            The link restores your design, time and selected search. A local link works only where
            Benchrift runs at this address.
          </p>
          <input
            className="link"
            value={url}
            aria-label="Replay link"
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <button
            className="btn primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                setCopied('Copied')
              } catch {
                setCopied('Select the link and copy it manually')
              }
            }}
          >
            <Copy />
            {copied}
          </button>
        </Modal>
      )}
    </main>
  )
}
