import { simulateCharges } from './charge.ts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ ...data, run: simulateCharges(data.input, data.focus) })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
