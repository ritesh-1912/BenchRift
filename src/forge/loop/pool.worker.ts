import { calculate } from './work'
self.onmessage = ({ data: { values, kind, rounds } }) =>
  self.postMessage(calculate(values, kind, rounds))
