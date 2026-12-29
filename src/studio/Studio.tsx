import { CloudLightning, Globe2, CreditCard, Ticket, Crown, Layers3, Workflow } from 'lucide-react'
import './messaging.css'
import { PackageOpen } from 'lucide-react'
import { ConsistencyLab } from './ConsistencyLab'
import { Database } from 'lucide-react'
import { ScalingLab } from './ScalingLab'
import { MoonStar } from 'lucide-react'
import { RoutingLab } from './RoutingLab'
import { domino } from './templates'
import { Network } from 'lucide-react'
import { RecoveryLab } from './RecoveryLab'
import { lazy, useState, useRef } from 'react'
import {
  ArrowUpRight,
  Upload,
  Download,
  Plus,
  FolderOpen,
  Trash2,
  PanelsTopLeft,
  Clock3,
  Activity,
  ShieldCheck,
  Repeat2,
} from 'lucide-react'
import { templates, createProject, type Template } from './templates'
import { parseProject, uid, type Project } from './graph'
import { recent, read, save, remove, download } from './projects'
import { FailureLab } from './FailureLab'
import { RetryStorm } from './RetryStorm'
import { Glyph } from './Parts'
import '@xyflow/react/dist/style.css'
import './studio.css'
import './storm.css'

const Editor = lazy(() => import('./Editor').then((m) => ({ default: m.Editor })))
const EventLab = lazy(() => import('./EventLab').then((m) => ({ default: m.EventLab })))
const ChaosLab = lazy(() => import('./ChaosLab'))
const RegionLab = lazy(() => import('./RegionLab'))
const ChargeLab = lazy(() => import('./ChargeLab'))
const BookingLab = lazy(() => import('./BookingLab'))
const ConsensusLab = lazy(() => import('./ConsensusLab'))
const ShardLab = lazy(() => import('./ShardLab'))
const ReshuffleLab = lazy(() => import('./ReshuffleLab'))
const CacheLab = lazy(() => import('./CacheLab'))
const TrafficLab = lazy(() => import('./TrafficLab'))
const TraceLab = lazy(() => import('./TraceLab'))
const SagaLab = lazy(() => import('./SagaLab'))

function Preview({ type }: { type: Template }) {
  const split = type === 'split',
    sale = type === 'sale'
  return (
    <div className={'st-preview ' + type} aria-hidden="true">
      <svg preserveAspectRatio="none" viewBox="0 0 300 144">
        <path d={split ? 'M30 72 H105' : 'M30 72 H270'} stroke="var(--rail)" fill="none" />
        <path
          d={
            split
              ? 'M30 72 H105 C150 72 145 30 190 30 S230 72 270 72 M105 72 C150 72 145 114 190 114 S230 72 270 72'
              : sale
                ? 'M190 72 V115 C190 115 190 115 190 115 S230 72 270 72 M30 72 H270'
                : 'M30 72 H270'
          }
          className="st-beam"
        />
      </svg>
      <Glyph kind="client" />
      <Glyph kind={sale ? 'api' : split ? 'balance' : 'queue'} />
      <Glyph kind={sale ? 'cache' : split ? 'api' : 'worker'} />
      <Glyph kind="reply" />
      {type !== 'jobs' && <Glyph kind={sale ? 'db' : 'api'} />}
    </div>
  )
}
export default function Studio({ id }: { id?: string }) {
  const [demo] = useState(() => (id === 'domino-effect' ? domino() : null))
  const [guided] = useState(() =>
    id === 'database-down' || id === 'retry-storm' || id === 'false-recovery'
      ? createProject('sale')
      : null,
  )
  const [initial] = useState(() => (id ? read(id)?.project : undefined))
  const [list, setList] = useState(() => (initial ? [] : recent()))
  const [message, setMessage] = useState(
    id && !initial
      ? 'This project is unavailable in this browser. Import its JSON file to open a copy.'
      : '',
  )
  const file = useRef<HTMLInputElement>(null)
  function create(project: Project) {
    const id = uid()
    save(id, project)
    location.hash = 'studio/' + id
  }
  if (id === 'perfect-storm')
    return (
      <ChaosLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'continental-blackout')
    return (
      <RegionLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'double-charge')
    return (
      <ChargeLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'double-booking')
    return (
      <BookingLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'two-kings')
    return (
      <ConsensusLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'overloaded-shard')
    return (
      <ShardLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'great-reshuffle')
    return (
      <ReshuffleLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'vanishing-cache')
    return (
      <CacheLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'uninvited-traffic')
    return (
      <TrafficLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'invisible-bottleneck')
    return (
      <TraceLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'phantom-refund')
    return (
      <SagaLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'missing-order')
    return (
      <EventLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'last-pair')
    return (
      <ConsistencyLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (id === 'midnight-drop')
    return (
      <ScalingLab
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (demo)
    return (
      <RoutingLab
        {...demo}
        guided
        back="Studio"
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (guided && id === 'false-recovery')
    return (
      <RecoveryLab
        g={guided.graphs[1]}
        load={guided.load}
        guided
        back="Studio"
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (guided && id === 'retry-storm')
    return (
      <RetryStorm
        graph={guided.graphs[1]}
        load={guided.load}
        guided
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (guided)
    return (
      <FailureLab
        graph={guided.graphs[1]}
        load={guided.load}
        guided
        exit={() => {
          location.hash = 'studio'
        }}
      />
    )
  if (initial && id) return <Editor id={id} initial={initial} />
  return (
    <main className="wrap br-studio st-home">
      <div className="intro">
        <div>
          <h1>Benchrift Studio</h1>
          <p>Design a system, replay traffic and see where requests slow down.</p>
        </div>
        <div className="actions">
          <a href="#review" className="btn">
            Architecture review
          </a>
          <input
            type="file"
            accept=".json,application/json"
            hidden
            ref={file}
            aria-label="Project file"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 250000) throw Error()
                create(parseProject(await f.text()))
              } catch {
                setMessage(
                  'Could not open that file. Choose a valid Studio JSON project under 250 KB.',
                )
              }
            }}
          />
          <button className="btn" onClick={() => file.current?.click()}>
            <Upload />
            Import JSON
          </button>
          <button className="btn primary" onClick={() => create(createProject('blank'))}>
            <Plus />
            Blank project
          </button>
        </div>
      </div>
      {message && <p role="alert">{message}</p>}
      <h2>
        <PanelsTopLeft />
        Start from a template
      </h2>
      <div className="st-cards">
        {(['sale', 'split', 'jobs'] as const).map((key) => (
          <button className="st-card" key={key} onClick={() => create(createProject(key))}>
            <Preview type={key} />
            <strong>
              {templates[key].title}
              <ArrowUpRight />
            </strong>
            <span>{templates[key].description}</span>
          </button>
        ))}
      </div>
      <div className="rs-lessons">
        <a className="fl-launch lp-launch" href="#studio/perfect-storm">
          <span className="fl-symbol">
            <CloudLightning />
          </span>
          <span>
            <small>Chaos Lab · Resilience testing</small>
            <strong>The Perfect Storm</strong>
            <span>
              Inject overlapping faults into a flash sale. Trace the cascade and test your repair.
            </span>
          </span>
          <b>
            Run experiment <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch lp-launch" href="#studio/continental-blackout">
          <span className="fl-symbol">
            <Globe2 />
          </span>
          <span>
            <small>Global Resilience Lab · Geo-replication</small>
            <strong>The Continental Blackout</strong>
            <span>
              Mumbai goes dark. Find Asha’s order, move checkout and bring the region back safely.
            </span>
          </span>
          <b>
            Explore regions <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch" href="#studio/double-charge">
          <span className="fl-symbol">
            <CreditCard />
          </span>
          <span>
            <small>Idempotency Lab · Safe retries</small>
            <strong>The Double Charge</strong>
            <span>
              A payment succeeds but its reply disappears. Trace the retry and protect the customer.
            </span>
          </span>
          <b>
            Trace payment <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch lp-launch" href="#studio/double-booking">
          <span className="fl-symbol">
            <Ticket />
          </span>
          <span>
            <small>Concurrency Lab · Distributed locks</small>
            <strong>The Double Booking</strong>
            <span>
              Two tickets for seat H12. Move a checkout on the timeline and catch the race.
            </span>
          </span>
          <b>
            Explore bookings <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch" href="#studio/two-kings">
          <span className="fl-symbol">
            <Crown />
          </span>
          <span>
            <small>Consensus Lab · Leader election</small>
            <strong>The Two Kings</strong>
            <span>
              Two leaders, one order. Break the network and keep a second courier from leaving.
            </span>
          </span>
          <b>
            Explore consensus <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch ca-launch" href="#studio/overloaded-shard">
          <span className="fl-symbol">
            <Database />
          </span>
          <span>
            <small>Shard Lab · Live migration</small>
            <strong>The Overloaded Shard</strong>
            <span>
              Move a busy customer group while the store is open. Keep every confirmed order.
            </span>
          </span>
          <b>
            Explore shards <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch" href="#studio/great-reshuffle">
          <span className="fl-symbol">
            <Network />
          </span>
          <span>
            <small>Routing Lab · Service discovery</small>
            <strong>The Great Reshuffle</strong>
            <span>
              Add a server during a sale. Find out why moving products can slow down the store.
            </span>
          </span>
          <b>
            Explore routing <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch ca-launch" href="#studio/vanishing-cache">
          <span className="fl-symbol">
            <Layers3 />
          </span>
          <span>
            <small>Cache Lab · Data freshness</small>
            <strong>The Vanishing Cache</strong>
            <span>
              A thousand shoppers, one expired price. Stop the rush and keep every checkout
              accurate.
            </span>
          </span>
          <b>
            Explore memory <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch tr-launch" href="#studio/uninvited-traffic">
          <span className="fl-symbol">
            <ShieldCheck />
          </span>
          <span>
            <small>Traffic Lab · API protection</small>
            <strong>The Uninvited Traffic</strong>
            <span>
              Keep checkout open while automated clients compete for the same 5,000 slots per
              second.
            </span>
          </span>
          <b>
            Control traffic <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch tr-launch" href="#studio/invisible-bottleneck">
          <span className="fl-symbol">
            <Activity />
          </span>
          <span>
            <small>Trace Lab · Observability</small>
            <strong>The Invisible Bottleneck</strong>
            <span>
              Every health check passes. Follow an eight-second checkout and find the missing time.
            </span>
          </span>
          <b>
            Start investigation <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch sg-launch" href="#studio/phantom-refund">
          <span className="fl-symbol">
            <Workflow />
          </span>
          <span>
            <small>Saga Lab · Distributed transactions</small>
            <strong>The Phantom Refund</strong>
            <span>The receipt says refunded. Follow the money and recover the order.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch mq-launch" href="#studio/missing-order">
          <span className="fl-symbol">
            <PackageOpen />
          </span>
          <span>
            <small>Event Lab · Message queues</small>
            <strong>The Missing Order</strong>
            <span>Recover a confirmed order and ship it once, even after a crash.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch lp-launch" href="#studio/last-pair">
          <span className="fl-symbol">
            <Database />
          </span>
          <span>
            <small>Consistency Lab · Distributed databases</small>
            <strong>The Last Pair</strong>
            <span>Trace two receipts for one pair and repair checkout.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch md-launch" href="#studio/midnight-drop">
          <span className="fl-symbol">
            <MoonStar />
          </span>
          <span>
            <small>Elastic infrastructure · Auto scaling</small>
            <strong>The Midnight Drop</strong>
            <span>Get servers ready for a midnight sale and stay within budget.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch" href="#studio/database-down">
          <span className="fl-symbol">
            <Activity />
          </span>
          <span>
            <small>Failure Lab · Guided incident</small>
            <strong>Database Down</strong>
            <span>Keep a flash sale running while the database is offline.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch rs-launch" href="#studio/retry-storm">
          <span className="fl-symbol">
            <Repeat2 />
          </span>
          <span>
            <small>Failure Lab · Resilience</small>
            <strong>Retry Storm</strong>
            <span>Stop repeated requests from overwhelming the database.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch cb-launch" href="#studio/false-recovery">
          <span className="fl-symbol">
            <ShieldCheck />
          </span>
          <span>
            <small>Failure Lab · Circuit breakers</small>
            <strong>False Recovery</strong>
            <span>Test a shaky connection before restoring traffic.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
        <a className="fl-launch rt-launch" href="#studio/domino-effect">
          <span className="fl-symbol">
            <Network />
          </span>
          <span>
            <small>Failure Lab · Failover</small>
            <strong>The Domino Effect</strong>
            <span>Move traffic without overloading the next replica.</span>
          </span>
          <b>
            Start incident <ArrowUpRight />
          </b>
        </a>
      </div>
      <h2>
        <Clock3 />
        Recent projects
      </h2>
      <div className="st-list">
        {!list.length && (
          <p>Your projects will appear here as you edit. Export a JSON file to keep a backup.</p>
        )}
        {list.map(({ id, modified, project: p, saved }) => (
          <div className="st-row" key={id}>
            <a href={'#studio/' + id}>
              <FolderOpen />
              <span>{p.name}</span>
            </a>
            <small>
              {p.graphs.length} {p.graphs.length === 1 ? 'design' : 'designs'}
            </small>
            <small>{saved ? new Date(modified).toLocaleString() : 'Session only'}</small>
            <button className="icon" aria-label={'Export ' + p.name} onClick={() => download(p)}>
              <Download />
            </button>
            <button
              className="icon"
              aria-label={'Delete ' + p.name}
              onClick={() => {
                if (confirm('Delete “' + p.name + '” from this browser?')) {
                  if (!remove(id)) setMessage('Browser storage is unavailable.')
                  setList(recent())
                }
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
    </main>
  )
}
