import { ChevronRight, Timer, RotateCcw, Route, Activity } from 'lucide-react'
import { useMemo } from 'react'
import { Range } from './Parts'
import { problems, traffic, type Project, type Load, type Graph } from './graph'
import { simulate, saleEnd, frameAt, arrivals, type Run } from './engine'

export function Traffic({ load, change }: { load: Load; change: (load: Load) => void }) {
  const slots = arrivals(load)
  return (
    <div className="st-traffic">
      <h2>
        <Activity />
        Traffic
      </h2>
      <select
        aria-label="Traffic pattern"
        value={load.pattern}
        onChange={(e) => change({ ...load, pattern: e.target.value as Load['pattern'] })}
      >
        {Object.entries(traffic).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
      <div className="st-hist" title="New requests every 100 ms">
        {slots.map((v, i) => (
          <i key={i} style={{ height: Math.max(2, (v * 100) / Math.max(...slots)) + '%' }} />
        ))}
      </div>
      <Range
        label="Requests in 1 second"
        value={load.count}
        min={10}
        max={500}
        step={10}
        change={(count) => change({ ...load, count })}
      />
    </div>
  )
}
type Playback = {
  g: Graph
  run: Run
  tick: number
  seek: (t: number) => void
  trace: number
  track: (id: number) => void
  speed: number
  setSpeed: (v: number) => void
}
export function Replay({ g, run, tick, seek, trace, track, speed, setSpeed }: Playback) {
  const frame = frameAt(run, tick),
    end = run.frames.length - 1
  const req = run.requests[trace - 1]
  const delayed = g.parts.find((n) => frame.stats[n.id].waiting.length)
  const waitingAt = req && g.parts.find((n) => frame.stats[n.id].waiting.includes(req.id))
  const ahead = waitingAt ? frame.stats[waitingAt.id].waiting.indexOf(trace) : 0
  return (
    <>
      <div className="st-playback">
        <div className="st-timeline">
          <button className="icon" aria-label="Reset replay" onClick={() => seek(0)}>
            <RotateCcw />
          </button>
          <button
            className="icon"
            aria-label="Step forward"
            disabled={tick === end}
            onClick={() => seek(tick + 1)}
          >
            <ChevronRight />
          </button>
          <input
            aria-label="Replay time"
            aria-valuetext={tick * 100 + ' milliseconds'}
            type="range"
            min={0}
            max={end}
            value={tick}
            onChange={(e) => seek(e.target.valueAsNumber)}
          />
          <b>{(tick / 10).toFixed(1)} s</b>
          <select
            aria-label="Replay speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[0.25, 0.5, 1, 2].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
        <div className="st-counts">
          {Object.entries({
            Arrived: frame.arrived,
            Completed: frame.complete,
            Waiting: frame.waiting,
            Dropped: frame.dropped,
          }).map(([key, value]) => (
            <span key={key}>
              {key} <b>{value}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="st-trace">
        <div>
          <Route />
          <select
            aria-label="Trace request"
            value={trace}
            onChange={(e) => track(Number(e.target.value))}
          >
            <option value={0}>Trace a request</option>
            {run.requests.map((r) => (
              <option key={r.id} value={r.id}>
                Request #{r.id}
              </option>
            ))}
          </select>
          <span>
            {req
              ? req.arrival >= tick
                ? 'Hasn’t arrived yet'
                : req.visits
                    .filter((v) => v.entry <= tick)
                    .map((v) => g.parts.find((p) => p.id === v.part)?.name)
                    .join(' → ')
              : delayed
                ? frame.stats[delayed.id].waiting.length +
                  ' waiting at ' +
                  delayed.name +
                  '. Select a request to follow its path.'
                : 'Choose a request to highlight its route on the canvas.'}
          </span>
          {req && req.arrival < tick && (
            <strong>
              {req.finish && req.finish <= tick
                ? (req.finish - req.arrival) * 100 + ' ms'
                : req.dropped && req.dropped <= tick
                  ? 'Dropped'
                  : 'Waiting · ' + ahead + ' ahead'}
            </strong>
          )}
        </div>
        {end > saleEnd && (
          <button className="btn" onClick={() => seek(tick === saleEnd ? end : saleEnd)}>
            <Timer />
            {tick === saleEnd ? 'Finish backlog' : 'Jump to 1 s'}
          </button>
        )}
      </div>
    </>
  )
}
export function Compare({ project, open }: { project: Project; open: (i: number) => void }) {
  const runs = useMemo(
    () => project.graphs.map((g) => (problems(g).length ? null : simulate(g, project.load))),
    [project],
  )
  const baseline = runs[0] && frameAt(runs[0], saleEnd).complete
  return (
    <div className="st-compare">
      <h2>Same traffic, different designs</h2>
      <p>
        Each design receives the same {project.load.count} requests. The bars show what happened
        after one second.
      </p>
      <div className="st-results">
        {project.graphs.map((g, i) => (
          <Result
            key={i}
            g={g}
            i={i}
            load={project.load}
            run={runs[i]}
            baseline={baseline}
            open={() => open(i)}
          />
        ))}
      </div>
      <p>
        P95 is the time it took 95% of successful requests to finish, including time spent waiting
        after the first second. All times are simulated in 100 ms steps.
      </p>
    </div>
  )
}
function Result({
  g,
  load,
  i,
  open,
  run,
  baseline,
}: {
  g: Graph
  load: Load
  i: number
  open: () => void
  run: Run | null
  baseline: number | null
}) {
  const issue = problems(g)[0]
  const f = run && frameAt(run, saleEnd)
  const delta = f && baseline !== null ? f.complete - baseline : null
  return (
    <div>
      <h3>
        <b>{String.fromCharCode(65 + i)}</b>
        {g.name}
      </h3>
      {f && run ? (
        <>
          <strong>
            {f.complete} / {load.count}
          </strong>{' '}
          completed
          <p className="st-delta">
            {i === 0
              ? 'Baseline design'
              : delta === null
                ? 'Design A is incomplete'
                : delta === 0
                  ? 'Same number completed as A'
                  : Math.abs(delta) + (delta > 0 ? ' more' : ' fewer') + ' completed than A'}
          </p>
          <div className="st-bar">
            {[f.complete, f.waiting, f.dropped].map((v, i) => (
              <i key={i} style={{ width: (v * 100) / load.count + '%' }} />
            ))}
          </div>
          <dl>
            {Object.entries({
              Waiting: f.waiting,
              Dropped: f.dropped,
              'Average response': Math.round(run.mean) + ' ms',
              'P95 response': run.p95 ? run.p95 + ' ms' : '—',
              'Last completion': Math.max(...run.requests.map((r) => r.finish ?? 0)) * 100 + ' ms',
            }).map(([key, v]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p>{issue}</p>
      )}
      <button className="btn" onClick={open}>
        Open design
        <ChevronRight />
      </button>
    </div>
  )
}
