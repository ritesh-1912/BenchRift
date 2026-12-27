export type Monitor = {
  metrics: boolean
  logs: boolean
  traces: boolean
  context: boolean
  rate: number
}
export const enabled: Monitor = {
  metrics: true,
  logs: true,
  traces: true,
  context: true,
  rate: 100,
}
export function validMonitor(m: Monitor) {
  return (
    !!m &&
    [m.metrics, m.logs, m.traces, m.context].every((x) => typeof x === 'boolean') &&
    Number.isInteger(m.rate) &&
    m.rate >= 0 &&
    m.rate <= 100
  )
}
