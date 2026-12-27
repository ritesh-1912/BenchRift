import { useState, useEffect } from 'react'
import { delays, type Policy, type Traffic } from './messaging'

function Slider({
  label,
  value,
  min,
  max,
  unit = '',
  set,
}: {
  label: string
  value: number
  min: number
  max: number
  unit?: string
  set: (x: number) => void
}) {
  return (
    <label className="lp-field">
      <span>
        {label}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  )
}

export function Settings({
  draft,
  edit,
  traffic,
  reset,
}: {
  draft: Policy
  edit: (v: Policy) => void
  traffic: Traffic
  reset: (v: Traffic) => void
}) {
  const [w, configure] = useState(traffic)
  useEffect(() => configure(traffic), [traffic])
  function toggle(key: 'outbox' | 'dedup' | 'dlq' | 'pressure', label: string) {
    return (
      <label className="lp-row">
        <input
          type="checkbox"
          checked={draft[key]}
          onChange={() => edit({ ...draft, [key]: !draft[key] })}
        />
        {label}
      </label>
    )
  }
  const field = (
    key: 'delay' | 'workers' | 'limit' | 'capacity' | 'process' | 'batch' | 'timeout',
    label: string,
    min: number,
    max: number,
    unit = '',
  ) => (
    <Slider
      {...{ min, max, label, unit }}
      value={draft[key]}
      set={(n) => edit({ ...draft, [key]: n })}
    />
  )
  const change = (
    key: Exclude<keyof Traffic, 'fanout'>,
    label: string,
    min: number,
    max: number,
    unit = ' ms',
  ) => (
    <Slider
      {...{ min, max, label, unit }}
      value={w[key]}
      set={(n) =>
        configure({
          ...w,
          [key]: n,
          ...(key === 'orders' ? { malformed: Math.min(n, w.malformed) } : {}),
        })
      }
    />
  )
  return (
    <>
      {toggle('outbox', 'Transactional outbox')}
      {toggle('dedup', 'Prevent duplicate actions')}
      <label className="lp-field">
        Acknowledge delivery
        <select
          value={draft.early ? 'early' : 'late'}
          onChange={(e) => edit({ ...draft, early: e.target.value === 'early' })}
        >
          <option value="early">On receipt · At most once</option>
          <option value="late">After work · Retry until limit</option>
        </select>
      </label>
      <p>
        {draft.early
          ? 'The broker forgets the message immediately. A crash can lose unfinished work.'
          : 'An ACK tells the broker the job finished. If it never arrives, the broker can try again.'}
      </p>
      <details>
        <summary>Workers & delivery</summary>
        {field('workers', 'Workers per queue', 1, 10)}
        {field('batch', 'Batch per worker', 1, 20)}
        {field('process', 'Processing time', 10, 2000, ' ms')}
        {field('capacity', 'Queue capacity', 1, 1000)}
        {toggle('pressure', 'Backpressure')}
        <p>
          When a queue fills, hold new events at the publisher. The outbox also retains unsent work
          across crashes.
        </p>
      </details>
      <details>
        <summary>Retries & dead letters</summary>
        {field('timeout', 'ACK timeout', 50, 5000, ' ms')}
        {field('limit', 'Retry limit', 0, 5)}
        <label className="lp-field">
          Retry strategy
          <select
            value={draft.retry}
            onChange={(e) => edit({ ...draft, retry: e.target.value as Policy['retry'] })}
          >
            {Object.entries(delays).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {draft.retry !== 'immediate' && field('delay', 'Base delay', 50, 2000, ' ms')}
        {toggle('dlq', 'Dead-letter queue')}
        <p>
          Workers send a late ACK 100 ms after work. Allow time for both steps. Early ACK disables
          redelivery.
        </p>
      </details>
      <details>
        <summary>Traffic & failures</summary>
        <label className="lp-row">
          <input
            type="checkbox"
            checked={w.fanout}
            onChange={() => configure({ ...w, fanout: !w.fanout })}
          />
          Pub/Sub · three queues
        </label>
        {change('orders', 'Incoming orders', 1, 500, '')}
        {change('interval', 'Arrival interval', 0, 100)}
        {change('malformed', 'Invalid addresses', 0, w.orders, '')}
        {change('publisher', 'Publisher crash', 0, 30000)}
        {change('crash', 'Shipping worker crash', 0, 30000)}
        {change('second', 'Second worker crash', 0, 30000)}
        <p>
          Zero disables a crash. A new workload clears both histories. Apply settings before saving
          a broker.
        </p>
        <button className="btn" onClick={() => reset(w)}>
          Restart with settings
        </button>
      </details>
    </>
  )
}
