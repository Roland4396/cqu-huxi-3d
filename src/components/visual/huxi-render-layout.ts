import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Batch = { material: THREE.Material; meshes: THREE.Mesh[]; plaster: boolean }

/**
 * A colour index (by finish) and a clay index (individually collectible
 * venues, merged plaster background) over the same placed geometry. A batch
 * common to both stays in place. No second campus, lights, atlas or context.
 */
export function compactCampus(
  root: THREE.Group, geos: Set<THREE.BufferGeometry>, foliage: THREE.Object3D[],
  water: THREE.Material, jinWater: THREE.Material, background: Set<THREE.Mesh>,
  plasterFor: (m: THREE.Material) => THREE.Material,
) {
  const organic = new Set(foliage)
  const color = new Map<string, Batch>(), clay = new Map<string, Batch>()
  const sources: THREE.Mesh[] = []
  function append(map: Map<string, Batch>, key: string, m: THREE.Mesh, material: THREE.Material, plaster = false) {
    const batch = map.get(key)
    if (batch) batch.meshes.push(m)
    else map.set(key, { material, meshes: [m], plaster })
  }
  root.traverse(m => {
    if (!(m instanceof THREE.Mesh)) return
    sources.push(m)
    const inst = m instanceof THREE.InstancedMesh
    const mat = m.material === jinWater ? water : m.material
    const key = [m.parent!.id, inst ? m.geometry.id : 'static', m.castShadow, organic.has(m)].join('/')
    append(color, key + '/' + (m.name === 'campus-letterpress' ? 'ink' : mat.uuid), m, mat)
    if (background.has(m)) {
      const plaster = plasterFor(m.material)
      append(clay, key + '/' + plaster.uuid, m, plaster, true)
    } else append(clay, m.uuid, m, m.material)
  })

  // Preserve the local coordinate system of animated swans.
  const parents = new Map(sources.map(m => [m, m.parent!]))
  const lists = new Map<THREE.Object3D, { color: THREE.Group; clay: THREE.Group }>()
  function list(m: THREE.Mesh) {
    const parent = parents.get(m)!
    let groups = lists.get(parent)
    if (!groups) {
      groups = { color: new THREE.Group(), clay: new THREE.Group() }
      lists.set(parent, groups)
      parent.add(groups.color, groups.clay)
    }
    return groups
  }
  function merge({ meshes, material, plaster }: Batch) {
    const first = meshes[0]
    let merged: THREE.Mesh
    if (first instanceof THREE.InstancedMesh) {
      const parts = meshes as THREE.InstancedMesh[]
      const count = parts.reduce((sum, p) => sum + p.count, 0)
      const out = new THREE.InstancedMesh(first.geometry, material, count)
      const rgb = !plaster && parts.some(p => p.instanceColor) ? new Float32Array(3 * count).fill(1) : null
      let offset = 0
      for (const part of parts) {
        out.instanceMatrix.array.set(part.instanceMatrix.array, offset * 16)
        if (rgb && part.instanceColor) rgb.set(part.instanceColor.array, offset * 3)
        offset += part.count
      }
      if (rgb) out.instanceColor = new THREE.InstancedBufferAttribute(rgb, 3)
      out.computeBoundingSphere()
      merged = out
    } else {
      const g = mergeGeometries(meshes.map(m => m.geometry))!
      geos.add(g)
      merged = new THREE.Mesh(g, material)
    }
    merged.castShadow = first.castShadow
    merged.receiveShadow = first.receiveShadow
    merged.renderOrder = Math.min(...meshes.map(m => m.renderOrder))
    if (organic.has(first)) foliage.push(merged)
    return merged
  }
  const shared = new Set(sources)
  for (const [mode, batches] of [['color', color], ['clay', clay]] as const) {
    for (const batch of batches.values()) {
      if (batch.meshes.length === 1) continue
      list(batch.meshes[0])[mode].add(merge(batch))
      for (const m of batch.meshes) shared.delete(m)
    }
  }
  for (const m of sources) if (!shared.has(m)) m.removeFromParent()
  for (const [mode, batches] of [['color', color], ['clay', clay]] as const) {
    for (const { meshes: [first, second] } of batches.values())
      if (!second && !shared.has(first)) list(first)[mode].add(first)
  }
  return (clay: boolean) => {
    for (const group of lists.values()) {
      group.color.visible = !clay
      group.clay.visible = clay
    }
  }
}
