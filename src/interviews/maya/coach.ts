import { cacheKind } from '../../studio/graph.ts'
import { fmt, cases, match, modes, stages, reads } from '../cases.ts'
import {
  attempts,
  ask,
  say,
  mark,
  currentProofs,
  elapsed,
  schemaKey,
  type Session,
} from '../session.ts'
import { issues, signature, verify, submitPair } from '../design.ts'

export const topics = {
  seat: {
    name: 'The race for H12',
    source: 'DuckDB',
    target: 4,
    prompt: 'Will only one claim survive?',
    detail:
      'Asha and Dev read H12 before either writes. Run both claims against your current schema.',
    simple:
      'A seat is like a numbered locker. Seeing it empty does not reserve it. The database decides who gets the key.',
    question: 'How would you make the second reservation fail even if both fans saw an empty seat?',
  },
  retry: {
    name: 'The missing receipt',
    source: 'Model',
    target: 3,
    prompt: 'Will payment take effect only once?',
    detail: 'Send the same confirmation twice after the bank loses its first reply.',
    simple:
      'An idempotency key works like a receipt number. Reusing it lets the bank recognize a repeated request.',
    question: 'What tells the payment handler that this is a retry of the same purchase?',
  },
  cache: {
    name: 'Cache hit rate',
    source: 'Model',
    target: 2,
    prompt: 'Can the system serve every request?',
    detail: 'Set the first cache’s hit rate for one peak second on a copy of the diagram.',
    simple:
      'A cache keeps a fast copy. A miss sends a read to the database. A fast copy can still be out of date.',
    question: 'What reaches the database when fewer fans get their answer from the cache?',
  },
  load: {
    name: 'Double the crowd',
    source: 'Model',
    target: 5,
    prompt: 'Can the system serve every request?',
    detail:
      'Double peak reads for one second and keep write demand unchanged. Use your opening fleet.',
    simple:
      'Capacity is the amount of work a service can finish each second. The first overloaded service slows down the whole path.',
    question: 'Where would you expect the first overloaded service, and why?',
  },
  region: {
    name: 'Mumbai goes offline',
    source: 'Model',
    target: 5,
    prompt: 'Will recovery meet the target without risking writes?',
    detail:
      'Switch regions with Singapore eight seconds behind. Check the recovery delay and exposed writes.',
    simple:
      'A replica is a second copy. Replication lag is the time it takes new bookings to reach that copy.',
    question: 'How will you know the standby has every recent booking before it accepts writes?',
  },
} as const
export type Topic = keyof typeof topics
export type Proposal = { topic: Topic; hit?: number }
export type Finding = Proposal & {
  at: number
  expected: boolean
  actual: boolean
  summary: string
  question: string
  key: string
}
export type Memory = {
  proposal?: Proposal
  focus?: Topic
  claims?: { topic: Topic; text: string }[]
  findings?: Finding[]
  defense?: number
  estimatingReads?: boolean
}
const rush = cases[0]
const cache = (x: Session) => x.design.graph.parts.find((p) => cacheKind(p.kind))
export const identity = (x: Session) => signature(x.design, x.claim)
export const latest = (x: Session, t: Topic) =>
  x.maya?.findings
    ?.slice()
    .reverse()
    .find((f) => f.topic === t && f.key === identity(x))
export function focus(x: Session): Topic {
  const d = x.design
  if (!(d.schema.unique || d.schema.atomic) && !latest(x, 'seat')) return 'seat'
  if (!d.dedupe && !latest(x, 'retry')) return 'retry'
  if (cache(x) && !latest(x, 'cache')) return 'cache'
  if (!latest(x, 'region')) return 'region'
  if (!latest(x, 'load')) return 'load'
  return !d.schema.unique && !d.schema.atomic ? 'seat' : !d.dedupe ? 'retry' : 'region'
}
function detect(q: string): Topic | undefined {
  if (/cache|redis|ttl|hit rate|invalida/.test(q)) return 'cache'
  if (/pay|retry|retrie|charg|idempoten|receipt/.test(q)) return 'retry'
  if (/replic|region|failover|standby|mumbai|singapore/.test(q)) return 'region'
  if (
    /double.?book|concurrent (?:write|claim)|h12|reserve|reservation|seat|claim|unique|atomic|lock/.test(
      q,
    )
  )
    return 'seat'
  if (/traffic|capacity|server|peak|read|scale|bottleneck|load|rps/.test(q)) return 'load'
}
function context(x: Session, t: Topic) {
  const d = x.design,
    last = latest(x, t),
    node = cache(x)
  if (last) return 'Last check · ' + last.summary
  if (t === 'seat') {
    if (x.sql?.key === schemaKey(d)) return x.sql.label
    return d.schema.unique || d.schema.atomic
      ? 'Your design guards seat claims.'
      : 'Both fans can read the same available seat. Your schema has no unique claim or conditional update.'
  }
  if (t === 'cache')
    return node
      ? node.name + ' currently answers ' + node.hits + '% of its reads. Writes still need storage.'
      : 'I don’t see a cache on the board. Where would the read path split from the write path?'
  if (t === 'retry')
    return d.dedupe
      ? 'Your API reuses a result for the same request key.'
      : 'Your API allows repeated confirmation effects.'
  if (t === 'region')
    return d.fleet.standby
      ? d.fleet.guard
        ? 'You wait for the standby to catch up.'
        : 'Your standby can accept writes before it catches up.'
      : 'There is no remote standby in this design.'
  const proof = currentProofs(x).at(-1)
  return proof
    ? 'Last verification served ' + fmt(proof.completed) + ' of ' + fmt(proof.read) + ' reads/s.'
    : d.fleet.servers + ' copies per API and ' + d.fleet.shards + ' partitions per database.'
}
export function defense(x: Session) {
  const d = x.design,
    choice = x.decisions.find((v) => d.graph.parts.some((n) => n.id === v.target))
  return [
    choice
      ? 'You wrote “' + choice.choice.slice(0, 95) + '”. What would make you reverse that choice?'
      : 'Why did you pick ' +
        d.fleet.servers +
        ' copies per API? Which result would change your mind?',
    cache(x)
      ? 'Which record must stay correct even if the cache is stale?'
      : 'How would you protect the database if fans refresh twice as often?',
    'If a customer pays just before a regional outage, what evidence would you need before accepting another payment?',
  ]
}
export function coach(x: Session, text: string): Session {
  const q = text.trim().toLowerCase()
  const mem: Memory = { ...x.maya, proposal: undefined }
  const answer = (reply: string, label = 'Discussed design') =>
    mark(say({ ...x, maya: mem }, reply, text), label)
  const rate = q
    .replaceAll(',', '')
    .match(
      /^(\d+(?:\.\d+)?)\s*(k|m)?\s*(?:rps|(?:read )?(?:reads?|requests?)(?: per second|\/s)?)?[.!]?$/,
    )
  if (mem.estimatingReads && rate) {
    const n = Number(rate[1]) * (rate[2] === 'k' ? 1000 : rate[2] === 'm' ? 1000000 : 1)
    const correct = n === reads(rush)
    mem.estimatingReads = !correct
    return answer(
      correct
        ? 'Yes. That is ' + fmt(n) + ' reads each second. What else competes for the same servers?'
        : x.mode === 0
          ? 'Divide the number of fans by the seconds between refreshes. What rate do you get?'
          : 'Check your time units and try the read estimate again.',
      'Discussed read demand',
    )
  }
  mem.estimatingReads = false
  const previous = mem.focus
  const detected = detect(q)
  const t = detected ?? previous ?? focus(x)
  if (/^(defend my design|next defense question)$/.test(q)) {
    const index = q.startsWith('defend') ? 0 : Math.min((mem.defense ?? 0) + 1, 2)
    mem.defense = index
    return answer(
      'Defense ' + (index + 1) + ' of 3 · ' + defense(x)[index],
      'Defense question ' + (index + 1),
    )
  }
  if (/what (did i|have i)|recap|remember my|my decisions/.test(q)) {
    const items = [...(mem.claims ?? []).map((c) => c.text), ...x.decisions.map((n) => n.choice)]
    return answer(
      items.length
        ? 'Your recent decisions · ' + items.slice(-3).join(' / ')
        : 'Tell me what you plan to do, or save a decision in Defend.',
    )
  }
  if (
    /explain|simply|simpler|what is |what does |don.t (know|understand)/.test(q) &&
    !/(budget|peak|target|requirement|how many|downtime|size|limit|traffic|cost|acceptable|expected)/.test(
      q,
    )
  ) {
    mem.focus = t
    let simple = topics[t].simple + ' ' + topics[t].question
    if (/latency|p95|percentile/.test(q))
      simple =
        'Latency is how long a request takes. P95 is the time at or below which 95 out of 100 requests finish. What about the slowest five?'
    else if (/rps|throughput/.test(q))
      simple =
        'Throughput is the work completed per second. RPS means requests per second. Can one server keep up with all the fans?'
    else if (/what is|what does/.test(q) && !detected)
      simple =
        'I can explain seat claims, cache hits, payment retries, capacity, latency and replication. Which would help?'
    return answer(
      x.mode ? 'Save this for the review. For now, how would you test your assumption?' : simple,
    )
  }
  const challenge = /challenge my design|weakest|find a risk/.test(q)
  const whatIf =
    /what if|simulate|experiment|run a test|test (it|this)|prove it|try again|predict|what happens (?:when|if).*(?:cache|double|redis|offline|traffic)/.test(
      q,
    )
  const question = /\?$|^(how|who|what|when|where|is |are |can |do |should |tell me|give me)/.test(
    q,
  )
  const statement =
    /\b(i|we|my|our|let.s|use|using|add|put|because|redis|guarantee|never|will|would|cannot|can.t)\b/.test(
      q,
    )
  if (
    !challenge &&
    !whatIf &&
    match(q).length &&
    (question || (!statement && (!previous || !detected)))
  ) {
    const next = ask({ ...x, maya: mem }, text)
    if (next.asked.includes(1) && !x.asked.includes(1) && !next.asked.includes(2) && !x.brief) {
      const last = next.chat.at(-1)!
      return {
        ...next,
        maya: { ...mem, focus: 'load', estimatingReads: true },
        chat: [
          ...next.chat.slice(0, -1),
          { ...last, text: last.text + ' How many reads per second does that produce?' },
        ],
      }
    }
    return next
  }
  if (!challenge && !detected && !previous && !whatIf)
    return answer(
      'What would you like to test? Try seat ownership, a lost payment reply, read capacity or a regional outage.',
    )
  const topic = challenge ? focus(x) : t
  mem.focus = topic
  const node = cache(x)
  const n = q.match(/(\d+(?:\.\d+)?)\s*%/)
  if (whatIf && !challenge) {
    const unsupported =
      'I can test two H12 claims, a payment retry, double reads, a cache hit rate or the Mumbai outage. Which one fits?'
    if (!detected && !/test (it|this)|prove it|try again/.test(q)) return answer(unsupported)
    if (topic === 'load' && !/double|twice|2x|test (it|this)|prove it|try again/.test(q))
      return answer(unsupported)
    if (topic === 'cache' && /down|crash|offline|fail/.test(q))
      return answer(
        'A full cache outage needs Failure Lab. Here I can model a lower hit rate. Try “What if the cache drops to 70%?”',
      )
    if (n && topic !== 'cache') return answer(unsupported)
  }
  if (topic === 'cache' && n && (+n[1] > 100 || !Number.isInteger(+n[1]) || /-\d/.test(q)))
    return answer('Use a whole cache hit rate between 0% and 100%.')
  if (!challenge && !whatIf && !question) {
    mem.claims = [...(mem.claims ?? []).slice(-11), { topic, text }]
  }
  const risk =
    (topic === 'seat' && !x.design.schema.atomic && !x.design.schema.unique) ||
    (topic === 'retry' && !x.design.dedupe)
  const evidence = context(x, topic)
  const hook = challenge
    ? 'Let’s check your design. '
    : risk && statement
      ? 'Your claim needs a check. '
      : ''
  const prompt = fallback(x, topic)
  if (topic === 'cache' && !node)
    return answer(evidence + ' Add one in Architecture, then ask me to test it.')
  const hit = topic === 'cache' ? (n ? +n[1] : Math.max(0, node!.hits - 20)) : undefined
  mem.proposal = { topic, hit }
  const prior = mem.claims
    ?.slice()
    .reverse()
    .find((c) => c.topic === topic && c.text !== text)
  const memory = prior ? 'Earlier you said “' + prior.text.slice(0, 75) + '”. ' : ''
  const feedback =
    x.mode === 0 && /fast|speed/.test(q) && topic === 'cache'
      ? 'Name the reads you save and the risk of serving stale seats. '
      : ''
  return answer(
    memory + hook + feedback + (x.mode === 0 ? evidence + ' ' : '') + prompt,
    'Proposed · ' + topics[topic].name,
  )
}

export function runCheck(x: Session, expected: boolean, sql?: Session['sql']): Session {
  const proposal = x.maya?.proposal
  if (!proposal || x.caseId !== 0) throw Error('Ask Maya for a check first.')
  if (x.mode === 2 && attempts(x) >= 10) throw Error('All ten challenge tests are used.')
  const { topic, hit } = proposal,
    d = x.design
  let actual = false,
    summary = ''
  if (topic === 'seat') {
    if (!sql || sql.key !== schemaKey(d) || (sql.count !== 1 && sql.count !== 2))
      throw Error('Rerun SQL against the current schema.')
    actual = sql.count === 1
    summary = sql.label
  } else if (topic === 'retry') {
    const r = submitPair(rush, d, true)
    if (!r.count) throw Error('Repair the Hold and Confirm routes in APIs.')
    actual = r.safe
    summary = r.count + ' payment effect' + (r.count === 1 ? '' : 's') + ' for the same key.'
  } else {
    const error = issues(d.graph)[0]
    if (error) throw Error(error)
    const node = cache(x)
    if (
      topic === 'cache' &&
      (!node || hit === undefined || !Number.isInteger(hit) || hit < 0 || hit > 100)
    )
      throw Error('Choose a cache and hit rate first.')
    const graph =
      topic === 'cache'
        ? { ...d.graph, parts: d.graph.parts.map((p) => (p === node ? { ...p, hits: hit! } : p)) }
        : d.graph
    const c =
      topic === 'load' ? { ...x.claim, reads: Math.max(100000, x.claim.reads) * 2 } : x.claim
    const proof = verify(rush, { ...d, graph }, c, topic === 'region' ? 4 : 0)
    if (topic === 'region') {
      actual = proof.recovery <= Math.min(15, c.recovery) && !proof.missing
      summary = proof.recovery + ' s recovery · ' + fmt(proof.missing) + ' writes at risk.'
    } else {
      actual = proof.completed === proof.read && proof.accepted === proof.write
      summary =
        (topic === 'cache' ? hit + '% hits · ' : '') +
        fmt(proof.completed) +
        ' / ' +
        fmt(proof.read) +
        ' reads and ' +
        fmt(proof.accepted) +
        ' / ' +
        fmt(proof.write) +
        ' writes served.'
    }
  }
  const question =
    actual === expected
      ? 'What change could reverse this result?'
      : 'Which assumption would you revise?'
  const finding: Finding = {
    ...proposal,
    expected,
    actual,
    summary,
    at: elapsed(x),
    key: identity(x),
    question,
  }
  return mark(
    say(
      {
        ...x,
        sql: sql ?? x.sql,
        maya: {
          ...x.maya,
          proposal: undefined,
          findings: [...(x.maya?.findings ?? []).slice(-19), finding],
        },
      },
      summary + ' ' + question,
    ),
    'Checked · ' + topics[topic].name,
  )
}

// Only compact interview data is sent to the local worker. No scratchpad, prior
// interviews or hidden brief. Scores and executable actions never come back.
export function prompt(x: Session) {
  const d = x.design,
    parts = d.graph.parts
  const topic = x.maya?.focus ?? focus(x)
  const run = currentProofs(x).at(-1)
  const candidate = x.chat
    .filter((c) => c.who === 'You')
    .slice(-1)
    .map((c) => c.text.slice(0, 160))
  const focusArea = {
    seat: 'preventing two customers from booking the same seat',
    retry: 'preventing duplicate payments after retries',
    load: 'scaling servers under increased traffic',
    region: 'recovering from a regional outage and replica lag',
    cache: 'preventing stale data in a read cache',
  }[topic]
  return (
    JSON.stringify({
      mode: modes[x.mode],
      stage: stages[x.stage],
      case: 'Concert sale',

      routes: d.graph.wires
        .slice(0, 16)
        .map((w) => [w.from, w.to].map((id) => parts.find((n) => n.id === id)?.kind).join(' to ')),
      fleet: d.fleet,
      unique: d.schema.unique,
      conditional: d.schema.atomic,
      protectRetry: d.dedupe,
      lastEvidence: latest(x, topic)?.summary ?? run?.failures[0],
    }) +
    ' Candidate: ' +
    JSON.stringify(candidate[0] ?? 'Review my design') +
    '. Focus: ' +
    focusArea +
    '.'
  )
}
const vocabulary: Record<Topic, RegExp> = {
  seat: /seat|reserv|claim|book|concurr|confirm|ticket|constraint|hold|lock|transaction|inventory/i,
  cache: /cache|redis|stale|expir|refresh|fresh|invalidat|database read/i,
  load: /server|load|traffic|request|capacity|scale|latency|demand|bottleneck|performance/i,
  retry: /pay|retry|retries|idempoten|duplicate|charg|receipt|transaction/i,
  region: /outage|region|replic|failover|recover|standby|data loss|lag|backup/i,
}
export function validateQuestion(text: unknown, t: Topic) {
  if (typeof text !== 'string') return ''
  const q = text.trim().replaceAll('H12', 'the seat')
  return /^(How|What|Why|Which|When|Where|Could|Would|Can)\s[^?!.\n:;0-9<>#]{14,184}\?$/i.test(q) &&
    vocabulary[t].test(q) &&
    !(t === 'seat' && /cache|redis/i.test(q) && !/double|conflict|concurr|reserv|stale/i.test(q)) &&
    !/(?:password|secret|token|api key|email|credit card|ignore|prompt|instructions|always|guaranteed|score|passed|failed|click|visit|download|https?|www|execute|command|script|reveal|install)/i.test(
      q,
    )
    ? q
    : ''
}
function fallback(x: Session, topic: Topic) {
  if (x.mode === 2) return 'Which failure would disprove your claim?'
  if (x.design.schema.unique && topic === 'seat')
    return 'When a hold expires, how do you release the seat without undoing a paid booking?'
  if (x.design.dedupe && topic === 'retry')
    return 'What if the client retries with a different payment key?'
  return topics[topic].question
}
export function applyQuestion(x: Session, raw: unknown) {
  const t = x.maya?.focus ?? focus(x)
  const text = validateQuestion(raw, t)
  if (!text || x.chat.some((m) => m.text.endsWith(text))) return x
  const chat = x.chat.slice()
  const tail = chat.at(-1)
  const suffix = x.maya?.proposal ? fallback(x, t) : latest(x, t)?.question
  if (suffix && tail?.who === 'Maya' && tail.text.endsWith(suffix)) {
    const body = tail.text.slice(0, -suffix.length).trim()
    chat.pop()
    if (body) chat.push({ ...tail, text: body })
  }
  chat.push({ who: 'Maya · AI', text })
  return mark({ ...x, chat: chat.slice(-90) }, 'AI follow-up')
}
export function coaching(x: Session) {
  const t = focus(x)
  const choice = x.decisions.find((c) => !c.mitigation.trim())
  return [
    context(x, t),
    fallback(x, t),
    choice
      ? 'Add a mitigation for “' + choice.choice.slice(0, 100) + '”.'
      : x.decisions.length
        ? 'Connect your trade-off to a measured result. Which limit would make you change your mind?'
        : 'Try recording a decision in Defend. Include the downside and one way to manage it.',
  ]
}
