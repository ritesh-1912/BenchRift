import { useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  Database,
  Download,
  Fingerprint,
  Landmark,
  Layers,
  Receipt,
  RefreshCw,
  Search,
  Server,
  Ticket,
  Wallet,
  Wifi,
  Workflow,
} from 'lucide-react'
import { keyOf, price, money, ms, orderName, type Intervention } from './chargePlan'
import type { ChargeRun, Entry, Attempt } from './charge'
import { downloadJSON } from './projects'

type Props = {
  run: ChargeRun
  at: number
  page: string
  seek: (v: number) => void
  tab: (s: string) => void
  live: (kind: Intervention['kind'], count?: number) => void
  locked: boolean
  start: () => void
  now?: ChargeRun['frames'][number]['values']
}
const request = (n: number) => 'REQ-' + String(n).padStart(3, '0')
const route = [
  ['Checkout', CreditCard],
  ['API', Server],
  ['Registry', Fingerprint],
  ['Outbox', Database],
  ['Queue', Layers],
  ['Worker', Workflow],
  ['Provider', Landmark],
  ['Database', Database],
  ['Receipt', Receipt],
] as const
const questions = [
  [
    'Checkout timed out. What do we know?',
    'The payment failed',
    'The outcome is unknown',
    'A missing reply tells us nothing about whether money moved.',
  ],
  [
    'Two servers read an empty registry. What protects the claim?',
    'A single atomic insert',
    'A second read',
    'A unique key lets only one insert win.',
  ],
  [
    'The worker crashed after charging. What comes first?',
    'Send a new charge',
    'Check the provider',
    'The provider may already have the original debit.',
  ],
  [
    'Two orders have the same amount. Are they duplicates?',
    'Check the operation IDs',
    'Always',
    'Each intended purchase needs its own identity.',
  ],
  [
    'A queue delivered a message twice. What should we count?',
    'Only message deliveries',
    'Actual debits per purchase',
    'Successful processing depends on the payment result as well as the transport.',
  ],
]
function Quiz({ lesson }: { lesson: number }) {
  const [answer, select] = useState(0)
  const [q, a, b, why] = questions[lesson]
  return (
    <details className="dc-quiz">
      <summary>Prediction & interview practice</summary>
      <h2>{q}</h2>
      <div className="lp-row">
        {[a, b].map((s, i) => (
          <button
            className="btn"
            key={s}
            aria-pressed={answer === i + 1}
            onClick={() => select(i + 1)}
          >
            {s}
          </button>
        ))}
      </div>
      {answer > 0 && (
        <p role="status">
          {answer === [2, 1, 2, 1, 2][lesson] ? 'Correct. ' : 'Try again. '}
          {why}
        </p>
      )}
      <p>
        Interview prompt · Explain your fix if the API restarts, the key expires and the provider
        cannot answer a lookup.
      </p>
    </details>
  )
}
export function ChargeViews({ run, at, page, seek, tab, live, locked, start, now }: Props) {
  const [left, first] = useState(1),
    [right, second] = useState(2),
    [repeat, quantity] = useState(1)
  const { trace, attempts, focus, input } = run
  const past = trace.filter((e) => e.at <= at),
    moves = past.filter((e) => e.delta)
  const paid = moves.filter((e) => e.delta! > 0)
  const receipts = past.filter((e) => e.step === 'Receipt' && e.text.startsWith('Issued'))
  const writes = new Set(past.filter((e) => e.step === 'Database' && e.ref).map((e) => e.ref))
  const balance = 10000 - moves.reduce((n, e) => n + e.delta!, 0)
  const id = orderName(focus),
    key = keyOf(focus)
  const arrived = at >= run.start
  const timeout = past
    .filter((e) => e.step === 'Checkout')
    .at(-1)
    ?.text.startsWith('Timed out')
  const late = at + 310 > run.end || locked || !arrived
  const state = receipts.length
    ? 'Payment confirmed'
    : timeout
      ? 'Payment timed out'
      : !arrived
        ? 'Upcoming'
        : at === run.start
          ? 'Ready to pay'
          : 'Awaiting confirmation'
  const active = past.filter((e) => e.attempt && e.step !== 'Action').at(-1)
  const detective = (e: Entry) => {
    second(e.attempt || 1)
    first(1)
    seek(e.at)
    tab('Request DNA')
  }
  const download = () =>
    downloadJSON(
      { simulated: true, order: id, amount: price, receipts, transactions: moves },
      'benchrift-' + id,
    )
  const history = (events: Entry[], future = false) => (
    <div className="dc-history">
      {events.map((e, i) => (
        <button className="bk-op" key={i} aria-pressed={at === e.at} onClick={() => seek(e.at)}>
          <small>{ms(e.at)}</small>
          <b>{e.step}</b>
          <span>{e.text}</span>
          <small>
            {e.attempt ? request(e.attempt) : ''}
            {future && e.at > at ? ' · upcoming' : ''}
          </small>
        </button>
      ))}
    </div>
  )
  const list = (a: Attempt) => [
    request(a.id),
    id,
    a.key,
    money(a.amount),
    'Server ' + String.fromCharCode(65 + a.server),
    a.source,
    ms(a.at),
    past.filter((e) => e.attempt === a.id).at(-1)?.text ?? 'Upcoming',
  ]
  const selector = (value: number, set: (n: number) => void, label: string) => (
    <select value={value} aria-label={label} onChange={(e) => set(+e.target.value)}>
      {attempts.map((a) => (
        <option key={a.id} value={a.id}>
          {request(a.id)}
          {a.at > at ? ' · upcoming' : ''}
        </option>
      ))}
      {attempts.length === 1 && value === 2 && <option value={2}>No retry</option>}
    </select>
  )
  const x = list(attempts[left - 1] ?? attempts[0]),
    y = attempts[right - 1] && list(attempts[right - 1])
  const registry = new Map<string, Entry>()
  for (const e of past) if (e.ref && e.expires !== undefined) registry.set(e.step + '/' + e.ref, e)
  const lastAudit = past.filter((e) => e.step === 'Audit').at(-1)
  const excess = paid.slice(1).filter((tx) => !moves.some((m) => m.delta! < 0 && m.ref === tx.ref))
  const notification = (e: Entry, i: number) => (
    <button key={i} className="dc-move" onClick={() => detective(e)}>
      <span>{e.delta! > 0 ? <ArrowUpRight /> : <ArrowDownLeft />}</span>
      <div>
        <b>
          {e.delta! > 0 ? 'Rift Arena' : 'Refund'} · {e.ref}
        </b>
        <small>
          {ms(e.at)} · {request(e.attempt)}
        </small>
      </div>
      <b className={e.delta! < 0 ? 'lp-green' : excess.includes(e) ? 'lp-red' : ''}>
        {e.delta! < 0 ? '+' : '−'}
        {money(Math.abs(e.delta!))}
      </b>
    </button>
  )
  return (
    <>
      {page === 'Checkout' && (
        <>
          <div className="dc-counter">
            <section>
              <h2>
                <Ticket /> Checkout <small>{id}</small>
              </h2>
              <div className="dc-ticket">
                <div className="dc-poster">
                  <small>RIFT ARENA　 /　 LIVE</small>
                  <strong>Afterglow</strong>
                  <div aria-hidden="true">
                    {Array.from({ length: 67 }, (_, i) => (
                      <i
                        key={i}
                        style={{
                          height: 12 + Math.abs(Math.sin(i * 0.39) * Math.cos(i * 0.12)) * 80 + '%',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="dc-stub">
                  <div>
                    <small>Section</small>
                    <b>Premium</b>
                  </div>
                  <div>
                    <small>Seat</small>
                    <b>{focus === 0 ? 'H12' : '#' + (focus + 1)}</b>
                  </div>
                  <div>
                    <small>Total</small>
                    <b>{money(price)}</b>
                  </div>
                </div>
              </div>
              <div className="bk-between">
                <b className={receipts.length ? 'lp-green' : timeout ? 'dc-warn' : ''}>{state}</b>
                <small>
                  {receipts.length} receipt{receipts.length === 1 ? '' : 's'}
                </small>
              </div>
              <button
                className="btn primary"
                disabled={
                  locked ||
                  !arrived ||
                  (!receipts.length && late) ||
                  (!receipts.length &&
                    at > run.start &&
                    !timeout &&
                    input.p.method === 'Disable Pay')
                }
                onClick={() =>
                  receipts.length
                    ? download()
                    : at === run.start
                      ? start()
                      : live(timeout ? 'Retry' : 'Pay')
                }
              >
                {receipts.length ? (
                  <>
                    <Download /> Download receipt
                  </>
                ) : timeout ? (
                  <>
                    <RefreshCw /> Retry payment
                  </>
                ) : (
                  <>
                    <CreditCard /> Pay {money(price)}
                  </>
                )}
              </button>
              {timeout && !receipts.length && (
                <small>Retry uses the current policy in C. The original run stays in A.</small>
              )}
            </section>
            <section>
              <h2>
                <Wallet /> Asha’s wallet <small>Simulated</small>
              </h2>
              <div className="dc-card">
                <div className="bk-between">
                  <strong>
                    Rift <em>Pay</em>
                  </strong>
                  <Wifi />
                </div>
                <div>
                  <small>Available balance</small>
                  <strong>{money(balance)}</strong>
                </div>
                <div className="bk-between">
                  <span>ASHA　 ·　 •••• 1042</span>
                  <span className="dc-circles" aria-hidden="true" />
                </div>
              </div>
              <div className="bk-between">
                <b>Bank activity</b>
                <button className="dc-link" onClick={() => tab('Money ledger')}>
                  Inspect ledger <ArrowRight />
                </button>
              </div>
              {!moves.length && <p>No transactions yet.</p>}
              {moves.slice(-3).reverse().map(notification)}
              {excess.length > 0 && (
                <strong className="lp-red">{excess.length} extra debit(s) detected</strong>
              )}
            </section>
          </div>
          <div className="bk-pad">
            <div className="bk-between">
              <h2>
                <Clock3 />
                Latest event
              </h2>
              <button className="btn" onClick={() => tab('Request DNA')}>
                Trace request <ArrowRight />
              </button>
            </div>
            <p>
              {active
                ? ms(active.at) + ' · ' + active.step + ' · ' + active.text
                : 'Waiting for checkout'}
            </p>
            <Quiz lesson={input.lesson} />
          </div>
        </>
      )}
      {page === 'Architecture' && (
        <div className="bk-pad">
          <h2>
            <Workflow /> Payment path · {id}
          </h2>
          <p>
            Choose a service to inspect its requests. One message can reach the same worker twice.
          </p>
          <div className="bk-route dc-path">
            {route.map(([name, Icon]) => {
              const entries = past.filter((e) => e.step === name)
              return (
                <button
                  key={name}
                  aria-pressed={active?.step === name}
                  onClick={() =>
                    tab(
                      name === 'Registry'
                        ? 'Key registry'
                        : ['Provider', 'Receipt', 'Database'].includes(name)
                          ? 'Money ledger'
                          : 'Request DNA',
                    )
                  }
                >
                  <Icon />
                  <b>{name}</b>
                  <small>
                    {entries.at(-1)?.text ??
                      (name === 'Registry' ? 'No application claim' : 'Waiting')}
                  </small>
                </button>
              )
            })}
          </div>
          <h2>Full workload at {ms(at)}</h2>
          <div className="bk-values">
            {[
              ['Requests', now?.requests],
              ['Deliveries', now?.deliveries],
              ['Worker runs', now?.executions],
              ['Provider calls', now?.calls],
              ['Debits', now?.charges],
              ['Receipts', now?.receipts],
              ['Reused', now?.reused],
              ['Recovered', now?.recovered],
            ].map(([s, n]) => (
              <div key={s}>
                <small>{s}</small>
                <b>{n ?? 0}</b>
              </div>
            ))}
          </div>
          <p>
            Exactly once here means one debit and one receipt per completed purchase. A queue can
            repeat a message. The provider must also recognize the operation or support a reliable
            lookup.
          </p>
          {history(past.slice(-4))}
        </div>
      )}
      {page === 'Request DNA' && (
        <div className="bk-pad">
          <h2>
            <Fingerprint />
            Request DNA
          </h2>
          <p>
            Each attempt gets a new request ID. A safe retry keeps the payment key and amount.
            Highlighted fields differ.
          </p>
          <div className="dc-dna">
            <b>Compare</b>
            {selector(left, first, 'First attempt')}
            {selector(right, second, 'Second attempt')}
            {['Request', 'Order', 'Key', 'Amount', 'Route', 'Trigger', 'Sent', 'Last event'].map(
              (s, i) => (
                <div key={s} className={'dc-diff ' + (y && x[i] !== y[i] ? 'changed' : '')}>
                  <small>{s}</small>
                  <span>{x[i]}</span>
                  <span>{y?.[i] ?? '–'}</span>
                </div>
              ),
            )}
          </div>
          <div className="bk-between">
            <label>
              Retry experiment{' '}
              <select
                aria-label="Retry count"
                value={repeat}
                onChange={(e) => quantity(+e.target.value)}
              >
                {[1, 10, 100, 1000].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button className="btn" disabled={late} onClick={() => live('Retry', repeat)}>
              Send retries in C
            </button>
          </div>
          <h2>Attempt timeline</h2>
          <p>
            Select a step to move all views. The timeline includes upcoming events for the selected
            pair.
          </p>
          {history(
            trace
              .filter((e) => !e.attempt || e.attempt === left || e.attempt === right)
              .slice(0, 100),
            true,
          )}
        </div>
      )}
      {page === 'Key registry' && (
        <div className="bk-pad">
          <h2>
            <Fingerprint />
            Key registry · {id}
          </h2>
          <p>
            {key} identifies one intended payment. A processing claim makes later attempts wait.
            Unknown means the application lacks confirmation.
          </p>
          {!registry.size && (
            <div className="bk-draft">
              No key saved yet for this order. Try the protected preset.
            </div>
          )}
          {[...registry.entries()].slice(-20).map(([k, e]) => (
            <button className="bk-op" key={k} onClick={() => seek(e.at)}>
              <b>{e.ref}</b>
              <span>
                {e.step} · {e.text}
              </span>
              <small>
                {['Expired', 'Evicted', 'Restarted', 'Released'].includes(e.text)
                  ? 'Inactive'
                  : e.expires === -1
                    ? 'Durable'
                    : e.expires! <= at
                      ? 'Expired'
                      : ms(e.expires! - at) + ' left'}
              </small>
            </button>
          ))}
          <div className="lp-row">
            {(['Expire key', 'Restart API', 'Replay request', 'Change amount'] as const).map(
              (k) => (
                <button className="btn" key={k} disabled={late} onClick={() => live(k)}>
                  {k}
                </button>
              ),
            )}
          </div>
          <p>
            These actions run in C. Change amount tries ₹4,999 on the same purchase. Temporary keys
            can expire. A durable order record survives.
          </p>
          {history(
            past
              .filter((e) => ['Registry', 'API', 'Action', 'Provider'].includes(e.step))
              .slice(-12),
          )}
        </div>
      )}
      {page === 'Money ledger' && (
        <div className="bk-pad">
          <h2>
            <Landmark />
            Money ledger · {id}
          </h2>
          <div className="bk-values">
            <div>
              <small>Wallet</small>
              <b>{money(balance)}</b>
            </div>
            <div>
              <small>Recorded debits</small>
              <b>{writes.size}</b>
            </div>
            <div>
              <small>Provider debits</small>
              <b>{paid.length}</b>
            </div>
            <div>
              <small>Extra debits</small>
              <b className={excess.length ? 'lp-red' : ''}>{excess.length}</b>
            </div>
          </div>
          <div className="lp-row">
            <button
              className="btn primary"
              disabled={!arrived || locked}
              onClick={() => live('Reconcile')}
            >
              <Search />
              Run reconciliation
            </button>
            <button
              className="btn"
              disabled={!excess.length || locked || !lastAudit || lastAudit.at < paid.at(-1)!.at}
              onClick={() => live('Refund extras')}
            >
              Refund extra charges
            </button>
          </div>
          <p>
            {lastAudit
              ? 'Last check at ' + ms(lastAudit.at) + ' · ' + lastAudit.text
              : 'Compare the provider with the application to find unrecorded payments and enable refunds.'}{' '}
            Corrections in C preserve earlier debits.
          </p>
          <h2>Duplicate Detective</h2>
          <p>
            Open a debit to follow the request that caused it. The wallet starts at ₹10,000 for each
            simulated order. It can go negative during a stress test.
          </p>
          {moves.slice(-20).reverse().map(notification)}
          {moves.length > 20 && <small>Latest 20 of {moves.length} entries</small>}
          <h2>Application records</h2>
          {history(
            past
              .filter((e) => ['Database', 'Receipt', 'Audit', 'Refund'].includes(e.step))
              .slice(-12),
          )}
          {!writes.size && <p>No successful payment recorded yet.</p>}
        </div>
      )}
    </>
  )
}
