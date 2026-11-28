import * as THREE from 'three'

/** Ownership boundary: a world's subtree (but not its borrowed campus depth material). */
export function disposeDrawables(root: THREE.Object3D, extra: THREE.Texture[] = [],
  borrowed?: ReadonlySet<THREE.BufferGeometry>) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>()
  const textures = new Set(extra)
  function texture(value: unknown) {
    if (value instanceof THREE.Texture) textures.add(value)
    else if (Array.isArray(value)) value.forEach(texture)
  }
  root.traverse(o => {
    // Mesh/InstancedMesh, Line/LineSegments, Points and Sprite all expose
    // geometry + material. Avoid importing the unused Sprite/Points constructors.
    if ('geometry' in o && 'material' in o) {
      const draw = o as THREE.Mesh
      if (!borrowed?.has(draw.geometry)) geometries.add(draw.geometry)
      const list = Array.isArray(draw.material) ? draw.material : [draw.material]
      for (const m of list) materials.add(m)
    }
    if (o instanceof THREE.InstancedMesh) o.dispose()
  })
  materials.forEach(m => {
    Object.values(m).forEach(texture)
    if (m instanceof THREE.ShaderMaterial) Object.values(m.uniforms).forEach(u => texture(u.value))
    m.dispose()
  })
  geometries.forEach(g => g.dispose())
  textures.forEach(t => t.dispose())
}
