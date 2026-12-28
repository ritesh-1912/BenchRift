import { simulateCache, type Input } from './cacheModel.ts'
self.onmessage = ({ data }: { data: { input: Input; branch: number } }) => {
  try {
    self.postMessage({ branch: data.branch, run: simulateCache(data.input) })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
