export function experiment(a: number[], fault: number) {
  const [
    customers,
    regions,
    servers,
    flags,
    keys,
    interval,
    delay,
    failures,
    rps,
    share,
    timeout,
    elapsed,
  ] = a
  const payload = keys * 48 + flags * 80
  const period = interval + delay / 1000 + payload / 1000000
  const synced = Math.floor(servers * (1 - failures / 100) * Math.min(1, elapsed / period))
  const cycle = fault === 1 && flags > 1,
    moved = fault === 2,
    expired = fault === 3 && elapsed >= 60
  const active = cycle
    ? 0
    : Math.round(((customers * share) / 100) * (expired ? 1 : 1 - synced / servers))
  const latency = Math.round(
    320 + Math.max(0, rps / servers - 100) * 0.3 + (moved && regions > 1 ? 350 : 0),
  )
  return {
    synced,
    active,
    latency,
    cycle,
    failed: Math.round(active * (latency > timeout ? 0.588 : 0)),
    mb: Math.round((payload * servers) / interval / 10000) / 100,
  }
}
