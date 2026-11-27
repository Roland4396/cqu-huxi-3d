import * as THREE from 'three'
import { bridgePixels, mapPoint } from './huxi-layout'
import {
  compounds,
  courtMatrix,
  dorm,
  dormWindows,
  drawing,
  lintelGate,
  runningTrack,
  type ZoneKit,
} from './huxi-zone-kit'

type Point = [number, number]
const tau = 2 * Math.PI

/** A wall between two points, including its outward-facing waffle grid. Building
 * the walls around courts (rather than painting holes on a solid roof) keeps
 * the stepped silhouettes and real self-shadow visible in overhead views. */
function wallRun(
  k: ZoneKit,
  a: Point,
  b: Point,
  depth: number,
  top: number,
  base = 0.055,
  grass = false,
  color = 0xeceff2,
  roofColor = 0xe5e5db,
  dense = false,
  rooms = false,
) {
  const { wall } = drawing(k)
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    len = Math.hypot(dx, dz)
  const cx = (a[0] + b[0]) / 2,
    cz = (a[1] + b[1]) / 2,
    yaw = -Math.atan2(dz, dx)
  const nx = dz / len,
    nz = -dx / len,
    h = top - base
  wall(cx, base + h / 2, cz, len + 0.012, h, depth, color, yaw)
  for (const sign of [-1, 1]) {
    const x = cx + sign * nx * depth * 0.506,
      z = cz + sign * nz * depth * 0.506
    const n = Math.max(2, Math.ceil(len / (dense ? 0.07 : 0.095)))
    if (rooms)
      dormWindows(
        k,
        x + sign * nx * 0.003,
        z + sign * nz * 0.003,
        len,
        base,
        h,
        5,
        n,
        yaw + (sign > 0 ? Math.PI : 0),
      )
    else k.part('cube', k.m.labLit, x, base + h * 0.5, z, len * 0.96, h * 0.88, 0.004, yaw)
    for (let i = 0; i <= n; i++)
      wall(
        x + (i / n - 0.5) * dx + sign * nx * 0.004,
        base + h / 2,
        z + (i / n - 0.5) * dz + sign * nz * 0.004,
        0.014,
        h,
        0.011,
        color,
        yaw,
      )
    for (let j = 1; j < (dense ? 8 : 5); j++)
      wall(
        x + sign * nx * 0.005,
        base + (h * j) / (dense ? 8 : 5),
        z + sign * nz * 0.005,
        len,
        0.014,
        0.015,
        color,
        yaw,
      )
  }
  wall(cx, top + 0.008, cz, len + 0.021, 0.024, depth + 0.017, roofColor, yaw)
  if (grass) wall(cx, top + 0.023, cz, len - 0.022, 0.009, depth * 0.73, 0x7e9e56, yaw)
}

function engineering(k: ZoneKit, w: number, d: number, h: number) {
  const { wall } = drawing(k)
  for (let j = 0; j < 3; j++)
    wall(-w * 0.4 + j * 0.025, 0.095 + j * 0.044, 0, 0.26, 0.1, d * (0.78 - j * 0.06), 0xf2f1e7)
  // Four open C wings radiate from a raised, hollow, five-sided lantern.
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2,
      c = Math.cos(angle),
      s = Math.sin(angle)
    const p = (r: number, t: number): Point => [(r * c - t * s) * w, (r * s + t * c) * d]
    const outline = [p(0.22, -0.153), p(0.448, -0.153), p(0.448, 0.153), p(0.22, 0.153)]
    const top = i === 2 ? 0.54 : 0.63
    for (let j = 1; j < outline.length; j++) wallRun(k, outline[j - 1], outline[j], 0.097, top, 0.066, true)
    const inner = p(0.194, 0)
    wall(inner[0], 0.39, inner[1], w * 0.11, 0.096, 0.076, 0xeceff2, -angle)
    if (i <= 1) {
      const [x, z] = p(0.448, 0),
        yaw = Math.PI / 2 - angle
      const outX = x + c * 0.055,
        outZ = z + s * 0.055
      for (const t of [-1, 1])
        wall(outX - t * s * 0.115, 0.26, outZ + t * c * 0.115, 0.037, 0.36, 0.065, 0xc84630, yaw)
      wall(outX, 0.445, outZ, 0.264, 0.043, 0.065, 0xc84630, yaw)
    }
  }
  const ring = Array.from(
    { length: 5 },
    (_, i): Point => [0.235 * Math.cos((i * tau) / 5), 0.235 * Math.sin((i * tau) / 5)],
  )
  for (let i = 0; i < 5; i++) {
    const a = ring[i],
      b = ring[(i + 1) % 5],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      yaw = -Math.atan2(dz, dx)
    const len = Math.hypot(dx, dz),
      x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2
    k.part('cube', k.m.dormLit, x, h / 2, z, len + 0.02, h - 0.055, 0.061, yaw)
    for (let j = 0; j < 9; j++)
      wall(
        a[0] + (dx * j) / 9 + (dz / len) * 0.035,
        h / 2,
        a[1] + (dz * j) / 9 - (dx / len) * 0.035,
        0.016,
        h,
        0.026,
        0x7c362e,
        yaw,
      )
    wall(x, h, z, len + 0.022, 0.025, 0.09, 0xc8baaa, yaw)
  }
}

function energy(k: ZoneKit, w: number, d: number, h: number) {
  const { wall } = drawing(k)
  const p = (x: number, z: number): Point => [w * x, d * z]
  const ring = [p(-0.47, -0.39), p(0.42, -0.46), p(0.45, 0.34), p(-0.37, 0.43)]
  for (let i = 0; i < 4; i++) {
    const voidSide = i === 2
    wallRun(k, ring[i], ring[(i + 1) % 4], 0.114, h, voidSide ? 0.34 : 0.055, false, 0xeceff2, 0xd6d8d7, true)
  }
  wallRun(k, p(-0.42, -0.01), p(0.44, -0.09), 0.089, h - 0.06)
  // A recessed glass wall terminates the actual three-storey south portico.
  k.part('cube', k.m.labLit, 0, 0.19, d * 0.3, w * 0.74, 0.29, 0.026, 0.1)
  for (const x of [-w * 0.24, w * 0.18])
    for (const sign of [-1, 1]) {
      const beam = k.mesh(new THREE.BoxGeometry(0.026, 0.34, 0.035), k.m.white)
      beam.position.set(x + sign * 0.052, 0.192, d * 0.39)
      beam.rotation.z = -sign * 0.33
      beam.castShadow = true
    }
  for (const z of [-0.12, 0.12]) wall(w * 0.51, 0.51, z, 0.061, 0.37, 0.038, 0xc84630)
  wall(w * 0.51, 0.69, 0, 0.076, 0.04, 0.275, 0xc84630)
}

function science(k: ZoneKit, w: number, d: number, h: number) {
  const { wall, facade } = drawing(k)
  for (let i = 0; i < 4; i++) {
    const x = w * (i * 0.231 - 0.347),
      z = i % 2 ? d * 0.09 : -d * 0.1,
      top = h - i * 0.052
    for (const zz of [-0.3, 0.3]) k.part('cylinder', k.m.white, x, 0.16, z + zz * d, 0.048, 0.23, 0.048)
    facade(x, z, w * 0.155, d * 0.74, top - 0.2, 0x8e949a, 4, 0.2)
    wall(x, top + 0.009, z, w * 0.17, 0.033, d * 0.77, 0xbdb8ae)
    for (let j = 0; j < 5; j++) wall(x, top - 0.07 - j * 0.058, z, w * 0.174, 0.013, d * 0.68, 0xa3a8ae)
    if (i < 3) {
      const xx = x + w * 0.12,
        zz = z + d * (i % 2 ? 0.26 : -0.26)
      k.part('cube', k.m.labLit, xx, top - 0.16, zz, w * 0.21, 0.071, 0.102)
      wall(xx, top - 0.12, zz, w * 0.21, 0.014, 0.116, 0xa3a8ae)
    } else {
      k.part('cube', k.m.labLit, x + w * 0.079, top - 0.134, z, 0.018, 0.196, d * 0.68)
      for (let bay = -3; bay <= 3; bay++)
        wall(x + w * 0.085, top - 0.134, z + bay * d * 0.09, 0.015, 0.202, 0.012, 0xa3a8ae)
    }
  }
  k.part('cylinder', k.m.bank, w * 0.28, 0.056, d * 0.66, 0.235, 0.025, 0.235, 0, undefined, false)
  for (let j = 0; j < 7; j++)
    wall(w * 0.27, 0.075 + j * 0.023, d * 0.62 - j * 0.032, 0.44, 0.036, 0.055, 0x555b60)
}

function theater(k: ZoneKit) {
  const { m, part } = k
  const round = (
    x: number,
    z: number,
    rx: number,
    rz: number,
    y: number,
    h: number,
    material: THREE.Material,
  ) => {
    const shell = k.mesh(new THREE.CylinderGeometry(1, 1, h, 36), material, y)
    shell.scale.set(rx, 1, rz)
    shell.position.x = x
    shell.position.z = z
    shell.castShadow = true
  }
  // SW Red Keep: column arcade, four bands of deep, oblique window reveals
  // and a separate slit-window crown. The light stage box rises inside the rim.
  const cx = -0.33,
    cz = 0.265,
    rx = 0.345,
    rz = 0.382
  round(cx, cz, rx * 0.94, rz * 0.94, 0.145, 0.2, m.glassDim)
  round(cx, cz, rx, rz, 0.466, 0.52, m.terracotta)
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20,
      sx = Math.sin(a),
      sz = Math.cos(a)
    part('cylinder', m.terracotta, cx + sx * rx * 0.96, 0.137, cz + sz * rz * 0.96, 0.021, 0.185, 0.021)
    const x = cx + sx * rx,
      z = cz + sz * rz,
      yaw = Math.atan2(sx / rx, sz / rz)
    for (let j = 0; j < 4; j++) {
      const shape = new THREE.Shape([
        new THREE.Vector2(-0.035, -0.025),
        new THREE.Vector2(0.034, -0.025),
        new THREE.Vector2(0.034, 0.032),
        new THREE.Vector2(-0.012, 0.032),
      ])
      const slot = k.mesh(new THREE.ShapeGeometry(shape), m.glassDim, 0.269 + j * 0.093)
      slot.position.x = x
      slot.position.z = z
      slot.rotation.y = yaw
      part('cube', m.terracotta, x + sx * 0.004, 0.238 + j * 0.093, z + sz * 0.004, 0.077, 0.013, 0.023, yaw)
    }
    if (i % 3 !== 0) part('cube', m.dark, x, 0.677, z, 0.012, 0.05, 0.009, yaw)
  }
  part('cube', m.cream, cx, 0.72, cz, 0.36, 0.095, 0.39, -0.12)
  // NE hall: pointed lens, not a miniature copy of the circular theater.
  const lens = new THREE.Shape()
  lens.moveTo(-0.42, 0)
  lens.quadraticCurveTo(0, 0.365, 0.42, 0)
  lens.quadraticCurveTo(0, -0.365, -0.42, 0)
  const hall = k.mesh(
    new THREE.ExtrudeGeometry(lens, { depth: 0.39, curveSegments: 22, bevelEnabled: false }).rotateX(
      -Math.PI / 2,
    ),
    m.terracotta,
    0.067,
  )
  hall.position.x = 0.31
  hall.position.z = -0.335
  hall.castShadow = true
  part('cube', m.glassDim, 0.31, 0.464, -0.335, 0.39, 0.026, 0.086)
  part('cube', m.glassDim, 0, 0.22, -0.025, 0.44, 0.29, 0.14, 0.67)
  part('cube', m.cream, 0, 0.38, -0.025, 0.45, 0.03, 0.16, 0.67)
  const pool = new THREE.Shape()
  pool.moveTo(-0.3, 0)
  pool.bezierCurveTo(-0.3, 0.31, 0.3, 0.31, 0.3, 0)
  pool.quadraticCurveTo(0, -0.08, -0.3, 0)
  k.water(pool, -0.28, -0.27, 0.064, 0x27685b)
  for (let i = 0; i < 4; i++)
    round(cx, cz - 0.02, 0.38 + i * 0.019, 0.43 + i * 0.016, 0.085 - i * 0.011, 0.027, m.bank)
}

// Shallow planted banks parallel to the river. Paths and planting sample the
// same profile as the mesh, rather than floating at the crest's elevation.
const banks = [
  [1762, 875, 0.54, 0.17, -12, 0.065],
  [1853, 817, 0.67, 0.145, -39, 0.085],
  [1939, 767, 0.38, 0.105, -28, 0.06],
  [1898, 886, 0.65, 0.2, -46, 0.092],
].map(([px, py, a, b, angle, h]) => ({
  ...mapPoint([px, py]),
  a,
  b,
  h,
  cos: Math.cos((angle * Math.PI) / 180),
  sin: Math.sin((angle * Math.PI) / 180),
}))

export function wetlandRise(x: number, z: number) {
  let height = 0
  for (const bank of banks) {
    const dx = x - bank.x,
      dz = z - bank.z
    if (Math.abs(dx) > bank.a || Math.abs(dz) > bank.a) continue
    const u = (dx * bank.cos + dz * bank.sin) / bank.a,
      v = (dz * bank.cos - dx * bank.sin) / bank.b
    height = Math.max(height, bank.h * Math.max(0, 1 - u * u - v * v) ** 2)
  }
  return height
}
function wetland(k: ZoneKit) {
  for (const bank of banks) {
    // Concentric courses, with enough subdivisions to carry the path grade.
    const pos: number[] = [bank.x, 0.033 + bank.h, bank.z],
      indices: number[] = []
    for (let row = 1; row <= 5; row++)
      for (let col = 0; col < 28; col++) {
        const angle = (col * tau) / 28,
          u = (Math.cos(angle) * bank.a * row) / 5,
          v = (Math.sin(angle) * bank.b * row) / 5
        const x = bank.x + u * bank.cos - v * bank.sin,
          z = bank.z + u * bank.sin + v * bank.cos
        pos.push(x, 0.033 + wetlandRise(x, z), z)
        const a = 1 + (row - 1) * 28 + col,
          b = 1 + (row - 1) * 28 + ((col + 1) % 28)
        if (row === 1) indices.push(0, b, a)
        else indices.push(a - 28, b, a, a - 28, b - 28, b)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    k.mesh(g, k.m.lawn)
  }
}

export function buildSouth(k: ZoneKit) {
  wetland(k)
  const { m, part } = k,
    { wall, facade } = drawing(k)
  compounds(
    k,
    [
      'training',
      'science',
      'energy',
      'engineering',
      'gate',
      'track',
      'courts',
      'heCanteen',
      'he',
      'ju',
      'study',
      'theater',
      'shells',
      'canteen3',
      'lan',
    ],
    ([kind, px], w, d, h) => {
      switch (kind) {
        case 'gate':
          lintelGate(k, w, d, h)
          break
        case 'track':
          runningTrack(k, w, d)
          break
        case 'courts':
          courtMatrix(k, w, d, px === 1089 ? 5 : 1, px === 1089 ? 3 : 5)
          break
        case 'he':
        case 'lan':
          dorm(k, kind, w, d, h)
          break
        case 'engineering':
          engineering(k, w, d, h)
          break
        case 'science':
          science(k, w, d, h)
          break
        case 'energy':
          energy(k, w, d, h)
          break
        case 'theater':
          theater(k)
          break
        case 'shells':
          for (const [x, rx, rz, height] of [
            [-0.17, 0.166, 0.238, 0.237],
            [0.155, 0.198, 0.26, h - 0.06],
          ]) {
            const shell = k.mesh(new THREE.SphereGeometry(1, 24, 10, 0, tau, 0, Math.PI / 2), m.shell, 0.107)
            shell.position.x = x
            shell.scale.set(rx, height, rz)
            shell.castShadow = true
            part('cube', m.glassDim, x, 0.083, 0, rx * 1.46, 0.073, rz * 1.43)
          }
          break
        case 'training':
          for (let i = 0; i < 4; i++) {
            const z = (i - 1.5) * d * 0.247,
              top = h - i * 0.021
            facade(0, z, w * (1 - i * 0.045), d * 0.185, top - 0.05, 0xc5c6bf, 2)
            wall(0, top + 0.015, z, w * (1 - i * 0.045) + 0.014, 0.036, d * 0.2, 0xdfddd6)
            for (let j = 0; j < 6; j++)
              wall((j - 2.5) * w * 0.148, top + 0.043, z, 0.03, 0.021, d * 0.14, 0x99afb2)
          }
          break
        case 'ju':
          for (const sign of [-1, 1]) {
            const x = sign * w * 0.33
            wallRun(
              k,
              [x, -d * 0.44],
              [x, d * 0.44],
              w * 0.255,
              h,
              0.07,
              false,
              0xcfc8ba,
              0xa8a49b,
              false,
              true,
            )
            wallRun(
              k,
              [x, sign * d * 0.41],
              [0, sign * d * 0.41],
              0.092,
              h - 0.07,
              0.07,
              false,
              0xcfc8ba,
              0xa8a49b,
              false,
              true,
            )
          }
          break
        case 'canteen3':
        case 'heCanteen':
          facade(0, 0, w, d, h - 0.07, kind === 'canteen3' ? 0xc5bba7 : 0xe9e7dd, 3, 0.05, m.dormLit)
          wall(0, h - 0.008, 0, w + 0.021, 0.04, d + 0.02, kind === 'canteen3' ? 0x4e4845 : 0xf0ede6)
          wall(w * 0.17, h + 0.026, -d * 0.15, w * 0.24, 0.04, d * 0.21, 0xd4d4cc)
          break
        case 'study': {
          const bar = (x: number, z: number, bw: number, bd: number) => {
            part('cube', m.cream, x, h / 2, z, bw, h, bd)
            part('cube', m.roof, x, h + 0.006, z, bw + 0.006, 0.015, bd + 0.006)
          }
          // Unbuilt plots are intentionally quiet: unglazed, unlabelled plaster.
          for (const x of [-w * 0.4, w * 0.4]) bar(x, 0, w * 0.2, d)
          bar(0, -d * 0.4, w * 0.62, d * 0.2)
          if (px > 1900) bar(0, d * 0.4, w * 0.62, d * 0.2)
          if (px === 2121) bar(0, 0, w * 0.62, d * 0.16)
          break
        }
      }
    },
    (mass) => mass[2] > 650,
  )

  for (const [px, py, width, length, bearing] of bridgePixels) {
    k.place(`river-bridge:${px}`, px, py, bearing, () => {
      const w = width / 100,
        l = length / 100,
        material = px === 2010 ? m.roof : m.wood
      part('cube', material, 0, 0.11, 0, l, 0.058, w)
      for (const sign of [-1, 1]) {
        part('cube', px === 2010 ? m.ashlar : material, 0, 0.178, sign * w * 0.46, l, 0.018, 0.011)
        for (let i = 0; i < 6; i++)
          part('cube', material, (i / 5 - 0.5) * l, 0.152, sign * w * 0.46, 0.016, 0.072, 0.016)
      }
    })
  }
}
