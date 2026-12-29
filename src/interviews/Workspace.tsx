import { coach } from './maya/coach'
import { useState, useEffect, useRef } from 'react'
import {
  Database,
  Play,
  Check,
  Calculator,
  ArrowUpRight,
  Layers,
  Lightbulb,
  RotateCcw,
} from 'lucide-react'
import { Diagram } from '../studio/Diagram'
import { cacheKind, type Graph } from '../studio/graph'
import { cases, fmt, requirements, tests, surprises } from './cases'
import {
  estimates,
  right,
  example,
  issues,
  signature,
  request,
  fresh,
  contract,
  protocols,
} from './design'
import { attempts, ask, mark, follow, say, recordTest, apiKey, schemaKey } from './session'
import type { Work } from './Room'

export function Requirements({ x, put }: Work) {
  const s = cases[x.caseId],
    list = requirements(s)
  return (
    <div className="iv-pad">
      <div className="iv-line">
        <span className="iv-kicker">01　/　Clarify the brief</span>
        <b className="iv-chip">{x.asked.length} of 10 discovered</b>
      </div>
      <h2>{s.brief}</h2>
      <progress value={x.asked.length} max={10} aria-label="Requirements discovered" />
      <p>
        {x.brief
          ? 'The complete brief is open. Only topics you discovered beforehand count toward the score.'
          : x.mode
            ? 'Ask Maya your own questions. Try to uncover the use cases and constraints before drawing.'
            : 'Choose a question or type your own to Maya. A functional requirement describes a feature. A constraint describes how well it needs to work.'}
      </p>
      <div className="iv-questions">
        {list.map(([name, q, reply], i) =>
          x.asked.includes(i) || x.brief ? (
            <article className="iv-question answered" key={name}>
              <b>
                {x.asked.includes(i) ? <Check /> : <Lightbulb />}
                {name}
              </b>
              <p>{reply}</p>
            </article>
          ) : x.mode === 0 ? (
            <button
              className="iv-question"
              key={name}
              onClick={() => put(x.caseId === 0 ? coach(x, q) : ask(x, q))}
            >
              <small>{name}</small>
              <span>
                {q}
                <ArrowUpRight />
              </span>
            </button>
          ) : null,
        )}
      </div>
      {!x.brief && x.asked.length < 10 && (
        <details>
          <summary>Reveal remaining requirements</summary>
          <p>Revealing locks the discovery score. You can still ask questions.</p>
          <button
            className="btn"
            onClick={() => put(mark({ ...x, brief: true }, 'Revealed remaining requirements'))}
          >
            Reveal brief
          </button>
        </details>
      )}
    </div>
  )
}
export function Estimates({ x, put }: Work) {
  const s = cases[x.caseId],
    sheet = estimates(s)
  const [users, count] = useState(s.audience),
    [interval, every] = useState(s.seconds)
  return (
    <div className="iv-pad">
      <span className="iv-kicker">02　/　Size the system</span>
      <h2>How much traffic will arrive?</h2>
      <p>
        Use a read server rated at 2,000 requests per second. Leave 30% headroom. Write estimates as
        numbers without commas. We allow 2% for rounding.
      </p>
      {x.mode === 0 && (
        <div className="iv-call">
          <b>
            <Calculator /> Explore read demand
          </b>
          <div className="iv-grid">
            <label>
              Concurrent users · {fmt(users)}
              <input
                type="range"
                aria-label="Concurrent users"
                value={users}
                min={10000}
                max={3000000}
                step={10000}
                onChange={(e) => count(+e.target.value)}
              />
            </label>
            <label>
              Seconds between reads · {interval}
              <input
                type="range"
                aria-label="Seconds between reads"
                value={interval}
                min={1}
                max={60}
                onChange={(e) => every(+e.target.value)}
              />
            </label>
          </div>
          <strong>
            {fmt(users / interval)} reads/s → {fmt(Math.ceil(users / interval / 1400))} read servers
          </strong>
          <small>Explore freely. Assessment uses the original brief.</small>
        </div>
      )}
      <div className="iv-grid">
        {sheet.map(([label, n, formula], i) => (
          <label key={label}>
            {label}
            <input
              type="number"
              aria-label={label}
              min="0"
              step="any"
              placeholder="Your estimate"
              value={x.answers[i]}
              onChange={(e) =>
                put({
                  ...x,
                  submitted: false,
                  answers: x.answers.map((a, j) => (i === j ? e.target.value : a)),
                })
              }
            />
            {x.submitted && (
              <small className={right(s, x.answers, i) ? 'iv-good' : 'iv-warn'}>
                {right(s, x.answers, i) ? 'Matched' : 'Review'}
                {!x.mode ? ' · ' + formula + ' = ' + fmt(n) : ''}
              </small>
            )}
          </label>
        ))}
      </div>
      <div className="iv-row">
        <button
          className="btn primary"
          onClick={() =>
            put(
              mark(
                say(
                  { ...x, submitted: true },
                  'Now include writes. If reads and writes share an API pool, how many servers do you need?',
                ),
                'Submitted estimates',
              ),
            )
          }
        >
          Submit estimates
        </button>
        {x.submitted && (
          <button
            className="btn"
            disabled={!(+x.answers[0] > 0 && +x.answers[1] > 0)}
            onClick={() => {
              const servers = Math.min(500, Math.ceil((+x.answers[0] + +x.answers[1]) / 1400))
              put(
                mark(
                  { ...x, design: { ...x.design, fleet: { ...x.design.fleet, servers } } },
                  'Applied ' + servers + ' API copies',
                ),
              )
            }}
          >
            Apply reads + writes to fleet
          </button>
        )}
      </div>
      {x.submitted && (
        <p>
          {sheet.filter((_, i) => right(s, x.answers, i)).length}/8 matched · current fleet{' '}
          {x.design.fleet.servers} copies. Applying estimates rounds up and caps at 500.
        </p>
      )}
    </div>
  )
}
function Fleet({ x, put }: Work) {
  const f = x.design.fleet
  const patch = (v: Partial<typeof f>, name: string) =>
    put(mark({ ...x, design: { ...x.design, fleet: { ...f, ...v } } }, name))
  return (
    <div className="iv-fleet">
      <div className="iv-grid">
        {(['servers', 'shards'] as const).map((k, i) => (
          <label key={k}>
            {i ? 'Partitions per database' : 'Copies per API or worker'}
            <input
              type="number"
              min={1}
              max={i ? 100 : 500}
              value={f[k]}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const n = Math.min(i ? 100 : 500, Math.max(1, Math.round(+e.target.value)))
                patch({ [k]: n }, 'Set ' + k + ' to ' + n)
              }}
            />
          </label>
        ))}
      </div>
      <div className="iv-row">
        {(['elastic', 'standby', 'guard'] as const).map((k, i) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={f[k]}
              onChange={() => patch({ [k]: !f[k] }, (f[k] ? 'Disabled ' : 'Enabled ') + k)}
            />
            {['Elastic capacity', 'Remote standby', 'Verify before promotion'][i]}
          </label>
        ))}
      </div>
      <small>
        Interview scale · Each API copy serves twice its Studio rate. A database partition or worker
        copy serves 10× its base rate. A queue admits 100× its rate. The opening API starts at
        2,000/s per copy.
      </small>
    </div>
  )
}
export function Architecture({ x, put }: Work) {
  const g = x.design.graph
  const [prev, keep] = useState<Graph[]>([]),
    [version, freshView] = useState(0)
  const change = (graph: Graph, label = '') => {
    const added = graph.parts.filter((v) => !g.parts.some((a) => a.id === v.id))
    const n = added.find((v) => cacheKind(v.kind)) ?? added[0]
    keep([...prev.slice(-14), g])
    const next = { ...x, design: { ...x.design, graph } }
    put(
      mark(
        n ? say(next, follow(n, cases[x.caseId])) : next,
        label ||
          (n
            ? 'Added ' + n.name
            : graph.parts.length < g.parts.length
              ? 'Removed component'
              : graph.wires.length !== g.wires.length
                ? 'Updated connections'
                : 'Edited the design'),
      ),
    )
  }
  return (
    <div className="iv-pad iv-design">
      <span className="iv-kicker">03　/　Architecture</span>
      <h2>Draw the request path</h2>
      <p>
        Drag a component onto a line to insert it, or use the inspector. The client sends reads and
        writes. Cache hits serve reads only. A write needs a server and a database before the
        response.
      </p>
      <div className="iv-row">
        {!x.mode && (
          <button
            className="btn"
            onClick={() => {
              change(example(true), 'Loaded cached example')
              freshView(version + 1)
            }}
          >
            <Layers />
            Cached example
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            change({ name: 'Blank', parts: [], wires: [] }, 'Started a blank canvas')
            freshView(version + 1)
          }}
        >
          Blank canvas
        </button>
        <button
          className="btn"
          disabled={!prev.length}
          onClick={() => {
            put(mark({ ...x, design: { ...x.design, graph: prev.at(-1)! } }, 'Undid canvas change'))
            keep(prev.slice(0, -1))
            freshView(version + 1)
          }}
        >
          <RotateCcw />
          Undo
        </button>
      </div>
      <div className="iv-whiteboard br-studio">
        <Diagram
          boardLabel="Test this design in Verify"
          key={version}
          g={g}
          issues={issues(g)}
          playing={false}
          change={change}
          tick={0}
        />
      </div>
      <Fleet x={x} put={put} />
    </div>
  )
}
export function Api({ x, put }: Work) {
  const s = cases[x.caseId],
    d = x.design
  const [i, pick] = useState(2),
    [key, header] = useState('OP-1042')
  const [body, write] = useState(JSON.stringify({ id: s.sample, customer: 'Asha' }, null, 2)),
    [t, advance] = useState(0),
    [state, store] = useState(fresh),
    [reply, respond] = useState('')
  const a = d.apis[i]
  const edit = (patch: Partial<typeof a>) =>
    put({ ...x, design: { ...d, apis: d.apis.map((v, j) => (j === i ? { ...a, ...patch } : v)) } })
  function send() {
    try {
      const result = request(d, i, JSON.parse(body), key, t, state, s)
      store(result.ledger)
      respond(result.code + ' · ' + result.message)
      const next = {
        ...x,
        apiTests: [...x.apiTests.slice(-49), { index: i, status: result.code, key: apiKey(d) }],
      }
      put(
        mark(
          result.ledger.effects > 1 ? say(next, s.risk) : next,
          a.method + ' ' + a.path + ' · ' + result.code,
        ),
      )
    } catch {
      respond('Invalid JSON. Check the request body.')
    }
  }
  return (
    <div className="iv-pad">
      <span className="iv-kicker">04　/　API contract</span>
      <h2>Test a request locally</h2>
      <p>
        Define six routes. The contract uses the selected operation, method and path. Test a hold
        first, then confirm twice with the same key. The test record resets when you leave this tab.
      </p>
      <div className="iv-api">
        {d.apis.map((v, j) => (
          <button
            key={j}
            aria-pressed={i === j}
            onClick={() => {
              pick(j)
              respond('')
            }}
          >
            <small>{['List', 'Inspect', 'Hold', 'Confirm', 'Status', 'Release'][j]}</small>
            <b>
              {v.method} {v.path}
            </b>
          </button>
        ))}
      </div>
      <div className="iv-row">
        <select
          aria-label="HTTP method"
          value={a.method}
          onChange={(e) => edit({ method: e.target.value })}
        >
          {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <input
          aria-label="Endpoint path"
          value={a.path}
          maxLength={80}
          onChange={(e) => edit({ path: e.target.value })}
        />
      </div>
      {!contract(d, i) && (
        <p className="iv-warn">
          Use {protocols(s)[i].join(' ')} or a distinct equivalent route with the same method and ID
          placeholder.
        </p>
      )}
      <label>
        Request body · use {s.sample} for the example ID
        <textarea
          aria-label="Request body"
          className="iv-code"
          value={body}
          maxLength={600}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <label>
        Idempotency key
        <input value={key} maxLength={80} onChange={(e) => header(e.target.value)} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={d.dedupe}
          onChange={() =>
            put(mark({ ...x, design: { ...d, dedupe: !d.dedupe } }, 'Changed retry protection'))
          }
        />
        Reuse the first result for a repeated key
      </label>
      <div className="iv-row">
        <button className="btn primary" onClick={send}>
          <Play />
          Send request
        </button>
        <button className="btn" onClick={() => advance(t + 300)}>
          Advance 5 min
        </button>
        <button
          className="btn"
          onClick={() => {
            store(fresh())
            advance(0)
            respond('')
          }}
        >
          Reset record
        </button>
      </div>
      <div className="iv-call" role="status">
        <b>{reply || 'Ready for a local request'}</b>
        <p>
          Clock {t}s ·{' '}
          {state.owner && (!d.schema.expiry || state.confirmed || t < state.until)
            ? state.owner
            : 'Available'}{' '}
          · {state.effects} confirmation effects
        </p>
      </div>
    </div>
  )
}
export function Schema({ x, put }: Work) {
  const s = cases[x.caseId],
    d = x.design
  const [busy, work] = useState(false),
    [error, fail] = useState('')
  const abort = useRef<AbortController | null>(null),
    latest = useRef(x)
  latest.current = x
  useEffect(() => () => abort.current?.abort(), [])
  async function check() {
    const job = new AbortController()
    abort.current = job
    work(true)
    fail('')
    try {
      const { runSQL } = await import('./sql')
      const sql = await runSQL(x.caseId, d, job.signal)
      if (!job.signal.aborted) put(mark({ ...latest.current, sql }, sql.label))
    } catch {
      if (!job.signal.aborted) fail('Local SQL could not complete. Check browser memory and retry.')
    } finally {
      work(false)
    }
  }
  return (
    <div className="iv-pad">
      <span className="iv-kicker">05　/　Data model</span>
      <h2>One record, two claimants</h2>
      <p>
        {s.conflict} Adjust the proposed schema. A primary key identifies a row. A foreign key
        checks that the parent exists. A unique constraint rejects duplicate claims.
      </p>
      <div className="iv-schema">
        {[
          ['resources', 'PK　ref', 'holder'],
          [
            s.action,
            (d.schema.foreign ? 'FK　' : '') + s.key + (d.schema.unique ? ' · UNIQUE' : ''),
            'customer' + (d.schema.index ? ' · INDEX' : ''),
            'expires_at',
          ],
          [s.final, 'operation_key' + (d.dedupe ? ' · UNIQUE' : ''), 'status'],
        ].map((table, i) => (
          <article key={i}>
            <b>
              <Database />
              {table[0]}
            </b>
            {table.slice(1).map((v) => (
              <span key={v}>{v}</span>
            ))}
          </article>
        ))}
      </div>
      {(['unique', 'atomic', 'foreign', 'index', 'expiry'] as const).map((k, i) => (
        <label key={k}>
          <input
            type="checkbox"
            disabled={busy}
            checked={d.schema[k]}
            onChange={() =>
              put(
                mark(
                  { ...x, design: { ...d, schema: { ...d.schema, [k]: !d.schema[k] } } },
                  (d.schema[k] ? 'Disabled ' : 'Enabled ') + k,
                ),
              )
            }
          />
          {
            [
              'Allow only one active claim per resource',
              'Claim only if still available in one atomic update',
              'Require a valid parent record',
              'Index customer lookups',
              'Release pending holds after five minutes',
            ][i]
          }
        </label>
      ))}
      <p>
        DuckDB runs two local connections against the first two tables. Both read the same initial
        state, then attempt to claim it. API confirmation is simulated separately.
      </p>
      <div className="iv-row">
        <button className="btn primary" disabled={busy} onClick={check}>
          <Play />
          {busy ? 'Checking…' : 'Run SQL check'}
        </button>
        {busy && (
          <button className="btn" onClick={() => abort.current?.abort()}>
            Cancel
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {x.sql && (
        <div className="iv-call">
          <b>
            {x.sql.key !== schemaKey(d) ? 'Previous schema · ' : ''}
            {x.sql.label}
          </b>
          {x.sql.steps.map((r, i) => (
            <details key={i}>
              <summary>
                {r.connection} · {r.label} · {r.ms.toFixed(1)} ms
              </summary>
              <code>{r.sql}</code>
              <p>{r.result}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  )
}

export function Verification({ x, put }: Work) {
  const [round, test] = useState(x.proofs.at(-1)?.test ?? 0),
    [error, fail] = useState('')
  const s = cases[x.caseId],
    last = [...x.proofs].reverse().find((v) => v.test === round),
    blocked = issues(x.design.graph)[0]
  const stale = last && last.signature !== signature(x.design, x.claim)
  const cap = x.mode === 2 && attempts(x) >= 10
  const pick = (n: number) => {
    test(n)
    fail('')
    put(mark(say(x, surprises(s)[n]), 'Discussed ' + tests[n]))
  }
  return (
    <div className="iv-pad">
      <span className="iv-kicker">06　/　Prove your design</span>
      <h2>What can your system handle?</h2>
      <p>
        These are modeled one-second peaks. The brief sets a minimum for demand and a maximum for
        latency, recovery and cost. Make stricter claims if you wish.
      </p>
      <div className="iv-claims">
        {(['reads', 'writes', 'ms', 'budget', 'recovery'] as const).map((k, i) => (
          <label key={k}>
            {['Reads/s', 'Writes/s', 'P95 ms', 'Credits', 'Recovery s'][i]}
            <input
              type="number"
              min={1}
              max={10000000}
              value={x.claim[k]}
              onFocus={(e) => e.target.select()}
              onChange={(e) =>
                put({
                  ...x,
                  claim: {
                    ...x.claim,
                    [k]: Math.max(1, Math.min(10000000, Math.round(+e.target.value))),
                  },
                })
              }
            />
          </label>
        ))}
      </div>
      <Fleet x={x} put={put} />
      <div className="iv-grid iv-tests">
        {tests.map((v, i) => (
          <button key={v} aria-pressed={round === i} onClick={() => pick(i)}>
            {v}
            {x.proofs.some(
              (t) => t.test === i && t.pass && t.signature === signature(x.design, x.claim),
            ) && <Check />}
          </button>
        ))}
      </div>
      <div className="iv-call">
        <b>Maya</b>
        {surprises(s)[round]}
      </div>
      <div className="iv-row">
        <button
          className="btn primary"
          disabled={!!blocked || cap}
          onClick={() => {
            try {
              put(recordTest(x, round))
              fail('')
            } catch (e) {
              fail(String(e))
            }
          }}
        >
          <Play />
          Run verification
        </button>
        <small>
          {attempts(x)} {x.mode === 2 ? '/ 10' : 'recorded'} tests
        </small>
      </div>
      {(error || blocked || cap) && (
        <p className="iv-warn">
          {error || blocked || 'Test limit reached. Defend your best design.'}
        </p>
      )}
      {last && (
        <div className="iv-proof" role="status">
          <h3>
            {stale ? 'Earlier design · run again' : last.pass ? 'Claim supported' : 'Review needed'}
          </h3>
          <div className="iv-grid">
            {[
              ['Reads served', fmt(last.completed) + ' / ' + fmt(last.read)],
              ['Writes served', fmt(last.accepted) + ' / ' + fmt(last.write)],
              ['Estimated read P95', last.p95 ? last.p95 + ' ms' : 'No reads'],
              ['Cost', last.cost + ' / ' + last.budget + ' credits'],
              ['Concurrent claims', last.collision.count + ' accepted'],
              ['Retry effects', last.repeat.count],
              ...(round === 4
                ? [
                    ['Recovery', last.recovery + ' s'],
                    ['Writes at risk', fmt(last.missing)],
                  ]
                : []),
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          {last.failures.map((v) => (
            <p className="iv-warn" key={v}>
              {v}
            </p>
          ))}
          <h3>Load by service</h3>
          {last.rows.map((r) => (
            <div key={r.id}>
              <div className="iv-line">
                <b>{r.name}</b>
                <small>
                  {fmt(r.demand)} / {r.cap === null ? 'unmetered' : fmt(r.cap)} per second
                </small>
              </div>
              {r.cap !== null && (
                <progress
                  aria-label={r.name + ' utilization'}
                  max={Math.max(1, r.cap)}
                  value={r.demand}
                />
              )}
            </div>
          ))}
        </div>
      )}
      <details>
        <summary>How the model works</summary>
        <p>
          Gateways separate reads from writes. A cache can answer a share of reads. Hubs split load
          equally. Capacity is shared proportionally. P95 uses successful read paths, fixed service
          times and a utilization penalty. Monthly uptime cannot be inferred from one second.
        </p>
        <p>
          A five-minute elastic burst adds 4× the base fleet at a prorated hourly cost. Standby
          recovery takes four seconds plus the replication gap if verified. An unverified return
          exposes recent writes. Without a standby the model assumes 45 seconds.
        </p>
        <p>
          Credits charge 5 per server, 35 per database partition, 45 per cache, 10 for other
          internal nodes, 100 for a standby and 30 for elasticity. Queue throughput is a rate
          ceiling. Policies from separate Studio labs are outside this model.
        </p>
      </details>
    </div>
  )
}
export function Defend({ x, put }: Work) {
  const parts = x.design.graph.parts
  const [target, pick] = useState(parts[0]?.id ?? ''),
    [choice, write] = useState(''),
    [risk, cost] = useState(''),
    [mitigation, plan] = useState('')
  const n = parts.find((v) => v.id === target)
  return (
    <div className="iv-pad">
      <span className="iv-kicker">07　/　Defend your decisions</span>
      <h2>What did you trade away?</h2>
      <p>
        Attach a decision to a service. Discuss two different components. We check whether the
        fields are present. A human should review the reasoning.
      </p>
      <label>
        Component
        <select
          aria-label="Decision component"
          value={target}
          onChange={(e) => pick(e.target.value)}
        >
          {parts.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {n && (
        <div className="iv-call">
          <b>Maya</b>
          {follow(n, cases[x.caseId])}
        </div>
      )}
      <label>
        Why this choice?
        <textarea value={choice} maxLength={600} onChange={(e) => write(e.target.value)} />
      </label>
      <label>
        Cost or risk
        <textarea value={risk} maxLength={600} onChange={(e) => cost(e.target.value)} />
      </label>
      <label>
        Mitigation or alternative
        <textarea value={mitigation} maxLength={600} onChange={(e) => plan(e.target.value)} />
      </label>
      <button
        className="btn primary"
        disabled={!n || !choice.trim() || !risk.trim()}
        onClick={() => {
          const note = { target, choice, risk, mitigation }
          put(
            mark(
              say(
                { ...x, decisions: [...x.decisions.filter((v) => v.target !== target), note] },
                'Which result would convince you to reverse that decision?',
                choice,
              ),
              'Recorded decision for ' + n!.name,
            ),
          )
          write('')
          cost('')
          plan('')
        }}
      >
        Save decision
      </button>
      {x.decisions.map((v) => (
        <article className="iv-call" key={v.target}>
          <b>{parts.find((n) => n.id === v.target)?.name ?? 'Removed component'}</b>
          <p>{v.choice}</p>
          <p>{v.risk}</p>
          <p>{v.mitigation}</p>
          {parts.some((n) => n.id === v.target) && (
            <button
              className="iv-link"
              onClick={() => {
                pick(v.target)
                write(v.choice)
                cost(v.risk)
                plan(v.mitigation)
              }}
            >
              Edit decision
            </button>
          )}
        </article>
      ))}
    </div>
  )
}
