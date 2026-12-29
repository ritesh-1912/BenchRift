import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Volume2 } from 'lucide-react'
type Recognition = {
  processLocally: boolean
  lang: string
  start(): void
  abort(): void
  onresult: (e: { results: { transcript: string }[][] }) => void
  onerror: () => void
  onend: () => void
}
type Speech = {
  new (): Recognition
  available?: (s: { langs: string[]; processLocally: true }) => Promise<string>
}

export function Voice({ text, write }: { text: string; write: (v: string) => void }) {
  const [voice, set] = useState<SpeechSynthesisVoice>()
  const [listening, listen] = useState(false),
    [speaking, speak] = useState(false),
    [mic, allow] = useState(false),
    [notice, warn] = useState('')
  const current = useRef<Recognition | null>(null)
  const api = window as Window & { SpeechRecognition?: Speech; webkitSpeechRecognition?: Speech }
  const Rec = api.SpeechRecognition ?? api.webkitSpeechRecognition
  useEffect(() => {
    const synth = window.speechSynthesis
    let live = true
    const update = () =>
      set(synth?.getVoices().find((v) => v.localService && v.lang.startsWith('en')))
    update()
    synth?.addEventListener('voiceschanged', update)
    if (Rec?.available && 'processLocally' in Rec.prototype) {
      Rec.available({ langs: ['en-US'], processLocally: true })
        .then((r) => {
          if (live) allow(r === 'available')
        })
        .catch(() => {})
    }
    return () => {
      live = false
      synth?.removeEventListener('voiceschanged', update)
      synth?.cancel()
      current.current?.abort()
      current.current = null
    }
  }, [Rec])
  function dictate() {
    if (!mic || !Rec) return
    if (current.current) {
      current.current.abort()
      return
    }
    try {
      const session = new Rec()
      session.lang = 'en-US'
      session.processLocally = true
      if (!session.processLocally) return
      current.current = session
      session.onresult = (e) => {
        if (current.current === session) write(e.results[0][0].transcript.slice(0, 360))
      }
      session.onerror = () => warn('Local dictation unavailable. Type instead.')
      session.onend = () => {
        if (current.current === session) {
          current.current = null
          listen(false)
        }
      }
      warn('')
      session.start()
      listen(true)
    } catch {
      current.current = null
      listen(false)
      warn('Unable to start dictation.')
    }
  }
  function read() {
    if (!voice) return
    if (speaking) {
      speechSynthesis.cancel()
      speak(false)
      return
    }
    const msg = new SpeechSynthesisUtterance(text)
    msg.voice = voice
    msg.onend = msg.onerror = () => speak(false)
    speechSynthesis.speak(msg)
    speak(true)
  }
  return (
    <>
      {voice && (
        <button
          type="button"
          className="icon"
          disabled={listening}
          onClick={read}
          aria-label={speaking ? 'Stop reading' : 'Read Maya’s reply aloud'}
        >
          {speaking ? <Square /> : <Volume2 />}
        </button>
      )}
      {mic && (
        <button
          className="icon"
          type="button"
          onClick={dictate}
          disabled={speaking}
          aria-label={listening ? 'Stop dictation' : 'Dictate locally'}
        >
          {listening ? <Square /> : <Mic />}
        </button>
      )}
      {listening && <small role="status">Listening…</small>}
      {notice && <small role="alert">{notice}</small>}
    </>
  )
}
