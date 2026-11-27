// Drawing tools for the surveyed compounds. Local x/z are world units, the
// origin is the compound centre. One compound = one planting exclusion, even
// when its roof, arcades and windows contain hundreds of instanced parts.
import * as THREE from 'three'
import type { CampusMass, MassKind } from './huxi-layout'
import { campusMasses } from './huxi-layout'

type Primitive = 'cube' | 'gable' | 'cylinder' | 'pane'
export interface ZoneKit {
  m: Record<string, THREE.Material>
  windowRandom: () => number
  part: (
    shape: Primitive,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw?: number,
    tint?: number,
    casts?: boolean,
    roll?: number,
  ) => void
  mesh: (g: THREE.BufferGeometry, material: THREE.Material, y?: number) => THREE.Mesh
  place: (name: string, px: number, py: number, bearing: number, create: () => void) => void
  water: (shape: THREE.Shape, x: number, z: number, y: number, tint: number) => void
}
export function compounds(
  k: ZoneKit,
  kinds: MassKind[],
  draw: (mass: CampusMass, w: number, d: number, h: number) => void,
  accept: (mass: CampusMass) => boolean = () => true,
) {
  for (const mass of campusMasses) {
    const [kind, px, py, width, depth, bearing, h] = mass
    if (kinds.includes(kind) && accept(mass))
      k.place(kind === 'theater' ? 'student-center' : `${kind}:${px},${py}`, px, py, bearing, () =>
        draw(mass, width / 100, depth / 100, h),
      )
  }
}
export function ellipse(rx: number, rz: number) {
  const s = new THREE.Shape()
  s.absellipse(0, 0, rx, rz, 0, 2 * Math.PI, false, 0)
  return s
}
export function rectangle(w: number, d: number) {
  return new THREE.Shape(
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  )
}
// One front-facing quad per room. Adjacent rooms share two draw batches across
// the whole campus; opaque sills/jambs stay in the existing masonry batches.
export function dormWindows(
  k: ZoneKit,
  x: number,
  z: number,
  len: number,
  base: number,
  h: number,
  rows: number,
  bays: number,
  yaw: number,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    bay = len / bays
  for (let col = 0; col < bays; col++) {
    const u = (col + 0.5) * bay - len / 2
    for (let f = 0; f < rows; f++) {
      const glazing = k.windowRandom() < 0.55 ? k.m.dormLit : k.m.glassDim
      k.part(
        'pane',
        glazing,
        x + u * c,
        base + h * (0.13 + ((f + 0.5) * 0.79) / rows),
        z - u * s,
        bay * 0.74,
        (h * 0.58) / rows,
        1,
        yaw,
        undefined,
        false,
      )
    }
  }
}

export function drawing(k: ZoneKit) {
  const { m, part } = k
  const wall = (x: number, y: number, z: number, w: number, h: number, d: number, tint: number, yaw = 0) =>
    part('cube', m.warmStone, x, y, z, w, h, d, yaw, tint)
  const roof = (x: number, y: number, z: number, w: number, h: number, d: number, tint: number, yaw = 0) =>
    part('gable', m.tileRoof, x, y, z, w, h, d, yaw, tint)
  const paint = (x: number, z: number, w: number, d: number, tint: number, y = 0.058) =>
    part('cube', m.coolStone, x, y, z, w, 0.006, d, 0, tint, false)
  // Continuous inset glazing behind floor slabs and evenly spaced mullions.
  // The return walls remain solid, so both the overview and plan read as massing.
  function facade(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
    rows = 4,
    base = 0.05,
    glazing: THREE.Material | 'rooms' = m.glassDim,
  ) {
    wall(x, base + h / 2, z, w, h, d, color)
    for (const face of [-1, 1]) {
      const edge = z + face * (d / 2 + 0.001)
      const bays = Math.max(2, Math.round(w / 0.106))
      if (glazing === 'rooms')
        dormWindows(k, x, edge + face * 0.002, w * 0.92, base, h, rows, bays, face > 0 ? 0 : Math.PI)
      else part('cube', glazing, x, base + h * 0.51, edge, w * 0.93, h * 0.82, 0.003)
      for (let i = 0; i < rows; i++)
        wall(x, base + h * (0.13 + (i * 0.79) / rows), edge + face * 0.004, w * 0.99, 0.014, 0.012, color)
      for (let j = 0; j <= bays; j++)
        wall(
          x + w * 0.92 * (j / bays - 0.5),
          base + h * 0.51,
          edge + face * 0.005,
          0.012,
          h * 0.85,
          0.014,
          color,
        )
    }
  }
  return { wall, roof, paint, facade }
}

const dormColors = {
  song: [0xb65448, 0xe4dfd5],
  songGrey: [0x7f6a62, 0xe2ddd3],
  zhu: [0x69504b, 0xd9d5ce],
  mei: [0x7b3d38, 0xe8e4dc],
  lan: [0x8e5b4c, 0xebe4d6],
  he: [0xc4635c, 0xd2c5a5],
}
export function dorm(k: ZoneKit, kind: keyof typeof dormColors, w: number, d: number, h: number) {
  const { roof, wall, facade } = drawing(k),
    [tile, stone] = dormColors[kind]
  const paired = d > 0.3,
    depth = paired ? Math.min(0.155, d * 0.34) : d * 0.9
  const eave = h - 0.072
  for (const [i, z] of (paired ? [-(d - depth) / 2, (d - depth) / 2] : [0]).entries()) {
    const step = kind === 'zhu' && i === 1 ? -0.047 : 0
    facade(0, z, w - 0.026, depth, eave - 0.054 + step, stone, 6, 0.05, 'rooms')
    roof(0, eave + 0.036 + step, z, w, 0.072, depth + 0.015, tile)
    for (const sign of [-1, 1]) {
      const n = Math.max(2, Math.round(w / 0.13))
      for (let j = 0; j < n; j++)
        roof(
          ((j + 0.5) * w) / n - w / 2,
          eave + 0.038 + step,
          z + sign * depth * 0.32,
          0.048,
          0.046,
          0.046,
          0xf2eee6,
          Math.PI / 2,
        )
    }
    wall(w * 0.43, eave * 0.5, z, w * 0.09, eave + 0.02, depth + 0.022, stone)
    if (kind === 'zhu') roof(-w * 0.29, eave + 0.066 + step, z, w * 0.36, 0.069, depth + 0.018, tile)
  }
  if (paired) {
    for (const sign of kind === 'song' || kind === 'he' ? [-1, 1] : [-1]) {
      const x = sign * w * 0.42
      k.part('cube', k.m.glassDim, x, 0.235, 0, 0.062, 0.09, d - depth)
      wall(x, 0.287, 0, 0.086, 0.018, d - depth, 0xece9de)
      if (kind === 'he') {
        // Short returns on both arms of each C; recessed second-floor glass
        // spans the gap, leaving the two planted courts legible from above.
        for (const end of [-1, 1]) {
          const zz = end * (d * 0.5 - depth * 0.89)
          wall(x, 0.27, zz, 0.073, 0.41, d * 0.23, stone)
          roof(x, 0.503, zz, d * 0.235, 0.055, 0.081, tile, Math.PI / 2)
        }
      }
    }
  }
}

function stadium(w: number, d: number) {
  const s = new THREE.Shape(),
    r = w / 2,
    a = (d - w) / 2
  s.moveTo(-r, -a)
  s.absarc(0, -a, r, Math.PI, 2 * Math.PI, false)
  s.lineTo(r, a)
  s.absarc(0, a, r, 0, Math.PI, false)
  s.closePath()
  return s
}
// Flat track paint uses real holes, not coplanar nested discs.
export function runningTrack(k: ZoneKit, w: number, d: number) {
  for (const [inset, m, y] of [
    [0, k.m.track, 0.053],
    [w * 0.15, k.m.field, 0.058],
  ] as const) {
    const g = new THREE.ShapeGeometry(stadium(w - 2 * inset, d - 2 * inset), 18)
    k.mesh(g.rotateX(-Math.PI / 2), m, y)
  }
  for (let i = 1; i <= 3; i++) {
    const s = w * 0.036 * i
    const lane = stadium(w - 2 * s, d - 2 * s)
    lane.holes.push(new THREE.Path(stadium(w - 2 * s - 0.008, d - 2 * s - 0.008).getPoints(20)))
    k.mesh(new THREE.ShapeGeometry(lane, 20).rotateX(-Math.PI / 2), k.m.white, 0.06)
  }
  const { paint } = drawing(k)
  for (const z of [-d * 0.29, 0, d * 0.29]) paint(0, z, w * 0.52, 0.008, 0xf9f5e6, 0.066)
  for (const x of [-w * 0.26, w * 0.26]) paint(x, 0, 0.008, d * 0.58, 0xf9f5e6, 0.066)
}
export function courtMatrix(k: ZoneKit, w: number, d: number, nx: number, nz: number, green = false) {
  const { paint } = drawing(k),
    cw = w / nx,
    cd = d / nz
  paint(0, 0, w, d, green ? 0x77a779 : 0xba675c, 0.051)
  for (let r = 0; r < nz; r++)
    for (let c = 0; c < nx; c++) {
      const x = (c + 0.5) * cw - w / 2,
        z = (r + 0.5) * cd - d / 2
      paint(x, z, cw * 0.9, cd * 0.92, green ? 0x5d977a : [0x71a593, 0x729aaa, 0x649e86][(c + r) % 3])
      for (const a of [-1, 1]) paint(x + a * cw * 0.39, z, 0.005, cd * 0.8, 0xf0ebe1, 0.064)
      for (const a of [-1, 0, 1]) paint(x, z + a * cd * 0.4, cw * 0.8, 0.005, 0xf0ebe1, 0.065)
      for (const a of [-1, 1])
        paint(x, z + a * cd * 0.32, cw * 0.24, cd * 0.13, green ? 0x8aafa0 : 0xc47c6a, 0.064)
    }
}
export function lintelGate(k: ZoneKit, w: number, d: number, h: number, north = false) {
  const { wall } = drawing(k)
  for (const x of [-0.39, 0.39]) wall(w * x, h * 0.43, 0, w * 0.09, h * 0.79, d * 0.72, 0xc4bfb1)
  wall(0, h - 0.024, 0, w, 0.049, d, north ? 0xd7d3c5 : 0x4a5056)
}
