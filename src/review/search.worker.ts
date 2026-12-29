import { search } from './search'
self.onmessage = ({ data }) => {
  try {
    const result = search(data.d, data.g, data.opt, (at, total) => postMessage({ at, total }))
    postMessage({ result })
  } catch {
    postMessage({ error: true })
  }
}
