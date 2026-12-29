import { cacheKind } from './graph.ts'
import { useState, useEffect, useRef } from 'react'
import {
  ReactFlow,
  Background,
  BaseEdge,
  getBezierPath,
  type EdgeProps,
  MarkerType,
  useReactFlow,
  ReactFlowProvider,
  type XYPosition,
} from '@xyflow/react'
import { Minus, Plus, Scan, Focus, CheckCircle2, TriangleAlert } from 'lucide-react'
import { Block, Library, Inspector, dragType, type BlockNode } from './Parts'
import {
  addReplica,
  kinds,
  insert,
  wireId,
  connectionError,
  part,
  names,
  maxParts,
  type Graph,
  type Wire,
  type Kind,
  type Part,
  type Port,
} from './graph'
import { type Run, type Trace } from './engine'

function BreakerEdge(props: EdgeProps) {
  const [path, x, y] = getBezierPath(props)
  const state = props.data?.state,
    color = props.style?.stroke
  return (
    <>
      <BaseEdge
        path={path}
        id={props.id}
        markerEnd={props.markerEnd}
        style={props.style}
        interactionWidth={28}
      />
      <g transform={'translate(' + x + ' ' + y + ')'}>
        <svg
          x="-18"
          y="-14"
          width="36"
          height="28"
          viewBox="0 0 36 28"
          className="cb-contact"
          style={{ color }}
          aria-hidden="true"
        >
          <rect
            x="1"
            y="1"
            width="34"
            height="26"
            rx="9"
            stroke="currentColor"
            fill="var(--panel)"
          />
          <path
            d="M9 18H27"
            style={{
              transform:
                state === 'Open'
                  ? 'rotate(-43deg)'
                  : state === 'Half-open'
                    ? 'rotate(-23deg)'
                    : 'rotate(0deg)',
            }}
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="9" cy="18" r="3" fill="currentColor" />
          <circle cx="27" cy="18" r="3" fill="currentColor" />
        </svg>
      </g>
    </>
  )
}
function RouteEdge(props: EdgeProps) {
  const [path, x, y] = getBezierPath(props)
  const color = props.style?.stroke
  return (
    <>
      <BaseEdge
        id={props.id}
        path={path}
        style={props.style}
        markerEnd={props.markerEnd}
        interactionWidth={28}
      />
      <g transform={'translate(' + x + ' ' + y + ')'} style={{ color }} aria-hidden="true">
        <rect
          x="-15"
          y="-10"
          width="30"
          height="20"
          rx="8"
          fill="var(--panel)"
          stroke="currentColor"
        />
        <text y="4" textAnchor="middle" fill="currentColor" style={{ font: '12px Mono' }}>
          {Number(props.data?.count)}
        </text>
        {props.data?.check === true && (
          <circle className="rt-ping" cx="13" cy="-8" r="4" fill="currentColor" />
        )}
      </g>
    </>
  )
}
const edgeTypes = { breaker: BreakerEdge, route: RouteEdge }
const nodeTypes = { block: Block }
const fit = { padding: { x: '5%', y: 58 }, maxZoom: 1.15 } as const
type Props = {
  g: Graph
  regionLab?: (id: string) => void
  chargeLab?: (id: string) => void
  bookingLab?: (id: string) => void
  councilLab?: (id: string) => void
  shardLab?: (id: string) => void
  reshuffle?: (id: string) => void
  cacheLab?: (id: string) => void
  trafficLab?: (id: string) => void
  observe?: (id: string) => void
  saga?: (id: string) => void
  broker?: (id: string) => void
  cluster?: (id: string) => void
  scale?: (id: string, source: string) => void
  route?: (id: string) => void
  protect?: (id: string) => void
  change?: (g: Graph) => void
  lab?: {
    target: string
    select: (id: string) => void
    state: string
    fault: string
    boost: boolean
    routing?: {
      group: string
      label: string
      members: import('./routing').RouteFrame['members']
      check: boolean
    }
    gate?: { edge: string; state: string; choose: (id: string) => void }
    retry?: { id: string; count: number; policy: string; limited: boolean }
  }
  frame?: Run['frames'][number]
  trace?: Trace
  playing: boolean
  boardLabel?: string
  issues: string[]
  tick: number
}
export function Diagram(props: Props) {
  return (
    <ReactFlowProvider>
      <Board {...props} />
    </ReactFlowProvider>
  )
}
function Board({
  regionLab,
  chargeLab,
  bookingLab,
  councilLab,
  shardLab,
  reshuffle,
  cacheLab,
  trafficLab,
  observe,
  saga,
  broker,
  cluster,
  scale,
  route,
  protect,
  g,
  change,
  lab,
  frame,
  trace,
  playing,
  boardLabel,
  issues,
  tick,
}: Props) {
  const [picked, select] = useState(
    () => g.parts.find((n) => cacheKind(n.kind))?.id ?? g.parts[1]?.id ?? '',
  )
  const selected = lab?.target ?? picked
  const [message, inform] = useState('')
  const [hover, highlight] = useState('')
  const [moving, move] = useState<Record<string, XYPosition>>({})
  const flow = useReactFlow<BlockNode>()
  const board = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      flow.fitView(fit)
    })
    observer.observe(board.current!)
    return () => observer.disconnect()
  }, [flow])
  const links = g.wires
  const path = trace?.visits.filter((v) => v.entry <= tick)
  function focus(id: string) {
    select(id)
    inform('')
  }
  function commit(next: Graph, id: string) {
    focus(id)
    change?.(next)
  }
  function edit(n: Part) {
    commit({ ...g, parts: g.parts.map((p) => (p.id === n.id ? n : p)) }, n.id)
  }
  function remove(id: string) {
    commit(
      {
        ...g,
        parts: g.parts.filter((p) => p.id !== id),
        wires: links.filter((w) => w.from !== id && w.to !== id && wireId(w) !== id),
      },
      '',
    )
  }
  function connect(w: Wire) {
    const err = connectionError(g, w)
    if (err) return inform(err)
    commit({ ...g, wires: [...links, w] }, w.from)
  }
  function add(k: Kind, w?: Wire, pos?: XYPosition) {
    if (!kinds.includes(k)) return
    if (g.parts.length >= maxParts)
      return inform('A design supports up to ' + maxParts + ' components.')
    if ((k === 'client' || k === 'reply') && (w || g.parts.some((p) => p.kind === k)))
      return inform('Place one client at the start and one response at the end.')
    const a = g.parts.find((n) => n.id === w?.from),
      b = g.parts.find((n) => n.id === w?.to)
    let parts = g.parts
    let x = pos ? Math.round(pos.x - 85) : (g.parts.length % 4) * 230,
      y = pos ? Math.round(pos.y - 48) : Math.floor(g.parts.length / 4) * 165
    if (w && a && b) {
      if (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)) {
        const left = Math.min(a.x, b.x),
          shift = Math.max(0, 460 - Math.abs(b.x - a.x))
        parts = parts.map((p) => (p.x > left ? { ...p, x: p.x + shift } : p))
        x = left + 230
        y = a.y
      } else {
        const top = Math.min(a.y, b.y),
          shift = Math.max(0, 340 - Math.abs(b.y - a.y))
        parts = parts.map((p) => (p.y > top ? { ...p, y: p.y + shift } : p))
        y = top + 170
        x = a.x
      }
    }
    while (parts.some((p) => Math.abs(p.x - x) < 185 && Math.abs(p.y - y) < 115)) y += 165
    if (
      parts.some((n) => Math.max(Math.abs(n.x), Math.abs(n.y)) > 100000) ||
      Math.max(Math.abs(x), Math.abs(y)) > 100000
    )
      return inform('Move closer to the center before adding a component.')
    const n = part(k, x, y)
    let i = 2
    while (parts.some((p) => p.name === n.name)) n.name = names[k] + ' ' + i++
    try {
      commit(w ? insert({ ...g, parts }, w, n) : { ...g, parts: [...parts, n] }, n.id)
    } catch (error) {
      inform((error as Error).message)
    }
  }
  const nodes: BlockNode[] = g.parts.map((n) => ({
    id: n.id,
    type: 'block',
    position: moving[n.id] ?? { x: n.x, y: n.y },
    width: 170,
    height: 96,
    measured: { width: 170, height: 96 },
    selected: selected === n.id,
    ariaLabel: n.name,
    data: {
      n,
      stat: frame?.stats[n.id],
      member: lab?.routing?.members.find((m) => m.id === n.id),
      strategy: lab?.routing?.group === n.id ? lab.routing.label : undefined,
      retry: lab?.retry?.id === n.id ? lab.retry : undefined,
      incident: lab && n.id === lab.target ? lab : undefined,
      trace: !!path?.some((v) => v.part === n.id),
      top: links.some((w) => (w.port === 'miss' || w.port === 'checkout') && w.to === n.id),
    },
  }))
  const edges = links.map((w) => {
    const id = wireId(w),
      count = frame?.flow[id] ?? 0
    const marked =
      hover === id ||
      selected === id ||
      path?.some((v) => v.via === id && v.exit !== undefined && v.exit <= tick)
    const lane =
      lab?.routing?.group === w.from ? lab.routing.members.find((m) => m.id === w.to) : undefined
    const gate = lab?.gate?.edge === id ? lab.gate : undefined
    const blocked =
      !!lane?.excluded ||
      gate?.state === 'Open' ||
      (lab?.state === 'Active' &&
        w.from === lab.target &&
        (lab.fault === 'Offline' || (lab.fault === 'Bypassed' && w.port === 'hit')))
    const pressure = lab?.retry && frame?.stats[w.to].waiting.length
    const color = lane
      ? lane.excluded
        ? 'var(--fl-red)'
        : lane.waiting
          ? 'var(--scan)'
          : marked
            ? 'var(--purple)'
            : 'var(--blue)'
      : gate
        ? gate.state === 'Closed'
          ? 'var(--cache)'
          : gate.state === 'Half-open'
            ? 'var(--scan)'
            : gate.state === 'Open'
              ? 'var(--fl-red)'
              : 'var(--purple)'
        : blocked
          ? 'var(--fl-red)'
          : marked
            ? 'var(--purple)'
            : pressure
              ? 'var(--scan)'
              : w.port === 'control'
                ? 'var(--purple)'
                : w.port === 'hit'
                  ? 'var(--cache)'
                  : w.port === 'miss'
                    ? 'var(--scan)'
                    : 'var(--st-wire)'
    return {
      id,
      source: w.from,
      sourceHandle: w.port,
      target: w.to,
      targetHandle: 'in',
      animated: !blocked && playing && count > 0,
      interactionWidth: 28,
      type: lane ? 'route' : gate ? 'breaker' : undefined,
      data: lane ? { count, check: lab?.routing?.check } : gate ? { state: gate.state } : undefined,
      ariaLabel:
        g.parts.find((p) => p.id === w.from)?.name +
        ' to ' +
        g.parts.find((p) => p.id === w.to)?.name,
      style: {
        strokeDasharray: blocked ? '5 6' : undefined,
        stroke: color,
        strokeWidth: lane ? Math.min(6, 1.5 + count * 0.48) : marked ? 3.5 : 2,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color,
        width: lane ? 8 : 16,
        height: lane ? 8 : 16,
      },
    }
  })
  function edgeAt(x: number, y: number) {
    const edge = document
      .elementsFromPoint(x, y)
      .find((e) => e.closest('.react-flow__edge'))
      ?.closest('.react-flow__edge')
    return edge?.getAttribute('data-id') ?? ''
  }
  const note = message || issues[0]
  const active = g.parts.find((n) => n.id === selected)
  const focusPart = () => {
    if (!active) return
    flow.setCenter(active.x + 85, active.y + 48, {
      zoom: 1.22,
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220,
    })
  }
  return (
    <div className="st-work">
      {!lab && <Library g={g} add={(k) => add(k)} />}
      <div
        ref={board}
        className="st-board"
        onDragOver={(e) => {
          if (lab) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
          highlight(edgeAt(e.clientX, e.clientY))
        }}
        onDragLeave={() => highlight('')}
        onDrop={(e) => {
          if (lab) return
          e.preventDefault()
          highlight('')
          const w = links.find((w) => wireId(w) === edgeAt(e.clientX, e.clientY))
          add(
            e.dataTransfer.getData(dragType) as Kind,
            w,
            flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }),
          )
        }}
      >
        <ReactFlow<BlockNode>
          key={nodes.length}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodesDraggable={!lab}
          nodesConnectable={!lab}
          edgesFocusable={!lab}
          elementsSelectable={!lab}
          fitView
          fitViewOptions={fit}
          nodeExtent={[
            [-100000, -100000],
            [100000, 100000],
          ]}
          minZoom={0.08}
          maxZoom={2}
          deleteKeyCode={null}
          multiSelectionKeyCode={null}
          onNodesChange={(changes) => {
            if (lab) return
            for (const c of changes) {
              if (c.type === 'position' && c.position) {
                if (c.dragging) move({ [c.id]: c.position })
                else {
                  const n = g.parts.find((p) => p.id === c.id)
                  move({})
                  if (n && (c.position.x !== n.x || c.position.y !== n.y))
                    edit({ ...n, ...c.position })
                }
              }
              if (c.type === 'select' && c.selected) focus(c.id)
            }
          }}
          onNodeClick={(_, n) => (lab ? lab.select(n.id) : focus(n.id))}
          onEdgeClick={(_, e) => (lab?.gate ? lab.gate.choose(e.id) : focus(e.id))}
          onPaneClick={() => focus('')}
          onConnect={(c) =>
            connect({ from: c.source, to: c.target, port: (c.sourceHandle ?? 'out') as Port })
          }
        >
          <Background gap={20} size={1.2} color="var(--st-dot)" />
        </ReactFlow>
        {!nodes.length && <p className="st-empty">Add a Client to begin</p>}
        <div className={'st-health' + (note ? ' warn' : '')} role="status">
          {lab ? (
            <>
              <span className="fl-dot" />
              {lab.state}
            </>
          ) : note ? (
            <TriangleAlert />
          ) : (
            <CheckCircle2 />
          )}
          {!lab &&
            (note ||
              boardLabel ||
              (playing
                ? 'Replaying · ' + (tick / 10).toFixed(1) + ' s'
                : tick === 10
                  ? 'Ready to replay'
                  : 'Paused · ' + (tick / 10).toFixed(1) + ' s'))}
        </div>
        <div className="st-zoom">
          <button className="icon" aria-label="Zoom out" onClick={() => flow.zoomOut()}>
            <Minus />
          </button>
          <button className="icon" aria-label="Zoom in" onClick={() => flow.zoomIn()}>
            <Plus />
          </button>
          <button
            className="icon"
            disabled={!active}
            title="Zoom to selected component"
            aria-label="Zoom to selected component"
            onClick={focusPart}
          >
            <Focus />
          </button>
          <button className="icon" aria-label="Fit design" onClick={() => flow.fitView(fit)}>
            <Scan />
          </button>
        </div>
      </div>
      {!lab && frame && (
        <div className="st-summary">
          {frame.complete} done · {frame.waiting} waiting · {frame.dropped} dropped
        </div>
      )}
      {!lab && (
        <Inspector
          copyReplica={(group, source) => {
            try {
              commit(addReplica(g, group, source), group)
            } catch (e) {
              inform((e as Error).message)
            }
          }}
          {...{
            regionLab,
            chargeLab,
            bookingLab,
            councilLab,
            shardLab,
            reshuffle,
            cacheLab,
            trafficLab,
            observe,
            saga,
            broker,
            cluster,
            scale,
            route,
            protect,
            g,
            selected,
            edit,
            connect,
            remove,
            insert: add,
          }}
          select={focus}
        />
      )}
    </div>
  )
}
