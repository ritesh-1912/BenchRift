import { benchmark, names } from './lab'
self.onmessage = ({ data: { limit, burst, code } }) => {
  self.postMessage(names.map((_, i) => benchmark(i, limit, burst, code)))
}
