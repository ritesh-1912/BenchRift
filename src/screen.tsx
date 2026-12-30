import { useEffect, useState, type ComponentType } from 'react'

// Render a route as soon as its module arrives, including successive route
// chunks (Playground → lab). Share in-flight loads across remounts.
export function screen<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let ready: ComponentType<P> | undefined
  let pending: Promise<ComponentType<P>> | undefined
  function start() {
    return (pending ??= load()
      .then((m) => (ready = m.default))
      .catch((e) => {
        pending = undefined
        throw e
      }))
  }
  return function Screen(props: P) {
    const [View, show] = useState(() => ready)
    const [failed, fail] = useState(false)
    useEffect(() => {
      if (View || failed) return
      let active = true
      start().then(
        (view) => {
          if (active) show(() => view)
        },
        () => {
          if (active) fail(true)
        },
      )
      return () => {
        active = false
      }
    }, [View, failed])
    if (View) return <View {...props} />
    return failed ? (
      <p className="wrap" role="alert">
        Unable to load this view.{' '}
        <button className="btn" onClick={() => fail(false)}>
          Retry
        </button>
      </p>
    ) : (
      <p className="wrap" role="status">
        Opening…
      </p>
    )
  }
}
