// Rebuild a bounded, synthetic ledger once per combination of replay rules.
// Only compact results remain cached when the clock moves or the user rewinds.
function apply(mode: number, guards: boolean[], dirty: boolean) {
  const [skip, dedup, parents, refunds, receipts] = guards
  const gaps = receipts ? 0 : mode * 3
  const orders = new Uint8Array(18421),
    payments = new Uint8Array(16891)
  let missing = 18420,
    unpaid = 16890,
    duplicates = 0,
    orphans = 0,
    pending = 248
  let corrupt = dirty ? 2400000 : 0
  function pay(id: number) {
    if (payments[id] && dedup) return
    if (!orders[id]) orphans++
    if (payments[id]++) duplicates++
    else unpaid--
  }
  // Twelve captured payments arrived before the corresponding order records.
  if (!parents) for (let id = 101; id <= 112; id++) pay(id)
  for (let id = 1; id < orders.length; id++) {
    if (id > 16000 && id <= 16000 + gaps) continue
    orders[id] = 1
    missing--
  }
  for (let id = 1; id < payments.length; id++) {
    if (!orders[id] || (!parents && id >= 101 && id <= 112)) continue
    pay(id)
  }
  for (let id = 1; id <= 84; id++) pay(id)
  if (refunds) for (let id = 1; id <= 248; id++) if (payments[id]) pending--
  if (!skip) corrupt = 2400000
  return Object.freeze({
    missing,
    duplicates,
    orphans,
    refunds: pending,
    gaps,
    corrupt,
    payments: unpaid,
  })
}
const cache = new Map<string, ReturnType<typeof apply>>()
export function rescue(mode: number, guards: boolean[], dirty: boolean) {
  const key = [mode, dirty, ...guards].join(',')
  if (!cache.has(key)) cache.set(key, apply(mode, guards, dirty))
  return cache.get(key)!
}
