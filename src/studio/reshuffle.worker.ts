import { runReshuffle, type Input } from './reshuffle.ts'
self.onmessage = ({ data }: { data: { input: Input; branch: number } }) => {
  try {
    self.postMessage({ branch: data.branch, run: runReshuffle(data.input) })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
