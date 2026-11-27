import * as THREE from 'three'
import { landmarks, mapPoint } from './huxi-layout'

type Materials = Record<string, THREE.Material>
type Builder = {
  materials: Materials
  box: (
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry?: number,
  ) => void
  mesh: (g: THREE.BufferGeometry, m: THREE.Material, y?: number) => THREE.Mesh
  groundBox: Builder['box']
  receiveInstance: (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number,
    sx?: number, sy?: number, sz?: number, ry?: number) => void
  placed: (
    name: string,
    local: number[],
    target: { x: number; z: number },
    sx: number,
    sy: number,
    rotation: number,
    create: () => void,
  ) => void
}

/** Original low-poly details; plan positions + CQU's 2023 exterior/aerial photos.
 * Court group is abbreviated, never an exact current facility count.
 */
export function buildAmenities({ materials: m, box, groundBox, receiveInstance, mesh, placed }: Builder) {
  const rings = new Map<string, THREE.TorusGeometry>()
  function circle(x: number, y: number, z: number, r: number, material: THREE.Material, tube = 0.006) {
    const key = `${r}/${tube}`
    let geometry = rings.get(key)
    if (!geometry) {
      geometry = new THREE.TorusGeometry(r, tube, 3, 28)
      geometry.rotateX(-Math.PI / 2)
      rings.set(key, geometry)
    }
    // Bake the painted circles with the other static linework. Different
    // radii no longer require separate instanced draws.
    mesh(geometry, material).position.set(x, y, z)
  }
  function court(
    x: number,
    z: number,
    w: number,
    d: number,
    kind: 'tennis' | 'basketball' | 'football' | 'badminton',
  ) {
    const surface = kind === 'football' ? m.field : m.courtBlue
    groundBox(m.courtSurround, x, 0.047, z, w, 0.021, d)
    groundBox(surface, x, 0.062, z, w * 0.84, 0.012, d * 0.87)
    const left = x - w * 0.39,
      right = x + w * 0.39
    const north = z - d * 0.405,
      south = z + d * 0.405
    for (const bx of [left, right]) groundBox(m.white, bx, 0.071, z, 0.005, 0.004, d * 0.81)
    for (const bz of [north, south, z]) groundBox(m.white, x, 0.071, bz, w * 0.78, 0.004, 0.005)
    if (kind === 'basketball' || kind === 'football') {
      circle(x, 0.075, z, w * 0.12, m.white, 0.003)
      for (const bz of [north + d * 0.11, south - d * 0.11]) {
        groundBox(m.white, x, 0.073, bz, w * 0.35, 0.004, 0.004)
        for (const bx of [x - w * 0.175, x + w * 0.175])
          groundBox(m.white, bx, 0.073, bz + (bz < z ? -1 : 1) * d * 0.052, 0.004, 0.004, d * 0.11)
      }
      for (const bz of [north - 0.018, south + 0.018]) {
        for (const bx of kind === 'football' ? [x - w * 0.14, x + w * 0.14] : [x])
          box(m.steel, bx, 0.106, bz, 0.008, 0.07, 0.008)
        box(m.white, x, 0.145, bz, w * (kind === 'football' ? 0.3 : 0.16), 0.032, 0.009)
      }
    } else {
      for (const bx of [left, right]) box(m.steel, bx, 0.115, z, 0.006, 0.085, 0.006)
      box(m.dark, x, 0.118, z, w * 0.8, 0.046, 0.006)
      for (const bz of [z - d * 0.14, z + d * 0.14]) groundBox(m.white, x, 0.073, bz, w * 0.78, 0.003, 0.004)
    }
  }
  placed('meiyuan-courts', [0, 0], landmarks.courts, 1, 1, 0, () => {
    // West of the athletics oval: north tennis row, basketball courts, and a
    // southern badminton/table-tennis area. Teal + blue follows the aerial photo.
    groundBox(m.path, 0.025, 0.023, -0.05, 1.68, 0.024, 1.92)
    for (let i = 0; i < 5; i++) court(-0.62 + i * 0.225, -0.79, 0.195, 0.32, 'tennis')
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 5; col++) court(-0.62 + col * 0.225, -0.4 + row * 0.36, 0.195, 0.31, 'basketball')
    for (const z of [-0.572, 0.535]) court(0.785, z, 0.336, 0.704, 'football')
    const courtPlaza = mesh(new THREE.CylinderGeometry(0.138, 0.145, 0.025, 32), m.bank)
    courtPlaza.position.set(0.785, 0.055, -0.017)
    circle(0.785, 0.07, -0.017, 0.102, m.roof, 0.004)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      groundBox(m.roof, 0.785 + Math.cos(a) * 0.08, 0.071, -0.017 - Math.sin(a) * 0.08, 0.104, 0.004, 0.005, a)
    }
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 3; col++) court(-0.56 + col * 0.26, 0.39 + row * 0.25, 0.2, 0.2, 'badminton')
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 2; col++) {
        const x = 0.25 + col * 0.13,
          z = 0.29 + row * 0.12
        box(m.dark, x, 0.076, z, 0.012, 0.075, 0.045)
        box(m.courtBlue, x, 0.116, z, 0.078, 0.012, 0.043)
        box(m.white, x, 0.133, z, 0.004, 0.025, 0.043)
      }
    // Open wire fences: repeated uprights and fine rails, not opaque walls.
    for (const z of [-0.98, 0.85]) {
      for (let i = 0; i <= 13; i++) box(m.dark, -0.76 + i * 0.123, 0.14, z, 0.009, 0.24, 0.009)
      for (const y of [0.1, 0.21]) box(m.steel, 0.04, y, z, 1.61, 0.006, 0.006)
    }
  })

  // The stadium's lightweight spectator canopy and four floodlight masts.
  placed('track-furniture', [0, 0], landmarks.track, 1, 1, 0, () => {
    for (const z of [-0.89, 0.89])
      for (const x of [-0.6, 0.6]) {
        box(m.steel, x, 0.55, z, 0.022, 0.98, 0.022)
        box(m.dark, x, 1.05, z, 0.18, 0.036, 0.025)
        for (let i = 0; i < 3; i++) box(m.white, x - 0.065 + i * 0.065, 1.049, z - 0.016, 0.042, 0.027, 0.012)
      }
    box(m.ashlar, 0, 0.143, -1.052, 0.928, 0.183, 0.123)
    box(m.blueRoof, 0, 0.242, -1.052, 0.965, 0.021, 0.149)
    for (let bay = 0; bay < 8; bay++) box(m.glassDim, -0.39 + bay * 0.113, 0.157, -0.988, 0.078, 0.074, 0.008)
    const canopy = new THREE.ConeGeometry(0.12, 0.07, 4)
    for (let i = 0; i < 5; i++) {
      const z = -0.27 + i * 0.135
      box(m.steel, -0.6, 0.18, z, 0.012, 0.3, 0.012)
      box(m.steel, -0.76, 0.18, z, 0.012, 0.3, 0.012)
      receiveInstance(canopy, m.white, -0.68, 0.354, z, 1, 1, 0.69, Math.PI / 4)
    }
  })

  // Paving joints and the copper-like history strip at the historic replica gate plaza (not the east entrance).
  placed('historic-gate-paving', [0, 0], landmarks.historicGate, 1, 1, 0, () => {
    groundBox(m.path, -0.118, 0.058, -0.147, 0.83, 0.016, 0.451)
    for (let i = 0; i < 7; i++) groundBox(m.roof, -0.118, 0.068, -0.345 + i * 0.065, 0.81, 0.003, 0.006)
    // Waterfront steps rise back towards the axis. Each darker nosing
    // follows a genuine half-disc, rather than striping an entire cylinder.
    for (let i = 0; i < 5; i++) {
      const r = 0.215 - i * 0.024
      const shape = new THREE.Shape()
      shape.absarc(0, 0, r, Math.PI / 2, Math.PI * 1.5, false)
      shape.closePath()
      const step = mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.018, curveSegments: 24, bevelEnabled: false }).rotateX(
          -Math.PI / 2,
        ),
        i % 2 ? m.roof : m.bank,
      )
      step.position.set(-0.37, 0.096 + i * 0.017, -0.147)
    }
    groundBox(m.bank, -0.211, 0.078, -0.201, 0.185, 0.022, 0.185)
    groundBox(m.lawn, -0.211, 0.092, -0.201, 0.158, 0.008, 0.158)
    for (let i = 0; i < 8; i++) box(m.white, -0.287 + i * 0.032, 0.21, -0.366, 0.009, 0.285, 0.009)
  })

  placed('yunhu-fountain', [0, 0], mapPoint([1793, 636]), 1, 1, 0, () => {
    circle(0, 0.103, 0, 0.098, m.steel, 0.007)
    const jet = new THREE.ConeGeometry(1, 1, 7)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        h = 0.043 + 0.014 * (i % 2)
      receiveInstance(jet, m.white, 0.091 * Math.cos(a), 0.098 + h / 2, 0.091 * Math.sin(a), 0.0055, h, 0.0055)
    }
    receiveInstance(jet, m.white, 0, 0.188, 0, 0.011, 0.18, 0.011)
  })

  placed('library-pergola', [0, 0], mapPoint([1750, 747]), 1, 1, 0, () => {
    for (let i = 0; i < 3; i++) groundBox(m.wood, 0, 0.104 + i * 0.016, -0.065 + i * 0.05, 0.706, 0.029, 0.092)
    for (const z of [-0.035, 0.115]) {
      for (const x of [-0.275, -0.09, 0.09, 0.275]) box(m.wood, x, 0.218, z, 0.018, 0.19, 0.018)
      box(m.wood, 0, 0.322, z, 0.647, 0.026, 0.024)
    }
    for (let i = 0; i < 17; i++) box(m.wood, -0.312 + i * 0.039, 0.344, 0.04, 0.015, 0.021, 0.213)
  })
}
