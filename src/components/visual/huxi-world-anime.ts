// TRUE Makoto Shinkai / Studio Ghibli Cel-Shaded Anime World for CQU Huxi.
// Exclusive owner: huxi-anime-sculptor.
import * as THREE from 'three'
import {
  buildHuxiArchOutlines,
  hash,
  makeSoftBeamMaterial,
  type HuxiWorldContext,
  type HuxiWorldHandle,
} from './huxi-world-shared'
import { huxiJinLake, huxiLake, huxiPerimeter, huxiRiver } from './huxi-world-contours'
import { bridgePixels, landmarks, mapPoint } from './huxi-layout'
import { gatePixels } from './huxi-gate-survey'
import { distanceToLine, insidePolygon } from './huxi-clearance'
import { wetlandRise } from './huxi-zones-south'

const TAU = Math.PI * 2

// Hero camera in overview sits NE (+X, +Y, -Z) looking SW (-X, +Z).
// Forward ray used to sort cloud lobes cleanly back-to-front.
const HERO_CAM_FWD = new THREE.Vector3(-0.461, -0.608, 0.646)

// Huxi's directional sun shines from upper NW (-5.5, 14.0, -5.44) toward (-1.3, 0, 1.56).
const SUN_DIR_DAY = new THREE.Vector3(-4.2, 14.0, -7.0).normalize()
const SUN_DIR_TWILIGHT = new THREE.Vector3(-6.4, 8.6, -7.2).normalize()
const BEAM_AXIS = new THREE.Vector3(-4.6, 12.2, -7.2).normalize()

interface CloudLobeSpec {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  coreX: number
  coreY: number
  coreZ: number
  heightNorm: number
  rimBoost: number
  ao: number
  towerIdx: number
  flatBottom: number
  detail: 1 | 2
  seed: number
}

/** Smooth 3D harmonic displacement so every cumulus lobe reads as hand-sculpted gouache, never a smooth ball. */
function displaceCloudVertex(
  vx: number,
  vy: number,
  vz: number,
  seed: number,
  flatBottom: number,
  out: THREE.Vector3,
) {
  const s1 = Math.sin(vx * 3.1 + seed * 6.3) * Math.cos(vy * 2.9 - seed * 4.1) * Math.sin(vz * 3.3 + seed * 2.7)
  const s2 = Math.sin((vx + vz) * 5.2 + seed * 11.4) * Math.cos((vy - vx) * 4.7 + seed * 8.1)
  const s3 = Math.cos(vx * 7.4 - vz * 6.8 + seed * 5.5) * Math.sin(vy * 6.5 + seed * 3.2)
  const disp = 1.0 + s1 * 0.17 + s2 * 0.085 + s3 * 0.038
  let x = vx * disp
  let y = vy * disp
  let z = vz * disp
  if (y < 0 && flatBottom < 1.0) {
    // Authentic flat meteorological condensation base on horizon shelf & anvil undersides.
    const t = Math.min(1, -y)
    y *= THREE.MathUtils.lerp(1.0, flatBottom, t * t)
  } else if (y > 0) {
    // Slightly dome/billow the sunlit crown crest.
    y *= 1.0 + 0.07 * y
  }
  out.set(x, y, z)
}

/** Build ~280 sculpted organic cumulus lobes across 3 towering Shinkai anvil castles + horizon cloud shelf. */
function buildShinkaiCloudGeometry(): { geometry: THREE.BufferGeometry; lobeCount: number; turretCount: number } {
  const lobes: CloudLobeSpec[] = []
  let turretCount = 0
  let seedCursor = 17.3

  const nextRand = () => {
    seedCursor += 1.713
    return hash(seedCursor)
  }

  // Helper to sculpt one hierarchical cumulonimbus anvil castle (base shelf -> trunk -> shoulders -> flaring anvil -> crisp cauliflower turrets).
  function addCumulonimbusCastle(opts: {
    cx: number
    cz: number
    baseY: number
    peakY: number
    widthX: number
    depthZ: number
    anvilSpread: number
    anvilLeanX: number
    anvilLeanZ: number
    towerIdx: number
    trunkRings: number
    turrets: number
  }) {
    const {
      cx,
      cz,
      baseY,
      peakY,
      widthX,
      depthZ,
      anvilSpread,
      anvilLeanX,
      anvilLeanZ,
      towerIdx,
      trunkRings,
      turrets,
    } = opts
    const totalH = peakY - baseY
    const coreY = baseY + totalH * 0.36

    // 1. Flat-bottomed horizon cloud shelf (wide luminous foundation).
    const shelfCount = 11
    for (let i = 0; i < shelfCount; i++) {
      const a = (i / shelfCount) * TAU + nextRand() * 0.35
      const ringR = 0.45 + nextRand() * 0.58
      const lx = cx + Math.cos(a) * widthX * ringR
      const lz = cz + Math.sin(a) * depthZ * ringR
      const ly = baseY + totalH * (0.04 + nextRand() * 0.09)
      const rad = 0.62 + nextRand() * 0.36
      lobes.push({
        x: lx,
        y: ly,
        z: lz,
        rx: rad * (1.28 + nextRand() * 0.25),
        ry: rad * (0.56 + nextRand() * 0.16),
        rz: rad * (1.15 + nextRand() * 0.22),
        coreX: cx,
        coreY: baseY + totalH * 0.22,
        coreZ: cz,
        heightNorm: THREE.MathUtils.clamp((ly - baseY) / totalH, 0.02, 0.24),
        rimBoost: 0.15,
        ao: 0.62 + nextRand() * 0.15,
        towerIdx,
        flatBottom: 0.26,
        detail: 2,
        seed: nextRand() * 100,
      })
    }

    // 2. Convective rising trunk & billowing stepped shoulders.
    for (let ring = 0; ring < trunkRings; ring++) {
      const hFrac = 0.20 + (ring / Math.max(1, trunkRings - 1)) * 0.46
      const taper = THREE.MathUtils.lerp(0.88, 0.58, ring / Math.max(1, trunkRings))
      const n = ring === 0 ? 9 : 7
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.52 + (nextRand() - 0.5) * 0.32
        const r = (0.34 + nextRand() * 0.46) * taper
        const lx = cx + Math.cos(a) * widthX * r + anvilLeanX * hFrac * 0.45
        const lz = cz + Math.sin(a) * depthZ * r + anvilLeanZ * hFrac * 0.45
        const ly = baseY + totalH * (hFrac + (nextRand() - 0.5) * 0.08)
        const rad = (0.56 + nextRand() * 0.32) * (1.0 - hFrac * 0.16)
        lobes.push({
          x: lx,
          y: ly,
          z: lz,
          rx: rad * (1.05 + nextRand() * 0.2),
          ry: rad * (0.94 + nextRand() * 0.22),
          rz: rad * (1.02 + nextRand() * 0.2),
          coreX: cx + anvilLeanX * hFrac * 0.3,
          coreY,
          coreZ: cz + anvilLeanZ * hFrac * 0.3,
          heightNorm: THREE.MathUtils.clamp((ly - baseY) / totalH, 0.18, 0.78),
          rimBoost: 0.38 + hFrac * 0.32,
          ao: 0.74 + hFrac * 0.22,
          towerIdx,
          flatBottom: 0.65,
          detail: 2,
          seed: nextRand() * 100,
        })
      }
      // Central solid core billow so no daylight leaks through trunk seams.
      lobes.push({
        x: cx + anvilLeanX * hFrac * 0.35,
        y: baseY + totalH * hFrac,
        z: cz + anvilLeanZ * hFrac * 0.35,
        rx: widthX * 0.46 * taper,
        ry: totalH * 0.18,
        rz: depthZ * 0.46 * taper,
        coreX: cx,
        coreY,
        coreZ: cz,
        heightNorm: hFrac,
        rimBoost: 0.25,
        ao: 0.58,
        towerIdx,
        flatBottom: 0.85,
        detail: 1,
        seed: nextRand() * 100,
      })
    }

    // 3. Flaring monumental anvil crown & summit domes (signature Makoto Shinkai silhouette!).
    const anvilX = cx + anvilLeanX
    const anvilZ = cz + anvilLeanZ
    const anvilY = baseY + totalH * 0.78
    const anvilCount = 13
    for (let i = 0; i < anvilCount; i++) {
      const a = (i / anvilCount) * TAU + nextRand() * 0.25
      const ringR = i < 4 ? 0.28 + nextRand() * 0.25 : 0.65 + nextRand() * 0.42
      const lx = anvilX + Math.cos(a) * widthX * anvilSpread * ringR
      const lz = anvilZ + Math.sin(a) * depthZ * anvilSpread * ringR
      const ly = anvilY + (i < 4 ? totalH * (0.14 + nextRand() * 0.10) : totalH * (nextRand() - 0.25) * 0.14)
      const rad = (i < 4 ? 0.66 : 0.52) + nextRand() * 0.26
      lobes.push({
        x: lx,
        y: ly,
        z: lz,
        rx: rad * (1.18 + nextRand() * 0.22),
        ry: rad * (i < 4 ? 1.02 : 0.72 + nextRand() * 0.2),
        rz: rad * (1.12 + nextRand() * 0.2),
        coreX: anvilX,
        coreY: baseY + totalH * 0.55,
        coreZ: anvilZ,
        heightNorm: THREE.MathUtils.clamp((ly - baseY) / totalH, 0.68, 1.0),
        rimBoost: 0.78 + nextRand() * 0.22,
        ao: 0.88 + nextRand() * 0.12,
        towerIdx,
        flatBottom: i < 4 ? 0.82 : 0.38,
        detail: 2,
        seed: nextRand() * 100,
      })
    }

    // 4. Crisp tiny cauliflower edge turrets dotting the sunlit crown, anvil overhang & silhouette shoulders.
    for (let i = 0; i < turrets; i++) {
      const tier = i / turrets
      const a = hash(i * 19.7 + towerIdx * 71.3) * TAU
      let lx: number
      let ly: number
      let lz: number
      let rad: number
      if (tier < 0.56) {
        // Summit & anvil rim cauliflower crests!
        const r = 0.42 + nextRand() * 0.74
        lx = anvilX + Math.cos(a) * widthX * anvilSpread * r
        lz = anvilZ + Math.sin(a) * depthZ * anvilSpread * r
        ly = anvilY + totalH * (0.04 + nextRand() * 0.22)
        rad = 0.22 + nextRand() * 0.20
      } else {
        // Convective shoulder cauliflower puffs!
        const hFrac = 0.28 + nextRand() * 0.46
        const r = 0.58 + nextRand() * 0.40
        lx = cx + Math.cos(a) * widthX * r + anvilLeanX * hFrac * 0.5
        lz = cz + Math.sin(a) * depthZ * r + anvilLeanZ * hFrac * 0.5
        ly = baseY + totalH * hFrac
        rad = 0.20 + nextRand() * 0.18
      }
      lobes.push({
        x: lx,
        y: ly,
        z: lz,
        rx: rad * (1.0 + nextRand() * 0.22),
        ry: rad * (0.95 + nextRand() * 0.25),
        rz: rad * (1.0 + nextRand() * 0.22),
        coreX: anvilX,
        coreY: baseY + totalH * 0.48,
        coreZ: anvilZ,
        heightNorm: THREE.MathUtils.clamp((ly - baseY) / totalH, 0.28, 1.0),
        rimBoost: 0.92,
        ao: 0.95,
        towerIdx,
        flatBottom: 0.85,
        detail: 1,
        seed: nextRand() * 100,
      })
      turretCount++
    }
  }

  // TOWER 1 — Hero East-South Cumulonimbus Anvil (Upper-Left Skyline behind Red-Brick Library / Yun Lake)
  addCumulonimbusCastle({
    cx: 1.85,
    cz: 9.55,
    baseY: -0.55,
    peakY: 4.55,
    widthX: 2.35,
    depthZ: 1.55,
    anvilSpread: 1.18,
    anvilLeanX: -0.25,
    anvilLeanZ: 0.35,
    towerIdx: 0,
    trunkRings: 3,
    turrets: 28,
  })

  // TOWER 2 — Grand Central-South Cloud Cathedral (Center-Top Skyline behind Lanyuan / Heyuan)
  addCumulonimbusCastle({
    cx: -2.85,
    cz: 9.65,
    baseY: -0.68,
    peakY: 3.25,
    widthX: 2.45,
    depthZ: 1.45,
    anvilSpread: 1.15,
    anvilLeanX: 0.18,
    anvilLeanZ: 0.30,
    towerIdx: 1,
    trunkRings: 3,
    turrets: 26,
  })

  // TOWER 3 — Towering West Cumulonimbus Anvil Castle (Upper-Right Skyline behind Songyuan / Engineering Lab)
  addCumulonimbusCastle({
    cx: -10.35,
    cz: 2.25,
    baseY: -0.42,
    peakY: 4.35,
    widthX: 1.55,
    depthZ: 2.35,
    anvilSpread: 1.18,
    anvilLeanX: -0.35,
    anvilLeanZ: -0.15,
    towerIdx: 2,
    trunkRings: 3,
    turrets: 28,
  })

  // BRIDGING HORIZON CLOUD SHELF & SW/SE BILLOWING BANKS (sweeps continuously along South & West skyline)
  const shelfAnchors: readonly [x: number, z: number, baseY: number, height: number, rx: number, rz: number, towerIdx: number][] = [
    // Far SE flank easing off left skyline
    [4.45, 8.85, -0.45, 2.35, 1.35, 0.95, 0],
    [3.35, 9.25, -0.50, 2.85, 1.25, 0.95, 0],
    // Bridge between Tower 1 & Tower 2
    [-0.50, 9.75, -0.62, 2.55, 1.45, 1.05, 1],
    // Center-right cumulus ridge behind Heyuan & SW Track linking South to West
    [-5.45, 9.55, -0.78, 2.25, 1.45, 1.05, 1],
    [-7.35, 9.05, -0.78, 2.15, 1.38, 1.10, 2],
    [-9.25, 7.65, -0.68, 2.45, 1.25, 1.28, 2],
    [-9.95, 5.45, -0.55, 2.95, 1.28, 1.48, 2],
    // West-NW flanking cumulus shoulder easing off right skyline
    [-10.55, -0.95, -0.28, 2.85, 1.18, 1.45, 2],
    [-10.45, -2.85, -0.20, 2.15, 1.05, 1.25, 2],
  ]

  for (const [ax, az, bY, h, rx, rz, tIdx] of shelfAnchors) {
    // Lower flat-bottomed horizon bank (3 overlapping shelf lobes)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + nextRand() * 0.8
      const lx = ax + Math.cos(a) * rx * 0.42
      const lz = az + Math.sin(a) * rz * 0.42
      const ly = bY + h * (0.12 + nextRand() * 0.18)
      lobes.push({
        x: lx,
        y: ly,
        z: lz,
        rx: rx * (0.68 + nextRand() * 0.22),
        ry: h * (0.28 + nextRand() * 0.10),
        rz: rz * (0.68 + nextRand() * 0.22),
        coreX: ax,
        coreY: bY + h * 0.32,
        coreZ: az,
        heightNorm: 0.14 + nextRand() * 0.14,
        rimBoost: 0.22,
        ao: 0.66 + nextRand() * 0.12,
        towerIdx: tIdx,
        flatBottom: 0.24,
        detail: 2,
        seed: nextRand() * 100,
      })
    }
    // Upper billowing mid-ridge puffs (2 lobes)
    for (let k = 0; k < 2; k++) {
      const lx = ax + (nextRand() - 0.5) * rx * 0.72
      const lz = az + (nextRand() - 0.5) * rz * 0.72
      const ly = bY + h * (0.55 + nextRand() * 0.32)
      const r = 0.50 + nextRand() * 0.26
      lobes.push({
        x: lx,
        y: ly,
        z: lz,
        rx: r * 1.15,
        ry: r * 0.88,
        rz: r * 1.12,
        coreX: ax,
        coreY: bY + h * 0.35,
        coreZ: az,
        heightNorm: 0.56 + nextRand() * 0.34,
        rimBoost: 0.68,
        ao: 0.86,
        towerIdx: tIdx,
        flatBottom: 0.52,
        detail: 2,
        seed: nextRand() * 100,
      })
    }
    // Crisp cauliflower ridge turret
    lobes.push({
      x: ax + (nextRand() - 0.5) * rx * 0.65,
      y: bY + h * (0.86 + nextRand() * 0.14),
      z: az + (nextRand() - 0.5) * rz * 0.65,
      rx: 0.26 + nextRand() * 0.14,
      ry: 0.24 + nextRand() * 0.14,
      rz: 0.26 + nextRand() * 0.14,
      coreX: ax,
      coreY: bY + h * 0.4,
      coreZ: az,
      heightNorm: 0.92,
      rimBoost: 0.90,
      ao: 0.94,
      towerIdx: tIdx,
      flatBottom: 0.85,
      detail: 1,
      seed: nextRand() * 100,
    })
    turretCount++
  }

  // Sort lobes back-to-front along the hero camera ray so atmospheric horizon skirts layer cleanly.
  lobes.sort((a, b) => {
    const da = a.x * HERO_CAM_FWD.x + a.y * HERO_CAM_FWD.y + a.z * HERO_CAM_FWD.z
    const db = b.x * HERO_CAM_FWD.x + b.y * HERO_CAM_FWD.y + b.z * HERO_CAM_FWD.z
    return db - da
  })

  // Template icosahedra (non-indexed equilateral meshes — zero polar pinching!).
  const tpl1 = new THREE.IcosahedronGeometry(1, 1)
  const tpl2 = new THREE.IcosahedronGeometry(1, 2)
  const vCount1 = tpl1.attributes.position.count
  const vCount2 = tpl2.attributes.position.count

  let totalVerts = 0
  for (let i = 0; i < lobes.length; i++) {
    totalVerts += lobes[i].detail === 2 ? vCount2 : vCount1
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const macroNormals = new Float32Array(totalVerts * 3)
  const cloudData = new Float32Array(totalVerts * 4)

  const work1 = tpl1.clone()
  const work2 = tpl2.clone()
  const tmpV = new THREE.Vector3()
  const tmpM = new THREE.Vector3()
  let cursor = 0

  for (let i = 0; i < lobes.length; i++) {
    const lobe = lobes[i]
    const src = lobe.detail === 2 ? tpl2 : tpl1
    const dst = lobe.detail === 2 ? work2 : work1
    const srcPos = src.attributes.position
    const dstPos = dst.attributes.position
    const count = srcPos.count

    for (let v = 0; v < count; v++) {
      displaceCloudVertex(
        srcPos.getX(v),
        srcPos.getY(v),
        srcPos.getZ(v),
        lobe.seed,
        lobe.flatBottom,
        tmpV,
      )
      dstPos.setXYZ(v, tmpV.x * lobe.rx, tmpV.y * lobe.ry, tmpV.z * lobe.rz)
    }
    dst.computeVertexNormals()
    const dstNorm = dst.attributes.normal

    for (let v = 0; v < count; v++) {
      const wx = dstPos.getX(v) + lobe.x
      const wy = dstPos.getY(v) + lobe.y
      const wz = dstPos.getZ(v) + lobe.z
      const p3 = cursor * 3
      const p4 = cursor * 4

      positions[p3] = wx
      positions[p3 + 1] = wy
      positions[p3 + 2] = wz

      normals[p3] = dstNorm.getX(v)
      normals[p3 + 1] = dstNorm.getY(v)
      normals[p3 + 2] = dstNorm.getZ(v)

      // Tower-wide macro dome normal unifies individual puffs into one monumental Shinkai cloud sculpture!
      tmpM.set(wx - lobe.coreX, (wy - lobe.coreY) * 1.15 + 0.16, wz - lobe.coreZ).normalize()
      macroNormals[p3] = tmpM.x
      macroNormals[p3 + 1] = tmpM.y
      macroNormals[p3 + 2] = tmpM.z

      // Smooth vertex-level heightNorm so atmospheric horizon base fade has zero per-lobe seams.
      const vertH = THREE.MathUtils.clamp(lobe.heightNorm + (dstPos.getY(v) / Math.max(lobe.ry, 0.25)) * 0.12, 0.0, 1.0)
      cloudData[p4] = vertH
      cloudData[p4 + 1] = lobe.rimBoost
      cloudData[p4 + 2] = lobe.towerIdx
      cloudData[p4 + 3] = lobe.ao
      cursor++
    }
  }

  tpl1.dispose()
  tpl2.dispose()
  work1.dispose()
  work2.dispose()

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('aMacroNormal', new THREE.BufferAttribute(macroNormals, 3))
  geometry.setAttribute('aCloudData', new THREE.BufferAttribute(cloudData, 4))
  geometry.computeBoundingSphere()
  return { geometry, lobeCount: lobes.length, turretCount }
}

/** Custom 3-Band Painterly Makoto Shinkai Cel-Shaded Cloud ShaderMaterial (Day <-> Kataware-doki Twilight). */
function makeShinkaiCloudMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uSunDir: { value: SUN_DIR_DAY.clone() },
      // Band 1: Blazing silver-lining sunlit rim crest
      uRimDay: { value: new THREE.Color('#FFFFFF') },
      uRimDusk: { value: new THREE.Color('#FFD7A8') },
      // Band 2: Warm sunlit mid-lit cloud body
      uMidDay: { value: new THREE.Color('#FFF7EE') },
      uMidDusk: { value: new THREE.Color('#FF8F72') },
      // Band 3: Painterly cerulean-periwinkle / violet-plum shadow cavities
      uShadowDay: { value: new THREE.Color('#72A4E8') },
      uShadowDusk: { value: new THREE.Color('#6E427A') },
      // Deepest cavity gouache undertone
      uDeepDay: { value: new THREE.Color('#4F82D6') },
      uDeepDusk: { value: new THREE.Color('#47255B') },
      // Atmospheric horizon blend tint matching theme.css anime sky
      uHorizonDay: { value: new THREE.Color('#D4ECFF') },
      uHorizonDusk: { value: new THREE.Color('#7D3E60') },
    },
    vertexShader: `
      attribute vec3 aMacroNormal;
      attribute vec4 aCloudData;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vLobeNorm;
      varying vec3 vMacroNorm;
      varying vec4 vCloudData;
      varying vec3 vViewDir;

      void main() {
        float towerIdx = aCloudData.z;
        float hNorm = aCloudData.x;
        // Gentle majestic wind drift & slow convective thermal breathing (zero CPU cost).
        float phase = towerIdx * 2.15;
        float drift = sin(uTime * 0.16 + phase) * 0.22;
        float heave = cos(uTime * 0.24 + phase * 1.3) * 0.055 * smoothstep(0.15, 0.9, hNorm);
        vec3 pos = position + vec3(drift * 0.72, heave, -drift * 0.52);

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vLobeNorm = normalize(mat3(modelMatrix) * normal);
        vMacroNorm = normalize(mat3(modelMatrix) * aMacroNormal);
        vCloudData = aCloudData;

        vec4 mvPos = viewMatrix * wp;
        // View direction in world space (exact for Orthographic & Perspective).
        vViewDir = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDusk;
      uniform vec3 uSunDir;
      uniform vec3 uRimDay;
      uniform vec3 uRimDusk;
      uniform vec3 uMidDay;
      uniform vec3 uMidDusk;
      uniform vec3 uShadowDay;
      uniform vec3 uShadowDusk;
      uniform vec3 uDeepDay;
      uniform vec3 uDeepDusk;
      uniform vec3 uHorizonDay;
      uniform vec3 uHorizonDusk;

      varying vec3 vWorldPos;
      varying vec3 vLobeNorm;
      varying vec3 vMacroNorm;
      varying vec4 vCloudData;
      varying vec3 vViewDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x),
            f.y
          ),
          mix(
            mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x),
            f.y
          ),
          f.z
        );
      }

      // 3-octave painterly gouache brush fBM.
      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 3; i++) {
          v += a * noise3(p);
          p = p * 2.08 + vec3(13.1, 7.7, 5.3);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float hNorm = vCloudData.x;
        float rimBoost = vCloudData.y;
        float ao = vCloudData.w;

        // Subtle animated 3D painterly brush texture across cloud folds.
        vec3 brushCoord = vWorldPos * 1.18 + vec3(uTime * 0.025, -uTime * 0.012, uTime * 0.018);
        float brush = fbm3(brushCoord);
        float brushFine = noise3(vWorldPos * 3.4 + vec3(2.1, 4.7, 1.3));

        // Blend tower-wide macro dome normal + per-lobe relief + subtle painterly normal wobble.
        vec3 nMacro = normalize(vMacroNorm);
        vec3 nLobe = normalize(vLobeNorm);
        vec3 brushPerturb = vec3(brush - 0.5, brushFine - 0.5, (brush - brushFine) * 0.7);
        vec3 N = normalize(mix(nMacro, nLobe, 0.44) + brushPerturb * 0.22);

        vec3 sun = normalize(uSunDir);
        float ndotl = dot(N, sun);
        float lobeLit = dot(nLobe, sun);
        float upLit = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

        // Composite cel-shading key combining sun direction, crown elevation, cavity AO & brush breakup.
        float lit = ndotl * 0.48
                  + lobeLit * 0.20
                  + upLit * 0.22
                  + hNorm * 0.24
                  - (1.0 - ao) * 0.26
                  + (brush - 0.5) * 0.24;

        // Silver-lining Fresnel rim on sunlit cauliflower edges!
        float fresnel = pow(1.0 - max(dot(N, normalize(vViewDir)), 0.0), 2.15);
        float silverLining = fresnel * smoothstep(-0.20, 0.55, ndotl) * (0.45 + 0.55 * rimBoost);

        // Crisp 3-Band Painterly Cel Transitions (gouache-soft edges, zero sterile plastic gradients).
        float deepCavity = 1.0 - smoothstep(0.10, 0.26, lit);
        float bandMid = smoothstep(0.32, 0.42, lit);
        float bandRim = smoothstep(0.67, 0.77, lit + silverLining * 0.42 + rimBoost * 0.10);

        vec3 colDeep = mix(uDeepDay, uDeepDusk, uDusk);
        vec3 colShadow = mix(uShadowDay, uShadowDusk, uDusk);
        vec3 colMid = mix(uMidDay, uMidDusk, uDusk) * mix(1.08, 1.14, uDusk);
        vec3 colRim = mix(uRimDay, uRimDusk, uDusk) * mix(1.42, 1.38, uDusk);

        vec3 baseShadow = mix(colShadow, colDeep, deepCavity * 0.58);
        vec3 celCol = mix(baseShadow, colMid, bandMid);
        celCol = mix(celCol, colRim, bandRim);

        // Subtle warm sunset under-glow grazing the undersides in Kataware-doki twilight!
        float duskUnder = uDusk * smoothstep(0.0, 0.5, 1.0 - upLit) * smoothstep(0.18, 0.72, hNorm) * (0.35 + 0.65 * brush);
        celCol += vec3(0.45, 0.14, 0.12) * duskUnder * 0.34;

        // Smooth atmospheric horizon base fade so cloud castles emerge ethereally out of the skyline.
        float alpha = smoothstep(0.01, 0.27, hNorm + (brush - 0.5) * 0.09);
        vec3 skyHorizon = mix(uHorizonDay, uHorizonDusk, uDusk);
        celCol = mix(skyHorizon, celCol, smoothstep(0.0, 0.36, hNorm));
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(celCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Build a merged 5-lobe asymmetric Ghibli cloud-canopy geometry with sunlit-top / shaded-belly vertex colors. */
function buildFiveLobeCanopyGeometry(isShrub: boolean): THREE.BufferGeometry {
  const lobeSpecs: readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number, shade: number, seed: number][] =
    isShrub
      ? [
          // Lush 5-lobe Ghibli flowering bush cushion
          [0.0, 0.26, 0.0, 0.88, 0.62, 0.86, 1.05, 1.2],
          [-0.46, 0.22, -0.28, 0.66, 0.50, 0.64, 1.14, 2.7],
          [0.48, 0.24, -0.22, 0.64, 0.48, 0.62, 1.10, 4.1],
          [-0.36, 0.10, 0.42, 0.66, 0.46, 0.64, 0.86, 5.6],
          [0.42, 0.12, 0.38, 0.62, 0.44, 0.60, 0.80, 7.3],
        ]
      : [
          // 1.6x fuller 5-lobe asymmetric Ghibli tree cloud-canopy cluster
          [0.0, 0.22, 0.0, 0.96, 0.82, 0.94, 1.02, 1.5],
          [-0.38, 0.54, -0.26, 0.78, 0.68, 0.76, 1.17, 3.1],
          [0.44, 0.34, -0.30, 0.72, 0.60, 0.70, 1.11, 5.2],
          [-0.46, -0.02, 0.38, 0.72, 0.56, 0.70, 0.84, 7.8],
          [0.42, -0.08, 0.36, 0.68, 0.52, 0.66, 0.76, 9.4],
        ]

  const tpl = new THREE.IcosahedronGeometry(1, 1)
  const work = tpl.clone()
  const vPerLobe = tpl.attributes.position.count
  const totalVerts = vPerLobe * lobeSpecs.length

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const colors = new Float32Array(totalVerts * 3)

  const srcPos = tpl.attributes.position
  const dstPos = work.attributes.position
  const tmpV = new THREE.Vector3()
  let cursor = 0

  for (const [lx, ly, lz, rx, ry, rz, shade, seed] of lobeSpecs) {
    for (let v = 0; v < vPerLobe; v++) {
      const vx = srcPos.getX(v)
      const vy = srcPos.getY(v)
      const vz = srcPos.getZ(v)
      const bump =
        1.0 +
        0.13 * Math.sin(vx * 3.4 + seed) * Math.cos(vy * 3.2 - seed * 0.7) * Math.sin(vz * 3.5 + seed * 1.3)
      tmpV.set(vx * bump * rx, vy * bump * ry, vz * bump * rz)
      if (isShrub && tmpV.y < -0.18) tmpV.y = -0.18 + (tmpV.y + 0.18) * 0.35
      dstPos.setXYZ(v, tmpV.x, tmpV.y, tmpV.z)
    }
    work.computeVertexNormals()
    const dstNorm = work.attributes.normal

    for (let v = 0; v < vPerLobe; v++) {
      const wx = dstPos.getX(v) + lx
      const wy = dstPos.getY(v) + ly
      const wz = dstPos.getZ(v) + lz
      const p3 = cursor * 3
      const p2 = cursor * 2

      positions[p3] = wx
      positions[p3 + 1] = wy
      positions[p3 + 2] = wz

      normals[p3] = dstNorm.getX(v)
      normals[p3 + 1] = dstNorm.getY(v)
      normals[p3 + 2] = dstNorm.getZ(v)

      // Midpoint UV prevents UV-border ink seams in huxi-lamplight's faceEdge detector.
      uvs[p2] = 0.5
      uvs[p2 + 1] = 0.5

      // Sunlit-top warm lift / cool shaded-belly Ghibli foliage modeling!
      const hGrad = THREE.MathUtils.clamp((wy + 0.55) / 1.75, 0, 1)
      const rMul = THREE.MathUtils.clamp(shade * THREE.MathUtils.lerp(0.76, 1.15, hGrad), 0.55, 1.24)
      const gMul = THREE.MathUtils.clamp(shade * THREE.MathUtils.lerp(0.80, 1.14, hGrad), 0.58, 1.22)
      const bMul = THREE.MathUtils.clamp(shade * THREE.MathUtils.lerp(0.92, 1.07, hGrad), 0.65, 1.18)
      colors[p3] = rMul
      colors[p3 + 1] = gMul
      colors[p3 + 2] = bMul
      cursor++
    }
  }

  tpl.dispose()
  work.dispose()

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeBoundingSphere()
  return geo
}

/** Tapered stylized anime tree trunk with subtle root flare (midpoint UV for clean cel ink). */
function buildAnimeTrunkGeometry(): THREE.BufferGeometry {
  const raw = new THREE.CylinderGeometry(0.62, 1.18, 1.0, 6, 1)
  raw.translate(0, 0.5, 0)
  const geo = raw.toNonIndexed()
  raw.dispose()
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.5)
  geo.computeBoundingSphere()
  return geo
}

/** Curated Huxi botanical zoning: sakura-pink & peach-blossom avenues around Yun Lake, Jin Lake, Red-Brick Library & Botanical Garden. */
function isHuxiSakuraZone(x: number, z: number, idx: number): boolean {
  const dYun = Math.hypot(x - landmarks.lake.x, z - landmarks.lake.z)
  const dJin = Math.hypot(x - landmarks.jinLake.x, z - landmarks.jinLake.z)
  const dLib = Math.hypot(x - landmarks.library.x, z - landmarks.library.z)
  const dGarden = Math.hypot(x - landmarks.garden.x, z - landmarks.garden.z)
  const dFountain = Math.hypot(x - landmarks.fountain.x, z - landmarks.fountain.z)

  const nearYunShore = dYun < 1.95 || distanceToLine(x, z, huxiLake, true) < 1.12
  const nearJinShore = dJin < 1.55 || distanceToLine(x, z, huxiJinLake, true) < 0.98
  const nearLib = dLib < 1.75
  const nearGarden = dGarden < 1.85
  const centralAxis = dFountain < 1.45 || (x > -0.4 && x < 3.6 && z > -0.95 && z < 1.75)

  if (nearYunShore || nearJinShore || nearLib || nearGarden) {
    // Keep ~18% luminous Ghibli spring-green accents inside sakura groves so pink petals pop crisply!
    return hash(idx * 13.7 + x * 4.3 + z * 6.1) > 0.18
  }
  if (centralAxis) {
    return hash(idx * 19.3 + x * 3.1 - z * 5.7) > 0.42
  }
  return false
}

/** Sample ~84 interior water sparkle sites cleanly inside Yun Lake, Jin Lake, and Huxi River (bridge-clear). */
function buildWaterSparklesGeometry(): { geometry: THREE.BufferGeometry; count: number } {
  const bridges = bridgePixels.map(([px, py]) => mapPoint([px, py]))
  const sites: { x: number; y: number; z: number; scale: number; phase: number; speed: number }[] = []

  function samplePolygonWater(
    poly: number[][],
    targetCount: number,
    y: number,
    shoreMargin: number,
    avoidBridges: boolean,
    seedBase: number,
  ) {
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
    let placed = 0
    for (let attempt = 0; attempt < targetCount * 36 && placed < targetCount; attempt++) {
      const rx = hash(seedBase + attempt * 3.17)
      const rz = hash(seedBase + attempt * 7.91 + 51.3)
      const x = minX + rx * (maxX - minX)
      const z = minZ + rz * (maxZ - minZ)
      if (!insidePolygon(x, z, poly)) continue
      if (distanceToLine(x, z, poly, true) < shoreMargin) continue
      if (avoidBridges && bridges.some((b) => Math.hypot(x - b.x, z - b.z) < 0.42)) continue
      // Enforce clean spacing so glints twinkle like natural diamond facets rather than clumping.
      let tooClose = false
      for (let i = 0; i < sites.length; i++) {
        if (Math.hypot(x - sites[i].x, z - sites[i].z) < 0.17) {
          tooClose = true
          break
        }
      }
      if (tooClose) continue
      sites.push({
        x,
        y,
        z,
        scale: 0.088 + hash(seedBase + attempt * 11.3) * 0.072,
        phase: hash(seedBase + attempt * 17.1) * TAU,
        speed: 1.85 + hash(seedBase + attempt * 23.7) * 1.95,
      })
      placed++
    }
  }

  samplePolygonWater(huxiLake, 30, 0.102, 0.085, false, 101.5)
  samplePolygonWater(huxiJinLake, 22, 0.094, 0.075, false, 307.9)
  samplePolygonWater(huxiRiver, 32, 0.078, 0.048, true, 619.3)

  // 2 triangles (6 verts) per billboarded 4-point starlight glint!
  const count = sites.length
  const positions = new Float32Array(count * 6 * 3)
  const offsets = new Float32Array(count * 6 * 2)
  const seeds = new Float32Array(count * 6 * 3)
  const quadCorners: readonly [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ]

  for (let i = 0; i < count; i++) {
    const s = sites[i]
    for (let c = 0; c < 6; c++) {
      const vi = i * 6 + c
      positions[vi * 3] = s.x
      positions[vi * 3 + 1] = s.y
      positions[vi * 3 + 2] = s.z
      offsets[vi * 2] = quadCorners[c][0]
      offsets[vi * 2 + 1] = quadCorners[c][1]
      seeds[vi * 3] = s.phase
      seeds[vi * 3 + 1] = s.speed
      seeds[vi * 3 + 2] = s.scale
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 2))
  geometry.setAttribute('aStarSeed', new THREE.BufferAttribute(seeds, 3))
  geometry.computeBoundingSphere()
  return { geometry, count }
}

/** GPU-twinkling camera-facing 4-point diamond starlight sparkle material (`星芒水光`). */
function makeWaterSparklesMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uCoreDay: { value: new THREE.Color('#FFFFFF') },
      uHaloDay: { value: new THREE.Color('#9FE8FF') },
      uCoreDusk: { value: new THREE.Color('#FFF1B8') },
      uHaloDusk: { value: new THREE.Color('#FFA24C') },
    },
    vertexShader: `
      attribute vec2 aOffset;
      attribute vec3 aStarSeed;
      uniform float uTime;
      varying vec2 vLocal;
      varying float vTwinkle;

      void main() {
        float phase = aStarSeed.x;
        float speed = aStarSeed.y;
        float baseScale = aStarSeed.z;

        // Crisp multi-harmonic Shinkai water twinkle + periodic diamond glint flash!
        float wave = 0.5 + 0.5 * sin(uTime * speed + phase);
        float glint = pow(wave, 3.2);
        float flash = pow(0.5 + 0.5 * sin(uTime * (speed * 0.55) + phase * 2.3), 10.0);
        vTwinkle = clamp(0.28 + 0.72 * glint + 0.45 * flash, 0.25, 1.35);

        float sz = baseScale * (0.68 + 0.52 * glint + 0.25 * flash);
        // Expand cleanly in camera-right & camera-up so every 4-point star stays razor-sharp!
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 worldPos = position + (camRight * aOffset.x + camUp * aOffset.y) * sz;

        vLocal = aOffset;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDusk;
      uniform vec3 uCoreDay;
      uniform vec3 uHaloDay;
      uniform vec3 uCoreDusk;
      uniform vec3 uHaloDusk;
      varying vec2 vLocal;
      varying float vTwinkle;

      void main() {
        vec2 p = abs(vLocal);
        // Razor-sharp 4-point Shinkai concave diamond star rays!
        float rayH = exp(-p.y * 12.5) * smoothstep(1.0, 0.06, p.x);
        float rayV = exp(-p.x * 12.5) * smoothstep(1.0, 0.06, p.y);
        // Concave hyperbolic diamond core
        float core = exp(-length(p) * 5.2);
        float star = clamp((rayH + rayV) * 0.92 + core * 1.15, 0.0, 1.5);
        float alpha = smoothstep(0.05, 0.95, star) * min(vTwinkle, 1.0);
        if (alpha < 0.02) discard;

        vec3 coreCol = mix(uCoreDay, uCoreDusk, uDusk) * 1.45;
        vec3 haloCol = mix(uHaloDay, uHaloDusk, uDusk) * 1.15;
        vec3 col = mix(haloCol, coreCol, smoothstep(0.25, 0.92, star)) * vTwinkle;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Build 5 crossed wide diagonal Tyndall crepuscular sunbeams aligned with Huxi's sun vector (1 draw call). */
function buildCrepuscularBeamsGeometry(): THREE.BufferGeometry {
  // 5 iconic Huxi focal shafts: Red-Brick Library, Yun Lake, Art Building skybridge, Engineering Lab & Huxi River.
  const beamAnchors: readonly { x: number; z: number; width: number; length: number; baseY: number }[] = [
    { x: landmarks.library.x, z: landmarks.library.z, width: 1.95, length: 6.9, baseY: 0.20 },
    { x: landmarks.lake.x, z: landmarks.lake.z, width: 2.25, length: 7.3, baseY: 0.08 },
    { x: landmarks.art.x, z: landmarks.art.z, width: 1.72, length: 6.5, baseY: 0.18 },
    { x: landmarks.engineeringLab.x, z: landmarks.engineeringLab.z, width: 1.92, length: 6.7, baseY: 0.22 },
    { x: 0.85, z: 3.45, width: 1.85, length: 6.3, baseY: 0.06 }, // Huxi River shimmering bend
  ]

  // Orthonormal basis around BEAM_AXIS so each crossed beam forms a crisp volumetric light shaft.
  const up = BEAM_AXIS.clone()
  const ref = new THREE.Vector3(0, 0, 1)
  const sideA = new THREE.Vector3().crossVectors(ref, up).normalize()
  const sideB = new THREE.Vector3().crossVectors(up, sideA).normalize()

  const quadCount = beamAnchors.length * 2 // 2 crossed planes per beam
  const positions = new Float32Array(quadCount * 6 * 3)
  const uvs = new Float32Array(quadCount * 6 * 2)
  let vCursor = 0

  const p00 = new THREE.Vector3()
  const p10 = new THREE.Vector3()
  const p11 = new THREE.Vector3()
  const p01 = new THREE.Vector3()

  function pushQuad(
    cx: number,
    cy: number,
    cz: number,
    side: THREE.Vector3,
    halfW: number,
    len: number,
  ) {
    // Taper gently wider toward the sky so the beam feels genuinely sun-cast!
    const topHalfW = halfW * 1.28
    p00.set(cx - side.x * halfW, cy - side.y * halfW, cz - side.z * halfW)
    p10.set(cx + side.x * halfW, cy + side.y * halfW, cz + side.z * halfW)
    p11.set(
      cx + up.x * len + side.x * topHalfW,
      cy + up.y * len + side.y * topHalfW,
      cz + up.z * len + side.z * topHalfW,
    )
    p01.set(
      cx + up.x * len - side.x * topHalfW,
      cy + up.y * len - side.y * topHalfW,
      cz + up.z * len - side.z * topHalfW,
    )

    const verts = [p00, p10, p11, p00, p11, p01]
    const quadUVs: readonly [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]
    for (let i = 0; i < 6; i++) {
      positions[vCursor * 3] = verts[i].x
      positions[vCursor * 3 + 1] = verts[i].y
      positions[vCursor * 3 + 2] = verts[i].z
      uvs[vCursor * 2] = quadUVs[i][0]
      uvs[vCursor * 2 + 1] = quadUVs[i][1]
      vCursor++
    }
  }

  for (const b of beamAnchors) {
    const hw = b.width * 0.5
    pushQuad(b.x, b.baseY, b.z, sideA, hw, b.length)
    pushQuad(b.x, b.baseY, b.z, sideB, hw, b.length)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.computeBoundingSphere()
  return geo
}

/** Sculpted stylized white V-wing anime swallow with forked tail & aWingWeight for live GPU flapping. */
function buildAnimeSwallowGeometry(): THREE.BufferGeometry {
  // Coordinates: +Z forward (beak), -Z tail, ±X wingspan (~1.0 half-span).
  const tris: number[] = []
  const wingWeights: number[] = []

  const addTri = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    wa: number,
    wb: number,
    wc: number,
  ) => {
    tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    wingWeights.push(wa, wb, wc)
  }

  // Sleek fuselage & forked swallow tail (wingWeight = 0)
  const nose: readonly [number, number, number] = [0, 0.015, 0.42]
  const backTop: readonly [number, number, number] = [0, 0.07, 0.06]
  const belly: readonly [number, number, number] = [0, -0.04, 0.08]
  const shoulderL: readonly [number, number, number] = [-0.11, 0.02, 0.14]
  const shoulderR: readonly [number, number, number] = [0.11, 0.02, 0.14]
  const tailRoot: readonly [number, number, number] = [0, 0.01, -0.22]
  const tailForkL: readonly [number, number, number] = [-0.14, 0.02, -0.46]
  const tailForkR: readonly [number, number, number] = [0.14, 0.02, -0.46]
  const tailNotch: readonly [number, number, number] = [0, 0.01, -0.32]

  // Body top & bottom
  addTri(nose, shoulderR, backTop, 0, 0.05, 0)
  addTri(nose, backTop, shoulderL, 0, 0, 0.05)
  addTri(backTop, shoulderR, tailRoot, 0, 0.05, 0)
  addTri(backTop, tailRoot, shoulderL, 0, 0, 0.05)
  addTri(nose, belly, shoulderR, 0, 0, 0.05)
  addTri(nose, shoulderL, belly, 0, 0.05, 0)
  addTri(belly, tailRoot, shoulderR, 0, 0, 0.05)
  addTri(belly, shoulderL, tailRoot, 0, 0.05, 0)
  // Forked swallow tail
  addTri(tailRoot, tailNotch, tailForkL, 0, 0, 0)
  addTri(tailRoot, tailForkR, tailNotch, 0, 0, 0)

  // Swept graceful V-wings (inner wrist + swept outer primary tip)
  for (const s of [-1, 1]) {
    const sh: readonly [number, number, number] = [s * 0.11, 0.02, 0.14]
    const shRear: readonly [number, number, number] = [s * 0.09, 0.01, -0.09]
    const midLead: readonly [number, number, number] = [s * 0.56, 0.10, 0.18]
    const midTrail: readonly [number, number, number] = [s * 0.48, 0.07, -0.08]
    const tip: readonly [number, number, number] = [s * 1.06, 0.22, -0.14]

    if (s > 0) {
      addTri(sh, midTrail, midLead, 0.05, 0.48, 0.52)
      addTri(sh, shRear, midTrail, 0.05, 0.05, 0.48)
      addTri(midLead, midTrail, tip, 0.52, 0.48, 1.0)
    } else {
      addTri(sh, midLead, midTrail, 0.05, 0.52, 0.48)
      addTri(sh, midTrail, shRear, 0.05, 0.48, 0.05)
      addTri(midLead, tip, midTrail, 0.52, 1.0, 0.48)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3))
  geo.setAttribute('aWingWeight', new THREE.Float32BufferAttribute(wingWeights, 1))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

/** Stylized cel-shaded anime swallow ShaderMaterial with smooth GPU articulated wing-flapping! */
function makeAnimeSwallowMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uSunDir: { value: SUN_DIR_DAY.clone() },
      uTopDay: { value: new THREE.Color('#FFFFFF') },
      uTopDusk: { value: new THREE.Color('#FFE2C4') },
      uUnderDay: { value: new THREE.Color('#8EB6EA') },
      uUnderDusk: { value: new THREE.Color('#784D88') },
    },
    vertexShader: `
      attribute float aWingWeight;
      attribute float aBirdPhase;
      uniform float uTime;
      varying vec3 vWorldNorm;

      void main() {
        float phase = aBirdPhase;
        // Alternate rhythmic wingbeats with brief soaring V-glides!
        float glideMask = 0.28 + 0.72 * smoothstep(-0.25, 0.55, sin(uTime * 0.92 + phase * 1.4));
        float flap = sin(uTime * 7.6 + phase) * glideMask;

        vec3 p = position;
        float flex = aWingWeight * aWingWeight;
        p.y += flap * 0.46 * aWingWeight + 0.10 * flex;
        // Slight realistic wingtip sweep pull-in at max stroke.
        p.x *= 1.0 - abs(flap) * 0.14 * flex;

        mat4 instMat = mat4(1.0);
        #ifdef USE_INSTANCING
          instMat = instanceMatrix;
        #endif
        vec4 worldPos = modelMatrix * instMat * vec4(p, 1.0);
        vec3 n = normalize(normal + vec3(0.0, 0.25, 0.0));
        vWorldNorm = normalize(mat3(modelMatrix) * mat3(instMat) * n);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uDusk;
      uniform vec3 uSunDir;
      uniform vec3 uTopDay;
      uniform vec3 uTopDusk;
      uniform vec3 uUnderDay;
      uniform vec3 uUnderDusk;
      varying vec3 vWorldNorm;

      void main() {
        vec3 n = normalize(vWorldNorm);
        if (!gl_FrontFacing) n = -n;
        float lit = smoothstep(-0.08, 0.18, dot(n, normalize(uSunDir)) + 0.25);
        vec3 topCol = mix(uTopDay, uTopDusk, uDusk) * 1.24;
        vec3 underCol = mix(uUnderDay, uUnderDusk, uDusk);
        vec3 col = mix(underCol, topCol, lit);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Overhanging sculpted Ghibli emerald meadow grass tuft geometry (midpoint UV + sunlit-tip vertex tint). */
function buildMeadowTuftGeometry(): THREE.BufferGeometry {
  const lobeSpecs: readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number, shade: number][] = [
    [0.0, 0.02, 0.03, 0.12, 0.075, 0.11, 1.06],
    [-0.085, 0.005, 0.05, 0.09, 0.062, 0.095, 0.94],
    [0.085, 0.01, 0.045, 0.095, 0.065, 0.09, 1.12],
    [0.0, -0.025, 0.105, 0.085, 0.052, 0.085, 0.84], // Overhanging plinth lip cushion
  ]
  const tpl = new THREE.IcosahedronGeometry(1, 0)
  const vPer = tpl.attributes.position.count
  const total = vPer * lobeSpecs.length
  const positions = new Float32Array(total * 3)
  const normals = new Float32Array(total * 3)
  const uvs = new Float32Array(total * 2)
  const colors = new Float32Array(total * 3)
  const srcPos = tpl.attributes.position
  const work = tpl.clone()
  const dstPos = work.attributes.position
  let cursor = 0

  for (const [lx, ly, lz, rx, ry, rz, shade] of lobeSpecs) {
    for (let v = 0; v < vPer; v++) {
      dstPos.setXYZ(v, srcPos.getX(v) * rx, srcPos.getY(v) * ry, srcPos.getZ(v) * rz)
    }
    work.computeVertexNormals()
    const dstNorm = work.attributes.normal
    for (let v = 0; v < vPer; v++) {
      const p3 = cursor * 3
      const p2 = cursor * 2
      positions[p3] = dstPos.getX(v) + lx
      positions[p3 + 1] = dstPos.getY(v) + ly
      positions[p3 + 2] = dstPos.getZ(v) + lz
      normals[p3] = dstNorm.getX(v)
      normals[p3 + 1] = dstNorm.getY(v)
      normals[p3 + 2] = dstNorm.getZ(v)
      uvs[p2] = 0.5
      uvs[p2 + 1] = 0.5
      const topBias = THREE.MathUtils.clamp((dstPos.getY(v) / ry + 1) * 0.5, 0, 1)
      colors[p3] = shade * THREE.MathUtils.lerp(0.80, 1.14, topBias)
      colors[p3 + 1] = shade * THREE.MathUtils.lerp(0.85, 1.14, topBias)
      colors[p3 + 2] = shade * THREE.MathUtils.lerp(0.92, 1.06, topBias)
      cursor++
    }
  }
  tpl.dispose()
  work.dispose()

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeBoundingSphere()
  return geo
}

/** Cheerful 4-blossom Ghibli wildflower cluster geometry nestled along the perimeter meadow trim. */
function buildWildflowerClusterGeometry(): THREE.BufferGeometry {
  const blooms: readonly [x: number, y: number, z: number, r: number][] = [
    [0.0, 0.085, 0.02, 0.036],
    [-0.055, 0.068, 0.045, 0.028],
    [0.052, 0.072, 0.032, 0.030],
    [0.008, 0.052, 0.082, 0.025],
  ]
  const tpl = new THREE.IcosahedronGeometry(1, 0)
  const vPer = tpl.attributes.position.count
  const total = vPer * blooms.length
  const positions = new Float32Array(total * 3)
  const normals = new Float32Array(total * 3)
  const uvs = new Float32Array(total * 2)
  const srcPos = tpl.attributes.position
  const srcNorm = tpl.attributes.normal
  let cursor = 0

  for (const [bx, by, bz, r] of blooms) {
    for (let v = 0; v < vPer; v++) {
      const p3 = cursor * 3
      const p2 = cursor * 2
      positions[p3] = srcPos.getX(v) * r + bx
      positions[p3 + 1] = srcPos.getY(v) * r * 0.72 + by
      positions[p3 + 2] = srcPos.getZ(v) * r + bz
      normals[p3] = srcNorm.getX(v)
      normals[p3 + 1] = srcNorm.getY(v)
      normals[p3 + 2] = srcNorm.getZ(v)
      uvs[p2] = 0.5
      uvs[p2 + 1] = 0.5
      cursor++
    }
  }
  tpl.dispose()

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.computeBoundingSphere()
  return geo
}

export function buildHuxiAnimeWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-anime-world'

  // Shared reusable scratch math objects (ZERO per-frame allocations inside update!).
  const tmpMat4 = new THREE.Matrix4()
  const tmpPos = new THREE.Vector3()
  const tmpQuat = new THREE.Quaternion()
  const tmpScale = new THREE.Vector3()
  const tmpEuler = new THREE.Euler()
  const tmpColor = new THREE.Color()

  // =========================================================================
  // 1. TRUE Painterly 3-Band Cel-Shaded Shinkai Cumulonimbus Cloud Castles
  // =========================================================================
  const { geometry: cloudGeo, lobeCount, turretCount } = buildShinkaiCloudGeometry()
  const cloudMat = makeShinkaiCloudMaterial()
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat)
  cloudMesh.name = 'shinkai-cumulonimbus-castles'
  cloudMesh.frustumCulled = false
  cloudMesh.castShadow = false
  cloudMesh.receiveShadow = false
  group.add(cloudMesh)

  // =========================================================================
  // 2. Lush 1.6x Fuller Sculpted Ghibli Blossom & Summer Canopy Groves
  // =========================================================================
  const sakuraPalette = [0xff9ebc, 0xffb2cb, 0xffc4d8, 0xffd6e4, 0xffe8f0, 0xffa8c2]
  const ghibliEmeraldPalette = [0x38a64e, 0x48b852, 0x5ec854, 0x74d156, 0x8ed95b, 0x2f944a]
  const shrubSakuraPalette = [0xff9ebc, 0xffc4d8, 0xffe8f0, 0x5ec854, 0x8ed95b]
  const shrubEmeraldPalette = [0x38a64e, 0x50be53, 0x68cd56, 0x8ed95b, 0x45b04f]

  const trunkGeo = buildAnimeTrunkGeometry()
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x624436 })
  ctx.lamplight.install(trunkMat, 1)

  const treeCanopyGeo = buildFiveLobeCanopyGeometry(false)
  const treeCanopyMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true })
  ctx.lamplight.install(treeCanopyMat, 1)

  const treeCount = ctx.trees.length
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, treeCount))
  const canopyInst = new THREE.InstancedMesh(treeCanopyGeo, treeCanopyMat, Math.max(1, treeCount))
  trunkInst.count = treeCount
  canopyInst.count = treeCount
  trunkInst.castShadow = true
  trunkInst.receiveShadow = true
  trunkInst.customDepthMaterial = ctx.shadowDepth
  canopyInst.castShadow = true
  canopyInst.receiveShadow = true
  canopyInst.customDepthMaterial = ctx.shadowDepth

  for (let i = 0; i < treeCount; i++) {
    const t = ctx.trees[i]
    const groundY = 0.032 + wetlandRise(t.x, t.z)
    const r = t.radius
    const trunkH = r * 1.18 + 0.045 + hash(i * 4.3) * 0.045
    const yaw = hash(i * 9.17) * TAU
    const tiltX = (hash(i * 5.71) - 0.5) * 0.14
    const tiltZ = (hash(i * 8.23) - 0.5) * 0.14

    // Stylized tapered trunk
    tmpPos.set(t.x, groundY, t.z)
    tmpEuler.set(tiltX * 0.45, yaw, tiltZ * 0.45)
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(Math.max(0.018, r * 0.17), trunkH, Math.max(0.018, r * 0.17))
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale)
    trunkInst.setMatrixAt(i, tmpMat4)

    // 1.6x fuller 5-lobe asymmetric sculpted cloud-canopy cluster!
    const fullness = 1.40 + hash(i * 11.4) * 0.24
    const crownScale = r * fullness
    tmpPos.set(t.x, groundY + trunkH + r * 0.34, t.z)
    tmpEuler.set(tiltX, yaw, tiltZ)
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(
      crownScale * (0.94 + hash(i * 14.9) * 0.16),
      crownScale * (0.96 + hash(i * 17.3) * 0.20),
      crownScale * (0.94 + hash(i * 21.1) * 0.16),
    )
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale)
    canopyInst.setMatrixAt(i, tmpMat4)

    const isSakura = isHuxiSakuraZone(t.x, t.z, i)
    const palette = isSakura ? sakuraPalette : ghibliEmeraldPalette
    const cHex = palette[Math.floor(hash(i * 27.3 + 3.1) * palette.length)]
    canopyInst.setColorAt(i, tmpColor.setHex(cHex))
  }
  trunkInst.instanceMatrix.needsUpdate = true
  canopyInst.instanceMatrix.needsUpdate = true
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true
  trunkInst.computeBoundingSphere()
  canopyInst.computeBoundingSphere()
  group.add(trunkInst, canopyInst)

  // Sculpted 5-lobe Ghibli shrubs & library/lakeside blossom borders
  const shrubGeo = buildFiveLobeCanopyGeometry(true)
  const shrubMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true })
  ctx.lamplight.install(shrubMat, 1)

  const shrubCount = ctx.shrubs.length
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, Math.max(1, shrubCount))
  shrubInst.count = shrubCount
  shrubInst.castShadow = true
  shrubInst.receiveShadow = true
  shrubInst.customDepthMaterial = ctx.shadowDepth

  for (let i = 0; i < shrubCount; i++) {
    const s = ctx.shrubs[i]
    const groundY = 0.036 + wetlandRise(s.x, s.z)
    const sr = s.radius * (1.35 + hash(i * 6.7) * 0.25)
    tmpPos.set(s.x, groundY, s.z)
    tmpEuler.set(0, hash(i * 13.1) * TAU, 0)
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(sr, sr * (0.78 + hash(i * 15.9) * 0.28), sr)
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale)
    shrubInst.setMatrixAt(i, tmpMat4)

    const isSakura = isHuxiSakuraZone(s.x, s.z, i + 400)
    const palette = isSakura ? shrubSakuraPalette : shrubEmeraldPalette
    const cHex = palette[Math.floor(hash(i * 31.7 + 9.2) * palette.length)]
    shrubInst.setColorAt(i, tmpColor.setHex(cHex))
  }
  shrubInst.instanceMatrix.needsUpdate = true
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true
  shrubInst.computeBoundingSphere()
  group.add(shrubInst)

  // =========================================================================
  // 3. Crisp Studio Anime Ink Outlines & 4-Point Star Water Sparkles (星芒水光)
  // =========================================================================
  const archOutlines = buildHuxiArchOutlines(ctx, '#19183B', 0.86, 20)
  archOutlines.name = 'anime-arch-ink-outlines'
  const inkMat = archOutlines.material as THREE.LineBasicMaterial
  const inkDay = new THREE.Color('#19183B')
  const inkTwilight = new THREE.Color('#100D2A')
  group.add(archOutlines)

  const { geometry: sparkleGeo, count: sparkleCount } = buildWaterSparklesGeometry()
  const sparkleMat = makeWaterSparklesMaterial()
  const sparkleMesh = new THREE.Mesh(sparkleGeo, sparkleMat)
  sparkleMesh.name = 'anime-water-star-sparkles'
  sparkleMesh.renderOrder = 3
  sparkleMesh.frustumCulled = false
  group.add(sparkleMesh)

  // =========================================================================
  // 4. Luminous Crepuscular Sunbeams (丁达尔圣光柱), Soaring Swallows & Perimeter Meadow
  // =========================================================================
  const beamsGeo = buildCrepuscularBeamsGeometry()
  const beamsMat = makeSoftBeamMaterial('#FFF0BD', 0.115)
  const beamsMesh = new THREE.Mesh(beamsGeo, beamsMat)
  beamsMesh.name = 'shinkai-crepuscular-sunbeams'
  beamsMesh.renderOrder = 4
  beamsMesh.frustumCulled = false
  group.add(beamsMesh)
  const beamDayColor = new THREE.Color('#FFF0BD')
  const beamTwilightColor = new THREE.Color('#FF9362')

  // Flock of 9 stylized white V-wing anime swallows banking gracefully across Huxi sky
  const birdCount = 9
  const swallowGeo = buildAnimeSwallowGeometry()
  const birdPhases = new Float32Array(birdCount)
  for (let i = 0; i < birdCount; i++) birdPhases[i] = i * 1.93
  swallowGeo.setAttribute('aBirdPhase', new THREE.InstancedBufferAttribute(birdPhases, 1))
  const swallowMat = makeAnimeSwallowMaterial()
  const swallowInst = new THREE.InstancedMesh(swallowGeo, swallowMat, birdCount)
  swallowInst.name = 'anime-sky-swallows'
  swallowInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  swallowInst.frustumCulled = false
  group.add(swallowInst)

  // Curated flight formation orbiting above Yun Lake, Red-Brick Library, Botanical Garden & Huxi River!
  const birdFlights = Array.from({ length: birdCount }, (_, i) => {
    const lead = i < 5
    const groupOffset = lead ? 0 : Math.PI * 0.82
    return {
      cx: lead ? -0.35 : -2.65,
      cz: lead ? 1.15 : 2.35,
      rx: (lead ? 3.85 : 3.35) + (hash(i * 4.7) - 0.5) * 0.95,
      rz: (lead ? 2.75 : 2.55) + (hash(i * 8.3) - 0.5) * 0.85,
      baseY: 2.05 + hash(i * 11.9) * 0.95,
      bobAmp: 0.14 + hash(i * 15.1) * 0.10,
      speed: (lead ? 0.19 : -0.17) * (0.92 + hash(i * 6.3) * 0.16),
      phase: groupOffset + i * 0.34 + hash(i * 2.9) * 0.22,
      scale: 0.19 + hash(i * 19.7) * 0.055,
      figureEight: i % 3 === 0 ? 0.38 : 0.12,
    }
  })

  // Ghibli Perimeter Meadow Trim: overhanging emerald grass tufts & bright wildflowers with gate clearance!
  const gateZones: { x: number; z: number; clear: number }[] = [
    { ...mapPoint(gatePixels.eastGate), clear: 1.72 },
    { ...mapPoint(gatePixels.historicGate), clear: 0.72 },
    { ...mapPoint(gatePixels.northGate), clear: 0.92 },
    { ...mapPoint(gatePixels.northSmallGate), clear: 0.62 },
    { ...mapPoint(gatePixels.north2Gate), clear: 0.62 },
    { ...mapPoint(gatePixels.west1Gate), clear: 0.70 },
    { ...mapPoint(gatePixels.west2Gate), clear: 0.70 },
    { ...mapPoint(gatePixels.west3Gate), clear: 0.70 },
  ]

  const tuftSites: { x: number; z: number; outYaw: number; scale: number; seed: number; hasFlowers: boolean }[] = []
  for (let seg = 0; seg < huxiPerimeter.length; seg++) {
    const a = huxiPerimeter[seg]
    const b = huxiPerimeter[(seg + 1) % huxiPerimeter.length]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const segLen = Math.hypot(dx, dz)
    if (segLen < 0.05) continue
    // Perimeter runs clockwise on north-up map (x right, z down): outward normal is (dz, -dx) / len.
    let outX = dz / segLen
    let outZ = -dx / segLen
    // Verify outward direction points away from campus center (-1.10, +1.35).
    const midX = (a[0] + b[0]) * 0.5
    const midZ = (a[1] + b[1]) * 0.5
    if (outX * (midX + 1.1) + outZ * (midZ - 1.35) < 0) {
      outX = -outX
      outZ = -outZ
    }
    const outYaw = Math.atan2(outX, outZ)
    const steps = Math.max(1, Math.round(segLen / 0.34))

    for (let k = 0; k < steps; k++) {
      const u = (k + 0.35 + hash(seg * 31.7 + k * 5.3) * 0.3) / steps
      const x = a[0] + dx * u
      const z = a[1] + dz * u
      // Strict clearance around all 8 campus gates & Huxi River banks.
      if (gateZones.some((g) => Math.hypot(x - g.x, z - g.z) < g.clear)) continue
      if (insidePolygon(x, z, huxiRiver) || distanceToLine(x, z, huxiRiver, true) < 0.24) continue
      const seed = hash(seg * 43.1 + k * 13.7 + 2.5)
      tuftSites.push({
        x: x + outX * 0.015,
        z: z + outZ * 0.015,
        outYaw,
        scale: 0.92 + seed * 0.52,
        seed,
        hasFlowers: seed > 0.44,
      })
    }
  }

  const tuftGeo = buildMeadowTuftGeometry()
  const tuftMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true })
  ctx.lamplight.install(tuftMat, 1)
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, Math.max(1, tuftSites.length))
  tuftInst.count = tuftSites.length
  tuftInst.receiveShadow = true

  const flowerSites = tuftSites.filter((s) => s.hasFlowers)
  const flowerGeo = buildWildflowerClusterGeometry()
  const flowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
  ctx.lamplight.install(flowerMat, 1)
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, Math.max(1, flowerSites.length))
  flowerInst.count = flowerSites.length

  const tuftPalette = [0x34a249, 0x48ba52, 0x62cc55, 0x82dc5a]
  const wildflowerPalette = [0xfffdf0, 0xffe05a, 0xffa4c4, 0x90d6ff, 0xffc864]

  for (let i = 0; i < tuftSites.length; i++) {
    const ts = tuftSites[i]
    const y = 0.018 + wetlandRise(ts.x, ts.z)
    tmpPos.set(ts.x, y, ts.z)
    tmpEuler.set(0.18, ts.outYaw + (ts.seed - 0.5) * 0.35, 0)
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.set(ts.scale * 1.15, ts.scale, ts.scale * 1.05)
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale)
    tuftInst.setMatrixAt(i, tmpMat4)
    tuftInst.setColorAt(i, tmpColor.setHex(tuftPalette[i % tuftPalette.length]))
  }
  tuftInst.instanceMatrix.needsUpdate = true
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true
  tuftInst.computeBoundingSphere()

  for (let i = 0; i < flowerSites.length; i++) {
    const fs = flowerSites[i]
    const y = 0.022 + wetlandRise(fs.x, fs.z)
    tmpPos.set(fs.x, y, fs.z)
    tmpEuler.set(0.12, fs.outYaw + fs.seed * TAU, 0)
    tmpQuat.setFromEuler(tmpEuler)
    tmpScale.setScalar(fs.scale * 0.98)
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale)
    flowerInst.setMatrixAt(i, tmpMat4)
    flowerInst.setColorAt(i, tmpColor.setHex(wildflowerPalette[Math.floor(hash(i * 19.3) * wildflowerPalette.length)]))
  }
  flowerInst.instanceMatrix.needsUpdate = true
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true
  flowerInst.computeBoundingSphere()
  group.add(tuftInst, flowerInst)

  // =========================================================================
  // Live Animation & Day <-> Kataware-doki Twilight Mood Sync (0 Allocations!)
  // =========================================================================
  const curSunDir = SUN_DIR_DAY.clone()

  function updateBirds(time: number) {
    for (let i = 0; i < birdCount; i++) {
      const f = birdFlights[i]
      const a = time * f.speed + f.phase
      const cosA = Math.cos(a)
      const sinA = Math.sin(a)
      const x = f.cx + cosA * f.rx
      const z = f.cz + sinA * f.rz + Math.sin(a * 2.0) * f.figureEight
      const y = f.baseY + Math.sin(time * 0.95 + f.phase * 1.5) * f.bobAmp

      // Analytical tangent for smooth heading + aerodynamic banking into turns!
      const vx = -sinA * f.rx * f.speed
      const vz = (cosA * f.rz + Math.cos(a * 2.0) * 2.0 * f.figureEight) * f.speed
      const heading = Math.atan2(vx, vz)
      const bank = THREE.MathUtils.clamp((f.speed > 0 ? -0.34 : 0.34) * (0.65 + 0.35 * cosA), -0.45, 0.45)
      const pitch = Math.cos(time * 0.95 + f.phase * 1.5) * 0.11

      tmpPos.set(x, y, z)
      tmpEuler.set(pitch, heading, bank, 'YXZ')
      tmpQuat.setFromEuler(tmpEuler)
      tmpScale.setScalar(f.scale)
      tmpMat4.compose(tmpPos, tmpQuat, tmpScale)
      swallowInst.setMatrixAt(i, tmpMat4)
    }
    swallowInst.instanceMatrix.needsUpdate = true
  }

  function update(time: number, mood: number) {
    const dusk = THREE.MathUtils.clamp(mood, 0, 1)

    // Sync Shinkai sun vector & 3-band cel-shaded clouds
    curSunDir.lerpVectors(SUN_DIR_DAY, SUN_DIR_TWILIGHT, dusk).normalize()
    cloudMat.uniforms.uTime.value = time
    cloudMat.uniforms.uDusk.value = dusk
    cloudMat.uniforms.uSunDir.value.copy(curSunDir)

    // Sync 4-point diamond water sparkles
    sparkleMat.uniforms.uTime.value = time
    sparkleMat.uniforms.uDusk.value = dusk

    // Sync crepuscular Tyndall sunbeams (warm gold day -> blazing sunset coral twilight)
    beamsMat.uniforms.uColor.value.lerpColors(beamDayColor, beamTwilightColor, dusk)
    const beamBreath = 0.93 + 0.07 * Math.sin(time * 0.58)
    beamsMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.112, 0.158, dusk) * beamBreath

    // Sync crisp indigo ink outlines
    inkMat.color.lerpColors(inkDay, inkTwilight, dusk)

    // Sync soaring V-wing anime swallows
    swallowMat.uniforms.uTime.value = time
    swallowMat.uniforms.uDusk.value = dusk
    swallowMat.uniforms.uSunDir.value.copy(curSunDir)
    updateBirds(time)
  }

  // Initialize deterministic frame-0 state immediately on mount.
  update(0, 0)

  return {
    group,
    update,
    textures: [],
    stats: {
      cloudLobes: lobeCount,
      cloudTurrets: turretCount,
      trees: treeCount,
      shrubs: shrubCount,
      waterSparkles: sparkleCount,
      sunbeams: 5,
      swallows: birdCount,
      meadowTufts: tuftSites.length,
      wildflowers: flowerSites.length,
      drawCalls: 10,
    },
  }
}
