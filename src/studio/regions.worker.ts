import { simulateRegions } from './regions.ts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ slot: data.slot, at: data.at, run: simulateRegions(data.input) })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
