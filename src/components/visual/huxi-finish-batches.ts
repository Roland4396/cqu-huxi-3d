// Keep the survey meshes (and their exact matrices/material classifications) for the
// sculptors. Submit identical primitives by prototype + BRDF instead of by venue.
// A footprint edit repacks existing instance buffers; a mood tick only writes uniforms.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { campusLamplight } from './huxi-lamplight'

type Finish = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial
const LIMIT = 64

export function packCampusInstances(source: THREE.Group, output: THREE.Group,
  foliage: THREE.Object3D[], light: ReturnType<typeof campusLamplight>,
  geos: Set<THREE.BufferGeometry>, mats: Set<THREE.Material>) {
  const organic = new Set(foliage)
  const finishes: Finish[] = []
  const ids = new Map<Finish, number>()
  const colors = new Float32Array(LIMIT * 3), emission = colors.slice(), finish = colors.slice()
  function id(m: Finish) {
    const found = ids.get(m)
    if (found !== undefined) return found
    const next = ids.size
    if (next >= LIMIT) throw new Error('Campus finish palette exhausted')
    finishes.push(m)
    ids.set(m, next)
    return next
  }
  function palette() {
    for (let i=0; i<finishes.length; ++i) {
      const m = finishes[i]
      const j = i * 3
      m.color.toArray(colors, j)
      emission[j] = m.emissive.r * m.emissiveIntensity
      emission[j+1] = m.emissive.g * m.emissiveIntensity
      emission[j+2] = m.emissive.b * m.emissiveIntensity
      finish[j] = m.userData.huxiSurfaceClass
      if (m instanceof THREE.MeshStandardMaterial) {
        finish[j+1] = m.roughness
        finish[j+2] = m.metalness
      }
    }
  }

  function material(pbr: boolean) {
    const m = pbr ? new THREE.MeshStandardMaterial() : new THREE.MeshLambertMaterial()
    light.install(m)
    const install = m.onBeforeCompile.bind(m)
    m.customProgramCacheKey = () => 'huxi-finish-table-v1'
    m.onBeforeCompile = (s, renderer) => {
      install(s, renderer)
      Object.assign(s.uniforms, { hColors: {value:colors}, hEmit:{value:emission}, hFinish:{value:finish} })
      const vary = 'varying vec3 hTint, hRadiance, hSurface;\n'
      s.vertexShader = vary + `
        attribute float hFinishID;
        uniform vec3 hColors[${LIMIT}], hEmit[${LIMIT}], hFinish[${LIMIT}];
      ` + s.vertexShader.replace('void main() {', `void main() {
        int f = int(hFinishID);
        hTint=hColors[f]; hRadiance=hEmit[f]; hSurface=hFinish[f];`)
        .replace('&& huxiClass >', '&& hSurface.x >').replace('&& huxiClass <', '&& hSurface.x <')
      s.fragmentShader = vary + s.fragmentShader
        .replace('huxiMood, huxiClass;', 'huxiMood;\n#define huxiClass hSurface.x\n')
        .replace('vec4( diffuse, opacity )', 'vec4( hTint, opacity )')
        .replace('= emissive;', '= hRadiance;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hSurface.y;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hSurface.z;')
    }
    mats.add(m)
    return m
  }
  const shaders = [material(false), material(true)]
  const leaves = new THREE.Group()
  output.add(leaves)
  type Bucket = { sources: THREE.InstancedMesh[]; targets: THREE.InstancedMesh[] }
  const buckets = new Map<string, Bucket>()
  source.traverse(o => {
    if (!(o instanceof THREE.InstancedMesh)) return
    const key = [o.geometry.id, +o.castShadow, +organic.has(o)].join('/')
    const b = buckets.get(key) ?? {sources:[], targets:[]}
    b.sources.push(o)
    buckets.set(key, b)
    // Keep the CPU source readable by Holo/LEGO; never submit it alongside its batch.
    o.layers.disableAll()
  })
  for (const {sources, targets} of buckets.values()) {
    const first = sources[0], capacity = sources.reduce((sum, s) => sum + s.count, 0)
    for (const shader of shaders) {
      const g = new THREE.BufferGeometry()
      g.index = first.geometry.index
      for (const [k, a] of Object.entries(first.geometry.attributes)) g.setAttribute(k,a)
      g.setAttribute('hFinishID', new THREE.InstancedBufferAttribute(new Float32Array(capacity),1))
      geos.add(g)
      const out = new THREE.InstancedMesh(g,shader,capacity)
      out.castShadow = first.castShadow
      out.receiveShadow = first.receiveShadow
      out.renderOrder = first.renderOrder
      out.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3)
      targets.push(out)
      ;(organic.has(first) ? leaves : output).add(out)
    }
  }
  // Static architecture is already baked into campus coordinates. Leave water,
  // alpha-sorted atlas lettering and the floating swans in their original spaces.
  const slabs = new Map<boolean, THREE.Mesh[]>()
  source.traverse(o => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh ||
        !(o.material instanceof THREE.MeshLambertMaterial || o.material instanceof THREE.MeshStandardMaterial) ||
        o.geometry.index || o.geometry.hasAttribute('color')) return
    let parent = o.parent
    while (parent && parent !== source && parent.name !== 'lake-life') parent = parent.parent
    if (parent !== source) return
    const list = slabs.get(o.castShadow) ?? []
    list.push(o)
    slabs.set(o.castShadow, list)
    o.layers.disableAll()
  })
  const refreshStatic: (() => void)[] = []
  for (const [casts, meshes] of slabs) {
    const atlas = mergeGeometries(meshes.map(m => m.geometry))!
    geos.add(atlas)
    const n = atlas.attributes.position.count
    const slots = new THREE.BufferAttribute(new Float32Array(n),1)
    const targets = shaders.map(shader => {
      const g = new THREE.BufferGeometry()
      for (const [k,a] of Object.entries(atlas.attributes)) g.setAttribute(k,a)
      g.setAttribute('hFinishID', slots)
      g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(n) : new Uint16Array(n),1))
      geos.add(g)
      const out = new THREE.Mesh(g,shader)
      out.castShadow = casts
      out.receiveShadow = true
      output.add(out)
      return out
    })
    refreshStatic.push(() => {
      const counts = [0,0]
      let offset = 0
      for (const out of targets) out.renderOrder = Infinity
      for (const m of meshes) {
        const length = m.geometry.attributes.position.count
        let p = m.parent
        while (p && p !== source && p.visible) p = p.parent
        if (p === source) {
          const mat = m.material as Finish, k = +(mat instanceof THREE.MeshStandardMaterial)
          slots.array.fill(id(mat), offset, offset+length)
          const out = targets[k], indices = out.geometry.index!.array
          for (let j=0; j<length; ++j) indices[counts[k]++] = offset+j
          out.renderOrder = Math.min(out.renderOrder,m.renderOrder)
        }
        offset += length
      }
      slots.needsUpdate = true
      targets.forEach((out,k) => {
        out.visible = counts[k] > 0
        out.geometry.index!.needsUpdate = true
        out.geometry.setDrawRange(0,counts[k])
      })
    })
  }
  function refresh() {
    for (const {sources, targets} of buckets.values()) {
      for (const out of targets) out.count = 0
      for (const s of sources) {
        let p = s.parent
        while (p && p !== source && p.visible) p = p.parent
        if (p !== source) continue // alternate colour/clay index
        const m = s.material as Finish
        const out = targets[+(m instanceof THREE.MeshStandardMaterial)], i = out.count
        out.instanceMatrix.array.set(s.instanceMatrix.array, i*16)
        out.geometry.attributes.hFinishID.array.fill(id(m), i, i+s.count)
        const rgb = out.instanceColor!.array
        if (s.instanceColor) rgb.set(s.instanceColor.array, i*3)
        else rgb.fill(1, i*3, (i+s.count)*3)
        out.count += s.count
      }
      for (const out of targets) {
        out.visible = out.count > 0
        if (!out.visible) continue
        out.instanceMatrix.needsUpdate = out.instanceColor!.needsUpdate = true
        out.geometry.attributes.hFinishID.needsUpdate = true
        out.computeBoundingSphere()
      }
    }
    for (const write of refreshStatic) write()
    palette()
  }
  refresh()
  return {refresh, palette, leaves}
}
