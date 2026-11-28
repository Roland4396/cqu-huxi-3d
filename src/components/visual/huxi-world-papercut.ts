// Museum-Grade Omoshiro Paper-Cut Shadowbox Lightbox World for Chongqing University Huxi Campus.
// Exclusive sculptural module owned by huxi-papercut-sculptor.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bridgePixels, landmarks, mapPoint } from './huxi-layout'
import { huxiJinLake, huxiLake, huxiPerimeter, huxiRiver } from './huxi-world-contours'
import { wetlandRise } from './huxi-zones-south'
import {
  buildHuxiArchOutlines,
  hash,
  makeHuxiPlaqueMesh,
  type HuxiWorldContext,
  type HuxiWorldHandle,
} from './huxi-world-shared'
import type { Canopy } from './huxi-clearance'

type Vec2 = [number, number]

const _tmpCol = new THREE.Color()
const colorHex = (hex: string) => new THREE.Color(hex)

// ── Procedural Tactile Material Textures ─────────────────────────────────────

function makeWalnutTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#3B2114')
  g.addColorStop(0.48, '#4C2D1C')
  g.addColorStop(1, '#331C11')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 256)

  for (let i = 0; i < 76; i++) {
    const y0 = hash(i * 13.7 + 1.1) * 256
    const amp = 2 + hash(i * 29.3 + 2.3) * 9.5
    const freq = 0.008 + hash(i * 7.1 + 0.7) * 0.015
    const phase = hash(i * 41.9) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(0, y0)
    for (let x = 0; x <= 512; x += 16) {
      ctx.lineTo(x, y0 + Math.sin(x * freq + phase) * amp)
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(24,11,5,0.36)' : 'rgba(122,78,46,0.22)'
    ctx.lineWidth = 0.8 + hash(i * 19.1) * 2.4
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeCardstockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#FCF9F3'
  ctx.fillRect(0, 0, 256, 256)

  // Subtle handmade washi / cotton-rag cardstock fibers
  for (let i = 0; i < 680; i++) {
    const x = hash(i * 11.3) * 256
    const y = hash(i * 23.7) * 256
    const len = 3 + hash(i * 31.1) * 9
    const ang = hash(i * 47.9) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(168,142,110,0.088)' : 'rgba(255,252,246,0.16)'
    ctx.lineWidth = 0.65
    ctx.stroke()
  }
  for (let i = 0; i < 420; i++) {
    const x = hash(i * 53.1 + 9) * 256
    const y = hash(i * 67.3 + 4) * 256
    ctx.fillStyle = i % 3 === 0 ? 'rgba(138,112,82,0.068)' : 'rgba(255,255,255,0.10)'
    ctx.fillRect(x, y, 1.4, 1.4)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(0.26, 0.26)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// ── 2D Polygon & Marching-Squares Contour Engine ─────────────────────────────

function pointInPoly(px: number, pz: number, poly: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]
    const [xj, zj] = poly[j]
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi) {
      inside = !inside
    }
  }
  return inside
}

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax
  const dz = bz - az
  const l2 = dx * dx + dz * dz || 1e-12
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2))
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}

function signedDistPoly(px: number, pz: number, poly: Vec2[]): number {
  let d = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i]
    const [bx, bz] = poly[(i + 1) % poly.length]
    const dd = distToSeg(px, pz, ax, az, bx, bz)
    if (dd < d) d = dd
  }
  return pointInPoly(px, pz, poly) ? d : -d
}

function smoothMax(a: number, b: number, k = 0.16): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.max(a, b) + h * h * k * 0.25
}

function signedArea2D(ring: Vec2[]): number {
  let a = 0
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i]
    const [x1, y1] = ring[(i + 1) % ring.length]
    a += x0 * y1 - x1 * y0
  }
  return a * 0.5
}

function chaikinSmooth(
  ring: Vec2[],
  passes: number,
  pinWall?: (x: number, y: number) => boolean,
): Vec2[] {
  let cur = ring
  for (let p = 0; p < passes; p++) {
    if (cur.length < 4) break
    const next: Vec2[] = []
    const n = cur.length
    for (let i = 0; i < n; i++) {
      const a = cur[i]
      const b = cur[(i + 1) % n]
      const pinA = pinWall?.(a[0], a[1]) ?? false
      const pinB = pinWall?.(b[0], b[1]) ?? false
      if (pinA && pinB) {
        next.push(a)
      } else {
        next.push(
          pinA ? a : [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          pinB ? b : [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        )
      }
    }
    cur = next
  }
  return cur
}

function simplifyCollinear(ring: Vec2[], eps = 0.005): Vec2[] {
  if (ring.length < 5) return ring
  const out: Vec2[] = []
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const prev = out.length ? out[out.length - 1] : ring[n - 1]
    const curr = ring[i]
    const next = ring[(i + 1) % n]
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) < eps) continue
    const cross = Math.abs(
      (curr[0] - prev[0]) * (next[1] - prev[1]) - (curr[1] - prev[1]) * (next[0] - prev[0]),
    )
    const base = Math.hypot(next[0] - prev[0], next[1] - prev[1]) || 1
    if (cross / base < eps * 0.35 && out.length > 0) continue
    out.push(curr)
  }
  return out
}

/**
 * Marching Squares iso-contour extractor producing clean nested THREE.Shape polygons.
 * Coordinates are in Shape 2D space `(x, y = -z)` so `geo.rotateX(-Math.PI / 2)` maps
 * Shape `(x, y)` directly to world `(x, 0, -y) = (x, 0, z)`.
 */
function extractContourShapes(
  grid: Float32Array,
  nx: number,
  nz: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  threshold: number,
  smoothPasses = 2,
  minArea = 0.015,
): THREE.Shape[] {
  const dx = (x1 - x0) / nx
  const dz = (z1 - z0) / nz
  const cols = nx + 1
  const val = (ix: number, iz: number) => grid[iz * cols + ix]

  const segNext = new Map<string, string>()
  const edgePt = new Map<string, Vec2>()

  const getH = (ix: number, iz: number): string => {
    const k = `h:${ix}:${iz}`
    if (!edgePt.has(k)) {
      const a = val(ix, iz)
      const b = val(ix + 1, iz)
      const t = Math.max(0.02, Math.min(0.98, (threshold - a) / (b - a || 1e-9)))
      edgePt.set(k, [x0 + (ix + t) * dx, -(z0 + iz * dz)])
    }
    return k
  }
  const getV = (ix: number, iz: number): string => {
    const k = `v:${ix}:${iz}`
    if (!edgePt.has(k)) {
      const a = val(ix, iz)
      const b = val(ix, iz + 1)
      const t = Math.max(0.02, Math.min(0.98, (threshold - a) / (b - a || 1e-9)))
      edgePt.set(k, [x0 + ix * dx, -(z0 + (iz + t) * dz)])
    }
    return k
  }

  const link = (a: string, b: string) => {
    segNext.set(b, a)
  }

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const tl = val(ix, iz) >= threshold ? 8 : 0
      const tr = val(ix + 1, iz) >= threshold ? 4 : 0
      const br = val(ix + 1, iz + 1) >= threshold ? 2 : 0
      const bl = val(ix, iz + 1) >= threshold ? 1 : 0
      const mask = tl | tr | br | bl
      if (mask === 0 || mask === 15) continue

      const T_ = () => getH(ix, iz)
      const R_ = () => getV(ix + 1, iz)
      const B_ = () => getH(ix, iz + 1)
      const L_ = () => getV(ix, iz)

      switch (mask) {
        case 1:
          link(L_(), B_())
          break
        case 2:
          link(B_(), R_())
          break
        case 3:
          link(L_(), R_())
          break
        case 4:
          link(R_(), T_())
          break
        case 5: {
          const mid = (val(ix, iz) + val(ix + 1, iz) + val(ix + 1, iz + 1) + val(ix, iz + 1)) * 0.25
          if (mid >= threshold) {
            link(L_(), T_())
            link(R_(), B_())
          } else {
            link(L_(), B_())
            link(R_(), T_())
          }
          break
        }
        case 6:
          link(B_(), T_())
          break
        case 7:
          link(L_(), T_())
          break
        case 8:
          link(T_(), L_())
          break
        case 9:
          link(T_(), B_())
          break
        case 10: {
          const mid = (val(ix, iz) + val(ix + 1, iz) + val(ix + 1, iz + 1) + val(ix, iz + 1)) * 0.25
          if (mid >= threshold) {
            link(T_(), R_())
            link(B_(), L_())
          } else {
            link(T_(), L_())
            link(B_(), R_())
          }
          break
        }
        case 11:
          link(T_(), R_())
          break
        case 12:
          link(R_(), L_())
          break
        case 13:
          link(R_(), B_())
          break
        case 14:
          link(B_(), L_())
          break
      }
    }
  }

  const visited = new Set<string>()
  const outers: { ring: Vec2[]; area: number }[] = []
  const holes: { ring: Vec2[]; area: number }[] = []

  const epsX = dx * 1.15
  const epsZ = dz * 1.15
  const pinWall = (x: number, y: number) =>
    Math.abs(x - x0) < epsX ||
    Math.abs(x - x1) < epsX ||
    Math.abs(-y - z0) < epsZ ||
    Math.abs(-y - z1) < epsZ

  for (const start of segNext.keys()) {
    if (visited.has(start)) continue
    const raw: Vec2[] = []
    let cur: string | undefined = start
    let guard = 0
    while (cur && !visited.has(cur) && guard++ < 8000) {
      visited.add(cur)
      const pt = edgePt.get(cur)
      if (pt) raw.push(pt)
      cur = segNext.get(cur)
    }
    if (cur !== start || raw.length < 4) continue
    const smoothed = simplifyCollinear(chaikinSmooth(raw, smoothPasses, pinWall), 0.006)
    if (smoothed.length < 3) continue
    const area = signedArea2D(smoothed)
    if (Math.abs(area) < minArea) continue
    if (area > 0) outers.push({ ring: smoothed, area })
    else holes.push({ ring: smoothed, area })
  }

  outers.sort((a, b) => b.area - a.area)
  const shapes = outers.map((o) => {
    const sh = new THREE.Shape()
    sh.moveTo(o.ring[0][0], o.ring[0][1])
    for (let i = 1; i < o.ring.length; i++) sh.lineTo(o.ring[i][0], o.ring[i][1])
    sh.closePath()
    return { sh, ring: o.ring, area: o.area }
  })

  for (const h of holes) {
    const sample = h.ring[0]
    let hostIdx = -1
    let hostArea = Infinity
    for (let i = 0; i < shapes.length; i++) {
      if (shapes[i].area < hostArea && pointInPoly(sample[0], sample[1], shapes[i].ring)) {
        hostIdx = i
        hostArea = shapes[i].area
      }
    }
    if (hostIdx >= 0) {
      const path = new THREE.Path()
      path.moveTo(h.ring[0][0], h.ring[0][1])
      for (let i = 1; i < h.ring.length; i++) path.lineTo(h.ring[i][0], h.ring[i][1])
      path.closePath()
      shapes[hostIdx].sh.holes.push(path)
    }
  }

  return shapes.map((s) => s.sh)
}

// ── Geometry Merging & Vertex-Color Batching Helpers ─────────────────────────

interface ColoredBucket {
  pos: number[]
  norm: number[]
  uv: number[]
  col: number[]
}

function makeBucket(): ColoredBucket {
  return { pos: [], norm: [], uv: [], col: [] }
}

function pushToBucket(
  dst: ColoredBucket,
  pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  norm: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined,
  start: number,
  end: number,
  c: THREE.Color,
) {
  for (let i = start; i < end; i++) {
    dst.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i))
    dst.norm.push(norm.getX(i), norm.getY(i), norm.getZ(i))
    dst.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
    dst.col.push(c.r, c.g, c.b)
  }
}

/** Split an ExtrudeGeometry into textured horizontal caps [0] and toasted cut edges [1] with baked vertex colors. */
function appendExtrudeColored(
  raw: THREE.BufferGeometry,
  topHex: string,
  edgeHex: string,
  topBucket: ColoredBucket,
  edgeBucket: ColoredBucket,
) {
  const g = raw.index ? raw.toNonIndexed() : raw
  const pos = g.attributes.position
  const norm = g.attributes.normal
  const uv = g.attributes.uv
  const topC = _tmpCol.set(topHex).clone()
  const edgeC = _tmpCol.set(edgeHex).clone()
  const groups = g.groups.length ? g.groups : [{ start: 0, count: pos.count, materialIndex: 0 }]
  for (const grp of groups) {
    const isEdge = (grp.materialIndex ?? 0) === 1
    const end = Math.min(pos.count, grp.start + grp.count)
    pushToBucket(isEdge ? edgeBucket : topBucket, pos, norm, uv, grp.start, end, isEdge ? edgeC : topC)
  }
  if (g !== raw) g.dispose()
  raw.dispose()
}

/** Finalize a vertex-colored bucket into a BufferGeometry. */
function finalizeBucketGeo(b: ColoredBucket): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3))
  return g
}

/** Bake an ExtrudeGeometry's face & toasted edge colors plus per-layer emissive weight into a single-material geometry. */
function bakeCurtainGeo(
  raw: THREE.BufferGeometry,
  faceHex: string,
  edgeHex: string,
  emitWeight: number,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw
  const pos = g.attributes.position
  const n = pos.count
  const colors = new Float32Array(n * 3)
  const emits = new Float32Array(n)
  const faceC = _tmpCol.set(faceHex).clone()
  const edgeC = _tmpCol.set(edgeHex).clone()

  const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]
  for (const grp of groups) {
    const isEdge = (grp.materialIndex ?? 0) === 1
    const c = isEdge ? edgeC : faceC
    const eVal = isEdge ? emitWeight * 0.62 : emitWeight
    const end = Math.min(n, grp.start + grp.count)
    for (let i = grp.start; i < end; i++) {
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
      emits[i] = eVal
    }
  }
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2))
  }
  if (!g.attributes.normal) g.computeVertexNormals()
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.setAttribute('aEmit', new THREE.BufferAttribute(emits, 1))
  g.clearGroups()
  if (g !== raw) raw.dispose()
  return g
}

/** Normalize mixed geometries (ExtrudeGeometry + BoxGeometry/CylinderGeometry) for safe merging. */
function mergeClean(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const norm = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g
    if (!ni.attributes.uv) {
      ni.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ni.attributes.position.count * 2), 2))
    }
    if (!ni.attributes.normal) ni.computeVertexNormals()
    ni.clearGroups()
    if (ni !== g) g.dispose()
    return ni
  })
  const merged = mergeGeometries(norm, false)!
  norm.forEach((g) => g.dispose())
  return merged
}

/** Compact a 6-group BoxGeometry plaque into just 2 material groups [front, sides]. */
function compactPlaqueGroups(mesh: THREE.Mesh) {
  const g = mesh.geometry
  if (!Array.isArray(mesh.material) || !g.index) return
  const byMat = new Map<THREE.Material, number[]>()
  for (const grp of g.groups) {
    const m = mesh.material[grp.materialIndex ?? 0]
    let arr = byMat.get(m)
    if (!arr) {
      arr = []
      byMat.set(m, arr)
    }
    for (let i = grp.start; i < grp.start + grp.count; i++) arr.push(g.index.getX(i))
  }
  const packed: number[] = []
  g.clearGroups()
  let matIdx = 0
  for (const arr of byMat.values()) {
    g.addGroup(packed.length, arr.length, matIdx++)
    for (const idx of arr) packed.push(idx)
  }
  g.setIndex(packed)
  mesh.material = [...byMat.keys()]
}

function makeMiterRail(
  a0: Vec2,
  a1: Vec2,
  b1: Vec2,
  b0: Vec2,
  yBot: number,
  yTop: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(a0[0], -a0[1])
  shape.lineTo(a1[0], -a1[1])
  shape.lineTo(b1[0], -b1[1])
  shape.lineTo(b0[0], -b0[1])
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: yTop - yBot, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, yBot, 0)
  return geo
}

function pushMiteredPerimeterRails(
  out: THREE.BufferGeometry[],
  xMinIn: number,
  xMaxIn: number,
  zMinIn: number,
  zMaxIn: number,
  thick: number,
  yBot: number,
  yTopNorth: number,
  yTopSouth: number,
  yTopWest: number,
  yTopEast: number,
) {
  const xMinOut = xMinIn - thick
  const xMaxOut = xMaxIn + thick
  const zMinOut = zMinIn - thick
  const zMaxOut = zMaxIn + thick

  const nwI: Vec2 = [xMinIn, zMinIn]
  const neI: Vec2 = [xMaxIn, zMinIn]
  const seI: Vec2 = [xMaxIn, zMaxIn]
  const swI: Vec2 = [xMinIn, zMaxIn]

  const nwO: Vec2 = [xMinOut, zMinOut]
  const neO: Vec2 = [xMaxOut, zMinOut]
  const seO: Vec2 = [xMaxOut, zMaxOut]
  const swO: Vec2 = [xMinOut, zMaxOut]

  const rails: [Vec2, Vec2, Vec2, Vec2, number][] = [
    [nwO, neO, neI, nwI, yTopNorth], // North (front gallery rim)
    [swI, seI, seO, swO, yTopSouth], // South (back theater cradle)
    [nwO, nwI, swI, swO, yTopWest], // West (back theater cradle)
    [neI, neO, seO, seI, yTopEast], // East (front gallery rim)
  ]
  for (const [p0, p1, p2, p3, top] of rails) {
    out.push(makeMiterRail(p0, p1, p2, p3, yBot, top))
  }
}

// ── Kirie Negative-Space Cutouts & Merged LED Backlight Builder ──────────────

/** Pierced traditional swirling cloud-scroll cutout (xiangyun / kirie negative space). */
function makeCloudCutout(cx: number, cy: number, rx: number, ry: number, flip = 1): THREE.Path {
  const path = new THREE.Path()
  const pts: Vec2[] = []
  const n = 28
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    const lobe =
      1 +
      0.24 * Math.sin(t * 2 + flip * 0.5) +
      0.16 * Math.cos(t * 3 - flip * 0.4) -
      0.1 * Math.sin(t)
    const x = cx + Math.cos(t) * rx * (0.94 + 0.14 * Math.cos(t * 2))
    const y = cy + Math.sin(t) * ry * lobe * (Math.sin(t) > 0 ? 1.15 : 0.62)
    pts.push([x, y])
  }
  if (signedArea2D(pts) > 0) pts.reverse()
  path.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1])
  path.closePath()
  return path
}

/** Tiny laser-cut 4-point diamond starlight pinhole. */
function makeStarCutout(cx: number, cy: number, r: number): THREE.Path {
  const path = new THREE.Path()
  const pts: Vec2[] = []
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const rad = i % 2 === 0 ? r : r * 0.34
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
  }
  if (signedArea2D(pts) > 0) pts.reverse()
  path.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1])
  path.closePath()
  return path
}

interface BacklightBuffers {
  pos: number[]
  uv: number[]
  op: number[]
  botCol: number[]
  topCol: number[]
  idx: number[]
}

/** Append a silhouette-matched LED diffusion curtain sheet into the unified additive backlight mesh. */
function appendBacklightSheet(
  buf: BacklightBuffers,
  span0: number,
  span1: number,
  yBot: number,
  heightFn: (u: number) => number,
  isWest: boolean,
  fixedCoord: number,
  dayOpacity: number,
  duskOpacity: number,
  botHex: string,
  topHex: string,
) {
  const segs = 64
  const baseVert = buf.pos.length / 3
  const cBot = _tmpCol.set(botHex).clone()
  const cTop = _tmpCol.set(topHex).clone()

  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const s = span0 + (span1 - span0) * u
    const hTop = Math.max(yBot + 0.14, heightFn(u))
    for (let row = 0; row <= 1; row++) {
      const y = row === 0 ? yBot : hTop
      if (isWest) buf.pos.push(fixedCoord, y, s)
      else buf.pos.push(s, y, fixedCoord)
      buf.uv.push(u, row)
      buf.op.push(dayOpacity, duskOpacity)
      buf.botCol.push(cBot.r, cBot.g, cBot.b)
      buf.topCol.push(cTop.r, cTop.g, cTop.b)
    }
    if (i < segs) {
      const a = baseVert + i * 2
      buf.idx.push(a, a + 2, a + 3, a, a + 3, a + 1)
    }
  }
}

// ── Artisanal Flat-Faceted Origami Geometries ────────────────────────────────

/** Sharp-creased 4-sided diamond origami cypress tier (non-indexed for crisp fold facets). */
function buildOrigamiDiamondConeGeo(): THREE.BufferGeometry {
  const pos: number[] = []
  const n = 4
  const hTop = 0.64
  const hMid = -0.06
  const hBot = -0.38
  const rMid = 0.56
  const rBot = 0.16

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c)
  }
  for (let i = 0; i < n; i++) {
    const a0 = (i * Math.PI * 2) / n
    const a1 = ((i + 1) * Math.PI * 2) / n
    const am = (a0 + a1) * 0.5
    const p0: [number, number, number] = [Math.cos(a0) * rMid, hMid, Math.sin(a0) * rMid]
    const p1: [number, number, number] = [Math.cos(a1) * rMid, hMid, Math.sin(a1) * rMid]
    const pm: [number, number, number] = [Math.cos(am) * (rMid * 0.74), hMid + 0.06, Math.sin(am) * (rMid * 0.74)]
    const b0: [number, number, number] = [Math.cos(a0) * rBot, hBot, Math.sin(a0) * rBot]
    const b1: [number, number, number] = [Math.cos(a1) * rBot, hBot, Math.sin(a1) * rBot]
    const apex: [number, number, number] = [0, hTop, 0]
    pushTri(apex, p1, pm)
    pushTri(apex, pm, p0)
    pushTri(p0, pm, b0)
    pushTri(pm, p1, b1)
    pushTri(pm, b1, b0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** Accordion-pleated 16-facet origami umbrella canopy for Huxi ginkgos & camphor groves. */
function buildOrigamiUmbrellaGeo(): THREE.BufferGeometry {
  const pos: number[] = []
  const ribs = 8
  const n = ribs * 2
  const rOuter = 0.62
  const rInner = 0.44
  const rUnder = 0.18
  const yApex = 0.34
  const yRimOut = -0.05
  const yRimIn = 0.06
  const yUnder = -0.22

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c)
  }
  const rim: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const ang = (i * Math.PI * 2) / n
    const outer = i % 2 === 0
    const r = outer ? rOuter : rInner
    const y = outer ? yRimOut : yRimIn
    rim.push([Math.cos(ang) * r, y, Math.sin(ang) * r])
  }
  const apex: [number, number, number] = [0, yApex, 0]
  const baseCenter: [number, number, number] = [0, yUnder, 0]
  for (let i = 0; i < n; i++) {
    const a = rim[i]
    const b = rim[(i + 1) % n]
    const angA = (i * Math.PI * 2) / n
    const angB = ((i + 1) * Math.PI * 2) / n
    const uA: [number, number, number] = [Math.cos(angA) * rUnder, yUnder, Math.sin(angA) * rUnder]
    const uB: [number, number, number] = [Math.cos(angB) * rUnder, yUnder, Math.sin(angB) * rUnder]
    pushTri(apex, b, a)
    pushTri(a, b, uB)
    pushTri(a, uB, uA)
    pushTri(baseCenter, uA, uB)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** Delicate 6-petal folded origami blossom rosette for campus shrubs. */
function buildOrigamiBlossomGeo(): THREE.BufferGeometry {
  const pos: number[] = []
  const petals = 6
  const n = petals * 2
  const rTip = 0.62
  const rVal = 0.32
  const yTip = 0.24
  const yVal = 0.04
  const yCenter = 0.12
  const yBot = -0.26

  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pos.push(...a, ...b, ...c)
  }
  const ring: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const ang = (i * Math.PI * 2) / n
    const tip = i % 2 === 0
    ring.push([Math.cos(ang) * (tip ? rTip : rVal), tip ? yTip : yVal, Math.sin(ang) * (tip ? rTip : rVal)])
  }
  const topC: [number, number, number] = [0, yCenter, 0]
  const botC: [number, number, number] = [0, yBot, 0]
  for (let i = 0; i < n; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    pushTri(topC, b, a)
    pushTri(botC, a, b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** Articulated 3D Origami Crane (Orizuru): faceted diamond torso + upturned neck/head + pleated tail + hinged wings. */
function buildOrigamiCraneGeos() {
  const makeMeshGeo = (tris: [number, number, number][][]) => {
    const pos: number[] = []
    for (const [a, b, c] of tris) pos.push(...a, ...b, ...c)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    return g
  }

  // Crane faces +Z (forward), dorsal crease along +Y, wings along ±X.
  const apex: [number, number, number] = [0, 0.12, 0.02]
  const keel: [number, number, number] = [0, -0.09, 0.03]
  const chest: [number, number, number] = [0, -0.02, 0.24]
  const rump: [number, number, number] = [0, -0.01, -0.22]
  const sideL: [number, number, number] = [-0.11, 0.02, 0.02]
  const sideR: [number, number, number] = [0.11, 0.02, 0.02]

  const neckTop: [number, number, number] = [0, 0.25, 0.36]
  const neckL: [number, number, number] = [-0.032, 0.05, 0.21]
  const neckR: [number, number, number] = [0.032, 0.05, 0.21]
  const headCrown: [number, number, number] = [0, 0.29, 0.39]
  const beakTip: [number, number, number] = [0, 0.21, 0.50]

  const tailTip: [number, number, number] = [0, 0.27, -0.44]
  const tailL: [number, number, number] = [-0.034, 0.05, -0.19]
  const tailR: [number, number, number] = [0.034, 0.05, -0.19]

  const bodyTris: [number, number, number][][] = [
    [apex, sideL, chest],
    [apex, chest, sideR],
    [apex, rump, sideL],
    [apex, sideR, rump],
    [keel, chest, sideL],
    [keel, sideR, chest],
    [keel, sideL, rump],
    [keel, rump, sideR],
    [chest, neckTop, neckL],
    [chest, neckR, neckTop],
    [neckL, neckTop, apex],
    [neckR, apex, neckTop],
    [neckTop, beakTip, [0.02, 0.24, 0.39]],
    [neckTop, [-0.02, 0.24, 0.39], beakTip],
    [headCrown, [0.02, 0.24, 0.39], beakTip],
    [headCrown, beakTip, [-0.02, 0.24, 0.39]],
    [headCrown, neckTop, [0.02, 0.24, 0.39]],
    [headCrown, [-0.02, 0.24, 0.39], neckTop],
    [rump, tailL, tailTip],
    [rump, tailTip, tailR],
    [tailL, apex, tailTip],
    [tailR, tailTip, apex],
  ]

  const makeWing = (s: 1 | -1) => {
    const rootFront: [number, number, number] = [s * 0.05, 0.04, 0.14]
    const rootBack: [number, number, number] = [s * 0.05, 0.03, -0.15]
    const foldFront: [number, number, number] = [s * 0.29, 0.11, 0.09]
    const foldBack: [number, number, number] = [s * 0.27, 0.08, -0.13]
    const tip: [number, number, number] = [s * 0.62, 0.02, -0.08]
    const tris: [number, number, number][][] =
      s > 0
        ? [
            [rootFront, foldFront, foldBack],
            [rootFront, foldBack, rootBack],
            [foldFront, tip, foldBack],
            [rootFront, foldBack, foldFront],
            [rootFront, rootBack, foldBack],
            [foldFront, foldBack, tip],
          ]
        : [
            [rootFront, foldBack, foldFront],
            [rootFront, rootBack, foldBack],
            [foldFront, foldBack, tip],
            [rootFront, foldFront, foldBack],
            [rootFront, foldBack, rootBack],
            [foldFront, tip, foldBack],
          ]
    return makeMeshGeo(tris)
  }

  return {
    body: makeMeshGeo(bodyTris),
    leftWing: makeWing(-1),
    rightWing: makeWing(1),
  }
}

/** Build recessed stepped concentric water rings inside a polygon, appending to shared vertex-colored buckets. */
function appendCarvedWaterBasin(
  poly: Vec2[],
  nx: number,
  nz: number,
  tiers: readonly (readonly [number, number, string, string])[],
  depthStep: number,
  rippleAmp: number,
  topBucket: ColoredBucket,
  edgeBucket: ColoredBucket,
  smoothPasses = 2,
  minArea = 0.004,
) {
  const xs = poly.map((p) => p[0])
  const zs = poly.map((p) => p[1])
  const x0 = Math.min(...xs) - 0.14
  const x1 = Math.max(...xs) + 0.14
  const z0 = Math.min(...zs) - 0.14
  const z1 = Math.max(...zs) + 0.14
  const field = new Float32Array((nx + 1) * (nz + 1))

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + (iz / nz) * (z1 - z0)
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + (ix / nx) * (x1 - x0)
      if (ix === 0 || ix === nx || iz === 0 || iz === nz) {
        field[iz * (nx + 1) + ix] = -1
        continue
      }
      const sd = signedDistPoly(x, z, poly)
      const ripple = rippleAmp > 0 ? rippleAmp * Math.sin(x * 14.5 + z * 10.5) : 0
      field[iz * (nx + 1) + ix] = sd + ripple
    }
  }

  const tierShapes = tiers.map(([thr]) =>
    extractContourShapes(field, nx, nz, x0, x1, z0, z1, thr, smoothPasses, minArea),
  )

  for (let i = 0; i < tiers.length; i++) {
    const [, yTop, topHex, edgeHex] = tiers[i]
    const outerShapes = tierShapes[i]
    if (!outerShapes.length) continue
    const nextInner = i + 1 < tierShapes.length ? tierShapes[i + 1] : []

    for (const sh of outerShapes) {
      const outerV = sh.getPoints(1)
      const clone = new THREE.Shape(outerV)
      for (const h of sh.holes) clone.holes.push(new THREE.Path(h.getPoints(1)))
      const outerPts = outerV.map<Vec2>((v) => [v.x, v.y])
      for (const innerSh of nextInner) {
        const pts = innerSh.getPoints(1).map<Vec2>((v) => [v.x, v.y])
        if (pts.length < 3) continue
        if (pointInPoly(pts[0][0], pts[0][1], outerPts)) {
          if (signedArea2D(pts) > 0) pts.reverse()
          const hp = new THREE.Path()
          hp.moveTo(pts[0][0], pts[0][1])
          for (let kIdx = 1; kIdx < pts.length; kIdx++) hp.lineTo(pts[kIdx][0], pts[kIdx][1])
          hp.closePath()
          clone.holes.push(hp)
        }
      }
      const g = new THREE.ExtrudeGeometry(clone, { depth: depthStep, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      g.translate(0, yTop - depthStep, 0)
      appendExtrudeColored(g, topHex, edgeHex, topBucket, edgeBucket)
    }
  }
}

// ── Main World Builder ───────────────────────────────────────────────────────

export function buildHuxiPapercutWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-papercut-world'

  const textures: THREE.Texture[] = []
  const walnutTex = makeWalnutTexture()
  const paperTex = makeCardstockTexture()
  textures.push(walnutTex, paperTex)

  const duskUniform = { value: 0 }
  const timeUniform = { value: 0 }
  const curtainGlowUniform = { value: 0 }

  // Tightly proportioned inner tray hugging Huxi Campus (campus perimeter x ∈ [-8.02,+5.42], z ∈ [-4.39,+7.50])
  // Outer walnut box spans x ∈ [-9.16, +6.54], z ∈ [-5.40, +8.66] — zero wasted dead space!
  const xInMin = -8.78
  const xInMax = 6.16
  const zInMin = -5.02
  const zInMax = 8.28
  const innerW = xInMax - xInMin // 14.94
  const innerD = zInMax - zInMin // 13.30
  const cx = (xInMin + xInMax) * 0.5 // -1.31
  const cz = (zInMin + zInMax) * 0.5 // +1.63
  const rimThick = 0.38
  const xOutMin = xInMin - rimThick // -9.16
  const xOutMax = xInMax + rimThick // +6.54
  const zOutMin = zInMin - rimThick // -5.40
  const zOutMax = zInMax + rimThick // +8.66

  // Plinth base in huxi-campus.ts extends down to y = -0.64; seat walnut base slab cleanly below it at -0.66!
  const boxFloorBot = -0.66
  const boxFloorTop = -0.58
  const frontWallTop = 0.10 // Low gallery rim on front North & East walls (facing NE hero camera!)
  const backWallTop = 0.30 // Taller theater cradle on back South & West walls!

  // ── 1. Walnut & Antique-Brass Museum Shadowbox Frame (Merged into 3 draws!) ──
  const woodOuterMat = new THREE.MeshStandardMaterial({
    map: walnutTex,
    color: colorHex('#FFFFFF'),
    roughness: 0.52,
    metalness: 0.06,
  })
  const woodInnerMat = new THREE.MeshStandardMaterial({
    map: walnutTex,
    color: colorHex('#C8A286'),
    roughness: 0.58,
    metalness: 0.05,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    color: colorHex('#D4A858'),
    roughness: 0.28,
    metalness: 0.80,
  })

  const walnutOuterGeos: THREE.BufferGeometry[] = []
  const walnutInnerGeos: THREE.BufferGeometry[] = []
  const brassGeos: THREE.BufferGeometry[] = []

  // Solid walnut base slab cradling Huxi's entire plinth cleanly
  walnutOuterGeos.push(
    new THREE.BoxGeometry(innerW + rimThick * 2, boxFloorTop - boxFloorBot, innerD + rimThick * 2).translate(
      cx,
      (boxFloorBot + boxFloorTop) * 0.5,
      cz,
    ),
  )

  // Outer 45°-mitered beveled walnut walls: low N/E front gallery rim, tall S/W theater cradle
  pushMiteredPerimeterRails(
    walnutOuterGeos,
    xInMin - 0.10,
    xInMax + 0.10,
    zInMin - 0.10,
    zInMax + 0.10,
    rimThick - 0.10,
    boxFloorBot,
    frontWallTop, // North (front)
    backWallTop, // South (back)
    backWallTop, // West (back)
    frontWallTop, // East (front)
  )

  // Recessed mitered inner picture-frame rabbet molding
  pushMiteredPerimeterRails(
    walnutInnerGeos,
    xInMin,
    xInMax,
    zInMin,
    zInMax,
    0.105,
    boxFloorTop,
    0.04, // North
    0.17, // South
    0.17, // West
    0.04, // East
  )

  // Razor-thin gleaming brushed-brass inner inlay fillet hugging the inner perimeter
  pushMiteredPerimeterRails(
    brassGeos,
    xInMin - 0.015,
    xInMax + 0.015,
    zInMin - 0.015,
    zInMax + 0.015,
    0.036,
    -0.06,
    0.068, // North
    0.195, // South
    0.195, // West
    0.068, // East
  )

  // Height-stepped mitered L-shaped antique-brass corner brackets & rivet studs at all 4 corners
  const cornerSpecs: [number, number, number, number, number, number][] = [
    [xOutMin, zOutMax, 1, -1, backWallTop, backWallTop], // SW (back-back)
    [xOutMin, zOutMin, 1, 1, frontWallTop, backWallTop], // NW (North front, West back)
    [xOutMax, zOutMax, -1, -1, backWallTop, frontWallTop], // SE (South back, East front)
    [xOutMax, zOutMin, -1, 1, frontWallTop, frontWallTop], // NE (front-front)
  ]
  for (const [bx, bz, dxS, dzS, topXArm, topZArm] of cornerSpecs) {
    const legLen = 0.86
    const legW = 0.115
    const hX = topXArm - boxFloorBot + 0.026
    const midYX = (topXArm + 0.026 + boxFloorBot) * 0.5
    const hZ = topZArm - boxFloorBot + 0.026
    const midYZ = (topZArm + 0.026 + boxFloorBot) * 0.5
    const capTop = Math.max(topXArm, topZArm)

    // X-arm along North/South wall, Z-arm along West/East wall
    brassGeos.push(
      new THREE.BoxGeometry(legLen, hX, legW).translate(bx + dxS * (legLen * 0.5 - 0.02), midYX, bz - dzS * 0.02),
    )
    brassGeos.push(
      new THREE.BoxGeometry(legW, hZ, legLen).translate(bx - dxS * 0.02, midYZ, bz + dzS * (legLen * 0.5 - 0.02)),
    )
    // Mitered corner cap & twin tiny brass corner rivets
    brassGeos.push(
      new THREE.BoxGeometry(0.44, 0.026, 0.44).translate(bx + dxS * 0.19, capTop + 0.018, bz + dzS * 0.19),
    )
    brassGeos.push(
      new THREE.CylinderGeometry(0.030, 0.034, 0.032, 8).translate(bx + dxS * 0.62, topXArm + 0.022, bz + dzS * 0.18),
    )
    brassGeos.push(
      new THREE.CylinderGeometry(0.030, 0.034, 0.032, 8).translate(bx + dxS * 0.18, topZArm + 0.022, bz + dzS * 0.62),
    )
  }

  // ── 2. Cleanly Positioned Brass Collector's Plaque (NORTHEAST Foreground Bezel) ──
  // Mounted along the North-East foreground rim (x = +1.72, z = -5.26), facing NE camera,
  // 100% clear of the bottom View Switch, left Folio panel, East Gate button, and North Gate close-up!
  const plaque = makeHuxiPlaqueMesh(
    '重庆大学虎溪 · 纸雕夜灯',
    'OMOSHIRO PAPER-CUT LIGHTBOX · 1929',
    '#281A11',
    '#D6AA5B',
    '#F8E4B6',
    2.68,
    0.46,
    0.072,
  )
  compactPlaqueGroups(plaque.mesh)
  textures.push(plaque.tex)

  const plaqueMountPos = new THREE.Vector3(1.72, 0.135, -5.26)
  const plaqueMountQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI - 0.14, 0, 'YXZ'))
  const plaqueMountMat = new THREE.Matrix4().compose(plaqueMountPos, plaqueMountQuat, new THREE.Vector3(1, 1, 1))

  // Merge plaque walnut cradle & brass trim/fasteners directly into the frame meshes (0 extra draws!)
  walnutOuterGeos.push(
    new THREE.BoxGeometry(2.86, 0.36, 0.48).translate(0, -0.20, -0.07).applyMatrix4(plaqueMountMat),
  )
  brassGeos.push(
    new THREE.BoxGeometry(2.90, 0.034, 0.52).translate(0, -0.012, -0.07).applyMatrix4(plaqueMountMat),
  )

  const plaqueLocalMat = new THREE.Matrix4().compose(
    new THREE.Vector3(0, 0.185, 0.025),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.50, 0, 0, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  )
  const plaqueWorldMat = new THREE.Matrix4().multiplyMatrices(plaqueMountMat, plaqueLocalMat)
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      brassGeos.push(
        new THREE.CylinderGeometry(0.021, 0.021, 0.024, 8)
          .rotateX(Math.PI / 2)
          .translate(sx * 1.24, sy * 0.16, 0.044)
          .applyMatrix4(plaqueWorldMat),
      )
    }
  }

  plaqueWorldMat.decompose(plaque.mesh.position, plaque.mesh.quaternion, plaque.mesh.scale)
  plaque.mesh.customDepthMaterial = ctx.shadowDepth
  plaque.mesh.castShadow = true
  plaque.mesh.receiveShadow = true
  group.add(plaque.mesh)

  const walnutOuterMesh = new THREE.Mesh(mergeClean(walnutOuterGeos), woodOuterMat)
  walnutOuterMesh.customDepthMaterial = ctx.shadowDepth
  walnutOuterMesh.castShadow = true
  walnutOuterMesh.receiveShadow = true
  const walnutInnerMesh = new THREE.Mesh(mergeClean(walnutInnerGeos), woodInnerMat)
  walnutInnerMesh.customDepthMaterial = ctx.shadowDepth
  walnutInnerMesh.castShadow = true
  walnutInnerMesh.receiveShadow = true
  const brassMesh = new THREE.Mesh(mergeClean(brassGeos), brassMat)
  brassMesh.customDepthMaterial = ctx.shadowDepth
  brassMesh.castShadow = true
  brassMesh.receiveShadow = true
  group.add(walnutOuterMesh, walnutInnerMesh, brassMesh)

  // ── 3. 8 Stepped Organic Omoshiro Topographic Cardstock Strata (2 Merged Draws!) ──
  const perimW: Vec2[] = huxiPerimeter.map(([x, z]) => [x, z])
  const gridNX = 88
  const gridNZ = 76
  const strataField = new Float32Array((gridNX + 1) * (gridNZ + 1))

  for (let iz = 0; iz <= gridNZ; iz++) {
    const z = zInMin + (iz / gridNZ) * innerD
    for (let ix = 0; ix <= gridNX; ix++) {
      const x = xInMin + (ix / gridNX) * innerW
      // Clamp outer 1-cell border strictly negative so every contour closes cleanly inside the walnut walls
      if (ix === 0 || ix === gridNX || iz === 0 || iz === gridNZ) {
        strataField[iz * (gridNX + 1) + ix] = -1.0
        continue
      }
      const sd = signedDistPoly(x, z, perimW)
      const wave =
        0.075 * Math.sin(x * 0.60 + z * 0.46 + 0.35) +
        0.055 * Math.cos(x * 0.42 - z * 0.76) +
        0.032 * Math.sin((x + z) * 1.02)

      // 1) Campus stepped plateau & sweeping outward concentric contours
      let h = sd >= 0 ? 1.0 : Math.exp((sd + wave * 0.88) / 1.55)

      // 2) Sweeping SE Bayu wave-contour amphitheater filling Huxi's wide SE perimeter bay seamlessly!
      const dSE1 = Math.hypot((x - 5.65) * 0.62, (z - 7.75) * 0.68)
      const seTerrace1 = Math.max(0, 0.90 - dSE1 * 0.135 + 0.08 * Math.sin(x * 0.56 + z * 0.48 - 0.5))
      h = smoothMax(h, seTerrace1, 0.24)
      const dSE2 = Math.hypot((x - 2.95) * 0.72, (z - 6.85) * 0.78)
      const seTerrace2 = Math.max(0, 0.74 - dSE2 * 0.165 + 0.065 * Math.cos(x * 0.68 - z * 0.52))
      h = smoothMax(h, seTerrace2, 0.22)

      // 3) SW corner sweeping Gele/Jinyun terraced foothills bridging seamlessly into the back theater walls
      const dSW = Math.hypot((x - (-8.45)) * 0.72, (z - 7.95) * 0.78)
      const swTerrace = Math.max(0, 0.94 - dSW * 0.155 + 0.075 * Math.sin(x * 0.58 - z * 0.62))
      h = smoothMax(h, swTerrace, 0.22)

      // 4) NW & NE corner balanced paper contour shelves hugging Songyuan & Sports Center chamfers
      const dNW = Math.hypot((x - (-8.45)) * 0.78, (z - (-4.70)) * 0.80)
      const nwTerrace = Math.max(0, 0.82 - dNW * 0.18 + 0.06 * Math.cos(x * 0.68 + z * 0.56))
      h = smoothMax(h, nwTerrace, 0.20)

      const dNE = Math.hypot((x - 5.85) * 0.82, (z - (-4.75)) * 0.82)
      const neTerrace = Math.max(0, 0.78 - dNE * 0.19 + 0.055 * Math.sin(x * 0.72 - z * 0.55))
      h = smoothMax(h, neTerrace, 0.20)

      strataField[iz * (gridNX + 1) + ix] = Math.min(1.0, Math.max(0.01, h))
    }
  }

  // 8 stepped strata: toasted kraft (#C9B293) → warm cream (#EDE0CC) → museum ivory (#FBF6EC)
  const strataPalette: [string, string][] = [
    ['#C9B293', '#9D7E58'],
    ['#D3BF9F', '#A98C66'],
    ['#DECBA9', '#B69A75'],
    ['#E6D6BC', '#C1A784'],
    ['#EDE0CC', '#CBB594'],
    ['#F3E9D8', '#D3BF9F'],
    ['#F8F1E4', '#DBC8AA'],
    ['#FBF6EC', '#E0CEB1'],
  ]
  const strataThresholds = [0.0, 0.17, 0.30, 0.43, 0.56, 0.68, 0.80, 0.91]
  const strataBaseY = -0.578
  const strataStepY = 0.070
  const strataSheetH = 0.060 // 0.010 recessed shadow reveal groove between stacked cardstock sheets!

  const strataTopBucket = makeBucket()
  const strataEdgeBucket = makeBucket()

  // Stratum 0: Full bottom toasted-kraft sheet filling 100% of the inner tray (ExtrudeGeometry for matching paper UVs)
  const s0Shape = new THREE.Shape()
  s0Shape.moveTo(xInMin + 0.005, -(zInMin + 0.005))
  s0Shape.lineTo(xInMax - 0.005, -(zInMin + 0.005))
  s0Shape.lineTo(xInMax - 0.005, -(zInMax - 0.005))
  s0Shape.lineTo(xInMin + 0.005, -(zInMax - 0.005))
  s0Shape.closePath()
  const s0Geo = new THREE.ExtrudeGeometry(s0Shape, { depth: strataSheetH, bevelEnabled: false })
  s0Geo.rotateX(-Math.PI / 2)
  s0Geo.translate(0, strataBaseY, 0)
  appendExtrudeColored(s0Geo, strataPalette[0][0], strataPalette[0][1], strataTopBucket, strataEdgeBucket)

  // Strata 1..7: Organically curved stepped Omoshiro cardstock contours filling all corners & hugging campus
  for (let i = 1; i < 8; i++) {
    const shapes = extractContourShapes(
      strataField,
      gridNX,
      gridNZ,
      xInMin,
      xInMax,
      zInMin,
      zInMax,
      strataThresholds[i],
      2,
      0.04,
    )
    for (const sh of shapes) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: strataSheetH, bevelEnabled: false, curveSegments: 8 })
      g.rotateX(-Math.PI / 2)
      g.translate(0, strataBaseY + i * strataStepY, 0)
      appendExtrudeColored(g, strataPalette[i][0], strataPalette[i][1], strataTopBucket, strataEdgeBucket)
    }
  }

  // Two gentle stepped foothill paper terraces in SW & SE corners bridging ground strata into back curtains
  const riseField = new Float32Array((gridNX + 1) * (gridNZ + 1))
  for (let iz = 0; iz <= gridNZ; iz++) {
    const z = zInMin + (iz / gridNZ) * innerD
    for (let ix = 0; ix <= gridNX; ix++) {
      const x = xInMin + (ix / gridNX) * innerW
      if (ix === 0 || ix === gridNX || iz === 0 || iz === gridNZ) {
        riseField[iz * (gridNX + 1) + ix] = -1
        continue
      }
      const sd = signedDistPoly(x, z, perimW)
      if (sd > -0.45) {
        riseField[iz * (gridNX + 1) + ix] = -0.5
        continue
      }
      const dSW = Math.hypot((x - (-8.50)) * 0.72, (z - 8.05) * 0.78)
      const valSW = 1.0 - dSW * 0.22 + 0.055 * Math.sin(x * 0.68 - z * 0.75)
      const dSE = Math.hypot((x - 5.55) * 0.66, (z - 7.75) * 0.70)
      const valSE = 0.88 - dSE * 0.19 + 0.06 * Math.cos(x * 0.62 + z * 0.66)
      riseField[iz * (gridNX + 1) + ix] = Math.min(Math.max(valSW, valSE), (-sd - 0.45) * 0.88)
    }
  }
  for (const [lvl, yOff, topHex, edgeHex] of [
    [0.24, -0.014, '#F7EFE0', '#D7C2A2'],
    [0.48, 0.026, '#EFE2CC', '#CAB391'],
  ] as const) {
    const shapes = extractContourShapes(riseField, gridNX, gridNZ, xInMin, xInMax, zInMin, zInMax, lvl, 2, 0.08)
    for (const sh of shapes) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.034, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      g.translate(0, yOff, 0)
      appendExtrudeColored(g, topHex, edgeHex, strataTopBucket, strataEdgeBucket)
    }
  }

  const strataTopMat = new THREE.MeshLambertMaterial({
    map: paperTex,
    color: 0xffffff,
    vertexColors: true,
  })
  const strataEdgeMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
  })
  const strataTopMesh = new THREE.Mesh(finalizeBucketGeo(strataTopBucket), strataTopMat)
  strataTopMesh.customDepthMaterial = ctx.shadowDepth
  strataTopMesh.castShadow = true
  strataTopMesh.receiveShadow = true
  const strataEdgeMesh = new THREE.Mesh(finalizeBucketGeo(strataEdgeBucket), strataEdgeMat)
  strataEdgeMesh.customDepthMaterial = ctx.shadowDepth
  strataEdgeMesh.castShadow = true
  strataEdgeMesh.receiveShadow = true
  group.add(strataTopMesh, strataEdgeMesh)

  /** Sample the exact top surface Y of our stacked cardstock strata & foothill terraces at (x, z). */
  const sampleStrataTopY = (x: number, z: number): number => {
    const ix = Math.max(1, Math.min(gridNX - 1, Math.round(((x - xInMin) / innerW) * gridNX)))
    const iz = Math.max(1, Math.min(gridNZ - 1, Math.round(((z - zInMin) / innerD) * gridNZ)))
    const idx = iz * (gridNX + 1) + ix
    const rv = riseField[idx]
    if (rv >= 0.48) return 0.026 + 0.034
    if (rv >= 0.24) return -0.014 + 0.034
    const sv = strataField[idx]
    let topY = strataBaseY + strataSheetH
    for (let i = 1; i < 8; i++) {
      if (sv >= strataThresholds[i]) topY = strataBaseY + i * strataStepY + strataSheetH
    }
    return topY
  }

  // ── 4. 4-Layer Fine-Art Bayu Pop-Up Theater Backdrop (SOUTH +Z & WEST -X) ────
  // Strictly behind campus from the NE hero camera! Never blocks a single building or UI pill.
  const curtainSpecs = [
    { zS: 7.76, xW: -8.26, faceHex: '#FBF5E9', edgeHex: '#C5A57E', emitWeight: 0.14, castSouth: true },
    { zS: 7.90, xW: -8.40, faceHex: '#F3E7D2', edgeHex: '#B8946B', emitWeight: 0.38, castSouth: true },
    { zS: 8.04, xW: -8.54, faceHex: '#E7D5B9', edgeHex: '#A78159', emitWeight: 0.68, castSouth: true },
    { zS: 8.18, xW: -8.68, faceHex: '#D9C3A3', edgeHex: '#946E47', emitWeight: 1.00, castSouth: false },
  ]

  // Shared corner pass height at SW (u = 0 on BOTH South & West walls) so the L-corner joins seamlessly,
  // staying gracefully low & misty at SW so the top Style Dock stays 100% clear!
  const swCornerH = [0.36, 0.50, 0.66, 0.80]

  // South Curtain (u = 0 at SW corner .. u = 1 at SE corner): Gele Mountain (歌乐山) silhouette
  // Cradles an open celestial moon valley at u ≈ 0.50 framed by twin layered Bayu peaks!
  const southProfile = (layer: number, u: number): number => {
    const swRamp = Math.pow(Math.min(1, u / 0.24), 1.35)
    const seTaper = 1.0 - 0.68 * Math.pow(Math.max(0, (u - 0.78) / 0.22), 1.65)
    const env = swRamp * seTaper
    if (layer === 0) {
      const base = swCornerH[0] + 0.36 * env
      const grove =
        0.13 * Math.max(0, Math.sin(u * 31.0 + 0.5)) +
        0.09 * Math.max(0, Math.sin(u * 57.0 - 0.9)) +
        0.055 * Math.abs(Math.sin(u * 93.0)) +
        0.09 * Math.exp(-Math.pow((u - 0.65) * 6.5, 2))
      return base + grove * (0.28 + 0.72 * env)
    }
    if (layer === 1) {
      let h =
        swCornerH[1] +
        (0.56 * Math.sin(u * Math.PI * 0.94) +
          0.44 * Math.exp(-Math.pow((u - 0.34) * 5.6, 2)) +
          0.62 * Math.exp(-Math.pow((u - 0.70) * 5.2, 2)) +
          0.08 * Math.sin(u * 23.0)) *
          env
      // Delicate 2-tier Bayu hilltop pavilion / pagoda (歌乐亭) silhouette at eastern shoulder u ≈ 0.755
      const dp = Math.abs(u - 0.755)
      if (dp < 0.032) {
        const tier = dp < 0.005 ? 0.34 : dp < 0.017 ? 0.23 : 0.13
        h += tier
      }
      return h
    }
    if (layer === 2) {
      const peakW = 1.12 * Math.exp(-Math.pow((u - 0.31) * 5.6, 2))
      const peakE = 1.34 * Math.exp(-Math.pow((u - 0.68) * 5.2, 2))
      const ridge = 0.22 * Math.sin(u * 13.0 - 0.6) + 0.09 * Math.cos(u * 27.0)
      return swCornerH[2] + (0.48 + peakW + peakE + ridge) * env
    }
    const peakFarW = 1.18 * Math.exp(-Math.pow((u - 0.27) * 5.4, 2))
    const peakFarE = 1.52 * Math.exp(-Math.pow((u - 0.72) * 5.0, 2))
    const farSlope = 0.52 * Math.sin(u * Math.PI * 0.90)
    return swCornerH[3] + (farSlope + peakFarW + peakFarE + 0.08 * Math.sin(u * 19.0)) * env
  }

  // West Curtain (u = 0 at SW corner .. u = 1 at NW corner): Jinyun Mountain (缙云山) karst silhouette
  // Rises majestically into the open upper-right sky (u ∈ [0.35..0.78]), tapering cleanly to NW!
  const westProfile = (layer: number, u: number): number => {
    const swRamp = Math.pow(Math.min(1, u / 0.26), 1.35)
    const nwTaper = 1.0 - 0.78 * Math.pow(Math.max(0, (u - 0.74) / 0.26), 1.6)
    const env = swRamp * nwTaper
    if (layer === 0) {
      const base = swCornerH[0] + 0.38 * env
      const bamboo =
        0.12 * Math.max(0, Math.sin(u * 28.0 + 0.8)) +
        0.08 * Math.max(0, Math.sin(u * 51.0)) +
        0.05 * Math.abs(Math.cos(u * 84.0))
      return base + bamboo * (0.25 + 0.75 * env)
    }
    if (layer === 1) {
      const hill =
        0.74 * Math.exp(-Math.pow((u - 0.54) * 4.4, 2)) +
        0.46 * Math.exp(-Math.pow((u - 0.72) * 5.2, 2))
      return swCornerH[1] + (0.38 + hill + 0.07 * Math.sin(u * 21.0)) * env
    }
    if (layer === 2) {
      const peak =
        1.16 * Math.exp(-Math.pow((u - 0.52) * 4.2, 2)) +
        0.78 * Math.exp(-Math.pow((u - 0.70) * 5.0, 2))
      return swCornerH[2] + (0.44 + peak + 0.08 * Math.cos(u * 17.0)) * env
    }
    const peakFar =
      1.36 * Math.exp(-Math.pow((u - 0.56) * 4.0, 2)) +
      0.86 * Math.exp(-Math.pow((u - 0.36) * 4.8, 2))
    return swCornerH[3] + (0.48 + peakFar + 0.07 * Math.sin(u * 15.0)) * env
  }

  const curtainMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: 0xffffff,
    vertexColors: true,
    emissive: colorHex('#F29538'),
    emissiveIntensity: 0.44,
    roughness: 0.86,
    metalness: 0.0,
  })
  curtainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCurtainGlow = curtainGlowUniform
    shader.vertexShader =
      'attribute float aEmit;\nvarying float vEmit;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmit = aEmit;')
    shader.fragmentShader =
      'uniform float uCurtainGlow;\nvarying float vEmit;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (0.04 + uCurtainGlow * vEmit);',
      )
  }

  const curtainDepth = 0.024
  const curtainYBot = -0.06
  const shadowCurtainGeos: THREE.BufferGeometry[] = []
  const quietCurtainGeos: THREE.BufferGeometry[] = []

  curtainSpecs.forEach((spec, li) => {
    // 1) South Curtain: x from spec.xW (u=0, SW) to xInMax (u=1, SE)
    const sSpan = xInMax - spec.xW
    const sShape = new THREE.Shape()
    const sSamples = 148
    sShape.moveTo(0, curtainYBot)
    sShape.lineTo(sSpan, curtainYBot)
    for (let i = sSamples; i >= 0; i--) {
      const u = i / sSamples
      sShape.lineTo(u * sSpan, southProfile(li, u))
    }
    sShape.closePath()

    // Pierced delicate kirie negative-space cloud scrolls & starlight pinholes so warm LED shines through!
    if (li === 0) {
      for (const [u, y, rx, ry, fl] of [
        [0.34, 0.34, 0.72, 0.10, 1],
        [0.56, 0.40, 0.86, 0.11, -1],
        [0.74, 0.36, 0.64, 0.095, 1],
      ]) {
        if (y + ry + 0.10 < southProfile(0, u)) sShape.holes.push(makeCloudCutout(u * sSpan, y, rx, ry, fl))
      }
    } else if (li === 1) {
      for (const [u, y, rx, ry, fl] of [
        [0.29, 0.56, 0.78, 0.125, 1],
        [0.48, 0.72, 0.90, 0.135, -1],
        [0.67, 0.88, 0.86, 0.13, 1],
        [0.82, 0.52, 0.58, 0.10, -1],
      ]) {
        if (y + ry + 0.13 < southProfile(1, u)) sShape.holes.push(makeCloudCutout(u * sSpan, y, rx, ry, fl))
      }
    } else if (li === 2) {
      for (const [u, y, rx, ry, fl] of [
        [0.31, 1.32, 0.90, 0.135, 1],
        [0.50, 0.96, 0.82, 0.125, -1],
        [0.68, 1.46, 0.92, 0.14, 1],
      ]) {
        if (y + ry + 0.15 < southProfile(2, u)) sShape.holes.push(makeCloudCutout(u * sSpan, y, rx, ry, fl))
      }
      for (const [u, y, r] of [
        [0.30, 1.72, 0.075],
        [0.66, 1.92, 0.085],
        [0.72, 1.78, 0.068],
      ]) {
        if (y + r + 0.13 < southProfile(2, u)) sShape.holes.push(makeStarCutout(u * sSpan, y, r))
      }
    } else if (li === 3) {
      for (const [u, y, rx, ry, fl] of [
        [0.27, 1.62, 0.86, 0.135, -1],
        [0.72, 1.82, 0.92, 0.14, 1],
      ]) {
        if (y + ry + 0.15 < southProfile(3, u)) sShape.holes.push(makeCloudCutout(u * sSpan, y, rx, ry, fl))
      }
      for (const [u, y, r] of [
        [0.25, 1.96, 0.08],
        [0.31, 2.02, 0.065],
        [0.70, 2.24, 0.085],
        [0.75, 2.12, 0.070],
      ]) {
        if (y + r + 0.13 < southProfile(3, u)) sShape.holes.push(makeStarCutout(u * sSpan, y, r))
      }
    }

    const sGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: curtainDepth,
      bevelEnabled: false,
      curveSegments: 6,
    })
    sGeo.translate(spec.xW, 0, spec.zS - curtainDepth * 0.5)
    const bakedS = bakeCurtainGeo(sGeo, spec.faceHex, spec.edgeHex, spec.emitWeight)
    if (spec.castSouth) shadowCurtainGeos.push(bakedS)
    else quietCurtainGeos.push(bakedS)

    // 2) West Curtain: z from spec.zS (u=0, SW) to zInMin (u=1, NW)
    // Kept shadow-neutral so the NW sun never casts a dark shadow band across Songyuan & West campus!
    const wSpan = spec.zS - zInMin
    const wShape = new THREE.Shape()
    const wSamples = 128
    wShape.moveTo(0, curtainYBot)
    wShape.lineTo(wSpan, curtainYBot)
    for (let i = wSamples; i >= 0; i--) {
      const u = i / wSamples
      wShape.lineTo(u * wSpan, westProfile(li, u))
    }
    wShape.closePath()

    if (li === 0) {
      for (const [u, y, rx, ry, fl] of [
        [0.44, 0.34, 0.66, 0.095, 1],
        [0.64, 0.36, 0.62, 0.095, -1],
      ]) {
        if (y + ry + 0.10 < westProfile(0, u)) wShape.holes.push(makeCloudCutout(u * wSpan, y, rx, ry, fl))
      }
    } else if (li === 1) {
      for (const [u, y, rx, ry, fl] of [
        [0.52, 0.72, 0.76, 0.12, 1],
        [0.70, 0.62, 0.64, 0.105, -1],
      ]) {
        if (y + ry + 0.12 < westProfile(1, u)) wShape.holes.push(makeCloudCutout(u * wSpan, y, rx, ry, fl))
      }
    } else if (li === 2) {
      for (const [u, y, rx, ry, fl] of [
        [0.50, 1.18, 0.84, 0.13, -1],
        [0.69, 0.96, 0.72, 0.115, 1],
      ]) {
        if (y + ry + 0.14 < westProfile(2, u)) wShape.holes.push(makeCloudCutout(u * wSpan, y, rx, ry, fl))
      }
      for (const [u, y, r] of [
        [0.52, 1.72, 0.078],
        [0.68, 1.48, 0.068],
      ]) {
        if (y + r + 0.13 < westProfile(2, u)) wShape.holes.push(makeStarCutout(u * wSpan, y, r))
      }
    } else if (li === 3) {
      for (const [u, y, rx, ry, fl] of [
        [0.37, 1.16, 0.76, 0.12, 1],
        [0.56, 1.54, 0.86, 0.135, -1],
      ]) {
        if (y + ry + 0.14 < westProfile(3, u)) wShape.holes.push(makeCloudCutout(u * wSpan, y, rx, ry, fl))
      }
      for (const [u, y, r] of [
        [0.54, 2.02, 0.082],
        [0.60, 1.92, 0.068],
      ]) {
        if (y + r + 0.13 < westProfile(3, u)) wShape.holes.push(makeStarCutout(u * wSpan, y, r))
      }
    }

    const wGeo = new THREE.ExtrudeGeometry(wShape, {
      depth: curtainDepth,
      bevelEnabled: false,
      curveSegments: 6,
    })
    // RotateY(+PI/2): local +X maps to world -Z (SW -> NW), local +Z depth maps to world +X (facing campus!)
    wGeo.rotateY(Math.PI / 2)
    wGeo.translate(spec.xW - curtainDepth * 0.5, 0, spec.zS)
    quietCurtainGeos.push(bakeCurtainGeo(wGeo, spec.faceHex, spec.edgeHex, spec.emitWeight))
  })

  // Delicate floating carved kirie cloud ribbons suspended gently in the South & West celestial sky
  const makeFloatingCloudGeo = (rx: number, ry: number) => {
    const sh = new THREE.Shape()
    const n = 28
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2
      const lobe = 1 + 0.24 * Math.sin(t * 2 + 0.4) + 0.15 * Math.cos(t * 3)
      const px = Math.cos(t) * rx * (0.94 + 0.12 * Math.cos(t * 2))
      const py = Math.sin(t) * ry * lobe * (Math.sin(t) > 0 ? 1.12 : 0.58)
      if (i === 0) sh.moveTo(px, py)
      else sh.lineTo(px, py)
    }
    sh.closePath()
    return new THREE.ExtrudeGeometry(sh, { depth: 0.020, bevelEnabled: false })
  }
  for (const [xC, yC, zC, rx, ry] of [
    [-3.65, 2.04, 8.10, 0.80, 0.14],
    [1.15, 2.38, 8.11, 0.78, 0.13],
    [-1.25, 1.66, 7.98, 0.92, 0.13],
  ]) {
    const cg = makeFloatingCloudGeo(rx, ry)
    cg.translate(xC, yC, zC)
    quietCurtainGeos.push(bakeCurtainGeo(cg, '#FBF3E4', '#C4A27C', 0.72))
  }
  for (const [xC, yC, zC, rx, ry] of [
    [-8.60, 2.18, 2.45, 0.78, 0.13],
    [-8.48, 1.72, -0.85, 0.72, 0.12],
  ]) {
    const cg = makeFloatingCloudGeo(rx, ry)
    cg.rotateY(Math.PI / 2)
    cg.translate(xC, yC, zC)
    quietCurtainGeos.push(bakeCurtainGeo(cg, '#FBF3E4', '#C4A27C', 0.72))
  }

  const shadowCurtainsMesh = new THREE.Mesh(mergeGeometries(shadowCurtainGeos, false)!, curtainMat)
  shadowCurtainGeos.forEach((g) => g.dispose())
  shadowCurtainsMesh.customDepthMaterial = ctx.shadowDepth
  shadowCurtainsMesh.castShadow = true
  shadowCurtainsMesh.receiveShadow = true

  const quietCurtainsMesh = new THREE.Mesh(mergeGeometries(quietCurtainGeos, false)!, curtainMat)
  quietCurtainGeos.forEach((g) => g.dispose())
  quietCurtainsMesh.castShadow = false
  quietCurtainsMesh.receiveShadow = true
  group.add(shadowCurtainsMesh, quietCurtainsMesh)

  // Carved 3D Glowing Waxing Crescent Moon rising cleanly in the SW-South mountain saddle (-1.25, 2.22, +8.105)
  const moonPos = new THREE.Vector3(-1.25, 2.22, 8.105)
  const moonShape = new THREE.Shape()
  const rOut = 0.52
  const rIn = 0.44
  const offX = 0.20
  const offY = 0.09
  const moonPts: Vec2[] = []
  const mSegs = 40
  for (let i = 0; i <= mSegs; i++) {
    const a = 0.42 + (i / mSegs) * (Math.PI * 2 - 1.18)
    moonPts.push([Math.cos(a) * rOut, Math.sin(a) * rOut])
  }
  const endPt = moonPts[moonPts.length - 1]
  const startPt = moonPts[0]
  const aStartIn = Math.atan2(endPt[1] - offY, endPt[0] - offX)
  let aEndIn = Math.atan2(startPt[1] - offY, startPt[0] - offX)
  if (aEndIn < aStartIn) aEndIn += Math.PI * 2
  let spanIn = aEndIn - aStartIn
  if (spanIn > Math.PI) spanIn -= Math.PI * 2
  for (let i = 1; i < mSegs; i++) {
    const a = aStartIn + (i / mSegs) * spanIn
    moonPts.push([offX + Math.cos(a) * rIn, offY + Math.sin(a) * rIn])
  }
  moonShape.moveTo(moonPts[0][0], moonPts[0][1])
  for (let i = 1; i < moonPts.length; i++) moonShape.lineTo(moonPts[i][0], moonPts[i][1])
  moonShape.closePath()

  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.024, bevelEnabled: false })
  moonGeo.rotateY(Math.PI) // Face -Z cleanly toward the campus & NE hero camera
  const moonMat = new THREE.MeshStandardMaterial({
    color: colorHex('#FFF8E4'),
    emissive: colorHex('#FFC966'),
    emissiveIntensity: 0.42,
    roughness: 0.40,
  })
  const moonMesh = new THREE.Mesh(moonGeo, moonMat)
  moonMesh.position.copy(moonPos)
  group.add(moonMesh)

  // Soft backlit radial paper halo behind the crescent moon (custom ShaderMaterial, ZERO hard plane edges!)
  const moonHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDusk: duskUniform,
      uTime: timeUniform,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk, uTime;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float core = exp(-d * d * 4.4);
        float aura = exp(-d * d * 1.48) * 0.52;
        float edgeMask = 1.0 - smoothstep(0.70, 1.0, d);
        float pulse = 0.96 + 0.04 * sin(uTime * 1.1);
        vec3 col = mix(vec3(1.0, 0.76, 0.40), vec3(1.0, 0.95, 0.80), core);
        float alpha = (core * 0.66 + aura) * edgeMask * mix(0.36, 0.94, uDusk) * pulse;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  const moonHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), moonHaloMat)
  moonHalo.rotation.y = Math.PI
  moonHalo.position.set(moonPos.x, moonPos.y, moonPos.z + 0.032)
  moonHalo.renderOrder = 3
  group.add(moonHalo)

  // Tucked silhouette-matched warm-amber LED backlight diffusion sheets (ALL 6 merged into 1 additive draw!)
  const blBuf: BacklightBuffers = { pos: [], uv: [], op: [], botCol: [], topCol: [], idx: [] }
  const backlightConfigs = [
    { zS: 7.83, xW: -8.33, layerEnv: 1, dayOp: 0.24, duskOp: 0.70, bot: '#FF9429', top: '#FFE1A6' },
    { zS: 7.97, xW: -8.47, layerEnv: 2, dayOp: 0.30, duskOp: 0.84, bot: '#FF861C', top: '#FFD992' },
    { zS: 8.11, xW: -8.61, layerEnv: 3, dayOp: 0.36, duskOp: 0.96, bot: '#FF7D14', top: '#FFE8B8' },
  ]
  for (const cfg of backlightConfigs) {
    appendBacklightSheet(
      blBuf,
      cfg.xW + 0.04,
      xInMax - 0.04,
      -0.02,
      (u) => southProfile(cfg.layerEnv, u) * 0.94,
      false,
      cfg.zS,
      cfg.dayOp,
      cfg.duskOp,
      cfg.bot,
      cfg.top,
    )
    appendBacklightSheet(
      blBuf,
      cfg.zS - 0.04,
      zInMin + 0.04,
      -0.02,
      (u) => westProfile(cfg.layerEnv, u) * 0.93,
      true,
      cfg.xW,
      cfg.dayOp * 0.86,
      cfg.duskOp * 0.86,
      cfg.bot,
      cfg.top,
    )
  }
  const blGeo = new THREE.BufferGeometry()
  blGeo.setAttribute('position', new THREE.Float32BufferAttribute(blBuf.pos, 3))
  blGeo.setAttribute('uv', new THREE.Float32BufferAttribute(blBuf.uv, 2))
  blGeo.setAttribute('aOp', new THREE.Float32BufferAttribute(blBuf.op, 2))
  blGeo.setAttribute('aBot', new THREE.Float32BufferAttribute(blBuf.botCol, 3))
  blGeo.setAttribute('aTop', new THREE.Float32BufferAttribute(blBuf.topCol, 3))
  blGeo.setIndex(blBuf.idx)

  const blMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDusk: duskUniform,
      uTime: timeUniform,
    },
    vertexShader: `
      attribute vec2 aOp;
      attribute vec3 aBot, aTop;
      varying vec2 vUv, vOp;
      varying vec3 vBot, vTop;
      void main() {
        vUv = uv;
        vOp = aOp;
        vBot = aBot;
        vTop = aTop;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk, uTime;
      varying vec2 vUv, vOp;
      varying vec3 vBot, vTop;
      void main() {
        float sideFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float baseSoft = smoothstep(0.0, 0.09, vUv.y);
        float topFade = pow(1.0 - smoothstep(0.06, 0.98, vUv.y), 1.55);
        float ledCore = exp(-pow((vUv.y - 0.14) * 3.1, 2.0));
        float pulse = 0.96 + 0.04 * sin(uTime * 1.25 + vUv.x * 4.2);
        vec3 col = mix(vBot, vTop, smoothstep(0.05, 0.82, vUv.y));
        float alpha = sideFade * baseSoft * (topFade * 0.72 + ledCore * 0.42) * mix(vOp.x, vOp.y, uDusk) * pulse;
        gl_FragColor = vec4(col * (1.0 + uDusk * 0.36), clamp(alpha, 0.0, 0.95));
      }
    `,
  })
  const backlightMesh = new THREE.Mesh(blGeo, blMat)
  backlightMesh.renderOrder = 3
  group.add(backlightMesh)

  // Soft warm amber LED floor-slot bounce light spilling gently from South & West curtain bases (1 merged draw!)
  const slotGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uDusk: duskUniform, uTime: timeUniform },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk, uTime;
      varying vec2 vUv;
      void main() {
        float xFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float yFade = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - smoothstep(0.10, 1.0, vUv.y), 1.9);
        float pulse = 0.97 + 0.03 * sin(uTime * 1.4);
        float a = xFade * yFade * mix(0.12, 0.50, uDusk) * pulse;
        gl_FragColor = vec4(1.0, 0.62, 0.22, a);
      }
    `,
  })
  // South floor strip: vUv.y=0 maps to +Z (South curtain base), fading gently inward (-Z)
  const southFloorGeo = new THREE.PlaneGeometry(innerW - 0.8, 1.55)
    .rotateX(-Math.PI / 2)
    .translate(cx + 0.15, 0.078, 7.00)
  // West floor strip: rotateX(-PI/2) then rotateY(-PI/2) maps vUv.y=0 to -X (West curtain base), fading inward (+X)
  const westFloorGeo = new THREE.PlaneGeometry(innerD - 0.9, 1.48)
    .rotateX(-Math.PI / 2)
    .rotateY(-Math.PI / 2)
    .translate(-7.52, 0.078, cz - 0.10)
  const floorGlowMesh = new THREE.Mesh(mergeClean([southFloorGeo, westFloorGeo]), slotGlowMat)
  floorGlowMesh.renderOrder = 2
  group.add(floorGlowMesh)

  // ── 5. Crisp Laser-Scorched Umber Architectural Cut-Edges ───────────────────
  group.add(buildHuxiArchOutlines(ctx, '#6B4628', 0.62, 22))

  // ── 6. Artisanal Origami Botanical Forest (3 Archetypes + Trunks = 4 Batched Draws!) ──
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()

  // Subtle decorative origami trees & blossoms tucked on the outer SE/SW paper terraces to unite frame & campus
  const terraceCypress: Canopy[] = [
    { x: 4.55, z: 5.55, radius: 0.145 },
    { x: 5.20, z: 6.45, radius: 0.160 },
    { x: 3.45, z: 6.25, radius: 0.135 },
    { x: 2.15, z: 6.90, radius: 0.140 },
    { x: 5.55, z: 4.45, radius: 0.130 },
    { x: -7.95, z: 7.25, radius: 0.145 },
    { x: -8.02, z: -3.75, radius: 0.130 },
  ]
  const terraceUmbrella: Canopy[] = [
    { x: 3.90, z: 4.95, radius: 0.155 },
    { x: 4.95, z: 7.20, radius: 0.150 },
    { x: 1.35, z: 7.22, radius: 0.135 },
    { x: -7.35, z: 7.45, radius: 0.140 },
  ]
  const terraceBlossoms: Canopy[] = [
    { x: 4.25, z: 6.15, radius: 0.085 },
    { x: 5.12, z: 5.15, radius: 0.080 },
    { x: 2.85, z: 6.75, radius: 0.078 },
    { x: 3.35, z: 5.45, radius: 0.075 },
    { x: 4.65, z: 6.85, radius: 0.082 },
    { x: 1.85, z: 7.15, radius: 0.076 },
    { x: -7.75, z: 6.85, radius: 0.080 },
    { x: -7.85, z: -4.15, radius: 0.072 },
  ]

  const cypressTrees: { c: Canopy; idx: number; yBase: number }[] = []
  const umbrellaTrees: { c: Canopy; idx: number; yBase: number }[] = []
  const blossomShrubs: { c: Canopy; idx: number; yBase: number }[] = []

  ctx.trees.forEach((tr, idx) => {
    const yBase = 0.036 + wetlandRise(tr.x, tr.z)
    // Concentrate pleated umbrella ginkgos near Yun Lake & Jin Lake; mix 3-tier diamond cypresses across groves
    const nearLakes =
      Math.hypot(tr.x - landmarks.lake.x, tr.z - landmarks.lake.z) < 1.9 ||
      Math.hypot(tr.x - landmarks.jinLake.x, tr.z - landmarks.jinLake.z) < 1.6
    if (!nearLakes && idx % 9 < 4) cypressTrees.push({ c: tr, idx, yBase })
    else umbrellaTrees.push({ c: tr, idx, yBase })
  })
  terraceCypress.forEach((c, i) => cypressTrees.push({ c, idx: 700 + i, yBase: sampleStrataTopY(c.x, c.z) }))
  terraceUmbrella.forEach((c, i) => umbrellaTrees.push({ c, idx: 800 + i, yBase: sampleStrataTopY(c.x, c.z) }))

  ctx.shrubs.forEach((sh, idx) => {
    blossomShrubs.push({ c: sh, idx, yBase: 0.036 + wetlandRise(sh.x, sh.z) })
  })
  terraceBlossoms.forEach((c, i) => blossomShrubs.push({ c, idx: 900 + i, yBase: sampleStrataTopY(c.x, c.z) }))

  const origamiFoliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: colorHex('#EC9436'),
    emissiveIntensity: 0.02,
    roughness: 0.80,
    metalness: 0.0,
    flatShading: true,
  })
  const origamiTrunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    flatShading: true,
  })

  const makeInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number) => {
    const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, count))
    inst.customDepthMaterial = ctx.shadowDepth
    inst.castShadow = true
    inst.receiveShadow = true
    group.add(inst)
    return inst
  }

  // Folded 4-sided origami trunks for all trees
  const allTreesCount = cypressTrees.length + umbrellaTrees.length
  const trunkGeo = new THREE.CylinderGeometry(0.013, 0.023, 1, 4).toNonIndexed()
  trunkGeo.computeVertexNormals()
  const trunks = makeInstanced(trunkGeo, origamiTrunkMat, allTreesCount)

  // Archetype A: 3-tier rotated diamond origami cypresses
  const cypressGeo = buildOrigamiDiamondConeGeo()
  const cypressMesh = makeInstanced(cypressGeo, origamiFoliageMat, cypressTrees.length * 3)
  const cypressPalette = ['#F7EFE0', '#E5D5B8', '#C8D5B9', '#DEC7A4', '#F3E7D2']

  let ti = 0
  let ci = 0
  for (const { c: pl, idx, yBase } of cypressTrees) {
    const r = Math.max(0.085, pl.radius)
    const h = Math.max(0.24, r * 2.55)
    trunks.setMatrixAt(ti, m.compose(p.set(pl.x, yBase + h * 0.28, pl.z), q.identity(), s.set(1, h * 0.56, 1)))
    trunks.setColorAt(ti++, _tmpCol.set('#7D583B'))

    const yaw0 = hash(idx * 5.3) * Math.PI
    const toneA = cypressPalette[idx % cypressPalette.length]
    const toneB = cypressPalette[(idx + 2) % cypressPalette.length]
    const tiers: [number, number, number, number][] = [
      [0.40, 2.02, 1.48, 0],
      [0.70, 1.54, 1.32, Math.PI * 0.25],
      [0.98, 1.08, 1.12, Math.PI * 0.5],
    ]
    for (let t = 0; t < tiers.length; t++) {
      const [hy, wScale, hScale, rotOff] = tiers[t]
      p.set(pl.x, yBase + h * hy, pl.z)
      q.setFromEuler(e.set(0, yaw0 + rotOff, 0))
      cypressMesh.setMatrixAt(ci, m.compose(p, q, s.set(wScale * r, hScale * r, wScale * r)))
      cypressMesh.setColorAt(ci++, _tmpCol.set(t === 1 ? toneB : toneA))
    }
  }

  // Archetype B: Pleated 16-facet origami umbrella ginkgo / camphor canopies
  const umbrellaGeo = buildOrigamiUmbrellaGeo()
  const umbrellaCount = umbrellaTrees.reduce((acc, item) => acc + (item.idx % 3 === 0 ? 3 : 2), 0)
  const umbrellaMesh = makeInstanced(umbrellaGeo, origamiFoliageMat, umbrellaCount)
  const umbrellaPalette = ['#F6E8CC', '#E8C26E', '#D9916B', '#C3D0B1', '#ECD9B7']

  let ui = 0
  for (const { c: pl, idx, yBase } of umbrellaTrees) {
    const r = Math.max(0.085, pl.radius)
    const h = Math.max(0.22, r * 2.38)
    const lean = (hash(idx * 9.1) - 0.5) * 0.14
    q.setFromEuler(e.set(lean * 0.6, 0, lean))
    trunks.setMatrixAt(ti, m.compose(p.set(pl.x, yBase + h * 0.34, pl.z), q, s.set(1.08, h * 0.68, 1.08)))
    trunks.setColorAt(ti++, _tmpCol.set('#755136'))

    const yaw = hash(idx * 7.7) * Math.PI * 2
    const primaryTone = umbrellaPalette[idx % umbrellaPalette.length]
    const accentTone = umbrellaPalette[(idx + 1) % umbrellaPalette.length]
    const nTiers = idx % 3 === 0 ? 3 : 2
    const configs: [number, number, number, number, number][] =
      nTiers === 3
        ? [
            [0.64, 0.0, 0.0, 2.22, 1.24],
            [0.85, r * 0.34, r * 0.20, 1.62, 1.04],
            [1.00, -r * 0.25, -r * 0.16, 1.24, 0.90],
          ]
        : [
            [0.68, 0.0, 0.0, 2.26, 1.30],
            [0.93, r * 0.24, -r * 0.18, 1.56, 1.04],
          ]
    for (let t = 0; t < configs.length; t++) {
      const [hy, ox, oz, ws, hs] = configs[t]
      p.set(pl.x + ox, yBase + h * hy, pl.z + oz)
      q.setFromEuler(e.set(0, yaw + t * 0.45, 0))
      umbrellaMesh.setMatrixAt(ui, m.compose(p, q, s.set(ws * r, hs * r, ws * r)))
      umbrellaMesh.setColorAt(ui++, _tmpCol.set(t === 0 ? primaryTone : accentTone))
    }
  }

  // Archetype C: 6-petal blush/peach/cream folded origami blossom rosettes
  const blossomGeo = buildOrigamiBlossomGeo()
  const blossomMesh = makeInstanced(blossomGeo, origamiFoliageMat, blossomShrubs.length)
  const blossomPalette = ['#F4D0CB', '#F2C6A8', '#F8DFC6', '#EBC1BD', '#D5DFC4']
  for (let i = 0; i < blossomShrubs.length; i++) {
    const { c: pl, idx, yBase } = blossomShrubs[i]
    const r = Math.max(0.052, pl.radius)
    p.set(pl.x, yBase + r * 0.56, pl.z)
    q.setFromEuler(e.set(0, hash(idx * 11.3) * Math.PI * 2, 0))
    blossomMesh.setMatrixAt(i, m.compose(p, q, s.set(1.92 * r, 1.42 * r, 1.92 * r)))
    blossomMesh.setColorAt(i, _tmpCol.set(blossomPalette[idx % blossomPalette.length]))
  }

  // ── 7. Deeply Carved Concentric Paper Water Contours (Yun Lake, Jin Lake, Huxi River) ──
  const waterTopBucket = makeBucket()
  const waterEdgeBucket = makeBucket()

  // Yun Lake (huxiLake, base shader plane at y = 0.088): 5 deeply carved recessed concentric paper rings!
  const yunLakeW: Vec2[] = huxiLake.map(([x, z]) => [x, z])
  appendCarvedWaterBasin(
    yunLakeW,
    62,
    52,
    [
      [0.002, 0.1055, '#EFF4EC', '#BDD1CC'],
      [0.048, 0.1016, '#DCEAE5', '#A7C4C2'],
      [0.098, 0.0978, '#C3DFDA', '#91B6B8'],
      [0.150, 0.0940, '#A7CFD0', '#7BA5AC'],
      [0.205, 0.0906, '#8CBEBF', '#66939E'],
    ],
    0.0044,
    0.007,
    waterTopBucket,
    waterEdgeBucket,
    2,
    0.003,
  )

  // Jin Lake (huxiJinLake, base shader plane at y = 0.080): 4 deeply carved recessed concentric paper rings!
  const jinLakeW: Vec2[] = huxiJinLake.map(([x, z]) => [x, z])
  appendCarvedWaterBasin(
    jinLakeW,
    58,
    46,
    [
      [0.002, 0.0945, '#EFF4EC', '#BDD1CC'],
      [0.046, 0.0908, '#D7E8E3', '#9EC0BE'],
      [0.096, 0.0872, '#B9D9D6', '#85AEB3'],
      [0.150, 0.0836, '#96C3C6', '#6B99A3'],
    ],
    0.0040,
    0.006,
    waterTopBucket,
    waterEdgeBucket,
    2,
    0.003,
  )

  // Huxi River (huxiRiver, base shader plane at y = 0.062): 2-tier carved celadon-cream paper banks & channel!
  const riverW: Vec2[] = huxiRiver.map(([x, z]) => [x, z])
  appendCarvedWaterBasin(
    riverW,
    92,
    72,
    [
      [0.002, 0.0725, '#E0ECE7', '#9BBAB9'],
      [0.044, 0.0672, '#A7CFD1', '#739DA7'],
    ],
    0.0045,
    0,
    waterTopBucket,
    waterEdgeBucket,
    1,
    0.004,
  )

  const waterTopMat = new THREE.MeshLambertMaterial({
    map: paperTex,
    color: 0xffffff,
    emissive: colorHex('#C87228'),
    emissiveIntensity: 0.0,
    vertexColors: true,
  })
  const waterEdgeMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
  })
  const waterTopMesh = new THREE.Mesh(finalizeBucketGeo(waterTopBucket), waterTopMat)
  waterTopMesh.receiveShadow = true
  const waterEdgeMesh = new THREE.Mesh(finalizeBucketGeo(waterEdgeBucket), waterEdgeMat)
  waterEdgeMesh.receiveShadow = true
  group.add(waterTopMesh, waterEdgeMesh)

  // ── 8. 3 Miniature Folded-Paper Arch Bridges over Huxi River + Twilight Lanterns ──
  const bridgePaperMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    color: colorHex('#FAF2E3'),
    roughness: 0.80,
  })
  const bridgeRailMat = new THREE.MeshStandardMaterial({
    color: colorHex('#C8A276'),
    roughness: 0.78,
  })
  const bridgeLanternMat = new THREE.MeshStandardMaterial({
    color: colorHex('#FFF0C8'),
    emissive: colorHex('#FFA238'),
    emissiveIntensity: 0.35,
    roughness: 0.44,
  })
  const bridgeDeckGeos: THREE.BufferGeometry[] = []
  const bridgeRailGeos: THREE.BufferGeometry[] = []
  const bridgeLanternGeos: THREE.BufferGeometry[] = []

  for (const [px, py, rawW, rawL, bearing] of bridgePixels) {
    const center = mapPoint([px, py])
    const width = rawW / 100 + 0.042
    const span = rawL / 100 + 0.08
    const archRise = px === 2010 ? 0.135 : px === 2085 ? 0.105 : 0.088
    const yBase = 0.134 // Cleanly arches above Huxi's flat river-bridge decks (y = 0.139)

    const bMat = new THREE.Matrix4()
      .makeTranslation(center.x, yBase, center.z)
      .multiply(new THREE.Matrix4().makeRotationY(-THREE.MathUtils.degToRad(bearing)))

    // Curved cream cardstock arch deck
    const archSh = new THREE.Shape()
    const segs = 16
    archSh.moveTo(-span * 0.5, 0)
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      archSh.lineTo(-span * 0.5 + u * span, Math.sin(u * Math.PI) * archRise + 0.022)
    }
    for (let i = segs; i >= 0; i--) {
      const u = i / segs
      archSh.lineTo(-span * 0.5 + u * span, Math.sin(u * Math.PI) * (archRise * 0.70))
    }
    archSh.closePath()
    const deckG = new THREE.ExtrudeGeometry(archSh, { depth: width, bevelEnabled: false })
    deckG.translate(0, 0, -width * 0.5)
    deckG.applyMatrix4(bMat)
    bridgeDeckGeos.push(deckG)

    // Kraft folded-paper arched parapets & 4 glowing origami lantern bollards per bridge
    for (const side of [-1, 1]) {
      const lz = side * (width * 0.5 + 0.006)
      const railSh = new THREE.Shape()
      railSh.moveTo(-span * 0.5, 0.014)
      for (let i = 0; i <= segs; i++) {
        const u = i / segs
        railSh.lineTo(-span * 0.5 + u * span, Math.sin(u * Math.PI) * archRise + 0.068)
      }
      for (let i = segs; i >= 0; i--) {
        const u = i / segs
        railSh.lineTo(-span * 0.5 + u * span, Math.sin(u * Math.PI) * archRise + 0.018)
      }
      railSh.closePath()
      const railG = new THREE.ExtrudeGeometry(railSh, { depth: 0.010, bevelEnabled: false })
      railG.translate(0, 0, lz - 0.005)
      railG.applyMatrix4(bMat)
      bridgeRailGeos.push(railG)

      for (const end of [-1, 1]) {
        bridgeRailGeos.push(
          new THREE.BoxGeometry(0.022, 0.080, 0.022)
            .translate(end * (span * 0.48), 0.040, lz)
            .applyMatrix4(bMat),
        )
        bridgeLanternGeos.push(
          new THREE.OctahedronGeometry(0.020, 0)
            .translate(end * (span * 0.48), 0.094, lz)
            .applyMatrix4(bMat),
        )
      }
    }
  }
  if (bridgeDeckGeos.length) {
    const bdMesh = new THREE.Mesh(mergeClean(bridgeDeckGeos), bridgePaperMat)
    bdMesh.customDepthMaterial = ctx.shadowDepth
    bdMesh.castShadow = bdMesh.receiveShadow = true
    const brMesh = new THREE.Mesh(mergeClean(bridgeRailGeos), bridgeRailMat)
    brMesh.customDepthMaterial = ctx.shadowDepth
    brMesh.castShadow = true
    const blMesh = new THREE.Mesh(mergeClean(bridgeLanternGeos), bridgeLanternMat)
    group.add(bdMesh, brMesh, blMesh)
  }

  // ── 9. 9 Sculpted Articulated 3D Origami Cranes Above Yun Lake, Library & Jin Lake ──
  const craneGeos = buildOrigamiCraneGeos()
  const craneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: colorHex('#F7A442'),
    emissiveIntensity: 0.06,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
  })
  const craneConfigs = [
    // Flock 1: 3 cranes gliding over Yun Lake (+1.48, -0.15)
    { cx: 1.48, cz: -0.15, rx: 0.92, rz: 0.68, y: 1.12, speed: 0.24, phase: 0.2, scale: 0.58, tone: '#FFFBF2' },
    { cx: 1.65, cz: -0.35, rx: 1.14, rz: 0.80, y: 1.42, speed: 0.21, phase: 2.1, scale: 0.65, tone: '#F8E7C5' },
    { cx: 1.22, cz: 0.08, rx: 0.78, rz: 0.56, y: 1.62, speed: 0.26, phase: 4.1, scale: 0.54, tone: '#F3CBC0' },
    // Flock 2: 3 cranes soaring serenely above the iconic Red-Brick Library (+0.90, +1.30, roof 1.68)
    { cx: 0.90, cz: 1.32, rx: 1.18, rz: 0.86, y: 2.02, speed: 0.19, phase: 0.8, scale: 0.70, tone: '#FFFBF2' },
    { cx: 0.55, cz: 1.68, rx: 1.36, rz: 0.94, y: 2.26, speed: 0.17, phase: 2.7, scale: 0.64, tone: '#F6E0B5' },
    { cx: 1.25, cz: 1.55, rx: 1.02, rz: 0.76, y: 1.94, speed: 0.22, phase: 4.7, scale: 0.58, tone: '#E89B7C' },
    // Flock 3: 3 cranes banking over Jin Lake (-1.76, +0.55) & Botanical Garden
    { cx: -1.76, cz: 0.55, rx: 1.05, rz: 0.76, y: 1.24, speed: 0.23, phase: 1.3, scale: 0.60, tone: '#DBE8E0' },
    { cx: -2.05, cz: 0.88, rx: 1.22, rz: 0.84, y: 1.52, speed: 0.20, phase: 3.4, scale: 0.66, tone: '#FFF6E6' },
    { cx: -1.35, cz: 0.30, rx: 0.90, rz: 0.68, y: 1.72, speed: 0.25, phase: 5.2, scale: 0.56, tone: '#F4D4C6' },
  ]
  const nCranes = craneConfigs.length
  const craneBodies = new THREE.InstancedMesh(craneGeos.body, craneMat, nCranes)
  const craneLeftWings = new THREE.InstancedMesh(craneGeos.leftWing, craneMat, nCranes)
  const craneRightWings = new THREE.InstancedMesh(craneGeos.rightWing, craneMat, nCranes)
  for (const cm of [craneBodies, craneLeftWings, craneRightWings]) {
    cm.customDepthMaterial = ctx.shadowDepth
    cm.castShadow = true
    cm.receiveShadow = false
    cm.frustumCulled = false
    cm.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  }
  craneConfigs.forEach((cfg, idx) => {
    _tmpCol.set(cfg.tone)
    craneBodies.setColorAt(idx, _tmpCol)
    craneLeftWings.setColorAt(idx, _tmpCol)
    craneRightWings.setColorAt(idx, _tmpCol)
  })
  group.add(craneBodies, craneLeftWings, craneRightWings)

  // Pre-allocated scratch matrices/vectors for ZERO per-frame allocations inside update(time, mood)!
  const craneM = new THREE.Matrix4()
  const wingM = new THREE.Matrix4()
  const flapM = new THREE.Matrix4()
  const updateCranes = (time: number) => {
    for (let i = 0; i < nCranes; i++) {
      const c = craneConfigs[i]
      const a = time * c.speed + c.phase
      const x = c.cx + Math.cos(a) * c.rx
      const z = c.cz + Math.sin(a) * c.rz
      const y = c.y + Math.sin(a * 2.0 + c.phase) * 0.085
      const vx = -Math.sin(a) * c.rx
      const vz = Math.cos(a) * c.rz
      const yaw = Math.atan2(vx, vz)
      const pitch = -Math.cos(a * 2.0 + c.phase) * 0.08
      const bank = 0.24 + 0.07 * Math.sin(a * 1.5)

      e.set(pitch, yaw, bank, 'YXZ')
      q.setFromEuler(e)
      craneM.compose(p.set(x, y, z), q, s.set(c.scale, c.scale, c.scale))
      craneBodies.setMatrixAt(i, craneM)

      const flap = Math.sin(time * 2.8 + c.phase * 3.1) * 0.34 + 0.08
      flapM.makeRotationZ(flap)
      wingM.multiplyMatrices(craneM, flapM)
      craneRightWings.setMatrixAt(i, wingM)

      flapM.makeRotationZ(-flap)
      wingM.multiplyMatrices(craneM, flapM)
      craneLeftWings.setMatrixAt(i, wingM)
    }
    craneBodies.instanceMatrix.needsUpdate = true
    craneLeftWings.instanceMatrix.needsUpdate = true
    craneRightWings.instanceMatrix.needsUpdate = true
  }
  updateCranes(0)

  // ── 10. Live Chongqing Twilight Lightbox Glow & Crane Flight Loop (Zero Alloc!) ──
  const update = (time: number, mood: number) => {
    timeUniform.value = time
    duskUniform.value = mood
    const breath = 0.96 + 0.04 * Math.sin(time * 1.15)
    curtainGlowUniform.value = mood * breath
    moonMat.emissiveIntensity = (0.38 + mood * 1.18) * breath
    bridgeLanternMat.emissiveIntensity = (0.26 + mood * 1.12) * breath
    origamiFoliageMat.emissiveIntensity = (0.015 + mood * 0.14) * breath
    waterTopMat.emissiveIntensity = mood * 0.22 * breath
    craneMat.emissiveIntensity = 0.05 + mood * 0.25
    updateCranes(time)
  }
  update(0, 0)

  return { group, update, textures }
}
