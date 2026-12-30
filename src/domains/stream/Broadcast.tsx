import { useMemo, useState } from 'react'
import { Activity, Radio, Signal, ArrowRight } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { initial, nextChat } from '../chat/devices'
import { generate, network as orbitNetwork, official as orbitBrief } from '../chat/model'
import { Select, seconds } from './Design'
import { Player } from './Pitch'
import {
  tick,
  regions,
  fans,
  fmt,
  clock,
  qualities,
  run,
  algorithms,
  type Run,
  type report,
} from './model'
import { missions, gate, replace, type Props } from './projects'
export type View = Props & {
  r: Run
  t: number
  i: number
  watch: (i: number) => void
  seek: (t: number) => void
  go: (n: number) => void
}
export function Feed({ r, t, i, watch, go }: View) {
  const data = r.viewers[i],
    f = data.frames[Math.floor(t / tick)],
    net = r.nets[Math.floor(t)],
    client = net.clients[i]
  const chart = Array.from({ length: 301 }, (_, x) => [
    x * 2,
    68 - Math.min(65, r.nets[x].clients[i].speed * 4),
  ])
  const bars = Array.from({ length: 301 }, (_, x) => [
    x * 2,
    68 - Math.min(65, data.frames[x * 4].buffer * 5),
  ])
  return (
    <section className="ar-card ar-pad pl-feed">
      <div className="ac-row">
        <b>
          <Radio /> Viewer feed
        </b>
        <Select label="Watch" value={fans[i]} items={fans} change={(x) => watch(fans.indexOf(x))} />
      </div>
      <Player r={r} i={i} t={t} />
      <div className="ac-row">
        <b>
          {regions[i]} · {qualities[f.q]}p
        </b>
        <small>
          {regions[client.j] ?? 'No'} edge · {fmt(client.speed)} Mbps
        </small>
        <button className="ar-link" onClick={() => go(3)}>
          Trace segment <ArrowRight />
        </button>
      </div>
      <div className="pl-gauges">
        {[
          ['Ahead', seconds(f.buffer)],
          ['Behind live', f.started ? seconds(f.delay) : 'Waiting'],
          ['Time frozen', seconds(f.stalls)],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <svg
        className="pl-graph"
        role="img"
        aria-label="Viewer bandwidth and buffer across the match"
        viewBox="0 0 600 72"
        preserveAspectRatio="none"
      >
        {[8, 28, 48, 68].map((y) => (
          <path key={y} stroke="var(--edge)" d={'M0 ' + y + 'H600'} />
        ))}
        {[chart, bars].map((a, j) => (
          <polyline
            key={j}
            points={a.map(([x, y]) => x + ',' + y).join(' ')}
            stroke={j ? 'var(--cache)' : 'var(--rose)'}
            fill="none"
            strokeWidth="2"
            strokeDasharray={j ? '5 3' : 'none'}
          />
        ))}
        <path d={'M' + t * 2 + ' 0v72'} stroke="var(--text)" strokeWidth="2" />
      </svg>
      <div className="ac-row">
        <small>
          <Signal /> Bandwidth · up to 16 Mbps
        </small>
        <small>
          <Activity /> Buffer · up to 13 s
        </small>
      </div>
    </section>
  )
}
export function Mission({
  v,
  update,
  go,
  result,
  next,
}: { result: ReturnType<typeof report>; go: (n: number) => void; next: () => void } & Props) {
  const m = v.mission,
    info = missions[m],
    choice = v.picks[m]
  const [msg, set] = useState('')
  function verify() {
    const error = gate(v, result)
    if (error) return set(error)
    update({ records: replace(v.records, m, v.d) })
    set('Verified. Saved in Journal.')
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-label">Mission 0{m + 1} / 05</div>
      <h2>{info[0]}</h2>
      <b>{info[1]}</b>
      <div className="ac-actions">
        {[0, 1].map((j) => (
          <button
            className="btn"
            key={j}
            aria-pressed={choice === j}
            onClick={() => {
              update({ picks: replace(v.picks, m, j) })
              set('')
            }}
          >
            {info[j + 2]}
          </button>
        ))}
      </div>
      {choice >= 0 && (
        <p className="ar-notice">
          {choice === m % 2 ? 'Good call. ' : 'Try ' + info[2 + (m % 2)] + '. '}
          {info[4]}
        </p>
      )}
      <small>
        Verify runs the original final with scheduled incidents. Practice faults only affect your
        preview.
      </small>
      <div className="ac-actions">
        <button className="btn primary" onClick={verify}>
          Verify mission
        </button>
        <button className="btn" onClick={() => go([3, 5, 2, 4, 7][m])}>
          {
            [
              'Trace a segment',
              'Compare strategies',
              'Inspect edges',
              'Try spoilers',
              'SQL analytics',
            ][m]
          }
        </button>
      </div>
      {msg && <b role="status">{msg}</b>}
      {v.records[m] && (
        <button className="ar-link" onClick={next}>
          {m === 4 ? 'Defend design' : 'Next mission'} <ArrowRight />
        </button>
      )}
    </section>
  )
}
export function Strategies({ v, t, i, watch, update }: View) {
  const runs = useMemo(
    () => algorithms.map((abr) => run(v.b, { ...v.d, abr }, v.p)),
    [v.b, v.d, v.p],
  )
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Same link, four strategies</h2>
        <Select
          label="Viewer"
          items={fans}
          value={fans[i]}
          change={(x) => watch(fans.indexOf(x))}
        />
      </div>
      <p>
        Watch Aarav at 88:30. The train enters a weak signal area. A player can trade detail for
        fewer interruptions.
      </p>
      <div className="pl-two">
        {runs.map((r, j) => {
          const f = r.viewers[i].frames[Math.floor(t / tick)]
          return (
            <div className="ac-box" key={j}>
              <div className="ac-row">
                <b>{algorithms[j]}</b>
                <small>
                  {fmt(f.stalls)} s stalled · {seconds(f.buffer)} ahead
                </small>
              </div>
              <Player r={r} t={t} i={i} />
              <p>
                {
                  [
                    'Stay at the chosen cap.',
                    'Use 76% of estimated download speed.',
                    'Step up as the buffer fills.',
                    'Use the smaller of the speed and buffer limits.',
                  ][j]
                }
              </p>
              <button
                className="btn"
                aria-pressed={v.d.abr === algorithms[j]}
                onClick={() => update({ d: { ...v.d, abr: algorithms[j] } })}
              >
                Apply {algorithms[j]}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
export function Friends({ r, t, seek }: View) {
  const [enabled, set] = useState(false),
    [message, type] = useState('What a goal!'),
    [sent, send] = useState<{ text: string; time: number; delivery: number[] }>()
  const [sync, align] = useState(false)
  const [lag, hold] = useState(false)
  const views = r.viewers.slice(0, 3)
  const frame = Math.floor(t / tick)
  const at = (i: number) => Math.max(0, frame - (lag ? [0, 8, 20][i] / tick : 0))
  const slow = Math.min(...views.map((v, i) => v.frames[at(i)].position))
  const first = views[0].goal + 210
  const react = () => {
    const group = { ...initial(), room: 1 }
    const m = nextChat(
      group,
      { type: 'send', device: 0, text: message },
      generate(orbitBrief, 2),
      orbitNetwork,
    ).messages[0]
    if (m)
      send({
        text: m.text,
        time: t,
        delivery: [0, 1, 3].map((id) =>
          id === 0
            ? 0
            : (m.steps.find((x) => x.label === 'Delivered to ' + ['Riya', 'Aarav', '', 'Isha'][id])
                ?.time ?? 0) / 1000,
        ),
      })
  }
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>The Spoiler Experiment</h2>
        <button className="btn" disabled={!isFinite(first)} onClick={() => seek(first)}>
          Jump to Riya’s goal
        </button>
      </div>
      <p>
        Each friend watches the same broadcast. Align screens to hold faster viewers at the slowest
        friend’s position. This preview adds lag and leaves the design unchanged.
      </p>
      <label>
        <input type="checkbox" checked={lag} onChange={() => hold(!lag)} /> Simulate paused viewers
        · Aarav +8 s, Isha +20 s
      </label>
      <label>
        <input type="checkbox" checked={sync} onChange={() => align(!sync)} />
        Align screens
      </label>
      <div className="pl-three">
        {views.map((v, i) => {
          let k = at(i)
          if (sync) while (k > 0 && v.frames[k].position > slow + 0.001) k--
          const f = v.frames[k],
            visible = enabled && sent && t >= sent.time + sent.delivery[i]
          return (
            <article className="ac-box" key={i}>
              <div className="ac-row">
                <b>{fans[i]}</b>
                <small>{regions[i]}</small>
              </div>
              <Player r={r} t={k * tick} i={i} />
              <b>{!f.started ? 'Waiting' : seconds(t - f.position) + ' behind'}</b>
              <small>
                Original goal time ·{' '}
                {isFinite(v.goal)
                  ? clock(210 + v.goal) + ' (+' + seconds(v.goal) + ')'
                  : 'Outside replay'}
              </small>
              {visible && (
                <p className="ar-notice">
                  Riya · {sent.text}
                  <br />
                  {f.position < 210 ? 'Before the goal' : 'Goal visible'}
                </p>
              )}
            </article>
          )
        })}
      </div>
      <label>
        <input type="checkbox" checked={enabled} onChange={() => set(!enabled)} />
        Enable Orbit group chat
      </label>
      {enabled && (
        <>
          <div className="ac-actions">
            <input
              aria-label="Riya’s reaction"
              className="pl-wide"
              maxLength={140}
              value={message}
              onChange={(e) => type(e.target.value)}
            />
            <button disabled={!message.trim()} className="btn" onClick={react}>
              Send as Riya
            </button>
            {sent && (
              <button className="btn" onClick={() => seek(Math.min(316, sent.time + 0.5))}>
                Advance 0.5 s
              </button>
            )}
          </div>
          <small>
            Orbit calculates delivery to each phone. The reaction stays in this temporary room and
            is excluded from exports. Play or advance the clock to deliver it.
          </small>
        </>
      )}
    </section>
  )
}
