// Museum-grade Song Dynasty Blue-Green Mountain Handscroll World (《千里江山图 · 巴渝虎溪卷》)
// for Chongqing University Huxi Campus.
// Exclusively owns huxi-world-shanshui.ts.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { distanceToLine, insidePolygon } from './huxi-clearance'
import { huxiJinLake, huxiLake, huxiPerimeter, huxiRiver } from './huxi-world-contours'
import { buildHuxiArchOutlines, hash, type HuxiWorldContext, type HuxiWorldHandle } from './huxi-world-shared'
import { wetlandRise } from './huxi-zones-south'

const SCROLL_FLOOR_Y = -0.45
const HERO_YAW = 0.62
const SCROLL_ROT_Y = Math.PI - HERO_YAW // Local +X = screen-right, local -Z = screen-top (back horizon)
const SCROLL_CENTER_X = -1.9
const SCROLL_CENTER_Z = 1.98

const tmpColor = new THREE.Color()
const tmpColorB = new THREE.Color()
const tmpColorC = new THREE.Color()

// ---------------------------------------------------------------------------
// 2D smooth value noise + 4-octave ridged multifractal noise (Song mountain relief)
// ---------------------------------------------------------------------------
function hash2(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function ridgedFbm4(x: number, z: number): number {
  let sum = 0
  let amp = 0.56
  let freq = 1.0
  let weight = 1.0
  let norm = 0
  for (let o = 0; o < 4; o++) {
    const n = noise2D(x * freq + o * 17.3, z * freq - o * 11.7)
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0)
    signal = signal * signal * weight
    weight = THREE.MathUtils.clamp(signal * 1.85, 0.18, 1.0)
    sum += signal * amp
    norm += amp
    freq *= 2.08
    amp *= 0.48
  }
  return sum / norm
}

function fbm3(x: number, z: number): number {
  return (
    0.58 * noise2D(x, z) +
    0.29 * noise2D(x * 2.13 + 7.1, z * 2.13 - 4.3) +
    0.13 * noise2D(x * 4.41 - 3.7, z * 4.41 + 9.2)
  )
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Signed clearance outside huxiPerimeter (negative inside campus, positive outside). */
function perimeterClearance(x: number, z: number): number {
  const d = distanceToLine(x, z, huxiPerimeter, true)
  return insidePolygon(x, z, huxiPerimeter) ? -d : d
}

/** Normalize any BufferGeometry into non-indexed vertex-colored geometry for safe mergeGeometries. */
function prepColored(
  source: THREE.BufferGeometry,
  colorize: number | ((x: number, y: number, z: number, nx: number, ny: number, nz: number, out: THREE.Color) => void),
): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone()
  if (g.attributes.uv) g.deleteAttribute('uv')
  if (!g.attributes.normal) g.computeVertexNormals()
  const pos = g.attributes.position
  const norm = g.attributes.normal
  const rgb = new Float32Array(pos.count * 3)
  if (typeof colorize === 'number') {
    tmpColor.setHex(colorize)
    for (let i = 0; i < pos.count; i++) tmpColor.toArray(rgb, i * 3)
  } else {
    for (let i = 0; i < pos.count; i++) {
      colorize(
        pos.getX(i),
        pos.getY(i),
        pos.getZ(i),
        norm.getX(i),
        norm.getY(i),
        norm.getZ(i),
        tmpColor,
      )
      tmpColor.toArray(rgb, i * 3)
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
  return g
}

function mergeAndDispose(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  if (!merged) throw new Error('huxi-world-shanshui: mergeGeometries failed')
  return merged
}

// ---------------------------------------------------------------------------
// 1. Palace Museum Handscroll Procedural Textures (Xuan Silk + Damask + Brocade)
// ---------------------------------------------------------------------------
function drawVermilionSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  chars: [string, string],
  inverted = false,
) {
  ctx.save()
  ctx.translate(cx, cy)
  const r = size * 0.08
  const half = size * 0.5
  ctx.beginPath()
  ctx.roundRect(-half, -half, size, size, r)
  if (inverted) {
    // 白文印 (carved vermilion block with pale silk characters)
    ctx.fillStyle = 'rgba(176, 44, 34, 0.90)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(138, 30, 22, 0.92)'
    ctx.lineWidth = Math.max(2, size * 0.05)
    ctx.stroke()
    ctx.fillStyle = '#EAE0C6'
  } else {
    // 朱文印 (vermilion frame & seal script characters)
    ctx.fillStyle = 'rgba(232, 223, 196, 0.35)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(178, 44, 34, 0.92)'
    ctx.lineWidth = Math.max(2.5, size * 0.075)
    ctx.stroke()
    ctx.fillStyle = 'rgba(178, 44, 34, 0.94)'
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${Math.round(size * 0.42)}px "Noto Serif CJK SC", "Songti SC", "KaiTi", serif`
  ctx.fillText(chars[0], 0, -size * 0.21)
  ctx.fillText(chars[1], 0, size * 0.22)
  // Subtle aged stone-stamp speckle
  ctx.fillStyle = 'rgba(232, 223, 196, 0.22)'
  for (let i = 0; i < 16; i++) {
    const sx = (hash(cx * 3.1 + i * 7.3) - 0.5) * size * 0.92
    const sy = (hash(cy * 5.7 + i * 11.9) - 0.5) * size * 0.92
    ctx.fillRect(sx, sy, 2, 2)
  }
  ctx.restore()
}

function createXuanSilkTexture(): THREE.CanvasTexture {
  const w = 1536
  const h = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Warm aged Palace Museum Xuan silk base (#E8DFC4)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.12, w * 0.5, h * 0.5, w * 0.68)
  bg.addColorStop(0, '#EDE5CC')
  bg.addColorStop(0.62, '#E6DCB9')
  bg.addColorStop(1, '#D5C79F')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle tea-aged antique mottling patches (古绢包浆)
  for (let i = 0; i < 42; i++) {
    const px = hash(i * 13.7 + 1.1) * w
    const py = hash(i * 19.3 + 2.7) * h
    const rad = 70 + hash(i * 7.9) * 190
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad)
    const warm = i % 3 === 0
    g.addColorStop(0, warm ? 'rgba(182, 148, 96, 0.055)' : 'rgba(98, 128, 118, 0.032)')
    g.addColorStop(1, 'rgba(232, 223, 196, 0)')
    ctx.fillStyle = g
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2)
  }

  // Fine woven silk warp & weft grain
  ctx.fillStyle = 'rgba(116, 98, 70, 0.038)'
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  ctx.fillStyle = 'rgba(128, 112, 82, 0.028)'
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h)
  // Delicate silk fiber flecks
  for (let i = 0; i < 420; i++) {
    const fx = hash(i * 31.1) * w
    const fy = hash(i * 47.3) * h
    const len = 6 + hash(i * 11.7) * 18
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 98, 66, 0.075)' : 'rgba(255, 250, 236, 0.09)'
    ctx.fillRect(fx, fy, len, 1.2)
  }

  // Soft distant sumi-celadon ink wash vignette near top mountain horizon & river flanks
  const topWash = ctx.createLinearGradient(0, 0, 0, h * 0.24)
  topWash.addColorStop(0, 'rgba(54, 96, 98, 0.14)')
  topWash.addColorStop(0.55, 'rgba(118, 150, 138, 0.06)')
  topWash.addColorStop(1, 'rgba(232, 223, 196, 0)')
  ctx.fillStyle = topWash
  ctx.fillRect(0, 0, w, h * 0.24)

  // Subtle ink-wash river mist strokes in open lower corners (留白水波)
  ctx.strokeStyle = 'rgba(42, 84, 86, 0.085)'
  ctx.lineWidth = 2.2
  for (let k = 0; k < 5; k++) {
    ctx.beginPath()
    const y0 = h * (0.78 + k * 0.036)
    ctx.moveTo(w * 0.03, y0)
    ctx.bezierCurveTo(w * 0.11, y0 - 10, w * 0.17, y0 + 11, w * 0.25, y0 - 4)
    ctx.stroke()
  }

  // Delicate double ink ruling frame just inside the painting silk edge (乌丝栏)
  ctx.strokeStyle = 'rgba(46, 56, 52, 0.26)'
  ctx.lineWidth = 2
  ctx.strokeRect(18, 18, w - 36, h - 36)
  ctx.strokeStyle = 'rgba(136, 108, 64, 0.22)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(26, 26, w - 52, h - 52)

  // Top-Left Museum Title Colophon (vertical classical inscription in guaranteed open corner)
  const drawVerticalCol = (text: string, x: number, yStart: number, step: number, font: string, color: string) => {
    ctx.save()
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i = 0; i < text.length; i++) {
      ctx.fillText(text[i], x, yStart + i * step)
    }
    ctx.restore()
  }
  drawVerticalCol(
    '千里江山巴渝虎溪卷',
    w * 0.072,
    h * 0.095,
    36,
    '700 32px "Noto Serif CJK SC", "Songti SC", "KaiTi", serif',
    'rgba(32, 42, 40, 0.78)',
  )
  drawVerticalCol(
    '缙云叠翠云湖澄碧',
    w * 0.044,
    h * 0.145,
    25,
    '500 20px "Noto Serif CJK SC", "Songti SC", "KaiTi", serif',
    'rgba(52, 62, 58, 0.62)',
  )

  // Vermilion imperial & collector seals in open scroll corners (重大 / 虎溪)
  drawVermilionSeal(ctx, w * 0.044, h * 0.42, 42, ['重', '大'], true)
  drawVermilionSeal(ctx, w * 0.072, h * 0.47, 46, ['虎', '溪'], false)

  // Bottom-Right open corner colophon & collector seals
  drawVerticalCol(
    '渝州重大虎溪清赏',
    w * 0.946,
    h * 0.61,
    24,
    '500 19px "Noto Serif CJK SC", "Songti SC", "KaiTi", serif',
    'rgba(46, 54, 50, 0.60)',
  )
  drawVermilionSeal(ctx, w * 0.916, h * 0.84, 46, ['重', '大'], true)
  drawVermilionSeal(ctx, w * 0.948, h * 0.90, 42, ['虎', '溪'], false)

  // Bottom-Left quiet corner collector stamp (压角章)
  drawVermilionSeal(ctx, w * 0.056, h * 0.91, 40, ['青', '绿'], false)

  // Soft parchment edge vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.36, w * 0.5, h * 0.5, w * 0.66)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(64, 52, 34, 0.14)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, w, h)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createDamaskTexture(
  baseHex: string,
  patternRgba: string,
  accentRgba: string,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, size, size)

  // Subtle woven silk sheen lines
  ctx.fillStyle = 'rgba(255, 250, 236, 0.06)'
  for (let y = 0; y < size; y += 4) ctx.fillRect(0, y, size, 1)
  ctx.fillStyle = 'rgba(40, 34, 24, 0.04)'
  for (let x = 0; x < size; x += 6) ctx.fillRect(x, 0, 1, size)

  // Classical Song brocade geometric fret & lotus-diamond motif (回纹菱花锦)
  ctx.strokeStyle = patternRgba
  ctx.lineWidth = 2
  const cell = 64
  for (let gy = 0; gy < size; gy += cell) {
    for (let gx = 0; gx < size; gx += cell) {
      const cx = gx + cell * 0.5
      const cy = gy + cell * 0.5
      ctx.beginPath()
      ctx.moveTo(cx, gy + 5)
      ctx.lineTo(gx + cell - 5, cy)
      ctx.lineTo(cx, gy + cell - 5)
      ctx.lineTo(gx + 5, cy)
      ctx.closePath()
      ctx.stroke()

      ctx.strokeStyle = accentRgba
      ctx.beginPath()
      ctx.arc(cx, cy, 10, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = patternRgba

      // Small corner petals
      for (let a = 0; a < 4; a++) {
        const ang = (a * Math.PI) / 2 + Math.PI / 4
        ctx.beginPath()
        ctx.arc(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16, 4, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  return tex
}

// ---------------------------------------------------------------------------
// 2. Sculpted Continuous Song-Dynasty Mountain Ranges (ZERO Party-Hat Cones!)
// ---------------------------------------------------------------------------
interface RangePlateau {
  s: number
  t: number
  radius: number
  targetH: number
}

interface MountainRangeDef {
  spine: [number, number][]
  segU: number
  segV: number
  halfWidthFront: number
  halfWidthBack: number
  maxHeight: number
  peakProfile: (s: number) => number
  noiseScale: number
  seed: number
  azuriteStrength: number
  ochreStrength: number
  plateau?: RangePlateau
}

interface RangeEvaluator {
  curve: THREE.CatmullRomCurve3
  def: MountainRangeDef
  evalPoint: (s: number, t: number) => {
    x: number
    y: number
    z: number
    h: number
    hNorm: number
    ridge: number
  }
}

function createRangeEvaluator(def: MountainRangeDef): RangeEvaluator {
  const curve = new THREE.CatmullRomCurve3(
    def.spine.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  const pt = new THREE.Vector3()
  const tan = new THREE.Vector3()

  function evalPoint(s: number, t: number) {
    curve.getPointAt(s, pt)
    curve.getTangentAt(s, tan)
    // Outward normal pointing toward campus/front (t < 0) vs away/back (t > 0).
    // Compute left normal (-tan.z, tan.x); orient so t < 0 always faces toward campus center (-1.1, 1.35).
    let nx = -tan.z
    let nz = tan.x
    const nl = Math.hypot(nx, nz) || 1
    nx /= nl
    nz /= nl
    const toCenterDot = nx * (-1.1 - pt.x) + nz * (1.35 - pt.z)
    if (toCenterDot > 0) {
      nx = -nx
      nz = -nz
    }

    const hw = t < 0 ? def.halfWidthFront : def.halfWidthBack
    const lateral = t * hw
    const x = pt.x + nx * lateral
    const z = pt.z + nz * lateral

    // Longitudinal & transverse smooth envelopes so mountain skirts melt cleanly into Xuan silk (y = -0.45)
    const endFade = smoothstep(0.0, 0.13, s) * smoothstep(1.0, 0.87, s)
    // Asymmetric Song cliff cross-section: steeper chiselled NE/front face (斧劈皴), sweeping gentler back talus
    const absT = Math.abs(t)
    const crossExp = t < 0 ? 1.28 : 1.72
    const crossFade = Math.pow(Math.max(0, 1.0 - absT), crossExp) * smoothstep(1.0, 0.72, absT)

    // 4-octave ridged multifractal relief + secondary spur ribs
    const rNoise = ridgedFbm4(x * def.noiseScale + def.seed, z * def.noiseScale - def.seed * 0.7)
    const spur = ridgedFbm4(x * def.noiseScale * 1.9 - def.seed * 1.3, z * def.noiseScale * 1.9 + def.seed)
    const broad = fbm3(x * 0.24 + def.seed * 0.4, z * 0.24 - def.seed * 0.3)

    // Chisel-faceted NE axe-cut cliff strata (斧劈皴) on front escarpment
    const axeStep =
      t < 0.08
        ? Math.sin((rNoise * 5.2 + t * 4.5 + s * 7.0) * Math.PI) * 0.065 * (1.0 - absT)
        : 0

    // Ridge crest modulation along spine (distinct multi-peak Song peaks, zero uniform walls)
    const profile = def.peakProfile(s)
    const crestBoost = 0.56 + 0.58 * rNoise + 0.22 * spur + 0.14 * broad + axeStep

    // Exact huxiPerimeter clearance guarantee (ZERO campus overlaps!)
    const dPerim = perimeterClearance(x, z)
    const clearMask = smoothstep(0.26, 1.18, dPerim)

    // Also clamp gently near the outer Xuan painting border so no mountain spills onto the brocade/rollers
    const dxS = x - SCROLL_CENTER_X
    const dzS = z - SCROLL_CENTER_Z
    const localU = dxS * -Math.cos(HERO_YAW) + dzS * -Math.sin(HERO_YAW)
    const localV = dxS * -Math.sin(HERO_YAW) + dzS * Math.cos(HERO_YAW)
    const scrollMask =
      smoothstep(-9.75, -8.55, localU) *
      smoothstep(9.75, 8.55, localU) *
      smoothstep(-9.2, -7.8, localV) *
      smoothstep(10.05, 9.05, localV)

    let h = def.maxHeight * profile * endFade * crossFade * crestBoost * clearMask * scrollMask

    // Optional sculpted cliff terrace plateau for ridge pavilions
    if (def.plateau) {
      const pPt = curve.getPointAt(def.plateau.s)
      const pTan = curve.getTangentAt(def.plateau.s)
      let pnx = -pTan.z
      let pnz = pTan.x
      const pnl = Math.hypot(pnx, pnz) || 1
      pnx /= pnl
      pnz /= pnl
      if (pnx * (-1.1 - pPt.x) + pnz * (1.35 - pPt.z) > 0) {
        pnx = -pnx
        pnz = -pnz
      }
      const pHw = def.plateau.t < 0 ? def.halfWidthFront : def.halfWidthBack
      const px = pPt.x + pnx * def.plateau.t * pHw
      const pz = pPt.z + pnz * def.plateau.t * pHw
      const dist = Math.hypot(x - px, z - pz)
      if (dist < def.plateau.radius * 2.2) {
        const blend = 1.0 - smoothstep(def.plateau.radius * 0.72, def.plateau.radius * 2.15, dist)
        h = THREE.MathUtils.lerp(h, def.plateau.targetH * clearMask, blend)
      }
    }

    const y = SCROLL_FLOOR_Y + (h > 0.002 ? h : -0.004)
    const hNorm = THREE.MathUtils.clamp(h / Math.max(0.01, def.maxHeight), 0, 1)
    const ridge = THREE.MathUtils.clamp((rNoise * 0.7 + spur * 0.3) * (1.0 - absT * 0.75), 0, 1)
    return { x, y, z, h, hNorm, ridge }
  }

  return { curve, def, evalPoint }
}

function buildMountainRangeGeometry(evaluator: RangeEvaluator): {
  meshGeo: THREE.BufferGeometry
  inkSegments: number[]
} {
  const { segU, segV, azuriteStrength, ochreStrength, seed } = evaluator.def
  const plane = new THREE.PlaneGeometry(1, 1, segU, segV)
  const pos = plane.attributes.position
  const count = pos.count
  const hNorms = new Float32Array(count)
  const ridges = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    // PlaneGeometry default x ∈ [-0.5, 0.5], y ∈ [-0.5, 0.5]
    const s = pos.getX(i) + 0.5
    const t = pos.getY(i) * 2.0 // [-1, 1]
    const pt = evaluator.evalPoint(s, t)
    pos.setXYZ(i, pt.x, pt.y, pt.z)
    hNorms[i] = pt.hNorm
    ridges[i] = pt.ridge
  }
  pos.needsUpdate = true
  plane.computeVertexNormals()

  // Authentic 王希孟《千里江山图》 mineral pigment palette
  const colXuan = new THREE.Color(0xe8dfc4) // Warm Xuan silk foothills
  const colOchre = new THREE.Color(0xbe9154) // Earthy ochre / burnt sienna cliff footings (赭石)
  const colSienna = new THREE.Color(0x9e6f3a) // Deep axe-cut cliff ochre
  const colMalachite = new THREE.Color(0x2c7e63) // Lush mineral malachite green (石绿)
  const colDeepGreen = new THREE.Color(0x1f6250) // Shaded emerald valley
  const colAzurite = new THREE.Color(0x144a5e) // Deep mineral azurite summit (石青)
  const colIndigoPeak = new THREE.Color(0x10394d) // High imperial blue summit
  const colGold = new THREE.Color(0xdcb96c) // Sunlit gold-ochre ridge highlight (泥金)
  const sunDir = new THREE.Vector3(-0.46, 0.78, -0.42).normalize()

  const norm = plane.attributes.normal
  const rgb = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const nx = norm.getX(i)
    const ny = norm.getY(i)
    const nz = norm.getZ(i)
    const hn = hNorms[i]
    const rd = ridges[i]

    const slope = 1.0 - Math.max(0, ny)
    const sunDot = Math.max(0, nx * sunDir.x + ny * sunDir.y + nz * sunDir.z)
    const grain = fbm3(x * 1.65 + seed, z * 1.65 - seed)
    const strata = 0.5 + 0.5 * Math.sin(y * 13.5 + grain * 4.2)

    // 1) Silk base -> earthy ochre cliff footing
    tmpColor.copy(colXuan)
    const ochreAmt = smoothstep(0.03, 0.24, hn) * (0.76 + 0.24 * ochreStrength)
    tmpColorB.copy(colOchre).lerp(colSienna, smoothstep(0.28, 0.72, slope) * 0.65)
    tmpColor.lerp(tmpColorB, ochreAmt)

    // 2) Ochre -> lush malachite green slopes (leaving warm ochre on lower cliff faces!)
    const malachiteStart = 0.17 + slope * 0.14
    const malachiteAmt = smoothstep(malachiteStart, malachiteStart + 0.34, hn) * (0.82 + 0.18 * strata)
    tmpColorC.copy(colMalachite).lerp(colDeepGreen, (1.0 - sunDot) * 0.48)
    tmpColor.lerp(tmpColorC, malachiteAmt)

    // 3) Malachite -> deep mineral azurite summits
    const azuriteAmt = smoothstep(0.46, 0.86, hn + rd * 0.16) * azuriteStrength
    tmpColorB.copy(colAzurite).lerp(colIndigoPeak, smoothstep(0.72, 0.98, hn) * 0.65)
    tmpColor.lerp(tmpColorB, azuriteAmt)

    // 4) Expose warm ochre-gold on sharp axe-cut cliff cuts (斧劈皴)
    const cliffCut = smoothstep(0.44, 0.78, slope) * smoothstep(0.12, 0.35, hn) * (1.0 - smoothstep(0.65, 0.90, hn))
    tmpColor.lerp(colOchre, cliffCut * 0.36 * ochreStrength)

    // 5) Sunlit gold-ochre (泥金 #DCB96C) ridge highlights on crisp crests
    const goldHighlight = smoothstep(0.56, 0.88, rd) * smoothstep(0.32, 0.76, sunDot) * smoothstep(0.28, 0.75, hn)
    tmpColor.lerp(colGold, goldHighlight * 0.44)

    // 6) Gentle brushwork mineral grain & foothill mist veil (留白入烟)
    const brushMod = 0.93 + 0.13 * grain
    tmpColor.multiplyScalar(brushMod)
    const foothillVeil = 1.0 - smoothstep(0.0, 0.11, hn)
    tmpColor.lerp(colXuan, foothillVeil * 0.88)

    tmpColor.toArray(rgb, i * 3)
  }
  plane.setAttribute('color', new THREE.BufferAttribute(rgb, 3))

  // Extract selective sumi-ink ridge highlight lines (EdgesGeometry threshold 16°, skip flat Xuan skirt)
  const edges = new THREE.EdgesGeometry(plane, 16)
  const ep = edges.attributes.position
  const inkSegments: number[] = []
  for (let i = 0; i < ep.count; i += 2) {
    const y0 = ep.getY(i)
    const y1 = ep.getY(i + 1)
    if (y0 < SCROLL_FLOOR_Y + 0.18 && y1 < SCROLL_FLOOR_Y + 0.18) continue
    inkSegments.push(ep.getX(i), y0 + 0.004, ep.getZ(i), ep.getX(i + 1), y1 + 0.004, ep.getZ(i + 1))
  }
  edges.dispose()

  const nonIdx = plane.toNonIndexed()
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv')
  plane.dispose()
  return { meshGeo: nonIdx, inkSegments }
}

// ---------------------------------------------------------------------------
// 3. Silky Animated Ink-Mist Ribbons (巴山夜雨 · 云烟缥缈, 1 ShaderMaterial Mesh)
// ---------------------------------------------------------------------------
interface MistRibbonDef {
  pts: [number, number, number][]
  width: number
  tilt: number
  phase: number
  speed: number
  opacity: number
}

function buildInkMistRibbons(defs: MistRibbonDef[]): {
  mesh: THREE.Mesh
  material: THREE.ShaderMaterial
} {
  const segsU = 38
  const segsV = 5
  const positions: number[] = []
  const uvs: number[] = []
  const seeds: number[] = []
  const indices: number[] = []
  let vertexOffset = 0

  const p = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const side = new THREE.Vector3()
  const ribbonNormal = new THREE.Vector3()

  for (const def of defs) {
    const curve = new THREE.CatmullRomCurve3(
      def.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      'centripetal',
    )
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU
      curve.getPointAt(u, p)
      curve.getTangentAt(u, tan).normalize()
      side.crossVectors(tan, up).normalize()
      // Tilt ribbon smoothly between horizontal (floating blanket) and tilted billboard (volumetric from 37° camera)
      const cosT = Math.cos(def.tilt)
      const sinT = Math.sin(def.tilt)
      ribbonNormal.set(side.x * cosT, sinT, side.z * cosT).normalize()

      const wMod = 0.72 + 0.28 * Math.sin(u * Math.PI)
      for (let iv = 0; iv <= segsV; iv++) {
        const v = iv / segsV
        const lat = (v - 0.5) * def.width * wMod
        const waveY = Math.sin(u * Math.PI * 3.0 + def.phase) * 0.045 * Math.sin(v * Math.PI)
        positions.push(
          p.x + ribbonNormal.x * lat,
          p.y + ribbonNormal.y * lat + waveY,
          p.z + ribbonNormal.z * lat,
        )
        uvs.push(u, v)
        seeds.push(def.phase, def.speed, def.opacity)
      }
    }
    const stride = segsV + 1
    for (let iu = 0; iu < segsU; iu++) {
      for (let iv = 0; iv < segsV; iv++) {
        const a = vertexOffset + iu * stride + iv
        const b = a + stride
        const c = a + 1
        const d = b + 1
        indices.push(a, b, c, c, b, d)
      }
    }
    vertexOffset += (segsU + 1) * stride
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 3))
  geo.setIndex(indices)

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aSeed;
      varying vec2 vUv;
      varying vec3 vSeed;
      varying float vWorldY;
      uniform float uTime;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        vec3 p = position;
        float drift = sin(uTime * 0.28 * aSeed.y + uv.x * 6.2831 + aSeed.x) * 0.055;
        p.y += drift * sin(uv.x * 3.14159);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldY = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      varying vec2 vUv;
      varying vec3 vSeed;
      varying float vWorldY;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.82, 0.57, -0.57, 0.82);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04 + vec2(1.7, 3.1);
          a *= 0.49;
        }
        return v;
      }

      void main() {
        float t = uTime * 0.075 * vSeed.y;
        vec2 q = vec2(vUv.x * 4.4 - t + vSeed.x, vUv.y * 2.4 + vSeed.x * 0.37);
        // Domain-warped calligraphic wisps
        vec2 warp = vec2(fbm(q + vec2(0.0, t * 0.4)), fbm(q + vec2(4.2, 1.9 - t * 0.3)));
        float wisp = fbm(q + warp * 1.45);
        float streak = fbm(vec2(vUv.x * 7.8 - t * 1.5, vUv.y * 3.1 + warp.x * 1.2));
        float density = smoothstep(0.26, 0.78, wisp * 0.68 + streak * 0.32);

        // 4-edge smoothstep feathering (zero hard quad edges!)
        float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float edgeY = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.64, vUv.y);
        float alpha = density * edgeX * edgeY * vSeed.z;
        if (alpha < 0.008) discard;

        // Day: luminous Xuan silk cream & celadon mist -> Twilight: 巴山夜雨 moonlit indigo-silver & warm lantern haze
        vec3 dayCore = vec3(0.95, 0.92, 0.84);
        vec3 dayTint = vec3(0.76, 0.85, 0.81);
        vec3 duskCore = vec3(0.46, 0.60, 0.68);
        vec3 duskWarm = vec3(0.66, 0.56, 0.44);
        vec3 dayCol = mix(dayTint, dayCore, smoothstep(0.32, 0.75, wisp));
        vec3 duskCol = mix(duskCore, duskWarm, (1.0 - smoothstep(0.25, 1.15, vWorldY)) * 0.38);
        vec3 col = mix(dayCol, duskCol, uDusk);

        gl_FragColor = vec4(col, alpha * mix(1.0, 0.86, uDusk));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

  const mesh = new THREE.Mesh(geo, material)
  mesh.renderOrder = 3
  mesh.frustumCulled = false
  return { mesh, material }
}

// ---------------------------------------------------------------------------
// 4. Sweeping Upturned-Eave Double-Tier Hexagonal Pavilions (飞檐重檐六角亭)
// ---------------------------------------------------------------------------
function buildConcaveHexRoof(
  rBottom: number,
  rTop: number,
  height: number,
  eaveUp: number,
  yBase: number,
  tileHex: number,
  underHex: number,
  ridgeHex: number,
): THREE.BufferGeometry {
  const sides = 6
  const rings = 7
  const segPerSide = 4
  const positions: number[] = []
  const colors: number[] = []

  const cTop = new THREE.Color(tileHex)
  const cMid = new THREE.Color(tileHex).lerp(new THREE.Color(0x133c48), 0.25)
  const cUnder = new THREE.Color(underHex)
  const cRidge = new THREE.Color(ridgeHex)

  function roofPt(sideIdx: number, sub: number, t: number, yOff = 0): [number, number, number] {
    const a0 = (sideIdx * Math.PI * 2) / sides
    const a1 = ((sideIdx + 1) * Math.PI * 2) / sides
    const rRing = rTop + (rBottom - rTop) * (t + 0.08 * t * t * t)
    const x0 = Math.cos(a0) * rRing
    const z0 = Math.sin(a0) * rRing
    const x1 = Math.cos(a1) * rRing
    const z1 = Math.sin(a1) * rRing
    // Interpolate along hexagonal chord with subtle inward scallop near eaves
    const x = x0 + (x1 - x0) * sub
    const z = z0 + (z1 - z0) * sub
    // Distance from mid-chord (0 at middle, 1 at corner rib) drives genuine 飞檐翘角 corner flare!
    const cornerness = Math.abs(sub * 2.0 - 1.0)
    const cornerFlare = Math.pow(cornerness, 1.85) * eaveUp * Math.pow(t, 2.7)
    const catenaryY = height * Math.pow(1.0 - t, 1.68)
    const extraOut = 1.0 + 0.14 * cornerness * Math.pow(t, 3.0)
    return [x * extraOut, yBase + catenaryY + cornerFlare + yOff, z * extraOut]
  }

  function pushTri(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    col: THREE.Color,
  ) {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b)
  }

  for (let s = 0; s < sides; s++) {
    for (let r = 0; r < rings; r++) {
      const t0 = r / rings
      const t1 = (r + 1) / rings
      for (let k = 0; k < segPerSide; k++) {
        const u0 = k / segPerSide
        const u1 = (k + 1) / segPerSide
        const p00 = roofPt(s, u0, t0)
        const p10 = roofPt(s, u1, t0)
        const p01 = roofPt(s, u0, t1)
        const p11 = roofPt(s, u1, t1)

        const isRib = k === 0 || k === segPerSide - 1
        tmpColor.copy(r < 2 ? cMid : cTop)
        if (isRib) tmpColor.lerp(cRidge, 0.24)
        // Upper tiled roof surface (outward +Y winding for clockwise XZ theta)
        pushTri(p00, p11, p01, tmpColor)
        pushTri(p00, p10, p11, tmpColor)

        // Warm ochre-gold timber soffit underneath (gives solid thickness & catches low camera view!)
        const thickness = 0.018 + 0.01 * t1
        const q00: [number, number, number] = [p00[0], p00[1] - thickness, p00[2]]
        const q10: [number, number, number] = [p10[0], p10[1] - thickness, p10[2]]
        const q01: [number, number, number] = [p01[0], p01[1] - thickness, p01[2]]
        const q11: [number, number, number] = [p11[0], p11[1] - thickness, p11[2]]
        pushTri(q00, q01, q11, cUnder)
        pushTri(q00, q11, q10, cUnder)

        // Outer fascia rim at eave tip (outward radial winding)
        if (r === rings - 1) {
          pushTri(p01, q11, q01, cRidge)
          pushTri(p01, p11, q11, cRidge)
        }
      }
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

function appendHexPavilion(
  archParts: THREE.BufferGeometry[],
  lanternParts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  scale: number,
  yaw: number,
  waterBase = false,
) {
  const localParts: THREE.BufferGeometry[] = []
  const localLanterns: THREE.BufferGeometry[] = []

  const addBox = (w: number, h: number, d: number, px: number, py: number, pz: number, hex: number, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d)
    if (ry) g.rotateY(ry)
    g.translate(px, py, pz)
    localParts.push(prepColored(g, hex))
    g.dispose()
  }

  const addCyl = (
    rt: number,
    rb: number,
    h: number,
    seg: number,
    px: number,
    py: number,
    pz: number,
    hex: number,
  ) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg).translate(px, py, pz)
    localParts.push(prepColored(g, hex))
    g.dispose()
  }

  // Carved marble xumi pedestal base (须弥座台基) — extended deep foundation if lakeside/cliffside
  if (waterBase) {
    addCyl(0.32, 0.36, 0.14, 6, 0, -0.05, 0, 0xcbc2ae)
  } else {
    addCyl(0.33, 0.39, 0.16, 6, 0, -0.06, 0, 0x9b8662)
  }
  addCyl(0.30, 0.315, 0.055, 6, 0, 0.032, 0, 0xe7e0ce)
  addCyl(0.265, 0.275, 0.034, 6, 0, 0.072, 0, 0xefe9d8)

  // Stone entrance steps on one face
  addBox(0.11, 0.032, 0.09, 0, 0.025, 0.29, 0xe4dcc8)
  addBox(0.11, 0.022, 0.06, 0, 0.052, 0.265, 0xede6d5)

  // 6 vermilion lacquer pillars + stone bases + carved marble balustrade + bracket capitals (斗拱)
  const colR = 0.215
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6
    const cx = Math.cos(a) * colR
    const cz = Math.sin(a) * colR
    addCyl(0.02, 0.024, 0.024, 6, cx, 0.098, cz, 0xd8d0bc)
    addCyl(0.015, 0.017, 0.235, 8, cx, 0.222, cz, 0xa92b20)
    // Ornate emerald/gold dougong bracket capital
    addBox(0.044, 0.022, 0.044, cx, 0.342, cz, 0xc89b48, -a)
    addBox(0.056, 0.016, 0.032, cx, 0.358, cz, 0x226858, -a)

    // Marble balustrade panels between 5 of the 6 column pairs (leaving entrance side open)
    if (i !== 1) {
      const aNext = ((i + 1) * Math.PI * 2) / 6
      const mx = (cx + Math.cos(aNext) * colR) * 0.5
      const mz = (cz + Math.sin(aNext) * colR) * 0.5
      const segLen = colR * 0.94
      const segYaw = -Math.atan2(Math.sin(aNext) - Math.sin(a), Math.cos(aNext) - Math.cos(a))
      addBox(segLen, 0.052, 0.016, mx, 0.118, mz, 0xeae3d1, segYaw)
      addBox(segLen, 0.015, 0.024, mx, 0.15, mz, 0xf2ece0, segYaw)
      // Vermilion lintel frieze beam (额枋)
      addBox(segLen, 0.026, 0.022, mx, 0.322, mz, 0x9b261c, segYaw)
      addBox(segLen, 0.014, 0.025, mx, 0.342, mz, 0x226858, segYaw)
    }
  }

  // Lower sweeping upturned-eave hexagonal roof (下层飞檐)
  localParts.push(buildConcaveHexRoof(0.375, 0.165, 0.145, 0.058, 0.352, 0x1d5b66, 0xb88b4a, 0xd9b35f))

  // Upper clerestory drum & 6 short upper vermilion columns (重檐平坐)
  addCyl(0.148, 0.155, 0.105, 6, 0, 0.525, 0, 0xd8caa6)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6
    addCyl(0.012, 0.013, 0.115, 6, Math.cos(a) * 0.152, 0.532, Math.sin(a) * 0.152, 0xa92b20)
  }

  // Upper sweeping upturned-eave hexagonal crown roof (上层飞檐)
  localParts.push(buildConcaveHexRoof(0.285, 0.016, 0.175, 0.054, 0.578, 0x185260, 0xb88b4a, 0xe0b75c))

  // Turned Gold Lotus Finial (鎏金宝顶)
  addCyl(0.026, 0.036, 0.026, 8, 0, 0.76, 0, 0xd9ad4a)
  const bead = new THREE.SphereGeometry(0.024, 8, 6).translate(0, 0.79, 0)
  localParts.push(prepColored(bead, 0xe8be58))
  bead.dispose()
  addCyl(0.004, 0.014, 0.052, 6, 0, 0.832, 0, 0xe8be58)

  // Warm hanging palace lantern suspended under lower eaves
  const lan = new THREE.SphereGeometry(0.034, 8, 6)
  lan.scale(0.85, 1.25, 0.85)
  lan.translate(0, 0.278, 0)
  localLanterns.push(prepColored(lan, 0xffd27a))
  lan.dispose()

  const mat = new THREE.Matrix4()
    .makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationY(yaw))
    .multiply(new THREE.Matrix4().makeScale(scale, scale, scale))

  for (const g of localParts) {
    g.applyMatrix4(mat)
    archParts.push(g)
  }
  for (const g of localLanterns) {
    g.applyMatrix4(mat)
    lanternParts.push(g)
  }
}

// ---------------------------------------------------------------------------
// 5. Curved Vermilion-and-Stone Arched Footbridges (朱栏石拱桥)
// ---------------------------------------------------------------------------
function appendArchedBridge(
  parts: THREE.BufferGeometry[],
  ax: number,
  az: number,
  bx: number,
  bz: number,
  waterY: number,
  width: number,
  archHeight: number,
) {
  const dx = bx - ax
  const dz = bz - az
  const span = Math.hypot(dx, dz)
  const cx = (ax + bx) * 0.5
  const cz = (az + bz) * 0.5
  const yaw = -Math.atan2(dz, dx)

  const local: THREE.BufferGeometry[] = []
  const segs = 14
  const stepLen = span / segs

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs
    const t1 = (i + 1) / segs
    const tm = (t0 + t1) * 0.5
    const x0 = (t0 - 0.5) * span
    const x1 = (t1 - 0.5) * span
    const xm = (tm - 0.5) * span
    const y0 = waterY + 0.02 + Math.sin(t0 * Math.PI) * archHeight
    const y1 = waterY + 0.02 + Math.sin(t1 * Math.PI) * archHeight
    const ym = (y0 + y1) * 0.5
    const slopeAng = Math.atan2(y1 - y0, x1 - x0)
    const segReal = Math.hypot(x1 - x0, y1 - y0)

    // White-stone arched deck tread (青石桥面)
    const deck = new THREE.BoxGeometry(segReal + 0.012, 0.026, width)
    deck.rotateZ(slopeAng)
    deck.translate(xm, ym, 0)
    local.push(prepColored(deck, i % 2 === 0 ? 0xe0d8c6 : 0xd5ccb8))
    deck.dispose()

    // Cut-stone arch spandrel / voussoir flanks (石拱券)
    for (const side of [-1, 1]) {
      const spH = Math.max(0.025, ym - (waterY - 0.01))
      const edgeFade = Math.sin(tm * Math.PI)
      if (edgeFade < 0.45) {
        const sp = new THREE.BoxGeometry(stepLen + 0.01, spH, 0.022)
        sp.translate(xm, waterY - 0.01 + spH * 0.5, side * (width * 0.48))
        local.push(prepColored(sp, 0xbcb4a0))
        sp.dispose()
      } else {
        const rib = new THREE.BoxGeometry(segReal + 0.012, 0.036, 0.024)
        rib.rotateZ(slopeAng)
        rib.translate(xm, ym - 0.024, side * (width * 0.48))
        local.push(prepColored(rib, 0xc4bca8))
        rib.dispose()
      }

      // Curved vermilion wooden railing top rail & mid-panel (朱红栏杆)
      const rail = new THREE.BoxGeometry(segReal + 0.014, 0.014, 0.014)
      rail.rotateZ(slopeAng)
      rail.translate(xm, ym + 0.072, side * (width * 0.46))
      local.push(prepColored(rail, 0xad2d22))
      rail.dispose()

      const midRail = new THREE.BoxGeometry(segReal + 0.01, 0.009, 0.01)
      midRail.rotateZ(slopeAng)
      midRail.translate(xm, ym + 0.04, side * (width * 0.46))
      local.push(prepColored(midRail, 0x9c281e))
      midRail.dispose()
    }
  }

  // Carved stone-capped vermilion railing posts (望柱)
  for (let i = 0; i <= 6; i++) {
    const t = i / 6
    const px = (t - 0.5) * span
    const py = waterY + 0.02 + Math.sin(t * Math.PI) * archHeight
    for (const side of [-1, 1]) {
      const post = new THREE.BoxGeometry(0.016, 0.088, 0.016).translate(px, py + 0.046, side * (width * 0.46))
      local.push(prepColored(post, 0xa82a20))
      post.dispose()
      const cap = new THREE.SphereGeometry(0.012, 6, 5).translate(px, py + 0.095, side * (width * 0.46))
      local.push(prepColored(cap, 0xeae2cf))
      cap.dispose()
    }
  }

  // Solid stone bank abutments at both ends
  for (const end of [-1, 1]) {
    const abut = new THREE.BoxGeometry(0.085, 0.075, width * 1.18).translate(
      end * (span * 0.5 + 0.025),
      waterY + 0.002,
      0,
    )
    local.push(prepColored(abut, 0xc7bea9))
    abut.dispose()
  }

  const mat = new THREE.Matrix4()
    .makeTranslation(cx, 0, cz)
    .multiply(new THREE.Matrix4().makeRotationY(yaw))
  for (const g of local) {
    g.applyMatrix4(mat)
    parts.push(g)
  }
}

// ---------------------------------------------------------------------------
// 6. Merged Vertex-Colored Azurite-Ochre Scholar Rocks (青绿坡石)
// ---------------------------------------------------------------------------
function appendScholarRockCluster(
  parts: THREE.BufferGeometry[],
  cx: number,
  yBase: number,
  cz: number,
  scale: number,
  seed: number,
  boulders = 3,
) {
  const cOchre = new THREE.Color(0xb6884e)
  const cMalachite = new THREE.Color(0x2a765c)
  const cAzurite = new THREE.Color(0x164a5d)
  const cCream = new THREE.Color(0xdfd6bc)

  for (let b = 0; b < boulders; b++) {
    const s = seed * 13.7 + b * 7.1
    const ang = hash(s) * Math.PI * 2
    const dist = b === 0 ? 0 : (0.38 + hash(s + 1.3) * 0.42) * scale
    const r = scale * (b === 0 ? 1.0 : 0.48 + hash(s + 2.1) * 0.36)
    const sx = r * (0.95 + hash(s + 3.2) * 0.55)
    const sy = r * (0.52 + hash(s + 4.4) * 0.48)
    const sz = r * (0.85 + hash(s + 5.6) * 0.55)

    const ico = new THREE.IcosahedronGeometry(1, 1)
    const pos = ico.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i)
      let vy = pos.getY(i)
      let vz = pos.getZ(i)
      // Angular Song scholar-rock chisel facets & flat seated base
      const crag = 0.78 + 0.42 * hash(s + i * 2.31)
      vx *= sx * crag
      vz *= sz * crag
      vy = vy < -0.15 ? -0.18 * sy : vy * sy * crag
      pos.setXYZ(i, vx, vy, vz)
    }
    ico.rotateY(hash(s + 8.9) * Math.PI * 2)
    ico.translate(cx + Math.cos(ang) * dist, yBase + sy * 0.14, cz + Math.sin(ang) * dist)
    ico.computeVertexNormals()

    const colored = prepColored(ico, (_x, py, _z, _nx, ny, _nz, out) => {
      const hFrac = THREE.MathUtils.clamp((py - yBase) / Math.max(0.05, sy * 1.15), 0, 1)
      out.copy(cOchre)
      out.lerp(cMalachite, smoothstep(0.18, 0.68, hFrac))
      out.lerp(cAzurite, smoothstep(0.55, 0.96, hFrac) * 0.78)
      if (ny > 0.72) out.lerp(cCream, 0.14)
    })
    parts.push(colored)
    ico.dispose()
  }
}

// ---------------------------------------------------------------------------
// 7. Multi-Layer Ink-Dot Pine Groves (层叠古松 & 点苔)
// ---------------------------------------------------------------------------
function buildGnarledPineTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // Sweeping gnarled main trunk with classical Song S-curve
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0.018, 0.24, 0.01),
    new THREE.Vector3(-0.022, 0.56, -0.012),
    new THREE.Vector3(0.016, 0.84, 0.014),
    new THREE.Vector3(-0.008, 1.0, 0.0),
  ])
  const mainTube = new THREE.TubeGeometry(mainCurve, 8, 0.055, 5, false)
  // Taper trunk radius upward
  const pos = mainTube.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const taper = 1.18 - y * 0.68
    const center = mainCurve.getPoint(THREE.MathUtils.clamp(y, 0, 1))
    pos.setXYZ(i, center.x + (pos.getX(i) - center.x) * taper, y, center.z + (pos.getZ(i) - center.z) * taper)
  }
  mainTube.computeVertexNormals()
  parts.push(prepColored(mainTube, 0x3f2d22))
  mainTube.dispose()

  // Two asymmetric reaching pine boughs supporting the lower cloud pads
  const bough1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.014, 0.52, -0.008),
    new THREE.Vector3(-0.18, 0.58, -0.06),
    new THREE.Vector3(-0.34, 0.62, -0.09),
  ])
  const b1Geo = new THREE.TubeGeometry(bough1, 5, 0.022, 4, false)
  parts.push(prepColored(b1Geo, 0x473326))
  b1Geo.dispose()

  const bough2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01, 0.72, 0.01),
    new THREE.Vector3(0.16, 0.78, 0.07),
    new THREE.Vector3(0.30, 0.80, 0.11),
  ])
  const b2Geo = new THREE.TubeGeometry(bough2, 5, 0.019, 4, false)
  parts.push(prepColored(b2Geo, 0x473326))
  b2Geo.dispose()

  return mergeAndDispose(parts)
}

function buildFourTierPinePadGeometry(): THREE.BufferGeometry {
  // 4-tier asymmetric flat scalloped ink-wash pine cloud pads (车轮松 / 层叠松针)
  const tiers: [number, number, number, number, number, number, number][] = [
    // [x, y, z, rx, ry, rz, shade]
    [-0.32, 0.68, -0.08, 0.52, 0.155, 0.44, 0.78],
    [0.28, 0.84, 0.12, 0.48, 0.15, 0.42, 0.88],
    [-0.08, 1.02, 0.05, 0.62, 0.17, 0.54, 0.94],
    [0.06, 1.18, -0.04, 0.44, 0.145, 0.39, 1.0],
  ]
  const parts: THREE.BufferGeometry[] = []
  for (let ti = 0; ti < tiers.length; ti++) {
    const [tx, ty, tz, rx, ry, rz, shade] = tiers[ti]
    const g = new THREE.IcosahedronGeometry(1, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      let vx = p.getX(i)
      let vy = p.getY(i)
      let vz = p.getZ(i)
      const ang = Math.atan2(vz, vx)
      // Organic scalloped needle-fan edge (松针层叠边)
      const fan = 0.88 + 0.18 * Math.sin(ang * 5.0 + ti * 1.9) + 0.08 * Math.cos(ang * 3.0 - ti)
      vx *= rx * fan
      vz *= rz * fan
      // Flat underside, softly domed ink-wash upper pad
      vy = vy < 0 ? vy * ry * 0.42 : vy * ry * 1.15
      p.setXYZ(i, vx + tx, vy + ty, vz + tz)
    }
    g.computeVertexNormals()
    parts.push(
      prepColored(g, (_x, py, _z, _nx, ny, _nz, out) => {
        // Grayscale/celadon tonal modulation multiplied by per-instance mineral color
        const topLight = smoothstep(-0.2, 0.9, ny)
        const v = (0.58 + 0.42 * topLight) * shade
        const topWarm = smoothstep(0.65, 1.0, ny) * (py > 0.95 ? 0.08 : 0.03)
        out.setRGB(Math.min(1, v + topWarm), Math.min(1, v + topWarm * 0.7), Math.min(1, v * 0.94))
      }),
    )
    g.dispose()
  }
  return mergeAndDispose(parts)
}

function buildInkDotMossGeometry(): THREE.BufferGeometry {
  // Classical Song Mi-dot / pepper-dot moss tuft (点苔) — 4 grouped organic brushstrokes
  const dots: [number, number, number, number, number, number, number][] = [
    [0, 0.36, 0, 0.58, 0.46, 0.52, 0.96],
    [0.36, 0.28, 0.22, 0.42, 0.36, 0.38, 0.84],
    [-0.34, 0.30, -0.18, 0.44, 0.38, 0.40, 0.88],
    [0.10, 0.52, -0.24, 0.34, 0.32, 0.32, 1.0],
  ]
  const parts: THREE.BufferGeometry[] = []
  for (const [x, y, z, rx, ry, rz, shade] of dots) {
    const g = new THREE.IcosahedronGeometry(1, 0)
    g.scale(rx, ry, rz)
    g.translate(x, y, z)
    g.computeVertexNormals()
    parts.push(
      prepColored(g, (_px, _py, _pz, _nx, ny, _nz, out) => {
        const s = (0.66 + 0.34 * Math.max(0, ny)) * shade
        out.setRGB(s, s, s)
      }),
    )
    g.dispose()
  }
  return mergeAndDispose(parts)
}

// ---------------------------------------------------------------------------
// 8. Animated Wooden Sampan Boats (乌篷小舟 + 船夫 + 水波尾迹 + 船头灯笼)
// ---------------------------------------------------------------------------
function buildSampanBoatGeometries(): {
  boatGeo: THREE.BufferGeometry
  lanternGeo: THREE.BufferGeometry
  wakeGeo: THREE.BufferGeometry
} {
  const parts: THREE.BufferGeometry[] = []

  // Sculpted pointed upturned wooden sampan hull (local +Z = forward bow, -Z = stern)
  const hullLen = 0.24
  const hullW = 0.068
  const hullPts: number[] = []
  const hullCols: number[] = []
  const segs = 10
  const cHullOut = new THREE.Color(0x5c3922)
  const cHullDeck = new THREE.Color(0x8a623c)
  const cHullRim = new THREE.Color(0x402616)

  function section(i: number) {
    const t = i / segs // 0 stern -> 1 bow
    const z = (t - 0.5) * hullLen
    const wFrac = Math.sin(t * Math.PI)
    const halfW = hullW * 0.5 * Math.pow(Math.max(0.001, wFrac), 0.72)
    const shear = Math.pow(Math.abs(t - 0.5) * 2.0, 2.2) * 0.022
    const yBottom = 0.002 + shear * 0.55
    const yRim = 0.028 + shear
    return { z, halfW, yBottom, yRim }
  }

  function pushQuad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    col: THREE.Color,
  ) {
    hullPts.push(
      a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
      a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2],
    )
    for (let k = 0; k < 6; k++) hullCols.push(col.r, col.g, col.b)
  }

  for (let i = 0; i < segs; i++) {
    const s0 = section(i)
    const s1 = section(i + 1)
    // Left & right gunwales
    pushQuad(
      [-s0.halfW * 0.65, s0.yBottom, s0.z],
      [-s1.halfW * 0.65, s1.yBottom, s1.z],
      [-s1.halfW, s1.yRim, s1.z],
      [-s0.halfW, s0.yRim, s0.z],
      cHullOut,
    )
    pushQuad(
      [s0.halfW, s0.yRim, s0.z],
      [s1.halfW, s1.yRim, s1.z],
      [s1.halfW * 0.65, s1.yBottom, s1.z],
      [s0.halfW * 0.65, s0.yBottom, s0.z],
      cHullOut,
    )
    // Inner plank deck
    pushQuad(
      [-s0.halfW * 0.85, s0.yRim - 0.008, s0.z],
      [-s1.halfW * 0.85, s1.yRim - 0.008, s1.z],
      [s1.halfW * 0.85, s1.yRim - 0.008, s1.z],
      [s0.halfW * 0.85, s0.yRim - 0.008, s0.z],
      cHullDeck,
    )
  }
  const hullGeo = new THREE.BufferGeometry()
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(hullPts, 3))
  hullGeo.setAttribute('color', new THREE.Float32BufferAttribute(hullCols, 3))
  hullGeo.computeVertexNormals()
  parts.push(hullGeo)

  // Curved woven dark-bamboo awning canopy (乌篷) arching over +Y along hull length Z
  const canopy = new THREE.CylinderGeometry(0.032, 0.032, 0.095, 10, 1, false, 0, Math.PI)
  canopy.rotateZ(Math.PI / 2)
  canopy.rotateY(Math.PI / 2)
  canopy.scale(1.0, 0.96, 1.0)
  canopy.translate(0, 0.027, 0.006)
  parts.push(prepColored(canopy, 0x2e2520))
  canopy.dispose()

  // Bamboo ribs along canopy
  for (const rz of [-0.032, 0.006, 0.044]) {
    const rib = new THREE.TorusGeometry(0.033, 0.003, 4, 10, Math.PI)
    rib.translate(0, 0.027, rz)
    parts.push(prepColored(rib, 0x5c4632))
    rib.dispose()
  }

  // Boatman (船夫) in pale Xuan robe + bamboo conical hat (斗笠) + sculling oar (橹) at stern
  const robe = new THREE.CylinderGeometry(0.008, 0.014, 0.038, 6).translate(0, 0.044, -0.064)
  parts.push(prepColored(robe, 0xd8ceb6))
  robe.dispose()
  const head = new THREE.SphereGeometry(0.008, 6, 5).translate(0, 0.068, -0.064)
  parts.push(prepColored(head, 0xdcc0a0))
  head.dispose()
  const hat = new THREE.ConeGeometry(0.021, 0.012, 8).translate(0, 0.076, -0.064)
  parts.push(prepColored(hat, 0xc9a35f))
  hat.dispose()
  const oar = new THREE.BoxGeometry(0.005, 0.005, 0.095)
  oar.rotateX(0.32)
  oar.rotateY(-0.24)
  oar.translate(0.022, 0.036, -0.092)
  parts.push(prepColored(oar, cHullRim.getHex()))
  oar.dispose()

  // Slender bow lantern pole
  const pole = new THREE.CylinderGeometry(0.0022, 0.0028, 0.052, 5)
  pole.rotateX(0.32)
  pole.translate(0, 0.056, 0.098)
  parts.push(prepColored(pole, 0x3b2416))
  pole.dispose()

  const boatGeo = mergeAndDispose(parts)

  // Warm glowing bow lantern bulb
  const lanternRaw = new THREE.SphereGeometry(0.011, 7, 6)
  lanternRaw.scale(0.88, 1.25, 0.88)
  lanternRaw.translate(0, 0.072, 0.112)
  const lanternGeo = prepColored(lanternRaw, 0xffca66)
  lanternRaw.dispose()

  // Soft V-shaped concentric water wake ripples behind stern
  const wakeParts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 3; i++) {
    const zOff = -0.145 - i * 0.055
    const spread = 0.028 + i * 0.022
    const wBar = 0.048 + i * 0.026
    for (const s of [-1, 1]) {
      const seg = new THREE.PlaneGeometry(0.008, wBar)
      seg.rotateX(-Math.PI / 2)
      seg.rotateY(s * 0.42)
      seg.translate(s * spread, 0.004, zOff)
      wakeParts.push(seg)
    }
  }
  const wakeGeo = mergeAndDispose(wakeParts)

  return { boatGeo, lanternGeo, wakeGeo }
}

// ---------------------------------------------------------------------------
// Main World Builder Export
// ---------------------------------------------------------------------------
export function buildHuxiShanshuiWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-shanshui-world'
  const textures: THREE.Texture[] = []

  // =========================================================================
  // 1. Palace Museum Handscroll Mounting (装裱手卷) — horizontally aligned with NE camera
  // =========================================================================
  const scrollGroup = new THREE.Group()
  scrollGroup.name = 'shanshui-handscroll'
  scrollGroup.position.set(SCROLL_CENTER_X, 0, SCROLL_CENTER_Z)
  scrollGroup.rotation.y = SCROLL_ROT_Y
  group.add(scrollGroup)

  const xuanTex = createXuanSilkTexture()
  const celadonDamaskTex = createDamaskTexture('#BACAB4', 'rgba(78, 110, 96, 0.24)', 'rgba(232, 240, 224, 0.28)', 8, 8)
  const brocadeTex = createDamaskTexture('#C8B284', 'rgba(138, 106, 56, 0.26)', 'rgba(246, 230, 184, 0.26)', 10, 9)
  textures.push(xuanTex, celadonDamaskTex, brocadeTex)

  // Inner Xuan Silk Painting Surface (top y = -0.450)
  const xuanW = 19.6
  const xuanD = 20.0
  const xuanMat = new THREE.MeshStandardMaterial({
    map: xuanTex,
    roughness: 0.94,
    metalness: 0.01,
  })
  const xuanMesh = new THREE.Mesh(new THREE.BoxGeometry(xuanW, 0.014, xuanD), xuanMat)
  xuanMesh.position.set(0, SCROLL_FLOOR_Y - 0.007, 0)
  xuanMesh.receiveShadow = true
  scrollGroup.add(xuanMesh)

  // Celadon Damask Silk Inner Trim (锦绫边, stepped cleanly below Xuan painting -> zero Z-fighting)
  const trimW = 20.6
  const trimD = 20.8
  const trimMat = new THREE.MeshStandardMaterial({
    map: celadonDamaskTex,
    roughness: 0.84,
    metalness: 0.04,
  })
  const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(trimW, 0.022, trimD), trimMat)
  trimMesh.position.set(0, SCROLL_FLOOR_Y - 0.017, 0)
  trimMesh.receiveShadow = true
  scrollGroup.add(trimMesh)

  // Antique Brocade Outer Mounting (包首 / 天地绫)
  const brocadeW = 22.4
  const brocadeD = 21.9
  const brocadeMat = new THREE.MeshStandardMaterial({
    map: brocadeTex,
    roughness: 0.82,
    metalness: 0.06,
  })
  const brocadeMesh = new THREE.Mesh(new THREE.BoxGeometry(brocadeW, 0.042, brocadeD), brocadeMat)
  brocadeMesh.position.set(0, SCROLL_FLOOR_Y - 0.036, 0)
  brocadeMesh.receiveShadow = true
  scrollGroup.add(brocadeMesh)

  // Left & Right Zitan Rosewood Cylindrical Rollers (紫檀木轴)
  const rollerX = brocadeW * 0.5 + 0.16
  const rollerLen = brocadeD + 0.42
  const rollerR = 0.27
  const rollerY = SCROLL_FLOOR_Y - 0.01
  const zitanParts: THREE.BufferGeometry[] = []
  const brassParts: THREE.BufferGeometry[] = []
  const jadeParts: THREE.BufferGeometry[] = []

  // Turned celadon-jade endcap LatheGeometry profile (青玉轴头)
  const jadeProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.245, 0.0),
    new THREE.Vector2(0.255, 0.06),
    new THREE.Vector2(0.215, 0.14),
    new THREE.Vector2(0.268, 0.26),
    new THREE.Vector2(0.255, 0.40),
    new THREE.Vector2(0.185, 0.51),
    new THREE.Vector2(0.085, 0.56),
    new THREE.Vector2(0.001, 0.58),
  ]

  for (const side of [-1, 1]) {
    const rx = side * rollerX
    const rod = new THREE.CylinderGeometry(rollerR, rollerR, rollerLen, 20)
    rod.rotateX(Math.PI / 2)
    rod.translate(rx, rollerY, 0)
    zitanParts.push(rod)

    for (const end of [-1, 1]) {
      const ez = end * (rollerLen * 0.5)
      // Brass collar ferrule ring
      const collar = new THREE.CylinderGeometry(rollerR * 1.03, rollerR * 1.03, 0.11, 20)
      collar.rotateX(Math.PI / 2)
      collar.translate(rx, rollerY, ez + end * 0.045)
      brassParts.push(collar)

      // Turned LatheGeometry celadon-jade endcap
      const cap = new THREE.LatheGeometry(jadeProfile, 22)
      cap.rotateX(end > 0 ? Math.PI / 2 : -Math.PI / 2)
      cap.translate(rx, rollerY, ez + end * 0.085)
      jadeParts.push(cap)
    }
  }

  // Braided Gold Silk Tie (锦带) + Carved Celadon-Jade Toggle (玉别子) draping gracefully beside right roller
  const tieCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(rollerX - 0.04, rollerY + rollerR * 0.92, 0.6),
    new THREE.Vector3(rollerX - 0.52, SCROLL_FLOOR_Y + 0.014, 1.65),
    new THREE.Vector3(rollerX - 0.78, SCROLL_FLOOR_Y + 0.006, 3.25),
    new THREE.Vector3(rollerX - 0.42, SCROLL_FLOOR_Y + 0.005, 4.75),
    new THREE.Vector3(rollerX - 0.66, SCROLL_FLOOR_Y + 0.005, 6.2),
  ])
  const tieFlat = new THREE.TubeGeometry(tieCurve, 32, 0.048, 8, false)
  const tPos = tieFlat.attributes.position
  for (let i = 0; i < tPos.count; i++) {
    const baseY = SCROLL_FLOOR_Y + 0.005
    const py = tPos.getY(i)
    if (py < rollerY + 0.14) {
      tPos.setY(i, baseY + (py - baseY) * 0.36)
    }
  }
  tieFlat.computeVertexNormals()
  brassParts.push(tieFlat)

  // Carved jade toggle pin (玉别子) at the tip of the gold silk tie
  const toggle = new THREE.CylinderGeometry(0.036, 0.024, 0.44, 10)
  toggle.rotateZ(Math.PI / 2)
  toggle.rotateY(0.45)
  toggle.translate(rollerX - 0.70, SCROLL_FLOOR_Y + 0.015, 6.35)
  jadeParts.push(toggle)

  const zitanMesh = new THREE.Mesh(
    mergeAndDispose(zitanParts),
    new THREE.MeshStandardMaterial({ color: 0x321710, roughness: 0.42, metalness: 0.1 }),
  )
  zitanMesh.receiveShadow = true
  scrollGroup.add(zitanMesh)

  const brassMesh = new THREE.Mesh(
    mergeAndDispose(brassParts),
    new THREE.MeshStandardMaterial({ color: 0xd1a954, roughness: 0.32, metalness: 0.62 }),
  )
  scrollGroup.add(brassMesh)

  const jadeMesh = new THREE.Mesh(
    mergeAndDispose(jadeParts),
    new THREE.MeshStandardMaterial({ color: 0x89b5a0, roughness: 0.24, metalness: 0.08 }),
  )
  scrollGroup.add(jadeMesh)

  // =========================================================================
  // 2. THREE Overlapping Continuous Sculpted Song-Dynasty Mountain Ranges
  //    Back horizon strictly SOUTH & WEST (Jinyun & Gele Mountains);
  //    ZERO NE foreground occlusion, ZERO campus perimeter overlaps!
  // =========================================================================
  const rangeDefs: MountainRangeDef[] = [
    // Range 1: Sovereign South Jinyun Range (96×26) — towering deep azurite & gold-ochre crests
    {
      spine: [
        [4.85, 5.25],
        [2.65, 6.75],
        [0.15, 8.02],
        [-2.45, 8.85],
        [-5.1, 9.25],
        [-7.55, 8.82],
        [-9.25, 7.55],
      ],
      segU: 96,
      segV: 26,
      halfWidthFront: 1.95,
      halfWidthBack: 1.45,
      maxHeight: 2.95,
      peakProfile: (s) =>
        0.48 +
        0.52 * Math.sin(s * Math.PI) * (0.76 + 0.24 * Math.sin(s * Math.PI * 5.2 - 0.4)) +
        0.16 * Math.exp(-Math.pow((s - 0.36) * 6.5, 2)) +
        0.14 * Math.exp(-Math.pow((s - 0.68) * 7.0, 2)),
      noiseScale: 0.44,
      seed: 1.7,
      azuriteStrength: 1.0,
      ochreStrength: 0.95,
    },
    // Range 2: Mid-Ground Emerald Hills (88×24) — lush malachite ridges behind Huxi River
    {
      spine: [
        [5.45, 4.15],
        [3.25, 4.95],
        [1.15, 6.02],
        [-1.05, 7.35],
        [-3.65, 8.12],
        [-6.45, 8.08],
      ],
      segU: 88,
      segV: 24,
      halfWidthFront: 1.38,
      halfWidthBack: 1.32,
      maxHeight: 2.08,
      peakProfile: (s) =>
        0.46 +
        0.54 * Math.sin(s * Math.PI) * (0.72 + 0.28 * Math.cos(s * Math.PI * 4.6 + 0.5)) +
        0.14 * Math.exp(-Math.pow((s - 0.40) * 6.2, 2)),
      noiseScale: 0.52,
      seed: 9.4,
      azuriteStrength: 0.58,
      ochreStrength: 1.0,
      plateau: { s: 0.39, t: -0.08, radius: 0.34, targetH: 1.56 }, // Terrace for Ridge Pavilion #2 (望溪亭)
    },
    // Range 3: West Gele Bluffs (84×24) — sweeping behind SW Track, West Gates & Songyuan
    {
      spine: [
        [-8.58, 7.42],
        [-9.48, 4.95],
        [-9.88, 2.02],
        [-9.68, -0.82],
        [-8.95, -3.35],
        [-7.78, -5.18],
      ],
      segU: 84,
      segV: 24,
      halfWidthFront: 1.52,
      halfWidthBack: 1.35,
      maxHeight: 2.95,
      peakProfile: (s) =>
        0.44 +
        0.56 * Math.sin(s * Math.PI) * (0.75 + 0.25 * Math.sin(s * Math.PI * 4.4 + 0.3)) +
        0.18 * Math.exp(-Math.pow((s - 0.44) * 5.8, 2)),
      noiseScale: 0.48,
      seed: 17.3,
      azuriteStrength: 0.92,
      ochreStrength: 0.95,
      plateau: { s: 0.45, t: -0.14, radius: 0.36, targetH: 2.05 }, // Terrace for Ridge Pavilion #3 (歌乐云亭)
    },
  ]

  const evaluators = rangeDefs.map(createRangeEvaluator)
  const mountainGeos: THREE.BufferGeometry[] = []
  const allInkSegments: number[] = []
  for (const ev of evaluators) {
    const built = buildMountainRangeGeometry(ev)
    mountainGeos.push(built.meshGeo)
    for (let i = 0; i < built.inkSegments.length; i++) allInkSegments.push(built.inkSegments[i])
  }

  const mountainMesh = new THREE.Mesh(
    mergeAndDispose(mountainGeos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.02,
    }),
  )
  mountainMesh.name = 'shanshui-song-mountains'
  mountainMesh.receiveShadow = true
  group.add(mountainMesh)

  // Selective sumi-ink mountain ridge highlight lines (EdgesGeometry 16°, opacity 0.26)
  const mountainInkGeo = new THREE.BufferGeometry()
  mountainInkGeo.setAttribute('position', new THREE.Float32BufferAttribute(allInkSegments, 3))
  const mountainInk = new THREE.LineSegments(
    mountainInkGeo,
    new THREE.LineBasicMaterial({ color: 0x16282b, transparent: true, opacity: 0.26 }),
  )
  mountainInk.renderOrder = 2
  group.add(mountainInk)

  // =========================================================================
  // 3. Seven Silky Animated Ink-Mist Ribbons (巴山夜雨 · 云烟缥缈)
  // =========================================================================
  const mistRibbons = buildInkMistRibbons([
    // 1. Deep valley saddle between Sovereign South Jinyun & Mid-Ground Emerald Hills
    {
      pts: [
        [4.5, 0.72, 4.9],
        [1.9, 1.05, 6.45],
        [-1.4, 1.18, 7.95],
        [-5.2, 1.08, 8.65],
        [-8.3, 0.85, 8.15],
      ],
      width: 2.35,
      tilt: 0.36,
      phase: 0.4,
      speed: 0.95,
      opacity: 0.56,
    },
    // 2. High ethereal cloud belt caressing Sovereign Jinyun waist
    {
      pts: [
        [2.4, 1.48, 6.85],
        [-0.4, 1.72, 8.15],
        [-3.6, 1.66, 9.02],
        [-7.1, 1.38, 8.75],
      ],
      width: 1.95,
      tilt: 0.48,
      phase: 2.1,
      speed: 0.72,
      opacity: 0.44,
    },
    // 3. Sweeping cloud ribbon through West Gele bluffs behind Songyuan & SW Track
    {
      pts: [
        [-8.2, 0.96, 6.85],
        [-9.25, 1.32, 3.65],
        [-9.35, 1.24, 0.25],
        [-8.75, 0.82, -2.95],
        [-7.65, 0.42, -4.85],
      ],
      width: 2.1,
      tilt: 0.40,
      phase: 3.7,
      speed: 0.84,
      opacity: 0.52,
    },
    // 4. Lower valley mist hugging SE Huxi River bend & South foothills
    {
      pts: [
        [5.4, 0.34, 3.55],
        [3.1, 0.48, 4.55],
        [0.8, 0.56, 5.72],
        [-1.8, 0.48, 7.05],
      ],
      width: 1.65,
      tilt: 0.22,
      phase: 5.0,
      speed: 1.08,
      opacity: 0.42,
    },
    // 5. Delicate diaphanous veil drifting gently across Yun Lake (云湖烟波)
    {
      pts: [
        [0.45, 0.24, 0.45],
        [1.15, 0.27, 0.05],
        [1.82, 0.26, -0.35],
        [2.32, 0.22, -0.58],
      ],
      width: 0.92,
      tilt: 0.14,
      phase: 1.3,
      speed: 1.25,
      opacity: 0.30,
    },
    // 6. Silky mist ribbon skimming Jin Lake & Central Garden (缙湖轻岚)
    {
      pts: [
        [-2.85, 0.24, 0.92],
        [-1.95, 0.28, 0.65],
        [-1.25, 0.27, 0.22],
        [-0.78, 0.22, -0.22],
      ],
      width: 0.98,
      tilt: 0.14,
      phase: 4.2,
      speed: 1.15,
      opacity: 0.30,
    },
    // 7. Soft mist thread along Southern Huxi River beneath Heyuan
    {
      pts: [
        [-1.4, 0.28, 6.2],
        [-3.5, 0.36, 7.05],
        [-5.6, 0.38, 7.45],
        [-7.4, 0.32, 6.65],
      ],
      width: 1.28,
      tilt: 0.18,
      phase: 2.8,
      speed: 1.0,
      opacity: 0.38,
    },
  ])
  mistRibbons.mesh.name = 'shanshui-ink-mist'
  group.add(mistRibbons.mesh)

  // =========================================================================
  // 4. Three Sweeping Double-Tier Upturned-Eave Hexagonal Pavilions (飞檐重檐六角亭)
  // =========================================================================
  const pavilionArchParts: THREE.BufferGeometry[] = []
  const pavilionLanternParts: THREE.BufferGeometry[] = []

  // Pavilion 1: Lakeside 缙云亭 overlooking Jin Lake & Yun Lake garden corridor
  appendHexPavilion(pavilionArchParts, pavilionLanternParts, -1.86, 0.048, 0.44, 0.96, 0.55, true)

  // Pavilion 2: South Mid-Ground Ridge Pavilion (望溪亭) seated flush on sculpted Range 2 terrace
  const pav2Pos = evaluators[1].evalPoint(0.39, -0.08)
  appendHexPavilion(pavilionArchParts, pavilionLanternParts, pav2Pos.x, pav2Pos.y, pav2Pos.z, 1.18, -0.35, false)

  // Pavilion 3: West Gele Ridge Pavilion (歌乐云亭) seated flush on sculpted Range 3 terrace
  const pav3Pos = evaluators[2].evalPoint(0.45, -0.14)
  appendHexPavilion(pavilionArchParts, pavilionLanternParts, pav3Pos.x, pav3Pos.y, pav3Pos.z, 1.24, 0.72, false)

  const pavilionMesh = new THREE.Mesh(
    mergeAndDispose(pavilionArchParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.08 }),
  )
  pavilionMesh.castShadow = true
  pavilionMesh.receiveShadow = true
  group.add(pavilionMesh)

  const pavilionLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe29e,
    emissive: 0xffa638,
    emissiveIntensity: 0.48,
    roughness: 0.3,
  })
  const pavilionLanterns = new THREE.Mesh(mergeAndDispose(pavilionLanternParts), pavilionLanternMat)
  group.add(pavilionLanterns)

  // =========================================================================
  // 5. Curved Vermilion-and-Stone Arched Footbridges (朱栏石拱桥)
  // =========================================================================
  const bridgeParts: THREE.BufferGeometry[] = []
  // Bridge 1: Yun Lake SW scenic neck (clear of swans, fountain & sampan main bay loop)
  appendArchedBridge(bridgeParts, 0.64, 0.16, 1.12, 0.56, 0.088, 0.145, 0.155)
  // Bridge 2: Jin Lake mid-waist linking Central Garden & main lakeside promenade
  appendArchedBridge(bridgeParts, -1.66, 0.16, -0.88, 0.14, 0.080, 0.15, 0.175)
  // Bridge 3: Huxi River quiet central bend (clear of existing road bridges)
  appendArchedBridge(bridgeParts, 0.30, 3.06, 0.62, 3.38, 0.062, 0.135, 0.145)

  const bridgeMesh = new THREE.Mesh(
    mergeAndDispose(bridgeParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.04 }),
  )
  bridgeMesh.castShadow = true
  bridgeMesh.receiveShadow = true
  group.add(bridgeMesh)

  // =========================================================================
  // 6. Merged Vertex-Colored Azurite-Ochre Scholar Rocks (青绿坡石)
  // =========================================================================
  const rockParts: THREE.BufferGeometry[] = []
  // Lakeside & river-bend scholar rock groupings
  const shoreRocks: [number, number, number, number][] = [
    // Yun Lake shores
    [1.26, -0.68, 0.12, 1.1],
    [2.24, -0.58, 0.13, 2.3],
    [2.22, 0.08, 0.11, 3.7],
    [1.56, 0.34, 0.10, 4.9],
    [0.44, 0.52, 0.12, 5.4],
    // Jin Lake coves
    [-1.64, -0.26, 0.12, 6.2],
    [-0.95, -0.18, 0.10, 7.5],
    [-2.78, 0.86, 0.14, 8.1],
    [-2.14, 1.08, 0.13, 9.3],
    [-1.12, 0.78, 0.11, 10.6],
    // Huxi River scenic bends
    [2.48, 1.82, 0.14, 11.2],
    [1.76, 2.94, 0.15, 12.8],
    [0.18, 4.18, 0.14, 13.4],
    [-1.58, 6.26, 0.15, 14.9],
    [-3.48, 7.12, 0.16, 15.7],
    [-5.12, 7.52, 0.16, 16.3],
    [-6.65, 7.22, 0.15, 17.8],
  ]
  for (const [rx, rz, sc, seed] of shoreRocks) {
    const ry = 0.045 + wetlandRise(rx, rz)
    appendScholarRockCluster(rockParts, rx, ry, rz, sc, seed, 3)
  }

  // Sculpted mountain-foothill transition crags bridging scroll floor to the 3 Song ranges
  for (let ri = 0; ri < evaluators.length; ri++) {
    const ev = evaluators[ri]
    const nRocks = ri === 1 ? 14 : 11
    for (let k = 0; k < nRocks; k++) {
      const s = 0.09 + (k / Math.max(1, nRocks - 1)) * 0.82
      const t = -0.68 + (hash(ri * 37.1 + k * 9.3) - 0.5) * 0.28
      const pt = ev.evalPoint(s, t)
      if (perimeterClearance(pt.x, pt.z) < 0.45) continue
      appendScholarRockCluster(
        rockParts,
        pt.x,
        pt.y - 0.04,
        pt.z,
        0.24 + hash(ri * 19.7 + k * 5.1) * 0.18,
        ri * 50 + k * 3.7,
        3,
      )
    }
  }

  const rockMesh = new THREE.Mesh(
    mergeAndDispose(rockParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.03 }),
  )
  rockMesh.receiveShadow = true
  group.add(rockMesh)

  // =========================================================================
  // 7. Multi-Layer Ink-Dot Pine Groves (层叠古松 & 点苔)
  //    Replaces default campus foliage + populates scenic Song mountain foothills!
  // =========================================================================
  interface PineSite {
    x: number
    y: number
    z: number
    scale: number
    yaw: number
    hueIdx: number
  }
  const pineSites: PineSite[] = []

  // Campus surveyed trees -> authentic Song multi-tier ancient pines
  for (let i = 0; i < ctx.trees.length; i++) {
    const t = ctx.trees[i]
    // Skip trees directly inside Lakeside Pavilion footprint so no pine pokes through its roof
    if (Math.hypot(t.x - -1.86, t.z - 0.44) < 0.44) continue
    const y = 0.035 + wetlandRise(t.x, t.z)
    const sc = THREE.MathUtils.clamp(t.radius * 1.65, 0.17, 0.38)
    pineSites.push({
      x: t.x,
      y,
      z: t.z,
      scale: sc,
      yaw: hash(i * 11.3 + 2.7) * Math.PI * 2,
      hueIdx: i,
    })
  }

  // Miniature Song pine groves nestled along mountain foothills & gentle lower saddles
  for (let ri = 0; ri < evaluators.length; ri++) {
    const ev = evaluators[ri]
    const groveCount = ri === 1 ? 34 : 26
    for (let k = 0; k < groveCount; k++) {
      const s = 0.08 + hash(ri * 73.1 + k * 17.9) * 0.84
      const t = -0.72 + hash(ri * 41.7 + k * 23.3) * 0.92
      const pt = ev.evalPoint(s, t)
      if (pt.h < 0.14 || pt.h > 1.75) continue
      if (perimeterClearance(pt.x, pt.z) < 0.42) continue
      // Keep clear of Ridge Pavilions #2 and #3
      if (Math.hypot(pt.x - pav2Pos.x, pt.z - pav2Pos.z) < 0.56) continue
      if (Math.hypot(pt.x - pav3Pos.x, pt.z - pav3Pos.z) < 0.58) continue
      pineSites.push({
        x: pt.x,
        y: pt.y - 0.02,
        z: pt.z,
        scale: 0.17 + hash(ri * 29.3 + k * 7.7) * 0.13,
        yaw: hash(ri * 13.9 + k * 31.1) * Math.PI * 2,
        hueIdx: ri * 31 + k,
      })
    }
  }

  const trunkGeo = buildGnarledPineTrunkGeometry()
  const padGeo = buildFourTierPinePadGeometry()
  const trunkInst = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 }),
    pineSites.length,
  )
  const padInst = new THREE.InstancedMesh(
    padGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 }),
    pineSites.length,
  )
  padInst.castShadow = true
  padInst.receiveShadow = true

  const pinePalette = [0x1c5d50, 0x26715c, 0x164947, 0x2f7d60, 0x3b7652, 0x1e5259]
  const m4 = new THREE.Matrix4()
  const qRot = new THREE.Quaternion()
  const vPos = new THREE.Vector3()
  const vScl = new THREE.Vector3()
  const yAxis = new THREE.Vector3(0, 1, 0)

  for (let i = 0; i < pineSites.length; i++) {
    const ps = pineSites[i]
    qRot.setFromAxisAngle(yAxis, ps.yaw)
    vPos.set(ps.x, ps.y, ps.z)
    vScl.set(ps.scale, ps.scale * (0.94 + hash(i * 5.9) * 0.22), ps.scale)
    m4.compose(vPos, qRot, vScl)
    trunkInst.setMatrixAt(i, m4)
    padInst.setMatrixAt(i, m4)
    padInst.setColorAt(i, tmpColor.setHex(pinePalette[ps.hueIdx % pinePalette.length]))
  }
  trunkInst.instanceMatrix.needsUpdate = true
  padInst.instanceMatrix.needsUpdate = true
  if (padInst.instanceColor) padInst.instanceColor.needsUpdate = true
  group.add(trunkInst, padInst)

  // Ink-Dot Moss Tufts (点苔) across campus shrubs + mountain crags
  interface MossSite {
    x: number
    y: number
    z: number
    scale: number
    yaw: number
    hueIdx: number
  }
  const mossSites: MossSite[] = []
  for (let i = 0; i < ctx.shrubs.length; i++) {
    const sh = ctx.shrubs[i]
    if (Math.hypot(sh.x - -1.86, sh.z - 0.44) < 0.42) continue
    mossSites.push({
      x: sh.x,
      y: 0.036 + wetlandRise(sh.x, sh.z),
      z: sh.z,
      scale: THREE.MathUtils.clamp(sh.radius * 1.45, 0.065, 0.135),
      yaw: hash(i * 19.1) * Math.PI * 2,
      hueIdx: i,
    })
  }
  // Mountain ridge pepper-dot moss accents (山水点苔)
  for (let ri = 0; ri < evaluators.length; ri++) {
    const ev = evaluators[ri]
    for (let k = 0; k < 44; k++) {
      const s = 0.08 + hash(ri * 61.3 + k * 13.7) * 0.84
      const t = -0.45 + hash(ri * 23.9 + k * 29.1) * 0.72
      const pt = ev.evalPoint(s, t)
      if (pt.h < 0.35 || pt.ridge < 0.38) continue
      mossSites.push({
        x: pt.x,
        y: pt.y - 0.01,
        z: pt.z,
        scale: 0.075 + hash(ri * 17.3 + k * 11.1) * 0.065,
        yaw: hash(k * 7.3 + ri) * Math.PI * 2,
        hueIdx: k + ri * 7,
      })
    }
  }

  const mossGeo = buildInkDotMossGeometry()
  const mossInst = new THREE.InstancedMesh(
    mossGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.01 }),
    mossSites.length,
  )
  const mossPalette = [0x153b3a, 0x205a4d, 0x2d745a, 0x1a4b54, 0x266552]
  for (let i = 0; i < mossSites.length; i++) {
    const ms = mossSites[i]
    qRot.setFromAxisAngle(yAxis, ms.yaw)
    vPos.set(ms.x, ms.y, ms.z)
    vScl.set(ms.scale, ms.scale * 0.85, ms.scale)
    m4.compose(vPos, qRot, vScl)
    mossInst.setMatrixAt(i, m4)
    mossInst.setColorAt(i, tmpColor.setHex(mossPalette[ms.hueIdx % mossPalette.length]))
  }
  mossInst.instanceMatrix.needsUpdate = true
  if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true
  group.add(mossInst)

  // =========================================================================
  // 8. Four Animated Wooden Sampan Boats (乌篷小舟) on Yun Lake, Jin Lake & Huxi River
  // =========================================================================
  interface SampanRoute {
    curve: THREE.CatmullRomCurve3
    closed: boolean
    waterY: number
    speed: number
    offset: number
    scale: number
  }

  // Helper to verify/nudge route points inside exact water polygons (safety net)
  const makeRoute = (
    pts: [number, number][],
    closed: boolean,
    waterY: number,
    speed: number,
    offset: number,
    scale: number,
    poly: number[][],
  ): SampanRoute => {
    const valid = pts.filter(([x, z]) => insidePolygon(x, z, poly))
    const finalPts = valid.length >= 3 ? valid : pts
    return {
      curve: new THREE.CatmullRomCurve3(
        finalPts.map(([x, z]) => new THREE.Vector3(x, waterY, z)),
        closed,
        'centripetal',
      ),
      closed,
      waterY,
      speed,
      offset,
      scale,
    }
  }

  const sampanRoutes: SampanRoute[] = [
    // 1. Yun Lake open eastern-central bay loop (clear of Bridge 1, swans & fountain)
    makeRoute(
      [
        [1.56, -0.54],
        [1.98, -0.48],
        [2.02, -0.14],
        [1.82, 0.08],
        [1.44, 0.16],
        [1.22, -0.08],
        [1.42, -0.32],
      ],
      true,
      0.089,
      0.024,
      0.08,
      1.06,
      huxiLake,
    ),
    // 2. Jin Lake wide southern bay loop (clear of Bridge 2 & Pavilion 1)
    makeRoute(
      [
        [-1.34, 0.46],
        [-0.98, 0.58],
        [-1.18, 0.70],
        [-1.72, 0.80],
        [-2.28, 0.88],
        [-2.52, 0.85],
        [-2.14, 0.77],
        [-1.66, 0.62],
      ],
      true,
      0.081,
      0.021,
      0.38,
      1.04,
      huxiJinLake,
    ),
    // 3. Huxi River Upper/East open reach (smooth ping-pong between Library bend & East bridges)
    makeRoute(
      [
        [3.18, 1.32],
        [2.70, 1.50],
        [2.05, 2.07],
        [1.70, 2.62],
      ],
      false,
      0.064,
      0.032,
      0.22,
      0.98,
      huxiRiver,
    ),
    // 4. Huxi River Southern scenic reach beneath Heyuan
    makeRoute(
      [
        [-3.52, 6.90],
        [-4.40, 7.05],
        [-5.05, 7.36],
        [-5.65, 7.04],
        [-6.30, 7.26],
      ],
      false,
      0.064,
      0.028,
      0.64,
      0.98,
      huxiRiver,
    ),
  ]

  const { boatGeo, lanternGeo, wakeGeo } = buildSampanBoatGeometries()
  const sampanBoatInst = new THREE.InstancedMesh(
    boatGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, metalness: 0.04 }),
    sampanRoutes.length,
  )
  sampanBoatInst.castShadow = true
  sampanBoatInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  sampanBoatInst.frustumCulled = false

  const sampanLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffa834,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  })
  const sampanLanternInst = new THREE.InstancedMesh(lanternGeo, sampanLanternMat, sampanRoutes.length)
  sampanLanternInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  sampanLanternInst.frustumCulled = false

  const sampanWakeMat = new THREE.MeshBasicMaterial({
    color: 0xdcece2,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const sampanWakeInst = new THREE.InstancedMesh(wakeGeo, sampanWakeMat, sampanRoutes.length)
  sampanWakeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  sampanWakeInst.frustumCulled = false
  sampanWakeInst.renderOrder = 2

  group.add(sampanBoatInst, sampanLanternInst, sampanWakeInst)

  // =========================================================================
  // 9. Crisp Sumi-Ink Architectural Outlines across Huxi Campus
  // =========================================================================
  const archOutlines = buildHuxiArchOutlines(ctx, '#162426', 0.50, 22)
  group.add(archOutlines)

  // =========================================================================
  // 10. Zero-Allocation Animation Loop update(time, mood)
  // =========================================================================
  const boatPos = new THREE.Vector3()
  const boatAhead = new THREE.Vector3()
  const boatTan = new THREE.Vector3()
  const boatMat = new THREE.Matrix4()
  const boatEuler = new THREE.Euler()
  const boatQuat = new THREE.Quaternion()
  const boatScl = new THREE.Vector3()
  const wakeScl = new THREE.Vector3()

  function update(time: number, mood: number) {
    // Silky drifting ink-mist & 巴山夜雨 twilight atmosphere
    mistRibbons.material.uniforms.uTime.value = time
    mistRibbons.material.uniforms.uDusk.value = mood

    // Warm glowing pavilion & sampan bow lanterns intensifying gracefully at twilight
    pavilionLanternMat.emissiveIntensity = 0.48 + mood * 1.95
    sampanLanternMat.emissiveIntensity = 0.60 + mood * 2.25
    sampanWakeMat.opacity = 0.36 + 0.08 * Math.sin(time * 2.4)

    // Glide 4 wooden sampan boats peacefully along Yun Lake, Jin Lake & Huxi River
    for (let i = 0; i < sampanRoutes.length; i++) {
      const r = sampanRoutes[i]
      let u: number
      let forward = true
      if (r.closed) {
        u = (time * r.speed + r.offset) % 1
      } else {
        const raw = (time * r.speed + r.offset) % 2
        forward = raw <= 1
        // Smooth ease-in-out turnaround at river reach ends
        const lin = forward ? raw : 2 - raw
        u = 0.02 + 0.96 * (lin * lin * (3 - 2 * lin))
      }

      r.curve.getPointAt(u, boatPos)
      const eps = 0.008
      const uNext = r.closed ? (u + eps) % 1 : forward ? Math.min(1, u + eps) : Math.max(0, u - eps)
      r.curve.getPointAt(uNext, boatAhead)
      boatTan.subVectors(boatAhead, boatPos)
      if (boatTan.lengthSq() < 1e-8) boatTan.set(1, 0, 0)

      const yaw = Math.atan2(boatTan.x, boatTan.z)
      const bob = Math.sin(time * 1.85 + i * 1.7) * 0.004
      const roll = Math.sin(time * 1.4 + i * 2.3) * 0.035
      const pitch = Math.cos(time * 1.6 + i * 1.1) * 0.02

      boatPos.y = r.waterY + bob
      boatEuler.set(pitch, yaw, roll, 'YXZ')
      boatQuat.setFromEuler(boatEuler)
      boatScl.setScalar(r.scale)
      boatMat.compose(boatPos, boatQuat, boatScl)
      sampanBoatInst.setMatrixAt(i, boatMat)
      sampanLanternInst.setMatrixAt(i, boatMat)

      // Trailing wake ripple flat on water surface with subtle breathing pulse
      const pulse = 0.92 + 0.14 * Math.sin(time * 2.8 + i * 1.9)
      boatPos.y = r.waterY + 0.002
      boatEuler.set(0, yaw, 0, 'YXZ')
      boatQuat.setFromEuler(boatEuler)
      wakeScl.set(r.scale * pulse, 1, r.scale * (0.94 + 0.12 * pulse))
      boatMat.compose(boatPos, boatQuat, wakeScl)
      sampanWakeInst.setMatrixAt(i, boatMat)
    }
    sampanBoatInst.instanceMatrix.needsUpdate = true
    sampanLanternInst.instanceMatrix.needsUpdate = true
    sampanWakeInst.instanceMatrix.needsUpdate = true
  }

  // Initialize boat matrices on frame 0 so static screenshots see boats cleanly placed immediately
  update(0, 0)

  return {
    group,
    update,
    textures,
    stats: {
      mountainRanges: rangeDefs.length,
      mistRibbons: 7,
      pavilions: 3,
      bridges: 3,
      pines: pineSites.length,
      mossDots: mossSites.length,
      sampans: sampanRoutes.length,
    },
  }
}
