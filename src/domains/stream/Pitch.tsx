import { useEffect, useRef } from 'react'
import { clock, qualities, tick, type Run } from './model'
const W = 1000,
  H = 540
let stadium: HTMLCanvasElement | undefined
function draw(c: CanvasRenderingContext2D, t: number) {
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  const dot = (x: number, y: number, r: number, fill: string, h = r) => {
    c.beginPath()
    c.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
  }
  const line = (x: number, y: number, a: number, b: number, color = '#edfdebaf', width = 2) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  const poly = (pts: number[][], fill: string) => {
    c.fillStyle = fill
    c.beginPath()
    for (const [x, y] of pts) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  // A seeded crowd keeps seeking deterministic.
  let seed = 11
  function rnd() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const point = (x: number, y: number) => [500 + (x - 50) * (6.7 + y * 0.045), 151 + y * 3.6]
  // Cache the stands and pitch once. Only the players, ball and celebrations move.
  if (!stadium) {
    stadium = document.createElement('canvas')
    stadium.width = W
    stadium.height = H
    const target = c
    c = stadium.getContext('2d')!
    const bg = c.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#111432')
    bg.addColorStop(0.24, '#52415e')
    bg.addColorStop(0.25, '#12654b')
    bg.addColorStop(1, '#033b31')
    c.fillStyle = bg
    c.fillRect(0, 0, W, H)
    for (let j = 0; j < 4200; j++) {
      const x = rnd() * W,
        y = 8 + rnd() * 119
      if ((x + y * 0.18) % 138 < 9) continue
      rect(x, y, 2.6, 2.2, ['#e6eaff95', '#f9466baa', '#6577a4', '#679cc8', '#ffba88ad'][j % 5])
    }
    rect(0, 67, 1000, 7, '#121628')
    for (let i = 0; i < 7; i++) {
      const x = 70 + i * 145
      const light = c.createRadialGradient(x, 5, 1, x, 5, 106)
      light.addColorStop(0, '#f0faffbf')
      light.addColorStop(1, '#97bbff00')
      c.fillStyle = light
      c.fillRect(x - 110, 0, 220, 120)
      for (let j = 0; j < 12; j++) rect(x - 29 + j * 5, 4, 4, 7, '#fff')
      rect(i * 145, 114, 145, 23, i % 2 ? '#181934' : '#e93b5c')
      c.fillStyle = 'white'
      c.font = 'italic 900 13px sans-serif'
      c.fillText(i % 2 ? 'PULSE   /   LIVE' : 'BENCHRIFT', i * 145 + 31, 130)
    }
    const box = (x: number, y: number, w: number, h: number, color?: string) => {
      const pts = [point(x, y), point(x + w, y), point(x + w, y + h), point(x, y + h)]
      if (color) poly(pts, color)
      else
        pts.forEach(([a, b], j) => {
          const [m, n] = pts[(j + 1) % 4]
          line(a, b, m, n)
        })
    }
    for (let i = -2; i < 14; i++)
      box((i * 100) / 12, 0, 100 / 12, 110, i % 2 ? '#198456' : '#16774f')
    for (let i = 0; i < 900; i++) rect(rnd() * 1000, 153 + rnd() * 380, 3, 1, '#eeffdd20')
    box(0, 0, 100, 100)
    box(0, 0, 50, 100)
    for (const x of [0, 84]) {
      box(x, 21, 16, 58)
      box(x ? 94 : 0, 36, 6, 28)
    }
    c.beginPath()
    c.ellipse(500, 331, 78, 48, 0, 0, Math.PI * 2)
    c.stroke()
    dot(500, 331, 3, 'white')
    for (const side of [0, 100]) {
      const [a, b] = point(side, 41),
        [x, y] = point(side, 59),
        dir = side ? 1 : -1
      poly(
        [
          [a, b - 38],
          [x, y - 38],
          [x + 27 * dir, y],
          [a + 27 * dir, b],
        ],
        '#e4fff332',
      )
      for (let i = 0; i <= 9; i++) {
        const [u, v] = point(side, 41 + i * 2)
        line(u, v - 38, u + 27 * dir, v, '#fff9', 1)
      }
      for (let i = 0; i <= 6; i++)
        line(a + dir * i * 4, b - 38 + i * 6, x + dir * i * 4, y - 38 + i * 6, '#fff9', 1)
      line(a, b, a, b - 38, 'white', 3)
      line(x, y, x, y - 38, 'white', 3)
      line(a, b - 38, x, y - 38, 'white', 3)
    }
    c = target
  }
  c.drawImage(stadium, 0, 0)
  // Pass between teammates. Both goals cross the goal line at the event time.
  const goal = t < 110 ? 30 : 210,
    delta = t - goal,
    shot = delta >= -1.1 && delta < 3,
    celebrate = delta >= 0 && delta < 5
  const positions = [
    [3, 50],
    [23, 20],
    [25, 52],
    [21, 76],
    [40, 30],
    [44, 60],
    [56, 80],
    [62, 19],
    [70, 56],
    [77, 31],
    [86, 47],
  ]
  const players = Array.from({ length: 22 }, (_, i) => {
    const home = i < 11,
      j = i % 11,
      [x, y] = positions[j]
    let u = (home ? x : 100 - x) + Math.sin(t * 0.8 + i * 4) * (j ? 3 : 1)
    let v = y + Math.cos(t + i * 3) * (j ? 5 : 2)
    if (i === 10 && Math.abs(delta) < 6) {
      u = 86 + Math.max(0, delta) * 1.35
      v = 47 + Math.max(0, delta) * 4
    }
    if (i === 11 && shot) v += Math.min(10, Math.max(0, delta + 1) * 13)
    return { i, u, v }
  })
  const order = [5, 6, 8, 4, 7, 9, 10],
    phase = ((delta + 1.1) / 2.5 + 700) % 7
  const k = Math.floor(phase),
    a = players[order[(k + 6) % 7]],
    b = players[order[k]]
  let f = Math.min(1, (phase - k) * 1.1)
  let bx = a.u + (b.u - a.u) * f,
    by = a.v + (b.v - a.v) * f,
    z = 18 * Math.sin(Math.PI * f)
  if (shot) {
    f = Math.min(1.08, (delta + 1.1) / 1.1)
    bx = 86 + 14 * f
    by = 47 - 4 * f
    z = Math.max(0, 30 * Math.sin(f * 2.6) - Math.max(0, delta) * 25)
  }
  for (const { i, u, v } of players.sort((a, b) => a.v - b.v)) {
    const [x, y] = point(u, v)
    const home = i < 11,
      color = i % 11 === 0 ? '#ffbe36' : home ? '#ff415b' : '#e5f5ff',
      legs = home ? '#192036' : '#3856c9'
    c.save()
    c.translate(x, y)
    const scale = 0.59 + v * 0.006
    c.scale(scale, scale)
    dot(3, 0, 13, '#031e2777', 3)
    const stride = Math.sin(9 * t + i * 2)
    for (const sign of [-1, 1]) {
      line(sign * 3, -16, sign * (4 + 4 * stride), -2, legs, 5)
      line(sign * 5, -24, sign * 11, celebrate && home ? -35 : -16 + sign * stride * 4, color, 4)
    }
    rect(-6, -28, 12, 14, color)
    rect(-6, -16, 12, 5, legs)
    rect(-1, -25, 2, 7, home ? '#fff' : legs)
    dot(0, -32, 5, i % 3 ? '#b56d4a' : '#643629')
    dot(0, -35, 5, '#201b2b', 3)
    c.restore()
  }
  const [x, y] = point(bx, by)
  dot(x, y, 8, '#002f2280', 3)
  dot(x, y - z - 6, 7, '#18213c')
  dot(x, y - z - 6, 5.7, '#fff')
  dot(x + 1, y - z - 7, 2.6, '#171b35')
  if (celebrate)
    for (let i = 0; i < 125; i++)
      rect(rnd() * W, ((rnd() + delta * 0.26) % 1) * H, 4, 8, i % 2 ? '#ff5066' : '#ffde87')
}
export function Pitch({
  time,
  q = 4,
  waiting = false,
  freeze = false,
}: {
  time: number
  q?: number
  waiting?: boolean
  freeze?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const prev = useRef(time)
  const width = [260, 420, 600, 820, 1000, 1000, 1000][q]
  const score = time < 30 ? '1 – 2' : time < 210 ? '2 – 2' : '3 – 2'
  const goal = [30, 210].some((g) => time >= g && time < 5 + g)
  useEffect(() => {
    const c = ref.current?.getContext('2d')
    if (c) {
      c.setTransform(width / W, 0, 0, width / W, 0, 0)
      const from = prev.current
      prev.current = time
      if (
        time <= from ||
        time - from > 0.6 ||
        freeze ||
        waiting ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        Math.floor(time) !== Math.floor(from)
      ) {
        draw(c, time)
        return
      }
      const start = performance.now()
      let raf = 0
      const paint = (now: number) => {
        const progress = Math.min(1, (now - start) / 220)
        draw(c, from + (time - from) * progress)
        if (progress < 1) raf = requestAnimationFrame(paint)
      }
      raf = requestAnimationFrame(paint)
      return () => cancelAnimationFrame(raf)
    }
  }, [time, width, freeze, waiting])
  return (
    <div className="pl-screen">
      <canvas aria-hidden="true" ref={ref} width={width} height={Math.round((width * H) / W)} />
      <div className="pl-score">
        <b>NOV</b>
        <strong>{score}</strong>
        <b>ATL</b>
        <span>{clock(time)}</span>
      </div>
      <div className="pl-bug">{qualities[q]}p</div>
      {(freeze || waiting || goal) && (
        <div className={'pl-overlay ' + (freeze || waiting ? 'hold' : 'goal')}>
          {waiting ? 'Waiting for video' : freeze ? 'Buffering…' : 'GOAL!'}
        </div>
      )}
    </div>
  )
}
export function Player({ r, i, t }: { r: Run; i: number; t: number }) {
  const frame = r.viewers[i].frames[Math.floor(t / tick)]
  return <Pitch time={frame.position} q={frame.q} waiting={!frame.started} freeze={frame.stall} />
}
