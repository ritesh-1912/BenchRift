import { SlidersHorizontal } from 'lucide-react'
import { protectedPlan, type Policy } from './saga'
export function SagaSettings({ plan, edit }: { plan: Policy; edit: (p: Policy) => void }) {
  function toggle(k: Exclude<keyof Policy, 'mode' | 'limit' | 'delay'>, title: string) {
    return (
      <label className="lp-row">
        <input
          type="checkbox"
          checked={plan[k]}
          onChange={() => edit({ ...plan, [k]: !plan[k] })}
        />
        {title}
      </label>
    )
  }
  return (
    <>
      <h2>
        <SlidersHorizontal />
        Recovery plan
      </h2>
      <label className="lp-field">
        Coordination
        <select
          value={plan.mode}
          onChange={(e) => edit({ ...plan, mode: e.target.value as Policy['mode'] })}
        >
          <option>Orchestration</option>
          <option>Choreography</option>
        </select>
      </label>
      <p>
        {plan.mode === 'Orchestration'
          ? 'One coordinator tells each service what to do next.'
          : 'Each service listens for the previous step’s event. No central coordinator can crash.'}
      </p>
      {toggle('safe', 'Reuse operation keys')}
      {toggle('verify', 'Check records before retrying')}
      {toggle('honest', 'Wait for refund confirmation')}
      <details>
        <summary>Retries & persistence</summary>
        {toggle('durable', 'Save coordinator checkpoints')}
        {toggle('outbox', 'Save outgoing events in an outbox')}
        {toggle('backoff', 'Double each retry delay')}
        <label className="lp-field">
          <span>
            Retry limit <b>{plan.limit}</b>
          </span>
          <input
            type="range"
            min={0}
            max={5}
            value={plan.limit}
            aria-label="Retry limit"
            onChange={(e) => edit({ ...plan, limit: e.target.valueAsNumber })}
          />
        </label>
        <label className="lp-field">
          <span>
            Base delay <b>{plan.delay} ms</b>
          </span>
          <input
            type="range"
            min={100}
            max={2000}
            step={50}
            value={plan.delay}
            aria-label="Base delay"
            onChange={(e) => edit({ ...plan, delay: e.target.valueAsNumber })}
          />
        </label>
        <p>
          A checkpoint remembers the next command after a simulated crash. An outbox preserves a
          payment event that has yet to be sent.
        </p>
      </details>
      <details>
        <summary>Edit workflow</summary>
        <label className="lp-field">
          Service order
          <select
            value={plan.stockFirst ? 'stock' : 'pay'}
            onChange={(e) => edit({ ...plan, stockFirst: e.target.value === 'stock' })}
          >
            <option value="pay">Charge → Reserve</option>
            <option value="stock">Reserve → Charge</option>
          </select>
        </label>
        {toggle('shipping', 'Include Shipping')}
        <label className="lp-field">
          Compensation order
          <select
            value={plan.refundFirst ? 'refund' : 'stock'}
            onChange={(e) => edit({ ...plan, refundFirst: e.target.value === 'refund' })}
          >
            <option value="stock">Release → Refund</option>
            <option value="refund">Refund → Release</option>
          </select>
        </label>
        {toggle('release', 'Release reserved stock')}
        {toggle('refund', 'Refund captured payments')}
        <p>
          Only completed actions need reversing. A fork preserves the step already in progress.
          Apply from start to change the full sequence.
        </p>
      </details>
      <button className="btn" onClick={() => edit({ ...protectedPlan, mode: plan.mode })}>
        Load protected plan
      </button>
    </>
  )
}
