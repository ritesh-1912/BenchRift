import { optimize } from './model'
self.onmessage = ({ data }) => postMessage(optimize(data.brief, data.d))
