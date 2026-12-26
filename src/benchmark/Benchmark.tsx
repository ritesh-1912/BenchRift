import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  CodeXml,
  Cpu,
  Database,
  Download,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Timer,
} from 'lucide-react'
import { format } from '../Controls'
import { num } from '../Chart'
import { icons } from '../Details'
import { latency, names, strategies, type Inputs, type Strategy } from '../model'
import {
  batchSize,
  catalogSQL,
  lookupSQL,
  repetitions,
  summarize,
  type Config,
  type Report,
  type Progress,
} from './experiment'

const paths = {
  scan: 'Search a table without an index.',
  index: 'Find the row using a product ID index.',
  cache: 'Check memory first. Query the index on a miss.',
}
function settings(input: Inputs): Config {
  return {
    rows: Math.min(input.catalog * 1000, 1000000),
    hits: Math.round(input.hits / 5) * 5,
    rounds: 6,
  }
}
function duration(ms: number) {
  return ms < 0.01 ? '<0.01' : ms.toFixed(2)
}

function download(report: Report) {
  const payload = {
    experiment: 'benchrift-sku-v1',
    batchSize,
    units: 'milliseconds per lookup, averaged within each round',
    ...report,
    sql: [catalogSQL(report.config.rows), lookupSQL(false, 43), lookupSQL(true, 43)],
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'benchrift-' + report.created.slice(0, 19).replaceAll(':', '-') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// A sketch of the lookup path, used only before measurements exist.
function PathSketch({ kind }: { kind: Strategy }) {
  return (
    <svg className="pathSketch" viewBox="0 0 168 52" aria-hidden="true">
      {kind === 'index' && (
        <path
          d="M4 26H44V8H87M44 26H87M44 26V44H87M87 26H111"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      )}
      {kind === 'cache' && (
        <path d="M4 26H32M68 26H112" stroke="currentColor" strokeDasharray="4 3" />
      )}
      {kind === 'scan' && <path d="M4 26H109" stroke="currentColor" strokeDasharray="4 3" />}
      <circle cx="5" cy="26" r="4" fill="currentColor" />
      {kind === 'index' &&
        [8, 26, 44].map((y) => (
          <circle key={y} cx="87" cy={y} r="4" fill="currentColor" opacity={y === 26 ? 1 : 0.5} />
        ))}
      {kind === 'cache' && (
        <g>
          <rect x="33" y="9" width="34" height="34" rx="9" fill="currentColor" opacity=".16" />
          <path fill="currentColor" d="M53 14 41 28H49L47 38 59 24H51Z" />
        </g>
      )}
      {Array.from({ length: 24 }, (_, i) => (
        <rect
          key={i}
          x={113 + (i % 6) * 9}
          y={9 + Math.floor(i / 6) * 9}
          width="7"
          height="7"
          rx="1.7"
          fill="currentColor"
          opacity={i === 13 ? 1 : kind === 'scan' ? 0.58 : 0.19}
        />
      ))}
    </svg>
  )
}

function Comparison({ report, progress }: { report: Report | null; progress: Progress | null }) {
  const ceiling = report
    ? Math.max(...strategies.map((k) => summarize(report.samples[k]).median), 0.01)
    : 1
  return (
    <section className="panel comparison">
      <div className="panelTitle">
        <h2>
          <Timer />
          {report ? 'Time per lookup' : 'Three ways to find a product'}
        </h2>
        {report && (
          <span className="verified">
            <CheckCircle2 />
            Measured
          </span>
        )}
      </div>
      <p>
        {report
          ? 'Median of ' +
            report.config.rounds +
            ' round averages. Shorter bars mean faster lookups.'
          : 'Each strategy looks up the same prices in the same order.'}
      </p>
      {strategies.map((key) => {
        const Icon = icons[key]
        const summary = report ? summarize(report.samples[key]) : null
        return (
          <div className={'method ' + key} key={key}>
            <span className="glyph">
              <Icon />
            </span>
            <div className="methodInfo">
              <h3>{names[key]}</h3>
              {!summary ? (
                <p>{paths[key]}</p>
              ) : (
                <>
                  <div className="timeBar">
                    <div style={{ width: (100 * summary.median) / ceiling + '%' }} />
                  </div>
                  <p>
                    Range {duration(summary.min)} – {duration(summary.max)} ms
                  </p>
                </>
              )}
            </div>
            {summary ? (
              <strong>
                {duration(summary.median)} <small>ms</small>
              </strong>
            ) : (
              <PathSketch kind={key} />
            )}
          </div>
        )
      })}
      <div className="localNote" role="status">
        {report ? (
          <>
            <ClipboardCheck />
            {num(report.checked)} prices verified · {report.cacheHits} cache hits in{' '}
            {report.config.rounds * batchSize} cache lookups
          </>
        ) : progress ? (
          <>
            <Timer />
            {progress.label}
          </>
        ) : (
          <>
            <Cpu />
            Runs on this device with generated data. No uploads.
          </>
        )}
      </div>
    </section>
  )
}

function Evidence({ report, input }: { report: Report; input: Inputs }) {
  const { config, samples, plans } = report
  const modeled = latency({ ...input, catalog: config.rows / 1000, hits: config.hits })
  return (
    <section className="panel evidence">
      <div className="panelTitle">
        <h2>
          <CodeXml />
          Run details
        </h2>
        <span>{report.engine}</span>
      </div>
      <p>
        {num(config.rows)} products · {config.hits}% hit rate · {duration(report.setupMs)} ms to
        build both tables and the index, excluded from lookup times.
      </p>
      <details>
        <summary>
          Round timings <ChevronDown />
        </summary>
        <p>
          Each value is the total time for {batchSize} sequential lookups divided by {batchSize}, in
          milliseconds. Values below timer precision are shown as &lt;0.01 ms.
        </p>
        <table>
          <thead>
            <tr>
              <th>Round</th>
              {strategies.map((k) => (
                <th key={k}>{names[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {samples.scan.map((_, i) => (
              <tr key={i}>
                <th>{i + 1}</th>
                {strategies.map((k) => (
                  <td key={k}>{duration(samples[k][i])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details>
        <summary>
          Compare with the simulator <ChevronDown />
        </summary>
        <p>
          The simulation estimates average response time at {num(input.traffic)} requests per second
          using this run’s catalog and hit rate. The benchmark measures one local lookup at a time,
          including browser overhead. A difference here cannot predict server capacity.
        </p>
        <table>
          <thead>
            <tr>
              <th>Strategy</th>
              <th>Modeled</th>
              <th>Measured</th>
            </tr>
          </thead>
          <tbody>
            {strategies.map((k) => (
              <tr key={k}>
                <th>{names[k]}</th>
                <td>{modeled[k].toFixed(1)} ms</td>
                <td>{duration(summarize(samples[k]).median)} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
        <a href="#playground">
          Explore simulated traffic <ArrowRight />
        </a>
      </details>
      <details>
        <summary>
          SQL and query plans <ChevronDown />
        </summary>
        <p>
          DuckDB runs a sample lookup for product 43 and reports how it found the row. Both plans
          are checked before timing starts.
        </p>
        <pre tabIndex={0}>{catalogSQL(config.rows)}</pre>
        {(['scan', 'index'] as const).map((k) => (
          <div key={k}>
            <h3>{names[k]}</h3>
            <pre tabIndex={0}>
              {'EXPLAIN ANALYZE ' + lookupSQL(k === 'index', 43) + ';\n' + plans[k]}
            </pre>
          </div>
        ))}
      </details>
    </section>
  )
}

export function BenchmarkGuide() {
  return (
    <div className="prose">
      <h3>1. Build a small store</h3>
      <p>
        DuckDB-Wasm is a database running in your browser. We generate a shuffled list of product
        IDs and prices, copy it and give the copy an index. An index works like a book’s index,
        pointing straight to an entry.
      </p>
      <p>
        Reset uses the playground settings. Catalog size is capped at one million to limit memory
        use. Cache hits round to the nearest 5% because each round uses 20 lookups.
      </p>
      <h3>2. Look up the same products</h3>
      <p>
        Each round has 20 searches per strategy. At 65% hits, the cache already knows 13 prices. The
        other seven need an indexed query. The cache is a JavaScript map in memory. It stays fixed
        during the run.
      </p>
      <h3>3. Time and verify</h3>
      <p>
        After one practice round, the strategies take turns going first. We check every returned ID
        and price against the data generation rule. The chart shows the middle round average after
        sorting the times. For an even number of rounds we average the two middle values.
      </p>
      <h3>Try changing cache hits</h3>
      <p>
        Run once at 65% and again at 0%. Compare the cache with the index. Keep this tab visible and
        other applications quiet. Background work and timer precision can change results.
      </p>
      <p>
        This tests exact product IDs on your device. It cannot measure concurrent server traffic,
        full-text search, stale prices or network delays. Export JSON to keep the evidence before
        leaving or changing settings.
      </p>
    </div>
  )
}

export function Benchmark({
  active,
  input,
  guide,
}: {
  active: boolean
  input: Inputs
  guide: () => void
}) {
  const [custom, setCustom] = useState<Config | null>(null)
  const config = custom ?? settings(input)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [message, setMessage] = useState('')
  const resultArea = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (report && window.matchMedia('(max-width: 940px)').matches) {
      resultArea.current?.scrollIntoView({ block: 'start' })
    }
  }, [report])
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [active])
  const total = config.rounds * 3 * batchSize
  function change(next: Config | null) {
    setCustom(next)
    setReport(null)
    setMessage('')
  }
  async function run() {
    if (controller.current) return
    const task = new AbortController()
    controller.current = task
    setMessage('')
    setReport(null)
    setCustom(config)
    setProgress({ label: 'Loading DuckDB-Wasm', completed: 0 })
    const timeout = setTimeout(
      () => task.abort(new Error('Run timed out. Try fewer products.')),
      120000,
    )
    try {
      const { benchmark } = await import('./engine')
      const result = await benchmark(
        config,
        (p) => {
          if (!task.signal.aborted) setProgress(p)
        },
        task.signal,
      )
      if (!task.signal.aborted) setReport(result)
    } catch (error) {
      setMessage(
        error instanceof Error && error.name === 'AbortError'
          ? 'Run cancelled. No partial results saved.'
          : 'Benchmark stopped. ' +
              (error instanceof Error
                ? error.message
                : 'Try a smaller catalog or reload this tab.'),
      )
    } finally {
      clearTimeout(timeout)
      controller.current = null
      setProgress(null)
    }
  }
  if (!active) return null
  return (
    <main className="wrap bench" id="benchmark">
      <div className="intro">
        <div>
          <div className="title">
            <h1>Database benchmark</h1>
            <span className="badge">
              <Database />
              DuckDB-Wasm
            </span>
          </div>
          <p>Measure real product lookups in your browser, one request at a time.</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={guide}>
            <BookOpen />
            How it works
          </button>
          {report && (
            <button className="btn" onClick={() => download(report)}>
              <Download />
              Export JSON
            </button>
          )}
        </div>
      </div>
      <div className="play">
        <div className="resultArea" ref={resultArea}>
          <Comparison report={report} progress={progress} />
        </div>
        <section className="panel setup">
          <div className="panelTitle">
            <h2>
              <SlidersHorizontal />
              Run settings
            </h2>
            <button
              disabled={!!progress}
              className="reset"
              onClick={() => change(null)}
              title="Use the playground settings"
            >
              <RotateCcw />
              Reset
            </button>
          </div>
          <fieldset disabled={!!progress}>
            {(['rows', 'hits'] as const).map((k) => {
              const rows = k === 'rows'
              const value = config[k]
              const fill = (rows ? (value - 100000) / 9000 : value) + '%'
              const label = rows ? format('catalog', value / 1000) : value + '%'
              return (
                <div className="field" key={k}>
                  <div className="fieldTitle">
                    <label htmlFor={'bench-' + k}>{rows ? 'Catalog size' : 'Cache hit rate'}</label>
                    <output htmlFor={'bench-' + k}>{label}</output>
                  </div>
                  <input
                    type="range"
                    id={'bench-' + k}
                    min={rows ? 100000 : 0}
                    max={rows ? 1000000 : 100}
                    step={rows ? 100000 : 5}
                    value={value}
                    aria-valuetext={label}
                    style={{
                      background:
                        'linear-gradient(90deg,var(--accent) ' +
                        fill +
                        ',var(--rail) ' +
                        fill +
                        ') center / 100% 5px no-repeat',
                    }}
                    onChange={(e) => change({ ...config, [k]: e.currentTarget.valueAsNumber })}
                  />
                  <div className="ends">
                    <span>{rows ? '100K' : '0%'}</span>
                    <span>{rows ? '1M' : '100%'}</span>
                  </div>
                </div>
              )
            })}
            <div className="fieldTitle">Timed rounds</div>
            <div className="rounds" role="group" aria-label="Timed rounds">
              {repetitions.map((n) => (
                <button
                  key={n}
                  aria-pressed={config.rounds === n}
                  onClick={() => change({ ...config, rounds: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          {progress ? (
            <>
              <progress
                value={progress.completed * batchSize}
                max={total}
                aria-label="Completed lookups"
              />
              <button className="btn" onClick={() => controller.current?.abort()}>
                <Square />
                Cancel run
              </button>
            </>
          ) : (
            <>
              <span>{num(total)} timed lookups + 1 warm-up round</span>
              <button className="btn primary" onClick={run}>
                <Play />
                {report ? 'Run again' : 'Run benchmark'}
              </button>
            </>
          )}
        </section>
      </div>
      {message && <p role="alert">{message}</p>}
      {report ? (
        <Evidence report={report} input={input} />
      ) : (
        <section className="advice">
          <Database />
          <div>
            <h3>What gets measured?</h3>
            <p>
              We time each batch, including the work of returning results to the page. Catalog setup
              and warm-up are excluded. The first run loads about 35 MB of database files.
            </p>
          </div>
        </section>
      )}
      <footer>
        Benchrift · Local benchmark v1{' '}
        <a href="#playground">
          Playground <ArrowRight />
        </a>
      </footer>
    </main>
  )
}
