// Spatial vertical-ray triangle index over Huxi campus meshes.
// Exposes exact top surface height, semantic layer ('arch' | 'water' | 'road' | 'turf' | 'plinth'),
// linear RGB color, and slope gradients for true 3D LEGO brick quantization and roof snow blankets.
import * as THREE from 'three'
import { insidePolygon } from './huxi-clearance'
import { huxiLake, huxiJinLake, huxiRiver } from './huxi-world-contours'

export type HuxiSurfaceKind = 'arch' | 'water' | 'road' | 'turf' | 'plinth'

export interface HuxiSurfaceHit {
  height: number
  kind: HuxiSurfaceKind
  r: number
  g: number
  b: number
  dx: number
  dz: number
}

interface Face {
  x: number
  z: number
  y: number
  bx: number
  bz: number
  cx: number
  cz: number
  inv: number
  dx: number
  dz: number
  kind: HuxiSurfaceKind
  r: number
  g: number
  b: number
}

export function createHuxiSurfaceSampler(
  campusGroup: THREE.Group,
  foliageMeshes: THREE.Object3D[],
) {
  const bins = new Map<number, Face[]>()
  const cell = (v: number) => Math.floor(v * 2)
  const key = (x: number, z: number) => x + 128 * z
  const foliageSet = new Set<THREE.Object3D>(foliageMeshes)

  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const instMat = new THREE.Matrix4()
  const worldMat = new THREE.Matrix4()
  const instColor = new THREE.Color()
  const matColor = new THREE.Color()

  campusGroup.updateMatrixWorld(true)

  campusGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    if (foliageSet.has(obj)) return
    if (obj.name === 'campus-letterpress') return
    // Skip hidden clay/color alternate container so we index the natural colored campus once
    let p: THREE.Object3D | null = obj
    while (p && p !== campusGroup) {
      if (!p.visible) return
      p = p.parent
    }

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
    if (!mat) return
    if (mat instanceof THREE.ShaderMaterial) return // Water handled directly by exact water polygons

    const surfaceClass = Number(mat.userData?.huxiSurfaceClass ?? 0)
    if (surfaceClass === 1) return // Foliage material

    let kind: HuxiSurfaceKind = 'arch'
    if (surfaceClass === 2) kind = 'plinth'
    else if (surfaceClass === 3) kind = 'turf'
    else if (surfaceClass === 4) kind = 'road'

    if ('color' in mat && mat.color instanceof THREE.Color) matColor.copy(mat.color)
    else matColor.setHex(0xd8d2c2)

    const inst = obj instanceof THREE.InstancedMesh ? obj : null
    const g = obj.geometry
    const pos = g.attributes.position
    const vcol = g.attributes.color
    if (!pos) return
    const count = inst?.count ?? 1
    const triCount = g.index?.count ?? pos.count

    for (let i = 0; i < count; i++) {
      if (inst) {
        inst.getMatrixAt(i, instMat)
        worldMat.multiplyMatrices(obj.matrixWorld, instMat)
        if (inst.instanceColor) {
          inst.getColorAt(i, instColor)
          instColor.multiply(matColor)
        } else {
          instColor.copy(matColor)
        }
      } else {
        worldMat.copy(obj.matrixWorld)
      }

      for (let j = 0; j < triCount; j += 3) {
        const ia = g.index?.getX(j) ?? j
        const ib = g.index?.getX(j + 1) ?? j + 1
        const ic = g.index?.getX(j + 2) ?? j + 2
        a.fromBufferAttribute(pos, ia).applyMatrix4(worldMat)
        b.fromBufferAttribute(pos, ib).applyMatrix4(worldMat)
        c.fromBufferAttribute(pos, ic).applyMatrix4(worldMat)

        const bx = b.x - a.x
        const bz = b.z - a.z
        const cx = c.x - a.x
        const cz = c.z - a.z
        const det = bx * cz - cx * bz
        if (Math.abs(det) < 1e-10) continue

        let r = inst ? instColor.r : matColor.r
        let gr = inst ? instColor.g : matColor.g
        let bl = inst ? instColor.b : matColor.b
        if (!inst && vcol) {
          r *= vcol.getX(ia)
          gr *= vcol.getY(ia)
          bl *= vcol.getZ(ia)
        }

        const f: Face = {
          x: a.x,
          z: a.z,
          y: a.y,
          bx,
          bz,
          cx,
          cz,
          inv: 1 / det,
          dx: ((b.y - a.y) * cz - (c.y - a.y) * bz) / det,
          dz: (bx * (c.y - a.y) - cx * (b.y - a.y)) / det,
          kind,
          r,
          g: gr,
          b: bl,
        }

        const iz0 = cell(Math.min(a.z, b.z, c.z))
        const iz1 = cell(Math.max(a.z, b.z, c.z))
        const ix0 = cell(Math.min(a.x, b.x, c.x))
        const ix1 = cell(Math.max(a.x, b.x, c.x))
        for (let iz = iz0; iz <= iz1; iz++) {
          for (let ix = ix0; ix <= ix1; ix++) {
            const n = key(ix, iz)
            const list = bins.get(n)
            if (list) list.push(f)
            else bins.set(n, [f])
          }
        }
      }
    }
  })

  function isWater(x: number, z: number): boolean {
    return (
      insidePolygon(x, z, huxiLake) ||
      insidePolygon(x, z, huxiJinLake) ||
      insidePolygon(x, z, huxiRiver)
    )
  }

  function sample(x: number, z: number): HuxiSurfaceHit | null {
    let best: Face | undefined
    let height = -Infinity
    const list = bins.get(key(cell(x), cell(z)))
    if (list) {
      for (const f of list) {
        const dx = x - f.x
        const dz = z - f.z
        const u = (dx * f.cz - dz * f.cx) * f.inv
        const v = (dz * f.bx - dx * f.bz) * f.inv
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue
        const h = f.y + dx * f.dx + dz * f.dz
        if (h > height) {
          best = f
          height = h
        }
      }
    }
    const overWater = isWater(x, z)
    // If a bridge or overhanging building spans water (height > 0.12), keep architecture; otherwise water!
    if (overWater && (!best || best.kind !== 'arch' || height < 0.12)) {
      return {
        height: 0.04,
        kind: 'water',
        r: 0.12,
        g: 0.56,
        b: 0.78,
        dx: 0,
        dz: 0,
      }
    }
    if (!best) return null
    return {
      height,
      kind: best.kind,
      r: best.r,
      g: best.g,
      b: best.b,
      dx: best.dx,
      dz: best.dz,
    }
  }

  return { sample, isWater }
}

export type HuxiSurfaceSampler = ReturnType<typeof createHuxiSurfaceSampler>
