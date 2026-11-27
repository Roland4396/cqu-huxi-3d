import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Bake loose geometry AFTER placed() has measured the transformed compounds.
 * The lake-life group keeps its own coordinate frame for the floating animation.
 * Signs keep their UVs, transparent sorting and individual opacity control. */
export function staticGroup(
  root: THREE.Group,
  owned: Set<THREE.BufferGeometry>,
  shared: Set<THREE.BufferGeometry>,
  tagMesh: (tag: string, mesh: THREE.Mesh, mat: THREE.Material) => void,
) {
  const motion = root.getObjectByName('lake-life')!
  root.updateWorldMatrix(true, true)
  const inv = motion.matrixWorld.clone().invert()
  const buckets = new Map<
    string,
    { owner: THREE.Object3D; tag: string; mat: THREE.Material; casts: boolean; parts: THREE.BufferGeometry[] }
  >()
  const consumed = new Set<THREE.BufferGeometry>()
  const loose: THREE.Mesh[] = []
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o.material instanceof THREE.MeshBasicMaterial)) loose.push(o)
  })
  for (const mesh of loose) {
    let moving = false
    mesh.traverseAncestors((p) => {
      if (p === motion) moving = true
    })
    const tag = mesh.userData.campusTag || '',
      mat = mesh.material as THREE.Material
    const key = [moving, tag, mat.uuid, mesh.castShadow].join('/')
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { owner: moving ? motion : root, tag, mat, casts: mesh.castShadow, parts: [] }
      buckets.set(key, bucket)
    }
    const src = mesh.geometry,
      g = src.index ? src.toNonIndexed() : src.clone()
    // None of these materials samples a texture; omit UVs on both ribbons and solids.
    g.deleteAttribute('uv')
    g.applyMatrix4(moving ? new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld) : mesh.matrixWorld)
    bucket.parts.push(g)
    consumed.add(src)
    mesh.removeFromParent()
  }
  for (const { owner, mat, tag, casts, parts } of buckets.values()) {
    const g = parts.length === 1 ? parts[0] : mergeGeometries(parts)!
    if (parts.length > 1) parts.forEach((p) => p.dispose())
    owned.add(g)
    const mesh = new THREE.Mesh(g, mat)
    g.computeBoundingBox()
    const top = g.boundingBox!.max.y
    // Bank/road paint first, followed by grass, then the three plinth layers.
    // Opaque depth testing still resolves every overlap and the shadow pass.
    mesh.renderOrder = top < .18 ? 1 - top : -1
    mesh.castShadow = casts
    mesh.receiveShadow = true
    owner.add(mesh)
    if (tag && (!(mat instanceof THREE.ShaderMaterial) || g.hasAttribute('color'))) tagMesh(tag, mesh, mat)
  }
  for (const g of consumed)
    if (!shared.has(g)) {
      g.dispose()
      owned.delete(g)
    }
}
