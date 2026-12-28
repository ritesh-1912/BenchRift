import { useRef, useEffect, useState } from 'react'
import { Crown, Truck, ScrollText, Printer, Download, X } from 'lucide-react'
import { letter, times } from './council'
import type { Result, Snap } from './consensus'
import { downloadJSON } from './projects'
export const ms = (n: number) => (n < 0 ? '–' : n.toLocaleString('en-US') + ' ms')
type Props = { run: Result; snap: Snap; seek: (n: number) => void }
export function Election({ run, snap, seek }: Props) {
  const [pick, select] = useState(-1)
  const { ballots, majority } = run
  const latest = ballots.filter((b) => b.at <= snap.at).length - 1
  const vote = ballots[pick >= 0 && pick <= latest ? pick : latest]
  if (!vote)
    return (
      <div className="kg-pad">
        <h2>
          <Crown />
          Term 7 · A leads
        </h2>
        <p>
          A sends a regular message called a heartbeat. A voter that stops hearing it starts an
          election when its countdown expires.
        </p>
        {ballots.length > 0 && (
          <button className="btn" onClick={() => seek(ballots[0].at)}>
            First election
          </button>
        )}
      </div>
    )
  const answers = vote.answers.map((s, j) => (vote.replies[j] <= snap.at ? s : 'Awaiting reply'))
  const yes = (s: string) => s === 'Granted' || s === 'Self vote'
  const count = answers.filter(yes).length
  return (
    <div className="kg-pad">
      <div className="kg-between">
        <h2>
          <Crown /> Candidate {letter(vote.who)} · Term {vote.term}
        </h2>
        <select
          aria-label="Election round"
          value={pick <= latest ? pick : -1}
          onChange={(e) => select(+e.target.value)}
        >
          <option value={-1}>Latest election</option>
          {ballots.slice(0, latest + 1).map((b, i) => (
            <option key={i} value={i}>
              {letter(b.who)} · T{b.term} · {ms(b.at)}
            </option>
          ))}
        </select>
      </div>
      <div className="kg-score">
        {count} / {snap.nodes.length} votes ·{' '}
        {count >= majority ? 'Elected' : 'Needs ' + (majority - count) + ' more'}
      </div>
      <div className="kg-bar">
        {answers.map((s, i) => (
          <span className={yes(s) ? 'yes' : ''} key={i} />
        ))}
      </div>
      {answers.map((s, i) => (
        <details key={i} className="kg-ballot">
          <summary>
            Server {letter(i)}　<b className={yes(s) ? 'lp-green' : ''}>{s}</b>
          </summary>
          <p>
            {s === 'Granted'
              ? 'The voter had a free vote and the candidate passed the active history rule.'
              : s === 'Self vote'
                ? 'A candidate starts by voting for itself.'
                : s === 'Already voted'
                  ? 'This voter already chose another candidate in this term.'
                  : s === 'Log behind'
                    ? 'The candidate’s last log term is older, or its log is shorter in the same term.'
                    : s === 'Older term'
                      ? 'The voter has moved to a newer term.'
                      : 'The candidate has no answer yet. A silent voter cannot count towards the majority.'}
          </p>
        </details>
      ))}
      <p>
        Each voter gets one vote per term. A majority elects the leader. Each new write still needs
        replication.
      </p>
    </div>
  )
}
export function Logs({ snap, seek }: Props) {
  const [index, choose] = useState(0),
    [server, select] = useState(0)
  const max = Math.max(...snap.nodes.map((n) => n.log.length)),
    target = Math.min(max, index || max)
  const slots = times(Math.min(max, 5)).map(
    (i) => Math.min(Math.max(target - 3, 0), Math.max(0, max - 5)) + 1 + i,
  )
  const row = snap.nodes[server] ?? snap.nodes[0],
    entry = row.log[target - 1]
  return (
    <div className="kg-pad">
      <div className="kg-between">
        <h2>
          <ScrollText /> Replication log
        </h2>
        <button className="btn" onClick={() => choose(0)}>
          Latest entry
        </button>
      </div>
      <p>
        Each column is a position in the history. A number identifies a batch. M and K mark Meera
        and Kabir. Select a cell to see who wrote it.
      </p>
      {!!max && (
        <label className="lp-field">
          <span>
            Log position{' '}
            <b>
              {target} / {max}
            </b>
          </span>
          <input
            type="range"
            min="1"
            max={max}
            value={target}
            onChange={(e) => choose(+e.target.value)}
          />
        </label>
      )}
      <div
        className="kg-matrix"
        style={{
          gridTemplateColumns: '30px repeat(' + Math.max(1, slots.length) + ',minmax(0,1fr))',
        }}
      >
        <span />
        {slots.map((i) => (
          <small key={i}>#{i}</small>
        ))}
        {snap.nodes.map((n, j) => (
          <div style={{ display: 'contents' }} key={j}>
            <b>{letter(j)}</b>
            {slots.map((i) => {
              const e = n.log[i - 1]
              return (
                <button
                  key={i}
                  className={!e ? '' : i <= n.commit ? 'kg-done' : 'kg-wait'}
                  aria-pressed={j === server && i === target}
                  aria-label={
                    'Server ' +
                    letter(j) +
                    ' entry ' +
                    i +
                    ' · ' +
                    (e ? (e.person?.[0] ?? (e.count ? e.id : '•')) : '–')
                  }
                  onClick={() => {
                    choose(i)
                    select(j)
                  }}
                >
                  {e ? (e.person?.[0] ?? (e.count ? e.id : '•')) : '–'}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="kg-between">
        <small>Green · committed　 Gold · pending　 • · term marker</small>
        {snap.nodes.some((n) => n.log.some((e) => e.person)) && (
          <button
            className="btn"
            onClick={() => {
              const j = snap.nodes.findIndex((n) => n.log.some((e) => e.person))
              select(j)
              choose(snap.nodes[j].log.findIndex((e) => e.person) + 1)
            }}
          >
            Find assignment
          </button>
        )}
      </div>
      {entry ? (
        <>
          <h2>
            {letter(server)} · #{target} · {target <= row.commit ? 'Committed' : 'Pending'}
          </h2>
          <p>
            {entry.person
              ? 'BR-1042 · ' + entry.person
              : entry.count
                ? entry.count + ' orders'
                : 'New leader marker'}{' '}
            · Written by {letter(entry.by)} in term {entry.term}.{' '}
            {snap.nodes.filter((n) => n.log[target - 1]?.id === entry.id).length} copies match this
            entry.
          </p>
          <button className="btn" onClick={() => seek(entry.at)}>
            Written at {ms(entry.at)}
          </button>
        </>
      ) : (
        <p>No entry at this position yet.</p>
      )}
    </div>
  )
}
export function Customer({ run, snap, seek }: Props) {
  const history = run.deliveries.filter((d) => d.at <= snap.at)
  const committed = new Set(
    snap.nodes.flatMap((b) => b.log.slice(0, b.commit).find((e) => e.person)?.person ?? []),
  )
  return (
    <div className="kg-pad">
      <h2>
        <Truck /> Asha · BR-1042
      </h2>
      <div className="kg-receipt">
        <small>Midnight Runners · ₹4,999</small>
        <strong className={snap.decisions > 1 ? 'lp-red' : ''}>
          {!snap.decisions
            ? 'Waiting for pickup'
            : snap.decisions === 1
              ? 'One courier dispatched'
              : snap.decisions + ' dispatches for one order'}
        </strong>
        <span>
          Committed assignment · {committed.size ? [...committed].join(' / ') : 'Pending'}
        </span>
      </div>
      {history.map((d, i) => (
        <button className="kg-event" key={i} onClick={() => seek(d.at)}>
          <small>{ms(d.at)}</small>
          <b>
            {d.person} · {d.status}
          </b>
          <small>
            {d.reason} · token {d.token}
          </small>
        </button>
      ))}
      {!history.length && run.deliveries.length > 0 && (
        <button className="btn" onClick={() => seek(run.deliveries[0].at)}>
          First dispatch
        </button>
      )}
      <p>
        Repairing a database cannot recall a courier. A fencing token lets the service reject older
        leaders after seeing a higher token. Checking the order ID prevents a repeat pickup.
      </p>
    </div>
  )
}
export function explain({ stats: s, deliveries }: Result) {
  if (s.lost)
    return (
      s.lost +
      ' committed orders disappeared from every surviving committed log. Check the candidate’s log before voting.'
    )
  if (s.decisions === 1 && s.assigned && s.assigned !== s.first)
    return (
      s.first +
      ' left, but the committed assignment names ' +
      s.assigned +
      '. Rewind to before the first dispatch. Blocking a retry cannot change the courier already on the way.'
    )
  if (s.duplicates)
    return deliveries.some((d) => d.reason === 'Local approval')
      ? 'A courier left on local approval. Wait for a majority commit before dispatch.'
      : 'A command ran more than once. Check both the authority token and order ID at the delivery service.'
  if (!s.unified)
    return 'The histories have not converged. Inspect missing links, unavailable voters and overlapping election timers.'
  if (!s.decisions)
    return 'No pickup succeeded. Restore a majority and allow enough time for an election.'
  if (s.recovery > 1000)
    return 'The replacement took more than a second. Try a shorter timeout with room for network delays.'
  if (s.won)
    return 'One courier left and the voters agree. Check the order history to see when the decision became final.'
  return 'Compare the election, dispatch history and final log with the challenge goal.'
}
export function CouncilReport({ runs, close }: { runs: (Result | null)[]; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const data = runs.flatMap((r, i) => (r ? [{ ...r, branch: 'ABC'[i] }] : []))
  const rows: [string, (s: Result['stats']) => number | string][] = [
    ['Dispatched', (s) => s.decisions],
    ['First courier', (s) => s.first ?? '–'],
    ['Agreed assignment', (s) => s.assigned ?? '–'],
    ['Duplicate pickups', (s) => s.duplicates],
    ['Stale tokens blocked', (s) => s.denied],
    ['Retries blocked', (s) => s.repeats],
    ['Conflicting commits', (s) => s.diverged],
    ['Lost orders', (s) => s.lost],
    ['Logs agree', (s) => (s.unified ? 'Yes' : 'No')],
    ['Orders offered', (s) => s.orders],
    ['Orders committed', (s) => s.confirmed],
    ['Never committed', (s) => s.orders - s.confirmed],
    ['P95 commit', (s) => ms(s.p95)],
    ['Election attempts', (s) => s.elections],
    ['Replacement after split / crash', (s) => ms(s.recovery)],
    ['No reachable majority leader', (s) => ms(s.unavailable)],
    ['Longest interruption', (s) => ms(s.longest)],
    ['Peak lag · entries', (s) => s.highestLag],
    ['Messages sent', (s) => s.sent],
    ['Dropped', (s) => s.dropped],
  ]
  return (
    <dialog
      ref={ref}
      onCancel={close}
      className="lp-report tr-report kg-report"
      aria-label="Consensus report"
    >
      <div className="kg-between">
        <h2>Consensus report</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      {data.map((r) => (
        <p key={r.branch}>
          <strong>
            {r.branch} · {r.input.p.majority ? 'Majority' : 'Local'}
            {r.input.fork ? ' after ' + ms(r.input.fork.at) : ''} ·{' '}
            {r.input.custom || r.input.free ? 'Free play' : r.stats.won ? 'Passed' : 'Review'}{' '}
          </strong>
          {explain(r)}
        </p>
      ))}
      <table>
        <thead>
          <tr>
            <th>Simulation</th>
            {data.map((r) => (
              <th key={r.branch}>{r.branch}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([s, read]) => (
            <tr key={s}>
              <td>{s}</td>
              {data.map((r) => (
                <td key={r.branch}>{read(r.stats)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        30 s simulation. Orders arrive in batches for 25 s. P95 covers committed orders. Replacement
        is the first election win after 3 s. Reachability checks two-way links and running servers,
        before message loss.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-consensus-1',
              simulated: true,
              runs: data.map(({ branch, input, stats, events, ballots, deliveries, frames }) => ({
                branch,
                input,
                stats,
                events,
                ballots,
                deliveries,
                final: frames.at(-1),
              })),
            },
            'benchrift-consensus',
          )
        }
      >
        <Download /> Export report
      </button>
      <button className="btn" onClick={() => window.print()}>
        <Printer /> Print / PDF
      </button>
    </dialog>
  )
}
