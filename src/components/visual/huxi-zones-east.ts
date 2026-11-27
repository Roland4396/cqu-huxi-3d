// Survey #99: local x is east, z is south; lengths are hundredths of a
// reference-map pixel count (model units), heights are maquette elevations.
import * as THREE from 'three'
import { landmarkPixels } from './huxi-layout'
import type { ZoneKit } from './huxi-zone-kit'

type Finish = THREE.Material
const quarter = Math.PI / 2

export function buildEast(k: ZoneKit) {
  const { part, m } = k
  const box = (mat: Finish, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) =>
    part('cube', mat, x, y, z, w, h, d, yaw)
  const floor = (mat: Finish, x: number, z: number, w: number, d: number, top = 0.066) =>
    part('cube', mat, x, top - 0.009, z, w, 0.018, d, 0, undefined, false)
  const site = (key: keyof typeof landmarkPixels, draw: () => void) =>
    k.place(key, landmarkPixels[key][0], landmarkPixels[key][1], 0, draw)

  // A recessed sash behind proud jambs and sill courses; the depth survives
  // raking sunlight. Lay out each wing in its own (ridge, cross-ridge) frame.
  function wing(
    x: number,
    z: number,
    len: number,
    depth: number,
    base: number,
    top: number,
    stone: Finish,
    yaw = 0,
    style: 'grid' | 'ribbon' | 'slot' = 'grid',
    rows = 4,
    glass = m.glassDim,
  ) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      h = top - base
    const bar = (mat: Finish, u: number, y: number, v: number, w: number, ht: number, d: number) =>
      box(mat, x + u * c + v * s, y, z - u * s + v * c, w, ht, d, yaw)
    // Each jamb and slab runs through to the opposite facade, as in the
    // physical model. This gives real reveals on BOTH faces with one instance.
    bar(glass, 0, (base + top) / 2, 0, len - 0.027, h - 0.022, depth - 0.022)
    const bays = Math.max(3, Math.round(len / (style === 'slot' ? 0.065 : style === 'grid' ? 0.093 : 0.15)))
    for (let i = 0; i <= bays; i++) {
      const bw =
        i === 0 || i === bays ? 0.03 : style === 'slot' ? (len / bays) * 0.65 : style === 'grid' ? 0.021 : 0.012
      bar(stone, (i / bays - 0.5) * (len - bw), (base + top) / 2, 0, bw, h, depth)
    }
    for (let r = 0; r <= rows; r++) {
      const ht = style === 'ribbon' ? 0.042 : 0.021
      bar(stone, 0, base + ht / 2 + (r / rows) * (h - ht), 0, len, ht, depth + 0.013)
    }
  }

  // Inlaid grass panels flanking the clear ceremonial walk. The narrow bands
  // have independent reservations, so neither blocks the opposite tree row.
  for (const [side, y] of [
    ['north', 624],
    ['south', 650],
  ] as const) {
    k.place(`avenue-parterre-${side}`, 2062, y, 0, () => {
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 0.209
        floor(m.bank, x, 0, 0.197, 0.032, 0.066)
        floor(m.lawn, x, 0, 0.18, 0.024, 0.077)
      }
    })
  }

  site('art', () => {
    // Three offset elbows; the western gallery floats above the lakeside loggia.
    const gallery = (x: number, z: number, l: number, d: number, top: number, yaw = 0) =>
      wing(x, z, l, d, 0.255, top, m.shale, yaw, 'slot', 3)
    gallery(-0.26, 0.07, 0.63, 0.19, 0.59, quarter)
    gallery(-0.055, -0.195, 0.55, 0.16, 0.59)
    gallery(0.593, -0.24, 0.8, 0.19, 0.64, quarter)
    gallery(0.41, -0.575, 0.39, 0.155, 0.64)
    gallery(-0.02, 0.427, 0.79, 0.166, 0.545)
    gallery(0.307, 0.31, 0.35, 0.14, 0.545, quarter)
    for (const [x, z, w, d] of [
      [0.59, -0.24, 0.17, 0.8],
      [0.41, -0.575, 0.38, 0.14],
      [0.07, 0.42, 0.58, 0.15],
    ])
      box(m.vermilion, x, 0.15, z, w, 0.21, d)
    box(m.vermilion, -0.215, 0.237, 0.08, 0.41, 0.059, 0.72)
    box(m.vermilion, -0.05, 0.237, -0.19, 0.55, 0.058, 0.17)
    for (let i = 0; i < 4; i++) box(m.vermilion, -0.343, 0.14, -0.205 + i * 0.185, 0.063, 0.185, 0.078)
    // Two Warren trusses in elevation, with daylight between the chords.
    for (const y of [0.307, 0.472]) {
      const span = 0.77,
        cx = 0.16,
        bays = 7,
        rise = 0.073,
        dx = span / bays
      box(m.vermilion, cx, y, 0.053, span, 0.018, 0.112)
      for (const z of [-0.004, 0.11]) {
        box(m.vermilion, cx, y + rise, z, span, 0.012, 0.011)
        for (let i = 0; i < bays; i++)
          part(
            'cube',
            m.vermilion,
            cx - span / 2 + (i + 0.5) * dx,
            y + rise / 2,
            z,
            Math.hypot(dx, rise),
            0.011,
            0.011,
            0,
            undefined,
            true,
            (i % 2 ? -1 : 1) * Math.atan2(rise, dx),
          )
      }
    }
    // The outer walk follows the diagonal shore to the projecting loggia,
    // then turns along the west wall. Its piles stay local to the bank.
    for (const [ax, az, bx, bz] of [
      [-0.548, -0.177, -0.389, -0.225],
      [-0.389, -0.225, -0.408, 0.151],
    ]) {
      const dx = bx - ax,
        dz = bz - az,
        len = Math.hypot(dx, dz),
        yaw = -Math.atan2(dz, dx)
      box(m.wood, (ax + bx) / 2, 0.125, (az + bz) / 2, len + 0.012, 0.026, 0.078, yaw)
      const nx = (-dz / len) * 0.033,
        nz = (dx / len) * 0.033
      for (let j = 0; j < 4; j++)
        box(m.wood, ax + (j * dx) / 3 + nx, 0.137, az + (j * dz) / 3 + nz, 0.012, 0.152, 0.012)
      box(m.wood, (ax + bx) / 2 + nx, 0.211, (az + bz) / 2 + nz, len, 0.01, 0.01, yaw)
    }
  })

  site('humanities', () => {
    floor(m.path, 0, 0.04, 1.19, 0.78)
    // Tall open ground arcade beneath the four heavier sandstone bars.
    for (const z of [-0.258, 0.341]) {
      for (let i = 0; i < 11; i++) box(m.sandstone, -0.535 + i * 0.107, 0.145, z, 0.036, 0.176, 0.113)
      wing(0, z, 1.14, 0.145, 0.23, 0.612, m.sandstone, 0, 'grid')
    }
    for (const x of [-0.494, 0.494]) {
      for (let i = 0; i < 4; i++) box(m.sandstone, x, 0.145, -0.137 + i * 0.115, 0.096, 0.176, 0.034)
      wing(x, 0.041, 0.455, 0.153, 0.23, 0.612, m.sandstone, quarter)
    }
    // Six separate E–W rooflights; a wider slot above the sunken central aisle.
    for (let i = 0; i < 6; i++) {
      const z = -0.148 + i * 0.07 + (i >= 3 ? 0.028 : 0)
      box(m.sandstone, 0, 0.347, z, 0.86, 0.045, 0.047)
      box(m.steel, 0, 0.375, z, 0.819, 0.014, 0.039)
    }
  })

  // D1 and the two labs belong to the same family of standing-seam gables.
  function schoolBar(x: number, z: number, l: number, d: number, top: number, yaw = 0) {
    wing(x, z, l, d, 0.068, top, m.porcelain, yaw, 'ribbon', 5, m.labLit)
    part('gable', m.blueRoof, x, top + 0.021, z, l + 0.015, 0.044, d + 0.029, yaw)
  }
  site('teaching', () => {
    for (const z of [-0.27, 0.295]) schoolBar(0.17, z, 1.53, 0.169, z < 0 ? 0.552 : 0.521)
    for (const x of [-0.482, 0.853]) schoolBar(x, 0.008, 0.43, 0.138, 0.494, quarter)
    // Plan bearing -18°, NW annex running down to the entrance spine in the SE.
    schoolBar(-0.924, -0.365, 0.914, 0.185, 0.561, (-18 * Math.PI) / 180)
    schoolBar(-0.641, 0.166, 0.42, 0.157, 0.481)
    box(m.labLit, -0.023, 0.306, 0.021, 0.184, 0.47, 0.76)
    part('gable', m.blueRoof, -0.023, 0.574, 0.025, 0.784, 0.071, 0.229, quarter)
    for (const x of [-0.11, 0.065]) box(m.porcelain, x, 0.3, 0.397, 0.021, 0.47, 0.031)
    schoolBar(-0.661, 0.353, 0.227, 0.124, 0.428, quarter)
  })
  for (const [key, w, d, top] of [
    ['firstLab', 0.8, 1.0, 0.543],
    ['secondLab', 0.92, 1.01, 0.512],
  ] as const) {
    site(key, () => {
      for (const x of [-1, 1]) schoolBar(x * (w / 2 - 0.074), 0, d, 0.148, top, quarter)
      for (const sign of [-1, 0, 1])
        schoolBar(0, sign * (d / 2 - 0.071), w - 0.29, 0.142, top - (sign ? 0.004 : 0.063))
    })
  }

  site('administration', () => {
    wing(-0.423, -0.028, 0.72, 0.268, 0.065, 0.625, m.ashlar, quarter, 'slot', 2)
    wing(0.053, -0.238, 0.82, 0.193, 0.065, 0.503, m.ashlar, 0, 'slot', 3)
    wing(0.607, 0.055, 0.71, 0.247, 0.065, 0.365, m.ashlar, quarter, 'slot', 2)
    wing(0.145, 0.45, 0.87, 0.208, 0.065, 0.292, m.ashlar, 0, 'slot', 2)
    box(m.lawn, 0.607, 0.374, 0.032, 0.193, 0.013, 0.54)
    box(m.lawn, -0.421, 0.633, 0.117, 0.201, 0.011, 0.328)
    box(m.labLit, -0.419, 0.328, -0.392, 0.206, 0.501, 0.012)
    // The pool is below its circular stone rim. The two dark water surfaces
    // stop at the timber deck, rather than z-fighting beneath a painted line.
    for (const sign of [-1, 1]) {
      const s = new THREE.Shape()
      s.absarc(0, 0, 0.133, sign > 0 ? 0 : Math.PI, sign > 0 ? Math.PI : 2 * Math.PI, false)
      const pool = k.mesh(new THREE.ShapeGeometry(s, 24).rotateX(-quarter), m.glassDim, 0.071)
      pool.position.set(0.075, 0.071, 0.119 - sign * 0.012)
    }
    const rim = k.mesh(new THREE.TorusGeometry(0.164, 0.014, 4, 40).rotateX(-quarter), m.ashlar, 0.087)
    rim.position.set(0.075, 0.087, 0.119)
    box(m.wood, 0.075, 0.093, 0.119, 0.365, 0.014, 0.034)
  })

  site('information', () => {
    // This measured plinth defines the exact planting envelope. All galleries
    // and coping, including their proud gridwork, are inset from its four edges.
    floor(m.ashlar, 0, 0, 1.39, 0.89)
    for (const x of [-0.554, 0, 0.554])
      wing(x, 0, 0.786, 0.154, 0.073, 0.887, m.porcelain, quarter, 'grid', 8, m.labLit)
    for (const z of [-0.315, 0.315]) {
      wing(-0.277, z, 0.41, 0.155, 0.073, 0.887, m.porcelain, 0, 'grid', 8, m.labLit)
      wing(0.277, z, 0.41, 0.155, z < 0 ? 0.073 : 0.556, 0.887, m.porcelain, 0, 'grid', z < 0 ? 8 : 3, m.labLit)
    }
    // Open rectilinear crown, not a solid white box above the top floor.
    for (const z of [-0.376, 0.376]) {
      box(m.porcelain, 0, 0.96, z, 1.25, 0.022, 0.024)
      for (let i = 0; i <= 12; i++) box(m.porcelain, (i - 6) * 0.101, 0.92, z, 0.02, 0.076, 0.026)
    }
    for (const x of [-0.622, 0.622]) {
      box(m.porcelain, x, 0.96, 0, 0.023, 0.022, 0.768)
      for (let i = -3; i <= 3; i++) box(m.porcelain, x, 0.92, i * 0.097, 0.023, 0.076, 0.02)
    }
    for (const x of [-0.277, 0.277])
      for (let i = 0; i < 5; i++) floor(m.ashlar, x, -0.1 + i * 0.032, 0.349, 0.037, 0.114 - i * 0.009)
  })
}
