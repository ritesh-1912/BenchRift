import { useMemo } from 'react'
import { Bookmark, Check, FlaskConical, Search, SlidersHorizontal, X } from 'lucide-react'
import {
  basic,
  baseline,
  causes,
  coverage,
  full,
  incidents,
  ms,
  strategies,
  type Case,
  type Cause,
  type Lens,
  type Pin,
  type Plan,
  type Run,
} from './tracing'
import type { Graph, Part } from './graph'
import { enabled, type Monitor } from './instrument'
import type { Incident } from './engine'

type Counts = ReturnType<typeof coverage>
export function LensControls({
  lens,
  set,
  run,
  g,
  count,
}: {
  lens: Lens
  set: (l: Lens) => void
  run: Run
  g?: Graph
  count: Counts
}) {
  const field = (k: Exclude<keyof Lens, 'strategy' | 'rate'>, name: string) => (
    <label className="lp-row">
      <input type="checkbox" checked={lens[k]} onChange={() => set({ ...lens, [k]: !lens[k] })} />
      {name}
    </label>
  )
  const compare = useMemo(
    () =>
      Object.entries(strategies).map(([strategy, label]) => ({
        label,
        ...coverage(run, { ...lens, strategy: strategy as Lens['strategy'] }, g),
      })),
    [run, lens, g],
  )
  return (
    <>
      <h2>
        <SlidersHorizontal />
        Observability lens
      </h2>
      <p>Change what is recorded. The underlying replay stays the same.</p>
      {field('metrics', 'Metrics')}
      {field('detail', 'Internal service spans')}
      {!g && (
        <>
          {field('db', 'Database queries')}
          {field('pool', 'Connection tracing')}
          {field('workers', 'Background workers')}
          {field('owners', 'Resource ownership')}
          {field('propagate', 'Propagate trace context')}
        </>
      )}
      {field('logs', 'Correlated logs')}
      <div className="lp-row">
        <button
          className="btn"
          onClick={() => set({ ...full, strategy: lens.strategy, rate: lens.rate })}
        >
          All signals
        </button>
        <button className="btn" onClick={() => set(basic)}>
          Reset lens
        </button>
      </div>
      <h2>Sampling</h2>
      <label className="lp-field">
        Strategy
        <select
          value={lens.strategy}
          onChange={(e) => set({ ...lens, strategy: e.target.value as Lens['strategy'] })}
        >
          {Object.entries(strategies).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {['head', 'random', 'tail'].includes(lens.strategy) && (
        <label className="lp-field">
          <span>
            Sample rate<b>{lens.rate}%</b>
          </span>
          <input
            aria-label="Sample rate"
            type="range"
            min="0"
            max="100"
            value={lens.rate}
            onChange={(e) => set({ ...lens, rate: e.target.valueAsNumber })}
          />
        </label>
      )}
      <p>
        {count.captured.toLocaleString('en-US')} traces · {count.slow} slow ·{' '}
        {(count.bytes / 1000000).toFixed(2)} MB · {count.credits} credits
      </p>
      <details>
        <summary>Compare strategies</summary>
        <p>
          Slow means at least 1 s. Tail keeps errors and slow requests plus a sample of the rest.
          Credits are simulated.
        </p>
        <table>
          <thead>
            <tr>
              <th>Strategy</th>
              <th>Kept</th>
              <th>Slow</th>
              <th>Cost</th>
            </tr>
          </thead>
          <tbody>
            {compare.map((x) => (
              <tr key={x.label}>
                <td>{x.label.split(' ·')[0]}</td>
                <td>{x.captured}</td>
                <td>{x.slow}</td>
                <td>{x.credits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}
export const exportsList = {
  hold: 'Hold during upload',
  release: 'Release before upload',
  split: 'Separate export pool',
  cancel: 'Cancel export',
  limit: 'Limit to two exports',
}
export function FixControls({
  kind,
  draft,
  set,
  apply,
}: {
  kind: Case
  draft: Plan
  set: (d: Plan) => void
  apply: (key: 1 | 2) => void
}) {
  const slider = (k: 'size' | 'timeout', title: string) => (
    <label className="lp-field">
      <span>
        {title}
        <b>{k === 'size' ? draft.size : draft.timeout ? ms(draft.timeout) : 'Off'}</b>
      </span>
      <input
        type="range"
        aria-label={title}
        value={draft[k]}
        min={k === 'size' ? 10 : 0}
        max={k === 'size' ? 30 : 5000}
        step={k === 'size' ? 1 : 100}
        onChange={(e) => set({ ...draft, [k]: e.target.valueAsNumber })}
      />
    </label>
  )
  const field = (k: 'cpu' | 'api' | 'pricing' | 'index' | 'cap', label: string) => (
    <label className="lp-row">
      <input
        type="checkbox"
        checked={draft[k]}
        onChange={() => set({ ...draft, [k]: !draft[k] })}
      />
      {label}
    </label>
  )
  return (
    <>
      <h2>
        <FlaskConical />
        Test a repair
      </h2>
      <p>
        Replay identical arrivals from the start. A stays unchanged. Save two different experiments
        in B and C.
      </p>
      {(kind === 'pool' || kind === 'sale') && (
        <label className="lp-field">
          Export policy
          <select
            value={draft.export}
            onChange={(e) => set({ ...draft, export: e.target.value as Plan['export'] })}
          >
            {Object.entries(exportsList).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      )}
      {slider('size', 'Pool size')}
      {slider('timeout', 'Acquisition timeout')}
      {field('cpu', 'Increase database CPU')}
      {field('api', 'Add API replicas')}
      {field('pricing', 'Cache pricing lookups')}
      {field('index', 'Index slow stock scans')}
      {field('cap', 'Stop redundant retries')}
      <p>
        More CPU reduces query time by 25%. Gateway capacity is already sufficient. A timeout fails
        the waiting request.
      </p>
      <button className="btn primary" onClick={() => apply(1)}>
        Run as B
      </button>
      <button className="btn" onClick={() => apply(2)}>
        Run as C
      </button>
      <button className="btn" onClick={() => set(baseline)}>
        Reset plan
      </button>
    </>
  )
}
export type Board = { pins: Pin[]; choices: Cause[]; tested: boolean; notes: string }
export const empty: Board = { pins: [], choices: [], tested: false, notes: '' }
export function BoardControls({
  kind,
  board,
  set,
  correct,
  guided,
  go,
  save,
  saved,
  custom,
}: {
  kind: Case
  board: Board
  set: (b: Board) => void
  correct: boolean
  guided: boolean
  go: (p: Pin) => void
  save: () => void
  saved: string
  custom: boolean
}) {
  const { pins, choices } = board
  return (
    <>
      <h2>
        <Search />
        Investigation board
      </h2>
      {guided && !custom && (
        <details>
          <summary>Show a hint</summary>
          <p>{incidents[kind].hint}</p>
        </details>
      )}
      <p>
        {pins.length
          ? pins.length + ' observations pinned'
          : 'Pin a span, connection owner or log entry. Investigate the original run before trying a repair.'}
      </p>
      <div className="tr-pins">
        {pins.map((p, i) => (
          <div key={i}>
            <button onClick={() => go(p)}>
              <small>
                BR-{p.id} · {ms(p.at)}
              </small>
              {p.label}
            </button>
            <button
              className="icon"
              aria-label={'Remove pin ' + (i + 1)}
              onClick={() => set({ ...board, tested: false, pins: pins.filter((v) => v !== p) })}
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      {!custom && (
        <>
          <h2>What caused the delay?</h2>
          {Object.entries(causes).map(([k, label]) => {
            const key = k as Cause
            return (
              <label className="lp-row" key={key}>
                <input
                  type="checkbox"
                  checked={choices.includes(key)}
                  onChange={() =>
                    set({
                      ...board,
                      tested: false,
                      choices: choices.includes(key)
                        ? choices.filter((x) => x !== key)
                        : [...choices, key],
                    })
                  }
                />
                {label}
              </label>
            )
          })}
          <button
            className="btn primary"
            disabled={!choices.length}
            onClick={() => set({ ...board, tested: true })}
          >
            Test hypothesis
          </button>
          {board.tested && (
            <p role="status" className={correct ? 'lp-green' : 'tr-warn'}>
              {correct
                ? 'Evidence supports the diagnosis. Test a repair and compare the results.'
                : 'Check the causes and pin direct evidence for each one. Keep those signals in your original sample.'}
            </p>
          )}
        </>
      )}
      <label className="lp-field">
        Prevention notes
        <textarea
          maxLength={1000}
          value={board.notes}
          onChange={(e) => set({ ...board, notes: e.target.value })}
          placeholder="What would you change next time?"
        />
      </label>
      <button className="btn" onClick={save}>
        <Bookmark />
        Save investigation
      </button>
      <small role="status">
        {saved || 'Pins, hypotheses and notes are saved in this browser.'}
      </small>
    </>
  )
}
export function Instrument({
  g,
  node,
  update,
  save,
  fault,
  setFault,
  apply,
  choose,
}: {
  g: Graph
  node: Part
  choose: (id: string) => void
  update: (m: Monitor) => void
  save: () => void
  fault: Incident
  setFault: (v: Incident) => void
  apply: (k: 1 | 2) => void
}) {
  const m = node.monitor ?? enabled
  function toggle(k: Exclude<keyof Monitor, 'rate'>, name: string) {
    return (
      <label className="lp-row">
        <input type="checkbox" checked={m[k]} onChange={() => update({ ...m, [k]: !m[k] })} />
        {name}
      </label>
    )
  }
  const allowed = ['api', 'db', 'queue', 'worker'].includes(node.kind)
  return (
    <>
      <h2>Instrument a component</h2>
      <label className="lp-field">
        Component
        <select value={node.id} onChange={(e) => choose(e.target.value)}>
          {g.parts.map((n) => (
            <option value={n.id} key={n.id}>
              {n.name}
            </option>
          ))}
        </select>
      </label>
      {toggle('metrics', 'Enable metrics')}
      {toggle('logs', 'Enable logs')}
      {toggle('traces', 'Enable tracing')}
      {toggle('context', 'Propagate trace context')}
      <label className="lp-field">
        <span>
          Component sampling <b>{m.rate}%</b>
        </span>
        <input
          type="range"
          aria-label="Component sampling"
          min="0"
          max="100"
          value={m.rate}
          onChange={(e) => update({ ...m, rate: e.target.valueAsNumber })}
        />
      </label>
      <p>
        Turning off propagation detaches this component and its downstream spans. The lens also
        filters the entire replay.
      </p>
      <button className="btn" onClick={save}>
        Save monitoring to design
      </button>
      <h2>Inject a fault</h2>
      {allowed ? (
        <>
          <label className="lp-field">
            Failure
            <select
              value={fault.mode}
              onChange={(e) => setFault({ ...fault, mode: e.target.value as Incident['mode'] })}
            >
              <option value="outage">Offline</option>
              <option value="slow">Half capacity</option>
              {node.kind === 'queue' && <option value="overflow">Queue overflow</option>}
            </select>
          </label>
          <label className="lp-field">
            <span>
              Start<b>{ms(fault.start * 100)}</b>
            </span>
            <input
              type="range"
              aria-label="Failure start"
              min="0"
              max="9"
              value={fault.start}
              onChange={(e) =>
                setFault({
                  ...fault,
                  start: e.target.valueAsNumber,
                  end: e.target.valueAsNumber + (fault.end! - fault.start),
                })
              }
            />
          </label>
          <label className="lp-field">
            <span>
              Duration<b>{ms((fault.end! - fault.start) * 100)}</b>
            </span>
            <input
              type="range"
              aria-label="Failure duration"
              min="1"
              max="10"
              value={fault.end! - fault.start}
              onChange={(e) => setFault({ ...fault, end: fault.start + e.target.valueAsNumber })}
            />
          </label>
          <button className="btn primary" onClick={() => apply(1)}>
            Inject as B
          </button>
          <button className="btn" onClick={() => apply(2)}>
            <Check />
            Double recovery capacity in C
          </button>
        </>
      ) : (
        <p>Select an API server, worker, queue or database to simulate a failure.</p>
      )}
      <p>Uses the design’s traffic and routes. Faults last for this experiment only.</p>
    </>
  )
}
