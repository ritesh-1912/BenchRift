export const domains = [
  {
    id: 'links',
    name: 'URL Shortener',
    level: 'Beginner',
    story: 'The One-Billion-Link Challenge',
    match:
      /short(?:en|ener|ening)?[ -]?(?:urls?|links?)|urls? short|link short|redirects?|brft\.test/,
    tone: '#49cfe3',
    focus: 'Redirects and cache expiry',
    dna: [5, 1, 4, 1, 1, 5],
    risk: 'An expired campaign still redirects visitors.',
  },
  {
    id: 'tickets',
    name: 'Ticket Booking',
    level: 'Intermediate',
    story: 'The Blank Canvas Challenge',
    match: /concert|ticket|booking|seat/,
    tone: '#af92ff',
    focus: 'Seat ownership and recovery',
    dna: [5, 3, 5, 3, 1, 5],
    risk: 'Two fans leave with the same seat.',
  },
  {
    id: 'store',
    name: 'E-commerce',
    level: 'Intermediate',
    story: 'The Black Friday Meltdown',
    match: /e[ -]?commerce|shopping|checkout|black friday|novacart|online store/,
    tone: '#ff9b6c',
    focus: 'Inventory and checkout',
    dna: [5, 3, 5, 3, 2, 5],
    risk: 'A viral product sells more units than are in stock.',
  },
  {
    id: 'chat',
    name: 'Messaging',
    level: 'Advanced',
    story: 'The Midnight Message Storm',
    match: /messag|group chat|chat app|orbit|websocket/,
    tone: '#55dabc',
    focus: 'Ordering and offline delivery',
    dna: [4, 5, 4, 5, 2, 5],
    risk: 'A phone reconnects with missing or duplicate messages.',
  },
  {
    id: 'stream',
    name: 'Video Streaming',
    level: 'Advanced',
    story: 'The Final Whistle',
    match: /video|streaming|pulse|final whistle|live sports/,
    tone: '#ff7787',
    focus: 'Playback and bandwidth',
    dna: [5, 1, 2, 3, 5, 5],
    risk: 'A goal notification arrives before the winning shot.',
  },
  {
    id: 'food',
    name: 'Food Delivery',
    level: 'Advanced',
    story: 'The Dinner Rush',
    match: /food delivery|delivery (?:driver|rider)|restaurant|dinner rush|\bdash\b/,
    tone: '#f9bb5a',
    focus: 'Location and matching',
    dna: [4, 5, 4, 5, 2, 4],
    risk: 'Old location data sends the wrong driver.',
  },
  {
    id: 'ride',
    name: 'Ride Hailing',
    level: 'Advanced',
    story: 'The Surge Hour',
    match: /ride[ -]?(?:hail|shar)|surge hour|\b(?:drift|rides?|cabs?|taxi|uber|rapido|ola)\b/,
    tone: '#53dafc',
    focus: 'Driver matching and surge pricing',
    dna: [4, 5, 5, 5, 2, 5],
    risk: 'High fares draw drivers away from other neighborhoods.',
  },
  {
    id: 'social',
    name: 'Social Media',
    level: 'Advanced',
    story: 'The Viral Post',
    match: /social|feed|followers/,
    tone: '#ed92d8',
    focus: 'Feed freshness and fan-out',
    dna: [5, 3, 3, 4, 3, 4],
    risk: 'A celebrity post creates a huge queue of feed updates.',
  },
] as const
export const dimensions = [
  'Read intensity',
  'Write intensity',
  'Consistency',
  'Real-time delivery',
  'Bandwidth',
  'Availability',
]
export function detect(text: string) {
  const list = domains.filter((d) => d.match.test(text.toLowerCase()))
  return list.length === 1 ? list[0] : undefined
}
export const live = (id: string) =>
  id === 'links' ||
  id === 'tickets' ||
  id === 'store' ||
  id === 'chat' ||
  id === 'stream' ||
  id === 'food' ||
  id === 'ride'
