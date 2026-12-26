import { useEffect, useId, useState, type PointerEvent } from 'react'
import { ChartSpline, Maximize2, ArrowRight, Undo2 } from 'lucide-react'
import { decide, latency, strategies, names, type Inputs } from './model'

export const num = (n: number) => n.toLocaleString('en-US')
export const ms = (n: number) => n.toFixed(1) + ' ms'
const ticks = [0, 200, 400, 600, 800, 1000, 1200]
const samples = Array.from({ length: 121 }, (_, i) => i * 10)

type Props = { input: Inputs; setRate: (rate: number) => void; expand?: () => void }
export function Chart({ input, setRate, expand }: Props) {
  const id = useId()
  const [showTarget, toggle] = useState(true)
  const { traffic, target } = input
  const { times, pick, threshold } = decide(input)
  const [jump, setJump] = useState<{ from: number; to: number } | null>(null)
  const undo = jump?.to === traffic ? jump.from : null
  // An unrelated slider change starts a new experiment.
  useEffect(() => setJump(null), [input.catalog, input.hits, target])
  useEffect(() => {
    if (jump && jump.to !== traffic) setJump(null)
  }, [traffic, jump])
  const next = undo ?? threshold
  const after = next === null ? undefined : decide({ ...input, traffic: next }).pick
  const ceiling = 500
  const y = (value: number) => 100 * (1 - value / ceiling)
  const x = traffic / 12
  const points = samples.map((rate) => latency(input, rate))
  function drag(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    setRate(Math.round(1200 * Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))))
  }

  return (
    <section className="panel chart">
      <div className="panelTitle">
        <h2>
          <ChartSpline />
          Response time
        </h2>
        <button
          className="targetToggle"
          aria-pressed={showTarget}
          onClick={() => toggle(!showTarget)}
        >
          <span className="switch" />
          Target line
        </button>
        {expand && (
          <button className="icon expand" aria-label="Expand graph" onClick={expand}>
            <Maximize2 />
          </button>
        )}
      </div>
      <div className="legend">
        {strategies.map((key) => (
          <span key={key} className={key}>
            <i />
            {names[key]}
            <strong>{ms(times[key])}</strong>
          </span>
        ))}
      </div>
      <div
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label="Traffic on chart"
        aria-valuemin={0}
        aria-valuemax={1200}
        aria-valuenow={traffic}
        aria-valuetext={num(traffic) + ' requests per second'}
        onKeyDown={(e) => {
          const values: Record<string, number> = {
            ArrowLeft: traffic - 1,
            ArrowRight: traffic + 1,
            ArrowUp: traffic + 1,
            ArrowDown: traffic - 1,
            Home: 0,
            End: 1200,
            PageUp: traffic + 100,
            PageDown: traffic - 100,
          }
          if (Object.hasOwn(values, e.key)) {
            e.preventDefault()
            setRate(Math.min(1200, Math.max(0, values[e.key])))
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e)
        }}
      >
        {[0, 100, 200, 300, 400, 500].map((val) => (
          <div className="gridline" key={val} style={{ top: y(val) + '%' }}>
            <span>{val}</span>
          </div>
        ))}
        {ticks.map((rate) => (
          <div key={rate} className="gridline vertical" style={{ left: rate / 12 + '%' }}>
            <span>{num(rate)}</span>
          </div>
        ))}
        <svg
          className="curves"
          viewBox="0 0 1200 500"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {strategies.map((key) => {
            const d = points
              .map((p, i) => (i ? 'L' : 'M') + samples[i] + ' ' + (ceiling - p[key]))
              .join(' ')
            return (
              <g key={key} className={key}>
                <linearGradient
                  id={id + key}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                  gradientUnits="objectBoundingBox"
                >
                  <stop offset="0%" stopColor="var(--tone)" stopOpacity=".24" />
                  <stop offset="100%" stopColor="var(--tone)" stopOpacity=".018" />
                </linearGradient>
                <path d={d + ' L1200 500 L0 500Z'} fill={'url(#' + id + key + ')'} />
                <path
                  d={d}
                  vectorEffect="non-scaling-stroke"
                  stroke="var(--tone)"
                  fill="none"
                  strokeWidth="2.6"
                />
              </g>
            )
          })}
        </svg>
        {showTarget && (
          <div className="targetLine" style={{ top: y(target) + '%' }}>
            <span style={x > 70 ? { left: 3 } : { right: 2 }}>Target {target} ms</span>
          </div>
        )}
        <div className="tracker" style={{ left: x + '%' }}>
          <b style={{ left: 'clamp(-48px, ' + (50 - x) + 'px, 48px)' }}>{num(traffic)} req/s</b>
        </div>
        {strategies.map((key) => (
          <span
            key={key}
            title={names[key] + ' · ' + ms(times[key])}
            className={'point ' + key + (times[key] > ceiling ? ' clipped' : '')}
            style={{ left: x + '%', top: Math.max(0, y(times[key])) + '%' }}
          />
        ))}
        <div className="yaxis">Response time (ms)</div>
        <div className="xaxis">Traffic (requests/sec)</div>
      </div>
      <div className="breakpoint">
        <span>
          {pick
            ? names[pick] + ' fits at ' + num(traffic) + ' req/s'
            : 'No strategy meets the target'}
        </span>
        {next !== null ? (
          <button
            onClick={() => {
              setJump(undo === null ? { from: traffic, to: next } : null)
              setRate(next)
            }}
            title={
              undo !== null
                ? 'Return to earlier traffic'
                : after
                  ? names[after] + ' takes over here'
                  : 'No strategy meets the target here'
            }
          >
            {undo !== null ? (
              <>
                <Undo2 />
                Back to {num(undo)} req/s
              </>
            ) : (
              <>
                Try the limit at {num(next)} req/s <ArrowRight />
              </>
            )}
          </button>
        ) : (
          <span>{pick ? 'Within target through 1,200 req/s' : 'Try reducing traffic'}</span>
        )}
      </div>
    </section>
  )
}
