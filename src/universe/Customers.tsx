import { useState } from 'react'
import { clock, names, uses, resources, type Run } from './model'
import { icons } from './Map'
const people = ['Aarav', 'Riya', 'Kabir', 'Meera']
const paths = [
  [
    [0, 6, 'Book a ride'],
    [30, 1, 'Scan ticket'],
    [75, 3, 'Send photo'],
    [90, 5, 'Order dinner'],
    [135, 7, 'Post catch'],
    [140, 0, 'Open highlight'],
    [150, 2, 'Buy jersey'],
    [225, 4, 'Watch replay'],
    [245, 6, 'Ride home'],
  ],
  [
    [60, 4, 'Watch final'],
    [90, 5, 'Order pizza'],
    [140, 0, 'Follow link'],
    [150, 2, 'Order a cap'],
    [225, 3, 'Send voice note'],
  ],
  [
    [135, 7, 'Publish clip'],
    [140, 3, 'Share the clip'],
    [145, 0, 'Open campaign'],
    [225, 4, 'Go live'],
  ],
  [
    [90, 5, 'Accept delivery'],
    [140, 3, 'Contact customer'],
    [150, 5, 'Confirm drop-off'],
    [245, 6, 'Book a ride'],
  ],
]
export function Customers({
  run,
  t,
  jump,
  person,
  set,
}: {
  person: number
  set: (n: number) => void
  run: Run
  t: number
  jump: (n: number) => void
}) {
  const [again, retry] = useState('')
  const path = paths[person],
    index = path.filter(([minute]) => Number(minute) <= t).length - 1
  const [time, id, label] = path[Math.max(index, 0)] as [number, number, string]
  const f = run.frames[time],
    Icon = icons[id],
    trace = 'NX-' + (person + 1) + '-' + time
  const receipt = time === 150 && person === 0
  const late = f.late[id] > 0
  return (
    <div className="nx-pair">
      <section>
        <h2>Follow a customer</h2>
        <div className="nx-row">
          {people.map((name, i) => (
            <button
              key={name}
              aria-pressed={person === i}
              onClick={() => {
                set(i)
                jump(Number(paths[i][0][0]))
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {path.map(([when, i, action]) => (
          <button
            className="nx-list"
            key={when}
            aria-pressed={time === when && index >= 0}
            onClick={() => jump(Number(when))}
          >
            {clock(+when)} · {action}
            <span>{names[+i]}</span>
          </button>
        ))}
      </section>
      {index < 0 ? (
        <button onClick={() => jump(time)}>Jump to first action at {clock(time)}</button>
      ) : (
        <section>
          <div className="nx-phone">
            <div className="nx-row">
              {clock(time)} · {names[id]}
            </div>
            <Icon size={36} />
            <h2>{label}</h2>
            <p>
              {receipt
                ? again === trace
                  ? f.key
                    ? 'Original receipt restored · ₹900 charged once'
                    : 'Two charges · ₹1,800 total'
                  : '₹900 charged. The reply timed out.'
                : late
                  ? 'Still waiting. This request missed its deadline.'
                  : 'Completed within the minute.'}
            </p>
            {receipt ? (
              <button disabled={again === trace} onClick={() => retry(trace)}>
                Retry payment
              </button>
            ) : (
              <button
                disabled={index === path.length - 1}
                onClick={() => jump(Number(path[index + 1][0]))}
              >
                Next action →
              </button>
            )}
          </div>
          <h3>{trace} · Request path</h3>
          <p>
            Each journey samples an affected request when any are late. The lost receipt always
            triggers one retry in the model.
          </p>
          {uses[id].map((j) => (
            <div className="nx-line" key={j}>
              {resources[j]}
              <b>{f.stats[j].served[id] < f.stats[j].tasks[id] ? 'Delayed' : 'On time'}</b>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
