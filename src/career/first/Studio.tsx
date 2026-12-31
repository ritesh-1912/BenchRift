import { useEffect, useRef, useState } from 'react'
import { EditorView } from '@codemirror/view'
import { EditorState } from '@codemirror/state'
import { basicSetup } from 'codemirror'
import { sql } from '@codemirror/lang-sql'
import { fields, orderSQL, readSQL, type Evidence } from './model'
import { database } from './database'
type Session = ReturnType<typeof database>
const templates = [
  "SELECT event_id, title, price\nFROM events\nWHERE city = 'Bengaluru'\nLIMIT 20",
  orderSQL
    .replace('price, event_id LIMIT', '____, ____ LIMIT')
    .replace(' FROM', '\nFROM')
    .replace(' WHERE', '\nWHERE')
    .replace(' ORDER', '\nORDER'),
  'SELECT * FROM events LIMIT 10',
]
export default function Studio({
  save,
  evidence,
}: {
  save: (e: Evidence) => void
  evidence?: Evidence
}) {
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null),
    db = useRef<Session | null>(null),
    go = useRef(() => {}),
    request = useRef(0)
  const [size, resize] = useState(100000),
    [mode, select] = useState(0),
    [message, tell] = useState(''),
    [busy, wait] = useState(false),
    [result, display] = useState<Awaited<ReturnType<Session['run']>>>(),
    [history, log] = useState<string[]>([])
  const onVerified = useRef(save)
  onVerified.current = save
  function replace(text: string) {
    const v = view.current
    if (v) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } })
  }
  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: evidence?.query || templates[0],
        extensions: [
          basicSetup,
          sql({ schema: fields }),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': 'SQL editor' }),
          EditorView.domEventHandlers({
            keydown: (e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                go.current()
                return true
              }
              return false
            },
          }),
        ],
      }),
    })
    view.current = v
    return () => {
      request.current++
      db.current?.close()
      db.current = null
      v.destroy()
    }
  }, [])
  function reset() {
    request.current++
    db.current?.close()
    db.current = null
    wait(false)
    display(undefined)
    tell('Session closed. Run to rebuild the catalog.')
  }
  async function run() {
    if (busy) return
    const id = ++request.current
    const input = view.current!.state.doc.toString()
    try {
      readSQL(input)
    } catch (err) {
      tell(String(err))
      display(undefined)
      return
    }
    wait(true)
    tell('Running locally…')
    display(undefined)
    const timer = setTimeout(() => {
      if (id === request.current) {
        reset()
        tell('Query timed out. Try a smaller catalog.')
      }
    }, 20000)
    try {
      const session = (db.current ??= database(size))
      const r = await session.run(input, ['Learn', 'Guided', 'Independent'][mode])
      if (id !== request.current) return
      display(r)
      log((h) => [input, ...h].slice(0, 5))
      if (r.evidence) {
        onVerified.current(r.evidence)
        tell('Verified on both catalogs. Compare the ID lookup below.')
      } else tell('Practice result. Check columns, upcoming dates, city, tie order and LIMIT 20.')
    } catch (e) {
      if (request.current === id) {
        reset()
        tell(String(e).slice(0, 360))
      }
    } finally {
      clearTimeout(timer)
      if (request.current === id) wait(false)
    }
  }
  go.current = run
  return (
    <>
      <h2>SQL Studio</h2>
      <p>
        Return event_id, title and price for the 20 cheapest Bengaluru events on or after
        2027-01-01. Break price ties by event_id.
      </p>
      <div className="ga-row">
        {['Learn', 'Guided', 'Independent'].map((a, i) => (
          <button
            key={a}
            aria-pressed={mode === i}
            onClick={() => {
              select(i)
              replace(templates[i])
            }}
          >
            {a}
          </button>
        ))}
        <select
          aria-label="Catalog size"
          value={size}
          onChange={(e) => {
            reset()
            resize(+e.target.value)
          }}
        >
          {[10000, 100000, 1000000].map((n) => (
            <option key={n} value={n}>
              {n.toLocaleString()} rows
            </option>
          ))}
        </select>
      </div>
      <small>
        {
          [
            'SELECT chooses columns. WHERE filters rows. ORDER BY sorts before LIMIT picks the first results.',
            'Replace both blanks with the sorting columns.',
            'Write one SELECT with simple filters, AND, ORDER BY and LIMIT 1–100.',
          ][mode]
        }{' '}
        Changing modes replaces the draft.
      </small>
      <div className="fc-editor" ref={host} />
      <div className="ga-row">
        <button className="ga-primary" disabled={busy} onClick={run}>
          Run SQL
        </button>
        <button onClick={reset}>{busy ? 'Cancel' : 'Reset database'}</button>
        <small>⌘ / Ctrl + Enter</small>
      </div>
      <p role="status">{message}</p>
      <details>
        <summary>Schema and query history</summary>
        {Object.entries(fields).map(([k, v]) => (
          <p key={k}>
            {k} · {v.join(', ')}
          </p>
        ))}
        {history.map((q, i) => (
          <button key={i} onClick={() => replace(q)}>
            {q.slice(0, 78)}
          </button>
        ))}
      </details>
      {evidence && (
        <div className="ga-note">
          <b>Verified · DuckDB {evidence.engine}</b>
          <p>
            Separate event ID lookup · scan {evidence.scan.toFixed(3)} ms · indexed table{' '}
            {evidence.index.toFixed(3)} ms. Six runs each, median including browser overhead. An ID
            index does not sort by price.
          </p>
          <details>
            <summary>Indexed table plan</summary>
            <pre>{evidence.plan}</pre>
          </details>
        </div>
      )}
      {result && (
        <>
          <b>
            Last result · {result.rows.length} rows · {result.ms.toFixed(3)} ms
          </b>
          <details>
            <summary>Execution plan</summary>
            <pre>{result.plan}</pre>
          </details>
          <div className="fc-results" tabIndex={0} role="region" aria-label="SQL results">
            <table>
              <thead>
                <tr>
                  {result.cols.map((v, i) => (
                    <th key={i}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((x, j) => (
                      <td key={j}>{x}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <details>
        <summary>Show reference solution</summary>
        <pre>{orderSQL}</pre>
        <button onClick={() => replace(orderSQL)}>Load reference</button>
      </details>
    </>
  )
}
