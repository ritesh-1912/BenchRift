import { useEffect, useRef, useState } from 'react'
import {
  CheckCheck,
  Send,
  Smartphone,
  Laptop,
  WifiOff,
  ExternalLink,
  ScanLine,
  ArrowRight,
  Orbit,
} from 'lucide-react'
import {
  devices,
  owner,
  nodes,
  member,
  status,
  cursor,
  type Chat,
  type Command,
  type Message,
} from './devices'
import { fmt, type Network } from './model'

type SendCommand = (cmd: Command) => void
type View = { c: Chat; n: Network; send: SendCommand }
type Inspect = (id: number) => void
function Phone({
  c,
  n,
  send,
  i,
  inspect,
  typing,
  signal,
}: { i: number; inspect: Inspect; typing: string; signal: (s: boolean) => void } & View) {
  const [text, type] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const online = c.online[i],
    account = owner[i]
  const visible = c.messages.filter((m) => m.room === c.room && m.copies[i] > 0)
  if (n.reorder && !visible.at(-1)?.order && visible.length >= 2)
    visible.push(...visible.splice(-2).reverse())
  else if (visible.at(-1)?.order) visible.sort((a, b) => (a.seq || Infinity) - (b.seq || Infinity))
  const total = visible.reduce((sum, m) => sum + m.copies[i], 0)
  useEffect(() => {
    const v = scroll.current
    if (v) v.scrollTop = v.scrollHeight
  }, [total, c.room, typing])
  const names = c.room ? c.groups[c.room - 1] : account === 0 ? 'Aarav' : 'Riya'
  const presence = n.presence
    ? 'Presence unavailable'
    : devices.some((_, j) => member(c.room, j) && owner[j] !== account && c.online[j])
      ? 'Online'
      : 'Offline'
  return (
    <article className="ob-phone" aria-label={devices[i] + ' device'}>
      <div className="ac-row">
        <b>
          {i === 2 ? <Laptop /> : <Smartphone />}
          {devices[i]}
        </b>
        <button
          className={'ac-tag ' + (!online ? 'ar-warn' : '')}
          onClick={() => send({ type: 'connect', device: i })}
        >
          {online ? 'Disconnect' : 'Reconnect'} {devices[i]}
        </button>
      </div>
      <div className="ob-glass">
        <div className="ob-contact">
          <span>{names[0]}</span>
          <div>
            <b>{names}</b>
            <small>{!online ? 'Airplane mode' : typing ? typing + ' is typing…' : presence}</small>
          </div>
          {!online && <WifiOff />}
        </div>
        <div
          className="ob-chat"
          ref={scroll}
          tabIndex={0}
          role="region"
          aria-label={devices[i] + ' messages'}
        >
          {total === 0 && (
            <div className="ob-empty">
              <Orbit />
              <b>Ready for midnight?</b>
              <small>Send a message to start the trace.</small>
            </div>
          )}
          {visible.flatMap((m) =>
            Array.from({ length: m.copies[i] }, (_, j) => {
              const mine = owner[m.from] === account
              const state = mine ? status(m, m.from) : m.read[i] ? 'Read' : 'Received'
              return (
                <button
                  key={m.id + '-' + j}
                  className={'ob-bubble ' + (mine ? 'ob-mine' : '')}
                  onClick={() => inspect(m.id)}
                >
                  {!mine && <small>{devices[m.from]}</small>}
                  <span>{m.text}</span>
                  <small>
                    #{m.seq || '…'} · {j ? 'Duplicate' : state}
                    {state === 'Read' && <CheckCheck />}
                  </small>
                </button>
              )
            }),
          )}
        </div>
        <form
          className="ob-compose"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            send({ type: 'send', device: i, text })
            type('')
            signal(false)
          }}
        >
          <input
            aria-label={'Message from ' + devices[i]}
            maxLength={350}
            value={text}
            onChange={(e) => {
              type(e.target.value)
              signal(!!e.target.value)
            }}
            onBlur={() => signal(false)}
            placeholder={online ? 'Type a message…' : 'Queue offline…'}
          />
          <button
            className="icon"
            aria-label={'Send from ' + devices[i]}
            disabled={!text.trim() || c.messages.length >= 100}
          >
            <Send />
          </button>
        </form>
      </div>
      <div className="ac-actions">
        <button
          className="ar-link"
          disabled={!online}
          onClick={() => send({ type: 'read', device: i })}
        >
          Read on {devices[i]}
        </button>
        <button
          className="ac-tag"
          aria-pressed={c.slow[i]}
          onClick={() => send({ type: 'slow', device: i })}
        >
          Slow network
        </button>
        <button className="ac-tag" onClick={() => send({ type: 'restart', device: i })}>
          Restart app
        </button>
      </div>
      <small>
        Sync cursor · #{cursor(c, i, c.room)} {c.slow[i] ? '· +800 ms' : ''}
      </small>
    </article>
  )
}
type Mirror = { c: Chat; n: Network; typing: string }
const channel = (key: string) => new BroadcastChannel('benchrift-orbit-' + key)
export function useBridge(c: Chat, n: Network, send: SendCommand) {
  const [key, set] = useState(''),
    [writing, type] = useState<number | null>(null)
  const ref = useRef<BroadcastChannel | null>(null)
  const latest = useRef({ c, n, send, writing })
  latest.current = { c, n, send, writing }
  useEffect(() => {
    if (!key) return
    const bus = channel(key)
    ref.current = bus
    bus.onmessage = ({ data: v }) => {
      const state = latest.current
      if (v?.type === 'hello')
        bus.postMessage({ c: state.c, n: state.n, typing: state.writing === 0 ? 'Riya' : '' })
      else if (v?.type === 'typing') type(v.value ? 1 : null)
      else if (
        v?.device === 1 &&
        ['connect', 'slow', 'read', 'restart', 'send'].includes(v.type) &&
        (v.type !== 'send' || typeof v.text === 'string')
      )
        state.send(v)
    }
    return () => {
      bus.postMessage({ closed: true })
      bus.close()
      ref.current = null
    }
  }, [key])
  useEffect(() => {
    ref.current?.postMessage({ c, n, typing: writing === 0 ? 'Riya' : '' })
  }, [c, n, writing])
  function open() {
    const token = crypto.randomUUID()
    set(token)
    window.open(location.href.split('#')[0] + '#architect/chat/peer/' + token, '_blank', 'noopener')
  }
  return { open, writing, type, sharing: !!key, stop: () => set('') }
}
export function Companion({ token }: { token: string }) {
  const [view, show] = useState<Mirror>(),
    [id, pick] = useState(0)
  const ref = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const bus = channel(token)
    ref.current = bus
    const hello = () => bus.postMessage({ type: 'hello' })
    const id = setInterval(hello, 1500)
    bus.onmessage = ({ data }) => {
      if (data.closed) {
        show(undefined)
        return
      }
      if (data.c) show(data)
    }
    hello()
    return () => {
      clearInterval(id)
      bus.close()
    }
  }, [token])
  const m = view?.c.messages.find((m) => m.id === id)
  return (
    <main className="wrap ar ac pg ob ob-peer">
      <h1>Orbit · Companion</h1>
      <p>Shared locally with the lab tab. Keep the original tab open.</p>
      {view ? (
        <>
          <Phone
            {...view}
            i={1}
            send={(cmd) => ref.current?.postMessage(cmd)}
            signal={(value) => ref.current?.postMessage({ type: 'typing', value })}
            inspect={pick}
          />
          {m && (
            <small>
              Message #{m.id} · {m.steps.at(-1)?.label}
            </small>
          )}
        </>
      ) : (
        <p role="status">Waiting for the lab. If sharing ended, open a new companion there.</p>
      )}
    </main>
  )
}
export function Devices({
  c,
  n,
  send,
  bridge,
  inspect,
}: { bridge: ReturnType<typeof useBridge>; inspect: Inspect } & View) {
  const [more, show] = useState(false),
    [rename, edit] = useState(false),
    [name, type] = useState(''),
    [confirm, ask] = useState(false)
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <div className="ac-actions">
            <button
              className="btn"
              aria-pressed={!c.room}
              onClick={() => send({ type: 'room', room: 0 })}
            >
              Private chat
            </button>
            {c.groups.map((name, i) => (
              <button
                key={i}
                className="btn"
                aria-pressed={c.room === i + 1}
                onClick={() => send({ type: 'room', room: i + 1 })}
              >
                {name}
              </button>
            ))}
            <button className="ar-link" onClick={() => edit(!rename)}>
              New group
            </button>
          </div>
          <div className="ac-actions">
            <button className="btn" onClick={() => show(!more)}>
              {more ? 'Hide laptop' : 'Show laptop'}
            </button>
            {typeof BroadcastChannel !== 'undefined' &&
              (bridge.sharing ? (
                <button className="btn" onClick={bridge.stop}>
                  Stop sharing
                </button>
              ) : (
                <button className="btn" onClick={bridge.open}>
                  Open companion
                  <ExternalLink />
                </button>
              ))}
          </div>
        </div>
        {rename && (
          <form
            className="ac-actions"
            onSubmit={(e) => {
              e.preventDefault()
              send({ type: 'group', text: name })
              type('')
              edit(false)
            }}
          >
            <input
              aria-label="Group name"
              value={name}
              onChange={(e) => type(e.target.value)}
              maxLength={32}
            />
            <button
              className="btn primary"
              disabled={!name.trim() || c.groups.includes(name.trim()) || c.groups.length >= 8}
            >
              Create group
            </button>
            <small>Riya, Aarav and Isha · up to eight group threads.</small>
          </form>
        )}
        <p>
          Tap a bubble to inspect it. Disconnect Aarav, send a greeting from Riya and restart the
          gateway. Then reconnect Aarav. Use sample text only. Companion shares this local lab with
          a second tab.
        </p>
      </section>
      <div className="ob-phones">
        {[0, 1, ...(c.room ? [3] : []), ...(more ? [2] : [])].map((i) => (
          <Phone
            key={i + '-' + c.room}
            c={c}
            n={n}
            send={send}
            i={i}
            inspect={inspect}
            typing={
              bridge.writing !== null &&
              owner[bridge.writing] !== owner[i] &&
              c.online[bridge.writing]
                ? devices[bridge.writing]
                : ''
            }
            signal={(s) => bridge.type(s ? i : null)}
          />
        ))}
      </div>
      <section className="ar-card ar-pad">
        <div className="ac-actions">
          <button className="btn" onClick={() => send({ type: 'crash' })}>
            Restart gateway
          </button>
          <button className="btn" onClick={() => send({ type: 'tick' })}>
            Wait 5 seconds
          </button>
          <button className="btn primary" onClick={() => send({ type: 'sync' })}>
            Sync all devices
          </button>
          <button className="ac-tag" onClick={() => send({ type: 'full' })}>
            {c.full ? 'Full history' : 'Incremental sync'}
          </button>
          <label>
            <input
              type="checkbox"
              checked={c.receipts}
              onChange={() => send({ type: 'receipts' })}
            />{' '}
            Read receipts
          </label>
        </div>
        <small>
          {c.messages.length}/100 sample messages · {fmt(c.historyReads)} history rows inspected ·{' '}
          {fmt(c.now)} ms sample clock. The laptop belongs to Riya. Restart app clears received
          copies and attempts a fresh sync.
        </small>
        <div className="ac-actions">
          <button className="ar-link" onClick={() => ask(!confirm)}>
            {confirm ? 'Cancel' : 'Clear sample chat'}
          </button>
          {confirm && (
            <button
              className="btn"
              onClick={() => {
                send({ type: 'clear' })
                ask(false)
              }}
            >
              Confirm clear
            </button>
          )}
        </div>
      </section>
    </>
  )
}
export function XRay({
  c,
  id,
  pick,
  send,
  inspect,
}: {
  c: Chat
  id: number
  pick: (id: number) => void
  send: SendCommand
  inspect: (i: number) => void
}) {
  const m = c.messages.find((v) => v.id === id) ?? c.messages.at(-1)
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>
          <ScanLine />
          Message X-Ray
        </h2>
        {m && (
          <select aria-label="Inspect message" value={m.id} onChange={(e) => pick(+e.target.value)}>
            {c.messages.map((v) => (
              <option key={v.id} value={v.id}>
                #{v.id} · {devices[v.from]} · {v.text.slice(0, 24)}
              </option>
            ))}
          </select>
        )}
      </div>
      {m ? (
        <Trace key={m.id} m={m} send={send} inspect={inspect} />
      ) : (
        <p>Send a sample from Devices to see its journey here.</p>
      )}
    </section>
  )
}
function Trace({
  m,
  send,
  inspect,
}: {
  m: Message
  send: SendCommand
  inspect: (i: number) => void
}) {
  const [pos, set] = useState(-1)
  useEffect(() => {
    if (pos < 0) return
    const handle = setTimeout(() => set(pos >= m.steps.length ? -1 : pos + 1), 420)
    return () => clearTimeout(handle)
  }, [pos, m.steps.length])
  return (
    <div className="ac-pair">
      <div className="ac-stack">
        <div className="ac-box">
          <b>{m.text}</b>
          <p>
            {devices[m.from]} · {m.room ? 'Group' : 'Direct'} · sequence #{m.seq || 'pending'}
          </p>
          <b>
            {status(m, m.from)} · {m.attempts} attempts
          </b>
          <p>
            {m.stored
              ? 'Saved to the log'
              : m.accepted
                ? 'Gateway memory only'
                : 'Waiting on sender'}{' '}
            · {m.ack ? 'Receipt returned' : 'No receipt yet'}
          </p>
          {devices.map(
            (v, i) =>
              member(m.room, i) && (
                <div className="ac-row" key={v}>
                  <small>{v}</small>
                  <b>
                    {m.copies[i]} {m.copies[i] === 1 ? 'copy' : 'copies'} ·{' '}
                    {m.read[i] ? 'Read' : 'Unread'}
                    {m.waits[i] ? ' · ' + fmt(m.waits[i]) + ' ms offline' : ''}
                  </b>
                </div>
              ),
          )}
        </div>
        <div className="ac-actions">
          <button
            className="btn"
            disabled={m.lost || m.attempts >= 20}
            onClick={() => send({ type: 'retry', id: m.id })}
          >
            Retry message
          </button>
          <button className="btn primary" onClick={() => set(pos < 0 ? 1 : -1)}>
            {pos < 0 ? 'Replay message' : 'Show all'}
          </button>
        </div>
        <small>
          Simulated event times include device waiting. The large-scale P95 chart counts online work
          only. Retry keeps this ID and uses the current protection settings.
        </small>
      </div>
      <div className="ac-stack">
        {m.steps.slice(0, pos < 0 ? undefined : pos).map((s, i) => (
          <button className="ob-event" key={i} onClick={() => inspect(s.node)}>
            <b>
              +{fmt(s.time)} ms · {nodes[s.node]} <ArrowRight />
            </b>
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
