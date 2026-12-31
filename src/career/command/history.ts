import type { Branch } from '../model'
import { last as atlasDesign, bill, writers } from '../atlas/engine'
import { names } from '../platform/state'
import { cap } from '../platform/engine'
import type { Origin } from './state'
export function origin(b?: Branch): Origin {
  const garage = b?.steps.at(-1),
    first = b?.first,
    viral = b?.viral?.records.at(-1),
    growth = b?.growth?.history.at(-1),
    mission = b?.mission,
    platform = b?.platform?.history.at(-1),
    atlas = b?.atlas,
    global = atlas && atlasDesign(atlas.history[4])
  const pools = global?.fleet.reduce((s, x) => s + x, 0) ?? 12
  const sources = [
    garage?.stage === 5,
    !!first?.promoted,
    !!b?.viral?.promoted,
    !!b?.growth?.promoted,
    !!mission?.promoted,
    !!b?.platform?.promoted,
    !!atlas?.promoted,
  ]
  return {
    quick: !atlas,
    cost:
      global && atlas
        ? Object.values(bill(atlas.origin, global)).reduce((s, x) => s + x, 0)
        : 1102695,
    debt: atlas?.origin.debt ?? 9,
    pools,
    partners: platform?.partners.map((x) => x.name) ?? names,
    allowance: platform ? cap(platform.partners[2]) : 160,
    sources,
    fleets: [
      sources[0] ? garage!.servers : 1,
      first?.d.servers ?? 3,
      viral?.edits.at(-1)?.d.servers ?? 8,
      growth?.d.capacity ?? 11,
      mission?.origin.servers ?? 11,
      b?.platform?.base.servers ?? 11,
      pools,
    ],
    desk: [
      garage?.stage === 5 ? garage.note : 'Launch the first 100 invitations',
      first?.reflection || 'Protect the first API',
      viral ? 'Retained ' + viral.retained + ' customers' : 'Prepare for festival demand',
      growth ? 'Completed migration on day ' + growth.day : 'Separate payment ownership',
      mission?.report[0] || 'Protect seat H12',
      b?.platform?.memo || 'Connect eight partner apps',
      global ? writers[global.writer] + ' · ' + pools + ' regional pools' : 'Deploy six regions',
    ],
  }
}
