// Lightweight plan silhouettes shared only by the two vector drawings. No
// Three.js dependency on the fallback / venue-picker critical path.
import { campusMasses, type CampusMass, type MassKind } from './huxi-layout'
import { eastPool, gateBlocks, gateIds, gateRing, gateSites, type GateId } from './huxi-gate-survey'
type P = [number, number]
const rect = (x = 0, y = 0, w = 1, h = 1): P[] => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
]
const oval = (x: number, y: number, w: number, h: number, n = 24): P[] =>
  Array.from({ length: n }, (_, i) => [
    x + w * 0.5 * Math.cos((i * Math.PI * 2) / n),
    y + h * 0.5 * Math.sin((i * Math.PI * 2) / n),
  ])
const color: Record<MassKind, string> = {
  song: '#b65448',
  songGrey: '#7f6a62',
  zhu: '#69504b',
  mei: '#7b3d38',
  he: '#c4635c',
  lan: '#8e5b4c',
  ju: '#a8a49b',
  college: '#6eb8d8',
  canteen1: '#d8cfc2',
  canteen2: '#3b4046',
  canteen3: '#4e4845',
  shops: '#c6b593',
  hospital: '#ddd7c5',
  training: '#dfddd6',
  science: '#a3a8ae',
  energy: '#d8dddf',
  engineering: '#7e9e56',
  theater: '#b54e38',
  shells: '#d8d3cc',
  swim: '#34ace0',
  track: '#bd7055',
  courts: '#76a49a',
  heCanteen: '#e6e4d9',
  study: '#dbd1bd',
}
function outline([kind, x, , w, d]: CampusMass): P[][] {
  switch (kind) {
    case 'song':
    case 'songGrey':
    case 'mei':
    case 'zhu':
    case 'he':
    case 'lan':
      return d > 30 ? [rect(0, -0.34, 1, 0.32), rect(0, 0.34, 1, 0.32), rect(-0.4, 0, 0.095, 0.37)] : [rect()]
    case 'college':
      return [rect(0, -0.43, 1, 0.14), ...Array.from({ length: 5 }, (_, i) => rect((i - 2) * 0.218, 0.06, 0.095, 0.85))]
    case 'ju':
      return [
        rect(-0.34, 0, 0.26, 1),
        rect(0.34, 0, 0.26, 1),
        rect(-0.15, -0.43, 0.24, 0.14),
        rect(0.15, 0.43, 0.24, 0.14),
      ]
    case 'training':
      return [0, 1, 2, 3].map((i) => rect(0, (i - 1.5) * 0.25, 1 - i * 0.04, 0.18))
    case 'science':
      return [0, 1, 2, 3].map((i) => rect((i - 1.5) * 0.235, i % 2 ? 0.09 : -0.09, 0.16, 0.78))
    case 'energy':
      return [
        [
          [-0.48, -0.4],
          [0.42, -0.48],
          [0.46, 0.35],
          [-0.39, 0.47],
        ],
        rect(0, -0.225, 0.62, 0.2).reverse(),
        rect(0.025, 0.17, 0.59, 0.2).reverse(),
      ]
    case 'engineering': {
      const wing: P[] = [
        [0.2, -0.19],
        [0.49, -0.19],
        [0.49, 0.19],
        [0.2, 0.19],
        [0.2, 0.105],
        [0.405, 0.105],
        [0.405, -0.105],
        [0.2, -0.105],
      ]
      return [
        oval(0, 0, 0.31, 0.42, 5),
        oval(0, 0, 0.17, 0.22, 5).reverse(),
        ...[0, 1, 2, 3].map((i) =>
          wing.map(
            ([u, v]): P => [
              u * Math.cos((i * Math.PI) / 2) - v * Math.sin((i * Math.PI) / 2),
              u * Math.sin((i * Math.PI) / 2) + v * Math.cos((i * Math.PI) / 2),
            ],
          ),
        ),
      ]
    }
    case 'study':
      return x > 1900
        ? [rect(), rect(0, 0, 0.6, 0.6).reverse()]
        : [
            [
              [-0.5, -0.5],
              [0.5, -0.5],
              [0.5, 0.5],
              [0.3, 0.5],
              [0.3, -0.3],
              [-0.3, -0.3],
              [-0.3, 0.5],
              [-0.5, 0.5],
            ],
          ]
    case 'theater':
      return [oval(-0.237, 0.243, 0.5, 0.69), oval(0.22, -0.3, 0.59, 0.32)]
    case 'shells':
      return [oval(-0.25, 0, 0.48, 0.83), oval(0.23, 0, 0.55, 0.96)]
    case 'track':
      return [oval(0, 0, 1, 1), oval(0, 0, 0.72, 0.82).reverse()]
    case 'swim':
      return [rect(-0.1, 0, 0.26, 0.9), rect(0.21, 0, 0.26, 0.9)]
    case 'courts': {
      const nx = x === 1226 ? 2 : x === 1089 ? 5 : x === 1019 ? 1 : 3,
        nz = x === 1019 ? 5 : x === 1226 ? 1 : 3
      return Array.from({ length: nx * nz }, (_, i) =>
        rect(((i % nx) + 0.5) / nx - 0.5, (Math.floor(i / nx) + 0.5) / nz - 0.5, 0.89 / nx, 0.9 / nz),
      )
    }
    case 'canteen1':
      return [rect(-0.24, 0, 0.48, 1), rect(0.25, 0, 0.46, 1), rect(0.25, 0, 0.19, 0.52).reverse()]
    default:
      return [rect()]
  }
}
export const massPlans = campusMasses.map((mass) => {
  const [kind, x, y, w, d, deg, h] = mass,
    a = (deg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a)
  const rings = outline(mass).map((ring) =>
    ring.map(([u, v]): P => [x + u * w * c - v * d * s, y + u * w * s + v * d * c]),
  )
  return { kind, x, y, h, fill: color[kind], rings }
})
export const contourPath = (points: P[]) =>
  'M' + points.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L') + 'Z'

// One footprint per surveyed solid, in ascending roof order. Keep holes in the
// north lintel and the open-sky western lanes; never fill a gate's bounding box.
const gateVenues: Partial<Record<string, string>> = {
  eastGate: 'huxi-east-gate',
  northGate: 'huxi-north-gate',
  westGate: 'huxi-west-gate',
}
export const gatePlans = gateIds.map((id: GateId) => ({
  id,
  venue: gateVenues[gateSites[id].group],
  roofs: [...(id === 'eastGate' ? [eastPool] : []), ...gateBlocks[id]]
    .sort((a, b) => a.top - b.top)
    .map((b) => ({
      ring: gateRing(id, b),
      fill: b.material === 'glassDim' ? '#546a72' : '#' + b.ink.toString(16).padStart(6, '0'),
    })),
}))
