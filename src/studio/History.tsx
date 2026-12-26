import type { Incident } from './engine'
import { time } from './incidents'
type Timeline = { frames: { waiting: number }[] }
function waiting(r: Timeline, i: number) {
  return (r.frames[i] ?? r.frames.at(-1)!).waiting
}
export function History({
  run,
  base,
  plan,
  tick,
  seek,
}: {
  run: Timeline
  base: Timeline
  plan: Pick<Incident, 'start' | 'end'>
  tick: number
  seek: (n: number) => void
}) {
  const end = run.frames.length - 1
  const peak = Math.max(1, ...run.frames.map((f, i) => Math.max(f.waiting, waiting(base, i))))
  const x = (i: number) => (1000 * i) / end
  const line = (r: Timeline) =>
    run.frames.map((_, i) => x(i) + ',' + (55 - (50 * waiting(r, i)) / peak)).join(' ')
  return (
    <div className="fl-history">
      <svg
        viewBox="0 0 1000 60"
        preserveAspectRatio="none"
        role="img"
        aria-label={
          'Waiting requests over the full replay. Peak of ' +
          Math.max(...run.frames.map((f) => f.waiting))
        }
      >
        <rect x={x(plan.start)} y="0" height="60" width={x((plan.end ?? end) - plan.start)} />
        <polyline
          points={line(base)}
          fill="none"
          stroke="var(--sub)"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line(run)}
          fill="none"
          stroke="var(--purple)"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={x(tick)}
          x2={x(tick)}
          y1="0"
          y2="60"
          stroke="var(--text)"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <input
        type="range"
        min={0}
        max={end}
        value={tick}
        aria-label="Incident time"
        aria-valuetext={time(tick)}
        onChange={(e) => seek(e.target.valueAsNumber)}
      />
    </div>
  )
}
