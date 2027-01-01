import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  presets,
  source,
  encode,
  decode,
  parse,
  trace,
  nativeOrder,
  schedule,
  defaultFlow,
  starvation,
} from '../src/forge/loop/runtime.ts'
import { initial, maya, sale, battles } from '../src/forge/loop/sale.ts'
import { calculate, workloads } from '../src/forge/loop/work.ts'
import { fresh, restore, badges } from '../src/forge/loop/state.ts'
test('Event Loop Universe agrees with callbacks, including nested reactions between timers', async () => {
  for (const ops of [...presets, [8, 1, 5, 5, 2, 0, 4, 7]]) {
    assert.deepEqual(parse(source(ops)), ops)
    assert.deepEqual(decode(encode(ops)), ops)
    const frames = trace(ops)
    assert.deepEqual(frames.at(-1).output, (await nativeOrder(ops)).output)
    assert.deepEqual(frames[0].output, [])
  }
  assert.equal(trace(presets[3]).at(-1).output.join(''), 'ADCB')
})
test('Puzzle codes and saved inputs reject unsupported data', () => {
  for (const code of ['EL1-1', 'EL1-90', 'EL1-012345678', 'alert(1)'])
    assert.equal(decode(code), null)
  assert.equal(parse(source(presets[1]) + '\nwhile(true){}'), null)
  for (const patch of [
    { ops: [1, 9] },
    { flow: { ...defaultFlow, limit: 0 } },
    { proof: { config: { chunk: 0 }, trials: [] } },
  ])
    assert.deepEqual(restore({ ...fresh(), step: 3, ...patch }), fresh())
})
test('Checkout respects dependencies, failures, timeouts and aggregate semantics', () => {
  const run = (x) => schedule({ ...defaultFlow, ...x })
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((strategy) => run({ strategy }).time),
    [1800, 600, 600, 300, 300, 1100],
  )
  assert.equal(run({ strategy: 1, depends: true }).time, 1100)
  assert.equal(run({ fail: 0 }).remaining, 0)
  assert.equal(run({ strategy: 1, fail: 0 }).remaining, 3)
  assert.equal(run({ strategy: 4, fail: 0 }).time, 400)
  assert.equal(run({ strategy: 1, fail: 3 }).complete, false)
  assert.equal(run({ strategy: 2, fail: 3 }).complete, true)
  assert.equal(run({ strategy: 2, timeout: 400 }).complete, false)
})
test('Yielding to another microtask cannot unblock the timer', () => {
  for (const kind of [0, 1]) assert.equal(starvation(kind, 8).started, null)
  assert.equal(starvation(4, 8).started, 108)
  assert.equal(starvation(5, 8).delay, 0)
  assert.ok(starvation(3, 8).missed > 0)
})
for (const [k, name] of workloads.entries())
  test(name + ' preserves result across worker chunks', () => {
    const data = Uint32Array.from({ length: 8192 }, (_, i) => Math.imul(i + 1, 2654435761))
    const chunks = [0, 2048, 4096, 6144].map((i) => calculate(data.slice(i, i + 2048), k, 32))
    assert.equal(chunks.reduce((a, b) => a + b) >>> 0, calculate(data, k, 32))
  })
test('Each request is counted once even through retries, outages and drain', () => {
  for (const mode of battles.keys())
    for (const p of [
      initial,
      maya,
      { ...initial, overflow: 1 },
      { ...maya, workers: 1, cancel: false },
    ]) {
      const s = sale(p, mode)
      assert.equal(s.arrivals, 1e6)
      for (const f of s.frames) {
        assert.equal(f.arrivals, f.completed + f.cancelled + f.pending + f.lost)
        assert.equal(f.pending, f.queued + f.outside)
        assert.ok(f.queued <= p.queue)
      }
      if (p === initial) assert.equal(s.points, 0)
    }
})
test('Speed fixture protects all payments and requires a separate reflection', () => {
  const a = sale(initial, 0),
    b = sale(maya, 0)
  assert.deepEqual([a.completed, a.lost, a.p95], [205000, 795000, 8420])
  assert.deepEqual(
    [b.safe, b.completed, b.cancelled, b.onTime, b.health, b.p95, b.points],
    [true, 989200, 10800, 50000, 120, 18, 946],
  )
  assert.equal(sale({ ...maya, cancel: false }, 0).completed, 1000000)
  const book = { ...fresh(), ran: true, p: maya, answers: [0, 1, 0, 1, 0] }
  assert.equal(badges(book, b)[4], false)
  assert.equal(
    badges({ ...book, note: 'I used a bounded queue to limit the incoming work.' }, b)[4],
    true,
  )
})
