import { optimize } from './engine'
self.onmessage = ({ data }) => self.postMessage(optimize(data.origin, data.scenario, data.mode))
