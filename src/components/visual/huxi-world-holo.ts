import { batchStrokes } from './huxi-world-batch'
// Museum-Grade Iron Man JARVIS / Sci-Fi Tactical Holographic CAD War-Room World for CQU Huxi.
// Features depth-sorted translucent X-ray architecture (zero additive white-out), custom orthographic-safe
// Fresnel glass + micro-scanline + synchronized LIDAR shader, color-coded CAD hierarchy (Amber-Gold Hero
// Landmarks, Coral-Orange 8 Campus Gates, Electric Cyan Academic/Dorm Zones, Emerald-Mint Sports Tracks,
// Courts & First Swimming Pool), Yun Lake / Jin Lake Marching-Squares bathymetry & animated Huxi River
// flow chevrons, 3-tier beveled dark-titanium holographic emitter pedestal with counter-rotating 72-tick
// azimuth dial, NE-facing war-room telemetry nameplate, shader-faded volumetric LIDAR sweep, racing
// fiber-optic road data streams, and 6 orbiting multi-ring hero telemetry reticles with HUD callouts.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  asWorld,
  campusMasses,
  fitnessTrailPixels,
  gardenPathPixels,
  huxiRiverCenterline,
  landmarks,
  mapPoint,
  roadPixels,
} from './huxi-layout'
import { gateIds, gatePixel, gateSites, type GateId } from './huxi-gate-survey'
import { huxiJinLake, huxiLake, huxiPerimeter, huxiRiver } from './huxi-world-contours'
import { wetlandRise } from './huxi-zones-south'
import type { HuxiWorldContext, HuxiWorldHandle } from './huxi-world-shared'

type Pt2 = readonly [number, number]

interface ObbZone {
  cx: number
  cz: number
  hw: number
  hd: number
  cos: number
  sin: number
}

interface GateZoneSpec {
  id: GateId
  cx: number
  cz: number
  yawRad: number
  cos: number
  sin: number
  uMin: number
  uMax: number
  vMin: number
  vMax: number
  postH: number
  major: boolean
  /** Direction vector in local (u, v) pointing INTO campus from the exterior approach. */
  inwardU: number
  inwardV: number
  /** Local (u, v) spawn point for pulsing entry chevron. */
  chevU: number
  chevV: number
}

interface DataStream {
  path: THREE.Vector3[]
  speed: number
  offset: number
}

interface GatePulseSpec {
  basePos: THREE.Vector3
  inward: THREE.Vector3
  yaw: number
  scale: number
  phase: number
}

interface HeroSpec {
  code: string
  sub: string
  x: number
  z: number
  roofY: number
  topY: number
  tagSide: 1 | -1
  tagDy: number
}

interface ReticleState {
  x: number
  z: number
  roofY: number
  topY: number
  phase: number
}

const TABLE_CENTER = new THREE.Vector3(-1.3, 0, 1.5)
const TABLE_DECK_Y = -0.45
const HERO_CAM_YAW = 0.62 // NE (+X, +Y, -Z) looking toward SW (-X, +Z)

// 6 Hero landmark orbiting telemetry reticles — verified non-overlapping across 16:9 NE overview
const HERO_SPECS: readonly HeroSpec[] = [
  {
    code: 'SEC-01 // LIBRARY',
    sub: 'YUNHU CORE ARCHIVE',
    x: landmarks.library.x,
    z: landmarks.library.z,
    roofY: 1.72,
    topY: 2.28,
    tagSide: 1,
    tagDy: 0.2,
  },
  {
    code: 'SEC-02 // ENG-LAB',
    sub: 'PENTAGON LANTERN',
    x: landmarks.engineeringLab.x,
    z: landmarks.engineeringLab.z,
    roofY: 1.02,
    topY: 1.66,
    tagSide: 1,
    tagDy: 0.16,
  },
  {
    code: 'SEC-03 // ART HALL',
    sub: 'LAKESIDE GALLERY',
    x: landmarks.art.x,
    z: landmarks.art.z,
    roofY: 0.68,
    topY: 1.32,
    tagSide: -1,
    tagDy: 0.12,
  },
  {
    code: 'SEC-04 // STUDENT CTR',
    sub: 'RED KEEP THEATER',
    x: landmarks.studentCenter.x,
    z: landmarks.studentCenter.z,
    roofY: 0.84,
    topY: 1.48,
    tagSide: -1,
    tagDy: 0.14,
  },
  {
    code: 'SEC-05 // EAST GATE',
    sub: 'MONUMENTAL PORTAL',
    x: landmarks.eastGate.x,
    z: landmarks.eastGate.z,
    roofY: 0.76,
    topY: 1.48,
    tagSide: -1,
    tagDy: 0.16,
  },
  {
    code: 'SEC-06 // NORTH GATE',
    sub: 'UNIVERSITY AVE',
    x: landmarks.northGate.x,
    z: landmarks.northGate.z,
    roofY: 0.34,
    topY: 1.05,
    tagSide: 1,
    tagDy: 0.16,
  },
]

function makeObb(cx: number, cz: number, hw: number, hd: number, bearingDeg: number): ObbZone {
  // Matches k.place(..., bearing): rotation.y = -degToRad(bearing)
  const ry = -THREE.MathUtils.degToRad(bearingDeg)
  return { cx, cz, hw, hd, cos: Math.cos(ry), sin: Math.sin(ry) }
}

function insideObb(x: number, z: number, obb: ObbZone): boolean {
  const dx = x - obb.cx
  const dz = z - obb.cz
  const lx = dx * obb.cos - dz * obb.sin
  const lz = dx * obb.sin + dz * obb.cos
  return Math.abs(lx) <= obb.hw && Math.abs(lz) <= obb.hd
}

function smoothClosedPts(pts: number[][], samples = 96): Pt2[] {
  const curve = new THREE.CatmullRomCurve3(
    pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
  )
  return curve.getPoints(samples).map((v) => [v.x, v.z] as const)
}

function makeShapeGeoXZ(pts: readonly Pt2[], y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
  const geo = new THREE.ShapeGeometry(shape, 24)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  return geo
}

function stadiumOvalXZ(cx: number, cz: number, w: number, d: number, rotY = 0, segs = 60): Pt2[] {
  // Stadium with long axis along local Z when d >= w, or local X when w > d
  const c = Math.cos(rotY)
  const s = Math.sin(rotY)
  const out: Pt2[] = []
  const half = segs >> 1
  if (d >= w) {
    const r = w * 0.5
    const straight = Math.max(0, d * 0.5 - r)
    for (let i = 0; i < segs; i++) {
      const south = i < half
      const t = ((i % half) * Math.PI) / (half - 1) + (south ? 0 : Math.PI)
      const lx = r * Math.cos(t)
      const lz = (south ? straight : -straight) + r * Math.sin(t)
      out.push([cx + lx * c + lz * s, cz - lx * s + lz * c])
    }
  } else {
    const r = d * 0.5
    const straight = Math.max(0, w * 0.5 - r)
    for (let i = 0; i < segs; i++) {
      const east = i < half
      const t = ((i % half) * Math.PI) / (half - 1) + (east ? -Math.PI * 0.5 : Math.PI * 0.5)
      const lx = (east ? straight : -straight) + r * Math.cos(t)
      const lz = r * Math.sin(t)
      out.push([cx + lx * c + lz * s, cz - lx * s + lz * c])
    }
  }
  return out
}

function rectXZ(cx: number, cz: number, w: number, d: number, rotY = 0): Pt2[] {
  const c = Math.cos(rotY)
  const s = Math.sin(rotY)
  const hw = w * 0.5
  const hd = d * 0.5
  const corners: readonly Pt2[] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ]
  return corners.map(([lx, lz]) => [cx + lx * c + lz * s, cz - lx * s + lz * c] as const)
}

function circleXZ(cx: number, cz: number, r: number, segs = 28): Pt2[] {
  return Array.from({ length: segs }, (_, i) => {
    const a = (i * Math.PI * 2) / segs
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as const
  })
}

function localToWorldXZ(cx: number, cz: number, rotY: number, lx: number, lz: number): Pt2 {
  const c = Math.cos(rotY)
  const s = Math.sin(rotY)
  return [cx + lx * c + lz * s, cz - lx * s + lz * c]
}

function pointInPolyXZ(px: number, pz: number, ring: readonly Pt2[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const zi = ring[i][1]
    const xj = ring[j][0]
    const zj = ring[j][1]
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside
    }
  }
  return inside
}

function distToPolyXZ(px: number, pz: number, ring: readonly Pt2[]): number {
  let minD2 = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0]
    const az = ring[j][1]
    const bx = ring[i][0]
    const bz = ring[i][1]
    const dx = bx - ax
    const dz = bz - az
    const len2 = dx * dx + dz * dz
    const t = len2 > 1e-8 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0
    const cx = ax + dx * t - px
    const cz = az + dz * t - pz
    const d2 = cx * cx + cz * cz
    if (d2 < minD2) minD2 = d2
  }
  return Math.sqrt(minD2)
}

/** Exact Marching-Squares iso-contour extraction for non-convex holographic lake bathymetry. */
function extractBathymetryContours(
  outer: readonly Pt2[],
  levels: readonly { dist: number; y: number }[],
): number[][] {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of outer) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  minX -= 0.06
  maxX += 0.06
  minZ -= 0.06
  maxZ += 0.06

  const nx = 48
  const nz = 38
  const dx = (maxX - minX) / nx
  const dz = (maxZ - minZ) / nz
  const sdf = new Float32Array((nx + 1) * (nz + 1))

  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * dz
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ix * dx
      const d = distToPolyXZ(x, z, outer)
      sdf[iz * (nx + 1) + ix] = pointInPolyXZ(x, z, outer) ? d : -d
    }
  }

  const edgesByCase: Record<number, [number, number][]> = {
    1: [[3, 0]],
    2: [[0, 1]],
    3: [[3, 1]],
    4: [[1, 2]],
    6: [[0, 2]],
    7: [[3, 2]],
    8: [[2, 3]],
    9: [[0, 2]],
    11: [[1, 2]],
    12: [[1, 3]],
    13: [[0, 1]],
    14: [[3, 0]],
  }

  const results: number[][] = []
  for (const { dist: iso, y } of levels) {
    const pts: number[] = []
    for (let iz = 0; iz < nz; iz++) {
      const z0 = minZ + iz * dz
      const z1 = z0 + dz
      for (let ix = 0; ix < nx; ix++) {
        const x0 = minX + ix * dx
        const x1 = x0 + dx
        const v0 = sdf[iz * (nx + 1) + ix]
        const v1 = sdf[iz * (nx + 1) + ix + 1]
        const v2 = sdf[(iz + 1) * (nx + 1) + ix + 1]
        const v3 = sdf[(iz + 1) * (nx + 1) + ix]
        const code = (v0 > iso ? 1 : 0) | (v1 > iso ? 2 : 0) | (v2 > iso ? 4 : 0) | (v3 > iso ? 8 : 0)
        if (code === 0 || code === 15) continue

        const edgePt = (e: number): Pt2 => {
          if (e === 0) return [x0 + ((iso - v0) / (v1 - v0 + 1e-9)) * dx, z0]
          if (e === 1) return [x1, z0 + ((iso - v1) / (v2 - v1 + 1e-9)) * dz]
          if (e === 2) return [x0 + ((iso - v3) / (v2 - v3 + 1e-9)) * dx, z1]
          return [x0, z0 + ((iso - v0) / (v3 - v0 + 1e-9)) * dz]
        }

        let pairs: [number, number][]
        if (code === 5) {
          const avg = (v0 + v1 + v2 + v3) * 0.25
          pairs = avg > iso ? [[3, 2], [0, 1]] : [[3, 0], [1, 2]]
        } else if (code === 10) {
          const avg = (v0 + v1 + v2 + v3) * 0.25
          pairs = avg > iso ? [[0, 3], [2, 1]] : [[0, 1], [2, 3]]
        } else {
          pairs = edgesByCase[code]
        }

        for (const [ea, eb] of pairs) {
          const pa = edgePt(ea)
          const pb = edgePt(eb)
          pts.push(pa[0], y, pa[1], pb[0], y, pb[1])
        }
      }
    }
    results.push(pts)
  }
  return results
}

/** Flat sleek V-chevron geometry lying in XZ plane pointing toward +Z. */
function makeChevronGeometry(halfW: number, len: number, thick: number): THREE.BufferGeometry {
  const tipZ = len * 0.55
  const tailZ = -len * 0.45
  const innerTipZ = tipZ - thick * 1.45
  const innerTailZ = tailZ
  const outerW = halfW
  const innerW = Math.max(0.006, halfW - thick * 1.15)
  const positions = new Float32Array([
    0, 0, tipZ,
    -outerW, 0, tailZ,
    -innerW, 0, innerTailZ,
    0, 0, tipZ,
    -innerW, 0, innerTailZ,
    0, 0, innerTipZ,
    0, 0, tipZ,
    innerW, 0, innerTailZ,
    outerW, 0, tailZ,
    0, 0, tipZ,
    0, 0, innerTipZ,
    innerW, 0, innerTailZ,
  ])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  g.computeVertexNormals()
  return g
}

/** Normalize any mesh geometry to non-indexed position + normal + vertex color for clean merging. */
function bakeColoredGeometry(raw: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const nonIdx = raw.index ? raw.toNonIndexed() : raw.clone()
  const pos = nonIdx.attributes.position
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', pos.clone())
  if (nonIdx.attributes.normal) {
    out.setAttribute('normal', nonIdx.attributes.normal.clone())
  } else {
    out.computeVertexNormals()
  }
  const c = new THREE.Color(hex)
  const rgb = new Float32Array(pos.count * 3)
  for (let i = 0; i < rgb.length; i += 3) {
    rgb[i] = c.r
    rgb[i + 1] = c.g
    rgb[i + 2] = c.b
  }
  out.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
  nonIdx.dispose()
  return out
}

/** Build segmented circular arc geometry in XZ plane with baked vertex colors. */
function makeSegmentedArcGeometry(
  innerR: number,
  outerR: number,
  arcs: readonly [number, number][],
  hex: string,
  scaleRgb = 1,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const c = new THREE.Color(hex).multiplyScalar(scaleRgb)
  for (const [startDeg, spanDeg] of arcs) {
    const segs = Math.max(8, Math.round(spanDeg / 3))
    const g = new THREE.RingGeometry(
      innerR,
      outerR,
      segs,
      1,
      THREE.MathUtils.degToRad(startDeg),
      THREE.MathUtils.degToRad(spanDeg),
    )
    g.rotateX(-Math.PI / 2)
    const nonIdx = g.index ? g.toNonIndexed() : g
    const clean = new THREE.BufferGeometry()
    const pos = nonIdx.attributes.position
    clean.setAttribute('position', pos.clone())
    const rgb = new Float32Array(pos.count * 3)
    for (let i = 0; i < rgb.length; i += 3) {
      rgb[i] = c.r
      rgb[i + 1] = c.g
      rgb[i + 2] = c.b
    }
    clean.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    parts.push(clean)
    if (nonIdx !== g) nonIdx.dispose()
    g.dispose()
  }
  const merged = mergeGeometries(parts, false)!
  for (const p of parts) p.dispose()
  return merged
}

/** Build a sleek 3D octahedron wireframe edge prism geometry so all 6 spinning diamonds share 1 InstancedMesh. */
function makeOctahedronWireframeMeshGeo(radius: number, thickness: number): THREE.BufferGeometry {
  const verts = [
    new THREE.Vector3(0, radius, 0),
    new THREE.Vector3(0, -radius, 0),
    new THREE.Vector3(radius, 0, 0),
    new THREE.Vector3(-radius, 0, 0),
    new THREE.Vector3(0, 0, radius),
    new THREE.Vector3(0, 0, -radius),
  ]
  const edges: readonly [number, number][] = [
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [2, 4],
    [4, 3],
    [3, 5],
    [5, 2],
  ]
  const parts: THREE.BufferGeometry[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const dir = new THREE.Vector3()
  const mid = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const m = new THREE.Matrix4()
  const s = new THREE.Vector3(1, 1, 1)

  for (const [ia, ib] of edges) {
    const a = verts[ia]
    const b = verts[ib]
    dir.subVectors(b, a)
    const len = dir.length()
    mid.addVectors(a, b).multiplyScalar(0.5)
    q.setFromUnitVectors(up, dir.normalize())
    const bar = new THREE.BoxGeometry(thickness, len, thickness)
    m.compose(mid, q, s)
    bar.applyMatrix4(m)
    const nonIdx = bar.toNonIndexed()
    bar.dispose()
    const clean = new THREE.BufferGeometry()
    clean.setAttribute('position', nonIdx.attributes.position.clone())
    nonIdx.dispose()
    parts.push(clean)
  }
  const merged = mergeGeometries(parts, false)!
  for (const p of parts) p.dispose()
  return merged
}

/** High-DPI single shared HUD callout code-tag atlas for all 6 Huxi hero landmarks. */
function makeCalloutAtlasTexture(specs: readonly HeroSpec[]): THREE.CanvasTexture {
  const rowH = 128
  const w = 1024
  const h = rowH * specs.length
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, w, h)

  specs.forEach((spec, idx) => {
    const y0 = idx * rowH
    const pad = 10
    const bw = w - pad * 2
    const bh = rowH - pad * 2

    ctx.save()
    ctx.translate(pad, y0 + pad)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(bw - 28, 0)
    ctx.lineTo(bw, 28)
    ctx.lineTo(bw, bh)
    ctx.lineTo(14, bh)
    ctx.lineTo(0, bh - 14)
    ctx.closePath()
    ctx.fillStyle = 'rgba(4, 21, 34, 0.88)'
    ctx.fill()

    ctx.strokeStyle = 'rgba(36, 224, 255, 0.68)'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.fillStyle = '#FFBE42'
    ctx.fillRect(0, 0, 14, bh - 14)

    ctx.fillStyle = '#28F2FF'
    ctx.fillRect(bw - 122, 12, 68, 5)
    ctx.fillStyle = '#FFBE42'
    ctx.fillRect(bw - 46, 12, 14, 5)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = '700 46px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
    ctx.fillStyle = '#FFE7A8'
    ctx.fillText(spec.code, 34, 42, bw - 175)

    ctx.fillStyle = 'rgba(255, 190, 66, 0.36)'
    ctx.fillRect(34, 70, bw - 82, 2)

    ctx.font = '600 24px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
    ctx.fillStyle = '#6CEEFF'
    ctx.fillText(`TARGET LOCK  ·  ${spec.sub}`, 34, 90, bw - 80)

    ctx.restore()
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Sleek dark-glass holographic war-room telemetry nameplate texture for the NE emitter rim. */
function makePedestalPlaqueTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 160
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#041624'
  ctx.fillRect(0, 0, 1024, 160)
  ctx.strokeStyle = '#1CE4FF'
  ctx.lineWidth = 4
  ctx.strokeRect(10, 10, 1004, 140)

  ctx.fillStyle = '#FFBE42'
  ctx.fillRect(10, 10, 42, 6)
  ctx.fillRect(972, 10, 42, 6)
  ctx.fillRect(10, 144, 42, 6)
  ctx.fillRect(972, 144, 42, 6)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 44px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
  ctx.fillStyle = '#DFFBFF'
  ctx.fillText('CQU HUXI  //  HOLO-CAD WAR-ROOM', 512, 62, 940)

  ctx.font = '600 24px "Spline Sans Mono", "JetBrains Mono", ui-monospace, monospace'
  ctx.fillStyle = '#68DDF2'
  ctx.fillText('CHONGQING UNIVERSITY  ·  29.596°N 106.298°E  ·  EST. 1929', 512, 114, 940)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Accumulator for vertex-colored CAD LineSegments (merges color-coded hierarchies into 1 draw call). */
function createColoredLineBuilder() {
  const pos: number[] = []
  const col: number[] = []
  const tmp = new THREE.Color()

  function setHex(hex: string, scale = 1) {
    tmp.set(hex).multiplyScalar(scale)
  }

  function seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    pos.push(ax, ay, az, bx, by, bz)
    col.push(tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b)
  }

  function ring(pts: readonly Pt2[], y: number, closed = true) {
    const n = pts.length
    if (n < 2) return
    const count = closed ? n : n - 1
    for (let i = 0; i < count; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % n]
      seg(a[0], y, a[1], b[0], y, b[1])
    }
  }

  function pushRawSegments(raw: readonly number[], hex: string, scale = 1) {
    setHex(hex, scale)
    for (let i = 0; i < raw.length; i += 6) {
      seg(raw[i], raw[i + 1], raw[i + 2], raw[i + 3], raw[i + 4], raw[i + 5])
    }
  }

  function build(opacity: number, renderOrder: number, additive = false): THREE.LineSegments | undefined {
    if (!pos.length) return undefined
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    const lines = new THREE.LineSegments(geo, mat)
    lines.renderOrder = renderOrder
    return lines
  }

  return { setHex, seg, ring, pushRawSegments, build }
}

export function buildHuxiHoloWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-holo-world'
  const textures: THREE.Texture[] = []

  // Shared synchronized uniforms across Fresnel X-Ray architecture, water, projector cone, and LIDAR sweep
  const uTime = { value: 0 }
  const uMood = { value: 0 }
  const uScanCenter = { value: new THREE.Vector2(TABLE_CENTER.x, TABLE_CENTER.z) }
  const scanYaw = -0.45
  const scanNormal2D = new THREE.Vector2(Math.sin(scanYaw), Math.cos(scanYaw))
  const uScanDir = { value: scanNormal2D.clone() }

  // =========================================================================
  // 0. Semantic Classification Zones (8 Gates + 7 Hero Landmarks)
  // =========================================================================
  const gateBoundsTable: Record<
    GateId,
    {
      uMin: number
      uMax: number
      vMin: number
      vMax: number
      postH: number
      major: boolean
      inwardU: number
      inwardV: number
      chevU: number
      chevV: number
    }
  > = {
    eastGate: {
      uMin: -1.34,
      uMax: 1.34,
      vMin: -0.28,
      vMax: 0.36,
      postH: 0.44,
      major: true,
      inwardU: 0,
      inwardV: -1,
      chevU: 0,
      chevV: 0.54,
    },
    historicGate: {
      uMin: -0.18,
      uMax: 0.18,
      vMin: -0.4,
      vMax: 0.14,
      postH: 0.3,
      major: false,
      inwardU: -1,
      inwardV: 0,
      chevU: 0.34,
      chevV: -0.13,
    },
    northGate: {
      uMin: -0.52,
      uMax: 0.28,
      vMin: -0.08,
      vMax: 0.24,
      postH: 0.32,
      major: true,
      inwardU: 0,
      inwardV: 1,
      chevU: -0.12,
      chevV: -0.26,
    },
    northSmallGate: {
      uMin: -0.2,
      uMax: 0.12,
      vMin: -0.08,
      vMax: 0.16,
      postH: 0.24,
      major: false,
      inwardU: 0,
      inwardV: 1,
      chevU: -0.04,
      chevV: -0.24,
    },
    north2Gate: {
      uMin: -0.16,
      uMax: 0.16,
      vMin: -0.06,
      vMax: 0.12,
      postH: 0.2,
      major: false,
      inwardU: 0,
      inwardV: 1,
      chevU: 0,
      chevV: -0.22,
    },
    west1Gate: {
      uMin: -0.26,
      uMax: 0.28,
      vMin: -0.18,
      vMax: 0.16,
      postH: 0.26,
      major: true,
      inwardU: 0,
      inwardV: -1,
      chevU: 0,
      chevV: 0.34,
    },
    west2Gate: {
      uMin: -0.18,
      uMax: 0.18,
      vMin: -0.18,
      vMax: 0.14,
      postH: 0.22,
      major: false,
      inwardU: 0,
      inwardV: -1,
      chevU: 0,
      chevV: 0.3,
    },
    west3Gate: {
      uMin: -0.18,
      uMax: 0.22,
      vMin: -0.16,
      vMax: 0.12,
      postH: 0.22,
      major: false,
      inwardU: 0,
      inwardV: -1,
      chevU: 0,
      chevV: 0.28,
    },
  }

  const gateZones: GateZoneSpec[] = gateIds.map((id) => {
    const center = mapPoint(gatePixel(id, 0, 0))
    const yawRad = THREE.MathUtils.degToRad(gateSites[id].yaw)
    const b = gateBoundsTable[id]
    return {
      id,
      cx: center.x,
      cz: center.z,
      yawRad,
      cos: Math.cos(yawRad),
      sin: Math.sin(yawRad),
      ...b,
    }
  })

  // Precise oriented hero landmark footprints (library, art, engineeringLab, studentCenter, collegeComplex, sports, secondTennis)
  const heroObbs: ObbZone[] = [
    // Library + north lakeside pergola
    makeObb(landmarks.library.x, landmarks.library.z - 0.12, 0.86, 0.62, 0),
    // Art College galleries (stops cleanly west of historicGate at x = +2.90)
    makeObb(landmarks.art.x + 0.04, landmarks.art.z - 0.06, 0.61, 0.61, 0),
    // Engineering Lab (pentagon lantern + 4 C-wings)
    makeObb(landmarks.engineeringLab.x, landmarks.engineeringLab.z, 0.81, 0.59, -12),
    // College Complex (5 south-facing fingers + spine)
    makeObb(landmarks.collegeComplex.x, landmarks.collegeComplex.z, 1.12, 0.4, -24),
    // Sports Centre (curved roof + finned lower wing)
    makeObb(landmarks.sports.x + 0.1, landmarks.sports.z - 0.04, 0.8, 0.66, 0),
    // Second Tennis Shell Domes
    makeObb(landmarks.secondTennis.x, landmarks.secondTennis.z, 0.42, 0.34, -16),
  ]

  // Student Center has 2 distinct sculptural lobes (SW circular Red Keep + NE pointed lens hall)
  // Using dual circular zones avoids spilling into adjacent Canteen 3 to the southeast.
  const scRedKeepX = landmarks.studentCenter.x - 0.33
  const scRedKeepZ = landmarks.studentCenter.z + 0.265
  const scLensX = landmarks.studentCenter.x + 0.31
  const scLensZ = landmarks.studentCenter.z - 0.335
  const scLinkX = landmarks.studentCenter.x
  const scLinkZ = landmarks.studentCenter.z - 0.025

  function classifyArch(wx: number, wz: number): 0 | 1 | 2 {
    // 1. Check all 8 Campus Gates first (Coral-Orange #FF6B4A)
    for (let i = 0; i < gateZones.length; i++) {
      const g = gateZones[i]
      const dx = wx - g.cx
      const dz = wz - g.cz
      const u = dx * g.cos - dz * g.sin
      const v = dx * g.sin + dz * g.cos
      if (u >= g.uMin && u <= g.uMax && v >= g.vMin && v <= g.vMax) return 2
    }

    // 2. Check Student Center dual lobes (Amber-Gold #FFBE42)
    const dRed2 = (wx - scRedKeepX) * (wx - scRedKeepX) + (wz - scRedKeepZ) * (wz - scRedKeepZ)
    if (dRed2 <= 0.48 * 0.48) return 1
    const dLens2 = (wx - scLensX) * (wx - scLensX) + (wz - scLensZ) * (wz - scLensZ)
    if (dLens2 <= 0.47 * 0.47) return 1
    const dLink2 = (wx - scLinkX) * (wx - scLinkX) + (wz - scLinkZ) * (wz - scLinkZ)
    if (dLink2 <= 0.31 * 0.31) return 1

    // 3. Check remaining 6 Hero Landmarks (Amber-Gold #FFBE42)
    for (let i = 0; i < heroObbs.length; i++) {
      if (insideObb(wx, wz, heroObbs[i])) return 1
    }

    // 4. Teaching, Science & Dormitory Zones (Electric Cyan #1BE8FF)
    return 0
  }

  // =========================================================================
  // 1. Depth-Sorted 3-Pass Translucent X-Ray Architecture (ZERO White Blowout!)
  // =========================================================================
  const cyanWirePts: number[] = []
  const heroWirePts: number[] = []
  const gateWirePts: number[] = []
  const volumeParts: THREE.BufferGeometry[] = []

  const foliageSet = new Set<THREE.Object3D>(ctx.foliageMeshes)
  const instMat = new THREE.Matrix4()
  const worldMat = new THREE.Matrix4()
  const normMat3 = new THREE.Matrix3()
  const v0 = new THREE.Vector3()
  const v1 = new THREE.Vector3()
  const v2 = new THREE.Vector3()
  const n0 = new THREE.Vector3()
  const n1 = new THREE.Vector3()
  const n2 = new THREE.Vector3()

  function pushVolumeGeometry(raw: THREE.BufferGeometry, category: number) {
    const nonIdx = raw.index ? raw.toNonIndexed() : raw
    const posAttr = nonIdx.attributes.position
    if (!posAttr || posAttr.count === 0) {
      if (nonIdx !== raw) nonIdx.dispose()
      return
    }
    const clean = new THREE.BufferGeometry()
    clean.setAttribute('position', posAttr.clone())
    if (nonIdx.attributes.normal) {
      clean.setAttribute('normal', nonIdx.attributes.normal.clone())
    } else {
      clean.computeVertexNormals()
    }
    const catArr = new Float32Array(posAttr.count)
    catArr.fill(category)
    clean.setAttribute('aCategory', new THREE.BufferAttribute(catArr, 1))
    volumeParts.push(clean)
    if (nonIdx !== raw) nonIdx.dispose()
  }

  const staticPosBuckets: [number[], number[], number[]] = [[], [], []]
  const staticNormBuckets: [number[], number[], number[]] = [[], [], []]

  ctx.campusGroup.updateMatrixWorld(true)
  ctx.campusGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    if (foliageSet.has(obj)) return
    if (obj.name === 'campus-letterpress') return
    let p: THREE.Object3D | null = obj
    while (p && p !== ctx.campusGroup) {
      if (!p.visible) return
      p = p.parent
    }

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
    if (!mat || mat instanceof THREE.ShaderMaterial) return
    const cls = Number(mat.userData?.huxiSurfaceClass ?? 0)
    // Only extract architectural structures (class 0 solid or class 5 glazing)
    if (cls !== 0 && cls !== 5) return

    const g = obj.geometry
    const posAttr = g.attributes.position
    if (!posAttr || posAttr.count === 0) return

    if (!g.boundingBox) g.computeBoundingBox()
    const bb = g.boundingBox!
    const bw = bb.max.x - bb.min.x
    const bh = bb.max.y - bb.min.y
    const bd = bb.max.z - bb.min.z

    if (obj instanceof THREE.InstancedMesh) {
      // Skip 2D flat dorm window panes (the crisp wall solid behind them carries the clean X-ray silhouette)
      if (bd < 1e-4 || bw < 1e-4 || bh < 1e-4) return

      const baseEdges = new THREE.EdgesGeometry(g, 20)
      const ep = baseEdges.attributes.position
      const wireDests = [cyanWirePts, heroWirePts, gateWirePts]

      const baseNonIdx = g.index ? g.toNonIndexed() : g
      const bPos = baseNonIdx.attributes.position
      const bNorm = baseNonIdx.attributes.normal
      const vertCount = bPos.count

      // Group instances of this InstancedMesh by category to reduce temporary geometry allocations
      const instPosBuckets: [number[], number[], number[]] = [[], [], []]
      const instNormBuckets: [number[], number[], number[]] = [[], [], []]

      for (let i = 0; i < obj.count; i++) {
        obj.getMatrixAt(i, instMat)
        worldMat.multiplyMatrices(obj.matrixWorld, instMat)
        const e = worldMat.elements
        const sx = Math.hypot(e[0], e[1], e[2]) * bw
        const sy = Math.hypot(e[4], e[5], e[6]) * bh
        const sz = Math.hypot(e[8], e[9], e[10]) * bd
        const wx = e[12]
        const wy = e[13]
        const wz = e[14]
        const yHalf = 0.5 * (Math.abs(e[1]) * bw + Math.abs(e[5]) * bh + Math.abs(e[9]) * bd)
        const yMax = wy + yHalf

        const cat = classifyArch(wx, wz)

        // Skip flat ground paint, court markings, swim deck decals, and zebra stripes
        if (yMax < 0.115 && yHalf * 2 < 0.025) continue

        // Sort extents (a <= b <= c) to strip sub-pixel mullions / micro-slivers cleanly
        let dMin = sx
        let dMid = sy
        let dMax = sz
        if (dMin > dMid) {
          const t = dMin
          dMin = dMid
          dMid = t
        }
        if (dMid > dMax) {
          const t = dMid
          dMid = dMax
          dMax = t
        }
        if (dMin > dMid) {
          const t = dMin
          dMin = dMid
          dMid = t
        }

        // Dense dorm/academic zones: strip 0.012-0.015 facade mullions & wire fences so blocks read razor-clean
        if (cat === 0 && dMin < 0.019 && dMid < 0.024) continue
        if (cat === 0 && dMax < 0.045) continue
        // Gates: strip sub-pixel ashlar mortar slivers & tiny bollards while retaining piers, beams & screen webs
        if (cat === 2 && dMin < 0.01 && dMid < 0.018) continue
        if (cat === 2 && dMax < 0.036 && dMin < 0.016) continue
        // Hero landmarks: retain vertical Library copper fins & Art trusses, strip only microscopic debris
        if (cat === 1 && dMin < 0.011 && dMid < 0.014) continue

        // Emit crisp CAD edge wireframes
        const dest = wireDests[cat]
        for (let k = 0; k < ep.count; k += 2) {
          v0.fromBufferAttribute(ep, k).applyMatrix4(worldMat)
          v1.fromBufferAttribute(ep, k + 1).applyMatrix4(worldMat)
          dest.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z)
        }

        // Accumulate X-ray volume triangles with exact transformed world normals
        normMat3.getNormalMatrix(worldMat)
        const pDest = instPosBuckets[cat]
        const nDest = instNormBuckets[cat]
        for (let vi = 0; vi < vertCount; vi++) {
          v0.fromBufferAttribute(bPos, vi).applyMatrix4(worldMat)
          pDest.push(v0.x, v0.y, v0.z)
          if (bNorm) {
            n0.fromBufferAttribute(bNorm, vi).applyMatrix3(normMat3).normalize()
            nDest.push(n0.x, n0.y, n0.z)
          }
        }
      }

      for (let cat = 0; cat < 3; cat++) {
        const pArr = instPosBuckets[cat]
        if (!pArr.length) continue
        const sub = new THREE.BufferGeometry()
        sub.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3))
        if (instNormBuckets[cat].length === pArr.length) {
          sub.setAttribute('normal', new THREE.Float32BufferAttribute(instNormBuckets[cat], 3))
        } else {
          sub.computeVertexNormals()
        }
        pushVolumeGeometry(sub, cat)
        sub.dispose()
      }

      if (baseNonIdx !== g) baseNonIdx.dispose()
      baseEdges.dispose()
    } else {
      // Non-instanced static/curved geometry (Sports Center curved roof, Student Center drums & lens hall,
      // Second Tennis hemispherical domes, stepped fountains, bridges)
      const normAttr = g.attributes.normal
      normMat3.getNormalMatrix(obj.matrixWorld)
      const triCount = g.index?.count ?? posAttr.count

      for (let j = 0; j < triCount; j += 3) {
        const ia = g.index?.getX(j) ?? j
        const ib = g.index?.getX(j + 1) ?? j + 1
        const ic = g.index?.getX(j + 2) ?? j + 2
        v0.fromBufferAttribute(posAttr, ia).applyMatrix4(obj.matrixWorld)
        v1.fromBufferAttribute(posAttr, ib).applyMatrix4(obj.matrixWorld)
        v2.fromBufferAttribute(posAttr, ic).applyMatrix4(obj.matrixWorld)

        const maxY = Math.max(v0.y, v1.y, v2.y)
        const minY = Math.min(v0.y, v1.y, v2.y)
        // Skip flat ground decals (Yun Lake white rim ribbon, flat track lane rings, flat court discs)
        if (maxY < 0.108 && maxY - minY < 0.018) continue

        const cx = (v0.x + v1.x + v2.x) / 3
        const cz = (v0.z + v1.z + v2.z) / 3
        const cat = classifyArch(cx, cz)

        staticPosBuckets[cat].push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z)
        if (normAttr) {
          n0.fromBufferAttribute(normAttr, ia).applyMatrix3(normMat3).normalize()
          n1.fromBufferAttribute(normAttr, ib).applyMatrix3(normMat3).normalize()
          n2.fromBufferAttribute(normAttr, ic).applyMatrix3(normMat3).normalize()
          staticNormBuckets[cat].push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z)
        } else {
          n1.subVectors(v1, v0)
          n2.subVectors(v2, v0)
          n0.crossVectors(n1, n2).normalize()
          staticNormBuckets[cat].push(n0.x, n0.y, n0.z, n0.x, n0.y, n0.z, n0.x, n0.y, n0.z)
        }
      }
    }
  })

  // Extract edges + smooth-normal volumes for all non-instanced architecture
  const staticWireDests = [cyanWirePts, heroWirePts, gateWirePts]
  for (let cat = 0; cat < 3; cat++) {
    const pArr = staticPosBuckets[cat]
    if (!pArr.length) continue
    const sub = new THREE.BufferGeometry()
    sub.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3))
    sub.setAttribute('normal', new THREE.Float32BufferAttribute(staticNormBuckets[cat], 3))
    pushVolumeGeometry(sub, cat)

    const edges = new THREE.EdgesGeometry(sub, 20)
    const ep = edges.attributes.position
    const dest = staticWireDests[cat]
    for (let i = 0; i < ep.count; i++) {
      dest.push(ep.getX(i), ep.getY(i), ep.getZ(i))
    }
    edges.dispose()
    sub.dispose()
  }

  if (volumeParts.length) {
    const mergedVol = mergeGeometries(volumeParts, false)!
    for (const part of volumeParts) part.dispose()

    // Pass 1: Depth-writing dark-translucent occluder core (cleanly occludes rear wireframes!)
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#031522'),
      transparent: true,
      opacity: 0.54,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 4,
    })
    const coreMesh = new THREE.Mesh(mergedVol, coreMat)
    coreMesh.renderOrder = 3
    group.add(coreMesh)

    // Pass 2: Orthographic-safe Fresnel X-Ray glass ShaderMaterial (rim glow + micro-scanlines + live LIDAR band)
    const fresnelMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
      toneMapped: true,
      uniforms: {
        uTime,
        uMood,
        uScanCenter,
        uScanDir,
        uTableCenter: { value: new THREE.Vector2(TABLE_CENTER.x, TABLE_CENTER.z) },
        uCyanRim: { value: new THREE.Color('#1EEAFF') },
        uCyanBody: { value: new THREE.Color('#084B68') },
        uHeroRim: { value: new THREE.Color('#FFBE42') },
        uHeroBody: { value: new THREE.Color('#593809') },
        uGateRim: { value: new THREE.Color('#FF6B4A') },
        uGateBody: { value: new THREE.Color('#571D12') },
        uScanCol: { value: new THREE.Color('#6EFFFF') },
      },
      vertexShader: `
        attribute float aCategory;
        varying float vCat;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vCat = aCategory;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewDir = projectionMatrix[3][3] > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime, uMood;
        uniform vec2 uScanCenter, uScanDir, uTableCenter;
        uniform vec3 uCyanRim, uCyanBody;
        uniform vec3 uHeroRim, uHeroBody;
        uniform vec3 uGateRim, uGateBody;
        uniform vec3 uScanCol;
        varying float vCat;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vec3 N = normalize(vViewNormal) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.1);

          float isHero = smoothstep(0.5, 0.9, vCat) * (1.0 - smoothstep(1.2, 1.6, vCat));
          float isGate = smoothstep(1.5, 1.9, vCat);
          vec3 rimCol = mix(mix(uCyanRim, uHeroRim, isHero), uGateRim, isGate);
          vec3 bodyCol = mix(mix(uCyanBody, uHeroBody, isHero), uGateBody, isGate);

          // Delicate horizontal holographic scanline micro-bands
          float scanBands = 0.5 + 0.5 * sin(vWorldPos.y * 138.0 - uTime * 2.4);
          float microLine = smoothstep(0.58, 0.96, scanBands);

          // Elevation + roof readability boost
          float elev = smoothstep(0.04, 1.35, vWorldPos.y);
          float roofFace = smoothstep(0.65, 0.95, abs(normalize(vWorldNormal).y));

          // Live synchronized LIDAR plane intersection band sweeping across facades
          float scanSigned = dot(vWorldPos.xz - uScanCenter, uScanDir);
          float scanBand = exp(-pow(scanSigned * 4.0, 2.0)) * smoothstep(8.46, 7.35, length(vWorldPos.xz - uTableCenter));

          float moodBoost = 1.0 + uMood * 0.12;
          float baseAlpha = mix(0.11, 0.22, isHero) + isGate * 0.14;
          float alpha = baseAlpha
            + fresnel * mix(0.43, 0.56, max(isHero, isGate))
            + microLine * 0.075
            + roofFace * 0.055
            + scanBand * 0.36;
          alpha = clamp(alpha * moodBoost, 0.0, 0.74);

          vec3 col = mix(bodyCol, rimCol, clamp(fresnel * 0.86 + elev * 0.28 + microLine * 0.22 + roofFace * 0.18, 0.0, 1.0));
          col = mix(col, uScanCol, scanBand * 0.68);

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    const fresnelMesh = new THREE.Mesh(mergedVol, fresnelMat)
    fresnelMesh.renderOrder = 4
    group.add(fresnelMesh)
  }

  // Pass 3a: Electric Cyan (#1BE8FF) CAD Wireframes (NormalBlending = ZERO white blowout!)
  let cyanLines: THREE.LineSegments | undefined
  if (cyanWirePts.length) {
    const cyanGeo = new THREE.BufferGeometry()
    cyanGeo.setAttribute('position', new THREE.Float32BufferAttribute(cyanWirePts, 3))
    cyanLines = new THREE.LineSegments(
      cyanGeo,
      new THREE.LineBasicMaterial({
        color: new THREE.Color('#1BE8FF'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    )
    cyanLines.renderOrder = 5
    group.add(cyanLines)
  }

  // Pass 3b + All 8 Campus Gate Perimeter L-Brackets (merged into 1 crisp vertex-colored NormalBlending LineSegments!)
  const accentLines = createColoredLineBuilder()
  accentLines.pushRawSegments(heroWirePts, '#FFBE42', 1.0)
  accentLines.pushRawSegments(gateWirePts, '#FF6B4A', 1.0)

  const gatePulses: GatePulseSpec[] = []
  accentLines.setHex('#FF6B4A', 0.96)
  for (let gi = 0; gi < gateZones.length; gi++) {
    const g = gateZones[gi]
    const yGround = 0.034
    const padU = g.major ? 0.07 : 0.05
    const padV = g.major ? 0.06 : 0.05
    const u0 = g.uMin - padU
    const u1 = g.uMax + padU
    const v0g = g.vMin - padV
    const v1g = g.vMax + padV
    const armU = Math.min(0.24, (u1 - u0) * 0.34)
    const armV = Math.min(0.16, (v1g - v0g) * 0.38)

    const toW = (u: number, v: number): Pt2 => [
      g.cx + u * g.cos + v * g.sin,
      g.cz - u * g.sin + v * g.cos,
    ]

    // 4 tactical perimeter L-brackets + vertical entry stanchions on exterior side
    const corners: readonly [number, number, number, number][] = [
      [u0, v0g, 1, 1],
      [u1, v0g, -1, 1],
      [u1, v1g, -1, -1],
      [u0, v1g, 1, -1],
    ]
    for (const [cu, cv, du, dv] of corners) {
      const cPt = toW(cu, cv)
      const uPt = toW(cu + du * armU, cv)
      const vPt = toW(cu, cv + dv * armV)
      accentLines.seg(cPt[0], yGround, cPt[1], uPt[0], yGround, uPt[1])
      accentLines.seg(cPt[0], yGround, cPt[1], vPt[0], yGround, vPt[1])

      // Exterior-side corners get slender vertical entry reticle stanchions
      const isOuter =
        g.inwardV < 0
          ? cv === v1g
          : g.inwardV > 0
            ? cv === v0g
            : cu === u1
      if (isOuter) {
        const yTop = yGround + g.postH
        accentLines.seg(cPt[0], yGround, cPt[1], cPt[0], yTop, cPt[1])
        accentLines.seg(cPt[0], yTop, cPt[1], uPt[0], yTop, uPt[1])
      }
    }

    // Subtle ground gate threshold perimeter box
    accentLines.ring([toW(u0, v0g), toW(u1, v0g), toW(u1, v1g), toW(u0, v1g)], 0.028, true)

    // Pulsing inward entry chevron positioned outside the gate pointing strictly INTO campus
    const spawn = toW(g.chevU, g.chevV)
    const inTarget = toW(g.chevU + g.inwardU * 0.2, g.chevV + g.inwardV * 0.2)
    const inward = new THREE.Vector3(inTarget[0] - spawn[0], 0, inTarget[1] - spawn[1]).normalize()
    gatePulses.push({
      basePos: new THREE.Vector3(spawn[0], 0.052, spawn[1]),
      inward,
      yaw: Math.atan2(inward.x, inward.z),
      scale: g.major ? 1.18 : 0.88,
      phase: gi * 0.85,
    })
  }
  const accentLineMesh = accentLines.build(0.94, 5, false)
  if (accentLineMesh) group.add(accentLineMesh)
  batchStrokes(group, cyanLines, accentLineMesh)

  // =========================================================================
  // 2. Emerald-Mint (#26F2B0) Sports Tracks, Courts & First Swimming Pool CAD
  // =========================================================================
  const sportFillGeos: THREE.BufferGeometry[] = []
  const sportLines = createColoredLineBuilder()

  const addCourtCad = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    rotY: number,
    kind: 'basketball' | 'tennis' | 'football' | 'badminton',
  ) => {
    const y = 0.032
    sportLines.setHex('#26F2B0', 1.0)
    sportLines.ring(rectXZ(cx, cz, w * 0.92, d * 0.92, rotY), y, true)
    sportLines.setHex('#26F2B0', 0.62)
    if (d >= w) {
      const a = localToWorldXZ(cx, cz, rotY, -w * 0.45, 0)
      const b = localToWorldXZ(cx, cz, rotY, w * 0.45, 0)
      sportLines.seg(a[0], y, a[1], b[0], y, b[1])
      if (kind === 'basketball' || kind === 'football') {
        sportLines.ring(circleXZ(cx, cz, w * 0.14, 18), y, true)
        for (const s of [-1, 1]) {
          const kp = localToWorldXZ(cx, cz, rotY, 0, s * d * 0.34)
          sportLines.ring(rectXZ(kp[0], kp[1], w * 0.38, d * 0.18, rotY), y, true)
        }
      } else {
        for (const s of [-1, 1]) {
          const sa = localToWorldXZ(cx, cz, rotY, -w * 0.42, s * d * 0.22)
          const sb = localToWorldXZ(cx, cz, rotY, w * 0.42, s * d * 0.22)
          sportLines.seg(sa[0], y, sa[1], sb[0], y, sb[1])
        }
      }
    } else {
      const a = localToWorldXZ(cx, cz, rotY, 0, -d * 0.45)
      const b = localToWorldXZ(cx, cz, rotY, 0, d * 0.45)
      sportLines.seg(a[0], y, a[1], b[0], y, b[1])
      sportLines.ring(circleXZ(cx, cz, d * 0.14, 18), y, true)
    }
  }

  const addStadiumCad = (cx: number, cz: number, w: number, d: number, rotY = 0) => {
    const outer = stadiumOvalXZ(cx, cz, w, d, rotY, 64)
    sportFillGeos.push(makeShapeGeoXZ(outer, 0.022))

    // 4 concentric Emerald-Mint track lane ovals
    sportLines.setHex('#26F2B0', 1.0)
    for (let i = 0; i < 4; i++) {
      const inset = i * Math.min(w, d) * 0.052
      sportLines.ring(stadiumOvalXZ(cx, cz, w - inset * 2, d - inset * 2, rotY, 60), 0.032, true)
    }

    // Inner football pitch markings
    const pitchW = w * 0.52
    const pitchD = d * 0.58
    sportLines.setHex('#26F2B0', 0.92)
    sportLines.ring(rectXZ(cx, cz, pitchW, pitchD, rotY), 0.034, true)
    sportLines.setHex('#26F2B0', 0.64)
    const hA = localToWorldXZ(cx, cz, rotY, -pitchW * 0.5, 0)
    const hB = localToWorldXZ(cx, cz, rotY, pitchW * 0.5, 0)
    sportLines.seg(hA[0], 0.034, hA[1], hB[0], 0.034, hB[1])
    sportLines.ring(circleXZ(cx, cz, pitchW * 0.2, 24), 0.034, true)
    for (const side of [-1, 1]) {
      const pen = localToWorldXZ(cx, cz, rotY, 0, side * (pitchD * 0.5 - pitchD * 0.1))
      sportLines.ring(rectXZ(pen[0], pen[1], pitchW * 0.56, pitchD * 0.2, rotY), 0.034, true)
      const goal = localToWorldXZ(cx, cz, rotY, 0, side * (pitchD * 0.5 - pitchD * 0.04))
      sportLines.ring(rectXZ(goal[0], goal[1], pitchW * 0.28, pitchD * 0.08, rotY), 0.034, true)
    }
  }

  // 2a. East Main Athletics Track (north-south oval beside Sports Centre)
  addStadiumCad(landmarks.track.x, landmarks.track.z, 1.08, 1.76, 0)

  // 2b. East Meiyuan Multi-Sport Courts Complex
  {
    const cx = landmarks.courts.x
    const cz = landmarks.courts.z
    sportFillGeos.push(makeShapeGeoXZ(rectXZ(cx + 0.025, cz - 0.05, 1.68, 1.92), 0.021))
    sportLines.setHex('#26F2B0', 0.6)
    sportLines.ring(rectXZ(cx + 0.025, cz - 0.05, 1.68, 1.92), 0.029, true)
    for (let i = 0; i < 5; i++) addCourtCad(cx - 0.62 + i * 0.225, cz - 0.79, 0.195, 0.32, 0, 'tennis')
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 5; col++) {
        addCourtCad(cx - 0.62 + col * 0.225, cz - 0.4 + row * 0.36, 0.195, 0.31, 0, 'basketball')
      }
    }
    for (const zOff of [-0.572, 0.535]) addCourtCad(cx + 0.785, cz + zOff, 0.336, 0.704, 0, 'football')
    sportLines.setHex('#26F2B0', 0.85)
    sportLines.ring(circleXZ(cx + 0.785, cz - 0.017, 0.135, 24), 0.032, true)
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        addCourtCad(cx - 0.56 + col * 0.26, cz + 0.39 + row * 0.25, 0.2, 0.2, 0, 'badminton')
      }
    }
  }

  // 2c. Surveyed campusMasses sports tracks, court complexes & First Swimming Pool
  for (const [kind, px, py, width, depth, bearing] of campusMasses) {
    if (kind !== 'track' && kind !== 'courts' && kind !== 'swim') continue
    const { x: cx, z: cz } = mapPoint([px, py])
    const w = width / 100
    const d = depth / 100
    const rotY = -THREE.MathUtils.degToRad(bearing)

    if (kind === 'track') {
      addStadiumCad(cx, cz, w, d, rotY)
    } else if (kind === 'courts') {
      sportFillGeos.push(makeShapeGeoXZ(rectXZ(cx, cz, w, d, rotY), 0.021))
      sportLines.setHex('#26F2B0', 0.68)
      sportLines.ring(rectXZ(cx, cz, w, d, rotY), 0.029, true)
      const [nx, nz] =
        px === 1089 ? [5, 3] : px === 1019 ? [1, 5] : py < 400 ? [2, 1] : [3, 3]
      const cw = w / nx
      const cd = d / nz
      for (let r = 0; r < nz; r++) {
        for (let c = 0; c < nx; c++) {
          const p = localToWorldXZ(cx, cz, rotY, (c + 0.5) * cw - w * 0.5, (r + 0.5) * cd - d * 0.5)
          addCourtCad(p[0], p[1], cw * 0.9, cd * 0.9, rotY, 'basketball')
        }
      }
    } else if (kind === 'swim') {
      // First Swimming Pool: outer deck frame + dual Olympic/training basins + 10 glowing lane ropes
      sportFillGeos.push(makeShapeGeoXZ(rectXZ(cx, cz, w, d, rotY), 0.022))
      sportLines.setHex('#26F2B0', 0.92)
      sportLines.ring(rectXZ(cx, cz, w, d, rotY), 0.031, true)
      const poolD = d * 0.89
      for (const lx of [-0.085, 0.18]) {
        const pc = localToWorldXZ(cx, cz, rotY, lx, 0)
        sportLines.setHex('#26F2B0', 1.0)
        sportLines.ring(rectXZ(pc[0], pc[1], 0.218, poolD, rotY), 0.035, true)
        sportLines.setHex('#38F8D8', 0.65)
        for (let lane = 1; lane < 6; lane++) {
          const u = lx - 0.109 + (lane * 0.218) / 6
          const la = localToWorldXZ(cx, cz, rotY, u, -poolD * 0.48)
          const lb = localToWorldXZ(cx, cz, rotY, u, poolD * 0.48)
          sportLines.seg(la[0], 0.035, la[1], lb[0], 0.035, lb[1])
        }
      }
    }
  }

  if (sportFillGeos.length) {
    const mergedSports = mergeGeometries(sportFillGeos, false)!
    for (const sg of sportFillGeos) sg.dispose()
    const sportPadMesh = new THREE.Mesh(
      mergedSports,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#062D26'),
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    sportPadMesh.renderOrder = 2
    group.add(sportPadMesh)
  }
  const sportLineMesh = sportLines.build(0.88, 2, false)
  if (sportLineMesh) group.add(sportLineMesh)

  // =========================================================================
  // 3. Holographic Water Bathymetry (Yun Lake, Jin Lake) & Animated Huxi River
  // =========================================================================
  const yunLakeSmooth = smoothClosedPts(huxiLake, 96)
  const jinLakeSmooth = smoothClosedPts(huxiJinLake, 96)
  const riverPoly: Pt2[] = huxiRiver.map(([x, z]) => [x, z] as const)

  const waterParts = [
    makeShapeGeoXZ(yunLakeSmooth, 0.025),
    makeShapeGeoXZ(jinLakeSmooth, 0.024),
    makeShapeGeoXZ(riverPoly, 0.023),
  ]
  const mergedWater = mergeGeometries(waterParts, false)!
  for (const wp of waterParts) wp.dispose()

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
    uniforms: {
      uTime,
      uScanCenter,
      uScanDir,
      uDeep: { value: new THREE.Color('#062A3E') },
      uHighlight: { value: new THREE.Color('#1ACCE8') },
      uScanCol: { value: new THREE.Color('#78FFFF') },
      uYunCenter: { value: new THREE.Vector2(landmarks.lake.x, landmarks.lake.z) },
      uJinCenter: { value: new THREE.Vector2(landmarks.jinLake.x, landmarks.jinLake.z) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uScanCenter, uScanDir, uYunCenter, uJinCenter;
      uniform vec3 uDeep, uHighlight, uScanCol;
      varying vec3 vWorldPos;
      void main() {
        float flowWave = 0.5 + 0.5 * sin(vWorldPos.x * 8.5 + vWorldPos.z * 6.5 + uTime * 2.5 + sin(vWorldPos.z * 4.5) * 1.3);
        float rYun = 0.5 + 0.5 * sin(length(vWorldPos.xz - uYunCenter) * 18.0 - uTime * 2.1);
        float rJin = 0.5 + 0.5 * sin(length(vWorldPos.xz - uJinCenter) * 16.0 - uTime * 1.9);
        vec2 g = abs(fract(vWorldPos.xz * 4.2 - 0.5) - 0.5) / max(fwidth(vWorldPos.xz * 4.2), vec2(0.001));
        float gridLine = 1.0 - smoothstep(0.0, 1.35, min(g.x, g.y));

        float scanSigned = dot(vWorldPos.xz - uScanCenter, uScanDir);
        float scanGlow = exp(-pow(scanSigned * 3.8, 2.0));

        vec3 col = mix(uDeep, uHighlight, flowWave * 0.15 + max(rYun, rJin) * 0.10 + gridLine * 0.18);
        col = mix(col, uScanCol, scanGlow * 0.46);
        float alpha = clamp(0.76 + gridLine * 0.08 + scanGlow * 0.15, 0.0, 0.92);

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const waterMesh = new THREE.Mesh(mergedWater, waterMat)
  waterMesh.renderOrder = 2
  group.add(waterMesh)

  // Merged shorelines + stepped Marching-Squares bathymetry contours + Huxi River flow channels
  const waterLines = createColoredLineBuilder()
  waterLines.setHex('#48F6FF', 1.0)
  waterLines.ring(yunLakeSmooth, 0.032, true)
  waterLines.ring(jinLakeSmooth, 0.031, true)
  waterLines.ring(riverPoly, 0.03, true)

  // Yun Lake fountain sonar ring
  const yunFountain = mapPoint([1793, 636])
  waterLines.setHex('#58FAFF', 0.85)
  waterLines.ring(circleXZ(yunFountain.x, yunFountain.z, 0.16, 28), 0.033, true)

  // Yun Lake stepped concentric bathymetric contour rings
  const yunLevels = [
    { dist: 0.06, y: 0.03, hex: '#38E8FF', scale: 0.92 },
    { dist: 0.13, y: 0.029, hex: '#24D2F2', scale: 0.8 },
    { dist: 0.21, y: 0.028, hex: '#16B6DE', scale: 0.68 },
    { dist: 0.3, y: 0.027, hex: '#0F94C0', scale: 0.56 },
    { dist: 0.4, y: 0.026, hex: '#0B78A0', scale: 0.46 },
  ] as const
  extractBathymetryContours(yunLakeSmooth, yunLevels).forEach((pts, idx) => {
    waterLines.pushRawSegments(pts, yunLevels[idx].hex, yunLevels[idx].scale)
  })

  // Jin Lake stepped concentric bathymetric contour rings
  const jinLevels = [
    { dist: 0.055, y: 0.029, hex: '#38E8FF', scale: 0.9 },
    { dist: 0.12, y: 0.028, hex: '#22D0F0', scale: 0.76 },
    { dist: 0.19, y: 0.027, hex: '#14B2DA', scale: 0.64 },
    { dist: 0.27, y: 0.026, hex: '#0E8EB8', scale: 0.52 },
  ] as const
  extractBathymetryContours(jinLakeSmooth, jinLevels).forEach((pts, idx) => {
    waterLines.pushRawSegments(pts, jinLevels[idx].hex, jinLevels[idx].scale)
  })

  // Huxi River parallel bathymetric flow channels + smooth centerline path for 20 animated flow chevrons
  const riverCurve = new THREE.CatmullRomCurve3(
    asWorld(huxiRiverCenterline).map(([x, z]) => new THREE.Vector3(x, 0.038, z)),
    false,
    'centripetal',
  )
  const riverPath = riverCurve.getSpacedPoints(220)
  waterLines.setHex('#1AD4F2', 0.58)
  const flowSamples = 72
  let prevLx = 0
  let prevLz = 0
  let prevRx = 0
  let prevRz = 0
  for (let i = 0; i <= flowSamples; i++) {
    const u = i / flowSamples
    const pt = riverCurve.getPointAt(u)
    const tan = riverCurve.getTangentAt(u)
    const nx = -tan.z * 0.082
    const nz = tan.x * 0.082
    const lx = pt.x + nx
    const lz = pt.z + nz
    const rx = pt.x - nx
    const rz = pt.z - nz
    if (i > 0) {
      waterLines.seg(prevLx, 0.028, prevLz, lx, 0.028, lz)
      waterLines.seg(prevRx, 0.028, prevRz, rx, 0.028, rz)
    }
    prevLx = lx
    prevLz = lz
    prevRx = rx
    prevRz = rz
  }
  const waterLineMesh = waterLines.build(0.92, 2, false)
  if (waterLineMesh) group.add(waterLineMesh)

  // Shared AdditiveBlending InstancedMesh for 20 animated Huxi River cyan chevrons + 8 pulsing coral Gate chevrons
  const riverChevronCount = 20
  const totalChevrons = riverChevronCount + gatePulses.length
  const chevGeo = makeChevronGeometry(0.105, 0.205, 0.034)
  const chevMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  chevMat.forceSinglePass = true
  const chevInst = new THREE.InstancedMesh(chevGeo, chevMat, totalChevrons)
  chevInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  chevInst.frustumCulled = false
  chevInst.renderOrder = 6
  const riverChevCol = new THREE.Color('#66FFFF')
  const gateChevCol = new THREE.Color('#FF6B4A')
  for (let i = 0; i < totalChevrons; i++) {
    chevInst.setColorAt(i, i < riverChevronCount ? riverChevCol : gateChevCol)
  }
  group.add(chevInst)

  // =========================================================================
  // 4. 3-Tier Circular Titanium Holographic Emitter Table & Azimuth Dial
  // =========================================================================
  // 4a. Dark translucent campus ground baseplate (depth-writing, pushed back cleanly)
  const perimPts: Pt2[] = huxiPerimeter.map(([x, z]) => [x, z] as const)
  const basePlateGeo = makeShapeGeoXZ(perimPts, 0.01)
  const basePlateMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#041522'),
    transparent: true,
    opacity: 0.82,
    depthWrite: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 6,
  })
  basePlateMat.forceSinglePass = true
  const basePlateMesh = new THREE.Mesh(basePlateGeo, basePlateMat)
  basePlateMesh.renderOrder = 1
  group.add(basePlateMesh)

  const tableGroup = new THREE.Group()
  tableGroup.position.copy(TABLE_CENTER)
  group.add(tableGroup)

  // 4b. Tier 1 — Beveled Dark-Titanium Emitter Collar + Recessed Deck + 12 Emitter Pods + 24 Conduit Clamps + Plaque Cradle
  const titaniumParts: THREE.BufferGeometry[] = []
  const tmpM = new THREE.Matrix4()
  const tmpQ = new THREE.Quaternion()
  const tmpP = new THREE.Vector3()
  const tmpS = new THREE.Vector3(1, 1, 1)
  const yAxis = new THREE.Vector3(0, 1, 0)

  const latheProfile = [
    new THREE.Vector2(8.58, -0.4),
    new THREE.Vector2(8.66, -0.39),
    new THREE.Vector2(8.74, -0.32),
    new THREE.Vector2(9.2, -0.32),
    new THREE.Vector2(9.38, -0.43),
    new THREE.Vector2(9.34, -0.54),
    new THREE.Vector2(8.7, -0.54),
    new THREE.Vector2(8.58, -0.48),
    new THREE.Vector2(8.58, -0.4),
  ]
  const collarRaw = new THREE.LatheGeometry(latheProfile, 96)
  titaniumParts.push(bakeColoredGeometry(collarRaw, '#112332'))
  collarRaw.dispose()

  // Recessed optical projector deck floor at y = -0.45
  const deckRaw = new THREE.CylinderGeometry(8.62, 8.62, 0.08, 96)
  deckRaw.translate(0, TABLE_DECK_Y, 0)
  titaniumParts.push(bakeColoredGeometry(deckRaw, '#05101B'))
  deckRaw.dispose()

  // 12 radial mechanical optical emitter pods around Tier 1 collar
  const podCount = 12
  const opticsParts: THREE.BufferGeometry[] = []
  for (let i = 0; i < podCount; i++) {
    const a = (i * Math.PI * 2) / podCount
    tmpQ.setFromAxisAngle(yAxis, -a)

    const podRaw = new THREE.BoxGeometry(0.46, 0.15, 0.36)
    tmpM.compose(tmpP.set(Math.cos(a) * 9.14, -0.34, Math.sin(a) * 9.14), tmpQ, tmpS)
    podRaw.applyMatrix4(tmpM)
    titaniumParts.push(bakeColoredGeometry(podRaw, '#173145'))
    podRaw.dispose()

    const lensRaw = new THREE.BoxGeometry(0.095, 0.058, 0.24)
    tmpM.compose(tmpP.set(Math.cos(a) * 8.91, -0.32, Math.sin(a) * 8.91), tmpQ, tmpS)
    lensRaw.applyMatrix4(tmpM)
    const lensClean = lensRaw.toNonIndexed()
    lensRaw.dispose()
    const cleanOptic = new THREE.BufferGeometry()
    cleanOptic.setAttribute('position', lensClean.attributes.position.clone())
    lensClean.dispose()
    opticsParts.push(cleanOptic)
  }

  // 24 radial conduit clamps locking Tier 2 cyan energy ring
  const clampCount = 24
  for (let i = 0; i < clampCount; i++) {
    const a = (i * Math.PI * 2) / clampCount
    tmpQ.setFromAxisAngle(yAxis, -a)
    const clampRaw = new THREE.BoxGeometry(0.2, 0.055, 0.09)
    tmpM.compose(tmpP.set(Math.cos(a) * 8.635, -0.302, Math.sin(a) * 8.635), tmpQ, tmpS)
    clampRaw.applyMatrix4(tmpM)
    titaniumParts.push(bakeColoredGeometry(clampRaw, '#13283A'))
    clampRaw.dispose()
  }

  // NE-facing War-Room Telemetry Nameplate housing seated flush on the NNE titanium collar rim
  // Verified NDC ≈ (+0.30, -0.77) & strut radii r ∈ [8.87, 9.15] solidly on collar top [8.74..9.20]!
  const plaqueLocalPos = new THREE.Vector3(1.96, -0.16, -8.75) // world (+0.66, -0.16, -7.25)
  const plaqueEuler = new THREE.Euler(-0.38, Math.PI - 0.38, 0, 'YXZ')
  const plaqueQuat = new THREE.Quaternion().setFromEuler(plaqueEuler)
  const plaqueMat4 = new THREE.Matrix4().compose(plaqueLocalPos, plaqueQuat, tmpS)
  const plaqueW = 3.12
  const plaqueH = 0.42
  const plaqueD = 0.095

  const housingRaw = new THREE.BoxGeometry(plaqueW + 0.06, plaqueH + 0.05, plaqueD)
  housingRaw.applyMatrix4(plaqueMat4)
  titaniumParts.push(bakeColoredGeometry(housingRaw, '#123044'))
  housingRaw.dispose()

  // Twin mounting struts anchoring nameplate cradle directly into titanium collar top
  for (const sx of [-0.85, 0.85]) {
    const strutRaw = new THREE.BoxGeometry(0.14, 0.22, 0.14)
    const localAnchor = new THREE.Vector3(sx, -0.17, -0.02).applyQuaternion(plaqueQuat).add(plaqueLocalPos)
    strutRaw.translate(localAnchor.x, localAnchor.y, localAnchor.z)
    titaniumParts.push(bakeColoredGeometry(strutRaw, '#102636'))
    strutRaw.dispose()
  }

  const mergedTitanium = mergeGeometries(titaniumParts, false)!
  for (const tp of titaniumParts) tp.dispose()
  const titaniumMesh = new THREE.Mesh(
    mergedTitanium,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.74,
    }),
  )
  titaniumMesh.renderOrder = 0
  tableGroup.add(titaniumMesh)

  // Glowing NE-facing telemetry nameplate front glass face (`CQU HUXI // HOLO-CAD WAR-ROOM`)
  const plaqueTex = makePedestalPlaqueTexture()
  textures.push(plaqueTex)
  const plaqueFrontGeo = new THREE.PlaneGeometry(plaqueW, plaqueH)
  plaqueFrontGeo.translate(0, 0, plaqueD * 0.5 + 0.005)
  plaqueFrontGeo.applyMatrix4(plaqueMat4)
  const plaqueFrontMesh = new THREE.Mesh(
    plaqueFrontGeo,
    new THREE.MeshBasicMaterial({
      map: plaqueTex,
      transparent: true,
      opacity: 0.96,
    }),
  )
  plaqueFrontMesh.name = 'collector-inscription'
  plaqueFrontMesh.renderOrder = 2
  tableGroup.add(plaqueFrontMesh)

  // 4c. Tier 2 — Glowing Cyan Inner Energy Conduit Ring + 12 Optical Emitter Lenses (1 merged draw call!)
  const conduitRaw = new THREE.RingGeometry(8.56, 8.71, 96)
  conduitRaw.rotateX(-Math.PI / 2)
  conduitRaw.translate(0, -0.312, 0)
  const conduitNonIdx = conduitRaw.toNonIndexed()
  conduitRaw.dispose()
  const cleanConduit = new THREE.BufferGeometry()
  cleanConduit.setAttribute('position', conduitNonIdx.attributes.position.clone())
  conduitNonIdx.dispose()
  opticsParts.push(cleanConduit)

  const mergedOptics = mergeGeometries(opticsParts, false)!
  for (const op of opticsParts) op.dispose()
  const opticsMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#22EEFF'),
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  opticsMat.forceSinglePass = true
  const opticsMesh = new THREE.Mesh(mergedOptics, opticsMat)
  opticsMesh.renderOrder = 2
  tableGroup.add(opticsMesh)

  // 4d. Tier 3 — Counter-Rotating 72-Tick Azimuth Dial & Segmented Cyan/Amber Radar Arcs
  const azimuthOuter = new THREE.Group()
  azimuthOuter.position.y = -0.26
  tableGroup.add(azimuthOuter)

  const dialLines = createColoredLineBuilder()
  dialLines.setHex('#26EAFF', 1.0)
  dialLines.ring(circleXZ(0, 0, 8.8, 144), 0, true)
  dialLines.ring(circleXZ(0, 0, 9.06, 144), 0, true)
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI * 2) / 72
    const major = i % 6 === 0
    const med = i % 3 === 0
    const rIn = major ? 8.72 : med ? 8.8 : 8.85
    const rOut = major ? 9.14 : med ? 9.04 : 8.98
    dialLines.setHex(major ? '#FFBE42' : '#26EAFF', major ? 1.0 : med ? 0.88 : 0.65)
    dialLines.seg(Math.cos(a) * rIn, 0, Math.sin(a) * rIn, Math.cos(a) * rOut, 0, Math.sin(a) * rOut)
  }
  // 4 luminous amber-gold cardinal compass pointers integrated into outer azimuth dial
  dialLines.setHex('#FFBE42', 1.0)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const tx = -sa
    const tz = ca
    const tipX = ca * 9.12
    const tipZ = sa * 9.12
    const tailX = ca * 9.36
    const tailZ = sa * 9.36
    const lX = tailX + tx * 0.13
    const lZ = tailZ + tz * 0.13
    const rX = tailX - tx * 0.13
    const rZ = tailZ - tz * 0.13
    dialLines.seg(tipX, 0.005, tipZ, lX, 0.005, lZ)
    dialLines.seg(tipX, 0.005, tipZ, rX, 0.005, rZ)
    dialLines.seg(lX, 0.005, lZ, rX, 0.005, rZ)
  }
  const outerDialMesh = dialLines.build(0.8, 2, false)
  if (outerDialMesh) azimuthOuter.add(outerDialMesh)

  const azimuthInner = new THREE.Group()
  azimuthInner.position.y = -0.238
  tableGroup.add(azimuthInner)

  const radarParts = [
    makeSegmentedArcGeometry(
      8.44,
      8.53,
      [
        [8, 52],
        [96, 68],
        [192, 48],
        [278, 62],
      ],
      '#28F2FF',
      0.85,
    ),
    makeSegmentedArcGeometry(
      9.09,
      9.17,
      [
        [30, 34],
        [150, 26],
        [218, 38],
        [324, 24],
      ],
      '#FFBE42',
      0.9,
    ),
    makeSegmentedArcGeometry(
      6.35,
      6.41,
      [
        [18, 42],
        [135, 36],
        [248, 48],
      ],
      '#1DE6FF',
      0.42,
    ),
  ]
  const mergedRadar = mergeGeometries(radarParts, false)!
  for (const rp of radarParts) rp.dispose()
  const radarMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  radarMat.forceSinglePass = true
  const radarMesh = new THREE.Mesh(mergedRadar, radarMat)
  radarMesh.renderOrder = 2
  azimuthInner.add(radarMesh)

  // 4e. Polar Deck Grid + Circular-Clipped Cartesian Matrix + Perimeter Frame + Fiber-Optic Roads (1 draw call!)
  const groundCad = createColoredLineBuilder()

  // Polar range rings + 12 spokes on recessed deck
  groundCad.setHex('#0D86A8', 0.52)
  for (const r of [2.1, 4.2, 6.3, 8.42]) {
    groundCad.ring(circleXZ(TABLE_CENTER.x, TABLE_CENTER.z, r, 96), -0.395, true)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    groundCad.seg(
      TABLE_CENTER.x + Math.cos(a) * 1.15,
      -0.395,
      TABLE_CENTER.z + Math.sin(a) * 1.15,
      TABLE_CENTER.x + Math.cos(a) * 8.46,
      -0.395,
      TABLE_CENTER.z + Math.sin(a) * 8.46,
    )
  }

  // Circular-clipped Cartesian CAD matrix at campus grade (zero lines poking past emitter ring!)
  groundCad.setHex('#0D86A8', 0.42)
  const clipR = 8.38
  for (let c = -8.0; c <= 8.01; c += 0.85) {
    const span = Math.sqrt(Math.max(0, clipR * clipR - c * c))
    if (span > 0.25) {
      groundCad.seg(
        TABLE_CENTER.x + c,
        0.015,
        TABLE_CENTER.z - span,
        TABLE_CENTER.x + c,
        0.015,
        TABLE_CENTER.z + span,
      )
      groundCad.seg(
        TABLE_CENTER.x - span,
        0.015,
        TABLE_CENTER.z + c,
        TABLE_CENTER.x + span,
        0.015,
        TABLE_CENTER.z + c,
      )
    }
  }

  // Double-elevation Huxi campus perimeter hologram frame + vertical stanchions
  groundCad.setHex('#24DDF8', 0.94)
  for (let i = 0; i < perimPts.length; i++) {
    const a = perimPts[i]
    const b = perimPts[(i + 1) % perimPts.length]
    groundCad.seg(a[0], 0.022, a[1], b[0], 0.022, b[1])
    groundCad.seg(a[0], -0.2, a[1], b[0], -0.2, b[1])
    if (i % 2 === 0) {
      groundCad.seg(a[0], -0.39, a[1], a[0], 0.022, a[1])
    }
  }

  // Glowing fiber-optic road network (`roadPixels` + east ceremonial avenue + park walks)
  const streams: DataStream[] = []
  const majorAvenues = [
    ...roadPixels,
    [
      [1956, 637],
      [2090, 637],
      [2168, 637],
    ],
  ]
  groundCad.setHex('#18CEF0', 0.9)
  for (let rIdx = 0; rIdx < majorAvenues.length; rIdx++) {
    const worldPts = asWorld(majorAvenues[rIdx])
    const curve = new THREE.CatmullRomCurve3(
      worldPts.map(([x, z]) => new THREE.Vector3(x, 0.026 + wetlandRise(x, z), z)),
      false,
      'centripetal',
    )
    const sampled = curve.getSpacedPoints(72)
    for (let i = 0; i < sampled.length - 1; i++) {
      const pa = sampled[i]
      const pb = sampled[i + 1]
      groundCad.seg(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z)
    }
    const packetPath = curve.getSpacedPoints(120).map((pt) => new THREE.Vector3(pt.x, pt.y + 0.018, pt.z))
    streams.push({
      path: packetPath,
      speed: 0.12 + (rIdx % 5) * 0.028,
      offset: (rIdx * 0.17) % 1,
    })
  }

  groundCad.setHex('#0E7C9C', 0.54)
  for (const pathRaw of [...gardenPathPixels, fitnessTrailPixels]) {
    const worldPts = asWorld(pathRaw)
    if (worldPts.length < 2) continue
    const curve = new THREE.CatmullRomCurve3(
      worldPts.map(([x, z]) => new THREE.Vector3(x, 0.025 + wetlandRise(x, z), z)),
      false,
      'centripetal',
    )
    const sampled = curve.getSpacedPoints(36)
    for (let i = 0; i < sampled.length - 1; i++) {
      const pa = sampled[i]
      const pb = sampled[i + 1]
      groundCad.seg(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z)
    }
  }

  const groundCadMesh = groundCad.build(0.72, 2, false)
  if (groundCadMesh) group.add(groundCadMesh)
  batchStrokes(group, sportLineMesh, waterLineMesh, groundCadMesh)

  // 4f. Subtle Shader-Faded Upward Volumetric Projector Light Cone
  const coneGeo = new THREE.CylinderGeometry(8.62, 7.18, 0.58, 72, 1, true)
  coneGeo.translate(0, -0.12, 0)
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uTime,
      uColor: { value: new THREE.Color('#1BE8FF') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vAngle;
      void main() {
        vUv = uv;
        vAngle = atan(position.z, position.x);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vAngle;
      void main() {
        float vFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float rays = 0.62 + 0.38 * sin(vAngle * 24.0 + uTime * 0.55) * sin(vAngle * 9.0 - uTime * 0.35);
        gl_FragColor = vec4(uColor, vFade * rays * 0.12);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const coneMesh = new THREE.Mesh(coneGeo, coneMat)
  coneMesh.renderOrder = 7
  tableGroup.add(coneMesh)

  // =========================================================================
  // 5. Animated Neon Fiber-Optic Data-Packet Streaks Racing Along Huxi Avenues
  // =========================================================================
  const packetsPerStream = 3
  const packetCount = Math.max(1, streams.length * packetsPerStream)
  const packetGeo = new THREE.BoxGeometry(0.052, 0.024, 0.24)
  const packetMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const packetInst = new THREE.InstancedMesh(packetGeo, packetMat, packetCount)
  packetInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  packetInst.frustumCulled = false
  packetInst.renderOrder = 6
  const cyanPacketCol = new THREE.Color('#7DFBFF')
  const goldPacketCol = new THREE.Color('#FFD066')
  for (let i = 0; i < packetCount; i++) {
    packetInst.setColorAt(i, i % 6 === 0 ? goldPacketCol : cyanPacketCol)
  }
  group.add(packetInst)

  // =========================================================================
  // 6. Graceful Shader-Faded Volumetric LIDAR Sweep + Ground Laser Ribbon (1 draw call!)
  // =========================================================================
  const scanPivot = new THREE.Group()
  scanPivot.rotation.y = scanYaw
  group.add(scanPivot)

  const tagPart = (raw: THREE.BufferGeometry, partVal: number): THREE.BufferGeometry => {
    const nonIdx = raw.index ? raw.toNonIndexed() : raw
    const clean = new THREE.BufferGeometry()
    const pos = nonIdx.attributes.position
    clean.setAttribute('position', pos.clone())
    clean.setAttribute('uv', nonIdx.attributes.uv.clone())
    const arr = new Float32Array(pos.count)
    arr.fill(partVal)
    clean.setAttribute('aPart', new THREE.BufferAttribute(arr, 1))
    if (nonIdx !== raw) nonIdx.dispose()
    raw.dispose()
    return clean
  }

  const wallRaw = new THREE.PlaneGeometry(17.6, 2.15)
  wallRaw.translate(0, 1.095, 0) // Bottom at y = 0.02, top at y = 2.17
  const footRaw = new THREE.PlaneGeometry(17.6, 0.46)
  footRaw.rotateX(-Math.PI / 2)
  footRaw.translate(0, 0.032, 0)
  const lidarGeo = mergeGeometries([tagPart(wallRaw, 0), tagPart(footRaw, 1)], false)!

  const lidarMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uTime,
      uTableCenter: { value: new THREE.Vector2(TABLE_CENTER.x, TABLE_CENTER.z) },
      uColor: { value: new THREE.Color('#24F0FF') },
      uLaser: { value: new THREE.Color('#C4FFFF') },
    },
    vertexShader: `
      attribute float aPart;
      varying float vPart;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vPart = aPart;
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uTableCenter;
      uniform vec3 uColor, uLaser;
      varying float vPart;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float radClip = smoothstep(8.46, 7.32, length(vWorldPos.xz - uTableCenter));
        float hFade = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);

        float alpha = 0.0;
        vec3 col = uColor;
        if (vPart < 0.5) {
          // Vertical volumetric LIDAR curtain fading smoothly to 0 at top, bottom, and both ends
          float curtain = exp(-vUv.y * 4.3) * smoothstep(0.0, 0.025, vUv.y) * smoothstep(0.92, 0.22, vUv.y);
          float groundLaser = exp(-pow((vUv.y - 0.012) / 0.016, 2.0));
          float rays = 0.80 + 0.20 * sin(vUv.x * 96.0 + uTime * 3.8);
          alpha = (curtain * 0.25 * rays + groundLaser * 0.78) * hFade * radClip;
          col = mix(uColor, uLaser, clamp(groundLaser * 0.9, 0.0, 1.0));
        } else {
          // Companion glowing ground-intersection laser ribbon
          float d = abs(vUv.y - 0.5) * 2.0;
          float core = exp(-pow(d / 0.14, 2.0));
          float halo = exp(-pow(d / 0.55, 2.0)) * smoothstep(1.0, 0.65, d);
          alpha = (core * 0.74 + halo * 0.25) * hFade * radClip;
          col = mix(uColor, uLaser, core);
        }

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const lidarMesh = new THREE.Mesh(lidarGeo, lidarMat)
  lidarMesh.renderOrder = 7
  scanPivot.add(lidarMesh)

  // =========================================================================
  // 7. 6 Orbiting Multi-Ring Hero Telemetry Reticles + HUD Callout Code Tags
  // =========================================================================
  const calloutAtlas = makeCalloutAtlasTexture(HERO_SPECS)
  textures.push(calloutAtlas)
  const calloutMat = new THREE.MeshBasicMaterial({
    map: calloutAtlas,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: THREE.FrontSide,
  })

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
    uniforms: {
      uColor: { value: new THREE.Color('#FFBE42') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        gl_FragColor = vec4(uColor, vFade * 0.34);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  // Exact NE hero camera direction & right axis so callout cards read cleanly left-to-right
  const heroCamDir = new THREE.Vector3(Math.sin(HERO_CAM_YAW) * 18, 13.8, -Math.cos(HERO_CAM_YAW) * 18).normalize()
  const heroCamRight = new THREE.Vector3().crossVectors(yAxis, heroCamDir).normalize()

  const plumbLines = createColoredLineBuilder()
  plumbLines.setHex('#FFBE42', 1.0)
  const beamGeos: THREE.BufferGeometry[] = []
  const calloutGeos: THREE.BufferGeometry[] = []
  const reticles: ReticleState[] = []

  const tagW = 1.62
  const tagH = 0.25
  const lookHelper = new THREE.Object3D()

  HERO_SPECS.forEach((spec, idx) => {
    const beamH = Math.max(0.28, spec.topY - spec.roofY)

    // Hairline vertical laser plumb-line + roof target lock-on octagonal CAD ring
    plumbLines.setHex('#FFBE42', 1.0)
    plumbLines.seg(spec.x, spec.roofY, spec.z, spec.x, spec.topY - 0.13, spec.z)
    plumbLines.ring(circleXZ(spec.x, spec.z, 0.13, 16), spec.roofY + 0.008, true)
    plumbLines.ring(circleXZ(spec.x, spec.z, 0.085, 16), spec.roofY + 0.008, true)

    // Soft volumetric vertical plumb beam
    const bg = new THREE.CylinderGeometry(0.01, 0.024, beamH, 12, 1, true)
    bg.translate(spec.x, spec.roofY + beamH * 0.5, spec.z)
    beamGeos.push(bg)

    // Non-overlapping HUD callout code tag + crisp L-leader line
    const tagAnchor = new THREE.Vector3(spec.x, spec.topY + spec.tagDy, spec.z).addScaledVector(
      heroCamRight,
      spec.tagSide * 1.06,
    )
    const elbow = new THREE.Vector3(spec.x, spec.topY + spec.tagDy, spec.z).addScaledVector(
      heroCamRight,
      spec.tagSide * 0.24,
    )
    plumbLines.seg(spec.x, spec.topY + 0.09, spec.z, elbow.x, elbow.y, elbow.z)
    plumbLines.seg(
      elbow.x,
      elbow.y,
      elbow.z,
      tagAnchor.x - heroCamRight.x * (spec.tagSide * tagW * 0.5),
      tagAnchor.y,
      tagAnchor.z - heroCamRight.z * (spec.tagSide * tagW * 0.5),
    )

    lookHelper.position.copy(tagAnchor)
    lookHelper.lookAt(
      tagAnchor.x + heroCamDir.x * 6,
      tagAnchor.y + heroCamDir.y * 2.9,
      tagAnchor.z + heroCamDir.z * 6,
    )
    lookHelper.updateMatrix()

    const vTop = 1 - idx / HERO_SPECS.length
    const vBot = 1 - (idx + 1) / HERO_SPECS.length
    for (const flipBack of [false, true]) {
      const card = new THREE.PlaneGeometry(tagW, tagH)
      const uvAttr = card.attributes.uv
      uvAttr.setXY(0, 0, vTop)
      uvAttr.setXY(1, 1, vTop)
      uvAttr.setXY(2, 0, vBot)
      uvAttr.setXY(3, 1, vBot)
      if (flipBack) {
        card.rotateY(Math.PI)
        card.translate(0, 0, -0.002)
      }
      card.applyMatrix4(lookHelper.matrix)
      calloutGeos.push(card)
    }

    reticles.push({
      x: spec.x,
      z: spec.z,
      roofY: spec.roofY,
      topY: spec.topY,
      phase: idx * 1.05,
    })
  })

  const plumbMesh = plumbLines.build(0.88, 8, false)
  if (plumbMesh) group.add(plumbMesh)

  const beamBatch = new THREE.Mesh(mergeGeometries(beamGeos, false)!, beamMat)
  for (const bg of beamGeos) bg.dispose()
  beamBatch.renderOrder = 8
  group.add(beamBatch)

  const calloutBatch = new THREE.Mesh(mergeGeometries(calloutGeos, false)!, calloutMat)
  for (const cg of calloutGeos) cg.dispose()
  calloutBatch.renderOrder = 8
  group.add(calloutBatch)

  // Batched InstancedMeshes for all 6 pulsing lock-on rings, counter-rotating target rings & spinning golden diamonds
  const reticleCount = reticles.length

  const pulseRingGeo = new THREE.RingGeometry(0.14, 0.175, 36).rotateX(-Math.PI / 2)
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFFFFF'),
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  pulseRingMat.forceSinglePass = true
  const pulseInst = new THREE.InstancedMesh(pulseRingGeo, pulseRingMat, reticleCount)
  pulseInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  pulseInst.frustumCulled = false
  pulseInst.renderOrder = 8
  const pulseBaseCol = new THREE.Color('#FFBE42')
  for (let i = 0; i < reticleCount; i++) pulseInst.setColorAt(i, pulseBaseCol)
  group.add(pulseInst)

  const outerRingGeo = makeSegmentedArcGeometry(
    0.25,
    0.29,
    [
      [0, 88],
      [120, 88],
      [240, 88],
    ],
    '#FFBE42',
    1.0,
  )
  const outerRingMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  outerRingMat.forceSinglePass = true
  const outerRingInst = new THREE.InstancedMesh(outerRingGeo, outerRingMat, reticleCount)
  outerRingInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  outerRingInst.frustumCulled = false
  outerRingInst.renderOrder = 8
  group.add(outerRingInst)

  const innerRingGeo = makeSegmentedArcGeometry(
    0.175,
    0.2,
    [
      [25, 130],
      [205, 130],
    ],
    '#46F2FF',
    1.0,
  )
  const innerRingMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  innerRingMat.forceSinglePass = true
  const innerRingInst = new THREE.InstancedMesh(innerRingGeo, innerRingMat, reticleCount)
  innerRingInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  innerRingInst.frustumCulled = false
  innerRingInst.renderOrder = 8
  group.add(innerRingInst)

  const diamondCoreGeo = new THREE.OctahedronGeometry(0.082, 0)
  const diamondCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFBE42'),
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const diamondCoreInst = new THREE.InstancedMesh(diamondCoreGeo, diamondCoreMat, reticleCount)
  diamondCoreInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  diamondCoreInst.frustumCulled = false
  diamondCoreInst.renderOrder = 8
  group.add(diamondCoreInst)

  const diamondWireGeo = makeOctahedronWireframeMeshGeo(0.135, 0.011)
  const diamondWireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FFE27A'),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  })
  const diamondWireInst = new THREE.InstancedMesh(diamondWireGeo, diamondWireMat, reticleCount)
  diamondWireInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  diamondWireInst.frustumCulled = false
  diamondWireInst.renderOrder = 8
  group.add(diamondWireInst)

  // =========================================================================
  // 8. Per-Frame Zero-Allocation Real-Time Holographic Telemetry Animation
  // =========================================================================
  const animMat = new THREE.Matrix4()
  const animQuat = new THREE.Quaternion()
  const animEuler = new THREE.Euler()
  const animPos = new THREE.Vector3()
  const animScale = new THREE.Vector3(1, 1, 1)
  const animCol = new THREE.Color()

  function update(time: number, mood: number) {
    uTime.value = time
    uMood.value = mood

    // 1. Counter-rotating 72-tick azimuth dial & tactical radar arcs
    azimuthOuter.rotation.y = time * 0.055
    azimuthInner.rotation.y = -time * 0.088

    // 2. Smooth volumetric LIDAR sweep across Huxi campus (synchronized with Fresnel & water shaders)
    const sweepDist = ((time * 0.09) % 1) * 16.4 - 8.2
    const sx = TABLE_CENTER.x + sweepDist * scanNormal2D.x
    const sz = TABLE_CENTER.z + sweepDist * scanNormal2D.y
    scanPivot.position.set(sx, 0, sz)
    uScanCenter.value.set(sx, sz)

    // 3. 20 animated cyan flow chevrons drifting downstream along Huxi River + 8 pulsing coral Gate chevrons
    const rn = riverPath.length - 1
    for (let i = 0; i < riverChevronCount; i++) {
      const t = (time * 0.072 + i / riverChevronCount) % 1
      const u = t * rn
      const j = Math.floor(u)
      const pa = riverPath[j]
      const pb = riverPath[Math.min(rn, j + 1)]
      animPos.lerpVectors(pa, pb, u - j)
      const yaw = Math.atan2(pb.x - pa.x, pb.z - pa.z)
      const edgeFade = Math.min(1, t / 0.06, (1 - t) / 0.06)
      const pulse = (0.86 + 0.14 * Math.sin(time * 3.4 + i * 0.85)) * edgeFade
      animQuat.setFromEuler(animEuler.set(0, yaw, 0))
      chevInst.setMatrixAt(i, animMat.compose(animPos, animQuat, animScale.set(pulse, 1, pulse)))
    }
    for (let gi = 0; gi < gatePulses.length; gi++) {
      const gp = gatePulses[gi]
      const drift = ((time * 0.55 + gp.phase) % 1) * 0.16
      animPos.copy(gp.basePos).addScaledVector(gp.inward, drift)
      const pulse = gp.scale * (0.88 + 0.14 * Math.sin(time * 3.2 + gp.phase))
      animQuat.setFromEuler(animEuler.set(0, gp.yaw, 0))
      chevInst.setMatrixAt(
        riverChevronCount + gi,
        animMat.compose(animPos, animQuat, animScale.set(pulse, 1, pulse)),
      )
    }
    chevInst.instanceMatrix.needsUpdate = true

    // 4. Racing neon fiber-optic data-packet streaks along Huxi's surveyed avenues
    let pIdx = 0
    for (let s = 0; s < streams.length; s++) {
      const st = streams[s]
      const n = st.path.length - 1
      for (let kIdx = 0; kIdx < packetsPerStream; kIdx++) {
        const u = ((time * st.speed + st.offset + kIdx / packetsPerStream) % 1) * n
        const j = Math.floor(u)
        const pa = st.path[j]
        const pb = st.path[Math.min(n, j + 1)]
        animPos.lerpVectors(pa, pb, u - j)
        const yaw = Math.atan2(pb.x - pa.x, pb.z - pa.z)
        animQuat.setFromEuler(animEuler.set(0, yaw, 0))
        packetInst.setMatrixAt(pIdx++, animMat.compose(animPos, animQuat, animScale.set(1, 1, 1)))
      }
    }
    if (pIdx > 0) packetInst.instanceMatrix.needsUpdate = true

    // 5. 6 orbiting hero telemetry reticles: bobbing spinning golden diamonds, counter-rotating rings & roof sonar pulses
    for (let i = 0; i < reticleCount; i++) {
      const r = reticles[i]
      const bob = Math.sin(time * 2.2 + r.phase) * 0.06
      const ringY = r.topY + bob * 0.42
      const diamondY = r.topY + bob

      animQuat.setFromEuler(animEuler.set(0, time * 1.45 + r.phase, 0))
      animMat.compose(animPos.set(r.x, diamondY, r.z), animQuat, animScale.set(1, 1, 1))
      diamondCoreInst.setMatrixAt(i, animMat)
      diamondWireInst.setMatrixAt(i, animMat)

      animQuat.setFromEuler(animEuler.set(0, time * 0.72 + r.phase, 0))
      outerRingInst.setMatrixAt(i, animMat.compose(animPos.set(r.x, ringY, r.z), animQuat, animScale.set(1, 1, 1)))

      animQuat.setFromEuler(animEuler.set(0, -time * 1.15 - r.phase, 0))
      innerRingInst.setMatrixAt(i, animMat.compose(animPos.set(r.x, ringY, r.z), animQuat, animScale.set(1, 1, 1)))

      const pCycle = (time * 0.48 + r.phase * 0.3) % 1
      const pScale = 1 + pCycle * 1.95
      const fade = (1 - pCycle) * (1 - pCycle)
      animQuat.identity()
      pulseInst.setMatrixAt(
        i,
        animMat.compose(animPos.set(r.x, r.roofY + 0.01, r.z), animQuat, animScale.set(pScale, 1, pScale)),
      )
      pulseInst.setColorAt(i, animCol.copy(pulseBaseCol).multiplyScalar(fade))
    }
    diamondCoreInst.instanceMatrix.needsUpdate = true
    diamondWireInst.instanceMatrix.needsUpdate = true
    outerRingInst.instanceMatrix.needsUpdate = true
    innerRingInst.instanceMatrix.needsUpdate = true
    pulseInst.instanceMatrix.needsUpdate = true
    if (pulseInst.instanceColor) pulseInst.instanceColor.needsUpdate = true
  }

  // Initialize dynamic instance transforms at t = 0 so first static frame renders cleanly
  update(0, 0)

  return { group, update, textures }
}
