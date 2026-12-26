import { RotateCcw, SlidersHorizontal, CircleHelp } from 'lucide-react'
import { limits, fields, defaults, type Field, type Inputs } from './model'
import { num } from './Chart'

const labels = {
  traffic: 'Incoming traffic',
  catalog: 'Catalog size',
  hits: 'Cache hit rate',
  target: 'Latency target',
}
const help = {
  traffic:
    'How many searches reach the store each second. At zero, the chart shows the cost of a single search without load.',
  catalog: 'How many products the search needs to consider. A full scan checks every row.',
  hits: 'The percentage of searches answered by a saved result. The rest must still use the index.',
  target: 'The longest average wait you accept. A millisecond is one thousandth of a second.',
}
export function format(field: Field, value: number) {
  switch (field) {
    case 'catalog':
      return value < 1000 ? value + 'K' : value / 1000 + 'M'
    case 'traffic':
      return num(value) + ' req/s'
    case 'hits':
      return value + '%'
    case 'target':
      return value + ' ms'
  }
}

export function Controls({ input, change }: { input: Inputs; change: (input: Inputs) => void }) {
  return (
    <section className="panel controls">
      <div className="panelTitle">
        <h2>
          <SlidersHorizontal />
          Workload
        </h2>
        <button className="reset" onClick={() => change(defaults)}>
          <RotateCcw />
          Reset
        </button>
      </div>
      {fields.map((field) => {
        const [min, max, step] = limits[field]
        const value = input[field]
        const progress = ((value - min) / (max - min)) * 100 + '%'
        return (
          <div className="field" key={field}>
            <div className="fieldTitle">
              <label htmlFor={field}>{labels[field]}</label>
              <button
                className="tip"
                aria-label={'About ' + labels[field]}
                aria-describedby={field + '-tip'}
              >
                <CircleHelp />
                <span role="tooltip" id={field + '-tip'}>
                  {help[field]}
                </span>
              </button>
              <output htmlFor={field}>{format(field, value)}</output>
            </div>
            <input
              id={field}
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              aria-valuetext={format(field, value)}
              aria-describedby={field + '-tip'}
              style={{
                background:
                  'linear-gradient(90deg, var(--accent) ' +
                  progress +
                  ', var(--rail) ' +
                  progress +
                  ') center / 100% 5px no-repeat',
              }}
              onChange={(event) => change({ ...input, [field]: event.currentTarget.valueAsNumber })}
            />
            <div className="ends">
              <span>{format(field, min)}</span>
              <span>{format(field, max)}</span>
            </div>
          </div>
        )
      })}
    </section>
  )
}
