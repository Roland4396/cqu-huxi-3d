// Pointer picking for the mapped Huxi landmarks. Every landmark is tested
// against the same tagged survey geometry that the focus outline draws, so a
// hover or tap resolves to exactly what will be highlighted. The proxies are
// never added to a scene: they hold no GPU resources and cost nothing until
// the first pick, when they are built once.
import * as THREE from 'three'
import type { CampusFocusSource } from './huxi-campus'

interface PickEntry {
  tag: string
  bounds: THREE.Box3
  meshes: THREE.Mesh[]
}

export function createHuxiLandmarkPicker(
  tags: readonly string[],
  getFocusMeshes: (tag: string) => CampusFocusSource | null,
) {
  // Raycasting only reads `side`; this material is never compiled or drawn.
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  const raycaster = new THREE.Raycaster()
  const boxPoint = new THREE.Vector3()
  const hits: THREE.Intersection[] = []
  const candidates: { entry: PickEntry; near: number }[] = []
  let entries: PickEntry[] | undefined

  function build(): PickEntry[] {
    const list: PickEntry[] = []
    for (const tag of new Set(tags)) {
      const source = getFocusMeshes(tag)
      if (!source) continue
      const bounds = new THREE.Box3()
      const meshes: THREE.Mesh[] = []
      for (const batch of source.instances) {
        if (!batch.count) continue
        const mesh = new THREE.InstancedMesh(batch.geometry, material, batch.count)
        mesh.instanceMatrix.array.set(batch.matrices.subarray(0, batch.count * 16))
        mesh.computeBoundingBox()
        if (mesh.boundingBox && !mesh.boundingBox.isEmpty()) bounds.union(mesh.boundingBox)
        meshes.push(mesh)
      }
      for (const geometry of source.statics) {
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        if (geometry.boundingBox && !geometry.boundingBox.isEmpty()) bounds.union(geometry.boundingBox)
        meshes.push(new THREE.Mesh(geometry, material))
      }
      if (meshes.length && !bounds.isEmpty()) list.push({ tag, bounds, meshes })
    }
    return list
  }

  /** The nearest landmark under `ndc` (-1…1) as seen through `camera`. */
  function pick(ndc: THREE.Vector2, camera: THREE.Camera): string | null {
    entries ??= build()
    raycaster.setFromCamera(ndc, camera)
    const ray = raycaster.ray
    candidates.length = 0
    for (const entry of entries) {
      if (!ray.intersectBox(entry.bounds, boxPoint)) continue
      const near = entry.bounds.containsPoint(ray.origin) ? 0 : ray.origin.distanceTo(boxPoint)
      candidates.push({ entry, near })
    }
    candidates.sort((a, b) => a.near - b.near)
    let best: string | null = null
    let bestDistance = Infinity
    for (const { entry, near } of candidates) {
      // A hit inside a box is never closer than the point where the ray enters it.
      if (near >= bestDistance) break
      for (const mesh of entry.meshes) {
        hits.length = 0
        mesh.raycast(raycaster, hits)
        for (const hit of hits) {
          if (hit.distance < bestDistance) {
            bestDistance = hit.distance
            best = entry.tag
          }
        }
      }
    }
    hits.length = 0
    candidates.length = 0
    return best
  }

  function dispose() {
    for (const entry of entries ?? []) {
      for (const mesh of entry.meshes) {
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose()
      }
    }
    entries = undefined
    material.dispose()
  }

  return { pick, dispose }
}
