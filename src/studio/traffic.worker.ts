import { runTraffic, type CustomLoad, type Journey } from './traffic.ts'
import type { Policy } from './admission.ts'

const runs: Journey[][] = []
self.onmessage = ({
  data,
}: {
  data: { branch: number; policy?: Policy; id: number; lesson: number; custom?: CustomLoad }
}) => {
  try {
    const { branch, policy, id, lesson, custom } = data
    let anchor = 1
    if (policy) {
      const { requests, summary } = runTraffic(lesson, policy, custom)
      runs[branch] = requests
      anchor = summary.anchor
      self.postMessage({ branch, summary })
    }
    const selected = id || anchor
    self.postMessage({ selected, people: runs.map((run) => run?.[selected - 1]) })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
