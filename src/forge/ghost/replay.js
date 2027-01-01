// GH1 is deliberately dependency-free. The downloadable Node test embeds this exact engine.
export function replay(tape, patch, record = true) {
  const frames = [],
    queue = [],
    reads = [],
    replies = [],
    dependencies = [],
    cells = []
  const initial = [1, 0, 1, 100, 1, 0, 1]
  let latency = 0,
    signature = 0
  for (let id = 0; id < tape.actions.length; id++) {
    const [kind, start, work, wire] = tape.actions[id]
    cells[kind] ??= {
      db: initial[kind],
      ui: initial[kind],
      want: initial[kind],
      latest: -1,
      version: -1,
      shown: -1,
      pending: 0,
      write: -1,
      paint: -1,
    }
    const end = start + work
    queue.push(
      { id, time: start, phase: 0 },
      { id, time: end, phase: 1 },
      { id, time: end + wire, phase: 2 },
    )
    latency = Math.max(latency, work + wire)
    dependencies[id] = [-1, -1]
  }
  // On ties, issue all intents first, then writes and then replies. Input order breaks remaining ties.
  queue.sort((a, b) => a.time - b.time || a.phase - b.phase || a.id - b.id)
  for (const { id, time, phase } of queue) {
    const [k, , , , value] = tape.actions[id],
      c = cells[k],
      latestWins = k <= 2 || k === 6
    const before = record ? { ...c } : null
    let note = '',
      conflict = -1
    if (phase === 0) {
      reads[id] = c.db
      c.pending++
      if (record && latestWins) conflict = c.latest
      c.latest = id
      if (latestWins) c.want = value
      if (k === 3) c.want++
      if (k === 4) c.want = 0
      if (k === 5) c.want = 1
      note = latestWins ? 'Intent ' + value : 'Read ' + c.db
    } else if (phase === 1) {
      const prev = c.db
      const guard = k === 6 ? patch.session : patch.version
      let accepted = true
      if (latestWins) {
        if (guard && id < c.version) accepted = false
        else c.db = value
      }
      if (k === 3) c.db = (patch.atomic ? c.db : reads[id]) + 1
      if (k === 4) {
        if ((patch.lock ? c.db : reads[id]) > 0) c.db--
        else accepted = false
      }
      if (k === 5) {
        if (patch.key && c.db > 0) accepted = false
        else c.db++
      }
      if (accepted) {
        if (
          (latestWins && id < c.version && prev !== c.db) ||
          (k === 3 && prev >= c.db) ||
          (k === 4 && c.db < 0) ||
          (k === 5 && c.db > 1)
        )
          conflict = c.write
        c.version = latestWins ? id : Math.max(c.version, id)
        c.write = record ? frames.length : -1
      }
      replies[id] = c.db
      note = accepted
        ? (k === 1 ? 'Results ' : 'Write ') + c.db
        : 'Guard rejected duplicate or stale work'
    } else {
      c.pending--
      // For counters, the UI refreshes the authoritative total on acknowledgement.
      const ignore =
        latestWins &&
        id < c.latest &&
        (patch.sequence || patch.cancel || (k === 6 && patch.session))
      if (!ignore) {
        if (latestWins && c.shown > id && c.ui !== replies[id]) conflict = c.paint
        c.ui = latestWins ? replies[id] : c.db
        c.shown = id
        c.paint = record ? frames.length : -1
      }
      note = ignore
        ? patch.cancel
          ? 'Delivery cancelled'
          : 'Ignored old reply'
        : 'Display ' + c.ui
    }
    if (record) {
      const parent =
        phase === 0 ? (conflict >= 0 ? dependencies[conflict][0] : -1) : dependencies[id][phase - 1]
      if (phase < 2) dependencies[id][phase] = frames.length
      frames.push({
        time,
        id,
        k,
        phase,
        before,
        after: { ...c },
        note,
        parent,
        conflict: phase ? conflict : -1,
      })
    }
  }
  for (let k = 0; k < cells.length; k++) {
    const c = cells[k]
    if (!c) continue
    if (c.db !== c.want) signature |= 1 << (2 * k)
    if (c.ui !== c.want) signature |= 2 << (2 * k)
  }
  return { frames, cells, signature, latency }
}
