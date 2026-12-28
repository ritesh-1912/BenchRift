import { consensus } from './consensus.ts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ slot: data.slot, result: consensus(data.input) })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
