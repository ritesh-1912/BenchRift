import { screen } from './screen'
import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Hammer,
  BriefcaseBusiness,
  Orbit,
  MessagesSquare,
  PenTool,
  ScanSearch,
  FlaskConical,
  Workflow,
  PanelsTopLeft,
  Timer,
  Bookmark,
  BookOpen,
  Sun,
  Moon,
  Share2,
  Copy,
  Check,
  Trash2,
  Lightbulb,
  CircleCheck,
  CircleAlert,
  ArrowUpRight,
  ArrowRight,
  Info,
  CodeXml,
} from 'lucide-react'
import { Chart, num } from './Chart'
import { Controls, format } from './Controls'
import { Details, Guide, Modal, icons } from './Details'
import { defaults, decide, latency, strategies, names, type Strategy, type Inputs } from './model'
import { encode, decode, readRuns, storageKey, type Run } from './runs'
const Benchmark = screen(async () => ({
  default: (await import('./benchmark/Benchmark')).Benchmark,
}))
const BenchmarkGuide = screen(async () => ({
  default: (await import('./benchmark/Benchmark')).BenchmarkGuide,
}))
import { revealTheme } from './theme'
const Canvas = screen(async () => ({ default: (await import('./canvas/Canvas')).Canvas }))
const CanvasGuide = screen(async () => ({ default: (await import('./canvas/Routes')).CanvasGuide }))
import './styles.css'
import './benchmark/benchmark.css'
import './canvas/canvas.css'

const ConfigIncident = screen(() => import('./liveops/config/Config'))
const Backup = screen(() => import('./liveops/backup/Backup'))
const Migration = screen(() => import('./liveops/migration/Migration'))
const FinOps = screen(() => import('./liveops/finops/FinOps'))
const Meltdown = screen(() => import('./liveops/meltdown/Meltdown'))
const TimeLab = screen(() => import('./liveops/time/TimeLab'))
const TLS = screen(() => import('./liveops/tls/TLS'))
const StorageLab = screen(() => import('./liveops/storage/Storage'))
const BlackBox = screen(() => import('./liveops/black/BlackBox'))
const LiveOps = screen(() => import('./liveops/LiveOps'))
const Release = screen(() => import('./forge/release/Release'))
const Ghost = screen(() => import('./forge/ghost/Ghost'))
const Pool = screen(() => import('./forge/pool/Pool'))
const Loop = screen(() => import('./forge/loop/Loop'))
const Deadlock = screen(() => import('./forge/deadlock/Deadlock'))
const Query = screen(() => import('./forge/query/Query'))
const Traffic = screen(() => import('./forge/traffic/Traffic'))
const Truth = screen(() => import('./forge/truth/Truth'))
const Memory = screen(() => import('./forge/memory/Memory'))
const Forge = screen(() => import('./forge/Forge'))
const Career = screen(() => import('./career/Career'))
const Universe = screen(() => import('./universe/Universe'))
const Architect = screen(() => import('./domains/Playground'))
const Review = screen(() => import('./review/Review'))
const Interviews = screen(() => import('./interviews/Interviews'))
const Studio = screen(() => import('./studio/Studio'))
const titles = {
  ...names,
  saved: 'Saved runs',
  guide: 'Playground guide',
  share: 'Share simulation',
  graph: 'E-commerce search',
}
type Dialog = keyof typeof titles
const initial = decode(location.search)
function fetchLocal(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function Spark({ strategy, input }: { strategy: Strategy; input: Inputs }) {
  const get = (r: number) => latency(input, r)[strategy]
  const y = (r: number) => 39 - (35 * get(r)) / get(1200)
  const d = Array.from({ length: 61 }, (_, i) => (i ? 'L' : 'M') + 2 * i + ' ' + y(20 * i)).join(
    ' ',
  )
  return (
    <svg viewBox="-4 -3 128 49" className="spark" aria-hidden="true">
      <linearGradient id={strategy} x2="0" y2="1">
        <stop stopColor="var(--tone)" stopOpacity=".34" />
        <stop offset="100%" stopColor="var(--tone)" stopOpacity="0" />
      </linearGradient>
      <path fill={'url(#' + strategy + ')'} d={d + 'V45H0Z'} />
      <path fill="none" stroke="var(--tone)" strokeWidth="2" d={d} />
      <circle cx={input.traffic / 10} cy={y(input.traffic)} r="3.5" fill="var(--tone)" />
    </svg>
  )
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const black = route === '#liveops/black-box'
  const storage = route === '#liveops/storage'
  const tls = route === '#liveops/tls'
  const time = route === '#liveops/time'
  const meltdown = route === '#liveops/meltdown'
  const finops = route === '#liveops/finops'
  const catastrophe = route === '#liveops/config'
  const backup = route === '#liveops/backup'
  const migration = route === '#liveops/migration'
  const live =
    catastrophe ||
    backup ||
    migration ||
    finops ||
    meltdown ||
    time ||
    tls ||
    route === '#liveops' ||
    black ||
    storage
  const release = route === '#forge/release'
  const ghost = route === '#forge/ghost'
  const pool = route === '#forge/pool'
  const loop = route === '#forge/loop'
  const deadlock = route === '#forge/deadlock'
  const query = route === '#forge/query'
  const traffic = route === '#forge/traffic'
  const truth = route === '#forge/truth'
  const memory = route === '#forge/memory'
  const forge =
    route === '#forge' ||
    memory ||
    truth ||
    traffic ||
    query ||
    deadlock ||
    loop ||
    pool ||
    ghost ||
    release
  const career = route === '#career'
  const universe = route.split('?')[0] === '#universe'
  const architect = route.split('/')[0] === '#architect'
  const review = route.split('/')[0] === '#review'
  const interviews = route.split('/')[0] === '#interviews'
  const studio = route.split('/')[0] === '#studio'
  const bench = route === '#benchmark'
  // Keep completed benchmark results when switching tabs.
  const [visited, setVisited] = useState(bench)
  useEffect(() => {
    if (bench) setVisited(true)
  }, [bench])
  const canvas = route.split('?')[0] === '#canvas'
  const inLab =
    bench ||
    canvas ||
    studio ||
    interviews ||
    review ||
    architect ||
    universe ||
    career ||
    forge ||
    live
  useEffect(() => {
    const sync = () => {
      setRoute(location.hash)
      open(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const [light, setLight] = useState(fetchLocal('theme') === 'light')
  useEffect(() => {
    try {
      localStorage.setItem('theme', light ? 'light' : 'dark')
    } catch {
      /* theme remains active for this visit */
    }
  }, [light])
  const [input, setInput] = useState<Inputs>(initial ?? defaults)
  const [modal, open] = useState<Dialog | null>(null)
  const [runs, setRuns] = useState(() => readRuns(fetchLocal(storageKey)))
  const [error, setError] = useState(initial ? '' : 'Invalid link. Showing default inputs.')
  const [copy, setCopy] = useState('Copy link')
  const { times, pick, threshold } = decide(input)
  const why =
    pick === 'scan'
      ? 'No index or cache is needed.'
      : pick === 'index'
        ? 'A scan is too slow, but you can still skip the cache.'
        : 'Only the cache meets this target. Check how often searches repeat.'
  const shareUrl = location.origin + location.pathname + encode(input)
  const saved = runs.find((run) => encode(run.input) === encode(input))
  function change(next: Inputs) {
    setInput(next)
    setError('')
  }
  // Avoid hundreds of history updates during a single drag.
  useEffect(() => {
    if (!location.search && input === defaults) return
    const timer = setTimeout(
      () => history.replaceState(null, '', encode(input) + location.hash),
      120,
    )
    return () => clearTimeout(timer)
  }, [input])
  const chart = { input, setRate: (traffic: number) => change({ ...input, traffic }) }
  function updateRuns(next: Run[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setRuns(next)
      setError('')
    } catch {
      setError('Browser storage is unavailable. Use Share to keep a link instead.')
    }
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopy('Copied')
    } catch {
      setCopy('Select the link above and copy it manually.')
    }
  }
  return (
    <div className={'app' + (light ? ' light' : '')}>
      <header>
        <div className="wrap bar">
          <a className="brand" href="./">
            <img src="./mark.svg" alt="" />
            Benchrift
          </a>
          <nav>
            <a href="#playground" aria-current={inLab ? undefined : 'page'}>
              <FlaskConical />
              Playground
            </a>
            <a href="#benchmark" aria-current={bench ? 'page' : undefined}>
              <Timer />
              Benchmark
            </a>
            <a href="#canvas" aria-current={canvas ? 'page' : undefined}>
              <Workflow />
              Canvas
            </a>
            <a href="#studio" aria-current={studio ? 'page' : undefined}>
              <PanelsTopLeft />
              Studio
            </a>
            <a href="#interviews" aria-current={interviews ? 'page' : undefined}>
              <MessagesSquare />
              Interviews
            </a>
            <a href="#architect" aria-current={architect ? 'page' : undefined}>
              <PenTool />
              Architect
            </a>
            <a href="#forge" aria-current={forge ? 'page' : undefined}>
              <Hammer />
              Forge
            </a>
            <a href="#liveops" aria-current={live ? 'page' : undefined}>
              <Timer />
              LiveOps
            </a>
            <a href="#career" aria-current={career ? 'page' : undefined}>
              <BriefcaseBusiness />
              Career
            </a>
            <a href="#universe" aria-current={universe ? 'page' : undefined}>
              <Orbit />
              Universe
            </a>
            <a href="#review" aria-current={review ? 'page' : undefined}>
              <ScanSearch />
              Review
            </a>
            <button onClick={() => open('saved')}>
              <Bookmark />
              Saved runs{runs.length > 0 && <small>{runs.length}</small>}
            </button>
            <button onClick={() => open('guide')}>
              <BookOpen />
              Guide
            </button>
          </nav>
          <div className="utilities">
            <a
              className="icon"
              href="https://github.com/ritesh-1912/BenchRift"
              aria-label="GitHub repository"
              title="GitHub repository"
              target="_blank"
              rel="noreferrer"
            >
              <CodeXml />
            </a>
            <button
              className="icon"
              aria-label={light ? 'Dark mode' : 'Light mode'}
              onClick={(event) =>
                revealTheme(event.currentTarget, () => setLight((value) => !value))
              }
            >
              {light ? <Moon /> : <Sun />}
            </button>
          </div>
        </div>
      </header>
      {(bench || visited) && <Benchmark active={bench} input={input} guide={() => open('guide')} />}
      {catastrophe ? (
        <ConfigIncident />
      ) : backup ? (
        <Backup />
      ) : migration ? (
        <Migration />
      ) : finops ? (
        <FinOps />
      ) : meltdown ? (
        <Meltdown />
      ) : time ? (
        <TimeLab />
      ) : tls ? (
        <TLS />
      ) : storage ? (
        <StorageLab />
      ) : black ? (
        <BlackBox />
      ) : live ? (
        <LiveOps />
      ) : release ? (
        <Release />
      ) : ghost ? (
        <Ghost />
      ) : pool ? (
        <Pool />
      ) : loop ? (
        <Loop />
      ) : deadlock ? (
        <Deadlock />
      ) : query ? (
        <Query />
      ) : traffic ? (
        <Traffic />
      ) : truth ? (
        <Truth />
      ) : memory ? (
        <Memory />
      ) : (
        forge && <Forge />
      )}
      {career && <Career />}
      {universe && <Universe key={route} route={route} />}
      {architect && <Architect route={route} />}
      {review && <Review key={route} route={route} />}
      {interviews && <Interviews key={route} route={route} />}
      {studio && <Studio key={route} id={route.split('/')[1]} />}
      {canvas && <Canvas key={route} blocked={!!modal} guide={() => open('guide')} />}
      <main id="playground" className="wrap" hidden={inLab}>
        <div className="intro">
          <div>
            <div className="title">
              <h1>E-commerce search</h1>
              <button className="badge" onClick={() => open('guide')}>
                Simulated
                <Info />
              </button>
            </div>
            <p>Compare how three search strategies perform as traffic grows.</p>
          </div>
          <div className="actions">
            <button
              className="btn"
              onClick={() =>
                saved ? open('saved') : updateRuns([{ time: Date.now(), input }, ...runs])
              }
            >
              {saved ? <Check /> : <Bookmark />}
              {saved ? 'Saved' : 'Save run'}
            </button>
            <button
              className="btn primary"
              onClick={() => {
                setCopy('Copy link')
                open('share')
              }}
            >
              <Share2 />
              Share
            </button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="play">
          <Chart {...chart} expand={() => open('graph')} />
          <Controls input={input} change={change} />
        </div>
        <div className="resultsTitle">
          <h2>Strategy comparison</h2>
          <span>At {num(input.traffic)} req/s</span>
        </div>
        <section className="cards" aria-label="Strategy comparison">
          {strategies.map((key) => {
            const Icon = icons[key]
            const ok = times[key] <= input.target
            return (
              <button
                key={key}
                className={'panel card ' + key + (pick === key ? ' chosen' : '')}
                onClick={() => open(key)}
              >
                <div className="cardTitle">
                  <span className="glyph">
                    <Icon />
                  </span>
                  {names[key]}
                  {pick === key && <small>Recommended</small>}
                  <ArrowUpRight className="arrow" />
                </div>
                <div className="value">
                  <span>
                    {num(Number(times[key].toFixed(1)))} <small>ms</small>
                  </span>
                  <Spark strategy={key} input={input} />
                </div>
                <span className={ok ? 'pass' : 'fail'}>
                  {ok ? <CircleCheck /> : <CircleAlert />}
                  {ok ? 'Within' : 'Above'} target
                </span>
              </button>
            )
          })}
        </section>
        <section className="advice" aria-live="polite">
          <Lightbulb />
          <div>
            <h3>
              {pick ? names[pick] + ' is the simplest fit' : 'All strategies exceed your target'}
            </h3>
            <p>
              {pick
                ? why +
                  ' ' +
                  (threshold === null
                    ? 'It stays within target through 1,200 req/s.'
                    : 'It first exceeds the target at ' + num(threshold) + ' req/s.')
                : 'Reduce traffic or try a smaller catalog. Check real measurements before adding capacity.'}
            </p>
          </div>
          {pick && (
            <button onClick={() => open(pick)}>
              Why this choice? <ArrowRight />
            </button>
          )}
        </section>
        <footer>
          Benchrift · Simulation model v1{' '}
          <button onClick={() => open('guide')}>
            How it works <ArrowUpRight />
          </button>
        </footer>
      </main>
      {modal && (
        <Modal
          title={
            modal === 'guide' && live
              ? 'LiveOps guide'
              : modal === 'guide' && forge
                ? 'Forge guide'
                : modal === 'guide' && career
                  ? 'Career guide'
                  : modal === 'guide' && universe
                    ? 'Universe guide'
                    : modal === 'guide' && architect
                      ? 'Architect guide'
                      : modal === 'guide' && review
                        ? 'Architecture review guide'
                        : modal === 'guide' && interviews
                          ? 'Interview Room guide'
                          : modal === 'guide' && studio
                            ? 'Studio guide'
                            : modal === 'guide' && canvas
                              ? 'Canvas guide'
                              : modal === 'guide' && bench
                                ? 'Benchmark guide'
                                : titles[modal]
          }
          wide={modal === 'graph'}
          close={() => open(null)}
        >
          {modal === 'graph' && <Chart {...chart} />}
          {modal === 'guide' &&
            (catastrophe ? (
              <div className="prose">
                <h3>Check the running configuration</h3>
                <p>
                  Inspect the fleet and compare versions in X-Ray. Record a checkout, limit exposure
                  and roll back. Wait for every server to agree before gradually releasing the
                  repaired feature.
                </p>
              </div>
            ) : backup ? (
              <div className="prose">
                <h3>Prove the restore</h3>
                <p>
                  Contain the incident, choose the second before corruption and trace a working
                  backup chain. Rescue valid payments, verify the ledger and reopen traffic in
                  stages. Test your plan in Game Day.
                </p>
              </div>
            ) : migration ? (
              <div className="prose">
                <h3>Protect every order</h3>
                <p>
                  Restart partition 04 and raise replication capacity above incoming writes. Compare
                  aligned records, backfill the expanded schema and shadow reads. Arm reverse
                  replication before promotion. Verify the original database before rolling back,
                  then repair the query and repeat cutover. Acting after rewind replaces later
                  decisions.
                </p>
              </div>
            ) : finops ? (
              <div className="prose">
                <h3>Follow the bill</h3>
                <p>
                  Compare a 30-day forecast with spending already incurred. Attach six findings, tag
                  resources, and load-test a smaller fleet. Advance 30 seconds to finish deployment.
                  Defend the budget with evidence and run a year of cost incidents. Save a
                  comparison before rewinding.
                </p>
              </div>
            ) : meltdown ? (
              <div className="prose">
                <h3>Protect payments first</h3>
                <p>
                  Attach the complaint and trace PayNova. Check each transaction before retrying.
                  Limit retries and isolate connections. Shift new requests gradually, reconcile the
                  ledger and verify fallbacks under ten scenarios. Acting after a rewind replaces
                  later decisions.
                </p>
              </div>
            ) : time ? (
              <div className="prose">
                <h3>Follow the clocks</h3>
                <p>
                  Attach a customer case, compare timestamps and measure the servers. Use parent IDs
                  to order events. Check time sources in Console. Repair two clocks per wave, then
                  advance 30 seconds. Verify all journeys and stress-test a year. Save a comparison
                  before rewinding.
                </p>
              </div>
            ) : tls ? (
              <div className="prose">
                <h3>Follow a fresh connection</h3>
                <p>
                  Inspect the first failed step. Compare the served certificate with the renewal
                  job’s public proof. Stage and activate one edge at a time, then probe all three
                  regions and advance 30 seconds. Rewinding and acting replaces later events. Save a
                  branch before trying another repair.
                </p>
              </div>
            ) : storage ? (
              <div className="prose">
                <h3>Protect every paid order</h3>
                <p>
                  Audit growth, preserve error logs and inspect WAL. Start recovery work in Planner
                  and Archive. Run the clock to finish tasks. Verify a restore before releasing
                  historical data.
                </p>
                <p>
                  If writes stop, queue new payments before charging. Reconcile receipts after
                  recovery. Check Time Machine and Review before closing.
                </p>
              </div>
            ) : black ? (
              <div className="prose">
                <h3>The Black Box</h3>
                <p>
                  Collect six clues in any order. Compare the opening failure with the current
                  system. Keep the payment ledger and the monitoring pipeline separate. Test an
                  alert against the original sale, then verify recovery in Review.
                </p>
              </div>
            ) : live ? (
              <div className="prose">
                <h3>Operate Nexa</h3>
                <p>
                  Begin a shift, then compare customer success with pod health. Open a log to
                  inspect a request. Check the deployment history before applying a fix.
                </p>
                <p>
                  Hold a healthy checkout for 20 seconds. Save a timeline before rewinding to try
                  another decision. Commands run only inside this browser simulation.
                </p>
              </div>
            ) : release ? (
              <div className="prose">
                <h3>Release checkout safely</h3>
                <p>
                  Rewind the deployment. Check the candidate against stable traffic before
                  promoting. If orders fail, try a rollback and inspect both readers in Recover.
                </p>
                <p>
                  Changes recalculate the same demand. Save branches in Review. Terminal commands
                  run inside the simulation. The migration lab uses disposable local DuckDB tables.
                </p>
              </div>
            ) : ghost ? (
              <div className="prose">
                <h3>Replay a race</h3>
                <p>
                  Step through an intent, its write and its response. Open Causality to trace a
                  conflict. Change a delay under Breakpoints and timing or compare repairs on the
                  same recorded events.
                </p>
                <p>
                  Ghost Hunter runs a local simulation in a background worker. Changing missions
                  stops a running batch. Save a branch before switching cases. GH1 recordings
                  contain only modeled actions.
                </p>
              </div>
            ) : pool ? (
              <div className="prose">
                <h3>Trace the outage</h3>
                <p>
                  Collect evidence and test a hypothesis. In the lab, select a slot to inspect its
                  history. Compare designs on the same simulated demand. Mystery hides the cause and
                  On call adds a 15-minute response drill.
                </p>
                <p>
                  Each lab run covers one server. Rescue uses the full architecture. Local
                  simulations make no external requests.
                </p>
              </div>
            ) : loop ? (
              <div className="prose">
                <h3>Follow a callback</h3>
                <p>
                  Predict the console order, then run the browser checks. Select a line or step
                  through the virtual clock to see when each callback gets to run. A zero-delay
                  timer still waits for the script and microtasks.
                </p>
                <p>
                  The puzzle editor accepts displayed patterns. Free play can load an EL1 code
                  without changing your saved campaign. Native checks and worker benchmarks run on
                  your device. The Node.js example, starvation, miniature store and traffic are
                  modeled.
                </p>
              </div>
            ) : deadlock ? (
              <div className="prose">
                <h3>Follow the blocked transaction</h3>
                <p>
                  Start with the wallet. A transaction makes related changes succeed or fail
                  together. Use the composer to interleave two bookings, then inspect the midnight
                  freeze.
                </p>
                <p>
                  Arrows point to the transaction holding a needed lock. A loop means nobody in it
                  can finish alone. Roll one transaction back, release its locks and retry the
                  entire operation.
                </p>
                <p>
                  DuckDB runs the wallet SQL locally. The failure trigger, seat, locking, isolation
                  and sale scenarios are deterministic teaching models. Open Free play to load a DL1
                  puzzle without changing campaign progress.
                </p>
              </div>
            ) : query ? (
              <div className="prose">
                <h3>Find the slow query</h3>
                <p>
                  Choose a SQL pattern or edit it to match another supported pattern. Run it
                  locally. A green check means the result passed the mission, including missing
                  customers and tied times where relevant.
                </p>
                <p>
                  Read the measured results and inspect the plan. Use Time machine to revisit
                  earlier runs. Choosing a new dataset keeps history but requires fresh evidence for
                  the sale.
                </p>
                <p>
                  DuckDB runs in this browser. The server load, index storage budget, payment rates
                  and battle scores are models. Maya uses local guidance.
                </p>
              </div>
            ) : traffic ? (
              <div className="prose">
                <h3>Protect the ticket sale</h3>
                <p>
                  Start with two bursts, then repair a limiter and test a shared quota. Backpressure
                  means asking senders to slow down when the database falls behind.
                </p>
                <p>
                  Use the timeline to inspect any tenth of a second. The queue contains admitted
                  work. The waiting room keeps the rest outside. A retry is another attempt at the
                  same request.
                </p>
                <p>
                  The worker measures real JavaScript on this device. The concert, failures and
                  service times are simulated locally. Free play keeps experiments separate from
                  your saved campaign.
                </p>
              </div>
            ) : truth ? (
              <div className="prose">
                <h3>Follow NX-4824</h3>
                <p>
                  Step through the cancellation, inspect the five screens and fork the late reply.
                  Each repair replays the same request from the start. The saved fork keeps the
                  original settings.
                </p>
                <p>
                  Complete five missions and run the festival to earn a case study. DuckDB and
                  JavaScript Map checks execute locally. Traffic, outages and gate decisions are
                  simulated. No account or API key is required.
                </p>
                <p>
                  Open Free play to load a CT1 scenario. It reproduces settings without importing
                  someone else's proof or progress.
                </p>
              </div>
            ) : memory ? (
              <div className="prose">
                <h3>Find what stays alive</h3>
                <p>
                  Capture the current heap, rewind, take another snapshot and compare. Inspect a
                  district to follow its reference path. Make a repair and replay the same day.
                </p>
                <p>
                  Memory, traffic, pauses and latency are simulated. Only the collection timings run
                  real JavaScript benchmarks. The editor accepts the two shown operations per
                  repair. Your text is never evaluated as a program.
                </p>
                <p>
                  Continue through all five checks to export your report. Free play changes a
                  temporary copy. Your campaign stays on this device.
                </p>
              </div>
            ) : forge ? (
              <div className="prose">
                <h3>Repair the booking service</h3>
                <p>
                  Inspect the deployed loop and follow an order in Trace. Repair booking.sql so
                  every order survives, including those without a customer. Use the schema and ask
                  Maya for hints.
                </p>
                <p>
                  Run tests with Ctrl or ⌘ + Enter. Benchmark the patch, stress it under a modeled
                  flash sale and explain your decision before a simulated release. Fork a second
                  patch to keep the first one.
                </p>
                <p>
                  Drafts stay in this browser. SQL accepts only this lesson’s two-table joins. Only
                  local query timings are measured. The deployment, trace and traffic are fictional.
                </p>
              </div>
            ) : career ? (
              <div className="prose">
                <h3>Start in the garage</h3>
                <p>
                  Choose a launch date in Inbox, build in Servers and benchmark at the Desk. Each
                  decision spends days or credits. App capacity and search both limit registrations.
                </p>
                <h3>Replay a choice</h3>
                <p>
                  Fork a checkpoint in Timeline to try another path. Portfolio exports include your
                  notes. Back up the career before changing browsers.
                </p>
              </div>
            ) : universe ? (
              <div className="prose">
                <h3>Follow the crowd</h3>
                <p>
                  Select a building and inspect its incoming and outgoing events. All views share
                  the same simulated minute.
                </p>
                <h3>Repair the design</h3>
                <p>
                  Change capacity in Architecture. Fork here preserves the earlier minutes. Use the
                  SQL evidence in each mission to check the whole night. Report compares your design
                  against the original.
                </p>
              </div>
            ) : route.startsWith('#architect/social') ? (
              <div className="prose">
                <p>
                  In Ripple, scrub the hour to see how a repost spreads. Push prepares feeds when
                  someone posts. Pull assembles them when people open the app. Hybrid uses both.
                </p>
                <p>
                  Feed is a private practice space with fictional accounts. Switch accounts to test
                  permissions. Only the design, SQL evidence and journal are saved. Sample content
                  disappears on reload.
                </p>
                <p>
                  Try practice failures in Architecture. Verify missions against the original hour.
                  Open Privacy to compare immediate blocking with background cleanup.
                </p>
              </div>
            ) : route.startsWith('#architect/ride') ? (
              <div className="prose">
                <p>
                  In Drift, move the city clock or jump to an incident. Compare what nearby
                  passengers pay and how long they wait. Explore Matching, Pricing and Fleet to
                  change the outcome.
                </p>
                <p>
                  Rides has its own clock. Try rejecting an offer, verifying a PIN and recovering a
                  lost payment reply. Architecture adds practice faults.
                </p>
                <p>
                  Mission checks and SQL use the scheduled shift. Compare plans in Battle and export
                  your evidence from Journal. The district totals model groups of trips.
                </p>
              </div>
            ) : route.startsWith('#architect/food') ? (
              <div className="prose">
                <p>
                  In Dash, play the evening or jump to a disruption. The city groups orders by
                  minute and zone. Teal scooters illustrate local activity. The highlighted trip is
                  a separate street-level experiment.
                </p>
                <p>
                  Pick a restaurant and destination, inspect candidates and compare routes. Orders
                  has its own clock for checkout, pickup, tracking and refunds. Use the SQL lab to
                  verify the three exercises.
                </p>
                <p>
                  Each mission tests the original rush. Practice faults and the sample order stay
                  separate from scoring. Save your decisions and export the evidence from Journal.
                </p>
              </div>
            ) : route.startsWith('#architect/stream') ? (
              <div className="prose">
                <p>
                  In Pulse, choose a viewer and play the match. The stadium clock runs ahead of the
                  screen. Buffer shows how much video that viewer has downloaded in advance.
                </p>
                <p>
                  Change quality and capacity in Control room. Try an outage in CDN map, then click
                  a segment in Segment X-Ray. Practice faults change the preview. Verify always
                  tests the full original match.
                </p>
                <p>
                  Predict each outcome and record five designs. Run the local DuckDB analysis before
                  final verification. The crowd, network and match are simulated on this device.
                </p>
              </div>
            ) : route.startsWith('#architect/chat') ? (
              <div className="prose">
                <p>
                  In Orbit, predict a failure and change the design. Verify replays the mission at
                  its original traffic. Network controls affect practice and your sample devices.
                </p>
                <p>
                  Disconnect Aarav, send a message from Riya and restart the gateway. Reconnect and
                  select the bubble to trace what survived. The SQL exercise uses local fixtures.
                </p>
                <p>
                  Sample messages stay in this browser. Use invented examples. Open a companion tab
                  for local messaging. There is no external chat server.
                </p>
              </div>
            ) : route.startsWith('#architect/store') ? (
              <div className="prose">
                <p>
                  Choose a sale plan or start with the guided workload. Predict what fails, change
                  the services in Design and verify the mission. The last mission replays the whole
                  sale.
                </p>
                <p>
                  Use Storefront to try one sample purchase. Inspect its receipt in Customer X-Ray.
                  Sample orders stay separate from the crowd so every design faces the same demand.
                </p>
                <p>
                  Business shows the crowd’s totals. Battle compares three plans. Journal stores
                  your evidence locally. The SQL race uses a real browser database. Purchases,
                  credits and traffic are simulated.
                </p>
              </div>
            ) : architect && !route.startsWith('#architect/tickets') ? (
              <div className="prose">
                <p>
                  Open Social Media, Ride Hailing, Food Delivery, Video Streaming, Messaging,
                  E-commerce, URL Shortener or Ticket Booking. A short description can select the
                  domain.
                </p>
                <p>
                  In the link lab, create a simulated link, preview a request and predict each
                  failure. Change the controls and verify the mission against its fixed peak. The
                  battle compares both designs at the same second.
                </p>
                <p>
                  Links stay inside this browser. The one-billion-link workload is modeled. Run the
                  collision experiment for real SQL evidence. Export your journal before clearing
                  site data.
                </p>
              </div>
            ) : architect ? (
              <div className="prose">
                <p>
                  Start with a concert sale or describe your own ticket workload. Confirm traffic,
                  budget and recovery targets. The optional local model can suggest a read path.
                </p>
                <p>
                  Pause at a checkpoint. Click a service to see why it exists. Preview a change,
                  reject individual fields or save it as a new branch. Test all ten checks before
                  defending the design.
                </p>
                <p>
                  Journal keeps your versions on this device. Export before clearing browser data.
                  Credits and traffic are modeled. Only the seat test uses a real local database.
                </p>
              </div>
            ) : review ? (
              <div className="prose">
                <p>
                  Serve a million concert fans on 600 steady credits. Move the cache slider to see
                  how more reads reach storage when fewer answers are ready.
                </p>
                <p>
                  Find alternatives tests many sizes on your device. Preview one, reject individual
                  changes and compare ten checks. P95 is how long 95% of successful reads take or
                  less.
                </p>
                <p>
                  Verify runs a separate local SQL check for a seat called H12. Save a fork to keep
                  a copy in this browser. You can export a report and import it from History.
                </p>
              </div>
            ) : interviews ? (
              <div className="prose">
                <h3>Start with the problem</h3>
                <p>
                  Ask Maya about users, traffic and failure rules. In The Million Fan Rush, select
                  Challenge my design and predict a result. Enable local AI for optional follow-up
                  questions. Scores come from Benchrift. Explore your learning profile in Interview
                  history.
                </p>
                <h3>Test a design</h3>
                <p>
                  Estimate demand, connect a route in Architecture, test your API and check the
                  database rule. In Verify, compare the opening load with a surprise. Traffic and
                  cost are modeled. The SQL exercise runs locally.
                </p>
                <h3>Keep your progress</h3>
                <p>
                  Practice can be paused. Mock and challenge clocks continue when you leave.
                  Interviews save in this browser. Export your assessment before clearing site data.
                </p>
              </div>
            ) : studio ? (
              <div className="prose">
                <h3>Start with Flash Sale Replay</h3>
                <p>
                  Open the template and run 100 requests. Compare the two designs at the one-second
                  mark. Fork a design to keep the original while you experiment.
                </p>
                <h3>Draw the route</h3>
                <p>
                  Drag a part onto empty space or onto a connection. Join an output dot to another
                  part’s input. You can also tap to add a part, then choose a destination in its
                  settings. Select a line to remove it or add a step.
                </p>
                <h3>Follow one request</h3>
                <p>
                  Each step lasts 100 ms. A database set to 80 requests per second can finish eight
                  per step. The rest wait. Use the timeline to follow a request until it finishes or
                  gets dropped.
                </p>
                <h3>Practice a failure</h3>
                <p>
                  Start Database Down in Studio or open Failure Lab on a connected design. The
                  guided run pauses at 600 ms. Trace shoppers #41 and #42, then select Restore now.
                  Open Incident report to compare the original failure with your recovery. Export
                  the report before leaving the lab.
                </p>
                <h3>Stop a retry storm</h3>
                <p>
                  Open Retry Storm and run the incident. A retry starts a second attempt for one
                  shopper. At the first retry, choose Limited and fork the run. Compare the two
                  outcomes in the resilience report. A timer asks for another attempt while a
                  deadline ends the shopper’s wait.
                </p>
                <h3>Test a recovery</h3>
                <p>
                  In False Recovery, run the outage and fork with Balanced at 500 ms. One probe gets
                  a reply. Choose whether to trust it or keep testing. Open blocks calls, half-open
                  tests the connection and closed lets traffic through. Select a processing link in
                  a connected design to try Add circuit breaker, or open Circuit breakers inside
                  Retry Storm.
                </p>
                <h3>Move traffic after a failure</h3>
                <p>
                  Run The Domino Effect. At 1200 ms, fork with Capacity-aware and inspect request
                  #148. An equal split can fill a smaller replica while another has spare capacity.
                  In your own design select a load balancer to add a replica or open Automatic
                  failover. The setup panel controls checks, retries and circuit breakers.
                </p>
                <h3>Scale for a launch</h3>
                <p>
                  Start The Midnight Drop. At midnight, choose Rewind &amp; pre-warm to start four
                  servers two seconds early. Resume through the lull and compare costs. In Studio,
                  select a load balancer and open Auto Scaling Group to save a policy for that
                  design.
                </p>
                <h3>Investigate a double sale</h3>
                <p>
                  Start The Last Pair. At 200 ms, compare Dev’s copy with the primary. Fork with
                  Atomic reservation, then try Simultaneous checkout with both reads on the primary.
                  Select a database in a Studio design to save your own cluster settings.
                </p>
                <h3>Follow an order through a queue</h3>
                <p>
                  In The Missing Order, inspect BR-1042 at the crash. Rewind to save the event with
                  the order, then compare shipments. Try The Double Delivery and reuse the shipment
                  on retry. Select a message queue in Studio to configure Event Lab.
                </p>
                <h3>Trace a missing refund</h3>
                <p>
                  Open The Phantom Refund. At the crash compare Customer view with the ledger, then
                  run reconciliation. Try a protected replay. Open Saga Lab on an API server or
                  worker to save your workflow.
                </p>
                <h3>Investigate a slow request</h3>
                <p>
                  Open The Invisible Bottleneck. Follow BR-1042, enable spans in the lens and
                  inspect the connections. Pin the evidence you find, test a cause and compare a
                  repair. Select a component in a connected Studio design to open Trace Lab.
                </p>
                <h3>Protect checkout</h3>
                <p>
                  Open The Uninvited Traffic in Studio. Compare a shared cap with a limit for each
                  client. Inspect the same shopper in both runs, then slow admissions when the
                  database backs up. In your own design, insert an API gateway or rate limiter to
                  open Traffic Lab.
                </p>
                <h3>Follow a cached price</h3>
                <p>
                  Open The Vanishing Cache in Studio. Pause at midnight, follow SKU-1042 and compare
                  one shared refresh with independent queries. Try The Wrong Price to see how fast
                  replies can contain an old price.
                </p>
                <h3>Why did another server slow us down?</h3>
                <p>
                  Start The Great Reshuffle in Studio. Add Server D and choose Router split. Switch
                  between East and West to see how two traffic routers can disagree. Follow
                  SKU-1042, then try Ring and Optimized with the same shoppers.
                </p>
                <h3>Move live customer records</h3>
                <p>
                  Open The Overloaded Shard. Follow Asha’s order while group 42 moves, then compare
                  a write pause with live change capture. SQL Lab measures a separate local
                  experiment.
                </p>
                <h3>Elect a leader</h3>
                <p>
                  Open The Two Kings in Studio. Compare what A and C know after the split. Check the
                  votes, then replay with majority approval before sending a courier.
                </p>
                <h3>Investigate a booking race</h3>
                <p>
                  Open The Double Booking. Compare two tickets with the seat record. Change
                  operation timing, inspect locks or run a real local SQL check.
                </p>
                <h3>Investigate a double charge</h3>
                <p>
                  Open The Double Charge. Follow the wallet debit, compare the payment keys in
                  Request DNA and reconcile an uncertain payment before retrying.
                </p>
                <h3>Recover an entire region</h3>
                <p>
                  Open The Continental Blackout. Pause at the outage and inspect BR-1042 in the
                  Order passport. Verify the newest copy before promoting a region and returning
                  traffic to Mumbai.
                </p>
                <h3>Test an architecture under pressure</h3>
                <p>
                  Open The Perfect Storm in Chaos Lab. Predict what will break, replay the same sale
                  without one fault and compare your changes in Ghost comparison. Choose Chaos Lab
                  in the Studio editor to test a connected design.
                </p>
                <h3>Keep a copy</h3>
                <p>
                  Studio saves projects in this browser. Export a JSON file to move a project to
                  another device. All traffic is simulated locally.
                </p>
              </div>
            ) : canvas ? (
              <CanvasGuide />
            ) : bench ? (
              <BenchmarkGuide />
            ) : (
              <Guide />
            ))}
          {strategies.map(
            (key) => modal === key && <Details key={key} strategy={key} input={input} />,
          )}
          {modal === 'share' && (
            <>
              <p>
                This link includes all four settings.{' '}
                {['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
                  ? 'This is a local preview. The link only works on a device running Benchrift at this address.'
                  : 'Anyone with access to this site can replay the simulation.'}
              </p>
              <input
                aria-label="Simulation link"
                className="link"
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                readOnly
              />
              <button className="btn primary" onClick={copyLink}>
                {copy === 'Copied' ? <Check /> : <Copy />}
                {copy}
              </button>
            </>
          )}
          {modal === 'saved' && (
            <>
              <p>
                {runs.length
                  ? 'Playground simulations on this browser. Select a run to restore it.'
                  : 'No runs yet. Choose Save run in the playground to keep a snapshot on this browser.'}
              </p>
              {error && <p role="alert">{error}</p>}
              {runs.map((run) => (
                <div className="run" key={run.time}>
                  <button
                    onClick={() => {
                      change(run.input)
                      if (inLab) location.hash = 'playground'
                      open(null)
                    }}
                  >
                    <strong>
                      {format('traffic', run.input.traffic)} · {format('target', run.input.target)}{' '}
                      target
                    </strong>
                    <span>
                      {format('catalog', run.input.catalog)} products · {run.input.hits}% hits ·{' '}
                      {new Date(run.time).toLocaleString()}
                    </span>
                  </button>
                  <button
                    className="icon"
                    aria-label="Delete run"
                    onClick={() => updateRuns(runs.filter((item) => item !== run))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
        </Modal>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
