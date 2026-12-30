import { simulate } from './model'
self.onmessage = ({ data }) => postMessage(simulate(data))
