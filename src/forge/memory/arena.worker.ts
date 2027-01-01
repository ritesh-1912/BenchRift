import { benchmark } from './arena'
self.onmessage = () => {
  const rows = benchmark((size) => self.postMessage({ size }))
  self.postMessage({ rows })
}
