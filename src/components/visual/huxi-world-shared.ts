// Shared 3D sculptural helpers used across all 7 CQU Huxi style worlds.
// Coordinator-owned read-only utility module.
import * as THREE from 'three'
import { plaqueBox } from './huxi-world-batch'
import type { campusLamplight } from './huxi-lamplight'
import type { Canopy } from './huxi-clearance'
import type { HuxiSurfaceSampler } from './huxi-surface-sampler'
import { asWorld, roadPixels } from './huxi-layout'
import { wetlandRise } from './huxi-zones-south'

export interface HuxiWorldHandle {
  group: THREE.Group
  update?: (time: number, mood: number) => void
  dispose?: () => void
  textures?: THREE.Texture[]
  stats?: Record<string, number>
}

export interface HuxiWorldContext {
  campusGroup: THREE.Group
  foliageMeshes: THREE.Object3D[]
  outlineCache: Map<number, THREE.BufferGeometry>
  getSampler: (create: typeof import('./huxi-surface-sampler').createHuxiSurfaceSampler) => HuxiSurfaceSampler
  trees: Canopy[]
  shrubs: Canopy[]
  roofSeats: { x: number; y: number; z: number; hex: number }[]
  lamplight: ReturnType<typeof campusLamplight>
  shadowDepth: THREE.MeshDepthMaterial
  groundSeat: (x: number, z: number) => number | null
}

export { huxiHash as hash } from './huxi-layout'

export function scalePoly(pts: number[][], cx: number, cz: number, s: number): number[][] {
  return pts.map(([x, z]) => [cx + (x - cx) * s, cz + (z - cz) * s])
}

/** Build crisp 3D architectural edge wireframes (EdgesGeometry) from visible architecture in campusGroup. */
export function buildHuxiArchOutlines(
  ctx: HuxiWorldContext, hex: number | string, opacity: number, threshold = 22,
) {
  let geo = ctx.outlineCache.get(threshold)
  if (!geo) {
    geo = traceEdges(ctx.campusGroup, ctx.foliageMeshes, threshold)
    ctx.outlineCache.set(threshold, geo)
  }
  const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(hex), transparent: opacity < 1, opacity })
  const lines = new THREE.LineSegments(geo, mat)
  lines.renderOrder = 2
  return lines
}

function traceEdges(campusGroup: THREE.Group, foliageMeshes: THREE.Object3D[], threshold: number) {
  const pts: number[] = []
  const foliageSet = new Set<THREE.Object3D>(foliageMeshes)
  const instMat = new THREE.Matrix4()
  const worldMat = new THREE.Matrix4()
  const v0 = new THREE.Vector3()
  const v1 = new THREE.Vector3()

  campusGroup.updateMatrixWorld(true)
  campusGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    if (foliageSet.has(obj)) return
    if (obj.name === 'campus-letterpress') return
    let p: THREE.Object3D | null = obj
    while (p && p !== campusGroup) {
      if (!p.visible) return
      p = p.parent
    }
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
    if (!mat || mat instanceof THREE.ShaderMaterial) return
    const cls = Number(mat.userData?.huxiSurfaceClass ?? 0)
    // Only outline architectural structures (class 0 or 5 glass), skip ground/roads/foliage/plinth
    if (cls === 1 || cls === 2 || cls === 3 || cls === 4) return

    const g = obj.geometry
    if (!g.attributes.position) return
    const edges = new THREE.EdgesGeometry(g, threshold)
    const ep = edges.attributes.position
    if (obj instanceof THREE.InstancedMesh) {
      for (let i = 0; i < obj.count; i++) {
        obj.getMatrixAt(i, instMat)
        worldMat.multiplyMatrices(obj.matrixWorld, instMat)
        // Skip tiny flat ground decals
        if (worldMat.elements[13] < 0.04 && Math.abs(worldMat.elements[5]) < 0.03) continue
        for (let e = 0; e < ep.count; e += 2) {
          v0.fromBufferAttribute(ep, e).applyMatrix4(worldMat)
          v1.fromBufferAttribute(ep, e + 1).applyMatrix4(worldMat)
          pts.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z)
        }
      }
    } else {
      for (let e = 0; e < ep.count; e += 2) {
        v0.fromBufferAttribute(ep, e).applyMatrix4(obj.matrixWorld)
        v1.fromBufferAttribute(ep, e + 1).applyMatrix4(obj.matrixWorld)
        if (v0.y < 0.03 && v1.y < 0.03) continue
        pts.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z)
      }
    }
    edges.dispose()
  })

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return geo
}

/** Create an engraved canvas-textured plaque box with clean anisotropic typography. */
export function makeHuxiPlaqueMesh(
  text: string,
  sub: string,
  bgHex: string,
  borderHex: string,
  inkHex: string,
  width: number,
  height: number,
  thickness: number,
) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 192
  const ctx = c.getContext('2d')!
  ctx.fillStyle = bgHex
  ctx.fillRect(0, 0, 1024, 192)
  ctx.strokeStyle = borderHex
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, 996, 164)
  ctx.fillStyle = inkHex
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 56px "Noto Serif CJK SC", "Songti SC", serif'
  ctx.fillText(text, 512, 74, 930)
  ctx.font = '600 30px sans-serif'
  ctx.globalAlpha = 0.84
  ctx.fillText(sub, 512, 138, 930)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.42 })
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(borderHex),
    roughness: 0.35,
    metalness: 0.55,
  })
  const mesh = new THREE.Mesh(plaqueBox(width,height,thickness), [sideMat, frontMat])
  mesh.name = 'collector-inscription'
  return { mesh, tex }
}

/** Soft shader-faded Tyndall sunbeam material (no hard rectangular borders!). */
export function makeSoftBeamMaterial(hex: string, opacity: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(hex) },
      uOpacity: { value: opacity },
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
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float sideFade = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
        float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        gl_FragColor = vec4(uColor, sideFade * vertFade * uOpacity);
      }
    `,
  })
}

/** Sample lamp coordinates cleanly along Huxi's surveyed main campus avenues. */
export function sampleHuxiAvenueLamps(count = 40): THREE.Vector3[] {
  const coords: THREE.Vector3[] = []
  const roadIds = [2, 3, 4, 7, 8, 0]
  for (const rIdx of roadIds) {
    const raw = roadPixels[rIdx]
    if (!raw || raw.length < 2) continue
    const world = asWorld(raw)
    const curve = new THREE.CatmullRomCurve3(world.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const n = Math.min(8, Math.max(4, Math.round(curve.getLength() / 1.45)))
    for (let i = 1; i < n && coords.length < count; i++) {
      const u = i / n
      const pt = curve.getPointAt(u)
      const tan = curve.getTangentAt(u)
      const side = i % 2 === 0 ? 1 : -1
      const nx = -tan.z * 0.24 * side
      const nz = tan.x * 0.24 * side
      const lx = pt.x + nx
      const lz = pt.z + nz
      coords.push(new THREE.Vector3(lx, 0.03 + wetlandRise(lx, lz), lz))
    }
  }
  return coords
}
