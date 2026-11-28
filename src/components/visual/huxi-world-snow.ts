import { plaqueBox } from './huxi-world-batch'
import { createHuxiSurfaceSampler } from './huxi-surface-sampler'
// Museum-Grade Luxury Crystal Snow Globe World for Chongqing University Huxi Campus
// (exclusively owned by huxi-snow-sculptor).
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  campusMasses,
  landmarks,
  mapPoint,
  roadPixels,
  asWorld,
} from './huxi-layout'
import { distanceToLine, insidePolygon } from './huxi-clearance'
import { wetlandRise } from './huxi-zones-south'
import {
  huxiJinLake,
  huxiLake,
  huxiPerimeter,
  huxiRiver,
} from './huxi-world-contours'
import {
  hash,
  sampleHuxiAvenueLamps,
  type HuxiWorldContext,
  type HuxiWorldHandle,
} from './huxi-world-shared'

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

const srgb = (hex: string | number) => new THREE.Color(hex)

/** Normalize and merge non-indexed geometries sharing vertex-color material, disposing inputs. */
function mergeColoredParts(parts: { geo: THREE.BufferGeometry; hex: number | string }[]): THREE.BufferGeometry {
  const tmp = new THREE.Color()
  const prepared: THREE.BufferGeometry[] = []
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo
    if (g !== part.geo) part.geo.dispose()
    if (!g.attributes.normal) g.computeVertexNormals()
    if (g.attributes.uv) g.deleteAttribute('uv')
    const count = g.attributes.position.count
    const rgb = new Float32Array(count * 3)
    tmp.set(part.hex)
    for (let i = 0; i < rgb.length; i += 3) tmp.toArray(rgb, i)
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    prepared.push(g)
  }
  const merged = mergeGeometries(prepared, false)
  prepared.forEach((g) => g.dispose())
  if (!merged) throw new Error('Failed to merge colored geometries in huxi-world-snow')
  return merged
}

/** Normalize and merge geometries sharing a textured or uniform material, disposing inputs. */
function mergeUniformParts(geos: THREE.BufferGeometry[], keepUv: boolean): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = []
  for (const src of geos) {
    const g = src.index ? src.toNonIndexed() : src
    if (g !== src) src.dispose()
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!keepUv && g.attributes.uv) g.deleteAttribute('uv')
    prepared.push(g)
  }
  const merged = mergeGeometries(prepared, false)
  prepared.forEach((g) => g.dispose())
  if (!merged) throw new Error('Failed to merge uniform geometries in huxi-world-snow')
  return merged
}

/** Procedural hand-rubbed dark mahogany/walnut wood-grain texture for the turned ogee pedestal. */
function makeWalnutTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#502F1C')
  grad.addColorStop(0.28, '#3D2113')
  grad.addColorStop(0.58, '#58341F')
  grad.addColorStop(0.84, '#361C10')
  grad.addColorStop(1, '#29140B')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 256)

  for (let i = 0; i < 156; i++) {
    const y0 = hash(i * 3.17) * 256
    const amp = 2 + hash(i * 7.31) * 7
    const freq = (1 + Math.floor(hash(i * 11.43) * 3)) * ((Math.PI * 2) / 512)
    const phase = hash(i * 19.1) * Math.PI * 2
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 8) {
      const y = y0 + Math.sin(x * freq + phase) * amp
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(122, 76, 44, 0.17)' : 'rgba(24, 11, 5, 0.23)'
    ctx.lineWidth = 0.8 + hash(i * 5.9) * 2.1
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.repeat.set(7, 1)
  tex.anisotropy = 4
  return tex
}

/** Procedural fine brushed antique-brass texture so inlaid trim rings gleam richly without HDRI. */
function makeBrushedBrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 64)
  g.addColorStop(0, '#B78832')
  g.addColorStop(0.32, '#F5DC95')
  g.addColorStop(0.55, '#D8AC54')
  g.addColorStop(0.82, '#EBC979')
  g.addColorStop(1, '#A4782A')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 90; i++) {
    const y = hash(i * 9.13) * 64
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 246, 210, 0.19)' : 'rgba(92, 62, 16, 0.16)'
    ctx.fillRect(0, y, 256, 1)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.repeat.set(12, 1)
  tex.anisotropy = 4
  return tex
}

/** High-resolution engraved antique-brass collector plaque for CQU Huxi Snow Globe. */
function makeEngravedPlaqueTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const ctx = c.getContext('2d')!

  // Brushed antique brass outer border
  const rim = ctx.createLinearGradient(0, 0, 1024, 256)
  rim.addColorStop(0, '#CFA049')
  rim.addColorStop(0.35, '#F6DF9A')
  rim.addColorStop(0.68, '#D2A34C')
  rim.addColorStop(1, '#F1D486')
  ctx.fillStyle = rim
  ctx.fillRect(0, 0, 1024, 256)

  // Deep hand-rubbed bronze-walnut recessed face
  const face = ctx.createRadialGradient(512, 118, 40, 512, 128, 540)
  face.addColorStop(0, '#3C2415')
  face.addColorStop(0.65, '#2A180E')
  face.addColorStop(1, '#1D1008')
  ctx.fillStyle = face
  ctx.fillRect(14, 14, 996, 228)

  // Double engraved antique-gold filigree border
  ctx.strokeStyle = '#EBC876'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, 976, 208)
  ctx.strokeStyle = 'rgba(246, 223, 154, 0.56)'
  ctx.lineWidth = 1.6
  ctx.strokeRect(34, 34, 956, 188)

  // Four ornamental corner brass rivets
  for (const [rx, ry] of [
    [52, 52],
    [972, 52],
    [52, 204],
    [972, 204],
  ]) {
    const rg = ctx.createRadialGradient(rx - 3, ry - 3, 1, rx, ry, 10)
    rg.addColorStop(0, '#FFF2C4')
    rg.addColorStop(0.55, '#D8A951')
    rg.addColorStop(1, '#6C4B18')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(rx, ry, 9, 0, Math.PI * 2)
    ctx.fill()
  }

  // Engraved ornamental divider rule
  ctx.strokeStyle = 'rgba(238, 200, 114, 0.52)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(210, 152)
  ctx.lineTo(814, 152)
  ctx.stroke()

  // Crisp Chinese engraved title
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 72px "Noto Serif CJK SC", "Songti SC", Georgia, serif'
  ctx.fillStyle = 'rgba(10, 5, 2, 0.64)'
  ctx.fillText('重庆大学虎溪 · 冬日初雪', 514, 101, 880)
  ctx.fillStyle = '#FDECBA'
  ctx.fillText('重庆大学虎溪 · 冬日初雪', 512, 98, 880)

  // Engraved refined English subtitle
  ctx.font = '600 29px "Cinzel", "Times New Roman", Georgia, serif'
  ctx.fillStyle = '#E5BF6E'
  ctx.fillText('FIRST SNOW CRYSTAL GLOBE  ·  1929', 512, 185, 860)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Sculpted scalloped 6-lobe drooping evergreen spruce bough tier geometry (y in [0, 1], base r ≈ 1). */
function makeSpruceBoughGeo(): THREE.BufferGeometry {
  const segs = 24
  const rings = 5
  const pos: number[] = []
  const idx: number[] = []
  for (let iy = 0; iy <= rings; iy++) {
    const t = iy / rings
    const baseR = Math.pow(1 - t, 0.88)
    const yBase = t
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2
      const lobe = 0.5 + 0.5 * Math.cos(a * 6)
      const flare = (1 - t) * (0.17 * lobe - 0.04)
      const r = Math.max(0.004, baseR + flare)
      const droop = -0.11 * (1 - t) * (1 - t) * lobe
      pos.push(Math.cos(a) * r, yBase + droop, Math.sin(a) * r)
    }
  }
  const stride = segs + 1
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iy * stride + ix
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const botCenter = pos.length / 3
  pos.push(0, 0.06, 0)
  for (let ix = 0; ix < segs; ix++) idx.push(botCenter, ix, ix + 1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted thick puffy overlapping white snow-mantle hood draping each spruce bough tier. */
function makeSnowMantleGeo(): THREE.BufferGeometry {
  const segs = 24
  const rings = 6
  const pos: number[] = []
  const idx: number[] = []
  for (let iy = 0; iy <= rings; iy++) {
    const t = iy / rings
    const sinPuff = Math.sin(t * Math.PI)
    const baseR = Math.pow(1 - t, 0.78) * 0.96 + 0.09 * sinPuff
    const yBase = 0.2 + t * 0.86
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2
      const lobe = 0.5 + 0.5 * Math.cos(a * 6)
      const r = Math.max(0.005, baseR + (1 - t) * 0.16 * lobe)
      const droop = -0.14 * (1 - t) * (1 - t) * lobe + 0.055 * sinPuff * (0.6 + 0.4 * lobe)
      pos.push(Math.cos(a) * r, yBase + droop, Math.sin(a) * r)
    }
  }
  const stride = segs + 1
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = iy * stride + ix
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted puffy 3D snow-blanket pillow dome seated cleanly over roofs, shrubs, rocks & drifts. */
function makeRoofSnowPillowGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const r = Math.hypot(x, z)
    const puffY = y >= 0 ? Math.pow(y, 0.78) : y * 0.48
    const organic = 1 + 0.045 * Math.sin(Math.atan2(z, x) * 3) * r
    p.setXYZ(i, x * organic, puffY - 0.08, z * organic)
  }
  geo.computeVertexNormals()
  return geo
}

/** Build a smooth Catmull-Rom ShapeGeometry in XZ matching huxi-campus lake shapes. */
function makeSmoothWaterSheet(points: number[][], y: number, curveSamples = 100): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
  )
  const pts = curve.getPoints(curveSamples)
  const shape = new THREE.Shape(pts.map((v) => new THREE.Vector2(v.x, -v.z)))
  const geo = new THREE.ShapeGeometry(shape, 4)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  return geo
}

/** Build a polygonal ShapeGeometry in XZ matching huxi-campus river shape. */
function makePolygonWaterSheet(points: number[][], y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))
  const geo = new THREE.ShapeGeometry(shape, 4)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  return geo
}

export function buildHuxiSnowWorld(ctx: HuxiWorldContext): HuxiWorldHandle {
  const group = new THREE.Group()
  group.name = 'huxi-snow-world'

  const sampler = ctx.getSampler(createHuxiSurfaceSampler)
  const depth = ctx.shadowDepth
  const textures: THREE.Texture[] = []

  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()
  const upVec = new THREE.Vector3(0, 1, 0)
  const tmpNorm = new THREE.Vector3()
  const tmpCol = new THREE.Color()

  // Tightly fitted luxury crystal snow globe enclosing Huxi's entire beveled plinth
  // (farthest NE corner [2176, 292] bevel outer radius = 8.572 from (-1.30, +1.50))
  const globeCX = -1.3
  const globeCZ = 1.5
  const globeR = 8.7
  const domeBaseY = -0.38
  const domeScaleY = 0.54

  /** Analytic rolling snowfield elevation outside huxiPerimeter, seamlessly burying plinth skirt. */
  function snowHeight(wx: number, wz: number): number {
    const dx = wx - globeCX
    const dz = wz - globeCZ
    const r = Math.hypot(dx, dz)
    const inPer = insidePolygon(wx, wz, huxiPerimeter)
    const dEdge = distanceToLine(wx, wz, huxiPerimeter, true)

    if (inPer) {
      // Stay safely beneath campus ground (+0.020) inside perimeter; kiss seam smoothly at edge
      return -0.022 + 0.036 * smoothstep(0.24, 0.0, dEdge)
    }

    // Outside campus perimeter: bury cut plinth & rise into sculpted rolling alpine snowhills
    const edgeLift = smoothstep(0.0, 0.72, dEdge)
    const rimTaper = smoothstep(globeR - 0.2, globeR - 1.15, r)

    // Hero camera sits in NORTHEAST (+0.58, -0.81) looking toward SOUTHWEST (-0.58, +0.81):
    // Swell dramatic alpine snowhills across S/SW/W/NW/SE backdrop, keep NE foreground low & open!
    const invR = 1 / Math.max(r, 0.01)
    const backFactor = smoothstep(-0.32, 0.74, (-dx * 0.58 + dz * 0.81) * invR)
    const baseBank = 0.075 + 0.3 * backFactor

    // Multi-frequency velvety wind-carved alpine snow dunes
    const wave1 = Math.sin(wx * 0.56 + wz * 0.44) * Math.cos(wx * 0.34 - wz * 0.6)
    const wave2 = Math.sin(wx * 1.16 - wz * 0.92 + 1.1) * 0.45
    const wave3 = Math.cos(wx * 2.04 + wz * 1.82 - 0.6) * 0.18
    const dunes = (0.5 + 0.5 * (wave1 * 0.65 + wave2 + wave3)) * (0.08 + 0.15 * backFactor)

    const hill = (baseBank + dunes) * edgeLift * rimTaper

    // Smoothly cascade outer snow rim down into the frosted crystal collar (y ≈ -0.35),
    // delaying drop over the 0.12 base bevel right at tight corners so ZERO dark slate leaks out!
    const broadSink = -0.365 * smoothstep(globeR - 0.96, globeR - 0.02, r)
    const cornerSafeSink = -0.365 * smoothstep(globeR - 0.14, globeR - 0.01, r)
    const rimSink = THREE.MathUtils.lerp(cornerSafeSink, broadSink, smoothstep(0.14, 0.3, dEdge))

    return 0.014 + hill + rimSink
  }

  // =========================================================================
  // 1. SCULPTED ROLLING SNOWFIELD MESH (104×32, ZERO BARREN FLAT WHITE DISC!)
  // =========================================================================
  {
    const radSegs = 104
    const ringSegs = 32
    const maxR = globeR - 0.02
    const positions: number[] = []
    const colors: number[] = []
    const indices: number[] = []

    const snowCrest = srgb('#FFFFFF')
    const snowMid = srgb('#EFF6FE')
    const snowValley = srgb('#CEE2F7')

    const cy = snowHeight(globeCX, globeCZ)
    positions.push(globeCX, cy, globeCZ)
    colors.push(snowMid.r, snowMid.g, snowMid.b)

    for (let ir = 1; ir <= ringSegs; ir++) {
      // Concentrate radial detail across sculpted outer snowhills & collar lip
      const u = ir / ringSegs
      const r = maxR * (0.24 * u + 0.76 * Math.pow(u, 0.72))
      for (let ia = 0; ia < radSegs; ia++) {
        const ang = (ia / radSegs) * Math.PI * 2
        const wx = globeCX + Math.cos(ang) * r
        const wz = globeCZ + Math.sin(ang) * r
        const wy = snowHeight(wx, wz)
        positions.push(wx, wy, wz)

        const crestT = smoothstep(0.04, 0.36, wy)
        const rimCool = smoothstep(globeR - 1.2, globeR - 0.06, r) * 0.48
        tmpCol
          .copy(snowValley)
          .lerp(snowMid, smoothstep(-0.04, 0.15, wy))
          .lerp(snowCrest, crestT * 0.86)
        tmpCol.lerp(snowValley, rimCool)
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b)
      }
    }

    for (let ia = 0; ia < radSegs; ia++) {
      const next = (ia + 1) % radSegs
      indices.push(0, 1 + next, 1 + ia)
    }
    for (let ir = 1; ir < ringSegs; ir++) {
      const rowA = 1 + (ir - 1) * radSegs
      const rowB = 1 + ir * radSegs
      for (let ia = 0; ia < radSegs; ia++) {
        const next = (ia + 1) % radSegs
        indices.push(rowA + ia, rowA + next, rowB + next, rowA + ia, rowB + next, rowB + ia)
      }
    }

    const terrainGeo = new THREE.BufferGeometry()
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    terrainGeo.setIndex(indices)
    terrainGeo.computeVertexNormals()

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.02,
    })
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
    terrainMesh.receiveShadow = true
    group.add(terrainMesh)
  }

  // =========================================================================
  // 2. LATHE-TURNED DARK-WALNUT & BRUSHED-GOLD PEDESTAL + ENGRAVED PLAQUE
  // =========================================================================
  const walnutTex = makeWalnutTexture()
  const brassTex = makeBrushedBrassTexture()
  const plaqueTex = makeEngravedPlaqueTexture()
  textures.push(walnutTex, brassTex, plaqueTex)

  const walnutMat = new THREE.MeshPhysicalMaterial({
    map: walnutTex,
    color: srgb('#E8D4C2'),
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.64,
    clearcoatRoughness: 0.22,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    map: brassTex,
    color: srgb('#F3D58C'),
    roughness: 0.24,
    metalness: 0.46,
    emissive: srgb('#4D340C'),
    emissiveIntensity: 0.18,
  })

  // Classic 96-segment ogee mahogany/walnut pedestal (y = -1.25 .. -0.38), enclosing base slab (-0.64)
  const pedestalPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.25),
    new THREE.Vector2(globeR + 0.58, -1.25),
    new THREE.Vector2(globeR + 0.63, -1.21),
    new THREE.Vector2(globeR + 0.63, -1.14),
    new THREE.Vector2(globeR + 0.52, -1.09), // lower brass trim ring seat
    new THREE.Vector2(globeR + 0.46, -1.01),
    new THREE.Vector2(globeR + 0.36, -0.93), // graceful ogee waist cove
    new THREE.Vector2(globeR + 0.43, -0.82),
    new THREE.Vector2(globeR + 0.47, -0.71), // stately convex belly (plaque seat)
    new THREE.Vector2(globeR + 0.39, -0.58),
    new THREE.Vector2(globeR + 0.25, -0.5), // refined upper cove neck
    new THREE.Vector2(globeR + 0.22, -0.43), // upper brass collar bezel seat
    new THREE.Vector2(globeR + 0.16, -0.38), // top walnut lip cradling crystal collar
    new THREE.Vector2(globeR + 0.02, -0.38),
    new THREE.Vector2(globeR - 0.08, -0.43),
    new THREE.Vector2(0.0, -0.43), // solid closed inner walnut bowl floor
  ]
  const pedestalGeo = new THREE.LatheGeometry(pedestalPts, 96)
  const pedestalMesh = new THREE.Mesh(pedestalGeo, walnutMat)
  pedestalMesh.position.set(globeCX, 0, globeCZ)
  pedestalMesh.receiveShadow = true
  pedestalMesh.castShadow = true
  pedestalMesh.customDepthMaterial = depth
  group.add(pedestalMesh)

  // Three inlaid brushed antique-brass trim rings merged into a single draw call
  {
    const ringParts: THREE.BufferGeometry[] = []
    for (const [ringR, tubeR, y, ySquash] of [
      [globeR + 0.2, 0.056, -0.432, 0.86],
      [globeR + 0.37, 0.022, -0.935, 0.9],
      [globeR + 0.53, 0.055, -1.095, 0.86],
    ] as [number, number, number, number][]) {
      const rg = new THREE.TorusGeometry(ringR, tubeR, 16, 96)
      rg.rotateX(Math.PI / 2)
      rg.scale(1, ySquash, 1)
      rg.translate(globeCX, y, globeCZ)
      ringParts.push(rg)
    }
    const brassRingsMesh = new THREE.Mesh(mergeUniformParts(ringParts, true), brassMat)
    brassRingsMesh.receiveShadow = true
    group.add(brassRingsMesh)
  }

  // Sparkling frosted-crystal base collar ring where the blown glass dome meets walnut pedestal
  const collarMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 0 },
    },
    vertexShader: `
      varying vec3 vViewN;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vViewN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMood;
      varying vec3 vViewN;
      varying vec3 vWorldPos;
      void main() {
        vec3 nV = normalize(vViewN);
        float ndv = clamp(abs(nV.z), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 1.85);
        float topLight = smoothstep(-0.2, 0.9, nV.y);
        vec2 g = floor(vWorldPos.xz * 26.0);
        float rnd = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5453);
        float glint = pow(max(0.0, sin(uTime * 2.2 + rnd * 28.0)), 14.0) * step(0.84, rnd);
        vec3 dayCol = mix(vec3(0.82, 0.92, 0.99), vec3(1.0, 1.0, 1.0), 0.45 + 0.55 * max(rim, topLight));
        vec3 nightCol = mix(vec3(0.42, 0.66, 0.92), vec3(0.86, 0.95, 1.0), 0.35 + 0.65 * max(rim, topLight));
        vec3 col = mix(dayCol, nightCol, uMood) + vec3(0.95, 0.99, 1.0) * glint * 0.65;
        float alpha = clamp(0.64 + 0.30 * rim + glint * 0.2, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  const collarGeo = new THREE.TorusGeometry(globeR + 0.02, 0.125, 18, 96)
  collarGeo.rotateX(Math.PI / 2)
  collarGeo.scale(1, 0.68, 1)
  collarGeo.computeVertexNormals()
  const collarMesh = new THREE.Mesh(collarGeo, collarMat)
  collarMesh.position.set(globeCX, -0.355, globeCZ)
  collarMesh.renderOrder = 6
  group.add(collarMesh)

  // Engraved antique-brass plaque on the NNE-to-NNW front-right pedestal belly arc:
  // Hero NE camera sits at yaw = 0.62 (+X, -Z); placing plaque at az = -0.02 projects to ~65.5..76.6% X, 75.5..86.1% Y
  // (100% clear to the right and above the bottom-center View Switch bar, with all 4 face corners +0.13 proud of belly!)
  const plaqueAz = -0.02
  const plaqueDist = globeR + 0.57
  const plaqueGroup = new THREE.Group()
  plaqueGroup.position.set(
    globeCX + Math.sin(plaqueAz) * plaqueDist,
    -0.74,
    globeCZ - Math.cos(plaqueAz) * plaqueDist,
  )
  plaqueGroup.rotation.order = 'YXZ'
  // Local +Z faces outward toward NE camera (+Y tilted cleanly upward); local +X reads left-to-right on screen
  plaqueGroup.rotation.y = Math.PI - 0.04
  plaqueGroup.rotation.x = -0.32

  const cradleBack = new THREE.Mesh(new THREE.BoxGeometry(3.64, 0.78, 0.48), walnutMat)
  cradleBack.position.set(0, 0, -0.22)
  const brassFrame = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.72, 0.12), brassMat)
  brassFrame.position.set(0, 0, -0.01)

  const plaqueFaceMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    roughness: 0.27,
    metalness: 0.32,
    emissiveMap: plaqueTex,
    emissive: srgb('#F7DA8F'),
    emissiveIntensity: 0.16,
  })
  const plaqueFace = new THREE.Mesh(plaqueBox(3.44, 0.66, 0.05), [brassMat, plaqueFaceMat])
  plaqueFace.name = 'collector-inscription'
  plaqueFace.position.set(0, 0, 0.045)
  plaqueGroup.add(cradleBack, brassFrame, plaqueFace)
  group.add(plaqueGroup)

  // Reserve Yun Lake winter pavilion promontory before roof sampling
  const pavWorld = mapPoint([1744, 658])

  // =========================================================================
  // 3. THICK PHYSICAL 3D SCULPTED ROOF SNOW-BLANKETS (VIA SURFACE SAMPLER)
  // =========================================================================
  interface RoofCap {
    x: number
    y: number
    z: number
    rx: number
    ry: number
    rz: number
    dx: number
    dz: number
    yaw: number
    tone: number
  }
  const roofCaps: RoofCap[] = []
  const coveredKeys = new Set<string>()
  const coverKey = (wx: number, wz: number) => `${Math.round(wx * 8)},${Math.round(wz * 8)}`

  const pushRoofPillow = (wx: number, wz: number, seed: number) => {
    if (Math.hypot(wx - pavWorld.x, wz - pavWorld.z) < 0.26) return
    if (Math.hypot(wx - landmarks.fountain.x, wz - landmarks.fountain.z) < 0.52) return
    const hit = sampler.sample(wx, wz)
    // Filter strictly to elevated campus buildings & East Gate canopy (skip flat tracks/courts/bridges)
    if (!hit || hit.kind !== 'arch' || hit.height < 0.19) return
    const slope = Math.hypot(hit.dx, hit.dz)
    if (slope > 0.86) return

    const probe = 0.095
    let dropX = 0
    let dropZ = 0
    let edgeDrops = 0
    for (const [ox, oz] of [
      [probe, 0],
      [-probe, 0],
      [0, probe],
      [0, -probe],
    ]) {
      const nh = sampler.sample(wx + ox, wz + oz)
      if (!nh || nh.kind !== 'arch' || nh.height < hit.height - 0.055) {
        edgeDrops++
        dropX += ox
        dropZ += oz
      }
    }

    const hScale = smoothstep(0.19, 0.55, hit.height)
    const isEdge = edgeDrops > 0
    // Thick tactile 3D sculpted white snow pillows (0.075 .. 0.13), clearly readable in overview & close-ups
    const thickness = isEdge
      ? (0.076 + hash(seed * 3.7) * 0.028) * (0.9 + 0.1 * hScale)
      : (0.094 + hash(seed * 5.3) * 0.036) * (0.88 + 0.12 * hScale)

    const baseRad = isEdge
      ? 0.118 + hash(seed * 7.1) * 0.036
      : 0.148 + hash(seed * 11.3) * 0.044

    const overhang = isEdge ? 0.013 / Math.max(1, edgeDrops) : 0
    roofCaps.push({
      x: wx + dropX * overhang,
      y: hit.height - 0.004,
      z: wz + dropZ * overhang,
      rx: baseRad * (0.92 + hash(seed * 13.7) * 0.18),
      ry: thickness,
      rz: baseRad * (0.92 + hash(seed * 17.3) * 0.18),
      dx: hit.dx,
      dz: hit.dz,
      yaw: hash(seed * 23.1) * Math.PI * 2,
      tone: hash(seed * 29.7),
    })
    coveredKeys.add(coverKey(wx, wz))
  }

  let sampleIdx = 1
  const roofStep = 0.165
  for (let wx = -8.0; wx <= 5.45; wx += roofStep) {
    for (let wz = -4.4; wz <= 7.45; wz += roofStep) {
      const jx = wx + (hash(sampleIdx * 1.93) - 0.5) * 0.042
      const jz = wz + (hash(sampleIdx * 2.71) - 0.5) * 0.042
      pushRoofPillow(jx, jz, sampleIdx++)
    }
  }

  // Guarantee narrow campusMasses wings, East Core landmarks, and East Gate canopy wear thick 3D caps
  for (const mass of campusMasses) {
    const c = mapPoint([mass[1], mass[2]])
    if (!coveredKeys.has(coverKey(c.x, c.z))) pushRoofPillow(c.x, c.z, sampleIdx++)
  }
  for (const rs of ctx.roofSeats) {
    if (!coveredKeys.has(coverKey(rs.x, rs.z))) pushRoofPillow(rs.x, rs.z, sampleIdx++)
  }
  for (const key of [
    'library',
    'art',
    'humanities',
    'teaching',
    'firstLab',
    'secondLab',
    'administration',
    'information',
    'sports',
    'eastGate',
  ] as const) {
    const lm = landmarks[key]
    if (!coveredKeys.has(coverKey(lm.x, lm.z))) pushRoofPillow(lm.x, lm.z, sampleIdx++)
  }

  if (roofCaps.length > 0) {
    const pillowGeo = makeRoofSnowPillowGeo()
    const pillowMat = new THREE.MeshStandardMaterial({
      color: srgb('#FFFFFF'),
      roughness: 0.56,
      metalness: 0.02,
    })
    const roofMesh = new THREE.InstancedMesh(pillowGeo, pillowMat, roofCaps.length)
    roofMesh.castShadow = true
    roofMesh.receiveShadow = true
    roofMesh.customDepthMaterial = depth

    const roofSnowTones = ['#FFFFFF', '#F6FAFF', '#EEF6FF', '#FAFDFF']
    const qTilt = new THREE.Quaternion()
    const qYaw = new THREE.Quaternion()
    for (let i = 0; i < roofCaps.length; i++) {
      const rc = roofCaps[i]
      tmpNorm.set(-rc.dx, 1, -rc.dz).normalize()
      qTilt.setFromUnitVectors(upVec, tmpNorm)
      qYaw.setFromAxisAngle(upVec, rc.yaw)
      q.copy(qTilt).multiply(qYaw)
      p.set(rc.x, rc.y, rc.z)
      s.set(rc.rx, rc.ry, rc.rz)
      roofMesh.setMatrixAt(i, m.compose(p, q, s))
      roofMesh.setColorAt(
        i,
        tmpCol.set(roofSnowTones[Math.floor(rc.tone * roofSnowTones.length) % roofSnowTones.length]),
      )
    }
    group.add(roofMesh)
  }

  // =========================================================================
  // 4. LUSH 1.48× 3-TIER DROOPING SNOW-HEAVY WINTER SPRUCES & FROSTED FOREST
  // =========================================================================
  interface SpruceSpec {
    x: number
    y: number
    z: number
    r: number
    h: number
    seed: number
  }
  const spruces: SpruceSpec[] = []

  // 4A. Upgrade every Huxi campus tree to a lush 1.48× fuller 3-tier snow-laden spruce
  for (let i = 0; i < ctx.trees.length; i++) {
    const tr = ctx.trees[i]
    if (Math.hypot(tr.x - pavWorld.x, tr.z - pavWorld.z) < 0.28) continue
    const r = Math.max(0.11, tr.radius * 1.48)
    const h = r * (2.35 + hash((i + 1) * 4.3) * 0.48)
    const wy = 0.02 + wetlandRise(tr.x, tr.z)
    spruces.push({ x: tr.x, y: wy, z: tr.z, r, h, seed: i + 1 })
  }

  // 4B. 50 frosted alpine perimeter spruces framing S/SW/W/NW/SE snowhills
  //     (Keep NE foreground sightline ang ∈ [0.12, 1.22] rad low & open!)
  const perimeterTrees: SpruceSpec[] = []
  let seedP = 19291012
  const nextRnd = () => (seedP = (Math.imul(seedP, 1664525) + 1013904223) >>> 0) / 4294967296

  for (let attempt = 0; attempt < 3600 && perimeterTrees.length < 50; attempt++) {
    // ang = 0 is North (-Z), +pi/2 is East (+X), pi is South (+Z), 3pi/2 is West (-X)
    // NE hero camera sits at ang = 0.62 rad
    const ang = nextRnd() * Math.PI * 2
    if (ang > 0.12 && ang < 1.22) continue

    const rad = 2.6 + nextRnd() * (globeR - 0.62 - 2.6)
    const wx = globeCX + Math.sin(ang) * rad
    const wz = globeCZ - Math.cos(ang) * rad
    if (insidePolygon(wx, wz, huxiPerimeter)) continue
    const dEdge = distanceToLine(wx, wz, huxiPerimeter, true)
    if (dEdge < 0.34) continue
    if (Math.hypot(wx - globeCX, wz - globeCZ) > globeR - 0.62) continue

    // Taller majestic alpine pines framing the SW/W/S backdrop hills
    const isBackdrop = wz > 2.2 || wx < -4.2
    const r = isBackdrop ? 0.2 + nextRnd() * 0.11 : 0.16 + nextRnd() * 0.09
    const h = r * (2.28 + nextRnd() * 0.62)

    const minSpacing = r * 1.65
    if (perimeterTrees.some((t) => Math.hypot(t.x - wx, t.z - wz) < Math.max(minSpacing, t.r * 1.5))) {
      continue
    }

    const wy = snowHeight(wx, wz) - 0.028
    perimeterTrees.push({ x: wx, y: wy, z: wz, r, h, seed: 700 + perimeterTrees.length })
  }
  spruces.push(...perimeterTrees)

  // 3 InstancedMeshes for ALL campus + perimeter 3-tier winter spruces
  {
    const nTrees = spruces.length
    const trunkGeo = new THREE.CylinderGeometry(0.014, 0.026, 1, 7)
    const boughGeo = makeSpruceBoughGeo()
    const mantleGeo = makeSnowMantleGeo()

    const trunkMat = new THREE.MeshStandardMaterial({ color: srgb('#4A3020'), roughness: 0.9, metalness: 0.02 })
    const boughMat = new THREE.MeshStandardMaterial({ color: srgb('#FFFFFF'), roughness: 0.78, metalness: 0.02 })
    const mantleMat = new THREE.MeshStandardMaterial({ color: srgb('#FFFFFF'), roughness: 0.55, metalness: 0.02 })

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, nTrees)
    const boughs = new THREE.InstancedMesh(boughGeo, boughMat, nTrees * 3)
    const mantles = new THREE.InstancedMesh(mantleGeo, mantleMat, nTrees * 3)
    trunks.castShadow = boughs.castShadow = mantles.castShadow = true
    trunks.receiveShadow = boughs.receiveShadow = mantles.receiveShadow = true
    trunks.customDepthMaterial = boughs.customDepthMaterial = mantles.customDepthMaterial = depth

    const pinePalette = ['#1A3E32', '#224C3C', '#16342A', '#295744', '#1E4437']
    const snowPalette = ['#FFFFFF', '#F5FAFF', '#EDF5FE']
    const tiers: [number, number, number, number][] = [
      [0.18, 1.18, 0.46, 0.0],
      [0.44, 0.9, 0.42, 0.52],
      [0.69, 0.6, 0.36, 1.05],
    ]

    let bi = 0
    for (let i = 0; i < nTrees; i++) {
      const tr = spruces[i]
      const baseYaw = hash(tr.seed * 7.3) * Math.PI * 2
      const leanX = (hash(tr.seed * 3.1) - 0.5) * 0.05
      const leanZ = (hash(tr.seed * 5.9) - 0.5) * 0.05

      const trunkH = tr.h * 0.42
      p.set(tr.x, tr.y + trunkH * 0.45, tr.z)
      q.setFromEuler(e.set(leanX, baseYaw, leanZ))
      trunks.setMatrixAt(i, m.compose(p, q, s.set(tr.r * 5.2, trunkH, tr.r * 5.2)))

      const pineHex = pinePalette[tr.seed % pinePalette.length]
      const snowHex = snowPalette[tr.seed % snowPalette.length]

      for (let t = 0; t < 3; t++) {
        const [yf, rMul, hMul, yawOff] = tiers[t]
        const ty = tr.y + tr.h * yf
        const tw = tr.r * rMul
        const th = tr.h * hMul
        q.setFromEuler(e.set(leanX, baseYaw + yawOff, leanZ))

        p.set(tr.x, ty, tr.z)
        boughs.setMatrixAt(bi, m.compose(p, q, s.set(tw, th, tw)))
        boughs.setColorAt(bi, tmpCol.set(pineHex))

        p.set(tr.x, ty + th * 0.06, tr.z)
        mantles.setMatrixAt(bi, m.compose(p, q, s.set(tw * 1.03, th * 1.01, tw * 1.03)))
        mantles.setColorAt(bi, tmpCol.set(snowHex))
        bi++
      }
    }
    group.add(trunks, boughs, mantles)
  }

  // 4C. Frosted winter campus shrubs (dark winter boxwood + puffy white snow pillow caps)
  if (ctx.shrubs.length > 0) {
    const bushGeo = new THREE.IcosahedronGeometry(1, 1)
    const capGeo = makeRoofSnowPillowGeo()
    const bushMat = new THREE.MeshStandardMaterial({ color: srgb('#FFFFFF'), roughness: 0.82, metalness: 0.02 })
    const capMat = new THREE.MeshStandardMaterial({ color: srgb('#F7FBFF'), roughness: 0.56, metalness: 0.02 })

    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, ctx.shrubs.length)
    const caps = new THREE.InstancedMesh(capGeo, capMat, ctx.shrubs.length)
    bushes.castShadow = caps.castShadow = true
    bushes.receiveShadow = caps.receiveShadow = true
    bushes.customDepthMaterial = caps.customDepthMaterial = depth

    const shrubGreens = ['#1F4637', '#275341', '#1B3C30']
    for (let i = 0; i < ctx.shrubs.length; i++) {
      const sh = ctx.shrubs[i]
      const r = sh.radius * 1.28
      const h = r * 0.94
      const wy = 0.024 + wetlandRise(sh.x, sh.z)
      q.setFromEuler(e.set(0, hash((i + 1) * 9.7) * Math.PI * 2, 0))
      bushes.setMatrixAt(i, m.compose(p.set(sh.x, wy + h * 0.42, sh.z), q, s.set(r, h * 0.7, r * 0.92)))
      bushes.setColorAt(i, tmpCol.set(shrubGreens[i % shrubGreens.length]))
      caps.setMatrixAt(i, m.compose(p.set(sh.x, wy + h * 0.78, sh.z), q, s.set(r * 0.95, h * 0.56, r * 0.88)))
    }
    group.add(bushes, caps)
  }

  // 4D. 36 Snow-capped alpine granite boulders & 44 organic snowdrifts around perimeter hills
  {
    interface RockSpec {
      x: number
      y: number
      z: number
      rx: number
      ry: number
      rz: number
      yaw: number
      seed: number
    }
    const rocks: RockSpec[] = []
    for (let attempt = 0; attempt < 1600 && rocks.length < 36; attempt++) {
      const ang = nextRnd() * Math.PI * 2
      const rad = 2.65 + nextRnd() * (globeR - 0.55 - 2.65)
      const wx = globeCX + Math.sin(ang) * rad
      const wz = globeCZ - Math.cos(ang) * rad
      if (insidePolygon(wx, wz, huxiPerimeter)) continue
      const dEdge = distanceToLine(wx, wz, huxiPerimeter, true)
      if (dEdge < 0.28 || Math.hypot(wx - globeCX, wz - globeCZ) > globeR - 0.54) continue
      if (rocks.some((rk) => Math.hypot(rk.x - wx, rk.z - wz) < 0.55)) continue

      // Keep NE foreground rocks delicately low so hero sightline stays wide open
      const inNE = ang > 0.12 && ang < 1.22
      const sc = inNE ? 0.11 + nextRnd() * 0.07 : 0.15 + nextRnd() * 0.13
      rocks.push({
        x: wx,
        y: snowHeight(wx, wz),
        z: wz,
        rx: sc * (0.9 + nextRnd() * 0.45),
        ry: sc * (0.55 + nextRnd() * 0.35),
        rz: sc * (0.85 + nextRnd() * 0.45),
        yaw: nextRnd() * Math.PI * 2,
        seed: attempt,
      })
    }

    if (rocks.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(1, 0)
      const rockSnowGeo = makeRoofSnowPillowGeo()
      const rockMat = new THREE.MeshStandardMaterial({ color: srgb('#FFFFFF'), roughness: 0.86, metalness: 0.04 })
      const rockSnowMat = new THREE.MeshStandardMaterial({ color: srgb('#F8FBFF'), roughness: 0.56, metalness: 0.02 })

      const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length)
      const rockCapMesh = new THREE.InstancedMesh(rockSnowGeo, rockSnowMat, rocks.length)
      rockMesh.castShadow = rockCapMesh.castShadow = true
      rockMesh.receiveShadow = rockCapMesh.receiveShadow = true
      rockMesh.customDepthMaterial = rockCapMesh.customDepthMaterial = depth

      const granitePalette = ['#687787', '#7B8A9B', '#5A6878', '#718090']
      for (let i = 0; i < rocks.length; i++) {
        const rk = rocks[i]
        q.setFromEuler(e.set(hash(rk.seed * 2.3) * 0.25, rk.yaw, hash(rk.seed * 4.1) * 0.25))
        rockMesh.setMatrixAt(i, m.compose(p.set(rk.x, rk.y + rk.ry * 0.32, rk.z), q, s.set(rk.rx, rk.ry, rk.rz)))
        rockMesh.setColorAt(i, tmpCol.set(granitePalette[i % granitePalette.length]))
        q.setFromEuler(e.set(0, rk.yaw, 0))
        rockCapMesh.setMatrixAt(
          i,
          m.compose(
            p.set(rk.x, rk.y + rk.ry * 0.72, rk.z),
            q,
            s.set(rk.rx * 0.92, rk.ry * 0.65, rk.rz * 0.92),
          ),
        )
      }
      group.add(rockMesh, rockCapMesh)
    }

    // 44 organic wind-sculpted snowdrifts across the snowy alpine perimeter hills
    const drifts: { x: number; y: number; z: number; rx: number; ry: number; rz: number; yaw: number }[] = []
    for (let attempt = 0; attempt < 1200 && drifts.length < 44; attempt++) {
      const ang = nextRnd() * Math.PI * 2
      const rad = 2.55 + nextRnd() * (globeR - 0.58 - 2.55)
      const wx = globeCX + Math.sin(ang) * rad
      const wz = globeCZ - Math.cos(ang) * rad
      if (insidePolygon(wx, wz, huxiPerimeter)) continue
      const dEdge = distanceToLine(wx, wz, huxiPerimeter, true)
      if (dEdge < 0.16 || Math.hypot(wx - globeCX, wz - globeCZ) > globeR - 0.58) continue
      if (drifts.some((df) => Math.hypot(df.x - wx, df.z - wz) < 0.85)) continue
      const rx = 0.44 + nextRnd() * 0.52
      const rz = 0.3 + nextRnd() * 0.36
      const ry = 0.068 + nextRnd() * 0.092
      drifts.push({ x: wx, y: snowHeight(wx, wz) - 0.02, z: wz, rx, ry, rz, yaw: nextRnd() * Math.PI * 2 })
    }
    if (drifts.length > 0) {
      const driftGeo = makeRoofSnowPillowGeo()
      const driftMat = new THREE.MeshStandardMaterial({ color: srgb('#FFFFFF'), roughness: 0.62, metalness: 0.02 })
      const driftMesh = new THREE.InstancedMesh(driftGeo, driftMat, drifts.length)
      driftMesh.receiveShadow = true
      const driftTones = ['#FFFFFF', '#F3F8FE', '#EAF3FC']
      for (let i = 0; i < drifts.length; i++) {
        const df = drifts[i]
        q.setFromEuler(e.set(0, df.yaw, 0))
        driftMesh.setMatrixAt(i, m.compose(p.set(df.x, df.y, df.z), q, s.set(df.rx, df.ry, df.rz)))
        driftMesh.setColorAt(i, tmpCol.set(driftTones[i % driftTones.length]))
      }
      group.add(driftMesh)
    }
  }

  // =========================================================================
  // 5. 42 WARM VINTAGE SNOW-CAPPED CAMPUS LAMPPOSTS + GAUSSIAN GOLDEN POOLS
  // =========================================================================
  const lampPoolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 localP = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          localP = instanceMatrix * localP;
        #endif
        vec4 wp = modelMatrix * localP;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMood;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        float falloff = exp(-r2 * 4.2) * (1.0 - smoothstep(0.65, 1.0, sqrt(r2)));
        float pulse = 0.94 + 0.06 * sin(uTime * 2.1 + vWorldPos.x * 3.7 + vWorldPos.z * 2.9);
        vec3 coreCol = vec3(1.0, 0.85, 0.48);
        vec3 outerCol = vec3(1.0, 0.62, 0.22);
        vec3 col = mix(outerCol, coreCol, exp(-r2 * 3.2));
        float intensity = mix(0.32, 0.80, uMood) * falloff * pulse;
        gl_FragColor = vec4(col, intensity);
      }
    `,
  })
  const lampHaloMat = new THREE.MeshBasicMaterial({
    color: srgb('#FFC45E'),
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: srgb('#FFEAA8') })

  {
    const lampCoords: THREE.Vector3[] = []
    const tryAddLamp = (x: number, y: number, z: number, minDist = 0.54) => {
      if (lampCoords.length >= 42) return
      if (!insidePolygon(x, z, huxiPerimeter)) return
      if (lampCoords.some((c) => Math.hypot(c.x - x, c.z - z) < minDist)) return
      const hit = sampler.sample(x, z)
      if (!hit || hit.kind === 'arch' || hit.kind === 'water' || hit.height > 0.14) return
      lampCoords.push(new THREE.Vector3(x, Math.max(y, hit.height), z))
    }

    for (const pt of sampleHuxiAvenueLamps(42)) {
      tryAddLamp(pt.x, pt.y, pt.z, 0.52)
    }

    // Top up cleanly to 42 along remaining Huxi surveyed avenues if any sample sat on a bridge/building
    for (const rIdx of [1, 5, 6, 9, 2, 3, 4, 8]) {
      if (lampCoords.length >= 42) break
      const raw = roadPixels[rIdx]
      if (!raw || raw.length < 2) continue
      const curve = new THREE.CatmullRomCurve3(asWorld(raw).map(([x, z]) => new THREE.Vector3(x, 0, z)))
      const n = 10
      for (let i = 1; i < n && lampCoords.length < 42; i++) {
        const u = i / n
        const pt = curve.getPointAt(u)
        const tan = curve.getTangentAt(u)
        const side = i % 2 === 0 ? 1 : -1
        const lx = pt.x - tan.z * 0.24 * side
        const lz = pt.z + tan.x * 0.24 * side
        tryAddLamp(lx, 0.03 + wetlandRise(lx, lz), lz, 0.52)
      }
    }

    const nLamps = lampCoords.length
    if (nLamps > 0) {
      // Merge wrought-iron pole + finial collar + hexagonal lantern hood into 1 InstancedMesh geometry
      const polePart = new THREE.CylinderGeometry(0.011, 0.019, 0.255, 7).translate(0, 0.128, 0)
      const hoodPart = new THREE.ConeGeometry(0.048, 0.038, 6).translate(0, 0.296, 0)
      const lampMetalGeo = mergeUniformParts([polePart, hoodPart], false)
      const lampMetalMat = new THREE.MeshStandardMaterial({
        color: srgb('#202731'),
        roughness: 0.44,
        metalness: 0.56,
      })

      const hoodSnowGeo = new THREE.SphereGeometry(0.044, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55)
      const hoodSnowMat = new THREE.MeshStandardMaterial({ color: srgb('#FFFFFF'), roughness: 0.55, metalness: 0.02 })
      const bulbGeo = new THREE.SphereGeometry(0.031, 8, 8)
      const haloGeo = new THREE.SphereGeometry(0.108, 10, 8)
      const poolGeo = new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2)

      const lampMetals = new THREE.InstancedMesh(lampMetalGeo, lampMetalMat, nLamps)
      const hoodSnows = new THREE.InstancedMesh(hoodSnowGeo, hoodSnowMat, nLamps)
      const bulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, nLamps)
      const halos = new THREE.InstancedMesh(haloGeo, lampHaloMat, nLamps)
      const pools = new THREE.InstancedMesh(poolGeo, lampPoolMat, nLamps)

      lampMetals.castShadow = true
      lampMetals.customDepthMaterial = depth
      pools.renderOrder = 4
      halos.renderOrder = 8

      for (let i = 0; i < nLamps; i++) {
        const c = lampCoords[i]
        q.identity()
        lampMetals.setMatrixAt(i, m.compose(p.set(c.x, c.y, c.z), q, s.set(1, 1, 1)))
        bulbs.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.262, c.z), q, s.set(1, 1, 1)))
        halos.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.262, c.z), q, s.set(1, 1, 1)))
        hoodSnows.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.302, c.z), q, s.set(1, 0.55, 1)))
        pools.setMatrixAt(i, m.compose(p.set(c.x, c.y + 0.011, c.z), q, s.set(1, 1, 1)))
      }
      group.add(lampMetals, hoodSnows, bulbs, halos, pools)
    }
  }

  // =========================================================================
  // 6. 4 DETAILED 3D SNOWMEN (YUN LAKE, JIN LAKE, EAST GATE PLAZA & LIBRARY)
  // =========================================================================
  {
    const snowmanParts: { geo: THREE.BufferGeometry; hex: number }[] = []

    const addSnowman = (wx: number, wy: number, wz: number, facingYaw: number, scale: number) => {
      const rootMat = new THREE.Matrix4().compose(
        new THREE.Vector3(wx, wy, wz),
        new THREE.Quaternion().setFromAxisAngle(upVec, facingYaw),
        new THREE.Vector3(scale, scale, scale),
      )
      const partMat = new THREE.Matrix4()
      const partQ = new THREE.Quaternion()
      const partE = new THREE.Euler()
      const partP = new THREE.Vector3()
      const partS = new THREE.Vector3()

      const pushPart = (
        geo: THREE.BufferGeometry,
        hex: number,
        px: number,
        py: number,
        pz: number,
        sx: number,
        sy: number,
        sz: number,
        rx = 0,
        ry = 0,
        rz = 0,
      ) => {
        partQ.setFromEuler(partE.set(rx, ry, rz))
        partMat.compose(partP.set(px, py, pz), partQ, partS.set(sx, sy, sz))
        partMat.premultiply(rootMat)
        geo.applyMatrix4(partMat)
        snowmanParts.push({ geo, hex })
      }

      const snowHex = 0xfafdff
      const hatHex = 0x1e222a
      const scarfHex = 0xc8282b
      const carrotHex = 0xf2741f
      const twigHex = 0x533622

      // 3 stacked plump snowballs
      pushPart(new THREE.SphereGeometry(1, 12, 10), snowHex, 0, 0.058, 0, 0.076, 0.07, 0.076)
      pushPart(new THREE.SphereGeometry(1, 12, 10), snowHex, 0, 0.148, 0, 0.056, 0.053, 0.056)
      pushPart(new THREE.SphereGeometry(1, 12, 10), snowHex, 0, 0.222, 0, 0.041, 0.04, 0.041)

      // Jaunty charcoal top hat + festive crimson ribbon band
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 12), hatHex, 0, 0.256, 0, 0.054, 0.009, 0.054, -0.06, 0, 0.05)
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 12), hatHex, 0, 0.285, 0, 0.035, 0.054, 0.035, -0.06, 0, 0.05)
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 12), scarfHex, 0, 0.264, 0, 0.037, 0.011, 0.037, -0.06, 0, 0.05)

      // Wrapped crimson wool scarf + fluttering scarf tail
      pushPart(new THREE.TorusGeometry(1, 0.34, 8, 16), scarfHex, 0, 0.187, 0, 0.039, 0.039, 0.037, Math.PI / 2, 0, 0)
      pushPart(new THREE.BoxGeometry(1, 1, 1), scarfHex, 0.035, 0.158, 0.031, 0.019, 0.068, 0.01, -0.18, 0.28, 0.26)

      // Bright orange carrot nose pointing forward (+Z toward NE camera)
      pushPart(new THREE.ConeGeometry(1, 1, 10), carrotHex, 0, 0.221, 0.054, 0.011, 0.046, 0.011, Math.PI / 2, 0, 0)

      // Coal eyes & 3 coat buttons
      for (const sx of [-0.015, 0.015]) {
        pushPart(new THREE.SphereGeometry(1, 7, 6), hatHex, sx, 0.232, 0.037, 0.006, 0.006, 0.006)
      }
      for (const by of [0.165, 0.144, 0.123]) {
        pushPart(new THREE.SphereGeometry(1, 7, 6), hatHex, 0, by, 0.054, 0.0065, 0.0065, 0.0065)
      }

      // Twin angled dark-wood stick arms with forked twigs
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 6), twigHex, -0.074, 0.165, 0.005, 0.0052, 0.09, 0.0052, 0.12, 0, 1.05)
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 6), twigHex, -0.106, 0.187, 0.008, 0.0036, 0.033, 0.0036, 0.1, 0, 0.45)
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 6), twigHex, 0.074, 0.168, 0.008, 0.0052, 0.09, 0.0052, 0.15, 0, -1.02)
      pushPart(new THREE.CylinderGeometry(1, 1, 1, 6), twigHex, 0.106, 0.191, 0.012, 0.0036, 0.033, 0.0036, 0.1, 0, -0.42)
    }

    const placeSnowman = (px: number, py: number, facingYaw: number, scale: number) => {
      const base = mapPoint([px, py])
      let bestX = base.x
      let bestZ = base.z
      let bestY = 0.032 + wetlandRise(base.x, base.z)
      const offsets: [number, number][] = [
        [0, 0],
        [0.1, 0.08],
        [-0.1, 0.08],
        [0.1, -0.08],
        [-0.1, -0.08],
        [0.18, 0],
        [0, 0.18],
        [-0.18, 0],
      ]
      for (const [ox, oz] of offsets) {
        const cx = base.x + ox
        const cz = base.z + oz
        if (Math.hypot(cx - pavWorld.x, cz - pavWorld.z) < 0.34) continue
        const hit = sampler.sample(cx, cz)
        if (hit && hit.kind !== 'arch' && hit.kind !== 'water' && hit.height < 0.085) {
          bestX = cx
          bestZ = cz
          bestY = hit.height
          break
        }
      }
      addSnowman(bestX, bestY, bestZ, facingYaw, scale)
    }

    // All 4 snowmen oriented cleanly toward the NORTHEAST camera (yaw ≈ 2.4..2.7 rad)
    placeSnowman(1805, 728, 2.45, 1.12) // 1. Yun Lake South-East Shore
    placeSnowman(1458, 706, 2.68, 1.08) // 2. Jin Lake Western Green Bank
    placeSnowman(2085, 664, 2.38, 1.12) // 3. East Gate Ceremonial Plaza
    placeSnowman(1715, 756, 2.56, 1.10) // 4. Red-Brick Library Forecourt

    const snowmenMesh = new THREE.Mesh(
      mergeColoredParts(snowmanParts),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.04 }),
    )
    snowmenMesh.castShadow = true
    snowmenMesh.receiveShadow = true
    snowmenMesh.customDepthMaterial = depth
    group.add(snowmenMesh)
  }

  // =========================================================================
  // 7. WARM-LIT CEDAR WINTER PAVILION WITH SNOW PAGODA ROOF OVERLOOKING YUN LAKE
  // =========================================================================
  const pavGlowMat = new THREE.MeshStandardMaterial({
    color: srgb('#FFE29D'),
    emissive: srgb('#FFB447'),
    emissiveIntensity: 1.15,
    roughness: 0.3,
    metalness: 0.05,
  })
  const pavLanternMat = new THREE.MeshBasicMaterial({ color: srgb('#FFCE6B') })
  const pavPoolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMood;
      varying vec2 vUv;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        float glow = exp(-r2 * 3.4) * (1.0 - smoothstep(0.62, 1.0, sqrt(r2)));
        float hearth = 0.93 + 0.07 * sin(uTime * 2.4);
        vec3 col = mix(vec3(1.0, 0.58, 0.18), vec3(1.0, 0.87, 0.52), exp(-r2 * 2.6));
        gl_FragColor = vec4(col, mix(0.36, 0.84, uMood) * glow * hearth);
      }
    `,
  })

  {
    const pavHit = sampler.sample(pavWorld.x, pavWorld.z)
    const pavY = Math.max(0.082, pavHit && pavHit.kind !== 'arch' ? pavHit.height : 0.082)
    const pavGroup = new THREE.Group()
    pavGroup.position.set(pavWorld.x, pavY, pavWorld.z)

    const cedarHex = 0x5c331c
    const darkRoofHex = 0x3b2920
    const snowHex = 0xffffff
    const brassHex = 0xe8c068

    // Merge all static architectural pavilion parts into 1 vertex-colored Mesh
    const pavArchParts: { geo: THREE.BufferGeometry; hex: number }[] = [
      // Raised hexagonal cedar viewing deck & stone plinth foot
      { geo: new THREE.CylinderGeometry(0.165, 0.18, 0.036, 6).translate(0, 0.014, 0), hex: cedarHex },
      // Overhanging dark timber pagoda eaves
      { geo: new THREE.ConeGeometry(0.215, 0.128, 6).translate(0, 0.262, 0), hex: darkRoofHex },
      // Thick 3D sculpted white snow-blanket pagoda roof
      { geo: new THREE.ConeGeometry(0.222, 0.136, 6).translate(0, 0.286, 0), hex: snowHex },
      // Puffy snow-cushion eaves rim
      {
        geo: new THREE.TorusGeometry(0.192, 0.025, 8, 12).rotateX(Math.PI / 2).translate(0, 0.22, 0),
        hex: snowHex,
      },
      // Brushed-gold finial spire
      {
        geo: new THREE.SphereGeometry(0.022, 10, 8).scale(0.85, 1.45, 0.85).translate(0, 0.365, 0),
        hex: brassHex,
      },
    ]

    // Horizontal cedar window mullions
    for (const my of [0.064, 0.118, 0.175]) {
      pavArchParts.push({
        geo: new THREE.TorusGeometry(0.115, 0.006, 6, 6).rotateX(Math.PI / 2).translate(0, my, 0),
        hex: cedarHex,
      })
    }

    // 6 cedar corner pillars + lakeside pilings + 6 hanging warm lanterns (merged)
    const lanternParts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6
      const cx = Math.cos(a) * 0.124
      const cz = Math.sin(a) * 0.124
      pavArchParts.push({
        geo: new THREE.CylinderGeometry(0.012, 0.013, 0.185, 6).translate(cx, 0.118, cz),
        hex: cedarHex,
      })
      pavArchParts.push({
        geo: new THREE.CylinderGeometry(0.011, 0.012, 0.09, 6).translate(Math.cos(a) * 0.15, -0.032, Math.sin(a) * 0.15),
        hex: cedarHex,
      })
      lanternParts.push(
        new THREE.SphereGeometry(0.016, 8, 8)
          .scale(0.9, 1.28, 0.9)
          .translate(Math.cos(a) * 0.182, 0.172, Math.sin(a) * 0.182),
      )
    }

    const pavArchMesh = new THREE.Mesh(
      mergeColoredParts(pavArchParts),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.06 }),
    )
    pavArchMesh.castShadow = true
    pavArchMesh.receiveShadow = true
    pavArchMesh.customDepthMaterial = depth
    pavGroup.add(pavArchMesh)

    // Warm glowing lantern window cabin inside cedar mullions
    const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.112, 0.162, 6), pavGlowMat)
    cabin.position.y = 0.112
    pavGroup.add(cabin)

    // Hanging glowing red-gold winter lanterns under upturned eaves
    const lanternsMesh = new THREE.Mesh(mergeUniformParts(lanternParts, false), pavLanternMat)
    pavGroup.add(lanternsMesh)

    // Warm hearth light pool glowing across the snowy shore around the pavilion
    const pavPool = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88).rotateX(-Math.PI / 2), pavPoolMat)
    pavPool.position.y = 0.012
    pavPool.renderOrder = 4
    pavGroup.add(pavPool)

    group.add(pavGroup)
  }

  // =========================================================================
  // 8. CRYSTALLINE ETCHED SKATING-ICE SHADER ON YUN LAKE, JIN LAKE & HUXI RIVER
  // =========================================================================
  const skatingIceMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 0 },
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
      uniform float uMood;
      uniform vec2 uYunCenter;
      uniform vec2 uJinCenter;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float figureEightTracks(vec2 rel) {
        float figA = abs(length(rel - vec2(0.22, 0.14)) - 0.24);
        float figB = abs(length(rel - vec2(-0.18, -0.16)) - 0.21);
        float figC = abs(length(rel - vec2(0.28, -0.22)) - 0.17);
        float track = (1.0 - smoothstep(0.003, 0.018, figA))
                    + (1.0 - smoothstep(0.003, 0.018, figB))
                    + (1.0 - smoothstep(0.003, 0.016, figC));
        return clamp(track, 0.0, 1.0) * smoothstep(1.30, 0.62, length(rel));
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        vec2 relYun = wp - uYunCenter;
        vec2 relJin = wp - uJinCenter;

        // Crystalline frozen refraction bands across Yun Lake, Jin Lake & Huxi River
        float frostBand = 0.5 + 0.5 * sin(wp.x * 5.2 + sin(wp.y * 4.4) * 1.3);
        float nearestDist = min(length(relYun), length(relJin));
        float deepIce = smoothstep(0.18, 0.95, nearestDist);

        // Crisp etched figure-8 ice-skating blade arcs on both Yun Lake & Jin Lake
        float skateTrack = clamp(figureEightTracks(relYun) + figureEightTracks(relJin), 0.0, 1.0);

        // Specular diamond crystal sweep & animated ice-crystal glints
        float sweep = pow(max(0.0, sin(wp.x * 3.8 - wp.y * 3.2 + uTime * 0.85)), 8.0);
        vec2 cell = floor(wp * 18.0);
        float rnd = hash21(cell);
        float sparkle = step(0.86, rnd) * pow(max(0.0, sin(uTime * 2.6 + rnd * 31.0)), 10.0);

        vec3 dayBase = mix(vec3(0.68, 0.88, 0.98), vec3(0.91, 0.97, 1.0), 0.35 + 0.45 * frostBand);
        vec3 nightBase = mix(vec3(0.18, 0.42, 0.68), vec3(0.58, 0.82, 0.99), 0.35 + 0.45 * frostBand);
        vec3 col = mix(dayBase, nightBase, uMood);

        col = mix(col, vec3(0.96, 0.99, 1.0), skateTrack * 0.60 + deepIce * 0.22);
        col += vec3(0.94, 0.99, 1.0) * (sweep * 0.22 + sparkle * 0.74);

        float alpha = clamp(0.56 + 0.18 * frostBand + skateTrack * 0.26 + sparkle * 0.22, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  // Merge Yun Lake (0.092), Jin Lake (0.084) & Huxi River (0.066) into 1 skating-ice sheet
  {
    const waterIceGeo = mergeUniformParts(
      [
        makeSmoothWaterSheet(huxiLake, 0.092),
        makeSmoothWaterSheet(huxiJinLake, 0.084),
        makePolygonWaterSheet(huxiRiver, 0.066),
      ],
      false,
    )
    const waterIceMesh = new THREE.Mesh(waterIceGeo, skatingIceMat)
    waterIceMesh.renderOrder = 3
    group.add(waterIceMesh)
  }

  // =========================================================================
  // 9. DIAMOND-CLEAR REFRACTIVE CRYSTAL GLASS DOME SHADER (NO DARK MUDDY RIM!)
  // =========================================================================
  // Bake domeScaleY BEFORE recomputing vertex normals so orthographic Fresnel & window arcs are exact
  const domeGeo = new THREE.SphereGeometry(globeR, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.515)
  domeGeo.scale(1, domeScaleY, 1)
  domeGeo.computeVertexNormals()

  const domeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 0 },
      uDomeH: { value: globeR * domeScaleY },
    },
    vertexShader: `
      varying vec3 vViewN;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vViewN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMood;
      uniform float uDomeH;
      varying vec3 vViewN;
      varying vec3 vLocalPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 nV = normalize(vViewN);
        // Orthographic view ray in view space is exact +Z: center stays 100% crystal-clear!
        float ndv = clamp(abs(nV.z), 0.0, 1.0);
        float edge = 1.0 - ndv;

        // 1. Luminous diamond Fresnel rim + double-refraction crystal lip & inner caustic
        float fresnel = pow(edge, 3.2);
        float outerLip = smoothstep(0.76, 0.98, edge);
        float innerCaustic = exp(-pow((ndv - 0.25) / 0.085, 2.0));

        // 2. Two crisp curved studio window reflection arcs + twinkling diamond crown star-glint
        float radXY = length(nV.xy);
        float az = atan(nV.y, nV.x);

        float arc1Az = smoothstep(1.78, 2.04, az) * smoothstep(2.74, 2.48, az);
        float arc1Rad = smoothstep(0.50, 0.59, radXY) * smoothstep(0.76, 0.67, radXY);
        float arc1Window = arc1Az * arc1Rad * (0.85 + 0.15 * sin((az - 2.25) * 14.0));

        float arc2Az = smoothstep(0.24, 0.46, az) * smoothstep(1.06, 0.82, az);
        float arc2Rad = smoothstep(0.68, 0.75, radXY) * smoothstep(0.87, 0.80, radXY);
        float arc2Window = arc2Az * arc2Rad;

        vec3 glintDir = normalize(vec3(-0.34, 0.56, 0.75));
        float starGlint = pow(max(dot(nV, glintDir), 0.0), 84.0) * (0.82 + 0.18 * sin(uTime * 1.9));

        // 3. Sparkling crystalline frost dust kissing the lower glass collar
        float hNorm = clamp(vLocalPos.y / max(uDomeH, 0.1), 0.0, 1.0);
        float collarBand = smoothstep(0.22, 0.0, hNorm);
        float frostNoise = 0.5 + 0.5 * sin(vLocalPos.x * 4.5 + sin(vLocalPos.z * 4.2) * 1.4);
        float frostMist = collarBand * (0.28 + 0.42 * frostNoise) * (0.35 + 0.65 * edge);
        vec2 dustCell = floor(vec2(atan(vLocalPos.z, vLocalPos.x) * 42.0, vLocalPos.y * 28.0));
        float dustRnd = hash21(dustCell);
        float frostSparkle = collarBand * step(0.88, dustRnd)
                           * pow(max(0.0, sin(uTime * 2.8 + dustRnd * 37.0)), 12.0);

        // Luminous diamond-white & crystal sapphire-blue palette (ZERO dark/muddy rim!)
        vec3 skyCrystal = mix(vec3(0.76, 0.91, 1.0), vec3(0.54, 0.80, 1.0), uMood);
        vec3 sapphireEdge = mix(vec3(0.50, 0.78, 0.98), vec3(0.42, 0.72, 0.98), uMood);
        vec3 diamondWhite = vec3(0.99, 0.998, 1.0);

        vec3 col = mix(skyCrystal, diamondWhite, clamp(fresnel * 0.75 + innerCaustic * 0.55, 0.0, 1.0));
        col = mix(col, sapphireEdge, outerLip * 0.52);
        float specMask = clamp(arc1Window * 0.92 + arc2Window * 0.68 + starGlint * 1.1 + frostSparkle * 1.2, 0.0, 1.0);
        col = mix(col, diamondWhite, specMask);

        float rimAlpha = fresnel * mix(0.52, 0.62, uMood)
                       + outerLip * mix(0.28, 0.24, uMood)
                       + innerCaustic * 0.14;
        float alpha = clamp(
          rimAlpha
          + arc1Window * mix(0.46, 0.54, uMood)
          + arc2Window * mix(0.28, 0.36, uMood)
          + starGlint * 0.58
          + frostMist * 0.24
          + frostSparkle * 0.62,
          0.0,
          0.84
        );

        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const domeMesh = new THREE.Mesh(domeGeo, domeMat)
  domeMesh.position.set(globeCX, domeBaseY, globeCZ)
  domeMesh.raycast = () => {}
  domeMesh.renderOrder = 12
  group.add(domeMesh)

  // =========================================================================
  // 10. ZERO-ALLOCATION LIVE SHIMMER & TWILIGHT WARMTH UPDATE
  // =========================================================================
  const update = (time: number, mood: number) => {
    domeMat.uniforms.uTime.value = time
    domeMat.uniforms.uMood.value = mood
    collarMat.uniforms.uTime.value = time
    collarMat.uniforms.uMood.value = mood
    skatingIceMat.uniforms.uTime.value = time
    skatingIceMat.uniforms.uMood.value = mood
    lampPoolMat.uniforms.uTime.value = time
    lampPoolMat.uniforms.uMood.value = mood
    pavPoolMat.uniforms.uTime.value = time
    pavPoolMat.uniforms.uMood.value = mood

    const flicker = 0.94 + 0.06 * Math.sin(time * 2.3)
    lampHaloMat.opacity = (0.24 + 0.36 * mood) * flicker
    pavGlowMat.emissiveIntensity = (1.05 + 1.15 * mood) * flicker
    plaqueFaceMat.emissiveIntensity = 0.14 + 0.28 * mood
  }

  return { group, update, textures }
}
