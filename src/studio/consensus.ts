import { end, letter, step, times, validRules, actions, type Trial } from './council.ts'
type Role = 'Leader' | 'Candidate' | 'Follower'
type Person = 'Meera' | 'Kabir'
type Entry = { id: number; term: number; at: number; by: number; count: number; person?: Person }
type Ballot = {
  at: number
  who: number
  term: number
  answers: string[]
  replies: number[]
  won: number
}
type Event = { at: number; label: string; server?: number }
type Peer = { at: number; term: number; role: Role }
type NodeState = {
  role: Role
  term: number
  vote: number
  up: boolean
  frozen: number
  slow: number
  deadline: number
  beat: number
  log: Entry[]
  commit: number
  match: number[]
  ballot: number
  heard: (Peer | null)[]
}
type Message = {
  role: Role
  from: number
  to: number
  term: number
  log: Entry[]
  commit: number
  kind: 'Vote' | 'Answer' | 'Append' | 'Ack'
  reason?: string
  index?: number
}
type Delivery = { at: number; person: Person; token: number; reason: string; status: string }
export type Snap = {
  at: number
  nodes: NodeState[]
  links: boolean[][]
  sent: number
  dropped: number
  decisions: number
  orders: number
  confirmed: number
}
export function consensus(input: Trial) {
  const { p, lesson, custom, faults, fork } = input
  const n = p.size,
    majority = Math.floor(n / 2) + 1,
    ids = times(n),
    east = Math.floor(n / 2)
  if (
    !validRules(p) ||
    !Number.isInteger(lesson) ||
    lesson < 0 ||
    lesson > 4 ||
    faults.length > 20 ||
    faults.some(
      (f) =>
        !actions.includes(f.kind) ||
        !ids.includes(f.a) ||
        !ids.includes(f.b) ||
        f.at < 0 ||
        f.at > end ||
        !Number.isInteger(f.at / step),
    )
  )
    throw Error('Invalid consensus plan.')
  if (
    fork &&
    (!validRules(fork.before) ||
      fork.before.size !== n ||
      !Number.isInteger(fork.at / step) ||
      fork.at < 0 ||
      fork.at > end)
  )
    throw Error('Invalid branch point.')
  let rules = fork?.before ?? p
  const links = ids.map(() => ids.map(() => true))
  const nodes: NodeState[] = ids.map((i) => ({
    role: i ? 'Follower' : 'Leader',
    term: 7,
    vote: 0,
    up: true,
    frozen: 0,
    slow: 0,
    deadline: 0,
    beat: 0,
    log: [],
    commit: 0,
    match: ids.map(() => 0),
    ballot: -1,
    heard: ids.map(() => null),
  }))
  const mail = new Map<number, Message[]>(),
    events: Event[] = [],
    ballots: Ballot[] = [],
    frames: Snap[] = [],
    deliveries: Delivery[] = []
  const committed = new Map<number, Entry>(),
    accepted = new Map<number, number>(),
    latencies: number[] = []
  const proposed = new Set<number>()
  let at = 0,
    sequence = 0,
    sent = 0,
    dropped = 0,
    orders = 0,
    confirmed = 0,
    decisions = 0,
    lastToken = 0,
    token = 0,
    first: Person | undefined,
    unavailable = 0,
    longest = 0,
    gap = 0,
    diverged = 0,
    highestLag = 0
  const note = (label: string, server?: number) => events.push({ at, label, server })
  const ready = (i: number) => nodes[i].up && nodes[i].frozen <= at
  const leaders = () => ids.filter((i) => ready(i) && nodes[i].role === 'Leader')
  const reset = (i: number) => {
    // Seeded jitter makes every replay of the same schedule repeatable.
    const b = nodes[i],
      slots = rules.spread / step + 1
    const offset =
      (((i + n - east) % n) * 5 + (b.term - 7) * 7 + Math.floor((b.term - 7) ** 2 / 5)) % slots
    b.deadline = at + rules.timeout + offset * step
  }
  ids.forEach(reset)
  const send = (
    from: number,
    to: number,
    kind: Message['kind'],
    reason?: string,
    index?: number,
  ) => {
    const b = nodes[from]
    sent++
    if (
      !links[from][to] ||
      !ready(to) ||
      (Math.imul(sent + 41, 2654435761) >>> 0) % 100 < rules.loss
    ) {
      dropped++
      return
    }
    const due = at + rules.delay + (kind === 'Append' && nodes[to].slow > at ? 250 : 0)
    const list = mail.get(due) ?? []
    list.push({
      role: b.role,
      from,
      to,
      kind,
      term: b.term,
      log: b.log,
      commit: b.commit,
      reason,
      index,
    })
    mail.set(due, list)
  }
  const initiate = (i: number) => {
    const b = nodes[i]
    b.role = 'Candidate'
    b.term++
    b.vote = i
    reset(i)
    b.ballot = ballots.length
    ballots.push({
      at,
      who: i,
      term: b.term,
      answers: ids.map((j) => (i === j ? 'Self vote' : 'No reply')),
      replies: ids.map((j) => (i === j ? at : -1)),
      won: -1,
    })
    note(letter(i) + ' calls an election · term ' + b.term, i)
    for (const j of ids) if (j !== i) send(i, j, 'Vote')
  }
  const dispatch = (person: Person, term: number, reason: string) => {
    let status = 'Dispatched'
    if (rules.fence && term < token) status = 'Stale token blocked'
    else {
      token = Math.max(token, term)
      if (decisions && rules.dedupe) status = 'Repeat blocked'
      else {
        decisions++
        first ??= person
        lastToken = term
      }
    }
    deliveries.push({ at, person, token: term, reason, status })
    note(person + ' · ' + status + ' · ' + reason)
  }
  const append = (i: number, count: number, person?: Person) => {
    const b = nodes[i]
    const e = { id: ++sequence, term: b.term, at, by: i, count, person }
    b.log = [...b.log, e]
    b.match[i] = b.log.length
    if (person) {
      note(letter(i) + ' proposes ' + person + ' · #' + b.log.length, i)
      if (!rules.majority && !b.log.slice(0, -1).some((x) => x.person)) {
        proposed.add(e.id)
        dispatch(person, e.term, 'Local approval')
      }
    }
  }
  // A majority acknowledges a prefix of the leader’s own log. Only a
  // current-term entry advances the commit point, including its predecessors.
  const advance = (i: number) => {
    const b = nodes[i],
      index = [...b.match].sort((a, b) => b - a)[majority - 1]
    if (index <= b.commit || b.log[index - 1]?.term !== b.term) return
    let assigned = b.log.slice(0, b.commit).some((x) => x.person)
    while (b.commit < index) {
      const e = b.log[b.commit++]
      if (committed.has(b.commit) && committed.get(b.commit)!.id !== e.id) diverged++
      committed.set(b.commit, e)
      if (e.count && !accepted.has(e.id)) {
        accepted.set(e.id, e.count)
        confirmed += e.count
        for (let j = 0; j < e.count; j++) latencies.push(at - e.at)
      }
      if (e.person && !assigned) {
        assigned = true
        note('BR-1042 committed · ' + e.person, i)
        if (!proposed.has(e.id)) dispatch(e.person, b.term, 'Majority commit')
      }
    }
  }
  const stepDown = (i: number, term: number) => {
    const b = nodes[i]
    if (b.role === 'Leader') note(letter(i) + ' steps down · term ' + term, i)
    if (term > b.term) b.vote = -1
    b.term = term
    b.role = 'Follower'
    b.ballot = -1
    reset(i)
  }
  function receive(m: Message) {
    const { from: j, to: i, term, kind, log } = m,
      b = nodes[i]
    if (!ready(i) || !links[j][i]) {
      dropped++
      return
    }
    b.heard = [...b.heard]
    b.heard[j] = { at, term, role: m.role }
    if (term > b.term) stepDown(i, term)
    if (kind === 'Vote') {
      const theirs = log.at(-1)?.term ?? 0,
        ours = b.log.at(-1)?.term ?? 0
      const behind = theirs < ours || (theirs === ours && log.length < b.log.length)
      const reason =
        term < b.term
          ? 'Older term'
          : b.vote !== -1 && b.vote !== j
            ? 'Already voted'
            : behind && rules.fresh
              ? 'Log behind'
              : 'Granted'
      if (reason === 'Granted') {
        b.vote = j
        reset(i)
      }
      send(i, j, 'Answer', reason)
      return
    }
    if (term < b.term) {
      if (kind === 'Append') send(i, j, 'Ack', undefined, 0)
      return
    }
    if (kind === 'Answer' && b.role === 'Candidate') {
      const vote = ballots[b.ballot]
      vote.answers[j] = m.reason!
      vote.replies[j] = at
      if (vote.answers.filter((v) => v === 'Granted' || v === 'Self vote').length >= majority) {
        vote.won = at
        b.role = 'Leader'
        b.match = ids.map(() => 0)
        b.beat = at
        note(letter(i) + ' wins term ' + term + ' · ' + majority + ' votes', i)
        append(i, 0)
      }
    } else if (kind === 'Append') {
      if (b.role !== 'Follower') stepDown(i, term)
      reset(i)
      // Full-prefix sync stands in for incremental AppendEntries retries.
      // Ignore an older snapshot delivered after a newer one from this leader.
      if (log.length < b.log.length && b.log.at(-1)?.term === term) return
      if (b.commit && log[b.commit - 1]?.id !== b.log[b.commit - 1].id) {
        if (rules.fresh) return
        b.commit = 0
      }
      if (b.log.some((x, k) => x.person && log[k]?.id !== x.id))
        note(letter(i) + ' replaces a conflicting assignment', i)
      b.log = log
      b.commit = Math.max(b.commit, m.commit)
      send(i, j, 'Ack', undefined, log.length)
    } else if (kind === 'Ack' && b.role === 'Leader' && m.index) {
      b.match[j] = Math.max(b.match[j], m.index)
      advance(i)
    }
  }
  function command(person: Person, region: number) {
    const available = leaders()
    const i = available.find((i) => +(i >= east) === region) ?? available[0]
    if (i === undefined) {
      note('No leader for ' + person)
      return
    }
    append(i, 0, person)
  }
  for (at = 0; at <= end; at += step) {
    if (fork && at === fork.at + step) {
      rules = p
      note('Policy changed')
    }
    for (const f of faults) {
      if (f.at !== at) continue
      const { a, b, kind } = f,
        s = nodes[a]
      note(
        kind +
          (['Split regions', 'Heal network', 'Retry dispatch', 'Delayed command'].includes(kind)
            ? ''
            : ' · ' +
              letter(a) +
              (['Cut link', 'Block one way', 'Restore link'].includes(kind)
                ? ' → ' + letter(b)
                : '')),
      )
      switch (kind) {
        case 'Split regions':
          for (const i of ids) for (const j of ids) if (i < east !== j < east) links[i][j] = false
          break
        case 'Heal network':
          links.forEach((row) => row.fill(true))
          break
        case 'Cut link':
        case 'Restore link':
          links[a][b] = links[b][a] = kind === 'Restore link'
          break
        case 'Block one way':
          links[a][b] = false
          break
        case 'Isolate':
          for (const i of ids) if (i !== a) links[a][i] = links[i][a] = false
          break
        case 'Crash':
          s.up = false
          break
        case 'Restart':
          s.up = true
          s.frozen = 0
          stepDown(a, s.term)
          break
        case 'Freeze 1 s':
          s.frozen = at + 1000
          break
        case 'Delay heartbeats 1 s':
          s.slow = at + 1000
          break
        case 'Start election':
          if (ready(a)) initiate(a)
          break
        case 'Retry dispatch':
          if (first) dispatch(first, lastToken, 'Retry')
          break
        case 'Delayed command':
          dispatch('Meera', 7, 'Delayed token')
          break
      }
    }
    for (const msg of mail.get(at) ?? []) receive(msg)
    mail.delete(at)
    for (const i of ids)
      if (ready(i) && nodes[i].role !== 'Leader' && at >= nodes[i].deadline) initiate(i)
    const live = leaders()
    if (at === 4000) command('Meera', 0)
    if (at === 4200 || (at === 10000 && !decisions)) command('Kabir', 1)
    if (at < 25000 && at % 100 === 0) {
      const count = custom ? custom.load[(at / 100) % 10] : rules.rate / 10
      orders += count
      if (live.length && count) append(live.sort((a, b) => nodes[b].term - nodes[a].term)[0], count)
    }
    for (const i of live) {
      const b = nodes[i]
      if (at >= b.beat) {
        for (const j of ids) if (i !== j) send(i, j, 'Append')
        b.beat = at + rules.heartbeat
      }
    }
    const working = live.some(
      (i) => ids.filter((j) => ready(j) && links[i][j] && links[j][i]).length >= majority,
    )
    if (!working && at < end) {
      unavailable += step
      gap += step
      longest = Math.max(longest, gap)
    } else gap = 0
    if (at % 100 === 0)
      highestLag = Math.max(highestLag, ...nodes.map((b) => committed.size - b.commit))
    frames.push({
      at,
      nodes: nodes.map((b) => ({ ...b, match: [...b.match] })),
      links: links.map((row) => [...row]),
      sent,
      dropped,
      decisions,
      orders,
      confirmed,
    })
  }
  const final = leaders(),
    leader = nodes[final[0]]
  const unified =
    final.length === 1 &&
    nodes.every(
      (b, i) =>
        ready(i) &&
        b.term === leader.term &&
        b.commit === leader.commit &&
        b.log.length === b.commit &&
        b.log.every((x, k) => x.id === leader.log[k].id),
    )
  const surviving = new Set(nodes.flatMap((b) => b.log.slice(0, b.commit).map((e) => e.id)))
  const lost = [...accepted].reduce((sum, [id, count]) => sum + (surviving.has(id) ? 0 : count), 0)
  const denied = deliveries.filter((d) => d.status === 'Stale token blocked').length
  const repeats = deliveries.filter((d) => d.status === 'Repeat blocked').length
  latencies.sort((a, b) => a - b)
  const replacement = ballots.find((v) => v.won >= 3000)
  const recovery = replacement ? replacement.won - 3000 : -1
  const assigned = unified ? leader.log.find((e) => e.person)?.person : undefined
  const won =
    !custom &&
    !input.free &&
    unified &&
    lost === 0 &&
    !diverged &&
    decisions === 1 &&
    assigned === first &&
    [
      true,
      recovery >= 0 && recovery <= 750,
      recovery >= 0 && recovery <= 1000,
      ballots.some((b) => b.answers.includes('Log behind')),
      denied > 0 && repeats > 0,
    ][lesson]
  return {
    input,
    frames,
    events,
    ballots,
    deliveries,
    majority,
    stats: {
      won,
      assigned: assigned ?? null,
      first: first ?? null,
      orders,
      confirmed,
      unavailable,
      longest,
      recovery,
      highestLag,
      decisions,
      denied,
      repeats,
      duplicates: Math.max(0, decisions - 1),
      lost,
      diverged,
      unified,
      sent,
      dropped,
      p95: latencies[Math.ceil(latencies.length * 0.95) - 1] ?? -1,
      elections: ballots.length,
    },
  }
}
export type Result = ReturnType<typeof consensus>
