import {
  CircleCheck,
  Database,
  Layers,
  ListFilter,
  Search,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { at, type Design, type Route, type Side } from './replay'

type Props = {
  side: Side
  route: Route
  design: Design
  tick: number
  id: number
  inspect: (title: string, description: string) => void
  pick: (id: number) => void
  inspectQueue: (side: Side) => void
}

function Node({
  title,
  stat,
  icon: Icon,
  tone,
  open,
}: {
  title: string
  stat: string
  icon: LucideIcon
  tone: string
  open: () => void
}) {
  return (
    <button className={'station ' + tone} onClick={open}>
      <Icon />
      <span>
        {title}
        <small>{stat}</small>
      </span>
    </button>
  )
}

function Wire({ tone, active, label }: { tone: string; active: boolean; label?: number }) {
  return (
    <div className={'wire ' + tone + (active ? ' flowing' : '')} aria-hidden="true">
      <i />
      {label !== undefined && <small>{label}</small>}
    </div>
  )
}

export function Lane({ side, route, design, tick, id, inspect, pick, inspectQueue }: Props) {
  const f = at(route, tick)
  // Packets travel during the interval that leads to the next snapshot.
  // This also shows the last batch just before playback stops at 1 second.
  const next = at(route, tick + 1)
  const caching = side === 'B' && design.cache
  const waiting = f.waiting.length
  const pressure = waiting > 0 || f.offline
  const limit = design.capacity * route.readers
  const title =
    side === 'A'
      ? 'Direct lookup'
      : caching
        ? 'Cache before lookup'
        : route.readers === 2
          ? 'Parallel readers'
          : 'Direct lookup'
  const position = f.waiting.indexOf(id)
  // Keep the selected request in the preview, even near the back of a long line.
  const preview = position < 20 ? f.waiting.slice(0, 20) : [...f.waiting.slice(0, 19), id]
  const queue = (
    <>
      <div className="lineup" aria-label={'Route ' + side + ' waiting requests'}>
        {preview.map((search) => (
          <button
            key={search}
            className={search === id ? 'pinned' : ''}
            title={'Follow search #' + search}
            aria-label={'Follow search ' + search + ' in ' + side}
            onClick={() => pick(search)}
          >
            <i />
            {search === id && <span>#{id}</span>}
          </button>
        ))}
      </div>
      {waiting > 20 && (
        <button
          className="moreWait"
          aria-label={'View full queue ' + side}
          onClick={() => inspectQueue(side)}
        >
          +{waiting - 20} more
        </button>
      )}
    </>
  )
  return (
    <section className={'lane lane' + side} aria-label={'Route ' + side}>
      <div className="laneTitle">
        <span className="routeID">{side}</span>
        <h2>{title}</h2>
        {waiting > 0 && (
          <button className="mobileWait" onClick={() => inspectQueue(side)}>
            View queue
          </button>
        )}
        <button
          className={'waitingCount ' + (waiting ? 'busy' : 'clear')}
          disabled={!waiting}
          onClick={() => inspectQueue(side)}
        >
          {waiting} waiting
        </button>
      </div>
      <div className="diagram">
        <Node
          title="Search API"
          stat={f.arrived + ' requests'}
          tone="incoming"
          icon={Search}
          open={() =>
            inspect(
              'Search API',
              'This is the entrance to the store. Both routes receive the same 100 searches. ' +
                (design.burst
                  ? 'All 100 arrive in the final 0.1 seconds.'
                  : 'Ten arrive every 0.1 seconds during the sale.') +
                ' So far ' +
                f.arrived +
                ' have arrived.',
            )
          }
        />
        <Wire tone="incoming" active={next.incoming > 0} />
        <div className="middleStation">
          {caching ? (
            <Node
              title="Cache"
              stat={f.hits + ' hits'}
              tone="clear"
              icon={Zap}
              open={() =>
                inspect(
                  'Cache',
                  'The cache remembers common prices. It answered ' +
                    f.hits +
                    ' searches directly. The other ' +
                    (f.arrived - f.hits) +
                    ' went to the database. Change the hit rate to decide how often results are already in memory.',
                )
              }
            />
          ) : (
            <Node
              title="Queue"
              stat={waiting + ' waiting'}
              tone={waiting ? 'busy' : 'incoming'}
              icon={ListFilter}
              open={() =>
                inspect(
                  'Queue',
                  'Requests wait here until a database reader is free. The oldest goes first. ' +
                    (waiting
                      ? 'Search #' +
                        f.waiting[0] +
                        ' is next. Pick an orange mark to follow a waiting shopper.'
                      : 'No one is waiting right now.'),
                )
              }
            />
          )}
          {!caching && waiting > 0 && queue}
        </div>
        <Wire
          tone={pressure ? 'busy' : 'incoming'}
          active={caching ? next.incoming > next.cached : next.served > 0}
          label={caching ? f.arrived - f.hits : undefined}
        />
        <div className="middleStation">
          <Node
            title={route.readers === 2 ? '2 readers' : 'Database'}
            stat={f.offline ? 'Offline' : f.reads + ' reads'}
            tone={pressure ? 'busy' : 'incoming'}
            icon={route.readers === 2 ? Layers : Database}
            open={() =>
              inspect(
                'Database · Route ' + side,
                'The database stores product prices. ' +
                  route.readers +
                  ' reader' +
                  (route.readers === 1 ? ' handles' : 's handle') +
                  ' up to ' +
                  limit / 10 +
                  ' searches per 0.1 seconds. ' +
                  (f.offline
                    ? 'All readers were offline this step. '
                    : f.served + ' finished this step. ') +
                  waiting +
                  ' are waiting.',
              )
            }
          />
          {caching && waiting > 0 && queue}
        </div>
        <Wire tone="clear" active={next.served > 0} />
        <Node
          title="Complete"
          stat={f.reads + f.hits + ' replies'}
          tone="clear"
          icon={CircleCheck}
          open={() =>
            inspect(
              'Completed searches · Route ' + side,
              f.reads +
                ' database replies + ' +
                f.hits +
                ' cache replies = ' +
                (f.reads + f.hits) +
                ' completed. ' +
                waiting +
                ' are still waiting. No searches are dropped in this simulation.',
            )
          }
        />
        {caching && (
          <div className={'shortcut clear' + (next.cached ? ' flowing' : '')}>
            <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
              <path d="M1 40V17Q1 2 16 2H384Q399 2 399 17V40" pathLength="100" />
              <path className="packet" d="M1 40V17Q1 2 16 2H384Q399 2 399 17V40" pathLength="100" />
            </svg>
            <button
              onClick={() =>
                inspect(
                  'Cache shortcut',
                  'Of the ' +
                    f.arrived +
                    ' searches so far, ' +
                    f.hits +
                    ' skipped the database. The others went through the database queue. Cache lookups take no extra capacity in this teaching model.',
                )
              }
            >
              {f.hits} skip the database
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export function CanvasGuide() {
  return (
    <div className="prose">
      <p>
        Both routes get the same 100 price searches. A is the original store. Edit B to try a
        different design. Counts are simulated, independent of the DuckDB benchmark.
      </p>
      <h3>1. Follow a shopper</h3>
      <p>
        Replay sends ten searches every 0.1 seconds. The database answers eight per step at 80 reads
        per second. Pick an orange queue mark or select a search number. The trace explains what
        happened to that shopper on both routes.
      </p>
      <h3>2. Change one thing</h3>
      <p>
        Try 0% cache hits, then 20%. A hit means a saved price can skip the line. A second reader
        doubles B’s database capacity. A burst moves all arrivals into the final step. The outage
        stops both databases from 0.4 to 0.7 seconds.
      </p>
      <h3>3. Rewind the same sale</h3>
      <p>
        Drag the timeline, step in either direction or change playback speed. At one second the sale
        pauses. Finish the queue to see what happens after arrivals stop. Select a component for its
        details. On phones, switch between A and B above the path.
      </p>
      <p>
        We model evenly distributed hits, unlimited queues and predictable readers. Network delays,
        stale prices and cache maintenance are outside this simulation.
      </p>
    </div>
  )
}
