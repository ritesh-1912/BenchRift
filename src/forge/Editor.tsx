import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { EditorView } from '@codemirror/view'
import { sql } from '@codemirror/lang-sql'
export default function Editor({
  value,
  edit,
  line,
  ticket = false,
  inspect,
}: {
  value: string
  edit: (s: string) => void
  line: number
  ticket?: boolean
  inspect?: (clause: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const latest = useRef(edit)
  latest.current = edit
  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      doc: value,
      extensions: [
        basicSetup,
        sql({
          schema: ticket
            ? { tickets: ['id', 'status', 'version'] }
            : { orders: ['id', 'amount', 'customer_id'], customers: ['id', 'name'] },
        }),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          'aria-label': ticket ? 'Ticket SQL' : 'SQL patch',
          spellcheck: 'false',
        }),
        EditorView.updateListener.of((u) => {
          if (inspect && u.selectionSet) {
            const selection = u.state.selection.main
            inspect(
              selection.empty
                ? u.state.doc.lineAt(selection.head).text
                : u.state.sliceDoc(selection.from, selection.to),
            )
          }
          if (u.docChanged) latest.current(u.state.doc.toString())
        }),
      ],
    })
    view.current = editor
    return () => editor.destroy()
  }, [])
  useEffect(() => {
    const e = view.current!
    if (value !== e.state.doc.toString())
      e.dispatch({ changes: { from: 0, to: e.state.doc.length, insert: value } })
  }, [value])
  useEffect(() => {
    const e = view.current!
    if (line) {
      const l = e.state.doc.line(Math.min(line, e.state.doc.lines))
      e.dispatch({ selection: { anchor: l.from, head: l.to }, scrollIntoView: true })
      e.focus()
    }
  }, [line])
  return <div ref={host} className="fg-code" />
}
