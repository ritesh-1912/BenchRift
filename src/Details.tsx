import { useEffect, useRef, type ReactNode } from 'react'
import { X, ArrowRight, Database, ListTree, Layers3 } from 'lucide-react'
import { names, firstMiss, latency, type Inputs, type Strategy } from './model'
import { ms, num } from './Chart'

export const icons = { scan: Database, index: ListTree, cache: Layers3 }
const info = {
  scan: {
    path: ['Request', 'All rows', 'Result'],
    method:
      'Look through every product to find a match. This is like reading an entire book to find one topic.',
    cost: 'No extra data structure. As the catalog grows, every request does more work.',
    formula: '8 + S × (28 + 146 × P(r))',
  },
  index: {
    path: ['Request', 'Index', 'Matching rows'],
    method:
      'Maintain a lookup table, like the index at the back of a book. Search it to locate relevant rows quickly.',
    cost: 'Needs extra storage and maintenance when products change. Assumes the search can use the index.',
    formula: 'I(r) = 8 + log₂(1 + S) × (12 + 53 × P(r))',
  },
  cache: {
    path: ['Request', 'Cache', 'Index on miss'],
    method:
      'Keep popular results ready. A hit returns an existing answer. On a miss the request still runs the indexed search.',
    cost: 'Uses memory. A price change can leave a saved result out of date. This model assumes a steady hit rate and ignores refresh work.',
    formula: '9 + 24 × P(0.6r) + m × I(m × r)',
  },
}
export function Details({ strategy, input }: { strategy: Strategy; input: Inputs }) {
  const item = info[strategy]
  const limit = firstMiss(input, strategy)
  const time = latency(input)[strategy]
  return (
    <div className={strategy + ' prose'}>
      <div className="route">
        {item.path.map((step, i) => (
          <span key={step}>
            {i > 0 && <ArrowRight />}
            {step}
          </span>
        ))}
      </div>
      <p>{item.method}</p>
      <h3>Trade-off</h3>
      <p>{item.cost}</p>
      <h3>At {num(input.traffic)} requests per second</h3>
      <p>
        {ms(time)} on average, {time <= input.target ? 'within' : 'above'} your {input.target} ms
        target.{' '}
        {limit === null
          ? 'Meets the target over the whole chart.'
          : limit === 0
            ? 'Already too slow without traffic.'
            : 'First exceeds the target at ' + num(limit) + ' requests per second.'}
      </p>
      <details>
        <summary>How the estimate works</summary>
        <pre>{item.formula}</pre>
        <p>
          S is catalog size in millions, r is requests per second and P(r) = (r / 600)²·⁶ models
          increasing contention. I is indexed time in ms. m is the fraction of cache misses.
        </p>
        <p>
          The constants are teaching examples. They have not been calibrated against a real server.
          Comparisons use unrounded values.
        </p>
      </details>
    </div>
  )
}
export function Guide() {
  return (
    <div className="prose">
      <p>
        Choose the simplest way to search a store as it grows. All numbers are simulated averages,
        not measurements of your application.
      </p>
      <h3>1. Set a goal</h3>
      <p>
        Latency is the time a customer waits for a response. Try the default target of 150
        milliseconds. It applies to the average, so some customers could wait longer.
      </p>
      <h3>2. Simulate a busy day</h3>
      <p>
        Drag the line across the chart or use the traffic slider. Each curve shows how waiting time
        changes. The chart stops at 500 ms. An upward marker means the value is higher. Read the
        exact estimate on the strategy card.
      </p>
      <h3>3. Find the simplest fit</h3>
      <p>
        We check {names.scan.toLowerCase()}, then {names.index.toLowerCase()}, then{' '}
        {names.cache.toLowerCase()}. The first one at or below the target wins. Select a card to see
        its trade-offs and formula.
      </p>
      <h3>Try this experiment</h3>
      <p>
        Reset the controls. Raise traffic to 1,100 requests per second. Then reduce cache hits to
        zero. What happens when every search is different?
      </p>
      <h3>Before applying this to real software</h3>
      <p>
        The model assumes matching results, steady traffic and fixed hardware. It leaves out
        failures, bursts and stale responses. Verify correctness and measure your own workload
        before changing a system.
      </p>
    </div>
  )
}

export function Modal({
  title,
  close,
  wide,
  children,
}: {
  title: string
  close: () => void
  wide: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modalTitle"
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <div className="panelTitle">
          <h2 id="modalTitle">{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
