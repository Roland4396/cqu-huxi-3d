// Architecture in the local survey frames. Dimensions are miniature units.
// Masonry, metalwork and street furniture use the existing campus instance batches.
import * as THREE from 'three'
import { rectangle, type ZoneKit } from './huxi-zone-kit'
import {
  eastPool,
  eastPosts,
  eastScreens,
  gateBlocks,
  gateIds,
  gatePixels,
  gateSites,
  northPiers,
  type GateId,
} from './huxi-gate-survey'
import type { GateLettering } from './huxi-letterpress'

import { poolLetters, poolType } from './huxi-wordmark'

const steel = 0x98a2a1,
  bronze = 0x453e36
const white = 0xf0ece1,
  cobalt = 0x38588c,
  red = 0xb94032
const frontNorth = Math.PI

export function buildGates(k: ZoneKit, stamp: GateLettering) {
  const { part, m } = k
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, ink: number, casts = true) =>
    part('cube', m.warmStone, x, y, z, w, h, d, 0, ink, casts)
  const floor = (x: number, z: number, w: number, d: number, top: number, ink: number) =>
    box(x, (top + 0.018) / 2, z, w, top - 0.018, d, ink, false)
  // The boundary bevel lies below the road paint. A short sloping threshold
  // joins each carriageway to grade rather than leaving a raised display pad.
  function ramp(x: number, width: number, from: number, to: number, y0: number, y1: number, ink: number) {
    part('cube', m.warmStone, x, (y0 + y1) / 2 - 0.009, (from + to) / 2, width, 0.018, to - from, 0, ink, false, 0, {
      du: 0,
      dy: y1 - y0,
    })
  }
  const pin = (x: number, y: number, z: number, r: number, h: number, ink: number) =>
    part('cylinder', m.warmStone, x, y, z, r, h, r, 0, ink)
  // Shared street furniture is scaled to the lane rather than the full campus.
  function bollard(x: number, z: number, base: number, h: number) {
    pin(x, base + h * 0.09, z, h * 0.26, h * 0.18, cobalt)
    pin(x, base + h * 0.55, z, h * 0.15, h * 0.8, white)
    pin(x, base + h * 0.48, z, h * 0.158, h * 0.22, cobalt)
    pin(x, base + h * 0.89, z, h * 0.154, h * 0.13, cobalt)
  }
  function boom(x: number, z: number, base: number, len: number, h: number, ink = red) {
    box(x, base + h * 0.5, z, h * 0.38, h, h * 0.42, ink)
    box(x, base + h * 0.95, z, h * 0.4, h * 0.11, h * 0.44, bronze)
    box(x + len / 2, base + h * 0.77, z, len, h * 0.16, h * 0.13, white)
    for (let n = 0; n < 4; n++) box(x + (len * (n + 0.56)) / 4, base + h * 0.77, z, len * 0.1, h * 0.163, h * 0.138, red)
  }
  function glazing(x: number, z: number, w: number, d: number, bottom: number, top: number, n: number, ink: number) {
    for (const y of [bottom, top]) box(x, y, z, w + 0.002, 0.007, d + 0.002, ink)
    for (let i = 0; i <= n; i++) box(x + w * (i / n - 0.5), (top + bottom) / 2, z, 0.003, top - bottom, d + 0.0015, ink)
  }
  function stripes(x: number, z: number, w: number, d: number, base: number, count: number) {
    for (let i = 0; i < count; i++)
      box(x + w * ((i + 0.5) / count - 0.5), base + 0.0007, z, (w / count) * 0.49, 0.0014, d, white, false)
  }

  function east() {
    floor(0, 0.035, 2.59, 0.4, 0.052, 0xb6b0a3)
    floor(0, 0.046, 0.803, 0.37, 0.065, 0x565d60)
    ramp(0, 0.8, -0.25, -0.139, 0.045, 0.065, 0x565d60)
    ramp(0, 0.8, 0.231, 0.312, 0.065, 0.025, 0x565d60)
    stripes(0, 0.185, 0.802, 0.047, 0.065, 19)
    for (const u of eastPosts) box(u, 0.109, 0, 0.138, 0.112, 0.182, 0x79848a)
    box(0, 0.744, 0, 2.52, 0.008, 0.18, 0xb6b3a7)
    for (let i = 1; i < 19; i++) box((i * 2.5) / 19 - 1.25, 0.665, 0, 0.003, 0.149, 0.172, 0xa5a49c)

    // Interlocking concrete webs with 13 x 5 clear apertures and no
    // coplanar crossing faces. The Chinese name sits in the open upper slot.
    for (const b of eastScreens) box(b.u, (b.top + b.bottom) / 2, b.v, b.w, b.top - b.bottom, b.d, b.ink)
    for (const u of [-1.03, -0.89, -0.75, -0.6]) box(u, 0.536, 0.022, 0.008, 0.128, 0.009, 0x666461)
    stamp('eastName', -0.856, 0.535, 0.066, 0.565, 0.112)
    stamp('seal', -0.445, 0.533, 0.077, 0.101, 0.101)

    floor(-0.805, 0.095, 0.93, 0.407, 0.079, 0x9eaea8)
    k.water(rectangle(eastPool.w, eastPool.d), eastPool.u, eastPool.v, eastPool.top, eastPool.ink)
    box(-0.802, 0.092, poolType.v + 0.003, 0.912, 0.022, 0.035, 0x4a5554)
    const type = k.mesh(poolLetters(), m.vermilion)
    type.position.set(poolType.u, poolType.base, poolType.v)
    type.castShadow = true

    // Lower terrace, nosing, wood battens and inset bronze lettering.
    floor(0.809, 0.093, 0.86, 0.372, 0.074, 0xa49e90)
    floor(0.829, 0.08, 0.814, 0.331, 0.087, 0xc7bfb0)
    floor(0.837, 0.065, 0.785, 0.29, 0.097, 0xdeceba)
    for (let i = 0; i < 27; i++)
      box(0.857 + i * 0.0103, 0.286, 0.163, 0.0072, 0.377, 0.007, i % 4 === 2 ? 0x795740 : 0x654633)
    stamp('declaration', 0.991, 0.304, 0.168, 0.255, 0.089)
    glazing(0.666, 0.077, 0.292, 0.106, 0.099, 0.389, 5, bronze)
    box(0.666, 0.306, 0.131, 0.292, 0.007, 0.004, bronze)
    box(0.542, 0.225, 0.133, 0.005, 0.037, 0.005, steel)
    box(0.666, 0.392, 0.077, 0.312, 0.012, 0.122, 0x756e60)
    // Narrow ribs under the raked roof follow its leading corner.
    for (let i = 0; i < 15; i++)
      part('cube', m.warmStone, 0.5 + i * 0.045, 0.479, 0.114, 0.01, 0.008, 0.367, 0, 0x685547, true, 0, {
        du: -0.133,
        dy: 0.061,
      })
    box(0, 0.587, 0, 0.803, 0.006, 0.162, 0x655d51)
    for (let i = 0; i < 15; i++) box((i - 7) * 0.055, 0.579, 0, 0.016, 0.014, 0.16, 0x91887b)
    for (const x of [-0.205, 0, 0.205]) for (const z of [-0.095, 0.01, 0.109]) bollard(x, z, 0.065, 0.04)
    for (const x of [-0.391, 0.018]) boom(x, 0.069, 0.065, 0.171, 0.043)
    for (const u of [-1.29, 1.29]) {
      box(u, 0.123, 0.15, 0.014, 0.15, 0.014, 0x4d504e)
      part('cube', m.labLit, u, 0.205, 0.15, 0.034, 0.021, 0.032)
    }
  }
  function historic() {
    for (const [i, b] of gateBlocks.historicGate.entries()) {
      const inner = i === 1 || i === 2,
        { w, v, top } = b,
        count = inner ? 7 : 5
      for (let j = 0; j < 3; j++)
        box(
          0,
          0.0785 + j * 0.019,
          v,
          w + 0.033 - j * 0.011,
          0.019,
          w + 0.032 - j * 0.011,
          [0x4a5052, 0x606464, 0x767872][j],
        )
      const pitch = (top - b.bottom) / count
      for (let j = 0; j < count; j++) {
        const joint = (j % 2 ? 0.18 : -0.18) * w,
          width = w * 0.5 + joint
        box(
          -(w - width) / 2,
          b.bottom + (j + 0.5) * pitch,
          v,
          width - 0.001,
          pitch - 0.0016,
          w,
          j % 3 ? 0x99988f : 0xa09e94,
        )
        box(width / 2, b.bottom + (j + 0.5) * pitch, v, w - width - 0.001, pitch - 0.0016, w, j % 3 ? 0xa09e94 : 0x92948f)
      }
      box(0, top + 0.006, v, w + 0.011, 0.012, w + 0.011, 0x767870)
      for (let j = 0; j < 5; j++) box(w * 0.5, top + 0.022, v + (j - 2) * w * 0.176, 0.012, 0.023, w * 0.1, 0x96958a)
      box(0, top + 0.035, v, w + 0.024, 0.018, w + 0.024, 0x888a81)
      box(0, top + 0.051, v, w + 0.008, 0.014, w + 0.008, 0xaba99c)
      const cap = k.mesh(new THREE.CylinderGeometry(0.48, 0.7, 0.024, 4).rotateY(Math.PI / 4), m.ashlar)
      cap.scale.set(w, 1, w)
      cap.position.set(0, top + 0.07, v)
      cap.castShadow = true
      if (inner) {
        stamp('vertical', w / 2 + 0.0007, 0.262, v, 0.051, 0.187, Math.PI / 2)
        if (i === 2) stamp('signature', w / 2 + 0.0008, 0.193, v + 0.028, 0.012, 0.029, Math.PI / 2)
      }
    }
  }
  function north() {
    floor(-0.124, 0.079, 0.687, 0.114, 0.05, 0x9f9b8e)
    floor(-0.086, 0.082, 0.21, 0.108, 0.056, 0x56616a)
    ramp(-0.086, 0.21, 0.136, 0.222, 0.056, 0.036, 0x56616a)
    // The red paving is a flush surface in the approach, not the vertical
    // face of a raised red platform. Carry the stripes up the same slope.
    ramp(-0.124, 0.686, -0.021, 0.026, 0.024, 0.05, 0x9a9690)
    const paving = (x: number, w: number, offset: number, ink: number) =>
      part('cube', m.warmStone, x, 0.037 + offset, 0.0025, w, 0.001, 0.047, 0, ink, false, 0, { du: 0, dy: 0.026 })
    paving(-0.124, 0.679, 0.0005, 0x955955)
    for (let i = 0; i < 32; i++) paving(-0.453 + ((i + 0.5) * 0.658) / 32, 0.01, 0.0011, white)
    for (const x of northPiers) box(x, 0.054, 0.066, 0.043, 0.008, 0.105, 0x777974)
    // Three genuine slots. Duplicate only the solid ribs below the fascia,
    // leaving the sky visible through both the stone deck and its dark lining.
    for (const b of gateBlocks.northGate.filter((b) => b.bottom === 0.136))
      box(b.u, 0.1345, b.v, b.w, 0.003, b.d, 0x514c45)
    for (let i = 1; i < 22; i++) box(-0.462 + (0.676 * i) / 22, 0.151, 0.0127, 0.0007, 0.025, 0.001, 0xa59d8c)
    stamp('seal', 0.004, 0.151, 0.0118, 0.022, 0.022, frontNorth)
    stamp('lintel', -0.106, 0.151, 0.0118, 0.185, 0.0185, frontNorth)
    stamp('motto', -0.299, 0.097, 0.0794, 0.145, 0.055, frontNorth)
    stamp('vertical', 0.125, 0.233, 0.0129, 0.041, 0.128, frontNorth)
    glazing(0.119, 0.067, 0.12, 0.078, 0.167, 0.298, 7, 0x7b7970)
    for (const y of [0.195, 0.229, 0.264]) box(0.119, y, 0.067, 0.121, 0.0018, 0.0795, 0x626668)
    // Two recessed warm lites at the corner, behind the stone fascia.
    for (const x of [0.068, 0.171]) part('pane', m.labLit, x, 0.248, 0.0278, 0.013, 0.028, 1, Math.PI)
    for (const y of [0.197, 0.232, 0.267]) box(0.125, y, 0.0138, 0.051, 0.0008, 0.0007, 0xa9a295)
    // Low gallery bench with clear passage around it.
    box(0.119, 0.066, 0.043, 0.108, 0.007, 0.014, 0x98968a)
    for (const x of [0.079, 0.155]) box(x, 0.059, 0.043, 0.01, 0.013, 0.012, 0xa19b8d)
    for (const u of [-0.19, -0.077]) boom(u, 0.054, 0.056, 0.047, 0.023)
    for (const u of [-0.135, -0.08, -0.024]) for (const v of [0.018, 0.088]) bollard(u, v, 0.056, 0.014)
    for (const u of [-0.4, 0.185]) {
      pin(u, 0.06, 0.032, 0.012, 0.02, 0xae6848)
      pin(u, 0.071, 0.032, 0.014, 0.005, 0xc2865c)
      part('sphere', m.leaves, u, 0.076, 0.032, 0.012, 0.009, 0.012)
    }
  }
  function smallNorth() {
    floor(-0.044, 0.017, 0.222, 0.084, 0.041, 0xada99d)
    ramp(-0.052, 0.136, 0.059, 0.17, 0.041, 0.036, 0xaaa89c)
    glazing(-0.045, 0.012, 0.178, 0.034, 0.146, 0.182, 8, 0x598d86)
    for (const u of [-0.141, 0.051])
      for (const y of [0.085, 0.119, 0.17]) box(u, y, 0.012, 0.0256, 0.0016, 0.0486, 0x52867f)
    for (const y of [0.136, 0.196])
      for (let j = 0; j < 10; j++) box(-0.141 + j * 0.021, y, -0.0163, 0.0013, 0.014, 0.001, 0x568b82)
    glazing(0.025, 0.017, 0.049, 0.046, 0.044, 0.096, 2, 0x5c6465)
    box(0.025, 0.097, 0.017, 0.055, 0.006, 0.053, 0x505459)
    for (const u of [-0.126, -0.093, -0.06, -0.027])
      part('sphere', m.warmStone, u, 0.048, -0.017, 0.007, 0.007, 0.007, 0x99998f)
  }
  function westOne() {
    floor(0.014, -0.003, 0.433, 0.245, 0.048, 0x8e8980)
    floor(-0.035, 0, 0.235, 0.246, 0.054, 0x61676a)
    stripes(-0.028, 0.089, 0.256, 0.057, 0.054, 12)
    // Running bond, individually projected split faces and a narrow mortar
    // bed. Clip the end stones of alternate courses to the same arris.
    const left = 0.1035,
      width = 0.135,
      bottom = 0.052,
      pitch = 0.009
    for (let j = 0; j < 19; j++) {
      const n = 4,
        unit = width / n,
        shift = (j % 2) * unit * 0.48
      for (let i = -1; i < n; i++) {
        const a = Math.max(0, i * unit + shift),
          b = Math.min(width, (i + 1) * unit + shift)
        if (b - a < 0.003) continue
        const v = 0.002 + ((i + 2 * j + 3) % 3) * 0.0008
        box(
          left + (a + b) / 2,
          bottom + (j + 0.5) * pitch,
          0.047 + v / 2,
          b - a - 0.001,
          pitch - 0.0008,
          v,
          [0xb7a890, 0xc3b59e, 0xb3a38c, 0xbfaf98][(i + 2 * j + 5) % 4],
        )
      }
    }
    stamp('westName', 0.184, 0.143, 0.0518, 0.039, 0.154)
    stamp('signature', 0.151, 0.095, 0.0518, 0.014, 0.038)
    glazing(0.087, -0.066, 0.074, 0.069, 0.052, 0.135, 3, 0x756c60)
    box(0.087, 0.076, -0.066, 0.075, 0.039, 0.071, 0x9c9081)
    box(0.087, 0.118, -0.03, 0.074, 0.003, 0.003, 0x756c60)
    ramp(-0.035, 0.232, -0.205, -0.123, 0.036, 0.054, 0x61676a)
    ramp(-0.035, 0.232, 0.123, 0.157, 0.054, 0.027, 0x61676a)
    for (const x of [-0.235, -0.217, -0.199, -0.181]) box(x, 0.09, -0.001, 0.0028, 0.077, 0.0035, 0x383c39)
    for (const y of [0.068, 0.114]) box(-0.204, y, -0.001, 0.077, 0.004, 0.004, 0x454842)
    for (const u of [-0.143, -0.035]) boom(u, -0.015, 0.054, 0.089, 0.029)
    for (const u of [-0.018, 0.040]) for (const v of [-0.067, 0.045]) bollard(u, v, 0.054, 0.021)
  }
  function westTwo() {
    floor(0, -0.032, 0.266, 0.241, 0.043, 0xb5b0a4)
    for (const u of [-0.117, 0.117]) {
      box(u, 0.102, -0.032, 0.028, 0.008, 0.233, 0x746e65)
      part('gable', m.warmStone, u, 0.113, -0.032, 0.239, 0.015, 0.036, Math.PI / 2, 0x4a433f)
      for (let i = 0; i < 26; i++)
        part('gable', m.warmStone, u, 0.114, -0.148 + i * 0.0092, 0.003, 0.016, 0.038, Math.PI / 2, 0x605953)
    }
    part('cube', m.steel, -0.081, 0.057, 0.07, 0.051, 0.028, 0.069)
    floor(-0.081, 0.07, 0.055, 0.072, 0.046, 0x989b98)
    glazing(-0.081, 0.07, 0.048, 0.067, 0.071, 0.121, 3, steel)
    part('cube', m.steel, -0.081, 0.124, 0.07, 0.055, 0.007, 0.076)
    part('cube', m.steel, -0.081, 0.109, 0.104, 0.048, 0.002, 0.002)
    part('cube', m.steel, -0.105, 0.061, 0.07, 0.002, 0.021, 0.064)
    for (const v of [0.053, 0.083]) part('cube', m.steel, -0.105, 0.095, v, 0.002, 0.045, 0.002)
    ramp(0, 0.194, -0.2, -0.1525, 0.036, 0.043, 0xb5b0a4)
    ramp(0, 0.194, 0.0885, 0.126, 0.043, 0.024, 0xb5b0a4)
    boom(-0.062, -0.025, 0.043, 0.154, 0.029, 0xe4b34e)
    box(0.083, 0.066, 0.077, 0.03, 0.042, 0.002, cobalt)
    stamp('notice', 0.083, 0.066, 0.0784, 0.026, 0.024)
  }
  function westThree() {
    floor(0.13, -0.033, 0.108, 0.174, 0.045, 0x8f908b)
    floor(-0.124, -0.033, 0.053, 0.174, 0.045, 0x8f908b)
    floor(-0.01, -0.038, 0.2, 0.154, 0.0375, 0x535e63)
    for (let j = 0; j < 11; j++) {
      const left = 0.0875,
        unit = 0.091 / 4,
        off = ((j % 2) * unit) / 2
      for (let i = -1; i < 4; i++) {
        const a = Math.max(0, i * unit + off),
          b = Math.min(0.091, (i + 1) * unit + off)
        if (b > a)
          box(left + (a + b) / 2, 0.052 + j * 0.007, 0.0358, b - a - 0.0008, 0.0064, 0.001, j % 3 ? 0x9d9e99 : 0x949590)
      }
    }
    part('cube', m.glassDim, 0.119, 0.099, 0.037, 0.039, 0.035, 0.002)
    glazing(0.119, 0.037, 0.039, 0.003, 0.081, 0.117, 2, 0x545b5d)
    part('cube', m.glassDim, 0.0869, 0.095, -0.025, 0.002, 0.046, 0.046)
    floor(-0.116, -0.025, 0.036, 0.085, 0.06, 0x7b8b60)
    for (const v of [-0.045, -0.02, 0.005]) part('sphere', m.leaves, -0.116, 0.062, v, 0.012, 0.009, 0.013)
    ramp(-0.01, 0.2, -0.188, -0.115, 0.036, 0.0375, 0x535e63)
    ramp(-0.01, 0.2, 0.039, 0.059, 0.0375, 0.021, 0x535e63)
    for (const x of [-0.089, 0.004]) boom(x, 0.015, 0.0375, 0.081, 0.032)
    for (const x of [-0.01, 0.067]) bollard(x, 0.033, 0.0375, 0.025)
  }
  const details: Partial<Record<GateId, () => void>> = {
    eastGate: east,
    historicGate: historic,
    northGate: north,
    northSmallGate: smallNorth,
    north2Gate: () => {
      floor(0, 0.036, 0.241, 0.072, 0.035, 0xa8a397)
      for (let j = 0; j < 17; j++) box((j - 8) * 0.01, 0.071, 0.0274, 0.0014, 0.073, 0.0015, 0x536570)
      box(0, 0.071, 0.026, 0.002, 0.075, 0.002, 0x465867)
      for (const x of [-0.007, 0.007]) box(x, 0.071, 0.025, 0.0016, 0.012, 0.002, steel)
    },
    west1Gate: westOne,
    west2Gate: westTwo,
    west3Gate: westThree,
  }
  for (const id of gateIds) {
    const { placed, yaw } = gateSites[id],
      [x, z] = gatePixels[id]
    k.place(placed, x, z, -yaw, () => {
      // Ashlar is laid in separate courses instead of on a coplanar solid core.
      if (id !== 'historicGate')
        for (const b of gateBlocks[id])
          part(
            'cube',
            m[b.material],
            b.u,
            (b.bottom + b.top) / 2,
            b.v,
            b.w,
            b.top - b.bottom,
            b.d,
            0,
            b.material === 'warmStone' ? b.ink : undefined,
            true,
            0,
            b.rake,
          )
      details[id]?.()
    })
  }
}
