import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Same indexed box, normals, UVs and face finishes; two ranges, not six. */
export function plaqueBox(width: number, height: number, depth: number) {
  const g = new THREE.BoxGeometry(width,height,depth)
  const indices = g.index!.array
  // Move the printed +Z face (face 4) behind the five rim faces in the draw list.
  g.setIndex([...indices.slice(0,24), ...indices.slice(30), ...indices.slice(24,30)])
  g.clearGroups()
  g.addGroup(0,30,0)
  g.addGroup(30,6,1)
  return g
}

/** Sibling, rigid CAD lines on a single compositing layer. Opacity is a vertex
 * attribute so cyan, coral and gold strokes keep their original coverage. */
export function batchStrokes(parent: THREE.Group, ...lines: (THREE.LineSegments | undefined)[]) {
  const parts = lines.filter((l): l is THREE.LineSegments => !!l)
  if (parts.length < 2) return
  for (const l of parts) {
    const m = l.material as THREE.LineBasicMaterial, g = l.geometry
    const rgb = g.getAttribute('color'), n = g.attributes.position.count, rgba = new Float32Array(n*4)
    for (let i=0; i<n; ++i) {
      rgba[i*4] = rgb ? rgb.getX(i) : m.color.r
      rgba[i*4+1] = rgb ? rgb.getY(i) : m.color.g
      rgba[i*4+2] = rgb ? rgb.getZ(i) : m.color.b
      rgba[i*4+3] = m.opacity
    }
    g.setAttribute('color',new THREE.BufferAttribute(rgba,4))
  }
  const geom = mergeGeometries(parts.map(l => l.geometry))!
  const mesh = new THREE.LineSegments(geom,new THREE.LineBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false,
  }))
  mesh.renderOrder = parts[0].renderOrder
  for (const l of parts) {
    l.removeFromParent()
    l.geometry.dispose()
    ;(l.material as THREE.LineBasicMaterial).dispose()
  }
  parent.add(mesh)
}
