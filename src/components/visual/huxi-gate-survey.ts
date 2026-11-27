// North-up huxiditu2560 reference pixels. 大学城南路 is the NORTH boundary;
// the SOUTH boundary follows the 虎溪河. There is no 南大门.
export const gatePixels = {
  eastGate: [2158, 637],
  historicGate: [1940, 650],
  northGate: [1670, 240],
  northSmallGate: [1485, 244],
  north2Gate: [1942, 239],
  west1Gate: [935, 485],
  west2Gate: [862, 795],
  west3Gate: [872, 1153],
} as const
export type GateId = keyof typeof gatePixels
// yaw is the local-to-world Y rotation in degrees. At the east gate +u = north,
// +v = exterior; at the west gates +u = south, +v = exterior.
export const gateSites = {
  eastGate: { name: '东大门', yaw: 90, group: 'eastGate', placed: 'east-gate' },
  historicGate: { name: '复刻老校门', yaw: 0, group: '__bg_arch', placed: 'historic-gate' },
  northGate: { name: '大北门', yaw: 0, group: 'northGate', placed: 'north-gate' },
  northSmallGate: { name: '小北门', yaw: 0, group: '__bg_arch', placed: 'north-small-gate' },
  north2Gate: { name: '北二门', yaw: 0, group: '__bg_arch', placed: 'north-2-gate' },
  west1Gate: { name: '西一门', yaw: -75, group: 'westGate', placed: 'west-1-gate' },
  west2Gate: { name: '西二门', yaw: -90, group: 'westGate', placed: 'west-2-gate' },
  west3Gate: { name: '西三门', yaw: -90, group: 'westGate', placed: 'west-3-gate' },
} as const
export const gateIds = Object.keys(gateSites) as GateId[]

// Primary volumes only: the same masonry, holes and setbacks are projected
// into the fallback, the roof plan and the detailed instanced WebGL model.
export interface GateBlock {
  u: number
  v: number
  w: number
  d: number
  bottom: number
  top: number
  // Difference between front and back corners of a raked slab.
  rake?: { du: number; dy: number }
  ink: number
  material: 'warmStone' | 'glassDim' | 'labLit'
}
const block = (
  u: number,
  v: number,
  w: number,
  d: number,
  bottom: number,
  top: number,
  ink: number,
  material: GateBlock['material'] = 'warmStone',
): GateBlock => ({ u, v, w, d, bottom, top, ink, material })
const buff = 0xc9c2b4,
  mint = 0x74b4a8,
  cream = 0xe6dfd3
export const northPiers = [-0.445, -0.208, 0.038, 0.198]
export const northRoof = { x: 0.119, z: 0.066, y: 0.311 }
export const westCrown = { u: 0.171, v: 0.015, y: 0.227 }
export const historicRows = [-0.316, -0.201, -0.086, 0.029]
// Mirrored inset within the southern stone curb.
export const eastPool = block(-0.805, 0.095, 0.903, 0.385, 0.07, 0.082, 0x648d91)
export const eastPosts = [-1.19, -0.445, 0.445, 1.19]
// The beam hides these webs in a roof plan; their open cells matter in elevation.
export const eastScreens = [-0.8175, 0.8175].flatMap((u) => [
  ...Array.from({ length: 6 }, (_, j) => block(u, 0, 0.651, 0.127, 0.2335 + j * 0.046, 0.2585 + j * 0.046, 0xe1dacf)),
  ...Array.from({ length: 14 }, (_, i) => block(u - 0.3255 + (i * 0.651) / 13, 0, 0.024, 0.124, 0.2365, 0.4855, cream)),
])
export const canopyRake = { du: -0.135, dy: 0.062 }
export const gateBlocks: Record<GateId, GateBlock[]> = {
  historicGate: historicRows.map((v, i) => {
    const inner = i === 1 || i === 2,
      w = inner ? 0.076 : 0.06
    return block(0, v, w, w, 0.125, inner ? 0.399 : 0.317, 0x93928a)
  }),
  eastGate: [
    ...eastPosts.map((u) => block(u, 0, 0.095, 0.15, 0.059, 0.59, cream)),
    block(0, 0, 2.5, 0.17, 0.59, 0.74, cream),
    // North porch: the diagonal leading corner reaches over the forecourt;
    // the smaller glazing bay faces the traffic lane beside the timber wall.
    { ...block(0.823, 0.114, 0.736, 0.374, 0.482, 0.506, 0x47392f), rake: canopyRake },
    { ...block(0.823, 0.114, 0.741, 0.378, 0.506, 0.524, cream), rake: canopyRake },
    block(0.991, 0.122, 0.276, 0.082, 0.094, 0.481, 0x49362c),
    block(0.666, 0.077, 0.292, 0.106, 0.096, 0.389, 0xffffff, 'glassDim'),
  ],
  northGate: [
    ...northPiers.map((u) => block(u, 0.066, 0.032, 0.094, 0.05, 0.135, buff)),
    // Continuous front/back fascias; the three holes are open all the way
    // through the charcoal-lined slab, not black decals on a solid roof.
    ...[0.02, 0.112].map((v) => block(-0.124, v, 0.676, 0.014, 0.136, 0.164, buff)),
    ...[
      [-0.462, -0.18],
      [-0.133, -0.106],
      [-0.059, -0.032],
      [0.015, 0.214],
    ].map(([a, b]) => block((a + b) / 2, 0.066, b - a, 0.078, 0.136, 0.164, buff)),
    block(-0.421, 0.068, 0.075, 0.087, 0.053, 0.136, buff),
    block(-0.299, 0.092, 0.163, 0.024, 0.056, 0.13, 0xbdb6a8),
    block(northRoof.x, 0.067, 0.12, 0.078, 0.164, 0.3, 0xffffff, 'glassDim'),
    block(0.125, 0.057, 0.052, 0.086, 0.164, 0.302, buff),
    block(0.119, 0.107, 0.125, 0.012, 0.164, 0.302, buff),
    block(0.119, 0.066, 0.139, 0.107, 0.3, northRoof.y, buff),
  ],
  northSmallGate: [
    ...[-0.141, 0.051].map((u) => block(u, 0.012, 0.025, 0.048, 0.036, 0.211, mint)),
    block(-0.045, 0.012, 0.22, 0.049, 0.128, 0.146, mint),
    block(-0.045, 0.012, 0.22, 0.056, 0.184, 0.209, mint),
    block(-0.045, 0.012, 0.178, 0.032, 0.146, 0.184, 0xffffff, 'glassDim'),
    // Return the gallery to the staggered end bays of Commercial Streets A and B.
    block(-0.146, 0.062, 0.023, 0.098, 0.128, 0.146, mint),
    block(0.057, 0.027, 0.021, 0.039, 0.128, 0.146, mint),
    block(0.025, 0.017, 0.049, 0.046, 0.04, 0.096, 0xffffff, 'glassDim'),
  ],
  // Normally closed service access: 2021 construction hoarding, not a fourth ceremonial portal.
  north2Gate: [
    ...[-0.103, 0.103].map((u) => block(u, 0.025, 0.026, 0.033, 0.033, 0.113, 0xe0e2dc)),
    block(0, 0.025, 0.23, 0.033, 0.112, 0.131, 0x527994),
    block(0, 0.034, 0.178, 0.012, 0.033, 0.107, 0x657480),
  ],
  west1Gate: [
    block(westCrown.u, westCrown.v, 0.135, 0.065, 0.043, westCrown.y, 0xb9aa92),
    block(0.087, -0.066, 0.074, 0.069, 0.047, 0.135, 0xffffff, 'glassDim'),
    block(0.108, -0.062, 0.165, 0.112, 0.135, 0.15, 0xd6cfc0),
    block(-0.16, -0.004, 0.04, 0.042, 0.043, 0.145, 0xb9aa92),
  ],
  west2Gate: [
    ...[-0.117, 0.117].map((u) => block(u, -0.032, 0.024, 0.23, 0.037, 0.105, 0x9c958b)),
    block(-0.081, 0.07, 0.048, 0.067, 0.043, 0.121, 0xffffff, 'glassDim'),
  ],
  west3Gate: [
    block(0.133, -0.016, 0.091, 0.103, 0.043, 0.132, 0x8f9294),
    block(0.133, -0.016, 0.102, 0.115, 0.132, 0.142, 0x696e70),
    block(-0.116, -0.025, 0.045, 0.096, 0.039, 0.056, 0xa49d90),
  ],
}
export function gatePixel(id: GateId, u: number, v: number): [number, number] {
  const a = (gateSites[id].yaw * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    [x, y] = gatePixels[id]
  return [x + 100 * (u * c + v * s), y + 100 * (v * c - u * s)]
}
export function gateRing(id: GateId, b: GateBlock) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => gatePixel(id, b.u + (i * b.w + j * (b.rake?.du ?? 0)) / 2, b.v + (j * b.d) / 2))
}
