import { createHuxiSurfaceSampler, type HuxiSurfaceHit } from './huxi-surface-sampler'
// Museum-Grade $499 LEGO Architecture Collector's Edition MOC World for Chongqing University · Huxi.
// Builds a true quantized neighbor-aware 3D LEGO brick campus inside huxiPerimeter:
//   - Iconic Huxi landmarks (Red-Brick Library, Tang Hua Art Complex + Vermilion Skybridge,
//     Red-Keep Grand Theater, 5-Finger Medium-Blue-Roof College Complex, Second Tennis Twin Shells,
//     Engineering Lab Louver Tower, East Gate Canopy Portal, 4-Pillar Historic Replica Gate,
//     Sports Center Vault, Information Grid Tower, Porcelain Teaching & Lab Halls, Dormitory Belts)
//   - Sparkling translucent cyan/azure 1x1 LEGO water tiles (Yun Lake, Jin Lake, Swim Pool, Huxi River)
//     + 2 cute white LEGO swans with orange beaks + 3 stepped white/tan LEGO arch bridges
//   - 3 authentic LEGO running tracks & soccer pitches + Meiyuan & campus sports courts
//   - Varied LEGO botanical foliage (pines, asymmetric leaf-plate clusters, 15 signature Gold Ginkgos,
//     and colorful 1x1 flower studs)
//   - Double-stepped glossy black LEGO Architecture plinth + 35°-tilted NE foreground printed nameplate
//   - Lean ~11 draw calls with full 重新拼装 layer-by-layer build-up animation & twilight window glow!
import * as THREE from 'three'
import {
  asWorld,
  bridgePixels,
  campusMasses,
  landmarks,
  mapPoint,
  roadPixels,
  type MassKind,
} from './huxi-layout'
import { eastPosts, gatePixel, historicRows } from './huxi-gate-survey'
import {
  huxiJinLake,
  huxiLake,
  huxiParks,
  huxiPerimeter,
  huxiRiver,
} from './huxi-world-contours'
import { insidePolygon } from './huxi-clearance'
import { wetlandRise } from './huxi-zones-south'
import {
  hash,
  scalePoly,
  type HuxiWorldContext,
  type HuxiWorldHandle,
} from './huxi-world-shared'

const col = (hex: string) => new THREE.Color(hex)

// Authentic LEGO ABS plastic color palette (linearized via THREE.Color)
const LEGO = {
  darkRed: col('#9E241C'),
  red: col('#CC1E14'),
  vermilion: col('#D92B1C'),
  terracotta: col('#B84B2E'),
  medNougat: col('#CE8E64'),
  tan: col('#E4CD9E'),
  lightTan: col('#EFE3C8'),
  darkTan: col('#C0AF87'),
  warmYellow: col('#EBBF42'),
  ginkgoGold: col('#F5C82E'),
  ginkgoBright: col('#FFE056'),
  white: col('#F4F5F3'),
  warmWhite: col('#EAE7DE'),
  lightGrey: col('#B4B9BC'),
  darkGrey: col('#61666B'),
  shale: col('#484E54'),
  slateRoof: col('#555E68'),
  sandBlue: col('#5E7FA0'),
  medBlue: col('#3886C8'),
  brightBlue: col('#2D78BD'),
  transDarkBlue: col('#1B4868'),
  transBlueLit: col('#2C668C'),
  waterDeep: col('#0A6EB4'),
  waterMid: col('#1496EA'),
  waterLight: col('#38C0FA'),
  waterSparkle: col('#82DFFF'),
  waterPool: col('#1EB8E8'),
  waterBed: col('#083654'),
  darkGreen: col('#184832'),
  classicGreen: col('#227A42'),
  brightGreen: col('#4AA34A'),
  limeGreen: col('#7BC94E'),
  turfA: col('#237B42'),
  turfB: col('#2E924B'),
  turfC: col('#4EA44B'),
  trackRed: col('#AC3C2A'),
  trackDark: col('#8E2F21'),
  courtBlue: col('#2E7CC2'),
  courtTeal: col('#24886E'),
  courtOrange: col('#E07428'),
  courtApron: col('#C95D36'),
  roadDark: col('#585E64'),
  roadLight: col('#6B7178'),
  trailOrange: col('#D86E42'),
  plazaLight: col('#C8CBCB'),
  plazaTan: col('#DBD0B9'),
  brown: col('#5A2D14'),
  darkBrown: col('#462615'),
  bronze: col('#4A3A2E'),
  black: col('#13161B'),
  blackRim: col('#1E242D'),
  flowerYellow: col('#F5D03A'),
  flowerPink: col('#F48CB0'),
  flowerRed: col('#DE2C36'),
  flowerWhite: col('#F8F9F6'),
  flowerOrange: col('#FA8E22'),
} as const

const ARCH_PALETTE: readonly THREE.Color[] = [
  LEGO.darkRed,
  LEGO.terracotta,
  LEGO.medNougat,
  LEGO.tan,
  LEGO.lightTan,
  LEGO.darkTan,
  LEGO.warmYellow,
  LEGO.white,
  LEGO.warmWhite,
  LEGO.lightGrey,
  LEGO.darkGrey,
  LEGO.sandBlue,
  LEGO.brown,
]

type ZoneTag =
  | 'none'
  | 'library'
  | 'art'
  | 'theater'
  | 'college'
  | 'teaching'
  | 'firstLab'
  | 'secondLab'
  | 'sports'
  | 'information'
  | 'humanities'
  | 'administration'
  | 'engineering'
  | 'energy'
  | 'science'
  | 'shells'
  | 'song'
  | 'songGrey'
  | 'zhu'
  | 'mei'
  | 'lan'
  | 'he'
  | 'ju'
  | 'canteen'
  | 'training'
  | 'shops'
  | 'study'

interface BrickSpec {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  col: THREE.Color
  rotY?: number
}

interface StudSpec {
  x: number
  y: number
  z: number
  r: number
  h: number
  col: THREE.Color
}

interface SlopeSpec {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  rotY: number
  col: THREE.Color
}

interface GridCell {
  valid: boolean
  gx: number
  gz: number
  noise: number
  rise: number
  hit: HuxiSurfaceHit | null
  kind: 'empty' | 'water' | 'pool' | 'arch' | 'road' | 'plaza' | 'turf' | 'track' | 'soccer' | 'court'
  zone: ZoneTag
  zoneBearing: number // radians, clockwise plan bearing
  zoneCx: number
  zoneCz: number
  zoneW: number
  zoneD: number
  courses: number
  height: number
  slope: number
  dx: number
  dz: number
  courtColor?: THREE.Color
  soccerStripe?: number
  flowerZone?: boolean
  apronBlue?: boolean
}

interface Box2D {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

interface OrientedRect {
  cx: number
  cz: number
  hw: number
  hd: number
  cos: number
  sin: number
  bearingRad: number
  tag: ZoneTag
  box: Box2D
}

interface TrackRegion {
  cx: number
  cz: number
  hw: number // half X-width
  hd: number // half Z-depth (long axis always N-S!)
  apronHw?: number
  apronHd?: number
  pitchHw: number
  pitchHd: number
  box: Box2D
}

interface CourtRegion {
  cx: number
  cz: number
  hw: number
  hd: number
  nx: number
  nz: number
  apronCol: THREE.Color
  subCols: THREE.Color[]
  box: Box2D
  meiyuan?: boolean
}

function polyBox(pts: number[][], pad = 0): Box2D {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of pts) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad }
}

function inBox(x: number, z: number, b: Box2D) {
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ
}

function makeOrientedRect(
  cx: number,
  cz: number,
  w: number,
  d: number,
  bearingDeg: number,
  tag: ZoneTag,
  pad = 0.08,
): OrientedRect {
  const rad = (bearingDeg * Math.PI) / 180
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  const hw = w * 0.5 + pad
  const hd = d * 0.5 + pad
  const rx = Math.abs(hw * c) + Math.abs(hd * s)
  const rz = Math.abs(hw * s) + Math.abs(hd * c)
  return {
    cx,
    cz,
    hw,
    hd,
    cos: c,
    sin: s,
    bearingRad: rad,
    tag,
    box: { minX: cx - rx, maxX: cx + rx, minZ: cz - rz, maxZ: cz + rz },
  }
}

function inOrientedRect(x: number, z: number, r: OrientedRect): boolean {
  if (!inBox(x, z, r.box)) return false
  const dx = x - r.cx
  const dz = z - r.cz
  // Campus placement uses rotation.y = -bearingRad: local (u, v) -> world (u*c - v*s, u*s + v*c)
  const u = dx * r.cos + dz * r.sin
  const v = -dx * r.sin + dz * r.cos
  return Math.abs(u) <= r.hw && Math.abs(v) <= r.hd
}

/** Stadium pill test (long axis along Z: half-width hw, half-length hd >= hw). */
function inStadiumOval(x: number, z: number, cx: number, cz: number, hw: number, hd: number): boolean {
  const dx = Math.abs(x - cx)
  const dz = Math.abs(z - cz)
  if (dx > hw || dz > hd) return false
  const straight = Math.max(0, hd - hw)
  if (dz <= straight) return true
  const ez = dz - straight
  return dx * dx + ez * ez <= hw * hw
}

/** Watertight unit LEGO 1x1 roof slope wedge descending toward local +Z. */
function createSlopeGeometry(): THREE.BufferGeometry {
  const zTop = -0.24
  const yLip = -0.22
  const pos: number[] = []
  const uv: number[] = []

  const quad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d)
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1)
  }

  // Bottom (-Y)
  quad([-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5])
  // Back wall (-Z)
  quad([0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5])
  // Front lip (+Z)
  quad([-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, yLip, 0.5], [-0.5, yLip, 0.5])
  // Narrow flat top strip (+Y)
  quad([-0.5, 0.5, zTop], [0.5, 0.5, zTop], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5])
  // Main diagonal slope (+Y/+Z)
  quad([-0.5, yLip, 0.5], [0.5, yLip, 0.5], [0.5, 0.5, zTop], [-0.5, 0.5, zTop])
  // Right (+X)
  quad([0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, yLip, -0.5], [0.5, yLip, 0.5])
  quad([0.5, yLip, 0.5], [0.5, yLip, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, zTop])
  // Left (-X)
  quad([-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, yLip, 0.5], [-0.5, yLip, -0.5])
  quad([-0.5, yLip, -0.5], [-0.5, yLip, 0.5], [-0.5, 0.5, zTop], [-0.5, 0.5, -0.5])

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}

function nearestArchColor(r: number, g: number, b: number): THREE.Color {
  const luma = r * 0.299 + g * 0.587 + b * 0.114
  const sr = Math.min(1, Math.max(0, luma + (r - luma) * 1.4))
  const sg = Math.min(1, Math.max(0, luma + (g - luma) * 1.4))
  const sb = Math.min(1, Math.max(0, luma + (b - luma) * 1.4))
  let best = LEGO.lightTan
  let bestDist = Infinity
  for (const c of ARCH_PALETTE) {
    const dr = c.r - sr
    const dg = c.g - sg
    const db = c.b - sb
    const d = dr * dr * 1.15 + dg * dg + db * db * 0.9
    if (d < bestDist) {
      bestDist = d
      best = c
    }
  }
  return best
}

function mapMassKindToZone(kind: MassKind): ZoneTag {
  if (kind === 'canteen1' || kind === 'canteen2' || kind === 'canteen3' || kind === 'heCanteen') {
    return 'canteen'
  }
  if (kind === 'hospital') return 'shops'
  if (kind === 'swim' || kind === 'track' || kind === 'courts') return 'none'
  return kind as ZoneTag
}

export function buildHuxiLegoWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-lego-world'
  const textures: THREE.Texture[] = []
  const sampler = ctx.getSampler(createHuxiSurfaceSampler)

  // Modular LEGO collector's geometry constants (~114 x 101 stud campus grid)
  const PITCH = 0.12
  const BRICK_W = PITCH * 0.942 // Crisp 3D ABS gap between adjacent bricks
  const PLATE_H = 0.032
  const COURSE_H = 0.078
  const STUD_R = PITCH * 0.31
  const STUD_H = 0.025

  // Vertical Y stack — double-stepped glossy black plinth top sits at -0.020,
  // water tiles sit cleanly at +0.016..+0.044, well above plinth and recessed below turf/roads!
  const PLINTH_TOP_Y = -0.02
  const BASE_TOP_Y = 0.008
  const WATER_BED_Y = 0.012
  const WATER_TILE_Y = 0.03 // spans 0.016..0.044
  const TURF_TOP_Y = 0.056
  const ROAD_TOP_Y = 0.06
  const SPORT_TOP_Y = 0.064

  const bricks: BrickSpec[] = []
  const litBricks: BrickSpec[] = [] // Dedicated batch for warm twilight glowing windows & lanterns
  const studs: StudSpec[] = []
  const slopes: SlopeSpec[] = []
  const tiles: BrickSpec[] = [] // Smooth glossy tiles (roads, plazas, sports, border rim)
  const waterTiles: BrickSpec[] = [] // Translucent sparkling cyan/azure 1x1 water tiles

  // =========================================================================
  // 1. Precompute Spatial Semantic Zones (Water, Landmarks, Sports, Gates)
  // =========================================================================
  const lakeBox = polyBox(huxiLake, 0.18)
  const jinBox = polyBox(huxiJinLake, 0.18)
  const riverBox = polyBox(huxiRiver, 0.22)
  const parkBoxes = huxiParks.map((p) => ({ pts: p, box: polyBox(p, 0.12) }))

  // Explicit landmark oriented bounding rectangles for crisp LEGO architectural styling
  const zones: OrientedRect[] = [
    // Core East & Central Landmarks (highest priority!)
    makeOrientedRect(landmarks.library.x + 0.04, landmarks.library.z - 0.04, 1.88, 1.12, 0, 'library', 0.06),
    makeOrientedRect(landmarks.art.x + 0.15, landmarks.art.z - 0.05, 1.28, 1.24, 0, 'art', 0.06),
    makeOrientedRect(landmarks.sports.x, landmarks.sports.z, 1.72, 1.38, 0, 'sports', 0.08),
    makeOrientedRect(landmarks.information.x, landmarks.information.z, 1.48, 0.98, 0, 'information', 0.06),
    makeOrientedRect(landmarks.humanities.x, landmarks.humanities.z + 0.04, 1.28, 0.88, 0, 'humanities', 0.06),
    makeOrientedRect(landmarks.teaching.x - 0.1, landmarks.teaching.z - 0.05, 2.38, 1.22, 0, 'teaching', 0.06),
    makeOrientedRect(landmarks.firstLab.x, landmarks.firstLab.z, 0.92, 1.12, 0, 'firstLab', 0.05),
    makeOrientedRect(landmarks.secondLab.x, landmarks.secondLab.z, 1.04, 1.12, 0, 'secondLab', 0.05),
    makeOrientedRect(landmarks.administration.x + 0.08, landmarks.administration.z + 0.08, 1.34, 1.18, 0, 'administration', 0.06),
  ]

  // Surveyed compounds from campusMasses (collegeComplex, theater, shells, engineering, science, energy, dorms...)
  const tracks: TrackRegion[] = [
    // East athletics oval (landmarks.track: long axis N-S)
    {
      cx: landmarks.track.x,
      cz: landmarks.track.z,
      hw: 0.525,
      hd: 0.855,
      apronHw: 0.605,
      apronHd: 0.94,
      pitchHw: 0.285,
      pitchHd: 0.54,
      box: {
        minX: landmarks.track.x - 0.68,
        maxX: landmarks.track.x + 0.68,
        minZ: landmarks.track.z - 1.02,
        maxZ: landmarks.track.z + 1.02,
      },
    },
  ]

  const courts: CourtRegion[] = [
    // Meiyuan Courts (east-north sports hub west of East Track)
    {
      cx: landmarks.courts.x + 0.025,
      cz: landmarks.courts.z - 0.05,
      hw: 0.84,
      hd: 0.96,
      nx: 5,
      nz: 5,
      apronCol: LEGO.plazaTan,
      subCols: [LEGO.courtBlue, LEGO.courtOrange, LEGO.courtTeal],
      box: {
        minX: landmarks.courts.x - 0.88,
        maxX: landmarks.courts.x + 0.92,
        minZ: landmarks.courts.z - 1.08,
        maxZ: landmarks.courts.z + 0.98,
      },
      meiyuan: true,
    },
  ]

  let shellsMass: { cx: number; cz: number; bearingDeg: number; h: number } = {
    cx: landmarks.secondTennis.x,
    cz: landmarks.secondTennis.z,
    bearingDeg: -16,
    h: 0.39,
  }
  let swimMass = { cx: landmarks.swimPool.x, cz: landmarks.swimPool.z, w: 0.85, d: 0.53 }

  for (const [kind, px, py, pw, pd, bearing, h] of campusMasses) {
    const pt = mapPoint([px, py])
    const w = pw / 100
    const d = pd / 100
    if (kind === 'track') {
      const hw = w * 0.5
      const hd = d * 0.5
      tracks.push({
        cx: pt.x,
        cz: pt.z,
        hw,
        hd,
        pitchHw: hw * 0.65,
        pitchHd: hd * 0.64,
        box: { minX: pt.x - hw - 0.08, maxX: pt.x + hw + 0.08, minZ: pt.z - hd - 0.08, maxZ: pt.z + hd + 0.08 },
      })
      continue
    }
    if (kind === 'courts') {
      const bamboo = py < 400
      const [nx, nz] = bamboo ? [2, 1] : py < 650 ? [3, 3] : px === 1089 ? [5, 3] : [1, 5]
      courts.push({
        cx: pt.x,
        cz: pt.z,
        hw: w * 0.5,
        hd: d * 0.5,
        nx,
        nz,
        apronCol: bamboo ? LEGO.turfB : LEGO.courtApron,
        subCols: bamboo ? [LEGO.courtTeal] : [LEGO.courtBlue, LEGO.courtOrange, LEGO.courtTeal],
        box: { minX: pt.x - w * 0.55, maxX: pt.x + w * 0.55, minZ: pt.z - d * 0.55, maxZ: pt.z + d * 0.55 },
      })
      continue
    }
    if (kind === 'swim') {
      swimMass = { cx: pt.x, cz: pt.z, w, d }
      continue
    }
    if (kind === 'shells') {
      shellsMass = { cx: pt.x, cz: pt.z, bearingDeg: bearing, h }
      zones.push(makeOrientedRect(pt.x, pt.z, w, d, bearing, 'shells', 0.05))
      continue
    }
    const ztag = mapMassKindToZone(kind)
    if (ztag !== 'none') {
      zones.push(makeOrientedRect(pt.x, pt.z, w, d, bearing, ztag, 0.05))
    }
  }

  // Bespoke gate & landmark clear zones (so crisp LEGO micro-sculptures stand unoccluded!)
  const inEastGateClear = (x: number, z: number) =>
    Math.abs(x - landmarks.eastGate.x) < 0.44 && Math.abs(z - landmarks.eastGate.z) < 1.38
  const inHistoricGateClear = (x: number, z: number) =>
    Math.abs(x - landmarks.historicGate.x) < 0.24 && Math.abs(z - (landmarks.historicGate.z - 0.14)) < 0.34
  const inNorthGateClear = (x: number, z: number) =>
    Math.abs(x - (landmarks.northGate.x - 0.12)) < 0.46 && Math.abs(z - (landmarks.northGate.z + 0.06)) < 0.26
  const inShellsClear = (x: number, z: number) => {
    const dx = x - shellsMass.cx
    const dz = z - shellsMass.cz
    const rad = (shellsMass.bearingDeg * Math.PI) / 180
    const u = dx * Math.cos(rad) + dz * Math.sin(rad)
    const v = -dx * Math.sin(rad) + dz * Math.cos(rad)
    return Math.abs(u) < 0.38 && Math.abs(v) < 0.3
  }
  const inSwimBasin = (x: number, z: number) => {
    const lx = x - swimMass.cx
    const lz = z - swimMass.cz
    if (Math.abs(lz) > swimMass.d * 0.44) return false
    return Math.abs(lx - -0.085) < 0.115 || Math.abs(lx - 0.18) < 0.115
  }
  const inSwimDeck = (x: number, z: number) =>
    Math.abs(x - swimMass.cx) < swimMass.w * 0.52 && Math.abs(z - swimMass.cz) < swimMass.d * 0.52

  // Check if a point lies in water (even underneath Huxi River bridges!)
  const isWaterPoint = (x: number, z: number): boolean => {
    if (inBox(x, z, lakeBox) && insidePolygon(x, z, huxiLake)) return true
    if (inBox(x, z, jinBox) && insidePolygon(x, z, huxiJinLake)) return true
    if (inBox(x, z, riverBox)) {
      if (
        insidePolygon(x, z, huxiRiver) ||
        insidePolygon(x + 0.04, z, huxiRiver) ||
        insidePolygon(x - 0.04, z, huxiRiver) ||
        insidePolygon(x, z + 0.04, huxiRiver) ||
        insidePolygon(x, z - 0.04, huxiRiver)
      ) {
        return true
      }
    }
    return false
  }

  // Central fountain plaza ring & theater reflection pool
  const inCenterFountainWater = (x: number, z: number) =>
    Math.hypot(x - landmarks.fountain.x, z - landmarks.fountain.z) < 0.31
  const inCenterFountainPlaza = (x: number, z: number) =>
    Math.hypot(x - landmarks.fountain.x, z - landmarks.fountain.z) < 0.52
  const inAdminPool = (x: number, z: number) =>
    Math.hypot(x - (landmarks.administration.x + 0.075), z - (landmarks.administration.z + 0.119)) < 0.15
  const inTheaterPool = (x: number, z: number) =>
    Math.hypot(x - (landmarks.studentCenter.x - 0.28), z - (landmarks.studentCenter.z - 0.18)) < 0.24

  // Library north flower border zone (May 2024 CQU flower border)
  const libFlowerCenter = mapPoint([1708, 747])

  // Pre-build quick road proximity helper for clean smooth road tiles
  const worldRoads = roadPixels.map((r) => asWorld(r))
  const roadBoxes = worldRoads.map((r) => polyBox(r, 0.18))
  const isNearRoad = (x: number, z: number): boolean => {
    for (let r = 0; r < worldRoads.length; r++) {
      if (!inBox(x, z, roadBoxes[r])) continue
      const pts = worldRoads[r]
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0]
        const az = pts[i][1]
        const dx = pts[i + 1][0] - ax
        const dz = pts[i + 1][1] - az
        const l2 = dx * dx + dz * dz
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0
        const d2 = (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2
        if (d2 < 0.0155) return true
      }
    }
    return false
  }

  // =========================================================================
  // 2. Pre-Sample Full Campus Into a Structured 2D Stud Grid
  // =========================================================================
  const perimBox = polyBox(huxiPerimeter, 0.05)
  const xMin = perimBox.minX
  const zMin = perimBox.minZ
  const nx = Math.floor((perimBox.maxX - xMin) / PITCH) + 2
  const nz = Math.floor((perimBox.maxZ - zMin) / PITCH) + 2
  const grid: GridCell[] = new Array(nx * nz)

  const cellIdx = (ix: number, iz: number) => ix + iz * nx
  const getCell = (ix: number, iz: number): GridCell | null =>
    ix >= 0 && ix < nx && iz >= 0 && iz < nz ? grid[ix + iz * nx] : null

  for (let iz = 0; iz < nz; iz++) {
    const gz = zMin + iz * PITCH
    for (let ix = 0; ix < nx; ix++) {
      const gx = xMin + ix * PITCH
      const noise = hash(ix * 17.31 + iz * 31.47)
      const rise = Math.round(wetlandRise(gx, gz) / PLATE_H) * PLATE_H

      const cell: GridCell = {
        valid: false,
        gx,
        gz,
        noise,
        rise,
        hit: null,
        kind: 'empty',
        zone: 'none',
        zoneBearing: 0,
        zoneCx: 0,
        zoneCz: 0,
        zoneW: 1,
        zoneD: 1,
        courses: 0,
        height: 0,
        slope: 0,
        dx: 0,
        dz: 0,
      }
      grid[cellIdx(ix, iz)] = cell

      if (!insidePolygon(gx, gz, huxiPerimeter)) continue
      const hit = sampler.sample(gx, gz)
      cell.valid = true
      cell.hit = hit
      if (hit) {
        cell.height = hit.height
        cell.dx = hit.dx
        cell.dz = hit.dz
        cell.slope = Math.hypot(hit.dx, hit.dz)
      }

      // Match semantic landmark zone
      for (let z = 0; z < zones.length; z++) {
        if (inOrientedRect(gx, gz, zones[z])) {
          const zr = zones[z]
          cell.zone = zr.tag
          cell.zoneBearing = zr.bearingRad
          cell.zoneCx = zr.cx
          cell.zoneCz = zr.cz
          cell.zoneW = zr.hw * 2
          cell.zoneD = zr.hd * 2
          break
        }
      }

      // 1) SPARKLING WATER FIRST (Yun Lake, Jin Lake, Huxi River, Swim Pool, Fountain & Pools)
      //    Note: bridges span OVER Huxi River, so water stays continuous underneath!
      if (inSwimBasin(gx, gz)) {
        cell.kind = 'pool'
        continue
      }
      if (
        isWaterPoint(gx, gz) ||
        inCenterFountainWater(gx, gz) ||
        inAdminPool(gx, gz) ||
        inTheaterPool(gx, gz)
      ) {
        cell.kind = 'water'
        continue
      }

      // 2) CLEAR BESPOKE MICRO-SCULPTURE PADS (East Gate, Historic 4-Pillar Gate, North Gate, Twin Shells)
      if (inEastGateClear(gx, gz) || inHistoricGateClear(gx, gz) || inNorthGateClear(gx, gz)) {
        cell.kind = 'plaza'
        continue
      }
      if (inShellsClear(gx, gz)) {
        cell.kind = 'plaza'
        continue
      }
      if (inCenterFountainPlaza(gx, gz)) {
        cell.kind = 'plaza'
        continue
      }

      // 3) SPORTS COMPLEXES (East Track, Songyuan Track, SW Track, Meiyuan Courts & Campus Courts)
      //    Keep bleachers/pavilions above track height as architecture; flat track/court cells as smooth sports tiles!
      let matchedSport = false
      const isElevatedArch = hit !== null && hit.kind === 'arch' && hit.height > 0.145
      if (!isElevatedArch) {
        for (const tr of tracks) {
          if (!inBox(gx, gz, tr.box)) continue
          const inOuter = inStadiumOval(gx, gz, tr.cx, tr.cz, tr.hw, tr.hd)
          if (inOuter) {
            const inInner = inStadiumOval(gx, gz, tr.cx, tr.cz, tr.hw * 0.67, tr.hd * 0.72)
            if (inInner) {
              cell.kind = 'soccer'
              const stripe = Math.floor(((gz - (tr.cz - tr.pitchHd)) / (tr.pitchHd * 2)) * 10)
              cell.soccerStripe = stripe & 1
            } else {
              cell.kind = 'track'
            }
            matchedSport = true
            break
          }
          if (tr.apronHw && tr.apronHd && inStadiumOval(gx, gz, tr.cx, tr.cz, tr.apronHw, tr.apronHd)) {
            cell.kind = 'plaza'
            cell.apronBlue = true
            matchedSport = true
            break
          }
        }
        if (matchedSport) continue

        for (const ct of courts) {
          if (!inBox(gx, gz, ct.box)) continue
          const lx = gx - ct.cx
          const lz = gz - ct.cz
          if (Math.abs(lx) > ct.hw || Math.abs(lz) > ct.hd) continue
          cell.kind = 'court'
          if (ct.meiyuan) {
            // Meiyuan sports hub: right strip = twin futsal greens, top = teal tennis, mid = blue/orange basketball
            if (lx > 0.56) {
              cell.courtColor = Math.abs(lz + 0.02) < 0.16 ? LEGO.plazaTan : LEGO.brightGreen
            } else if (lz < -0.58) {
              cell.courtColor = LEGO.courtTeal
            } else if (lz < 0.16) {
              const colIdx = Math.floor(((lx + 0.75) / 1.25) * 5)
              cell.courtColor = (colIdx + (lz > -0.22 ? 1 : 0)) % 2 === 0 ? LEGO.courtBlue : LEGO.courtOrange
            } else {
              cell.courtColor = lx > 0.12 ? LEGO.courtBlue : LEGO.courtTeal
            }
          } else {
            const cw = (ct.hw * 2) / ct.nx
            const cd = (ct.hd * 2) / ct.nz
            const ci = Math.min(ct.nx - 1, Math.max(0, Math.floor((lx + ct.hw) / cw)))
            const ri = Math.min(ct.nz - 1, Math.max(0, Math.floor((lz + ct.hd) / cd)))
            const u = ((lx + ct.hw) % cw) / cw
            const v = ((lz + ct.hd) % cd) / cd
            if (u < 0.08 || u > 0.92 || v < 0.08 || v > 0.92) {
              cell.courtColor = ct.apronCol
            } else {
              cell.courtColor = ct.subCols[(ci + ri) % ct.subCols.length]
            }
          }
          matchedSport = true
          break
        }
        if (matchedSport) continue
      }

      // 4) ARCHITECTURE (hit.kind === 'arch' and clearly rising above grade)
      if (hit && hit.kind === 'arch' && hit.height > 0.085) {
        // Keep Tang Hua Art Complex skybridge corridor clear for our bespoke vermilion LEGO truss sculpture!
        if (
          cell.zone === 'art' &&
          Math.abs(gx - (landmarks.art.x + 0.16)) < 0.34 &&
          Math.abs(gz - (landmarks.art.z + 0.053)) < 0.115
        ) {
          cell.kind = 'plaza'
          continue
        }
        cell.kind = 'arch'
        const effH = hit.height
        const totalH = Math.max(COURSE_H, effH - BASE_TOP_Y)
        cell.courses = Math.max(1, Math.min(22, Math.round(totalH / COURSE_H)))
        continue
      }

      // 5) SWIMMING POOL DECK & CHANGING PAVILION
      if (inSwimDeck(gx, gz)) {
        if (gx < swimMass.cx - 0.24) {
          cell.kind = 'arch'
          cell.courses = 2
          cell.height = 0.18
        } else {
          cell.kind = 'plaza'
        }
        continue
      }

      // 6) ROADS & PLAZAS (Smooth studless LEGO tiles!)
      if ((hit && hit.kind === 'road') || isNearRoad(gx, gz)) {
        const isDarkAsphalt =
          isNearRoad(gx, gz) || (hit !== null && hit.r + hit.g + hit.b < 1.65)
        cell.kind = isDarkAsphalt ? 'road' : 'plaza'
        continue
      }

      // 7) TURF & PARKS (Classic studded green LEGO baseplate + flowers!)
      cell.kind = 'turf'
      if (
        Math.hypot(gx - libFlowerCenter.x, gz - libFlowerCenter.z) < 0.42 ||
        parkBoxes.some((p) => inBox(gx, gz, p.box) && insidePolygon(gx, gz, p.pts))
      ) {
        cell.flowerZone = true
      }
    }
  }

  // =========================================================================
  // 3. Emit Water, Ground, Sports & Neighbor-Aware Architectural Bricks!
  // =========================================================================
  let roofStuds = 0
  let groundStuds = 0

  const flowerPalette: readonly THREE.Color[] = [
    LEGO.flowerYellow,
    LEGO.flowerPink,
    LEGO.flowerRed,
    LEGO.flowerWhite,
    LEGO.flowerOrange,
  ]

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const cell = grid[cellIdx(ix, iz)]
      if (!cell.valid) continue
      const { gx, gz, noise, rise } = cell

      // --- A) SPARKLING TRANSLUCENT 1x1 WATER & POOL TILES ---
      if (cell.kind === 'water' || cell.kind === 'pool') {
        bricks.push({
          x: gx,
          y: WATER_BED_Y,
          z: gz,
          sx: PITCH * 0.99,
          sy: 0.012,
          sz: PITCH * 0.99,
          col: LEGO.waterBed,
        })
        const isShore =
          getCell(ix + 1, iz)?.kind !== cell.kind ||
          getCell(ix - 1, iz)?.kind !== cell.kind ||
          getCell(ix, iz + 1)?.kind !== cell.kind ||
          getCell(ix, iz - 1)?.kind !== cell.kind
        let wCol: THREE.Color
        if (cell.kind === 'pool') {
          wCol = (ix + iz) % 2 === 0 ? LEGO.waterPool : LEGO.waterLight
        } else if (isShore) {
          wCol = noise > 0.34 ? LEGO.waterLight : LEGO.waterMid
        } else if (noise > 0.87) {
          wCol = LEGO.waterSparkle
        } else if (noise > 0.42) {
          wCol = LEGO.waterMid
        } else {
          wCol = LEGO.waterDeep
        }
        waterTiles.push({
          x: gx,
          y: WATER_TILE_Y,
          z: gz,
          sx: PITCH * 0.92,
          sy: 0.028,
          sz: PITCH * 0.92,
          col: wCol,
        })
        continue
      }

      // --- B) ROADS & PLAZAS (Smooth studless glossy LEGO tiles) ---
      if (cell.kind === 'road' || cell.kind === 'plaza') {
        const hit = cell.hit
        const isFitnessTrail =
          hit !== null && hit.r > 0.55 && hit.r - hit.b > 0.25 && hit.g < 0.35
        const tCol = cell.apronBlue
          ? LEGO.medBlue
          : isFitnessTrail
            ? LEGO.trailOrange
            : cell.kind === 'road'
              ? noise > 0.52
                ? LEGO.roadDark
                : LEGO.roadLight
              : noise > 0.55
                ? LEGO.plazaTan
                : LEGO.plazaLight
        const topY = ROAD_TOP_Y + rise
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (topY - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.935,
          sy: topY - BASE_TOP_Y,
          sz: PITCH * 0.935,
          col: tCol,
        })
        continue
      }

      // --- C) AUTHENTIC LEGO SPORTS COMPLEXES ---
      if (cell.kind === 'track') {
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (SPORT_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.935,
          sy: SPORT_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.935,
          col: (ix + iz) % 2 === 0 ? LEGO.trackRed : LEGO.trackDark,
        })
        const nearInner =
          getCell(ix + 1, iz)?.kind === 'soccer' ||
          getCell(ix - 1, iz)?.kind === 'soccer' ||
          getCell(ix, iz + 1)?.kind === 'soccer' ||
          getCell(ix, iz - 1)?.kind === 'soccer'
        if (nearInner && (ix + iz) % 2 === 0) {
          studs.push({
            x: gx,
            y: SPORT_TOP_Y + STUD_H * 0.36,
            z: gz,
            r: STUD_R * 0.7,
            h: STUD_H * 0.72,
            col: LEGO.white,
          })
        }
        continue
      }

      if (cell.kind === 'soccer') {
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (SPORT_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.94,
          sy: SPORT_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.94,
          col: cell.soccerStripe ? LEGO.brightGreen : LEGO.limeGreen,
        })
        continue
      }

      if (cell.kind === 'court') {
        tiles.push({
          x: gx,
          y: BASE_TOP_Y + (SPORT_TOP_Y - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: PITCH * 0.935,
          sy: SPORT_TOP_Y - BASE_TOP_Y,
          sz: PITCH * 0.935,
          col: cell.courtColor ?? LEGO.courtBlue,
        })
        continue
      }

      // --- D) TURF, RIVERBANKS & FLOWERBEDS (Studded green LEGO baseplates!) ---
      if (cell.kind === 'turf') {
        const nearWater =
          getCell(ix + 1, iz)?.kind === 'water' ||
          getCell(ix - 1, iz)?.kind === 'water' ||
          getCell(ix, iz + 1)?.kind === 'water' ||
          getCell(ix, iz - 1)?.kind === 'water'
        const topY = TURF_TOP_Y + rise
        if (nearWater) {
          // Crisp LEGO stone embankment curb along Yun Lake, Jin Lake & Huxi River
          bricks.push({
            x: gx,
            y: BASE_TOP_Y + (topY + 0.005 - BASE_TOP_Y) * 0.5,
            z: gz,
            sx: BRICK_W,
            sy: topY + 0.005 - BASE_TOP_Y,
            sz: BRICK_W,
            col: noise > 0.45 ? LEGO.plazaTan : LEGO.lightGrey,
          })
          studs.push({
            x: gx,
            y: topY + 0.005 + STUD_H * 0.44,
            z: gz,
            r: STUD_R * 0.88,
            h: STUD_H * 0.84,
            col: LEGO.plazaTan,
          })
          groundStuds++
          continue
        }
        const grassCol = noise < 0.36 ? LEGO.turfA : noise < 0.78 ? LEGO.turfB : LEGO.turfC
        bricks.push({
          x: gx,
          y: BASE_TOP_Y + (topY - BASE_TOP_Y) * 0.5,
          z: gz,
          sx: BRICK_W,
          sy: topY - BASE_TOP_Y,
          sz: BRICK_W,
          col: grassCol,
        })
        const isLibBorder = Math.hypot(gx - libFlowerCenter.x, gz - libFlowerCenter.z) < 0.38
        const isFlower = cell.flowerZone && (isLibBorder ? noise > 0.48 : noise > 0.85)
        const studCol = isFlower
          ? flowerPalette[Math.floor(hash(ix * 37 + iz * 19) * flowerPalette.length)]
          : grassCol
        studs.push({
          x: gx,
          y: topY + STUD_H * 0.48,
          z: gz,
          r: isFlower ? STUD_R * 0.98 : STUD_R * 0.92,
          h: isFlower ? STUD_H * 1.18 : STUD_H * 0.9,
          col: studCol,
        })
        groundStuds++
        continue
      }

      // --- E) AUTHENTIC MULTI-PART LEGO ARCHITECTURE BUILDINGS ---
      if (cell.kind === 'arch') {
        const hit = cell.hit
        const courses = cell.courses
        const zTag = cell.zone
        const nE = getCell(ix + 1, iz)
        const nW = getCell(ix - 1, iz)
        const nS = getCell(ix, iz + 1)
        const nN = getCell(ix, iz - 1)

        const isArchAt = (nb: GridCell | null, minC: number) =>
          nb !== null && nb.kind === 'arch' && nb.courses >= minC

        const midC = Math.max(1, Math.min(courses, 2))
        const openE = !isArchAt(nE, midC)
        const openW = !isArchAt(nW, midC)
        const openS = !isArchAt(nS, midC)
        const openN = !isArchAt(nN, midC)
        const isExterior = openE || openW || openS || openN
        const isCorner = (openE || openW) && (openS || openN)

        const roofOpenE = !isArchAt(nE, courses)
        const roofOpenW = !isArchAt(nW, courses)
        const roofOpenS = !isArchAt(nS, courses)
        const roofOpenN = !isArchAt(nN, courses)
        const isRoofEdge = roofOpenE || roofOpenW || roofOpenS || roofOpenN

        // === LANDMARK 1: 红砖图书馆 (Iconic Dark-Red / Terracotta Stepped Tower + Tan Base + Glazed Atrium Slits!) ===
        if (zTag === 'library') {
          const isHighTower = courses >= 10
          for (let c = 0; c < courses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isPlinth = c === 0 || (isHighTower && c === 1)
            const isTop = c === courses - 1
            // Recessed vertical atrium glass slits on north/front facade & rhythmic reading bays (NEVER corners!)
            const isNorthAtrium =
              !isPlinth &&
              !isTop &&
              openN &&
              !isCorner &&
              ((isHighTower && (ix % 2 === 0)) || (!isHighTower && c >= 2 && (ix + iz) % 2 === 0))
            const isSideWindow =
              !isPlinth &&
              !isTop &&
              !isNorthAtrium &&
              isExterior &&
              !isCorner &&
              c % 2 === 1 &&
              (ix + iz) % 2 === 0
            const isWindow = isNorthAtrium || isSideWindow
            const isLit = isWindow && hash(ix * 29 + iz * 43 + c * 11) > 0.34

            let bCol: THREE.Color
            let scale = 0.948
            if (isPlinth) {
              bCol = c === 0 ? LEGO.darkTan : LEGO.tan
              scale = 0.96
            } else if (isTop) {
              bCol = isRoofEdge ? LEGO.terracotta : LEGO.lightGrey
              scale = isRoofEdge ? 0.965 : 0.94
            } else if (isWindow) {
              bCol = isLit ? LEGO.transBlueLit : LEGO.transDarkBlue
              scale = 0.86
            } else {
              // Iconic Chongqing University Red-Brick Library alternating Dark-Red & Terracotta courses!
              bCol = c % 2 === 0 ? LEGO.darkRed : LEGO.terracotta
            }

            const target = isLit ? litBricks : bricks
            target.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * scale,
              sy: COURSE_H * 0.915,
              sz: PITCH * scale,
              col: bCol,
            })
          }
          const topY = BASE_TOP_Y + courses * COURSE_H
          if (isRoofEdge) {
            bricks.push({
              x: gx,
              y: topY + PLATE_H * 0.44,
              z: gz,
              sx: PITCH * 0.96,
              sy: PLATE_H * 0.86,
              sz: PITCH * 0.96,
              col: isHighTower ? LEGO.darkRed : LEGO.lightTan,
            })
            if (!isCorner || (ix + iz) % 2 === 0) {
              studs.push({
                x: gx,
                y: topY + PLATE_H * 0.86 + STUD_H * 0.48,
                z: gz,
                r: STUD_R * 0.94,
                h: STUD_H * 0.94,
                col: isHighTower ? LEGO.terracotta : LEGO.lightTan,
              })
              roofStuds++
            }
          } else {
            studs.push({
              x: gx,
              y: topY + STUD_H * 0.5,
              z: gz,
              r: STUD_R,
              h: STUD_H,
              col: LEGO.lightGrey,
            })
            roofStuds++
          }
          continue
        }

        // === LANDMARK 2: 汤桦艺术综合楼 (Dark Shale Galleries + Vibrant Vermilion-Red Base!) ===
        if (zTag === 'art') {
          for (let c = 0; c < courses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isLowerVermilion = c <= 2
            const isTop = c === courses - 1
            const isGalleryWindow =
              !isLowerVermilion &&
              !isTop &&
              isExterior &&
              !isCorner &&
              c % 2 === 1 &&
              (ix + iz) % 2 === 0
            const isLit = isGalleryWindow && hash(ix * 19 + iz * 31 + c * 7) > 0.35
            const bCol = isLowerVermilion
              ? c === 0 && (ix + iz) % 2 === 0
                ? LEGO.darkRed
                : LEGO.vermilion
              : isGalleryWindow
                ? isLit
                  ? LEGO.transBlueLit
                  : LEGO.transDarkBlue
                : isTop && isRoofEdge
                  ? LEGO.darkGrey
                  : LEGO.shale
            const target = isLit ? litBricks : bricks
            target.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isGalleryWindow ? 0.865 : 0.945),
              sy: COURSE_H * 0.915,
              sz: PITCH * (isGalleryWindow ? 0.865 : 0.945),
              col: bCol,
            })
          }
          const topY = BASE_TOP_Y + courses * COURSE_H
          bricks.push({
            x: gx,
            y: topY + PLATE_H * 0.4,
            z: gz,
            sx: PITCH * 0.945,
            sy: PLATE_H * 0.8,
            sz: PITCH * 0.945,
            col: isRoofEdge ? LEGO.darkGrey : LEGO.slateRoof,
          })
          studs.push({
            x: gx,
            y: topY + PLATE_H * 0.8 + STUD_H * 0.48,
            z: gz,
            r: STUD_R * 0.95,
            h: STUD_H * 0.95,
            col: isRoofEdge ? LEGO.darkGrey : LEGO.slateRoof,
          })
          roofStuds++
          continue
        }

        // === LANDMARK 3: 虎溪大剧场「红堡」 (Bold Dark-Red Fortress + Recessed Oblique Slits + Cream Stage Crown!) ===
        if (zTag === 'theater') {
          const isStageBox =
            courses >= 9 &&
            Math.hypot(gx - (landmarks.studentCenter.x - 0.33), gz - (landmarks.studentCenter.z + 0.265)) < 0.22
          for (let c = 0; c < courses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isArcade = c <= 1 && isExterior
            const isCrown = isStageBox && c >= courses - 2
            const isSlit =
              !isArcade &&
              !isCrown &&
              c < courses - 1 &&
              isExterior &&
              !isCorner &&
              c % 2 === 0 &&
              (ix + iz) % 2 === 0
            const isLit = (isArcade || isSlit) && hash(ix * 23 + iz * 13 + c * 9) > 0.36
            const bCol = isCrown
              ? LEGO.warmWhite
              : isArcade || isSlit
                ? isLit
                  ? LEGO.transBlueLit
                  : LEGO.transDarkBlue
                : c % 2 === 0
                  ? LEGO.darkRed
                  : LEGO.terracotta
            const target = isLit ? litBricks : bricks
            target.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isArcade || isSlit ? 0.86 : 0.95),
              sy: COURSE_H * 0.915,
              sz: PITCH * (isArcade || isSlit ? 0.86 : 0.95),
              col: bCol,
            })
          }
          const topY = BASE_TOP_Y + courses * COURSE_H
          const capCol = isStageBox ? LEGO.warmWhite : LEGO.darkRed
          bricks.push({
            x: gx,
            y: topY + PLATE_H * 0.42,
            z: gz,
            sx: PITCH * 0.95,
            sy: PLATE_H * 0.84,
            sz: PITCH * 0.95,
            col: capCol,
          })
          studs.push({
            x: gx,
            y: topY + PLATE_H * 0.84 + STUD_H * 0.48,
            z: gz,
            r: STUD_R * 0.95,
            h: STUD_H * 0.95,
            col: isStageBox ? LEGO.lightTan : LEGO.terracotta,
          })
          roofStuds++
          continue
        }

        // === LANDMARK 4: 学院综合楼 (Warm Tan/Ochre Fingers + Signature Medium-Blue / Sand-Blue Pitched Slope Roofs!) ===
        if (zTag === 'college') {
          const wallCourses = Math.max(2, courses - 1)
          for (let c = 0; c < wallCourses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isWin = c > 0 && isExterior && !isCorner && (ix + iz) % 2 === 0
            const isLit = isWin && hash(ix * 17 + iz * 41 + c * 5) > 0.4
            const bCol = isWin
              ? isLit
                ? LEGO.transBlueLit
                : LEGO.transDarkBlue
              : c === 0
                ? LEGO.darkTan
                : LEGO.tan
            const target = isLit ? litBricks : bricks
            target.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isWin ? 0.87 : 0.945),
              sy: COURSE_H * 0.915,
              sz: PITCH * (isWin ? 0.87 : 0.945),
              col: bCol,
            })
          }
          // Signature LEGO Medium-Blue / Sand-Blue pitched 3D slope roof wedges!
          const topY = BASE_TOP_Y + wallCourses * COURSE_H
          const roofCol = (ix + iz) % 3 === 0 ? LEGO.sandBlue : LEGO.medBlue
          if (cell.slope > 0.09) {
            slopes.push({
              x: gx,
              y: topY + COURSE_H * 0.54,
              z: gz,
              sx: PITCH * 0.95,
              sy: COURSE_H * 1.08,
              sz: PITCH * 0.95,
              rotY: Math.atan2(-cell.dx, -cell.dz),
              col: roofCol,
            })
          } else {
            // Compute local cross-finger slope direction cleanly along the 5 fingers!
            const dx = gx - cell.zoneCx
            const dz = gz - cell.zoneCz
            const u = dx * Math.cos(cell.zoneBearing) + dz * Math.sin(cell.zoneBearing)
            const fingerIdx = Math.round(u / (2.16 * 0.218))
            const fingerCenterU = fingerIdx * (2.16 * 0.218)
            const sideSign = u >= fingerCenterU ? 1 : -1
            const slopeDx = sideSign * Math.cos(cell.zoneBearing)
            const slopeDz = sideSign * Math.sin(cell.zoneBearing)
            slopes.push({
              x: gx,
              y: topY + COURSE_H * 0.52,
              z: gz,
              sx: PITCH * 0.95,
              sy: COURSE_H * 1.04,
              sz: PITCH * 0.95,
              rotY: Math.atan2(slopeDx, slopeDz),
              col: roofCol,
            })
          }
          continue
        }

        // === LANDMARK 5: 体育中心 (NE Foreground Curved Silver-Grey Vaulted LEGO Roof + Glass Bowl!) ===
        if (zTag === 'sports') {
          const isVault = courses >= 5
          const wallCourses = isVault ? Math.max(3, courses - 1) : courses
          for (let c = 0; c < wallCourses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isBowlGlass = isVault && c >= 1 && c <= 3 && isExterior && !isCorner && (ix + iz) % 2 === 0
            const isLit = isBowlGlass && hash(ix * 31 + iz * 23 + c * 7) > 0.42
            const bCol = isBowlGlass
              ? isLit
                ? LEGO.transBlueLit
                : LEGO.transDarkBlue
              : c === 0 && gz < landmarks.sports.z - 0.35
                ? LEGO.terracotta // Iconic red-brick north entrance stairs
                : c < 4
                  ? LEGO.darkGrey
                  : LEGO.lightGrey
            const target = isLit ? litBricks : bricks
            target.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isBowlGlass ? 0.87 : 0.945),
              sy: COURSE_H * 0.915,
              sz: PITCH * (isBowlGlass ? 0.87 : 0.945),
              col: bCol,
            })
          }
          const topY = BASE_TOP_Y + wallCourses * COURSE_H
          if (isVault && cell.slope > 0.14) {
            slopes.push({
              x: gx,
              y: topY + COURSE_H * 0.52,
              z: gz,
              sx: PITCH * 0.95,
              sy: COURSE_H * 1.04,
              sz: PITCH * 0.95,
              rotY: Math.atan2(-cell.dx, -cell.dz),
              col: (ix + iz) % 4 === 0 ? LEGO.white : LEGO.lightGrey,
            })
          } else {
            const isSkylight = isVault && Math.abs(gz - landmarks.sports.z) < 0.32 && ix % 2 === 0
            bricks.push({
              x: gx,
              y: topY + PLATE_H * 0.44,
              z: gz,
              sx: PITCH * 0.94,
              sy: PLATE_H * 0.88,
              sz: PITCH * 0.94,
              col: isSkylight ? LEGO.transBlueLit : LEGO.lightGrey,
            })
            if (!isSkylight) {
              studs.push({
                x: gx,
                y: topY + PLATE_H * 0.88 + STUD_H * 0.46,
                z: gz,
                r: STUD_R * 0.92,
                h: STUD_H * 0.92,
                col: LEGO.white,
              })
              roofStuds++
            }
          }
          continue
        }

        // === LANDMARK 6: 工科实验大楼 (Tall Stepped Grey/Tan Louver Tower + Red Lantern/Portal Accents + Green Roof Decks!) ===
        if (zTag === 'engineering') {
          const isCentralLantern = courses >= 9
          const isRedPortal = hit !== null && hit.r > 0.45 && hit.r - hit.b > 0.25 && hit.g < 0.25
          for (let c = 0; c < courses; c++) {
            const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
            const isGround = c === 0
            const isTop = c === courses - 1
            const isWin =
              !isGround && !isTop && !isRedPortal && isExterior && !isCorner && c % 2 === 1 && (ix + iz) % 2 === 0
            const isLit = isWin && hash(ix * 27 + iz * 19 + c * 11) > 0.36
            let bCol: THREE.Color
            if (isRedPortal) {
              bCol = LEGO.red
            } else if (isCentralLantern && !isTop && (ix + iz) % 3 === 0) {
              bCol = LEGO.darkRed // Signature dark-red vertical louver fins on the pentagonal lantern!
            } else if (isWin) {
              bCol = isLit ? LEGO.transBlueLit : LEGO.transDarkBlue
            } else if (isTop) {
              bCol = isCentralLantern ? LEGO.tan : isRoofEdge ? LEGO.warmWhite : LEGO.brightGreen
            } else if (isGround) {
              bCol = LEGO.darkTan
            } else {
              bCol = c % 2 === 0 ? LEGO.lightGrey : LEGO.warmWhite
            }
            const target = isLit ? litBricks : bricks
            target.push({
              x: gx,
              y: cy,
              z: gz,
              sx: PITCH * (isWin ? 0.865 : 0.945),
              sy: COURSE_H * 0.915,
              sz: PITCH * (isWin ? 0.865 : 0.945),
              col: bCol,
            })
          }
          const topY = BASE_TOP_Y + courses * COURSE_H
          const roofCol = isCentralLantern
            ? LEGO.lightTan
            : isRoofEdge
              ? LEGO.warmWhite
              : LEGO.brightGreen
          bricks.push({
            x: gx,
            y: topY + PLATE_H * 0.42,
            z: gz,
            sx: PITCH * 0.95,
            sy: PLATE_H * 0.84,
            sz: PITCH * 0.95,
            col: roofCol,
          })
          studs.push({
            x: gx,
            y: topY + PLATE_H * 0.84 + STUD_H * 0.48,
            z: gz,
            r: STUD_R * 0.94,
            h: STUD_H * 0.94,
            col: roofCol,
          })
          roofStuds++
          continue
        }

        // === LANDMARK 7: GENERAL CAMPUS BUILDINGS, TEACHING/LAB HALLS & DORMITORY BELTS ===
        const isDorm =
          zTag === 'song' ||
          zTag === 'songGrey' ||
          zTag === 'zhu' ||
          zTag === 'mei' ||
          zTag === 'lan' ||
          zTag === 'he' ||
          zTag === 'ju'
        const isSchoolGable = zTag === 'teaching' || zTag === 'firstLab' || zTag === 'secondLab'

        let wallCol: THREE.Color
        let roofCol: THREE.Color
        let trimCol: THREE.Color = LEGO.warmWhite
        let wantsSlope = false

        if (isSchoolGable) {
          wallCol = LEGO.white
          roofCol = LEGO.sandBlue
          trimCol = LEGO.warmWhite
          wantsSlope = cell.slope > 0.1 || (courses >= 5 && isRoofEdge)
        } else if (zTag === 'information') {
          wallCol = LEGO.white
          roofCol = LEGO.lightGrey
          trimCol = LEGO.white
        } else if (zTag === 'humanities') {
          wallCol = LEGO.medNougat
          roofCol = LEGO.tan
          trimCol = LEGO.lightTan
        } else if (zTag === 'administration') {
          wallCol = LEGO.lightTan
          roofCol = isRoofEdge ? LEGO.warmWhite : LEGO.brightGreen // Admin green roof terraces!
          trimCol = LEGO.warmWhite
        } else if (zTag === 'energy') {
          wallCol = LEGO.warmWhite
          roofCol = LEGO.lightGrey
          trimCol = LEGO.white
        } else if (zTag === 'science') {
          wallCol = LEGO.lightGrey
          roofCol = LEGO.darkGrey
          trimCol = LEGO.lightTan
        } else if (zTag === 'song' || zTag === 'he') {
          wallCol = zTag === 'he' ? LEGO.tan : LEGO.warmWhite
          roofCol = LEGO.terracotta
          trimCol = LEGO.lightTan
          wantsSlope = courses >= 5 && (cell.slope > 0.08 || isRoofEdge)
        } else if (zTag === 'mei') {
          wallCol = LEGO.warmWhite
          roofCol = LEGO.darkRed
          trimCol = LEGO.white
          wantsSlope = courses >= 5 && (cell.slope > 0.08 || isRoofEdge)
        } else if (zTag === 'zhu' || zTag === 'songGrey') {
          wallCol = LEGO.lightTan
          roofCol = LEGO.slateRoof
          trimCol = LEGO.warmWhite
          wantsSlope = courses >= 5 && (cell.slope > 0.08 || isRoofEdge)
        } else if (zTag === 'lan') {
          wallCol = LEGO.lightTan
          roofCol = LEGO.medNougat
          trimCol = LEGO.warmWhite
          wantsSlope = courses >= 5 && (cell.slope > 0.08 || isRoofEdge)
        } else if (zTag === 'ju') {
          wallCol = LEGO.tan
          roofCol = LEGO.darkGrey
          trimCol = LEGO.lightTan
        } else if (zTag === 'canteen') {
          wallCol = LEGO.lightTan
          roofCol = LEGO.darkTan
          trimCol = LEGO.warmWhite
          wantsSlope = cell.slope > 0.12
        } else if (zTag === 'shops') {
          wallCol = LEGO.warmYellow
          roofCol = LEGO.darkTan
          trimCol = LEGO.lightTan
        } else if (zTag === 'training') {
          wallCol = LEGO.lightGrey
          roofCol = LEGO.sandBlue
          trimCol = LEGO.warmWhite
        } else if (zTag === 'study') {
          wallCol = LEGO.lightTan
          roofCol = LEGO.lightGrey
          trimCol = LEGO.warmWhite
        } else {
          wallCol = hit ? nearestArchColor(hit.r, hit.g, hit.b) : LEGO.lightTan
          roofCol = LEGO.lightGrey
          trimCol = LEGO.warmWhite
          wantsSlope = cell.slope > 0.18
        }

        const wallCourses = wantsSlope && courses >= 3 ? courses - 1 : courses
        for (let c = 0; c < wallCourses; c++) {
          const cy = BASE_TOP_Y + c * COURSE_H + COURSE_H * 0.5
          const isGround = c === 0
          const isTop = c === wallCourses - 1

          // Rhythmic recessed architectural windows: NEVER on corners, ground, or top cornice!
          let isWindow = false
          if (
            wallCourses >= 3 &&
            !isGround &&
            !isTop &&
            isExterior &&
            !isCorner
          ) {
            if (zTag === 'information' || isSchoolGable) {
              isWindow = c % 2 === 1 && (ix + iz) % 3 !== 0
            } else {
              isWindow = c % 2 === 1 && (ix + iz) % 2 === 0
            }
          }
          const isLit = isWindow && hash(ix * 31 + iz * 19 + c * 13) > (isDorm ? 0.42 : 0.34)

          let bCol = wallCol
          let scale = 0.945
          if (isWindow) {
            bCol = isLit ? LEGO.transBlueLit : LEGO.transDarkBlue
            scale = 0.865
          } else if (isTop && !wantsSlope) {
            bCol = isRoofEdge ? trimCol : roofCol
            scale = isRoofEdge ? 0.96 : 0.94
          } else if (isGround && wallCourses >= 4) {
            bCol = zTag === 'information' || isSchoolGable ? LEGO.lightGrey : LEGO.darkTan
          }

          const target = isLit ? litBricks : bricks
          target.push({
            x: gx,
            y: cy,
            z: gz,
            sx: PITCH * scale,
            sy: COURSE_H * 0.915,
            sz: PITCH * scale,
            col: bCol,
          })
        }

        const topY = BASE_TOP_Y + wallCourses * COURSE_H
        if (wantsSlope) {
          let rotY = Math.atan2(-cell.dx, -cell.dz)
          if (cell.slope <= 0.08) {
            // Fall back to outward normal from open neighbor for crisp pitched dorm eaves!
            const ox = (roofOpenE ? 1 : 0) - (roofOpenW ? 1 : 0)
            const oz = (roofOpenS ? 1 : 0) - (roofOpenN ? 1 : 0)
            rotY = ox || oz ? Math.atan2(ox, oz) : cell.zoneBearing
          }
          slopes.push({
            x: gx,
            y: topY + COURSE_H * 0.5,
            z: gz,
            sx: PITCH * 0.95,
            sy: COURSE_H * 1.0,
            sz: PITCH * 0.95,
            rotY,
            col: roofCol,
          })
        } else if (isRoofEdge) {
          bricks.push({
            x: gx,
            y: topY + PLATE_H * 0.42,
            z: gz,
            sx: PITCH * 0.955,
            sy: PLATE_H * 0.84,
            sz: PITCH * 0.955,
            col: trimCol,
          })
          if (!isCorner || (ix + iz) % 2 === 0) {
            studs.push({
              x: gx,
              y: topY + PLATE_H * 0.84 + STUD_H * 0.48,
              z: gz,
              r: STUD_R * 0.94,
              h: STUD_H * 0.94,
              col: trimCol,
            })
            roofStuds++
          }
        } else {
          // Flat roof interior: crisp 3D cylindrical LEGO studs + occasional dorm solar panels!
          const isSolar = isDorm && (ix + iz) % 4 === 0 && noise > 0.45
          if (isSolar) {
            bricks.push({
              x: gx,
              y: topY + PLATE_H * 0.44,
              z: gz,
              sx: PITCH * 0.82,
              sy: PLATE_H * 0.78,
              sz: PITCH * 0.82,
              col: LEGO.transDarkBlue,
            })
          } else {
            studs.push({
              x: gx,
              y: topY + STUD_H * 0.5,
              z: gz,
              r: STUD_R,
              h: STUD_H,
              col: roofCol,
            })
            roofStuds++
          }
        }
      }
    }
  }

  // =========================================================================
  // 4. Crisp White Sports Touchline Studs, Soccer Goals, Hoops & Floodlights
  // =========================================================================
  for (const tr of tracks) {
    const pushStud = (x: number, z: number) =>
      studs.push({
        x,
        y: SPORT_TOP_Y + STUD_H * 0.36,
        z,
        r: STUD_R * 0.6,
        h: STUD_H * 0.72,
        col: LEGO.white,
      })
    for (let i = -3; i <= 3; i++) {
      pushStud(tr.cx - tr.pitchHw, tr.cz + (i / 3) * tr.pitchHd)
      pushStud(tr.cx + tr.pitchHw, tr.cz + (i / 3) * tr.pitchHd)
    }
    for (let j = -2; j <= 2; j++) {
      pushStud(tr.cx + (j / 2) * tr.pitchHw, tr.cz - tr.pitchHd)
      pushStud(tr.cx + (j / 2) * tr.pitchHw, tr.cz + tr.pitchHd)
      pushStud(tr.cx + (j / 2) * tr.pitchHw, tr.cz)
    }
    // Tiny white LEGO soccer goals at North & South ends!
    for (const side of [-1, 1]) {
      const gz = tr.cz + side * (tr.pitchHd + 0.025)
      bricks.push({
        x: tr.cx,
        y: SPORT_TOP_Y + 0.056,
        z: gz,
        sx: 0.115,
        sy: 0.018,
        sz: 0.022,
        col: LEGO.white,
      })
      for (const px of [-0.05, 0.05]) {
        bricks.push({
          x: tr.cx + px,
          y: SPORT_TOP_Y + 0.028,
          z: gz,
          sx: 0.02,
          sy: 0.056,
          sz: 0.02,
          col: LEGO.white,
        })
      }
    }
  }

  // East Track 4 iconic white/silver LEGO floodlight towers!
  for (const dz of [-0.88, 0.88]) {
    for (const dx of [-0.58, 0.58]) {
      const fx = landmarks.track.x + dx
      const fz = landmarks.track.z + dz
      bricks.push({
        x: fx,
        y: SPORT_TOP_Y + 0.36,
        z: fz,
        sx: 0.036,
        sy: 0.72,
        sz: 0.036,
        col: LEGO.lightGrey,
      })
      litBricks.push({
        x: fx,
        y: SPORT_TOP_Y + 0.74,
        z: fz,
        sx: 0.14,
        sy: 0.042,
        sz: 0.044,
        col: LEGO.white,
      })
    }
  }

  // Meiyuan & campus courts: crisp white center studs & mini orange/white basketball hoops!
  for (const ct of courts) {
    if (ct.meiyuan) {
      for (let row = 0; row < 2; row++) {
        for (let colIdx = 0; colIdx < 5; colIdx++) {
          const cx = landmarks.courts.x - 0.62 + colIdx * 0.225
          const cz = landmarks.courts.z - 0.4 + row * 0.36
          studs.push({
            x: cx,
            y: SPORT_TOP_Y + STUD_H * 0.34,
            z: cz,
            r: STUD_R * 0.52,
            h: STUD_H * 0.65,
            col: LEGO.white,
          })
          for (const end of [-0.145, 0.145]) {
            bricks.push({
              x: cx,
              y: SPORT_TOP_Y + 0.032,
              z: cz + end,
              sx: 0.016,
              sy: 0.064,
              sz: 0.016,
              col: LEGO.white,
            })
            bricks.push({
              x: cx,
              y: SPORT_TOP_Y + 0.062,
              z: cz + end,
              sx: 0.046,
              sy: 0.026,
              sz: 0.014,
              col: LEGO.courtOrange,
            })
          }
        }
      }
    } else {
      const cw = (ct.hw * 2) / ct.nx
      const cd = (ct.hd * 2) / ct.nz
      for (let r = 0; r < ct.nz; r++) {
        for (let c = 0; c < ct.nx; c++) {
          studs.push({
            x: ct.cx - ct.hw + (c + 0.5) * cw,
            y: SPORT_TOP_Y + STUD_H * 0.34,
            z: ct.cz - ct.hd + (r + 0.5) * cd,
            r: STUD_R * 0.52,
            h: STUD_H * 0.65,
            col: LEGO.white,
          })
        }
      }
    }
  }

  // =========================================================================
  // 5. Bespoke Iconic Huxi LEGO Micro-Sculptures!
  // =========================================================================

  // --- 5A) TANG HUA ART COMPLEX: SIGNATURE VERMILION-RED LEGO STEEL-TRUSS SKYBRIDGE ---
  {
    const cx = landmarks.art.x + 0.16
    const cz = landmarks.art.z + 0.053
    const span = 0.84
    const bays = 7
    const dx = span / bays
    for (const yBase of [0.295, 0.468]) {
      // Bold vermilion deck slab + recessed glazed gallery corridor
      bricks.push({
        x: cx,
        y: yBase,
        z: cz,
        sx: span,
        sy: 0.028,
        sz: 0.14,
        col: LEGO.vermilion,
      })
      litBricks.push({
        x: cx,
        y: yBase + 0.056,
        z: cz,
        sx: span * 0.92,
        sy: 0.072,
        sz: 0.092,
        col: LEGO.transBlueLit,
      })
      // Upper vermilion truss chord beams on both north & south elevations
      for (const side of [-0.064, 0.064]) {
        bricks.push({
          x: cx,
          y: yBase + 0.104,
          z: cz + side,
          sx: span,
          sy: 0.024,
          sz: 0.024,
          col: LEGO.vermilion,
        })
        // Blocky LEGO vertical & stepped diagonal truss web struts!
        for (let i = 0; i <= bays; i++) {
          const sx = cx - span * 0.5 + i * dx
          bricks.push({
            x: sx,
            y: yBase + 0.054,
            z: cz + side,
            sx: 0.024,
            sy: 0.092,
            sz: 0.024,
            col: LEGO.vermilion,
          })
          if (i < bays) {
            bricks.push({
              x: sx + dx * 0.5,
              y: yBase + (i % 2 === 0 ? 0.068 : 0.042),
              z: cz + side,
              sx: dx * 0.45,
              sy: 0.026,
              sz: 0.022,
              col: LEGO.red,
            })
          }
        }
      }
    }
    // Studs crowning the skybridge upper chord
    for (let i = 0; i < 6; i++) {
      studs.push({
        x: cx - span * 0.4 + (i / 5) * span * 0.8,
        y: 0.468 + 0.116 + STUD_H * 0.45,
        z: cz,
        r: STUD_R * 0.72,
        h: STUD_H * 0.88,
        col: LEGO.vermilion,
      })
    }
  }

  // --- 5B) SECOND TENNIS COURT: STEPPED WHITE LEGO TWIN-DOME ARCH SHELLS ---
  {
    const rad = (shellsMass.bearingDeg * Math.PI) / 180
    const cosR = Math.cos(rad)
    const sinR = Math.sin(rad)
    const rotY = -rad
    const localToWorld = (u: number, v: number) => ({
      x: shellsMass.cx + u * cosR - v * sinR,
      z: shellsMass.cz + u * sinR + v * cosR,
    })
    for (const [uc, rx, rz, domeH] of [
      [-0.175, 0.168, 0.242, 0.24],
      [0.155, 0.198, 0.265, 0.325],
    ]) {
      const baseP = localToWorld(uc, 0)
      // Recessed dark-trans-blue clerestory drum base
      litBricks.push({
        x: baseP.x,
        y: ROAD_TOP_Y + 0.036,
        z: baseP.z,
        sx: rx * 1.65,
        sy: 0.072,
        sz: rz * 1.65,
        col: LEGO.transDarkBlue,
        rotY,
      })
      // 5 concentric stepped pure-white LEGO curved arch tiers + subtle side slope curves!
      const tierCount = 5
      let curY = ROAD_TOP_Y + 0.072
      for (let t = 0; t < tierCount; t++) {
        const frac = (t + 0.5) / tierCount
        const archR = Math.sqrt(Math.max(0.12, 1 - frac * frac * 0.92))
        const th = domeH / tierCount
        const w = rx * 2.0 * archR
        const d = rz * 2.0 * archR
        bricks.push({
          x: baseP.x,
          y: curY + th * 0.5,
          z: baseP.z,
          sx: w,
          sy: th * 0.92,
          sz: d,
          col: t % 2 === 0 ? LEGO.white : LEGO.warmWhite,
          rotY,
        })
        if (t === 1 || t === 2) {
          for (const side of [-1, 1]) {
            const sp = localToWorld(uc + side * (w * 0.5 + 0.022), 0)
            slopes.push({
              x: sp.x,
              y: curY + th * 0.5,
              z: sp.z,
              sx: d * 0.65,
              sy: th * 0.96,
              sz: 0.056,
              rotY: rotY + (side > 0 ? Math.PI / 2 : -Math.PI / 2),
              col: LEGO.white,
            })
          }
        }
        curY += th
      }
      // 3 crisp white LEGO ridge studs crowning each shell!
      for (const dv of [-0.08, 0, 0.08]) {
        const sp = localToWorld(uc, dv)
        studs.push({
          x: sp.x,
          y: curY + STUD_H * 0.45,
          z: sp.z,
          r: STUD_R * 0.78,
          h: STUD_H * 0.9,
          col: LEGO.white,
        })
      }
    }
  }

  // --- 5C) EAST GATE (东大门): MONUMENTAL PORTAL + BRONZE-TAN ANGLED CANOPY + REFLECTING POOL ---
  {
    const rotY = Math.PI / 2 // yaw = 90°: local +X -> world -Z (+u), local +Z -> world +X (+v)
    const gateWorld = (u: number, v: number) => mapPoint(gatePixel('eastGate', u, v))
    const pushEG = (
      u: number,
      v: number,
      yBase: number,
      w: number,
      h: number,
      d: number,
      c: THREE.Color,
      isLit = false,
    ) => {
      const p = gateWorld(u, v)
      const arr = isLit ? litBricks : bricks
      arr.push({ x: p.x, y: yBase + h * 0.5, z: p.z, sx: w, sy: h, sz: d, col: c, rotY })
    }
    const baseY = ROAD_TOP_Y
    // Crisp white LEGO crosswalk stripes on central driveway
    for (let i = -3; i <= 3; i++) {
      const p = gateWorld(i * 0.11, 0.18)
      tiles.push({
        x: p.x,
        y: baseY + 0.008,
        z: p.z,
        sx: 0.045,
        sy: 0.014,
        sz: 0.085,
        col: LEGO.white,
        rotY,
      })
    }
    // 4 monumental cream-white LEGO piers with dark-grey granite footings
    for (const u of eastPosts) {
      pushEG(u, 0, baseY, 0.145, 0.095, 0.185, LEGO.darkGrey)
      pushEG(u, 0, baseY + 0.095, 0.115, 0.44, 0.155, LEGO.warmWhite)
    }
    // Monumental 2.54-unit cream-white LEGO top entablature lintel beam + top studs!
    pushEG(0, 0, baseY + 0.535, 2.54, 0.155, 0.18, LEGO.warmWhite)
    pushEG(0, 0, baseY + 0.69, 2.56, 0.026, 0.19, LEGO.lightTan)
    for (let i = -8; i <= 8; i++) {
      const p = gateWorld(i * 0.145, 0)
      studs.push({
        x: p.x,
        y: baseY + 0.716 + STUD_H * 0.45,
        z: p.z,
        r: STUD_R * 0.78,
        h: STUD_H * 0.9,
        col: LEGO.lightTan,
      })
    }
    // Perforated LEGO lattice screen ribs in both side bays + gold/red emblem tile!
    for (const bayU of [-0.82, 0.82]) {
      for (let j = 0; j < 4; j++) {
        pushEG(bayU, 0, baseY + 0.19 + j * 0.08, 0.62, 0.026, 0.11, LEGO.lightTan)
      }
      for (let i = -2; i <= 2; i++) {
        pushEG(bayU + i * 0.13, 0, baseY + 0.19, 0.028, 0.28, 0.11, LEGO.warmWhite)
      }
    }
    pushEG(-0.82, 0.068, baseY + 0.47, 0.48, 0.058, 0.025, LEGO.darkRed)
    pushEG(-0.445, 0.082, baseY + 0.47, 0.085, 0.085, 0.024, LEGO.ginkgoGold, true)

    // Iconic bronze-tan angled canopy portal on North bay (+u = +0.82)!
    pushEG(0.99, 0.12, baseY + 0.02, 0.28, 0.39, 0.088, LEGO.brown) // Warm timber slat wall
    pushEG(0.67, 0.08, baseY + 0.02, 0.29, 0.31, 0.11, LEGO.transBlueLit, true) // Glazed guard booth
    // Stepped bronze-tan cantilevered raked canopy rising toward the leading corner!
    for (let step = 0; step < 4; step++) {
      const frac = step / 3
      pushEG(
        0.84 - frac * 0.09,
        0.04 + frac * 0.15,
        baseY + 0.415 + frac * 0.055,
        0.74,
        0.028,
        0.11,
        step % 2 === 0 ? LEGO.bronze : LEGO.darkTan,
      )
    }
    // Southern reflecting pool in sparkling cyan water tiles + vermilion-red LEGO wordmark bar!
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 2; j++) {
        const p = gateWorld(-1.14 + i * 0.135, 0.03 + j * 0.135)
        waterTiles.push({
          x: p.x,
          y: baseY + 0.016,
          z: p.z,
          sx: 0.12,
          sy: 0.022,
          sz: 0.12,
          col: (i + j) % 2 === 0 ? LEGO.waterLight : LEGO.waterMid,
        })
      }
    }
    pushEG(-0.805, 0.23, baseY + 0.02, 0.66, 0.052, 0.036, LEGO.vermilion)
  }

  // --- 5D) HISTORIC REPLICA GATE (复刻老校门): 4 UNMISTAKABLE WHITE/TAN LEGO STONE PILLARS ---
  {
    const baseY = ROAD_TOP_Y
    for (let i = 0; i < historicRows.length; i++) {
      const inner = i === 1 || i === 2
      const v = historicRows[i]
      const p = mapPoint(gatePixel('historicGate', 0, v))
      const w = inner ? 0.092 : 0.074
      const h = inner ? 0.34 : 0.25
      // Stepped dark-grey base plinth
      bricks.push({
        x: p.x,
        y: baseY + 0.024,
        z: p.z,
        sx: w * 1.28,
        sy: 0.048,
        sz: w * 1.28,
        col: LEGO.darkGrey,
      })
      // Stacked alternating white / warm-tan stone courses
      const courses = inner ? 5 : 4
      const ch = h / courses
      for (let c = 0; c < courses; c++) {
        bricks.push({
          x: p.x,
          y: baseY + 0.048 + (c + 0.5) * ch,
          z: p.z,
          sx: w,
          sy: ch * 0.92,
          sz: w,
          col: c % 2 === 0 ? LEGO.warmWhite : LEGO.lightTan,
        })
      }
      // Classic stepped stone cap + gleaming top stud
      const capY = baseY + 0.048 + h
      bricks.push({
        x: p.x,
        y: capY + 0.018,
        z: p.z,
        sx: w * 1.22,
        sy: 0.036,
        sz: w * 1.22,
        col: LEGO.white,
      })
      studs.push({
        x: p.x,
        y: capY + 0.036 + STUD_H * 0.55,
        z: p.z,
        r: STUD_R * (inner ? 0.92 : 0.78),
        h: STUD_H * 1.1,
        col: LEGO.tan,
      })
    }
  }

  // --- 5E) NORTH GATE (大北门) MICRO-SCULPTURE ---
  {
    const baseY = ROAD_TOP_Y
    const ngP = (u: number, v: number) => mapPoint(gatePixel('northGate', u, v))
    for (const u of [-0.44, -0.21, 0.04, 0.2]) {
      const p = ngP(u, 0.066)
      bricks.push({ x: p.x, y: baseY + 0.055, z: p.z, sx: 0.052, sy: 0.11, sz: 0.11, col: LEGO.tan })
    }
    const beamP = ngP(-0.12, 0.066)
    bricks.push({ x: beamP.x, y: baseY + 0.126, z: beamP.z, sx: 0.72, sy: 0.036, sz: 0.12, col: LEGO.lightTan })
    const towerP = ngP(0.12, 0.066)
    litBricks.push({ x: towerP.x, y: baseY + 0.215, z: towerP.z, sx: 0.145, sy: 0.14, sz: 0.095, col: LEGO.transBlueLit })
    bricks.push({ x: towerP.x, y: baseY + 0.296, z: towerP.z, sx: 0.165, sy: 0.026, sz: 0.115, col: LEGO.warmWhite })
    studs.push({ x: towerP.x, y: baseY + 0.31 + STUD_H * 0.45, z: towerP.z, r: STUD_R * 0.78, h: STUD_H * 0.9, col: LEGO.tan })
  }

  // --- 5F) LIBRARY ROOFTOP SIGN & PERGOLA + YUN LAKE FOUNTAIN + 2 CUTE WHITE LEGO SWANS ---
  {
    // Library rooftop iconic red/white nameplate bar on north parapet
    const libSign = { x: landmarks.library.x, z: landmarks.library.z - 0.065 }
    bricks.push({ x: libSign.x, y: 1.78, z: libSign.z, sx: 0.64, sy: 0.105, sz: 0.036, col: LEGO.darkRed })
    litBricks.push({ x: libSign.x, y: 1.78, z: libSign.z - 0.02, sx: 0.56, sy: 0.052, sz: 0.016, col: LEGO.white })
    for (const dx of [-0.22, 0.22]) {
      bricks.push({ x: libSign.x + dx, y: 1.69, z: libSign.z, sx: 0.032, sy: 0.12, sz: 0.032, col: LEGO.lightGrey })
    }

    // Library north wooden LEGO pergola
    const perg = mapPoint([1750, 747])
    bricks.push({ x: perg.x, y: ROAD_TOP_Y + 0.02, z: perg.z, sx: 0.62, sy: 0.032, sz: 0.22, col: LEGO.brown })
    for (const dx of [-0.26, -0.09, 0.09, 0.26]) {
      for (const dz of [-0.07, 0.07]) {
        bricks.push({ x: perg.x + dx, y: ROAD_TOP_Y + 0.11, z: perg.z + dz, sx: 0.028, sy: 0.15, sz: 0.028, col: LEGO.darkBrown })
      }
    }
    bricks.push({ x: perg.x, y: ROAD_TOP_Y + 0.2, z: perg.z, sx: 0.64, sy: 0.028, sz: 0.2, col: LEGO.brown })

    // Yun Lake central sparkling LEGO fountain jet!
    const yf = mapPoint([1793, 636])
    bricks.push({ x: yf.x, y: WATER_TILE_Y + 0.022, z: yf.z, sx: 0.14, sy: 0.026, sz: 0.14, col: LEGO.lightGrey })
    litBricks.push({ x: yf.x, y: WATER_TILE_Y + 0.088, z: yf.z, sx: 0.038, sy: 0.125, sz: 0.038, col: LEGO.waterSparkle })
    studs.push({ x: yf.x, y: WATER_TILE_Y + 0.16, z: yf.z, r: STUD_R * 0.85, h: STUD_H * 1.1, col: LEGO.white })

    // 2 CUTE TINY WHITE LEGO SWANS FLOATING ON YUN LAKE (with orange beak studs!)
    const swanSites: [number, number, number][] = [
      [landmarks.lake.x + 0.31, landmarks.lake.z + 0.02, 0.25],
      [landmarks.lake.x + 0.03, landmarks.lake.z - 0.18, -0.45],
    ]
    for (const [sx, sz, yaw] of swanSites) {
      const fwdX = -Math.sin(yaw)
      const fwdZ = -Math.cos(yaw)
      // White 1x2 sleek body brick floating cleanly on top of the translucent cyan tiles
      bricks.push({
        x: sx,
        y: WATER_TILE_Y + 0.034,
        z: sz,
        sx: 0.088,
        sy: 0.044,
        sz: 0.145,
        col: LEGO.white,
        rotY: yaw,
      })
      // Folded white wing accent plate on swan back
      bricks.push({
        x: sx - fwdX * 0.015,
        y: WATER_TILE_Y + 0.066,
        z: sz - fwdZ * 0.015,
        sx: 0.098,
        sy: 0.022,
        sz: 0.088,
        col: LEGO.warmWhite,
        rotY: yaw,
      })
      // Slender white vertical LEGO neck brick + head stud
      const nx = sx + fwdX * 0.06
      const nz = sz + fwdZ * 0.06
      bricks.push({
        x: nx,
        y: WATER_TILE_Y + 0.092,
        z: nz,
        sx: 0.034,
        sy: 0.084,
        sz: 0.036,
        col: LEGO.white,
        rotY: yaw,
      })
      studs.push({
        x: nx,
        y: WATER_TILE_Y + 0.144,
        z: nz,
        r: STUD_R * 0.56,
        h: STUD_H * 0.85,
        col: LEGO.white,
      })
      // Tiny bright LEGO Orange beak stud poking forward!
      bricks.push({
        x: nx + fwdX * 0.028,
        y: WATER_TILE_Y + 0.122,
        z: nz + fwdZ * 0.028,
        sx: 0.022,
        sy: 0.018,
        sz: 0.032,
        col: LEGO.flowerOrange,
        rotY: yaw,
      })
      // Sparkling white ripple wake tile behind the swan
      waterTiles.push({
        x: sx - fwdX * 0.125,
        y: WATER_TILE_Y + 0.006,
        z: sz - fwdZ * 0.125,
        sx: 0.075,
        sy: 0.016,
        sz: 0.075,
        col: LEGO.waterSparkle,
      })
    }
  }

  // --- 5G) 3 STEPPED WHITE/TAN LEGO ARCH BRIDGES SPANNING HUXI RIVER (bridgePixels) ---
  for (const [px, py, widthPx, lengthPx, bearingDeg] of bridgePixels) {
    const c = mapPoint([px, py])
    const w = Math.max(0.11, widthPx / 100)
    const len = lengthPx / 100 + 0.08
    const rad = (bearingDeg * Math.PI) / 180
    const dirX = Math.cos(rad)
    const dirZ = Math.sin(rad)
    const rotY = -rad
    const steps = Math.max(6, Math.min(12, Math.round(len / 0.082)))
    const segLen = len / steps
    const archRise = px === 2010 ? 0.076 : 0.058
    const deckBaseY = TURF_TOP_Y + 0.018

    // Tan masonry abutment piers with golden LEGO lantern studs at both ends
    for (const end of [-0.5, 0.5]) {
      const ex = c.x + dirX * len * end
      const ez = c.z + dirZ * len * end
      for (const side of [-1, 1]) {
        const ax = ex - dirZ * side * (w * 0.52)
        const az = ez + dirX * side * (w * 0.52)
        bricks.push({
          x: ax,
          y: BASE_TOP_Y + 0.062,
          z: az,
          sx: 0.052,
          sy: 0.124,
          sz: 0.052,
          col: LEGO.tan,
          rotY,
        })
        studs.push({
          x: ax,
          y: BASE_TOP_Y + 0.124 + STUD_H * 0.48,
          z: az,
          r: STUD_R * 0.58,
          h: STUD_H * 0.9,
          col: LEGO.ginkgoGold,
        })
      }
    }

    // Stepped arched bridge deck plates + crisp white LEGO railings & balusters!
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      const lift = Math.sin(t * Math.PI) * archRise
      const y = deckBaseY + lift
      const bx = c.x + dirX * (t - 0.5) * len
      const bz = c.z + dirZ * (t - 0.5) * len
      bricks.push({
        x: bx,
        y,
        z: bz,
        sx: segLen * 1.08,
        sy: PLATE_H * 0.9,
        sz: w,
        col: i % 2 === 0 ? LEGO.warmWhite : LEGO.lightTan,
        rotY,
      })
      if (t < 0.24 || t > 0.76) {
        bricks.push({
          x: bx,
          y: BASE_TOP_Y + (y - BASE_TOP_Y) * 0.5,
          z: bz,
          sx: segLen * 0.9,
          sy: Math.max(0.022, y - BASE_TOP_Y),
          sz: w * 0.85,
          col: LEGO.lightGrey,
          rotY,
        })
      }
      for (const side of [-1, 1]) {
        const rx = bx - dirZ * side * (w * 0.46)
        const rz = bz + dirX * side * (w * 0.46)
        bricks.push({
          x: rx,
          y: y + PLATE_H * 1.32,
          z: rz,
          sx: segLen * 1.05,
          sy: 0.018,
          sz: 0.018,
          col: LEGO.white,
          rotY,
        })
        if (i % 2 === 0 || px === 2010) {
          bricks.push({
            x: rx,
            y: y + PLATE_H * 0.74,
            z: rz,
            sx: 0.02,
            sy: PLATE_H * 1.08,
            sz: 0.018,
            col: LEGO.white,
            rotY,
          })
        }
      }
    }
  }

  // =========================================================================
  // 6. Varied LEGO Botanical Foliage & 15 Signature Gold Ginkgo Trees!
  // =========================================================================
  for (let i = 0; i < ctx.trees.length; i++) {
    const t = ctx.trees[i]
    const baseY = TURF_TOP_Y + wetlandRise(t.x, t.z)
    const r = Math.max(0.078, Math.min(0.145, t.radius * 0.95))
    const seed = hash(i * 19.73 + t.x * 3.17 + t.z * 5.21)
    const isSignatureGinkgo = i < 15

    if (isSignatureGinkgo) {
      // FAMOUS CHONGQING UNIVERSITY GINKGO AVENUE: Radiant LEGO Yellow / Gold Layered Leaf Plates!
      const th = COURSE_H * 1.38
      bricks.push({
        x: t.x,
        y: baseY + th * 0.5,
        z: t.z,
        sx: PITCH * 0.42,
        sy: th,
        sz: PITCH * 0.42,
        col: LEGO.brown,
      })
      const a0 = seed * Math.PI * 2
      const ox = Math.cos(a0) * r * 0.36
      const oz = Math.sin(a0) * r * 0.36
      const cy = baseY + th
      bricks.push({
        x: t.x,
        y: cy + PLATE_H * 0.65,
        z: t.z,
        sx: r * 2.25,
        sy: PLATE_H * 1.24,
        sz: r * 2.0,
        col: LEGO.warmYellow,
        rotY: a0 * 0.5,
      })
      bricks.push({
        x: t.x + ox,
        y: cy + PLATE_H * 1.72,
        z: t.z + oz,
        sx: r * 1.68,
        sy: PLATE_H * 1.18,
        sz: r * 1.58,
        col: LEGO.ginkgoGold,
      })
      bricks.push({
        x: t.x - ox * 0.72,
        y: cy + PLATE_H * 2.42,
        z: t.z - oz * 0.72,
        sx: r * 1.22,
        sy: PLATE_H * 1.12,
        sz: r * 1.22,
        col: LEGO.ginkgoBright,
      })
      studs.push({
        x: t.x - ox * 0.72,
        y: cy + PLATE_H * 2.98 + STUD_H * 0.45,
        z: t.z - oz * 0.72,
        r: STUD_R * 0.84,
        h: STUD_H * 0.94,
        col: LEGO.ginkgoBright,
      })
      studs.push({
        x: t.x + ox * 0.85,
        y: cy + PLATE_H * 2.32 + STUD_H * 0.45,
        z: t.z + oz * 0.85,
        r: STUD_R * 0.8,
        h: STUD_H * 0.9,
        col: LEGO.ginkgoGold,
      })
      continue
    }

    const archetype = i % 7
    if (archetype <= 1) {
      // ARCHETYPE A: Tall Slender LEGO Stepped Pine / Cypress Stack
      const th = COURSE_H * 0.95
      bricks.push({
        x: t.x,
        y: baseY + th * 0.5,
        z: t.z,
        sx: PITCH * 0.36,
        sy: th,
        sz: PITCH * 0.36,
        col: LEGO.brown,
      })
      const pineTiers: [number, number, THREE.Color, number][] = [
        [r * 1.72, PLATE_H * 1.25, LEGO.darkGreen, 0],
        [r * 1.4, PLATE_H * 1.25, LEGO.classicGreen, Math.PI / 4],
        [r * 1.06, PLATE_H * 1.22, LEGO.darkGreen, 0],
        [r * 0.72, PLATE_H * 1.18, LEGO.classicGreen, Math.PI / 4],
      ]
      let cy = baseY + th
      for (const [w, h, c, rotY] of pineTiers) {
        bricks.push({ x: t.x, y: cy + h * 0.5, z: t.z, sx: w, sy: h * 0.93, sz: w, col: c, rotY })
        cy += h
      }
      studs.push({
        x: t.x,
        y: cy + STUD_H * 0.52,
        z: t.z,
        r: STUD_R * 0.72,
        h: STUD_H * 1.05,
        col: LEGO.brightGreen,
      })
    } else if (archetype <= 4) {
      // ARCHETYPE B: Asymmetric Multi-Tier LEGO Leaf-Plate Cluster
      const th = COURSE_H * 1.4
      bricks.push({
        x: t.x,
        y: baseY + th * 0.5,
        z: t.z,
        sx: PITCH * 0.44,
        sy: th,
        sz: PITCH * 0.44,
        col: LEGO.brown,
      })
      const cHi = seed > 0.48 ? LEGO.limeGreen : LEGO.brightGreen
      const a0 = seed * Math.PI * 2
      const ox = Math.cos(a0) * r * 0.4
      const oz = Math.sin(a0) * r * 0.4
      const cy = baseY + th
      bricks.push({
        x: t.x,
        y: cy + PLATE_H * 0.65,
        z: t.z,
        sx: r * 2.2,
        sy: PLATE_H * 1.22,
        sz: r * 1.92,
        col: LEGO.darkGreen,
        rotY: a0 * 0.5,
      })
      bricks.push({
        x: t.x + ox,
        y: cy + PLATE_H * 1.72,
        z: t.z + oz,
        sx: r * 1.62,
        sy: PLATE_H * 1.18,
        sz: r * 1.52,
        col: LEGO.classicGreen,
      })
      bricks.push({
        x: t.x - ox * 0.74,
        y: cy + PLATE_H * 2.42,
        z: t.z - oz * 0.74,
        sx: r * 1.2,
        sy: PLATE_H * 1.12,
        sz: r * 1.2,
        col: cHi,
      })
      studs.push({
        x: t.x + ox * 0.88,
        y: cy + PLATE_H * 2.34 + STUD_H * 0.45,
        z: t.z + oz * 0.88,
        r: STUD_R * 0.82,
        h: STUD_H * 0.9,
        col: LEGO.classicGreen,
      })
      studs.push({
        x: t.x - ox * 0.74,
        y: cy + PLATE_H * 2.98 + STUD_H * 0.45,
        z: t.z - oz * 0.74,
        r: STUD_R * 0.82,
        h: STUD_H * 0.9,
        col: cHi,
      })
    } else {
      // ARCHETYPE C: Compact Layered Round-Crown Ornamental LEGO Tree
      const th = COURSE_H * 1.12
      bricks.push({
        x: t.x,
        y: baseY + th * 0.5,
        z: t.z,
        sx: PITCH * 0.4,
        sy: th,
        sz: PITCH * 0.4,
        col: LEGO.darkBrown,
      })
      const cy = baseY + th
      const mainC = seed > 0.45 ? LEGO.brightGreen : LEGO.classicGreen
      bricks.push({
        x: t.x,
        y: cy + PLATE_H * 0.88,
        z: t.z,
        sx: r * 1.82,
        sy: PLATE_H * 1.65,
        sz: r * 1.82,
        col: mainC,
      })
      bricks.push({
        x: t.x,
        y: cy + PLATE_H * 2.1,
        z: t.z,
        sx: r * 1.2,
        sy: PLATE_H * 1.15,
        sz: r * 1.2,
        col: LEGO.limeGreen,
        rotY: Math.PI / 4,
      })
      studs.push({
        x: t.x,
        y: cy + PLATE_H * 2.7 + STUD_H * 0.45,
        z: t.z,
        r: STUD_R * 0.84,
        h: STUD_H,
        col: LEGO.limeGreen,
      })
    }
  }

  // Shrubs & Colorful 1x1 Round LEGO Flower Studs!
  for (let i = 0; i < ctx.shrubs.length; i++) {
    const sh = ctx.shrubs[i]
    const baseY = TURF_TOP_Y + wetlandRise(sh.x, sh.z)
    const r = Math.max(0.056, Math.min(0.095, sh.radius * 1.15))
    const seed = hash(i * 23.11 + sh.x * 7.3)
    const bushCol = seed < 0.34 ? LEGO.darkGreen : seed < 0.7 ? LEGO.classicGreen : LEGO.brightGreen
    bricks.push({
      x: sh.x,
      y: baseY + PLATE_H * 0.66,
      z: sh.z,
      sx: r * 1.38,
      sy: PLATE_H * 1.24,
      sz: r * 1.38,
      col: bushCol,
    })
    const isLibNorth = Math.hypot(sh.x - libFlowerCenter.x, sh.z - libFlowerCenter.z) < 0.55
    const hasFlower = isLibNorth || i % 2 === 0
    studs.push({
      x: sh.x,
      y: baseY + PLATE_H * 1.3 + STUD_H * 0.48,
      z: sh.z,
      r: hasFlower ? STUD_R * 0.88 : STUD_R * 0.76,
      h: hasFlower ? STUD_H * 1.08 : STUD_H * 0.88,
      col: hasFlower ? flowerPalette[i % flowerPalette.length] : LEGO.limeGreen,
    })
  }

  // =========================================================================
  // 7. Double-Stepped Glossy Black Collector's Base & Beveled Border Tiles
  // =========================================================================
  const CENTER_X = -1.1
  const CENTER_Z = 1.35

  function makePlinthTier(
    scale: number,
    depthVal: number,
    bevel: number,
    yTranslate: number,
    hex: string,
    rough: number,
  ) {
    const scaled = scalePoly(huxiPerimeter, CENTER_X, CENTER_Z, scale)
    const shape = new THREE.Shape(scaled.map(([x, z]) => new THREE.Vector2(x, -z)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depthVal,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 1.25,
      bevelSegments: 2,
    })
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, yTranslate, 0)
    const mat = new THREE.MeshStandardMaterial({
      color: col(hex),
      roughness: rough,
      metalness: 0.1,
    })
    ctx.lamplight.installBrickBuild(mat)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // Lower wide collector foot: y = -0.58..-0.28
  makePlinthTier(1.046, 0.276, 0.012, -0.568, '#101318', 0.19)
  // Upper sleek collector deck: y = -0.28..-0.02 (strictly below water tiles at +0.016!)
  makePlinthTier(1.022, 0.24, 0.01, -0.27, '#161B23', 0.22)

  // Double-row glossy black LEGO Architecture beveled border tiles hugging huxiPerimeter
  for (const [ringScale, tileY, tileH, tileW] of [
    [1.012, 0.028, 0.068, PITCH * 0.96],
    [1.033, -0.012, 0.044, PITCH * 0.84],
  ] as const) {
    const rimPts = scalePoly(huxiPerimeter, CENTER_X, CENTER_Z, ringScale)
    for (let i = 0; i < rimPts.length; i++) {
      const a = rimPts[i]
      const b = rimPts[(i + 1) % rimPts.length]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const dir = Math.atan2(b[1] - a[1], b[0] - a[0])
      const steps = Math.max(1, Math.round(len / (PITCH * 1.48)))
      const segLen = len / steps
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps
        tiles.push({
          x: a[0] + (b[0] - a[0]) * t,
          y: tileY,
          z: a[1] + (b[1] - a[1]) * t,
          sx: segLen * 0.94,
          sy: tileH,
          sz: tileW,
          col: (i + s) % 2 === 0 ? LEGO.black : LEGO.blackRim,
          rotY: -dir,
        })
      }
    }
  }

  // =========================================================================
  // 8. 35°-Tilted High-Contrast Printed LEGO Architecture Nameplate (NE Bezel!)
  // =========================================================================
  {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 224
    const c2d = canvas.getContext('2d')!

    // Glossy jet-black LEGO Architecture printed tile surface
    c2d.fillStyle = '#0B0E13'
    c2d.fillRect(0, 0, 1024, 224)

    // Crisp silver-white museum double border frame
    c2d.strokeStyle = '#ECF0F6'
    c2d.lineWidth = 4
    c2d.strokeRect(16, 16, 992, 192)
    c2d.strokeStyle = 'rgba(236, 240, 246, 0.36)'
    c2d.lineWidth = 2
    c2d.strokeRect(26, 26, 972, 172)

    // Iconic LEGO Architecture crisp white sans-serif title
    c2d.textAlign = 'center'
    c2d.textBaseline = 'middle'
    c2d.fillStyle = '#FFFFFF'
    c2d.font = '700 58px "Inter", "Helvetica Neue", Arial, sans-serif'
    c2d.fillText('CHONGQING UNIVERSITY · HUXI', 512, 96, 930)

    // Refined collector's edition sub-caption
    c2d.fillStyle = '#CBD3DF'
    c2d.font = '600 26px "Inter", "Helvetica Neue", Arial, sans-serif'
    c2d.fillText('ARCHITECTURE COLLECTOR EDITION  ·  重庆大学虎溪校区 · 1929', 512, 162, 890)

    const nameplateTex = new THREE.CanvasTexture(canvas)
    nameplateTex.colorSpace = THREE.SRGBColorSpace
    nameplateTex.anisotropy = 8
    textures.push(nameplateTex)

    // Mounted flush on the NORTHEAST foreground bezel (east of North Gate, in front of East Track,
    // 100% clear of bottom view-switch bar, left folio panel, eastGate pin, and top style dock!).
    // With rotation.y = Math.PI: local +X maps to world -X (left-to-right on NE camera screen!),
    // and local +Z faces world -Z toward the NE hero camera!
    const plaqueGroup = new THREE.Group()
    plaqueGroup.name = 'huxi-lego-nameplate'
    const px = 2.05
    const pz = -4.74
    const pRotY = Math.PI
    plaqueGroup.position.set(px, PLINTH_TOP_Y - 0.04, pz)
    plaqueGroup.rotation.y = pRotY

    const blackMountMat = new THREE.MeshStandardMaterial({
      color: col('#11151B'),
      roughness: 0.2,
      metalness: 0.12,
    })
    const frontFaceMat = new THREE.MeshStandardMaterial({
      map: nameplateTex,
      roughness: 0.18,
      metalness: 0.06,
      emissive: col('#FFFFFF'),
      emissiveMap: nameplateTex,
      emissiveIntensity: 0.14, // Stays crisp & readable in Chongqing Twilight!
    })
    ctx.lamplight.installBrickBuild(blackMountMat)
    ctx.lamplight.installBrickBuild(frontFaceMat)

    // Sturdy glossy black collector cradle fused cleanly down to the lower plinth foot (y = -0.58)
    const mount = new THREE.InstancedMesh(new THREE.BoxGeometry(), blackMountMat, 2)
    const transform = new THREE.Object3D()
    transform.position.set(0, -0.25, -0.24)
    transform.scale.set(2.82, 0.54, 0.72)
    transform.updateMatrix()
    mount.setMatrixAt(0, transform.matrix)
    // Keep each original local Y axis for the animated brick landing wave.
    const tiltX = -(Math.PI / 2 - (35 * Math.PI) / 180)
    transform.position.set(0, 0.055, 0.04)
    transform.rotation.x = tiltX
    transform.scale.set(2.64, 0.54, 0.082)
    transform.updateMatrix()
    mount.setMatrixAt(1, transform.matrix)
    mount.castShadow = mount.receiveShadow = true
    plaqueGroup.add(mount)

    const tilePrint = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.52), frontFaceMat)
    tilePrint.position.set(0, 0.055, 0.04)
    tilePrint.rotation.x = tiltX
    tilePrint.translateZ(0.043)
    tilePrint.receiveShadow = true
    tilePrint.name = 'collector-inscription'
    plaqueGroup.add(tilePrint)

    // 2 glossy black LEGO corner anchor studs batched into shared studMesh (0 extra draw calls!)
    for (const lx of [-1.34, 1.34]) {
      const lz = -0.22
      studs.push({
        x: px + lx * Math.cos(pRotY) + lz * Math.sin(pRotY),
        y: PLINTH_TOP_Y - 0.02 + STUD_H * 0.55,
        z: pz - lx * Math.sin(pRotY) + lz * Math.cos(pRotY),
        r: STUD_R * 0.92,
        h: STUD_H * 1.15,
        col: LEGO.blackRim,
      })
    }

    group.add(plaqueGroup)
  }

  // =========================================================================
  // 9. Commit Ultra-Lean Batched InstancedMeshes (~11 Draw Calls Total!)
  // =========================================================================
  const mat4 = new THREE.Matrix4()
  const quat = new THREE.Quaternion()
  const yAxis = new THREE.Vector3(0, 1, 0)
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()

  // Shared glossy ABS LEGO brick material (with build-up wave!)
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.04,
  })
  ctx.lamplight.installBrickBuild(brickMat)

  // Dedicated recessed window / twilight-glow brick material
  const litDayBase = new THREE.Color(0xffffff)
  const litTwilightBase = new THREE.Color(0xffe1a8)
  const litWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.12,
    emissive: col('#FFBE5C'),
    emissiveIntensity: 0,
  })
  ctx.lamplight.installBrickBuild(litWindowMat)

  // Smooth glossy LEGO tile material (roads, plazas, sports, border rim)
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.06,
  })
  ctx.lamplight.installBrickBuild(tileMat)

  // Sparkling glossy translucent cyan/azure 1x1 LEGO water tile material
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.07,
    metalness: 0.16,
    transparent: true,
    opacity: 0.85,
  })
  ctx.lamplight.installBrickBuild(waterMat)

  function commitBoxBatch(
    items: BrickSpec[],
    material: THREE.Material,
    castShadow: boolean,
  ) {
    if (!items.length) return
    const geo = new THREE.BoxGeometry(1, 1, 1)
    const mesh = new THREE.InstancedMesh(geo, material, items.length)
    for (let i = 0; i < items.length; i++) {
      const b = items[i]
      if (b.rotY) quat.setFromAxisAngle(yAxis, b.rotY)
      else quat.identity()
      mesh.setMatrixAt(i, mat4.compose(pos.set(b.x, b.y, b.z), quat, scl.set(b.sx, b.sy, b.sz)))
      mesh.setColorAt(i, b.col)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    if (castShadow) mesh.customDepthMaterial = ctx.shadowDepth
    mesh.computeBoundingSphere()
    group.add(mesh)
  }

  // Batch 1: Opaque ABS LEGO bricks
  commitBoxBatch(bricks, brickMat, true)
  // Batch 2: Recessed dark-trans-blue / twilight-glowing window bricks
  commitBoxBatch(litBricks, litWindowMat, true)

  // Batch 3: Real 3D cylindrical LEGO studs (roofs, turf, flowers, track ticks, trees, finials)
  if (studs.length > 0) {
    const studGeo = new THREE.CylinderGeometry(1, 1, 1, 10)
    const studMesh = new THREE.InstancedMesh(studGeo, brickMat, studs.length)
    for (let i = 0; i < studs.length; i++) {
      const s = studs[i]
      studMesh.setMatrixAt(i, mat4.compose(pos.set(s.x, s.y, s.z), quat.identity(), scl.set(s.r, s.h, s.r)))
      studMesh.setColorAt(i, s.col)
    }
    studMesh.instanceMatrix.needsUpdate = true
    if (studMesh.instanceColor) studMesh.instanceColor.needsUpdate = true
    studMesh.castShadow = false
    studMesh.receiveShadow = true
    studMesh.computeBoundingSphere()
    group.add(studMesh)
  }

  // Batch 4: Watertight 3D LEGO roof slope wedges
  if (slopes.length > 0) {
    const slopeGeo = createSlopeGeometry()
    const slopeMesh = new THREE.InstancedMesh(slopeGeo, brickMat, slopes.length)
    for (let i = 0; i < slopes.length; i++) {
      const s = slopes[i]
      quat.setFromAxisAngle(yAxis, s.rotY)
      slopeMesh.setMatrixAt(i, mat4.compose(pos.set(s.x, s.y, s.z), quat, scl.set(s.sx, s.sy, s.sz)))
      slopeMesh.setColorAt(i, s.col)
    }
    slopeMesh.instanceMatrix.needsUpdate = true
    if (slopeMesh.instanceColor) slopeMesh.instanceColor.needsUpdate = true
    slopeMesh.castShadow = true
    slopeMesh.receiveShadow = true
    slopeMesh.customDepthMaterial = ctx.shadowDepth
    slopeMesh.computeBoundingSphere()
    group.add(slopeMesh)
  }

  // Batch 5: Glossy smooth LEGO tiles (roads, plazas, sports, border rim)
  commitBoxBatch(tiles, tileMat, false)
  // Batch 6: Sparkling translucent cyan/azure 1x1 LEGO water tiles
  commitBoxBatch(waterTiles, waterMat, false)

  // Count draw calls dynamically (all meshes inside group)
  let drawCalls = 0
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) drawCalls++
  })

  // Keep twilight window glow silky smooth with zero per-frame allocations
  let lastMood = -1
  function update(_time: number, mood: number) {
    if (Math.abs(mood - lastMood) < 1e-4) return
    lastMood = mood
    litWindowMat.emissiveIntensity = mood * 1.4
    litWindowMat.color.lerpColors(litDayBase, litTwilightBase, mood * 0.72)
    waterMat.opacity = 0.85 - mood * 0.08
  }

  return {
    group,
    update,
    textures,
    stats: {
      bricks: bricks.length + litBricks.length,
      slopes: slopes.length,
      tiles: tiles.length,
      waterTiles: waterTiles.length,
      studs: studs.length,
      roofStuds,
      groundStuds,
      drawCalls,
    },
  }
}
