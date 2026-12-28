import { migrate } from './migration.ts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ branch: data.branch, run: migrate(data.input) })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
