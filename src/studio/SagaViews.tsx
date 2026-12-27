import { useEffect, useRef } from 'react'
import {
  Boxes,
  CheckCircle2,
  CircleDashed,
  CircleX,
  Clock3,
  Coins,
  CreditCard,
  Download,
  GitFork,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Truck,
  Undo2,
  Workflow,
  X,
} from 'lucide-react'
import {
  balance,
  path,
  price,
  type Policy,
  type RecordState,
  type Step,
  type Entry,
  type SagaRun,
} from './saga'
import { downloadJSON } from './projects'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
export const money = (paise: number) => rupees.format(paise / 100)
export const ms = (time: number) => time.toLocaleString('en-US') + ' ms'
const icons = {
  Order: ShoppingBag,
  Payment: CreditCard,
  Inventory: Boxes,
  Shipping: Truck,
  Cancel: CircleX,
  Refund: Undo2,
  Release: RotateCcw,
  Coordinator: Workflow,
}
const committed: Record<Step, string> = {
  Order: 'Order saved',
  Payment: 'Payment captured',
  Inventory: 'Stock reserved',
  Shipping: 'Shipment scheduled',
  Cancel: 'Order cancelled',
  Refund: 'Refund posted',
  Release: 'Stock released',
  Coordinator: 'Checkpoint loaded',
}
export function MapView({
  s,
  log,
  policy,
  selected,
  select,
}: {
  s: RecordState
  log: Entry[]
  policy: Policy
  selected: Step
  select: (k: Step) => void
}) {
  const bus = policy.mode === 'Choreography'
  const route = path(policy)
  const undo: Step[] = policy.refundFirst
    ? ['Cancel', 'Refund', 'Release']
    : ['Cancel', 'Release', 'Refund']
  const active = s.status === 'Running' || s.status === 'Recovering'
  function node(k: Step) {
    const Icon = icons[k]
    const done = log.some((e) => e.title === committed[k])
    const disabled = (k === 'Release' && !policy.release) || (k === 'Refund' && !policy.refund)
    const bad =
      s.failed === k ||
      (s.step === k && !done && ['Review', 'Stalled', 'Uncertain', 'Closed'].includes(s.status))
    const live = (s.next ?? s.step) === k && active && !done
    const skipped =
      (k === 'Release' && s.cancelled && !log.some((e) => e.title === 'Stock reserved')) ||
      (k === 'Refund' && s.cancelled && !s.charges) ||
      (s.cancelled && route.includes(k) && s.failed !== k && !done)
    const state = bad ? 'error' : done ? 'ok' : live ? 'live' : 'idle'
    const StateIcon = bad ? CircleX : done ? CheckCircle2 : live ? Clock3 : CircleDashed
    const status = bad
      ? s.down && s.step === k && s.status !== 'Offline'
        ? 'Offline'
        : s.failed === k
          ? k === 'Inventory' &&
            log.some((e) => e.title === 'Inventory failed' && e.why.includes('last pair'))
            ? 'Sold out'
            : 'Failed'
          : s.status === 'Uncertain'
            ? 'No reply'
            : 'Unresolved'
      : done
        ? k === 'Payment'
          ? money(s.charges * price)
          : k === 'Refund'
            ? money(s.refunds * price)
            : k === 'Inventory' && !s.reserved
              ? 'Released'
              : 'Committed'
        : disabled
          ? 'Disabled'
          : skipped
            ? 'Unneeded'
            : live
              ? 'Processing'
              : 'Waiting'
    return (
      <button
        className={'sg-node ' + state}
        key={k}
        onClick={() => select(k)}
        aria-pressed={k === selected}
        title={'Inspect ' + k + ' failures'}
      >
        <Icon />
        <span>
          <strong>{k}</strong>
          <small>{status}</small>
        </span>
        <StateIcon />
      </button>
    )
  }
  return (
    <div className="sg-map">
      <div className="sg-center">
        {bus ? <GitFork /> : <Workflow />}
        <b>{bus ? 'Event channel' : 'Saga coordinator'}</b>
        <small>
          {bus
            ? '50 ms per hop'
            : s.status === 'Offline'
              ? 'Offline'
              : policy.durable
                ? 'Checkpoints on'
                : 'Memory only'}
        </small>
      </div>
      <div className="sg-caption">
        <b>{bus ? 'Events' : 'Forward steps'}</b>
        <span>Follow the sale →</span>
      </div>
      <div className="sg-path">{route.map(node)}</div>
      <div className="sg-caption reverse">
        <b>Compensation</b>
        <span>← Undo completed steps</span>
      </div>
      <div className="sg-path reverse">{undo.map(node)}</div>
      <div className="sg-ledger">
        <span>
          <ReceiptText /> Receipt <b>{s.receipt}</b>
        </span>
        <span>
          <Coins /> Refund ledger <b>{money(s.refunds * price)}</b>
        </span>
        {balance(s).mismatch ? (
          <strong className="lp-red">Records disagree</strong>
        ) : (
          <small>{s.fault ?? 'BR-' + s.id}</small>
        )}
      </div>
    </div>
  )
}

export function Customer({ s }: { s: RecordState }) {
  const billed = (s.charges - s.refunds) * price
  return (
    <div className="sg-map sg-customer">
      <article>
        <div className="lp-row">
          <PackageCheck />
          <h2>Order BR-{s.id}</h2>
        </div>
        <p>Midnight sneakers · 1 pair</p>
        <div className="sg-row">
          Order total <b>{money(price)}</b>
        </div>
        <div className="sg-row">
          Store status <b>{s.receipt}</b>
        </div>
        <div className="sg-row">
          Account debits <b>{money(s.charges * price)}</b>
        </div>
        <div className="sg-row">
          Credits received <b>{money(s.refunds * price)}</b>
        </div>
        <div className="sg-row">
          Balance from ₹10,000 <b>{money(1000000 - billed)}</b>
        </div>
        <p>
          {balance(s).owed
            ? 'My order was cancelled. Where is my refund?'
            : balance(s).excess
              ? 'I received more than I paid.'
              : s.refunds
                ? 'The credit has arrived.'
                : s.receipt === 'Under review'
                  ? 'Support is checking my order.'
                  : 'Track my order'}
        </p>
      </article>
    </div>
  )
}

export function Eye({ log, t, seek }: { log: Entry[]; t: number; seek: (v: number) => void }) {
  const current = log.filter((e) => e.at <= t).at(-1)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = list.current!
    const active = row.querySelector<HTMLElement>('[aria-current]')
    if (!active) {
      row.scrollTop = 0
      return
    }
    const dy = active.getBoundingClientRect().top - row.getBoundingClientRect().top
    if (dy < 0 || dy + active.offsetHeight > row.clientHeight)
      row.scrollTop += dy - row.clientHeight / 2
  }, [current])
  return (
    <div className="sg-log" ref={list}>
      {log.map((e, i) => (
        <details
          key={i}
          aria-current={e === current ? 'step' : undefined}
          className={e.at > t ? 'future' : ''}
        >
          <summary>
            <span>{ms(e.at)}</span>
            <strong>{e.title}</strong>
            <small>{e.why}</small>
          </summary>
          <div className="lp-row">
            <button className="btn" onClick={() => seek(e.at)}>
              Jump to {ms(e.at)}
            </button>
            <small>
              BR-{e.state.id} / {e.state.next ?? e.state.step} · Attempt {e.state.attempt} ·{' '}
              {e.state.status}
            </small>
          </div>
          <pre>
            {JSON.stringify(
              {
                operationKey: 'BR-' + e.state.id + '/' + (e.state.next ?? e.state.step),
                receipt: e.state.receipt,
                chargePaise: e.state.charges * price,
                refundPaise: e.state.refunds * price,
                stockHeld: e.state.reserved,
                checked: e.state.checked,
              },
              null,
              2,
            )}
          </pre>
        </details>
      ))}
    </div>
  )
}

export function Ledger({ s }: { s: RecordState }) {
  const b = balance(s),
    net = (s.charges - s.refunds) * price
  return (
    <div className="sg-money">
      <div>
        <small>Customer · Started at ₹10,000</small>
        <b>{money(1000000 - net)}</b>
      </div>
      <div>
        <b>{money(s.charges * price)} →</b>
        <small>Charges · BR-{s.id}</small>
        <b>← {money(s.refunds * price)}</b>
        <small>Credits received</small>
      </div>
      <div>
        <small>Store · Net collected</small>
        <b>{money(net)}</b>
      </div>
      <p>
        Owed {money(b.owed * price)} · Excess refunds {money(b.excess * price)} · Duplicate charges{' '}
        {b.duplicate} · Reservation {s.reserved ? 'held' : 'clear'}
      </p>
    </div>
  )
}
export function Comparison({
  a,
  b,
  delta,
  first,
  close,
}: {
  a: SagaRun
  b: SagaRun | null
  delta: number
  first: () => void
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const runs = b ? [a, b] : [a]
  const rows = [
    ['Orders', 'orders'],
    ['Fulfilled', 'fulfilled'],
    ['Cancelled', 'cancelled'],
    ['Collected', 'charged'],
    ['Returned', 'refunded'],
    ['Customer owed', 'owed'],
    ['Excess refunds', 'excess'],
    ['Duplicate charges', 'duplicates'],
    ['Stranded reservations', 'stock'],
    ['Receipt mismatches', 'mismatch'],
    ['Unresolved orders', 'open'],
    ['Step attempts', 'attempts'],
    ['Record checks', 'checks'],
    ['Repeats prevented', 'prevented'],
    ['Last event', 'last'],
  ] as const
  return (
    <dialog ref={ref} className="lp-report" aria-labelledby="saga-report" onCancel={close}>
      <div className="lp-row">
        <h2 id="saga-report">Transaction report</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      <p>Full simulated outcomes · Seed {a.setup.seed} · 60 s limit</p>
      <table>
        <thead>
          <tr>
            <th>Outcome</th>
            <th>A · Original</th>
            {b && <th>B · Intervention</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(([title, k]) => (
            <tr key={k}>
              <td>{title}</td>
              {runs.map((r, i) => (
                <td key={i}>
                  {['charged', 'refunded', 'owed', 'excess'].includes(k)
                    ? money(r.metrics[k])
                    : k === 'last'
                      ? ms(r.metrics.last)
                      : r.metrics[k]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {delta >= 0 ? (
        <button className="btn" onClick={first}>
          First difference · {ms(delta)}
        </button>
      ) : (
        <p>{b ? 'Same sequence of service events.' : 'Make a change to compare both runs.'}</p>
      )}
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-saga-1',
              simulated: true,
              currency: 'INR',
              moneyUnit: 'paise',
              firstDifference: delta < 0 ? null : delta,
              runs,
            },
            'benchrift-saga',
          )
        }
      >
        <Download />
        Export report
      </button>
    </dialog>
  )
}
