export const modes = ['Guided practice', 'Mock interview', 'Challenge mode']
export const stages = [
  'Requirements',
  'Estimates',
  'Architecture',
  'APIs',
  'Database',
  'Verify',
  'Defend',
]
export const cases = [
  {
    id: 'rush',
    name: 'The Million Fan Rush',
    level: 'Intermediate',
    topic: 'Ticket booking',
    brief:
      'Design a booking system for a concert that goes on sale at noon. How would you keep the sale fair as demand climbs?',
    audience: 1000000,
    seconds: 10,
    writes: 5000,
    ms: 300,
    uptime: 99.9,
    budget: 1000,
    bytes: 500,
    kb: 2,
    tasks:
      'Fans browse concerts, view seats, reserve, pay and cancel. A customer can buy up to four tickets.',
    rule: 'There are 20,000 seats. Hold a seat for five minutes, then release it. Never confirm the same seat twice.',
    risk: 'A bank can take payment and lose its reply. A retry must return the original receipt without a second charge.',
    entity: 'seats',
    action: 'reservations',
    final: 'payments',
    sample: 'H12',
    key: 'seat_id',
    field: 'event_id',
    example: 'EVT-1042',
    conflict: 'Two fans request seat H12 at the same moment.',
    retry: 'The bank took payment but the reply disappeared.',
    region: 'Mumbai is offline. Singapore is eight seconds behind. Should it accept reservations?',
    shock: 'An artist shares the ticket link. Read traffic rises fivefold.',
    decision: 'How will you release expired holds without releasing a paid seat?',
    delay: 8,
  },
  {
    id: 'link',
    name: 'The Infinite Link',
    level: 'Beginner',
    topic: 'URL shortener',
    brief:
      'Design a short link service. A shared link should take a reader to the right destination quickly.',
    audience: 300000,
    seconds: 10,
    writes: 500,
    ms: 180,
    uptime: 99.9,
    budget: 500,
    bytes: 250,
    kb: 1,
    tasks: 'Create a short link, redirect a visitor, inspect metadata and retire a link.',
    rule: 'A custom alias has exactly one owner. Expired aliases must stop redirecting. Keep an alias reserved for five minutes during setup.',
    risk: 'Repeated create requests must return the same link. Never publish the same operation twice.',
    entity: 'aliases',
    action: 'links',
    final: 'publications',
    sample: 'launch',
    key: 'alias_id',
    field: 'target_id',
    example: 'URL-17',
    conflict: 'Two teams choose the same custom alias.',
    retry: 'A publisher retries after a lost acknowledgement.',
    region: 'A replica is serving obsolete redirects six seconds after a takedown.',
    shock: 'A viral link increases redirects fivefold.',
    decision: 'How quickly will an expired link disappear from the cache?',
    delay: 6,
  },
  {
    id: 'mile',
    name: 'The Last Mile',
    level: 'Intermediate',
    topic: 'Food delivery',
    brief:
      'Design a delivery service that connects restaurants, customers and couriers during the dinner rush.',
    audience: 240000,
    seconds: 8,
    writes: 3000,
    ms: 400,
    uptime: 99.9,
    budget: 600,
    bytes: 800,
    kb: 4,
    tasks:
      'Browse restaurants, place orders, assign couriers, track progress and cancel before pickup.',
    rule: 'Each delivery has one assigned courier. An unaccepted offer expires after five minutes.',
    risk: 'A payment retry must not charge twice. Reconcile an uncertain payment before refunding it.',
    entity: 'deliveries',
    action: 'assignments',
    final: 'payments',
    sample: 'DEL-17',
    key: 'delivery_id',
    field: 'restaurant_id',
    example: 'K-23',
    conflict: 'Two couriers accept the same delivery.',
    retry: 'A mobile reconnect resubmits the same payment.',
    region: 'An isolated dispatch region has five seconds of stale courier assignments.',
    shock: 'A festival increases menu reads fivefold.',
    decision: 'Which steps must be undone if a restaurant rejects a paid order?',
    delay: 5,
  },
  {
    id: 'chat',
    name: 'The Silent Message',
    level: 'Advanced',
    topic: 'Real-time messaging',
    brief:
      'Design a chat service that delivers messages to online and offline devices and preserves conversation order.',
    audience: 900000,
    seconds: 15,
    writes: 12000,
    ms: 250,
    uptime: 99.95,
    budget: 1250,
    bytes: 350,
    kb: 1,
    tasks:
      'Send messages, sync offline devices, preserve order per thread and record delivery receipts.',
    rule: 'Use one sequence owner per conversation. Each position holds one message. Pending sends expire after five minutes.',
    risk: 'A repeated send after reconnect must not deliver the same message twice.',
    entity: 'threads',
    action: 'messages',
    final: 'receipts',
    sample: 'SEQ-77',
    key: 'position_id',
    field: 'thread_id',
    example: 'CHAT-15',
    conflict: 'Two devices propose the same conversation sequence position.',
    retry: 'A reconnect resends a delivery receipt.',
    region: 'A second region has a three-second gap in conversation history.',
    shock: 'A group goes viral and increases sync requests fivefold.',
    decision: 'How will an offline device recover gaps without displaying repeated messages?',
    delay: 3,
  },
  {
    id: 'premiere',
    name: 'The Global Premiere',
    level: 'Expert',
    topic: 'Video streaming',
    brief:
      'Design a global streaming service for a film premiere. Keep playback responsive as viewers arrive together.',
    audience: 2000000,
    seconds: 10,
    writes: 4000,
    ms: 350,
    uptime: 99.99,
    budget: 1700,
    bytes: 400,
    kb: 500,
    tasks:
      'Serve manifests and video segments, issue playback leases, renew access and track viewing progress.',
    rule: 'Permit one active stream per licensed slot. Unused playback reservations expire after five minutes.',
    risk: 'A repeated activation must not consume another playback licence. Cached public segments cannot replace entitlement checks.',
    entity: 'titles',
    action: 'leases',
    final: 'activations',
    sample: 'SLOT-5',
    key: 'slot_id',
    field: 'title_id',
    example: 'MOV-73',
    conflict: 'Two screens attempt to occupy the last licensed slot.',
    retry: 'A player retries a playback activation.',
    region: 'An edge region is missing ten seconds of entitlement updates.',
    shock: 'A premiere increases segment requests fivefold.',
    decision: 'How will you cache segments close to viewers while checking licences?',
    delay: 10,
  },
]
export type Scenario = (typeof cases)[number]
export const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const time = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
export const reads = (s: Scenario) => s.audience / s.seconds
export function requirements(s: Scenario) {
  return [
    ['Core actions', 'What can users do?', s.tasks],
    [
      'Audience',
      'How many people are online?',
      fmt(s.audience) + ' concurrent users. Each makes one read every ' + s.seconds + ' seconds.',
    ],
    [
      'Peak traffic',
      'How busy is the peak?',
      fmt(reads(s)) +
        ' reads and ' +
        fmt(s.writes) +
        ' write attempts per second. Treat the two streams separately.',
    ],
    ['Correctness', 'What must stay consistent?', s.rule],
    ['Repeated requests', 'What happens if a reply is lost?', s.risk],
    [
      'Latency',
      'How fast should it respond?',
      '95% of reads should finish within ' + s.ms + ' ms.',
    ],
    [
      'Availability',
      'How much downtime is acceptable?',
      s.uptime + '% monthly availability. Recover within 15 seconds of an outage.',
    ],
    ['Budget', 'What is the infrastructure budget?', fmt(s.budget) + ' simulated credits at peak.'],
    [
      'Data size',
      'How much data moves per request?',
      s.bytes +
        ' bytes per stored write, ' +
        s.kb +
        ' KB per read. Estimate a day at peak for an upper bound.',
    ],
    ['Geography', 'What happens if a region fails?', s.region],
  ]
}
const intents = [
  /features?|functional requirements|can (users|customers|people)|do (users|customers)|use cases?|actions?|scope|functionality|what (should|can).*do/,
  /how many (concurrent |active )?(users|customers|people|visitors|fans)|online|audience|concurrent|dau|refresh|user base|traffic scale/,
  /peak|traffic|rps|qps|throughput|scale|requests per|how many (reads|writes|requests)|read.write/,
  /consisten|double.?book|hold|reserv|seats?|slots?|expire|licenses?|licences?|alias|courier|ordering|race condition|correctness/,
  /idempoten|duplicat|payments?|bank|retr(y|ies)|lost reply|charged|repeated|reply is lost/,
  /laten|p95|p99|response time|how fast|speed|respond/,
  /availab|uptime|downtime|recovery|reliab|sla|slo/,
  /cost|budget|price|credits?|spend/,
  /data size|storage|bytes|record size|payload|bandwidth|how much data/,
  /regions?|geograph|global|continents?|countries|failover|location|disaster/,
]
export function match(question: string) {
  const q = question.toLowerCase().trim()
  return intents.flatMap((v, i) => (v.test(q) ? [i] : [])).slice(0, 3)
}
export const tests = [
  'Opening load',
  'Traffic spike',
  'Concurrent writes',
  'Lost reply',
  'Regional outage',
  'Budget cut',
]
export function surprises(s: Scenario) {
  return [
    'Test read and write capacity under the opening load.',
    s.shock,
    s.conflict,
    s.retry,
    s.region,
    'Finance cuts the budget by 40%. What would you keep and why?',
  ]
}
export const hints = [
  'Ask about the audience, writes, correctness and time limits.',
  'Divide concurrent users by the refresh interval to get reads per second.',
  'Keep writes on a path to durable storage. Cache hits can skip most read traffic.',
  'Try submitting the same operation twice with one request key.',
  'Add a unique constraint. Check it with two local database connections.',
  'A stage that receives more work than it can serve limits the entire route.',
  'Explain one choice, one cost and what you would change if demand grew.',
]
