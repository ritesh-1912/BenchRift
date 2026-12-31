import { useEffect, useState, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { EditorView } from '@codemirror/view'
import { sql } from '@codemirror/lang-sql'
import { solutions, guides, modes, example, type Proof } from './model'
import { screen } from '../../screen'
const Verify = screen(() => import('./Sql'))
export default function Lab({
  id,
  pass,
  proof,
}: {
  id: number
  pass: (result?: Proof) => void
  proof?: Proof
}) {
  const [mode, select] = useState(0),
    [value, set] = useState(solutions[id]),
    [message, tell] = useState('')
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const editor = new EditorView({
      parent: el.current!,
      doc: value,
      extensions: [
        basicSetup,
        ...(id === 2 ? [sql()] : []),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Exercise editor' }),
        EditorView.updateListener.of((e) => {
          if (e.docChanged) {
            set(e.state.doc.toString())
            tell('')
          }
        }),
      ],
    })
    return () => editor.destroy()
  }, [mode, id])
  const check = () => {
    const result = example(id, value)
    tell(result.message)
    if (result.ok) pass()
  }
  return (
    <div className="hq-stack">
      <h3>
        {
          [
            'Discount rule',
            'Payment contract',
            'Find successful payments without a confirmed booking',
          ][id]
        }
      </h3>
      <div className="ga-row">
        {modes.map((label, i) => (
          <button
            key={label}
            aria-pressed={mode === i}
            onClick={() => {
              if (i !== mode) {
                select(i)
                set([solutions[id], guides[id], ''][i])
                tell('')
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p>
        {
          [
            'Subtract the discount once. The booking service should pass the final price to payments.',
            'A unique key keeps a second attempt from charging the same customer twice.',
            'LEFT JOIN keeps every payment, even when its booking is missing. Compare status and check for NULL.',
          ][id]
        }
      </p>
      <div ref={el} className="hq-editor" />
      <small>
        Fixed exercise format · switching modes replaces the draft.{' '}
        {id === 2
          ? 'Only the displayed query shape runs locally.'
          : 'Local examples test the operators or arguments you enter.'}
      </small>
      {id === 2 ? (
        <Verify sql={value} save={pass} />
      ) : (
        <button onClick={check}>Run {id ? 'contract' : 'discount'} tests</button>
      )}
      {message && (
        <div role="status" className="hq-note">
          {message}
        </div>
      )}
      {id === 2 && proof && (
        <div className="hq-note">
          <b>
            DuckDB {proof.engine} · {proof.rows.toLocaleString()} rows · {proof.ms} ms
          </b>
          <p>
            {proof.found} exceptions → {proof.mismatches} after repair and price verification
          </p>
          <small>Sample IDs · {proof.ids.join(', ')}</small>
        </div>
      )}
    </div>
  )
}
