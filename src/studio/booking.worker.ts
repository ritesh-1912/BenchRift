import { simulateBookings, findRace } from './booking.ts'
self.onmessage = ({ data }) => {
  try {
    const answer = data.search ? findRace(data.input) : { result: simulateBookings(data.input) }
    self.postMessage({ ...answer, slot: data.slot })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
