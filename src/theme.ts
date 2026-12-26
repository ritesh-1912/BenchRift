import { flushSync } from 'react-dom'

// Capture the old page once. React must commit the new colors before the
// browser captures the second frame, including the chart and the toggle icon.
export function revealTheme(button: HTMLButtonElement, change: () => void) {
  if (
    !document.startViewTransition ||
    !CSS.registerProperty ||
    !CSS.supports('mask-image', 'radial-gradient(black, transparent)') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    change()
    return
  }

  const rect = button.getBoundingClientRect()
  const root = document.documentElement.style
  root.setProperty('--theme-x', rect.left + rect.width / 2 + 'px')
  root.setProperty('--theme-y', rect.top + rect.height / 2 + 'px')
  // A second click can skip the previous animation. Both updates still run.
  const transition = document.startViewTransition(() => flushSync(change))
  void transition.ready.catch(() => {})
}
