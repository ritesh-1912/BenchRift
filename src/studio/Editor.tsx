import { basic, missing } from './messaging'
import { ConsistencyLab } from './ConsistencyLab'
import { ScalingLab } from './ScalingLab'
import { base, sale } from './scaling'
import { RecoveryLab } from './RecoveryLab'
import { RoutingLab } from './RoutingLab'
import { lazy, useEffect, useState, useMemo } from 'react'
import {
  ArrowLeft,
  Download,
  Undo2,
  Redo2,
  GitFork,
  ChartNoAxesColumn,
  Play,
  Pause,
  HardDrive,
  Trash2,
  Pencil,
  Workflow,
  Activity,
} from 'lucide-react'
import { FailureLab } from './FailureLab'
import { NameField } from './Parts'
import { Diagram } from './Diagram'
import { Traffic, Replay, Compare } from './Replay'
import { save, download } from './projects'
import { maxGraphs, problems, type Project, type Graph } from './graph'
import { simulate, saleEnd, frameAt } from './engine'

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

type Snapshot = { project: Project; index: number }
const letter = (i: number) => String.fromCharCode(65 + i)
export function Editor({ id, initial }: { id: string; initial: Project }) {
  const [current, set] = useState<Snapshot>({ project: initial, index: initial.graphs.length - 1 })
  const { project, index } = current
  const [past, undoStack] = useState<Snapshot[]>([]),
    [future, redoStack] = useState<Snapshot[]>([])
  const [saved, status] = useState(true)
  const [regionId, openRegion] = useState('')
  const [chargeId, openCharge] = useState('')
  const [bookingId, openBooking] = useState('')
  const [voterId, openVoter] = useState('')
  const [shardId, openShard] = useState('')
  const [routerId, openRouter] = useState('')
  const [cacheId, openCache] = useState('')
  const [entrance, inspectTraffic] = useState('')
  const [monitor, observe] = useState('')
  const [workflow, saga] = useState('')
  const [queue, broker] = useState('')
  const [database, cluster] = useState('')
  const [pool, scale] = useState<{ id: string; source: string } | null>(null)
  const [group, route] = useState('')
  const [edge, protect] = useState('')
  const [chaos, setChaos] = useState(false)
  const [lab, setLab] = useState(false)
  const [compare, show] = useState(false)
  const [tick, setTick] = useState(saleEnd),
    [playing, play] = useState(false)
  const [trace, track] = useState(0),
    [speed, setSpeed] = useState(0.25)
  const g = project.graphs[index]
  const issues = useMemo(() => problems(g), [g])
  const run = useMemo(
    () => (issues.length ? null : simulate(g, project.load)),
    [g, issues, project.load],
  )
  useEffect(() => {
    status(save(id, project))
  }, [id, project])
  useEffect(() => {
    if (!playing || !run) return
    const timer = setTimeout(() => {
      const next = tick + 1
      setTick(next)
      if (next === saleEnd || next >= run.frames.length - 1) play(false)
    }, 100 / speed)
    return () => clearTimeout(timer)
  }, [tick, playing, run, speed])
  function seek(t: number) {
    play(false)
    setTick(t)
  }
  function restore(next: Snapshot) {
    seek(saleEnd)
    if (trace > next.project.load.count) track(0)
    set(next)
  }
  function change(project: Project, i = index) {
    undoStack([...past.slice(-59), current])
    redoStack([])
    restore({ project, index: i })
  }
  function replace(next: Graph) {
    change({ ...project, graphs: project.graphs.map((v, i) => (i === index ? next : v)) })
  }
  function undo() {
    if (!past.length) return
    redoStack([...future, current])
    undoStack(past.slice(0, -1))
    restore(past.at(-1)!)
  }
  function redo() {
    if (!future.length) return
    undoStack([...past, current])
    redoStack(future.slice(0, -1))
    restore(future.at(-1)!)
  }
  function open(i: number) {
    show(false)
    restore({ project, index: i })
  }
  function fork() {
    const copy = structuredClone(g)
    copy.name = g.name.slice(0, 50) + ' copy'
    change({ ...project, graphs: [...project.graphs, copy] }, project.graphs.length)
    show(false)
  }
  function toggle() {
    if (playing) {
      play(false)
      return
    }
    if (tick >= saleEnd) setTick(0)
    play(true)
  }
  if (regionId)
    return (
      <RegionLab
        design={{ g, load: project.load, target: regionId }}
        exit={() => openRegion('')}
        save={(regional) => {
          openRegion('')
          replace({ ...g, parts: g.parts.map((n) => (n.id === regionId ? { ...n, regional } : n)) })
        }}
      />
    )
  if (chargeId)
    return (
      <ChargeLab
        design={{ g, load: project.load, target: chargeId }}
        exit={() => openCharge('')}
        save={(payment) => {
          openCharge('')
          replace({ ...g, parts: g.parts.map((n) => (n.id === chargeId ? { ...n, payment } : n)) })
        }}
      />
    )
  if (bookingId)
    return (
      <BookingLab
        design={{ g, load: project.load, target: bookingId }}
        exit={() => openBooking('')}
        save={(booking) => {
          openBooking('')
          replace({
            ...g,
            parts: g.parts.map((n) => (n.id === bookingId ? { ...n, booking } : n)),
          })
        }}
      />
    )
  if (voterId)
    return (
      <ConsensusLab
        design={{ g, load: project.load, target: voterId }}
        exit={() => openVoter('')}
        save={(consensus) => {
          openVoter('')
          replace({
            ...g,
            parts: g.parts.map((n) => (n.id === voterId ? { ...n, consensus } : n)),
          })
        }}
      />
    )
  if (shardId)
    return (
      <ShardLab
        design={{ g, load: project.load, target: shardId }}
        exit={() => openShard('')}
        save={(partitioning) => {
          openShard('')
          replace({
            ...g,
            parts: g.parts.map((n) => (n.id === shardId ? { ...n, partitioning } : n)),
          })
        }}
      />
    )
  if (routerId)
    return (
      <ReshuffleLab
        design={{ g, load: project.load, target: routerId }}
        exit={() => openRouter('')}
        save={(distribution) => {
          openRouter('')
          replace({
            ...g,
            parts: g.parts.map((n) => (n.id === routerId ? { ...n, distribution } : n)),
          })
        }}
      />
    )
  if (cacheId)
    return (
      <CacheLab
        design={{ g, load: project.load, target: cacheId }}
        exit={() => openCache('')}
        save={(caching) => {
          openCache('')
          replace({ ...g, parts: g.parts.map((n) => (n.id === cacheId ? { ...n, caching } : n)) })
        }}
      />
    )
  if (entrance)
    return (
      <TrafficLab
        design={{ g, target: entrance, load: project.load }}
        save={(protection) => {
          inspectTraffic('')
          replace({
            ...g,
            parts: g.parts.map((n) => (n.id === entrance ? { ...n, protection } : n)),
          })
        }}
        exit={() => inspectTraffic('')}
      />
    )
  if (monitor)
    return (
      <TraceLab
        design={{ g, load: project.load, target: monitor }}
        save={replace}
        exit={() => observe('')}
      />
    )
  if (workflow) {
    const node = g.parts.find((n) => n.id === workflow)!
    return (
      <SagaLab
        initial={node.saga}
        exit={() => saga('')}
        save={(value) =>
          replace({ ...g, parts: g.parts.map((n) => (n === node ? { ...n, saga: value } : n)) })
        }
      />
    )
  }
  if (queue) {
    const node = g.parts.find((v) => v.id === queue)!
    return (
      <EventLab
        initial={
          node.broker ?? {
            policy: { ...basic, capacity: node.buffer },
            traffic: { ...missing, publisher: 0, orders: project.load.count },
          }
        }
        name={node.name}
        exit={() => broker('')}
        save={(value) =>
          replace({ ...g, parts: g.parts.map((p) => (p === node ? { ...p, broker: value } : p)) })
        }
      />
    )
  }
  if (database) {
    const node = g.parts.find((v) => v.id === database)!
    return (
      <ConsistencyLab
        initial={node.cluster}
        name={node.name}
        exit={() => cluster('')}
        save={(value) =>
          replace({ ...g, parts: g.parts.map((p) => (p === node ? { ...p, cluster: value } : p)) })
        }
      />
    )
  }
  if (pool) {
    const hub = g.parts.find((p) => p.id === pool.id)!
    const sample = g.parts.find((p) => p.id === pool.source)!
    const min = Math.min(8, g.wires.filter((w) => w.from === pool.id).length)
    return (
      <ScalingLab
        initial={
          hub.scaling ?? {
            plan: { ...base, min, warm: Math.max(6, min) },
            scenario: { ...sale, rate: sample.rate },
          }
        }
        name={hub.name + ' · ' + (hub.scaling ? 'Saved group' : 'Modeled on ' + sample.name)}
        exit={() => scale(null)}
        save={(scaling) =>
          replace({ ...g, parts: g.parts.map((p) => (p === hub ? { ...p, scaling } : p)) })
        }
      />
    )
  }
  if (group)
    return (
      <RoutingLab g={g} load={project.load} initial={group} back="design" exit={() => route('')} />
    )
  if (edge)
    return (
      <RecoveryLab
        g={g}
        load={project.load}
        initial={edge}
        back="design"
        exit={() => protect('')}
      />
    )
  if (chaos) return <ChaosLab custom={{ g, load: project.load }} exit={() => setChaos(false)} />
  if (lab) return <FailureLab graph={g} load={project.load} exit={() => setLab(false)} />
  return (
    <main
      className="br-studio st-editor"
      onKeyDown={(e) => {
        if (
          (e.metaKey || e.ctrlKey) &&
          e.key.toLowerCase() === 'z' &&
          !(e.target instanceof HTMLInputElement)
        ) {
          e.preventDefault()
          if (e.shiftKey) redo()
          else undo()
        }
      }}
    >
      <div className="st-toolbar">
        <a href="#studio" aria-label="Back to Studio" className="icon">
          <ArrowLeft />
        </a>
        <h1>
          <NameField
            label="Project name"
            name={project.name}
            commit={(name) => change({ ...project, name })}
          />
        </h1>
        <small className={saved ? '' : 'warn'}>
          <HardDrive />
          {saved ? 'Saved locally' : 'Session only · Export a backup'}
        </small>
        <div>
          <button className="icon" aria-label="Undo" disabled={!past.length} onClick={undo}>
            <Undo2 />
          </button>
          <button className="icon" aria-label="Redo" disabled={!future.length} onClick={redo}>
            <Redo2 />
          </button>
          <button className="btn" onClick={() => download(project)}>
            <Download />
            Export JSON
          </button>
          {saved && !compare && (
            <a className="btn" href={'#review/studio/' + id + '/' + index}>
              Review design
            </a>
          )}
          {!compare && (
            <button className="btn primary" disabled={!run} title={issues[0]} onClick={toggle}>
              {playing ? (
                <>
                  <Pause />
                  Pause
                </>
              ) : (
                <>
                  <Play />
                  Run replay
                </>
              )}
            </button>
          )}
        </div>
      </div>
      <div className="st-frame">
        <div className="st-tabs">
          <div>
            {project.graphs.map((graph, i) => (
              <button key={i} aria-pressed={!compare && i === index} onClick={() => open(i)}>
                <b>{letter(i)}</b>
                <span>{graph.name}</span>
              </button>
            ))}
            <button
              disabled={project.graphs.length === maxGraphs}
              title="Make an independent copy"
              onClick={fork}
            >
              <GitFork />
              {project.graphs.length === maxGraphs ? '6 design limit' : 'Fork'}
            </button>
          </div>
          {!compare && (
            <button
              className="btn fl-open"
              disabled={!run}
              title={issues[0]}
              onClick={() => {
                play(false)
                setChaos(true)
                window.scrollTo(0, 0)
              }}
            >
              Chaos Lab
            </button>
          )}
          {!compare && (
            <button
              className="btn fl-open"
              disabled={!run}
              title={issues[0]}
              onClick={() => {
                play(false)
                setLab(true)
                window.scrollTo(0, 0)
              }}
            >
              <Activity />
              Failure Lab
            </button>
          )}
          {compare ? (
            <button className="btn" onClick={() => open(index)}>
              <Workflow />
              Edit design
            </button>
          ) : (
            <button
              className="btn"
              onClick={() => {
                play(false)
                show(true)
              }}
            >
              <ChartNoAxesColumn />
              Compare designs
            </button>
          )}
        </div>
        {compare ? (
          <Compare project={project} open={open} />
        ) : (
          <Diagram
            key={index}
            {...{ g, playing, issues, tick }}
            regionLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openRegion(id)
                    window.scrollTo(0, 0)
                  }
            }
            chargeLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openCharge(id)
                    window.scrollTo(0, 0)
                  }
            }
            bookingLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openBooking(id)
                    window.scrollTo(0, 0)
                  }
            }
            councilLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openVoter(id)
                    window.scrollTo(0, 0)
                  }
            }
            shardLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openShard(id)
                    window.scrollTo(0, 0)
                  }
            }
            reshuffle={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openRouter(id)
                    window.scrollTo(0, 0)
                  }
            }
            cacheLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    openCache(id)
                    window.scrollTo(0, 0)
                  }
            }
            trafficLab={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    inspectTraffic(id)
                    window.scrollTo(0, 0)
                  }
            }
            observe={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    observe(id)
                    window.scrollTo(0, 0)
                  }
            }
            saga={(id) => {
              play(false)
              saga(id)
              window.scrollTo(0, 0)
            }}
            broker={(id) => {
              play(false)
              broker(id)
              window.scrollTo(0, 0)
            }}
            cluster={(id) => {
              play(false)
              cluster(id)
              window.scrollTo(0, 0)
            }}
            scale={
              issues.length
                ? undefined
                : (id, source) => {
                    play(false)
                    scale({ id, source })
                    window.scrollTo(0, 0)
                  }
            }
            route={
              issues.length
                ? undefined
                : (id) => {
                    play(false)
                    route(id)
                    window.scrollTo(0, 0)
                  }
            }
            protect={
              issues.length
                ? undefined
                : (e) => {
                    play(false)
                    protect(e)
                    window.scrollTo(0, 0)
                  }
            }
            change={replace}
            frame={run ? frameAt(run, tick) : undefined}
            trace={run?.requests[trace - 1]}
          />
        )}
        <div className="st-console">
          <Traffic load={project.load} change={(load) => change({ ...project, load })} />
          {!compare &&
            (run ? (
              <Replay {...{ g, run, tick, seek, trace, track, speed, setSpeed }} />
            ) : (
              <p className="st-hint">
                {issues[0]} Replay unlocks when every route reaches a response.
              </p>
            ))}
        </div>
      </div>
      {!compare && (
        <div className="st-design">
          <Pencil />
          <NameField label="Design name" name={g.name} commit={(name) => replace({ ...g, name })} />
          <span>
            {g.parts.length} components · {g.wires.length} connections
          </span>
          <button
            className="icon"
            aria-label="Delete design"
            disabled={project.graphs.length === 1}
            onClick={() => {
              if (confirm('Delete ' + g.name + '?'))
                change(
                  { ...project, graphs: project.graphs.filter((_, i) => i !== index) },
                  Math.max(0, index - 1),
                )
            }}
          >
            <Trash2 />
          </button>
        </div>
      )}
    </main>
  )
}
