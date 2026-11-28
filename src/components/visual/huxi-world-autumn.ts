import { createHuxiSurfaceSampler, type HuxiSurfaceSampler } from './huxi-surface-sampler'
// TRUE Golden Ginkgo Autumn Botanical Diorama World for CQU Huxi (owned by huxi-autumn-sculptor).
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  hash,
  makeSoftBeamMaterial,
  sampleHuxiAvenueLamps,
  scalePoly,
  type HuxiWorldContext,
  type HuxiWorldHandle,
} from './huxi-world-shared'
import {
  huxiJinLake,
  huxiLake,
  huxiParks,
  huxiPerimeter,
  huxiRiver,
} from './huxi-world-contours'
import {
  asWorld,
  fitnessTrailPixels,
  gardenPathPixels,
  landmarks,
  mapPoint,
  roadPixels,
} from './huxi-layout'
import { distanceToLine, insidePolygon } from './huxi-clearance'
import { wetlandRise } from './huxi-zones-south'

const TAU = Math.PI * 2
const UP = new THREE.Vector3(0, 1, 0)

// Surveyed 15 iconic Huxi Ginkgo spots (mirrors huxi-campus.ts) so every one becomes a specimen Golden Ginkgo.
const ICONIC_GINKGO_WORLD = [
  [1633, 562],
  [1576, 569],
  [1568, 586],
  [1561, 605],
  [1557, 624],
  [1606, 707],
  [1613, 740],
  [1625, 771],
  [1629, 804],
  [1659, 871],
  [1677, 883],
  [1704, 886],
  [2037, 606],
  [2062, 606],
  [2087, 606],
].map((p) => mapPoint(p))

/** Convert geometry to non-indexed vertex-colored mesh ready for clean mergeGeometries(). */
function colorizeGeo(
  raw: THREE.BufferGeometry,
  colorOrFn: number | ((x: number, y: number, z: number, ny: number, out: THREE.Color) => void),
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  raw.dispose()
  if (g.hasAttribute('uv')) g.deleteAttribute('uv')
  if (!g.hasAttribute('normal')) g.computeVertexNormals()
  const pos = g.attributes.position
  const norm = g.attributes.normal
  const colors = new Float32Array(pos.count * 3)
  const tmp = new THREE.Color()
  if (typeof colorOrFn === 'number') {
    tmp.setHex(colorOrFn)
    for (let i = 0; i < pos.count; i++) tmp.toArray(colors, i * 3)
  } else {
    for (let i = 0; i < pos.count; i++) {
      colorOrFn(pos.getX(i), pos.getY(i), pos.getZ(i), norm.getY(i), tmp)
      tmp.toArray(colors, i * 3)
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

function mergeColored(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  if (!merged) throw new Error('Failed to merge autumn diorama geometries')
  return merged
}

/** Procedural oiled warm dark-cedar wood grain texture (seamless 512x512). */
function createCedarWoodTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  const baseGrad = ctx.createLinearGradient(0, 0, 0, size)
  baseGrad.addColorStop(0, '#4C2B18')
  baseGrad.addColorStop(0.32, '#5D3620')
  baseGrad.addColorStop(0.65, '#432515')
  baseGrad.addColorStop(1, '#4C2B18')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, size, size)

  // Flowing oiled cedar cathedral grain bands (periodic in X and Y for seamless tiling)
  for (let row = 0; row < 88; row++) {
    const y0 = (row / 88) * size
    const dark = row % 3 === 0
    ctx.strokeStyle = dark ? 'rgba(28, 13, 6, 0.34)' : 'rgba(128, 78, 42, 0.18)'
    ctx.lineWidth = dark ? 1.8 + hash(row * 3.1) * 2.4 : 1.1 + hash(row * 5.7) * 1.8
    ctx.beginPath()
    const amp = 4 + hash(row * 9.3) * 8
    const freq = 1 + Math.floor(hash(row * 13.7) * 2)
    const phase = hash(row * 19.1) * TAU
    for (let x = 0; x <= size; x += 8) {
      const t = (x / size) * TAU
      const dy = Math.sin(t * freq + phase) * amp + Math.sin(t * 3 - phase) * (amp * 0.28)
      if (x === 0) ctx.moveTo(x, y0 + dy)
      else ctx.lineTo(x, y0 + dy)
    }
    ctx.stroke()
  }

  // Fine cedar pores & warm satin flecks
  for (let i = 0; i < 650; i++) {
    const x = hash(i * 4.3 + 11) * size
    const y = hash(i * 7.9 + 23) * size
    const len = 10 + hash(i * 11.7) * 26
    ctx.fillStyle = i % 4 === 0 ? 'rgba(155, 98, 52, 0.14)' : 'rgba(24, 11, 5, 0.22)'
    ctx.fillRect(x, y, len, 1.2)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(0.32, 0.32)
  tex.anisotropy = 4
  return tex
}

/** High-contrast engraved antique-brass museum plaque texture for the NE foreground bezel. */
function createAutumnPlaqueTexture(): THREE.CanvasTexture {
  const w = 1024
  const h = 224
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Deep antique patinated bronze-cedar plate with warm brushed metallic sheen
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#2B1B10')
  bg.addColorStop(0.28, '#3B2515')
  bg.addColorStop(0.55, '#472D19')
  bg.addColorStop(0.82, '#342012')
  bg.addColorStop(1, '#26170D')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle horizontal brushed-metal hairlines
  for (let i = 0; i < 160; i++) {
    const y = hash(i * 6.7) * h
    ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 204, 118, 0.045)' : 'rgba(14, 7, 3, 0.08)'
    ctx.fillRect(0, y, w, 1.2)
  }

  // Outer & inner brushed antique-brass double fillet frame
  const brassGrad = ctx.createLinearGradient(0, 0, w, 0)
  brassGrad.addColorStop(0, '#B98734')
  brassGrad.addColorStop(0.25, '#ECC46B')
  brassGrad.addColorStop(0.5, '#F8DC92')
  brassGrad.addColorStop(0.75, '#DFAF52')
  brassGrad.addColorStop(1, '#AE7C2D')
  ctx.strokeStyle = brassGrad
  ctx.lineWidth = 7
  ctx.strokeRect(12, 12, w - 24, h - 24)
  ctx.lineWidth = 2.2
  ctx.strokeRect(25, 25, w - 50, h - 50)

  // Four corner antique-brass rivets
  for (const [rx, ry] of [
    [42, 42],
    [w - 42, 42],
    [42, h - 42],
    [w - 42, h - 42],
  ]) {
    ctx.fillStyle = '#E8BE62'
    ctx.beginPath()
    ctx.arc(rx, ry, 7, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#6E4A16'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // Engraved golden ginkgo leaf emblems flanking the main title
  const drawGinkgoEmblem = (cx: number, cy: number, flip: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(flip, 1)
    ctx.fillStyle = '#EBBF5C'
    ctx.beginPath()
    ctx.moveTo(0, 26)
    ctx.lineTo(3, 8)
    ctx.quadraticCurveTo(26, 4, 34, -14)
    ctx.quadraticCurveTo(22, -30, 5, -22)
    ctx.lineTo(1, -12)
    ctx.lineTo(-3, -24)
    ctx.quadraticCurveTo(-22, -30, -32, -12)
    ctx.quadraticCurveTo(-24, 6, -3, 8)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#7C541C'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()
  }
  drawGinkgoEmblem(112, 108, 1)
  drawGinkgoEmblem(w - 112, 108, -1)

  // Crisp gold-leaf engraved typography
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(12, 6, 2, 0.72)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2

  ctx.fillStyle = '#FCE6A4'
  ctx.font = '700 58px "Noto Serif CJK SC", "Songti SC", "STSong", serif'
  ctx.fillText('重庆大学虎溪 · 金秋银杏', w / 2, 86, 740)

  // Delicate brass divider rule
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.strokeStyle = 'rgba(236, 196, 107, 0.55)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(215, 130)
  ctx.lineTo(w - 215, 130)
  ctx.stroke()

  ctx.fillStyle = '#E8C472'
  ctx.font = '600 29px "Georgia", "Times New Roman", serif'
  ctx.fillText('GOLDEN GINKGO SEASON · 1929', w / 2, 166, 740)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Build sculpted flared bark trunk + 3 upper boughs for Golden Ginkgos. */
function buildGinkgoTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // Root flare
  parts.push(
    colorizeGeo(new THREE.CylinderGeometry(0.032, 0.052, 0.085, 7).translate(0, 0.025, 0), 0x453123),
  )
  // Tall slender tapered trunk
  parts.push(
    colorizeGeo(new THREE.CylinderGeometry(0.013, 0.032, 0.44, 7).translate(0, 0.255, 0), 0x523928),
  )
  // Three subtle sweeping upper boughs supporting the pagoda tiers
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + 0.4
    const bough = new THREE.CylinderGeometry(0.006, 0.013, 0.16, 5)
    bough.translate(0, 0.08, 0)
    bough.rotateZ(0.62)
    bough.rotateY(a)
    bough.translate(0, 0.25 + i * 0.055, 0)
    parts.push(colorizeGeo(bough, 0x4a3323))
  }
  return mergeColored(parts)
}

/** Build a scalloped sweeping pagoda-fan tier for Golden Ginkgo crowns. */
function makeScallopedTier(
  radius: number,
  height: number,
  lobes: number,
  yBase: number,
  yawOffset: number,
  cBottom: THREE.Color,
  cTop: THREE.Color,
): THREE.BufferGeometry {
  const segs = lobes * 3
  const geo = new THREE.CylinderGeometry(radius * 0.24, radius, height, segs, 3, false)
  const pos = geo.attributes.position
  const halfH = height * 0.5
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    const u = (y + halfH) / height // 0 at bottom skirt, 1 at crown top
    if (r > 1e-4) {
      const ang = Math.atan2(z, x) + yawOffset
      const scallop = 0.86 + 0.17 * Math.cos(ang * lobes) + 0.05 * Math.sin(ang * (lobes * 2 - 1))
      // Sweeping flared pagoda curve: broader skirt, slightly cupped rim
      const flare = 1 + (1 - u) * (1 - u) * 0.16
      const nx = x * scallop * flare
      const nz = z * scallop * flare
      // Gently upturned fan tips on scalloped outer rim
      const rimLift = (1 - u) * Math.max(0, Math.cos(ang * lobes)) * height * 0.22
      const domeArc = Math.sin(u * Math.PI) * height * 0.14
      pos.setXYZ(i, nx, y + yBase + halfH + rimLift + domeArc, nz)
    } else {
      pos.setY(i, y + yBase + halfH + (u > 0.5 ? height * 0.18 : 0))
    }
  }
  geo.computeVertexNormals()
  return colorizeGeo(geo, (_x, y, _z, ny, out) => {
    const t = THREE.MathUtils.clamp((y - yBase) / (height * 1.15), 0, 1)
    const sunMix = THREE.MathUtils.clamp(t * 0.68 + Math.max(0, ny) * 0.36, 0, 1)
    out.lerpColors(cBottom, cTop, sunMix)
  })
}

/** Build 4 sweeping sculpted scalloped pagoda-fan tiers for iconic Huxi Golden Ginkgos. */
function buildGinkgoCanopyGeo(): THREE.BufferGeometry {
  const cDeep = new THREE.Color(0xe69214)
  const cMid = new THREE.Color(0xf6b81a)
  const cBright = new THREE.Color(0xffd94a)
  const cSun = new THREE.Color(0xffe47a)

  const parts: THREE.BufferGeometry[] = [
    makeScallopedTier(0.285, 0.135, 10, 0.23, 0.0, cDeep, cMid),
    makeScallopedTier(0.245, 0.125, 9, 0.34, 0.35, cDeep, cBright),
    makeScallopedTier(0.19, 0.115, 8, 0.45, 0.78, cMid, cBright),
    makeScallopedTier(0.125, 0.11, 7, 0.545, 1.15, cBright, cSun),
  ]

  // Soft sunlit ginkgo finial crown puff
  const cap = new THREE.IcosahedronGeometry(0.072, 1)
  cap.scale(1.05, 0.78, 1.05)
  cap.translate(0, 0.665, 0)
  parts.push(
    colorizeGeo(cap, (_x, _y, _z, ny, out) => {
      out.lerpColors(cBright, cSun, THREE.MathUtils.clamp(0.45 + ny * 0.55, 0, 1))
    }),
  )
  return mergeColored(parts)
}

/** Build leaning forked trunk for Fiery Japanese Maples. */
function buildMapleTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // Root flare
  parts.push(
    colorizeGeo(new THREE.CylinderGeometry(0.032, 0.052, 0.08, 7).translate(0, 0.022, 0), 0x3f2b22),
  )
  // Leaning main stem
  const stem = new THREE.CylinderGeometry(0.02, 0.032, 0.21, 7)
  stem.translate(0, 0.105, 0)
  stem.rotateZ(-0.14)
  stem.translate(0, 0.04, 0)
  parts.push(colorizeGeo(stem, 0x4b3328))

  // Three gracefully spreading forked limbs
  const forks: [number, number, number, number][] = [
    [0.52, 0.35, 0.21, 0.015],
    [0.58, 2.45, 0.19, 0.014],
    [0.48, 4.55, 0.2, 0.014],
  ]
  for (const [tilt, yaw, len, rBase] of forks) {
    const limb = new THREE.CylinderGeometry(rBase * 0.48, rBase, len, 6)
    limb.translate(0, len * 0.5, 0)
    limb.rotateZ(tilt)
    limb.rotateY(yaw)
    limb.translate(0.028, 0.22, 0)
    parts.push(colorizeGeo(limb, 0x462f25))
  }
  return mergeColored(parts)
}

/** Build 5-lobe ruffled crimson / vermilion canopy for Fiery Japanese Maples. */
function buildMapleCanopyGeo(): THREE.BufferGeometry {
  const cCrimson = new THREE.Color(0xc6281e)
  const cVermilion = new THREE.Color(0xdf4b22)
  const cFlame = new THREE.Color(0xea6e24)
  const cShade = new THREE.Color(0x981b18)

  const lobes: [number, number, number, number, number, number][] = [
    [0.02, 0.47, 0.0, 0.195, 0.115, 0.185], // central high crown
    [0.145, 0.36, 0.065, 0.17, 0.095, 0.16], // front-right sweeping tier
    [-0.135, 0.385, 0.085, 0.165, 0.092, 0.155], // front-left lobe
    [-0.085, 0.35, -0.13, 0.175, 0.092, 0.155], // rear-left lobe
    [0.11, 0.34, -0.115, 0.16, 0.088, 0.15], // rear-right lobe
  ]

  const parts: THREE.BufferGeometry[] = []
  for (let idx = 0; idx < lobes.length; idx++) {
    const [cx, cy, cz, rx, ry, rz] = lobes[idx]
    const g = new THREE.IcosahedronGeometry(1, 1)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const ang = Math.atan2(z, x)
      // Ruffled maple-leaf cluster modulation
      const ruffle = 0.88 + 0.14 * Math.sin(ang * 5 + idx * 1.4) + 0.07 * Math.cos(y * 7 + ang * 3)
      // Slightly flattened underside like real spreading Acer palmatum layers
      const yFlat = y < 0 ? y * 0.68 : y * 1.06
      pos.setXYZ(i, cx + x * rx * ruffle, cy + yFlat * ry * ruffle, cz + z * rz * ruffle)
    }
    g.computeVertexNormals()
    parts.push(
      colorizeGeo(g, (_x, y, _z, ny, out) => {
        const hNorm = THREE.MathUtils.clamp((y - 0.27) / 0.3, 0, 1)
        const sun = THREE.MathUtils.clamp(hNorm * 0.55 + Math.max(0, ny) * 0.5, 0, 1)
        if (sun < 0.34) out.lerpColors(cShade, cCrimson, sun / 0.34)
        else if (sun < 0.72) out.lerpColors(cCrimson, cVermilion, (sun - 0.34) / 0.38)
        else out.lerpColors(cVermilion, cFlame, (sun - 0.72) / 0.28)
      }),
    )
  }
  return mergeColored(parts)
}

/** Build lush 2-lobe organic autumn shrub geometry (neutral warm AO shading for crisp instance tinting). */
function buildAutumnShrubGeo(): THREE.BufferGeometry {
  const cBase = new THREE.Color(0xb8a692)
  const cTop = new THREE.Color(0xffffff)
  const parts: THREE.BufferGeometry[] = []
  const defs: [number, number, number, number, number, number][] = [
    [-0.24, 0.52, 0.04, 0.92, 0.66, 0.86],
    [0.36, 0.42, -0.14, 0.74, 0.54, 0.72],
  ]
  for (let d = 0; d < defs.length; d++) {
    const [cx, cy, cz, rx, ry, rz] = defs[d]
    const g = new THREE.IcosahedronGeometry(1, 1)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const mod = 0.9 + 0.12 * Math.sin(Math.atan2(z, x) * 4 + d * 1.9)
      const yClamp = Math.max(-0.52, y)
      pos.setXYZ(i, cx + x * rx * mod, cy + yClamp * ry * mod, cz + z * rz * mod)
    }
    g.computeVertexNormals()
    parts.push(
      colorizeGeo(g, (_x, _y, _z, ny, out) => {
        out.lerpColors(cBase, cTop, THREE.MathUtils.clamp(0.32 + ny * 0.68, 0, 1))
      }),
    )
  }
  return mergeColored(parts)
}

/** Build layered physical 3D fallen-leaf carpet mat with subtle curled leaf-flake micro-relief. */
function buildLeafCarpetMatGeo(): THREE.BufferGeometry {
  const cEdge = new THREE.Color(0xcabca6)
  const cMid = new THREE.Color(0xf2ede0)
  const cHigh = new THREE.Color(0xffffff)
  const parts: THREE.BufferGeometry[] = []

  // Three overlapping scalloped low mounds for an organic feathered leaf carpet
  const mounds: [number, number, number, number, number][] = [
    [0.0, 0.0, 0.16, 0.017, 7],
    [0.075, 0.045, 0.115, 0.014, 6],
    [-0.068, -0.042, 0.12, 0.015, 6],
  ]
  for (let m = 0; m < mounds.length; m++) {
    const [ox, oz, rad, h, lobes] = mounds[m]
    const g = new THREE.CylinderGeometry(rad * 0.42, rad, h, lobes * 2, 1, false)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const ang = Math.atan2(z, x)
      const sc = 0.84 + 0.2 * Math.cos(ang * lobes + m * 1.7)
      const lift = y > 0 ? h * 0.25 * Math.sin(ang * 3 + m) : 0
      pos.setXYZ(i, ox + x * sc, Math.max(0, y + h * 0.5 + lift), oz + z * sc)
    }
    g.computeVertexNormals()
    parts.push(
      colorizeGeo(g, (_x, y, _z, ny, out) => {
        const t = THREE.MathUtils.clamp((y / h) * 0.6 + Math.max(0, ny) * 0.4, 0, 1)
        out.lerpColors(cEdge, cMid, t)
      }),
    )
  }

  // Five tiny raised curled leaf flakes resting on top of the mat so sunlight catches physical crispness
  for (let f = 0; f < 5; f++) {
    const a = f * 1.28 + 0.3
    const d = 0.03 + (f % 3) * 0.038
    const flake = new THREE.ConeGeometry(0.026, 0.008, 3)
    flake.scale(1.2, 1, 0.75)
    flake.rotateX(0.18 * (f % 2 ? 1 : -1))
    flake.rotateY(a)
    flake.translate(Math.cos(a) * d, 0.018, Math.sin(a) * d)
    parts.push(colorizeGeo(flake, f % 2 === 0 ? cHigh.getHex() : cMid.getHex()))
  }
  return mergeColored(parts)
}

/** Build elongated wind-swept curled roadside leaf-drift bank. */
function buildLeafDriftBankGeo(): THREE.BufferGeometry {
  const cShade = new THREE.Color(0xc8baa4)
  const cCrest = new THREE.Color(0xffffff)
  const parts: THREE.BufferGeometry[] = []

  // Three offset wind-sculpted drift segments forming a curved roadside bank
  const segs: [number, number, number, number, number, number][] = [
    [-0.095, 0.012, 0.085, 0.022, 0.056, 0.16],
    [0.0, -0.006, 0.11, 0.027, 0.064, -0.05],
    [0.098, 0.014, 0.082, 0.02, 0.052, -0.22],
  ]
  for (const [ox, oz, rx, ry, rz, yaw] of segs) {
    const g = new THREE.IcosahedronGeometry(1, 1)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = Math.max(0, pos.getY(i))
      const z = pos.getZ(i)
      // Asymmetric wind-curled lip along +Z
      const curl = y > 0.35 ? 0.012 * Math.sin(x * 2.5) : 0
      pos.setXYZ(i, x * rx, y * ry, z * rz + curl)
    }
    g.rotateY(yaw)
    g.translate(ox, 0, oz)
    g.computeVertexNormals()
    parts.push(
      colorizeGeo(g, (_x, y, _z, ny, out) => {
        const t = THREE.MathUtils.clamp((y / 0.026) * 0.65 + Math.max(0, ny) * 0.35, 0, 1)
        out.lerpColors(cShade, cCrest, t)
      }),
    )
  }
  return mergeColored(parts)
}

/** Build golden autumn reed & cattail cluster geometry (single vertex-colored InstancedMesh). */
function buildReedCattailGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const strawGold = new THREE.Color(0xdba83e)
  const strawBase = new THREE.Color(0x886a2a)
  const strawTip = new THREE.Color(0xf2cd68)

  // 7 gracefully arched golden autumn reed blades
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7 + hash(i * 5.3) * 0.4
    const h = 0.11 + hash(i * 8.1) * 0.065
    const tilt = 0.18 + hash(i * 11.9) * 0.24
    const blade = new THREE.ConeGeometry(0.0075, h, 3, 2)
    const pos = blade.attributes.position
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v) + h * 0.5
      const frac = y / h
      // Gentle outward droop
      pos.setX(v, pos.getX(v) + frac * frac * h * 0.28)
      pos.setY(v, y)
    }
    blade.rotateZ(-tilt)
    blade.rotateY(a)
    blade.translate(Math.cos(a) * 0.016, 0, Math.sin(a) * 0.016)
    blade.computeVertexNormals()
    parts.push(
      colorizeGeo(blade, (_x, y, _z, _ny, out) => {
        const t = THREE.MathUtils.clamp(y / h, 0, 1)
        if (t < 0.45) out.lerpColors(strawBase, strawGold, t / 0.45)
        else out.lerpColors(strawGold, strawTip, (t - 0.45) / 0.55)
      }),
    )
  }

  // 2 signature dark-velvet brown cattail spikes
  for (let c = 0; c < 2; c++) {
    const a = c * 2.8 + 0.7
    const h = 0.155 + c * 0.025
    const stalk = new THREE.CylinderGeometry(0.0032, 0.0042, h, 4)
    stalk.translate(0, h * 0.5, 0)
    stalk.rotateZ(0.1 * (c === 0 ? 1 : -1))
    stalk.rotateY(a)
    stalk.translate(Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012)
    parts.push(colorizeGeo(stalk, 0x9b7a34))

    const spike = new THREE.CylinderGeometry(0.0085, 0.0095, 0.036, 5)
    spike.translate(0, h - 0.026, 0)
    spike.rotateZ(0.1 * (c === 0 ? 1 : -1))
    spike.rotateY(a)
    spike.translate(Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012)
    parts.push(colorizeGeo(spike, 0x5c341d))
  }
  return mergeColored(parts)
}

/** Build miniature slatted cedar & wrought-iron wooden park bench geometry. */
function buildParkBenchGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const cedar = 0x8e562e
  const cedarLit = 0xa76a3b
  const iron = 0x2c2825

  // Two wrought-iron side frames & legs
  for (const sx of [-0.072, 0.072]) {
    parts.push(colorizeGeo(new THREE.BoxGeometry(0.012, 0.044, 0.052).translate(sx, 0.022, 0), iron))
    parts.push(
      colorizeGeo(new THREE.BoxGeometry(0.01, 0.048, 0.01).rotateX(-0.18).translate(sx, 0.062, -0.026), iron),
    )
    parts.push(colorizeGeo(new THREE.BoxGeometry(0.01, 0.01, 0.044).translate(sx, 0.064, 0.0), iron))
  }
  // Slatted warm cedar seat planks
  for (const sz of [-0.014, 0.004, 0.022]) {
    parts.push(colorizeGeo(new THREE.BoxGeometry(0.186, 0.009, 0.013).translate(0, 0.046, sz), cedarLit))
  }
  // Angled backrest cedar planks
  for (const [sy, sz] of [
    [0.068, -0.025],
    [0.086, -0.028],
  ]) {
    parts.push(
      colorizeGeo(
        new THREE.BoxGeometry(0.186, 0.012, 0.009).rotateX(-0.18).translate(0, sy, sz),
        cedar,
      ),
    )
  }
  return mergeColored(parts)
}

/** Build vintage cast-iron autumn lamppost structure (post + fluted base + finial cap). */
function buildVintageLamppostGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const iron = 0x2a2623
  const bronze = 0x5c462b
  // Stepped pedestal & fluted lower post
  parts.push(colorizeGeo(new THREE.CylinderGeometry(0.018, 0.025, 0.045, 7).translate(0, 0.022, 0), iron))
  parts.push(colorizeGeo(new THREE.CylinderGeometry(0.009, 0.015, 0.1, 6).translate(0, 0.09, 0), iron))
  // Slender upper shaft
  parts.push(colorizeGeo(new THREE.CylinderGeometry(0.007, 0.009, 0.22, 6).translate(0, 0.24, 0), iron))
  // Ornamental antique-bronze collar & cross-bar
  parts.push(colorizeGeo(new THREE.CylinderGeometry(0.014, 0.012, 0.014, 6).translate(0, 0.34, 0), bronze))
  parts.push(colorizeGeo(new THREE.BoxGeometry(0.066, 0.008, 0.008).translate(0, 0.315, 0), bronze))
  // Pagoda lantern roof cap above globe
  parts.push(colorizeGeo(new THREE.ConeGeometry(0.036, 0.026, 6).translate(0, 0.405, 0), iron))
  parts.push(colorizeGeo(new THREE.CylinderGeometry(0.004, 0.006, 0.018, 5).translate(0, 0.424, 0), bronze))
  return mergeColored(parts)
}

/** Append a complete Wooden Lakeside Boardwalk Pier & Autumn Pergola Gazebo into shared batch arrays. */
function appendLakesidePierAndPergola(
  timberParts: THREE.BufferGeometry[],
  leafParts: THREE.BufferGeometry[],
  lanternParts: THREE.BufferGeometry[],
  shoreX: number,
  shoreZ: number,
  endX: number,
  endZ: number,
  waterY: number,
) {
  const dx = endX - shoreX
  const dz = endZ - shoreZ
  const len = Math.hypot(dx, dz)
  const yaw = Math.atan2(dx, dz) // local +Z points from shore toward pier end
  const deckY = waterY + 0.036

  const xform = (g: THREE.BufferGeometry) => {
    g.rotateY(yaw)
    g.translate(shoreX, 0, shoreZ)
    return g
  }

  const timberDark = 0x5c371f
  const timberWarm = 0x87542e
  const timberPlank = 0xa2693c
  const timberRoof = 0x6f4324

  // Boardwalk pier pilings + plank decking + low cedar railings
  const pierW = 0.16
  const deckLen = Math.max(0.18, len - 0.13)
  const pilingSteps = Math.max(3, Math.round(deckLen / 0.13))
  for (let i = 0; i <= pilingSteps; i++) {
    const z = (i / pilingSteps) * deckLen
    for (const sx of [-pierW * 0.44, pierW * 0.44]) {
      timberParts.push(
        colorizeGeo(
          xform(new THREE.CylinderGeometry(0.011, 0.013, 0.11, 6).translate(sx, deckY - 0.05, z)),
          timberDark,
        ),
      )
      // Railing stanchions
      timberParts.push(
        colorizeGeo(
          xform(new THREE.BoxGeometry(0.012, 0.068, 0.012).translate(sx, deckY + 0.036, z)),
          timberWarm,
        ),
      )
    }
  }
  // Side handrail stringers
  for (const sx of [-pierW * 0.44, pierW * 0.44]) {
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(0.013, 0.012, deckLen + 0.02).translate(sx, deckY + 0.068, deckLen * 0.5)),
        timberWarm,
      ),
    )
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(0.014, 0.016, deckLen + 0.02).translate(sx, deckY - 0.008, deckLen * 0.5)),
        timberDark,
      ),
    )
  }
  // Individual boardwalk planks
  const plankCount = Math.max(5, Math.round(deckLen / 0.044))
  for (let i = 0; i < plankCount; i++) {
    const z = ((i + 0.5) / plankCount) * deckLen
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(pierW, 0.012, 0.033).translate(0, deckY, z)),
        i % 2 === 0 ? timberPlank : timberWarm,
      ),
    )
  }

  // Autumn Pergola Gazebo platform at pier end
  const gz = len
  const platW = 0.34
  const platD = 0.32
  timberParts.push(
    colorizeGeo(
      xform(new THREE.BoxGeometry(platW, 0.022, platD).translate(0, deckY + 0.004, gz)),
      timberPlank,
    ),
  )
  // Four sturdy lakeside pilings under gazebo corners + four tall timber columns
  const postY = deckY + 0.015
  const postH = 0.21
  const roofY = postY + postH
  const pxOff = platW * 0.4
  const pzOff = platD * 0.39
  for (const sx of [-pxOff, pxOff]) {
    for (const sz of [-pzOff, pzOff]) {
      timberParts.push(
        colorizeGeo(
          xform(new THREE.CylinderGeometry(0.013, 0.016, 0.12, 6).translate(sx, deckY - 0.055, gz + sz)),
          timberDark,
        ),
      )
      timberParts.push(
        colorizeGeo(
          xform(new THREE.BoxGeometry(0.021, postH, 0.021).translate(sx, postY + postH * 0.5, gz + sz)),
          timberWarm,
        ),
      )
    }
  }
  // Cozy built-in lakeside perimeter benches inside the gazebo (left, right, far side)
  for (const sx of [-pxOff + 0.028, pxOff - 0.028]) {
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(0.04, 0.012, platD * 0.64).translate(sx, postY + 0.042, gz)),
        timberPlank,
      ),
    )
  }
  timberParts.push(
    colorizeGeo(
      xform(new THREE.BoxGeometry(platW * 0.66, 0.012, 0.04).translate(0, postY + 0.042, gz + pzOff - 0.028)),
      timberPlank,
    ),
  )

  // Pergola cross-beams + open cedar rafters
  for (const sz of [-pzOff, pzOff]) {
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(platW + 0.075, 0.022, 0.024).translate(0, roofY + 0.006, gz + sz)),
        timberRoof,
      ),
    )
  }
  for (const sx of [-pxOff, pxOff]) {
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(0.022, 0.022, platD + 0.065).translate(sx, roofY + 0.018, gz)),
        timberRoof,
      ),
    )
  }
  // 7 open pergola rafters overhanging gently
  for (let r = 0; r < 7; r++) {
    const rx = -platW * 0.48 + (r / 6) * (platW * 0.96)
    timberParts.push(
      colorizeGeo(
        xform(new THREE.BoxGeometry(0.015, 0.018, platD + 0.095).translate(rx, roofY + 0.034, gz)),
        timberWarm,
      ),
    )
  }

  // Draped golden ginkgo & crimson vine leaf garlands crowning the open pergola rafters
  const cGoldA = new THREE.Color(0xf6be24)
  const cGoldB = new THREE.Color(0xffe066)
  const cAmber = new THREE.Color(0xe47420)
  const drapeSpots: [number, number, number, number, number, number][] = [
    [-0.12, roofY + 0.056, gz - 0.09, 0.09, 0.032, 0.075],
    [0.08, roofY + 0.058, gz - 0.11, 0.11, 0.034, 0.072],
    [0.13, roofY + 0.055, gz + 0.07, 0.095, 0.032, 0.085],
    [-0.07, roofY + 0.054, gz + 0.11, 0.105, 0.03, 0.07],
    [0.01, roofY + 0.062, gz - 0.01, 0.085, 0.028, 0.08],
    // Cascading leaf tips along pergola eaves
    [-0.17, roofY + 0.028, gz - 0.13, 0.045, 0.042, 0.042],
    [0.17, roofY + 0.025, gz + 0.12, 0.048, 0.044, 0.044],
  ]
  for (let i = 0; i < drapeSpots.length; i++) {
    const [lx, ly, lz, rx, ry, rz] = drapeSpots[i]
    const puff = new THREE.IcosahedronGeometry(1, 1)
    puff.scale(rx, ry, rz)
    puff.translate(lx, ly, lz)
    leafParts.push(
      colorizeGeo(xform(puff), (_x, _y, _z, ny, out) => {
        const base = i % 3 === 0 ? cAmber : cGoldA
        out.lerpColors(base, cGoldB, THREE.MathUtils.clamp(0.35 + ny * 0.65, 0, 1))
      }),
    )
  }

  // 4 warm glowing hanging paper lanterns suspended under the pergola eaves
  for (const sx of [-pxOff + 0.015, pxOff - 0.015]) {
    for (const sz of [-pzOff + 0.015, pzOff - 0.015]) {
      // Short dark lantern suspension cord
      timberParts.push(
        colorizeGeo(
          xform(new THREE.CylinderGeometry(0.0025, 0.0025, 0.032, 4).translate(sx, roofY - 0.016, gz + sz)),
          0x2a1c12,
        ),
      )
      // Glowing paper lantern orb
      const orb = new THREE.SphereGeometry(0.021, 8, 6)
      orb.scale(0.88, 1.18, 0.88)
      orb.translate(sx, roofY - 0.048, gz + sz)
      lanternParts.push(colorizeGeo(xform(orb), 0xffe494))
    }
  }
}

/** Build sleek wild goose body + left wing + right wing for V-formation migration animation. */
function buildWildGooseParts() {
  const cBack = new THREE.Color(0x4a3f37)
  const cChest = new THREE.Color(0xd6c3a5)
  const cHead = new THREE.Color(0x2a2420)
  const cBeak = new THREE.Color(0xd6892a)

  const bodyParts: THREE.BufferGeometry[] = []
  // Streamlined torso oriented along +Z (forward flight direction)
  const torso = new THREE.IcosahedronGeometry(0.042, 1)
  torso.scale(0.68, 0.56, 1.75)
  bodyParts.push(
    colorizeGeo(torso, (_x, _y, _z, ny, out) => {
      out.lerpColors(cChest, cBack, THREE.MathUtils.clamp(0.45 + ny * 0.55, 0, 1))
    }),
  )
  // Outstretched slender neck
  const neck = new THREE.CylinderGeometry(0.01, 0.016, 0.088, 5)
  neck.rotateX(Math.PI / 2 - 0.14)
  neck.translate(0, 0.01, 0.095)
  bodyParts.push(colorizeGeo(neck, 0x3b322b))
  // Head & warm bill
  bodyParts.push(colorizeGeo(new THREE.SphereGeometry(0.014, 6, 5).translate(0, 0.018, 0.142), cHead.getHex()))
  const beak = new THREE.ConeGeometry(0.006, 0.024, 4)
  beak.rotateX(Math.PI / 2)
  beak.translate(0, 0.016, 0.162)
  bodyParts.push(colorizeGeo(beak, cBeak.getHex()))
  // Swept tail fan
  const tail = new THREE.ConeGeometry(0.026, 0.055, 4)
  tail.scale(1.25, 0.22, 1)
  tail.rotateX(-Math.PI / 2)
  tail.translate(0, 0.002, -0.088)
  bodyParts.push(colorizeGeo(tail, 0xd8cab2))

  // Swept wing helper (hinged cleanly at x = 0 shoulder so rotation.z flaps smoothly!)
  const makeWing = (side: 1 | -1) => {
    const wParts: THREE.BufferGeometry[] = []
    // Inner wing covert
    const inner = new THREE.BoxGeometry(0.092, 0.008, 0.052)
    inner.translate(side * 0.046, 0, 0.004)
    wParts.push(colorizeGeo(inner, 0x8f7a64))
    // Outer swept primary wingtip angled gracefully backward (-Z)
    const outer = new THREE.ConeGeometry(0.024, 0.105, 4)
    outer.scale(0.32, 1, 1.15)
    outer.rotateZ(-side * (Math.PI / 2))
    outer.rotateY(side * 0.36)
    outer.translate(side * 0.132, 0.003, -0.018)
    wParts.push(colorizeGeo(outer, 0x332b26))
    return mergeColored(wParts)
  }

  return {
    bodyGeo: mergeColored(bodyParts),
    leftWingGeo: makeWing(1),
    rightWingGeo: makeWing(-1),
  }
}

export function buildHuxiAutumnWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-autumn-world'
  const textures: THREE.Texture[] = []
  const sampler: HuxiSurfaceSampler = ctx.getSampler(createHuxiSurfaceSampler)

  // Reusable temporary math objects for construction
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const qTilt = new THREE.Quaternion()
  const vPos = new THREE.Vector3()
  const vScl = new THREE.Vector3()
  const vNorm = new THREE.Vector3()
  const cTmp = new THREE.Color()

  // Compute exact centroid of huxiPerimeter
  let cx = 0
  let cz = 0
  for (const [px, pz] of huxiPerimeter) {
    cx += px
    cz += pz
  }
  cx /= huxiPerimeter.length
  cz /= huxiPerimeter.length

  // =========================================================================
  // 1. STEPPED DARK-CEDAR & ANTIQUE-BRASS BOTANICAL PLINTH + NE FRONT PLAQUE
  // =========================================================================
  const cedarTex = createCedarWoodTexture()
  textures.push(cedarTex)
  const cedarMat = new THREE.MeshStandardMaterial({
    map: cedarTex,
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.08,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9963e,
    roughness: 0.32,
    metalness: 0.72,
    emissive: 0x4e320c,
    emissiveIntensity: 0.14,
  })

  const makePlinthTier = (
    scaleFactor: number,
    y: number,
    depth: number,
    bevel: number,
    mat: THREE.Material,
  ) => {
    const pts = scalePoly(huxiPerimeter, cx, cz, scaleFactor)
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      steps: 1,
      curveSegments: 16,
    })
    geo.rotateX(-Math.PI / 2)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = y
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }

  // 3 stepped tiers strictly wrapping the base plinth while stopping at y=+0.014 (6mm below turf y=+0.020: ZERO z-fighting!)
  makePlinthTier(1.045, -0.64, 0.335, 0.095, cedarMat) // Y ∈ [-0.735, -0.210] lower oiled dark cedar
  makePlinthTier(1.024, -0.225, 0.06, 0.06, brassMat) // Y ∈ [-0.285, -0.105] gleaming antique brass trim
  makePlinthTier(1.018, -0.1, 0.069, 0.045, cedarMat) // Y ∈ [-0.145, +0.014] upper cedar collar

  // Stepped cedar cradle + angled (-24°) engraved antique-brass plaque on the NNE foreground bezel
  // Positioned at (+1.55, -0.30, -4.96) → projects well above bottom View Switch & clear of East Gate pin!
  const plaqueGroup = new THREE.Group()
  plaqueGroup.name = 'huxi-autumn-plaque'
  plaqueGroup.position.set(1.55, -0.30, -4.96)
  // Gently angled toward NE hero camera while deeply anchored flush into the lower cedar plinth
  plaqueGroup.rotation.y = Math.PI - 0.14
  group.add(plaqueGroup)

  const cradleParts: THREE.BufferGeometry[] = []
  // Deep stepped oiled dark-cedar anchor plinth extending solidly into lower cedar tier (below y=-0.21)
  cradleParts.push(colorizeGeo(new THREE.BoxGeometry(2.74, 0.24, 0.78).translate(0, -0.18, -0.34), 0x452716))
  cradleParts.push(colorizeGeo(new THREE.BoxGeometry(2.58, 0.15, 0.68).translate(0, -0.02, -0.30), 0x56321d))
  // Angled brass bezel frame housing the engraved plate
  const frameGeo = new THREE.BoxGeometry(2.46, 0.50, 0.068)
  frameGeo.rotateX(-THREE.MathUtils.degToRad(24))
  frameGeo.translate(0, 0.10, 0.01)
  cradleParts.push(colorizeGeo(frameGeo, 0xc7953e))
  // Two brass support knees anchoring the tilted bezel onto the cedar cradle
  for (const sx of [-0.88, 0.88]) {
    cradleParts.push(colorizeGeo(new THREE.BoxGeometry(0.11, 0.24, 0.28).translate(sx, 0.01, -0.06), 0x8f6626))
  }
  const cradleMesh = new THREE.Mesh(
    mergeColored(cradleParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.26 }),
  )
  cradleMesh.receiveShadow = true
  plaqueGroup.add(cradleMesh)

  const plaqueTex = createAutumnPlaqueTexture()
  textures.push(plaqueTex)
  const plaqueFaceMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.34,
    metalness: 0.44,
    emissive: 0x5c3c12,
    emissiveIntensity: 0.22,
  })
  const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 0.44), plaqueFaceMat)
  plaqueFace.name = 'collector-inscription'
  plaqueFace.rotation.x = -THREE.MathUtils.degToRad(24)
  // Offset along tilted normal (+0.0365) so plaque sits cleanly proud of the brass bezel with zero z-fighting
  const tiltRad = THREE.MathUtils.degToRad(24)
  plaqueFace.position.set(0, 0.10 + Math.sin(tiltRad) * 0.0365, 0.01 + Math.cos(tiltRad) * 0.0365)
  plaqueGroup.add(plaqueFace)

  // =========================================================================
  // 2. ICONIC GOLDEN GINKGO AVENUE (虎溪银杏大道) & FIERY JAPANESE MAPLES
  // =========================================================================
  interface TreeSite {
    x: number
    z: number
    y: number
    scaleXZ: number
    scaleY: number
    yaw: number
    leanX: number
    leanZ: number
    isMaple: boolean
    tint: number
  }

  const ginkgoSites: TreeSite[] = []
  const mapleSites: TreeSite[] = []
  const occupiedTrees: { x: number; z: number; r: number }[] = []

  const ginkgoTints = [0xfffbf0, 0xffefbd, 0xffe49e, 0xfff5d4, 0xffdf8e, 0xfff0c4]
  const mapleTints = [0xfff2ec, 0xffdcd0, 0xffccb8, 0xffe6c4, 0xf8c6bc]

  const isNearIconicGinkgo = (x: number, z: number) =>
    ICONIC_GINKGO_WORLD.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.04)

  const isMapleScenicZone = (x: number, z: number) => {
    const dYun = distanceToLine(x, z, huxiLake, true)
    const dJin = distanceToLine(x, z, huxiJinLake, true)
    const dRiv = distanceToLine(x, z, huxiRiver, true)
    const dLib = Math.hypot(x - landmarks.library.x, z - landmarks.library.z)
    const inBotanical = insidePolygon(x, z, huxiParks[0]) || insidePolygon(x, z, huxiParks[1])
    return dYun < 0.85 || dJin < 0.85 || dRiv < 0.75 || dLib < 1.35 || inBotanical || wetlandRise(x, z) > 0.008
  }

  // Classify & sculpt all surveyed ctx.trees with 1.6x fuller crowns
  for (let i = 0; i < ctx.trees.length; i++) {
    const t = ctx.trees[i]
    const iconic = isNearIconicGinkgo(t.x, t.z)
    const scenic = isMapleScenicZone(t.x, t.z)
    const r = hash(i * 17.3 + t.x * 5.1 + t.z * 3.7)
    // Guarantee iconic Huxi Ginkgos are Golden Ginkgos; concentrate ~28% maples around scenic zones
    const isMaple = !iconic && (scenic ? r < 0.44 : r < 0.14)

    // 1.6x fuller crowns than default spheres while respecting miniature proportions
    const targetCrownR = Math.max(0.175, Math.min(0.36, t.radius * 1.6))
    const baseModelR = isMaple ? 0.28 : 0.285
    const sXZ = THREE.MathUtils.clamp((targetCrownR / baseModelR) * (iconic ? 1.18 : 1.0), 0.72, 1.48)
    const sY = sXZ * (isMaple ? 0.86 + hash(i * 9.7) * 0.18 : 0.94 + hash(i * 9.7) * 0.24)
    const y = 0.026 + wetlandRise(t.x, t.z)

    const site: TreeSite = {
      x: t.x,
      z: t.z,
      y,
      scaleXZ: sXZ,
      scaleY: sY,
      yaw: hash(i * 23.1) * TAU,
      leanX: (hash(i * 31.7) - 0.5) * (isMaple ? 0.12 : 0.05),
      leanZ: (hash(i * 41.3) - 0.5) * (isMaple ? 0.12 : 0.05),
      isMaple,
      tint: isMaple
        ? mapleTints[Math.floor(hash(i * 53.9) * mapleTints.length)]
        : ginkgoTints[Math.floor(hash(i * 53.9) * ginkgoTints.length)],
    }
    if (isMaple) mapleSites.push(site)
    else ginkgoSites.push(site)
    occupiedTrees.push({ x: t.x, z: t.z, r: Math.max(0.14, t.radius * 0.95) })
  }

  // Helper to validate new collision-cleared avenue ginkgos / scenic maples
  const tryPlaceExtraTree = (
    x: number,
    z: number,
    minSpacing: number,
    isMaple: boolean,
    scaleMul: number,
    seed: number,
  ): boolean => {
    if (!insidePolygon(x, z, huxiPerimeter)) return false
    if (distanceToLine(x, z, huxiPerimeter, true) < 0.17) return false
    if (sampler.isWater(x, z)) return false
    // Ensure a small clearance ring never encroaches on water or architecture
    const seat = ctx.groundSeat(x, z)
    let groundY: number | null = seat
    if (groundY === null) {
      // Allow wetland banks strictly on turf away from buildings & water
      if (wetlandRise(x, z) <= 0.002) return false
      const hit = sampler.sample(x, z)
      if (!hit || hit.kind !== 'turf') return false
      groundY = hit.height
    }
    for (const [ox, oz] of [
      [0.11, 0],
      [-0.11, 0],
      [0, 0.11],
      [0, -0.11],
    ]) {
      if (sampler.isWater(x + ox, z + oz)) return false
      const nh = sampler.sample(x + ox, z + oz)
      if (nh && nh.kind === 'arch') return false
    }
    for (let i = 0; i < occupiedTrees.length; i++) {
      const o = occupiedTrees[i]
      const dist = Math.hypot(o.x - x, o.z - z)
      if (dist < Math.max(minSpacing, o.r * 0.72 + 0.12)) return false
    }

    const sXZ = (0.76 + hash(seed * 7.3) * 0.24) * scaleMul
    const sY = sXZ * (isMaple ? 0.88 + hash(seed * 11.1) * 0.16 : 0.96 + hash(seed * 11.1) * 0.22)
    const site: TreeSite = {
      x,
      z,
      y: Math.max(0.024, groundY - 0.004),
      scaleXZ: sXZ,
      scaleY: sY,
      yaw: hash(seed * 19.7) * TAU,
      leanX: (hash(seed * 29.3) - 0.5) * (isMaple ? 0.11 : 0.045),
      leanZ: (hash(seed * 37.9) - 0.5) * (isMaple ? 0.11 : 0.045),
      isMaple,
      tint: isMaple
        ? mapleTints[Math.floor(hash(seed * 47.1) * mapleTints.length)]
        : ginkgoTints[Math.floor(hash(seed * 47.1) * ginkgoTints.length)],
    }
    if (isMaple) mapleSites.push(site)
    else ginkgoSites.push(site)
    occupiedTrees.push({ x, z, r: 0.15 * scaleMul })
    return true
  }

  // Ceremonial Double-Row Golden Ginkgo Avenue (虎溪银杏大道):
  // 1) East-Gate-to-Yun-Lake Ceremonial Axis
  // 2) Yun-Jin-Lake Promenade & Central Ring (roadPixels[4])
  // 3) Main Campus Ring Avenues (roadPixels[2, 3, 7, 8, 0, 1, 5, 6])
  // 4) Botanical Garden & Wetland Paths (gardenPathPixels)
  const avenueDefs: { pts: number[][]; step: number; offset: number; scale: number }[] = [
    // East Gate Grand Axis
    {
      pts: asWorld([
        [1956, 637],
        [2045, 637],
        [2130, 637],
      ]),
      step: 0.29,
      offset: 0.29,
      scale: 1.06,
    },
    // Yun-Jin-Lake Promenade & Library Avenue (hero Ginkgo Avenue!)
    { pts: asWorld(roadPixels[4]), step: 0.30, offset: 0.24, scale: 1.04 },
    // Main East-West Academic Boulevard
    { pts: asWorld(roadPixels[2]), step: 0.36, offset: 0.25, scale: 1.0 },
    // East Campus North-South Boulevard
    { pts: asWorld(roadPixels[3]), step: 0.36, offset: 0.25, scale: 1.0 },
    // South-Central Academic Ring
    { pts: asWorld(roadPixels[7]), step: 0.4, offset: 0.25, scale: 0.96 },
    { pts: asWorld(roadPixels[8]), step: 0.4, offset: 0.25, scale: 0.96 },
    // North & West Ring Avenues
    { pts: asWorld(roadPixels[0]), step: 0.48, offset: 0.25, scale: 0.92 },
    { pts: asWorld(roadPixels[6]), step: 0.44, offset: 0.24, scale: 0.94 },
    { pts: asWorld(roadPixels[9]), step: 0.42, offset: 0.23, scale: 0.92 },
  ]

  let treeSeed = 100
  for (const ave of avenueDefs) {
    const curve = new THREE.CatmullRomCurve3(
      ave.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    )
    const totalLen = curve.getLength()
    const count = Math.max(3, Math.floor(totalLen / ave.step))
    for (let i = 1; i < count; i++) {
      const u = i / count
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const nx = -tan.z
      const nz = tan.x
      for (const side of [-1, 1]) {
        treeSeed++
        // Try primary offset, then a slight setback if pinched by a curb or path
        if (
          !tryPlaceExtraTree(
            pt.x + nx * side * ave.offset,
            pt.z + nz * side * ave.offset,
            0.22,
            false,
            ave.scale,
            treeSeed,
          )
        ) {
          tryPlaceExtraTree(
            pt.x + nx * side * (ave.offset + 0.09),
            pt.z + nz * side * (ave.offset + 0.09),
            0.22,
            false,
            ave.scale * 0.92,
            treeSeed + 700,
          )
        }
      }
    }
  }

  // Garden paths: intimate mix of golden ginkgos & fiery Japanese maples
  for (let gi = 0; gi < gardenPathPixels.length; gi++) {
    const wPts = asWorld(gardenPathPixels[gi])
    const curve = new THREE.CatmullRomCurve3(
      wPts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    )
    const count = Math.max(2, Math.floor(curve.getLength() / 0.46))
    for (let i = 1; i < count; i++) {
      const u = i / count
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const side = (gi + i) % 2 === 0 ? 1 : -1
      treeSeed++
      const asMaple = hash(treeSeed * 13.3) < 0.48
      tryPlaceExtraTree(
        pt.x - tan.z * side * 0.18,
        pt.z + tan.x * side * 0.18,
        0.24,
        asMaple,
        0.92,
        treeSeed,
      )
    }
  }

  // Curated fiery Japanese maple accents framing Yun Lake, Jin Lake & Huxi River wetland
  for (const shorePoly of [huxiLake, huxiJinLake]) {
    const curve = new THREE.CatmullRomCurve3(
      shorePoly.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    const samples = 14
    for (let i = 0; i < samples; i++) {
      const u = i / samples
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      // Pick outward normal (away from polygon interior)
      const nx = -tan.z
      const nz = tan.x
      const dir = insidePolygon(pt.x + nx * 0.08, pt.z + nz * 0.08, shorePoly) ? -1 : 1
      treeSeed++
      tryPlaceExtraTree(
        pt.x + nx * dir * 0.24,
        pt.z + nz * dir * 0.24,
        0.26,
        i % 3 !== 0,
        0.95,
        treeSeed,
      )
    }
  }

  // Build InstancedMeshes for Golden Ginkgos (2 draw calls: trunks + scalloped pagoda canopies)
  const trunkMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  })
  const foliageMat = new THREE.MeshLambertMaterial({ vertexColors: true })

  const makeTreeBatch = (
    sites: TreeSite[],
    trunkGeo: THREE.BufferGeometry,
    canopyGeo: THREE.BufferGeometry,
  ) => {
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, sites.length)
    const crowns = new THREE.InstancedMesh(canopyGeo, foliageMat, sites.length)
    trunks.castShadow = true
    trunks.receiveShadow = true
    trunks.customDepthMaterial = ctx.shadowDepth
    crowns.castShadow = true
    crowns.receiveShadow = true
    crowns.customDepthMaterial = ctx.shadowDepth

    for (let i = 0; i < sites.length; i++) {
      const s = sites[i]
      q.setFromEuler(new THREE.Euler(s.leanX, s.yaw, s.leanZ, 'YXZ'))
      vPos.set(s.x, s.y, s.z)
      vScl.set(s.scaleXZ, s.scaleY, s.scaleXZ)
      m4.compose(vPos, q, vScl)
      trunks.setMatrixAt(i, m4)
      crowns.setMatrixAt(i, m4)
      crowns.setColorAt(i, cTmp.setHex(s.tint))
    }
    trunks.instanceMatrix.needsUpdate = true
    crowns.instanceMatrix.needsUpdate = true
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true
    group.add(trunks, crowns)
  }

  makeTreeBatch(ginkgoSites, buildGinkgoTrunkGeo(), buildGinkgoCanopyGeo())
  makeTreeBatch(mapleSites, buildMapleTrunkGeo(), buildMapleCanopyGeo())

  // Lush 2-lobe autumn shrubs replacing ctx.shrubs (1 draw call)
  if (ctx.shrubs.length > 0) {
    const shrubGeo = buildAutumnShrubGeo()
    const shrubMesh = new THREE.InstancedMesh(shrubGeo, foliageMat, ctx.shrubs.length)
    shrubMesh.castShadow = true
    shrubMesh.receiveShadow = true
    shrubMesh.customDepthMaterial = ctx.shadowDepth
    const shrubPalette = [0xf4c430, 0xe89c22, 0xd85a22, 0xffdc64, 0xc8401e, 0xe8b238]
    for (let i = 0; i < ctx.shrubs.length; i++) {
      const sh = ctx.shrubs[i]
      const sy = 0.028 + wetlandRise(sh.x, sh.z)
      const rScale = sh.radius * 1.18
      q.setFromAxisAngle(UP, hash(i * 19.3) * TAU)
      vPos.set(sh.x, sy, sh.z)
      vScl.set(rScale, 0.056 + hash(i * 7.1) * 0.022, rScale)
      m4.compose(vPos, q, vScl)
      shrubMesh.setMatrixAt(i, m4)
      shrubMesh.setColorAt(i, cTmp.setHex(shrubPalette[Math.floor(hash(i * 31.3) * shrubPalette.length)]))
    }
    shrubMesh.instanceMatrix.needsUpdate = true
    if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true
    group.add(shrubMesh)
  }

  // =========================================================================
  // 3. THICK PHYSICAL 3D GOLDEN FALLEN-LEAF CARPETS & ROADSIDE DRIFTS (~620+)
  // =========================================================================
  interface LeafSpot {
    x: number
    y: number
    z: number
    dx: number
    dz: number
    yaw: number
    sx: number
    sy: number
    sz: number
    hex: number
  }
  const carpetSpots: LeafSpot[] = []
  const driftSpots: LeafSpot[] = []
  const leafPalette = [0xf5be24, 0xe48e18, 0xcf531e, 0xffd54a, 0xf2ad22, 0xfad246]

  const trySampleLeafSurface = (x: number, z: number, allowRoadEdge: boolean) => {
    if (!insidePolygon(x, z, huxiPerimeter)) return null
    if (distanceToLine(x, z, huxiPerimeter, true) < 0.14) return null
    if (sampler.isWater(x, z)) return null
    const hit = sampler.sample(x, z)
    if (!hit) return null
    if (hit.kind === 'arch' || hit.kind === 'water' || hit.kind === 'plinth') return null
    if (!allowRoadEdge && hit.kind === 'road') return null
    // Guard neighboring edges against overlapping water or architectural walls
    for (const [ox, oz] of [
      [0.075, 0],
      [-0.075, 0],
      [0, 0.075],
      [0, -0.075],
    ]) {
      if (sampler.isWater(x + ox, z + oz)) return null
      const nh = sampler.sample(x + ox, z + oz)
      if (nh && nh.kind === 'arch') return null
    }
    return hit
  }

  const pushCarpet = (x: number, z: number, seed: number, scaleBase = 1.0, forceCrimsonBias = false) => {
    const hit = trySampleLeafSurface(x, z, false)
    if (!hit) return
    const s = (0.72 + hash(seed * 9.1) * 0.65) * scaleBase
    const colorIdx = forceCrimsonBias
      ? hash(seed * 13.7) < 0.45
        ? 2
        : Math.floor(hash(seed * 17.3) * leafPalette.length)
      : Math.floor(hash(seed * 17.3) * leafPalette.length)
    carpetSpots.push({
      x,
      y: hit.height + 0.003,
      z,
      dx: hit.dx,
      dz: hit.dz,
      yaw: hash(seed * 23.9) * TAU,
      sx: s,
      sy: 0.85 + hash(seed * 29.1) * 0.55,
      sz: s * (0.82 + hash(seed * 31.7) * 0.36),
      hex: leafPalette[colorIdx],
    })
  }

  const pushDrift = (x: number, z: number, yaw: number, seed: number, scaleBase = 1.0) => {
    const hit = trySampleLeafSurface(x, z, true)
    if (!hit) return
    const s = (0.78 + hash(seed * 11.3) * 0.52) * scaleBase
    driftSpots.push({
      x,
      y: hit.height + 0.003,
      z,
      dx: hit.dx,
      dz: hit.dz,
      yaw,
      sx: s,
      sy: 0.85 + hash(seed * 19.1) * 0.45,
      sz: s * (0.85 + hash(seed * 27.3) * 0.35),
      hex: leafPalette[Math.floor(hash(seed * 37.1) * leafPalette.length)],
    })
  }

  let leafSeed = 1000
  // A) Golden leaf carpets beneath specimen trees across campus
  for (let i = 0; i < ginkgoSites.length; i += 2) {
    const s = ginkgoSites[i]
    leafSeed++
    const ang = hash(leafSeed * 5.7) * TAU
    const off = 0.08 + hash(leafSeed * 8.3) * 0.14
    pushCarpet(s.x + Math.cos(ang) * off, s.z + Math.sin(ang) * off, leafSeed, 1.05, false)
  }
  for (let i = 0; i < mapleSites.length; i++) {
    const s = mapleSites[i]
    leafSeed++
    const ang = hash(leafSeed * 6.1) * TAU
    const off = 0.07 + hash(leafSeed * 9.3) * 0.13
    pushCarpet(s.x + Math.cos(ang) * off, s.z + Math.sin(ang) * off, leafSeed, 0.96, true)
  }

  // B) Lush golden fallen-leaf mats blanketing Botanical Garden & campus parks (huxiParks)
  for (let pi = 0; pi < huxiParks.length; pi++) {
    const poly = huxiParks[pi]
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const [px, pz] of poly) {
      if (px < minX) minX = px
      if (px > maxX) maxX = px
      if (pz < minZ) minZ = pz
      if (pz > maxZ) maxZ = pz
    }
    const target = pi < 2 ? 42 : 16
    for (let k = 0; k < target * 2 && carpetSpots.length < 430; k++) {
      leafSeed++
      const px = minX + hash(leafSeed * 3.7) * (maxX - minX)
      const pz = minZ + hash(leafSeed * 7.1) * (maxZ - minZ)
      if (!insidePolygon(px, pz, poly)) continue
      pushCarpet(px, pz, leafSeed, pi < 2 ? 1.15 : 0.95, pi < 2 && k % 4 === 0)
    }
  }

  // C) Yun Lake & Jin Lake shore golden leaf carpets + shoreline drifts
  for (const shore of [huxiLake, huxiJinLake]) {
    const curve = new THREE.CatmullRomCurve3(
      shore.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    const n = 34
    for (let i = 0; i < n; i++) {
      leafSeed++
      const u = i / n
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const nx = -tan.z
      const nz = tan.x
      const dir = insidePolygon(pt.x + nx * 0.08, pt.z + nz * 0.08, shore) ? -1 : 1
      const dist = 0.16 + hash(leafSeed * 4.9) * 0.22
      const lx = pt.x + nx * dir * dist
      const lz = pt.z + nz * dir * dist
      if (i % 2 === 0) pushCarpet(lx, lz, leafSeed, 1.08, i % 6 === 0)
      else pushDrift(lx, lz, Math.atan2(tan.x, tan.z), leafSeed, 1.0)
    }
  }

  // D) Huxi River banks golden leaf carpets & curled wetland drifts
  {
    const rivCurve = new THREE.CatmullRomCurve3(
      asWorld(fitnessTrailPixels).map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    )
    for (let i = 0; i < 24; i++) {
      leafSeed++
      const u = i / 23
      const pt = rivCurve.getPointAt(u)
      const tan = rivCurve.getTangentAt(u)
      const side = i % 2 === 0 ? 1 : -1
      const dist = 0.12 + hash(leafSeed * 6.3) * 0.18
      pushCarpet(pt.x - tan.z * side * dist, pt.z + tan.x * side * dist, leafSeed, 1.0, i % 5 === 0)
    }
    const riverLoop = new THREE.CatmullRomCurve3(
      huxiRiver.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    for (let i = 0; i < 40; i++) {
      leafSeed++
      const u = i / 40
      const pt = riverLoop.getPointAt(u)
      const tan = riverLoop.getTangentAt(u)
      const nx = -tan.z
      const nz = tan.x
      const dir = insidePolygon(pt.x + nx * 0.06, pt.z + nz * 0.06, huxiRiver) ? -1 : 1
      pushDrift(pt.x + nx * dir * 0.17, pt.z + nz * dir * 0.17, Math.atan2(tan.x, tan.z), leafSeed, 0.96)
    }
  }

  // E) Main campus avenue curbs & East Gate promenade curled leaf-drift banks
  const curbRoads = [
    asWorld([
      [1956, 637],
      [2060, 637],
      [2155, 637],
    ]),
    asWorld(roadPixels[4]),
    asWorld(roadPixels[2]),
    asWorld(roadPixels[3]),
    asWorld(roadPixels[7]),
    asWorld(roadPixels[8]),
    asWorld(roadPixels[0]),
  ]
  for (let ri = 0; ri < curbRoads.length; ri++) {
    const curve = new THREE.CatmullRomCurve3(
      curbRoads[ri].map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    )
    const count = Math.max(8, Math.round(curve.getLength() / 0.36))
    const curbOff = ri === 0 ? 0.2 : 0.135
    for (let i = 1; i < count; i++) {
      const u = i / count
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const yaw = Math.atan2(tan.x, tan.z)
      for (const side of [-1, 1]) {
        leafSeed++
        if (hash(leafSeed * 5.1) > 0.72) continue
        const jOff = curbOff + hash(leafSeed * 8.9) * 0.07
        pushDrift(pt.x - tan.z * side * jOff, pt.z + tan.x * side * jOff, yaw, leafSeed, 1.02)
      }
    }
  }

  const leafMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })

  const buildLeafInstancedMesh = (geo: THREE.BufferGeometry, list: LeafSpot[]) => {
    if (!list.length) {
      geo.dispose()
      return
    }
    const inst = new THREE.InstancedMesh(geo, leafMat, list.length)
    inst.receiveShadow = true
    for (let i = 0; i < list.length; i++) {
      const s = list[i]
      // Align leaf carpet flush with local ground slope (dx, dz) so zero edges float on banks
      vNorm.set(-s.dx, 1, -s.dz).normalize()
      qTilt.setFromUnitVectors(UP, vNorm)
      q.setFromAxisAngle(UP, s.yaw).premultiply(qTilt)
      vPos.set(s.x, s.y, s.z)
      vScl.set(s.sx, s.sy, s.sz)
      m4.compose(vPos, q, vScl)
      inst.setMatrixAt(i, m4)
      inst.setColorAt(i, cTmp.setHex(s.hex))
    }
    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    group.add(inst)
  }

  buildLeafInstancedMesh(buildLeafCarpetMatGeo(), carpetSpots)
  buildLeafInstancedMesh(buildLeafDriftBankGeo(), driftSpots)

  // =========================================================================
  // 4. COZY LAKESIDE PIERS/PERGOLAS, REEDS, 38 BENCHES & 42 LAMPPOSTS
  // =========================================================================
  // 4A. Wooden Lakeside Boardwalk Piers & Autumn Pergola Gazebos on Yun Lake & Jin Lake
  const pierTimberParts: THREE.BufferGeometry[] = []
  const pierLeafParts: THREE.BufferGeometry[] = []
  const pierLanternParts: THREE.BufferGeometry[] = []

  // Yun Lake SW Cove Pier & Gazebo (clear of swans, yunhu-fountain, and library-pergola!)
  const yunShore = mapPoint([1722, 690])
  const yunEnd = mapPoint([1760, 705])
  appendLakesidePierAndPergola(
    pierTimberParts,
    pierLeafParts,
    pierLanternParts,
    yunShore.x,
    yunShore.z,
    yunEnd.x,
    yunEnd.z,
    0.088,
  )

  // Jin Lake NE Shore Pier & Gazebo extending into open golden water
  const jinShore = mapPoint([1552, 672])
  const jinEnd = mapPoint([1520, 704])
  appendLakesidePierAndPergola(
    pierTimberParts,
    pierLeafParts,
    pierLanternParts,
    jinShore.x,
    jinShore.z,
    jinEnd.x,
    jinEnd.z,
    0.08,
  )

  const pierTimberMesh = new THREE.Mesh(
    mergeColored(pierTimberParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.04 }),
  )
  pierTimberMesh.castShadow = true
  pierTimberMesh.receiveShadow = true
  pierTimberMesh.customDepthMaterial = ctx.shadowDepth
  group.add(pierTimberMesh)

  const pierLeafMesh = new THREE.Mesh(mergeColored(pierLeafParts), foliageMat)
  pierLeafMesh.castShadow = true
  pierLeafMesh.receiveShadow = true
  pierLeafMesh.customDepthMaterial = ctx.shadowDepth
  group.add(pierLeafMesh)

  const pergolaLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe69c,
    emissive: 0xffa634,
    emissiveIntensity: 1.05,
    roughness: 0.25,
    metalness: 0.05,
  })
  const pierLanternMesh = new THREE.Mesh(mergeColored(pierLanternParts), pergolaLanternMat)
  group.add(pierLanternMesh)

  // 4B. Golden Autumn Reed & Cattail Clusters along Yun Lake, Jin Lake & Huxi River margins
  const reedSpots: { x: number; y: number; z: number; yaw: number; s: number }[] = []
  const isNearPierOrBridge = (x: number, z: number) =>
    Math.hypot(x - yunShore.x, z - yunShore.z) < 0.24 ||
    Math.hypot(x - yunEnd.x, z - yunEnd.z) < 0.26 ||
    Math.hypot(x - jinShore.x, z - jinShore.z) < 0.24 ||
    Math.hypot(x - jinEnd.x, z - jinEnd.z) < 0.26

  const sampleShoreReeds = (poly: number[][], waterY: number, count: number, seedBase: number) => {
    const curve = new THREE.CatmullRomCurve3(
      poly.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    for (let i = 0; i < count; i++) {
      const u = (i + hash(seedBase + i * 3.7) * 0.65) / count
      const pt = curve.getPointAt(u % 1)
      const tan = curve.getTangentAt(u % 1)
      const nx = -tan.z
      const nz = tan.x
      // Tuck slightly toward the water margin
      const inDir = insidePolygon(pt.x + nx * 0.05, pt.z + nz * 0.05, poly) ? 1 : -1
      const rx = pt.x + nx * inDir * (0.02 + hash(seedBase + i * 7.1) * 0.045)
      const rz = pt.z + nz * inDir * (0.02 + hash(seedBase + i * 7.1) * 0.045)
      if (!insidePolygon(rx, rz, huxiPerimeter)) continue
      if (isNearPierOrBridge(rx, rz)) continue
      const hit = sampler.sample(rx, rz)
      if (hit && hit.kind === 'arch') continue
      reedSpots.push({
        x: rx,
        y: waterY - 0.012,
        z: rz,
        yaw: hash(seedBase + i * 13.3) * TAU,
        s: 0.78 + hash(seedBase + i * 17.9) * 0.56,
      })
    }
  }
  sampleShoreReeds(huxiLake, 0.088, 42, 4100)
  sampleShoreReeds(huxiJinLake, 0.08, 46, 4400)
  sampleShoreReeds(huxiRiver, 0.062, 68, 4700)

  if (reedSpots.length > 0) {
    const reedMesh = new THREE.InstancedMesh(buildReedCattailGeo(), foliageMat, reedSpots.length)
    reedMesh.receiveShadow = true
    const reedTints = [0xfff6dc, 0xffebb8, 0xf2d998, 0xffe4a4]
    for (let i = 0; i < reedSpots.length; i++) {
      const r = reedSpots[i]
      q.setFromAxisAngle(UP, r.yaw)
      vPos.set(r.x, r.y, r.z)
      vScl.set(r.s, r.s * (0.88 + hash(i * 5.9) * 0.28), r.s)
      m4.compose(vPos, q, vScl)
      reedMesh.setMatrixAt(i, m4)
      reedMesh.setColorAt(i, cTmp.setHex(reedTints[i % reedTints.length]))
    }
    reedMesh.instanceMatrix.needsUpdate = true
    if (reedMesh.instanceColor) reedMesh.instanceColor.needsUpdate = true
    group.add(reedMesh)
  }

  // 4C. 38 Miniature Wooden Park Benches along Yun Lake, Jin Lake, Botanical Garden & Huxi River promenade
  interface BenchSite {
    x: number
    y: number
    z: number
    yaw: number
  }
  const benchSites: BenchSite[] = []
  const TARGET_BENCHES = 38

  const tryAddBench = (x: number, z: number, yaw: number): boolean => {
    if (benchSites.length >= TARGET_BENCHES) return false
    if (!insidePolygon(x, z, huxiPerimeter)) return false
    if (distanceToLine(x, z, huxiPerimeter, true) < 0.16) return false
    if (sampler.isWater(x, z)) return false
    const hit = sampler.sample(x, z)
    if (!hit || hit.kind === 'arch' || hit.kind === 'water' || hit.kind === 'plinth') return false
    for (const [ox, oz] of [
      [0.09, 0],
      [-0.09, 0],
      [0, 0.09],
      [0, -0.09],
    ]) {
      if (sampler.isWater(x + ox, z + oz)) return false
      const nh = sampler.sample(x + ox, z + oz)
      if (nh && nh.kind === 'arch') return false
    }
    if (benchSites.some((b) => Math.hypot(b.x - x, b.z - z) < 0.34)) return false
    benchSites.push({ x, y: hit.height, z, yaw })
    return true
  }

  // Lakeside benches facing the water on Yun Lake & Jin Lake
  for (const [shore, want] of [
    [huxiLake, 9],
    [huxiJinLake, 9],
  ] as const) {
    const curve = new THREE.CatmullRomCurve3(
      shore.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    let added = 0
    for (let i = 0; i < 24 && added < want; i++) {
      const u = (i + 0.35) / 24
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const nx = -tan.z
      const nz = tan.x
      const outDir = insidePolygon(pt.x + nx * 0.08, pt.z + nz * 0.08, shore) ? -1 : 1
      const bx = pt.x + nx * outDir * 0.18
      const bz = pt.z + nz * outDir * 0.18
      // Bench front (+Z) faces inward toward the lake
      const faceYaw = Math.atan2(-nx * outDir, -nz * outDir)
      if (tryAddBench(bx, bz, faceYaw)) added++
    }
  }

  // Botanical Garden & park path benches
  for (let gi = 0; gi < gardenPathPixels.length && benchSites.length < 28; gi++) {
    const curve = new THREE.CatmullRomCurve3(
      asWorld(gardenPathPixels[gi]).map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    )
    for (const u of [0.28, 0.72]) {
      if (benchSites.length >= 28) break
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const side = (gi + Math.round(u * 10)) % 2 === 0 ? 1 : -1
      const bx = pt.x - tan.z * side * 0.13
      const bz = pt.z + tan.x * side * 0.13
      const faceYaw = Math.atan2(tan.z * side, -tan.x * side)
      tryAddBench(bx, bz, faceYaw)
    }
  }

  // Huxi River scenic promenade & wetland benches (fill smoothly to 38)
  const riverTrail = new THREE.CatmullRomCurve3(
    asWorld(fitnessTrailPixels).map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  for (let i = 0; i < 16 && benchSites.length < TARGET_BENCHES; i++) {
    const u = (i + 0.5) / 16
    const pt = riverTrail.getPointAt(u)
    const tan = riverTrail.getTangentAt(u)
    const side = i % 2 === 0 ? 1 : -1
    tryAddBench(
      pt.x - tan.z * side * 0.12,
      pt.z + tan.x * side * 0.12,
      Math.atan2(tan.z * side, -tan.x * side),
    )
  }
  // Supplementary riverside & East-Gate-promenade benches if any slots remain to reach 38
  if (benchSites.length < TARGET_BENCHES) {
    const fallbackRoutes = [asWorld(roadPixels[4]), asWorld(roadPixels[8]), asWorld(roadPixels[2])]
    for (const pts of fallbackRoutes) {
      if (benchSites.length >= TARGET_BENCHES) break
      const curve = new THREE.CatmullRomCurve3(
        pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'centripetal',
      )
      for (let i = 1; i < 12 && benchSites.length < TARGET_BENCHES; i++) {
        const u = i / 12
        const pt = curve.getPointAt(u)
        const tan = curve.getTangentAt(u)
        const side = i % 2 === 0 ? 1 : -1
        tryAddBench(
          pt.x - tan.z * side * 0.18,
          pt.z + tan.x * side * 0.18,
          Math.atan2(tan.z * side, -tan.x * side),
        )
      }
    }
  }

  if (benchSites.length > 0) {
    const benchMesh = new THREE.InstancedMesh(
      buildParkBenchGeo(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.1 }),
      benchSites.length,
    )
    benchMesh.castShadow = true
    benchMesh.receiveShadow = true
    benchMesh.customDepthMaterial = ctx.shadowDepth
    for (let i = 0; i < benchSites.length; i++) {
      const b = benchSites[i]
      q.setFromAxisAngle(UP, b.yaw)
      vPos.set(b.x, b.y, b.z)
      vScl.set(1, 1, 1)
      m4.compose(vPos, q, vScl)
      benchMesh.setMatrixAt(i, m4)
    }
    benchMesh.instanceMatrix.needsUpdate = true
    group.add(benchMesh)
  }

  // 4D. 42 Warm Vintage Autumn Lampposts + Soft Gaussian Shader-Faded Radial Amber Light Pools
  const TARGET_LAMPS = 42
  const lampSites: { x: number; y: number; z: number; yaw: number }[] = []

  const tryAddLamp = (x: number, z: number, yaw: number): boolean => {
    if (lampSites.length >= TARGET_LAMPS) return false
    if (!insidePolygon(x, z, huxiPerimeter)) return false
    if (distanceToLine(x, z, huxiPerimeter, true) < 0.14) return false
    if (sampler.isWater(x, z)) return false
    const hit = sampler.sample(x, z)
    if (!hit || hit.kind === 'arch' || hit.kind === 'water' || hit.kind === 'plinth') return false
    if (lampSites.some((l) => Math.hypot(l.x - x, l.z - z) < 0.42)) return false
    lampSites.push({ x, y: hit.height, z, yaw })
    return true
  }

  const rawLamps = sampleHuxiAvenueLamps(TARGET_LAMPS)
  for (let i = 0; i < rawLamps.length; i++) {
    const p = rawLamps[i]
    tryAddLamp(p.x, p.z, hash(i * 11.7) * TAU)
  }
  // Top up cleanly to 42 along East-Gate promenade & secondary ring avenues if any sampled points were clipped
  if (lampSites.length < TARGET_LAMPS) {
    const extraLampRoads = [
      asWorld([
        [1956, 637],
        [2060, 637],
        [2148, 637],
      ]),
      asWorld(roadPixels[1]),
      asWorld(roadPixels[5]),
      asWorld(roadPixels[6]),
      asWorld(roadPixels[9]),
      asWorld(roadPixels[4]),
    ]
    for (let ri = 0; ri < extraLampRoads.length && lampSites.length < TARGET_LAMPS; ri++) {
      const curve = new THREE.CatmullRomCurve3(
        extraLampRoads[ri].map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'centripetal',
      )
      const n = Math.max(4, Math.round(curve.getLength() / 0.85))
      const off = ri === 0 ? 0.24 : 0.17
      for (let i = 1; i < n && lampSites.length < TARGET_LAMPS; i++) {
        const u = i / n
        const pt = curve.getPointAt(u)
        const tan = curve.getTangentAt(u)
        const side = i % 2 === 0 ? 1 : -1
        tryAddLamp(pt.x - tan.z * side * off, pt.z + tan.x * side * off, Math.atan2(tan.x, tan.z))
      }
    }
  }

  const lampPostMesh = new THREE.InstancedMesh(
    buildVintageLamppostGeo(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.44, metalness: 0.56 }),
    lampSites.length,
  )
  lampPostMesh.castShadow = true
  lampPostMesh.receiveShadow = true
  lampPostMesh.customDepthMaterial = ctx.shadowDepth

  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xffefbe,
    emissive: 0xffae3c,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.05,
  })
  const lampGlobeMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.025, 8, 6),
    lampGlobeMat,
    lampSites.length,
  )

  // Soft Gaussian shader-faded radial amber light pools glowing on the golden leaf carpets beneath each lamp
  const poolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uCore: { value: new THREE.Color(0xffd274) },
      uRim: { value: new THREE.Color(0xe67a1e) },
      uOpacity: { value: 0.28 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uCore;
      uniform vec3 uRim;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p, p);
        float r = sqrt(r2);
        // Pure smooth Gaussian core + outer zero-edge taper (ZERO hard border!)
        float g = exp(-r2 * 4.8) * smoothstep(1.0, 0.16, r);
        vec3 col = mix(uRim, uCore, exp(-r2 * 3.2));
        gl_FragColor = vec4(col, g * uOpacity);
      }
    `,
  })
  const poolGeo = new THREE.PlaneGeometry(0.76, 0.76).rotateX(-Math.PI / 2)
  const poolMesh = new THREE.InstancedMesh(poolGeo, poolMat, lampSites.length)
  poolMesh.renderOrder = 3

  for (let i = 0; i < lampSites.length; i++) {
    const l = lampSites[i]
    q.setFromAxisAngle(UP, l.yaw)
    vPos.set(l.x, l.y, l.z)
    vScl.set(1, 1, 1)
    m4.compose(vPos, q, vScl)
    lampPostMesh.setMatrixAt(i, m4)

    vPos.set(l.x, l.y + 0.372, l.z)
    m4.compose(vPos, q, vScl)
    lampGlobeMesh.setMatrixAt(i, m4)

    vPos.set(l.x, l.y + 0.015, l.z)
    m4.compose(vPos, q, vScl)
    poolMesh.setMatrixAt(i, m4)
  }
  lampPostMesh.instanceMatrix.needsUpdate = true
  lampGlobeMesh.instanceMatrix.needsUpdate = true
  poolMesh.instanceMatrix.needsUpdate = true
  group.add(lampPostMesh, lampGlobeMesh, poolMesh)

  // =========================================================================
  // 5. GOLDEN-HOUR ATMOSPHERIC POETRY (5 CROSSED SUNBEAMS + 11 WILD GEESE)
  // =========================================================================
  // 5A. 5 Crossed Soft Shader-Faded Diagonal Golden Sunbeams (ZERO hard edges!)
  const sunBeamMat = makeSoftBeamMaterial('#FFD678', 0.14)
  // Align beam axis with Huxi's golden-hour sun vector (from NW sky (-5.5, 14, -5.44) toward (-1.30, 0, 1.56))
  const sunAxis = new THREE.Vector3(-4.2, 14.0, -7.0).normalize()
  const beamAlign = new THREE.Quaternion().setFromUnitVectors(UP, sunAxis)

  const huxiRiverBeamAnchor = mapPoint([1850, 865])
  const beamSpecs: { x: number; z: number; width: number; height: number }[] = [
    { x: landmarks.library.x, z: landmarks.library.z, width: 1.55, height: 5.2 },
    { x: landmarks.lake.x, z: landmarks.lake.z, width: 1.75, height: 5.4 },
    { x: landmarks.jinLake.x, z: landmarks.jinLake.z, width: 1.55, height: 5.0 },
    { x: landmarks.engineeringLab.x, z: landmarks.engineeringLab.z, width: 1.65, height: 5.2 },
    { x: huxiRiverBeamAnchor.x, z: huxiRiverBeamAnchor.z, width: 1.5, height: 4.9 },
  ]

  const beamParts: THREE.BufferGeometry[] = []
  for (let bi = 0; bi < beamSpecs.length; bi++) {
    const b = beamSpecs[bi]
    for (const crossYaw of [0.32, 0.32 + Math.PI * 0.52]) {
      const p = new THREE.PlaneGeometry(b.width, b.height)
      p.translate(0, b.height * 0.44, 0)
      p.rotateY(crossYaw)
      p.applyQuaternion(beamAlign)
      p.translate(b.x, 0.08, b.z)
      beamParts.push(p)
    }
  }
  const mergedBeams = mergeGeometries(beamParts, false)
  for (const bp of beamParts) bp.dispose()
  if (mergedBeams) {
    const beamMesh = new THREE.Mesh(mergedBeams, sunBeamMat)
    beamMesh.renderOrder = 4
    group.add(beamMesh)
  }

  // 5B. Animated V-Formation Flock of 11 Swept-Wing Autumn Wild Geese (南飞秋雁)
  const GOOSE_COUNT = 11
  const gooseParts = buildWildGooseParts()
  const gooseMat = new THREE.MeshLambertMaterial({ vertexColors: true })
  const gooseBodyMesh = new THREE.InstancedMesh(gooseParts.bodyGeo, gooseMat, GOOSE_COUNT)
  const gooseLeftWingMesh = new THREE.InstancedMesh(gooseParts.leftWingGeo, gooseMat, GOOSE_COUNT)
  const gooseRightWingMesh = new THREE.InstancedMesh(gooseParts.rightWingGeo, gooseMat, GOOSE_COUNT)
  gooseBodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  gooseLeftWingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  gooseRightWingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  gooseBodyMesh.frustumCulled = false
  gooseLeftWingMesh.frustumCulled = false
  gooseRightWingMesh.frustumCulled = false
  group.add(gooseBodyMesh, gooseLeftWingMesh, gooseRightWingMesh)

  // Classic chevron V-formation offsets in flock-local space (leader at 0, 5 left + 5 right echelon)
  const gooseSlots = Array.from({ length: GOOSE_COUNT }, (_, i) => {
    if (i === 0) {
      return { lateral: 0, trail: 0, alt: 0.04, scale: 1.08, phase: 0, freq: 5.4 }
    }
    const rank = Math.ceil(i / 2) // 1..5
    const side = i % 2 === 1 ? -1 : 1
    return {
      lateral: side * (rank * 0.255 + (hash(i * 7.3) - 0.5) * 0.035),
      trail: -(rank * 0.31 + (hash(i * 11.7) - 0.5) * 0.04),
      alt: (hash(i * 19.1) - 0.5) * 0.14 - rank * 0.015,
      scale: 0.92 + hash(i * 23.3) * 0.16,
      phase: rank * 0.85 + (side > 0 ? 0.35 : 0),
      freq: 5.2 + (i % 3) * 0.22,
    }
  })

  // Pre-allocated scratch objects for ZERO per-frame allocations inside update(time, mood)
  const updMat = new THREE.Matrix4()
  const updQuat = new THREE.Quaternion()
  const updFlapQ = new THREE.Quaternion()
  const updPos = new THREE.Vector3()
  const updScl = new THREE.Vector3()
  const updEuler = new THREE.Euler(0, 0, 0, 'YXZ')
  const updFwd = new THREE.Vector3()
  const updRight = new THREE.Vector3()
  const zAxis = new THREE.Vector3(0, 0, 1)

  const updateGeese = (time: number) => {
    // Graceful broad elliptical glide over Huxi Campus (t=0 places the chevron high over central campus)
    const theta = 1.92 + time * 0.135
    const cosT = Math.cos(theta)
    const sinT = Math.sin(theta)
    const rx = 4.35
    const rz = 3.35
    const leadX = -0.75 + rx * cosT
    const leadZ = 1.15 + rz * sinT
    const leadY = 2.86 + Math.sin(theta * 2.0) * 0.22

    // Instantaneous flight velocity tangent
    const vx = -rx * sinT
    const vz = rz * cosT
    const speedXZ = Math.hypot(vx, vz) || 1
    updFwd.set(vx / speedXZ, 0, vz / speedXZ)
    updRight.set(-updFwd.z, 0, updFwd.x)
    const heading = Math.atan2(updFwd.x, updFwd.z)
    const bankRoll = 0.14 * Math.cos(theta * 2.0)
    const climbPitch = -0.06 * Math.cos(theta * 2.0)

    for (let i = 0; i < GOOSE_COUNT; i++) {
      const slot = gooseSlots[i]
      const flapPhase = time * slot.freq + slot.phase
      // Realistic asymmetric avian wingbeat (smooth downstroke + gentle glide recovery)
      const flapAngle = Math.sin(flapPhase) * 0.46 - 0.08 * Math.cos(flapPhase * 2.0) + 0.05
      const bodyBob = -Math.sin(flapPhase) * 0.016

      const gx = leadX + updRight.x * slot.lateral + updFwd.x * slot.trail
      const gz = leadZ + updRight.z * slot.lateral + updFwd.z * slot.trail
      const gy = leadY + slot.alt + bodyBob

      updPos.set(gx, gy, gz)
      updScl.setScalar(slot.scale)
      updEuler.set(climbPitch, heading, bankRoll)
      updQuat.setFromEuler(updEuler)

      // Body
      updMat.compose(updPos, updQuat, updScl)
      gooseBodyMesh.setMatrixAt(i, updMat)

      // Left wing (+X local wing hinges around +Z)
      updFlapQ.setFromAxisAngle(zAxis, flapAngle)
      updFlapQ.premultiply(updQuat)
      updMat.compose(updPos, updFlapQ, updScl)
      gooseLeftWingMesh.setMatrixAt(i, updMat)

      // Right wing (-X local wing hinges opposite around +Z)
      updFlapQ.setFromAxisAngle(zAxis, -flapAngle)
      updFlapQ.premultiply(updQuat)
      updMat.compose(updPos, updFlapQ, updScl)
      gooseRightWingMesh.setMatrixAt(i, updMat)
    }
    gooseBodyMesh.instanceMatrix.needsUpdate = true
    gooseLeftWingMesh.instanceMatrix.needsUpdate = true
    gooseRightWingMesh.instanceMatrix.needsUpdate = true
  }

  const update = (time: number, mood: number) => {
    const m = THREE.MathUtils.clamp(mood, 0, 1)
    const warmBreath = 1 + Math.sin(time * 2.1) * 0.055

    // Golden-hour sunbeams glow vividly in day and soften gracefully at autumn twilight
    sunBeamMat.uniforms.uOpacity.value =
      THREE.MathUtils.lerp(0.14, 0.042, m) * (1 + Math.sin(time * 0.55) * 0.08)

    // Lamppost globes, radial amber ground light pools, brass plaque & pergola lanterns blossom at twilight
    lampGlobeMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 2.35, m) * warmBreath
    pergolaLanternMat.emissiveIntensity =
      THREE.MathUtils.lerp(1.05, 2.45, m) * (1 + Math.sin(time * 2.7 + 1.1) * 0.07)
    plaqueFaceMat.emissiveIntensity = THREE.MathUtils.lerp(0.22, 0.52, m)
    poolMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.28, 0.68, m) * warmBreath

    // Animate V-formation flock of 11 wild geese gliding over Huxi autumn sky
    updateGeese(time)
  }

  // Initialize dynamic transforms cleanly for frame 0 (static renders & first paint)
  update(0, 0)

  return {
    group,
    update,
    textures,
    stats: {
      ginkgos: ginkgoSites.length,
      maples: mapleSites.length,
      shrubs: ctx.shrubs.length,
      leafCarpets: carpetSpots.length,
      leafDrifts: driftSpots.length,
      reeds: reedSpots.length,
      benches: benchSites.length,
      lamps: lampSites.length,
      geese: GOOSE_COUNT,
    },
  }
}
