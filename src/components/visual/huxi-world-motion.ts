import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { wetlandRise } from './huxi-zones-south'
import { asWorld, roadPixels, huxiHash as hash } from './huxi-layout'
import type { CampusStyleId } from '@/utils/campus-style'
import { disposeDrawables } from './huxi-dispose'

export function buildWorldMotion() {
  const root = new THREE.Group()
  const mat4 = new THREE.Matrix4()
  const quat = new THREE.Quaternion()
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()
  const euler = new THREE.Euler()
  const tmpColor = new THREE.Color()
  const tmpPt = new THREE.Vector3()
  const tmpTan = new THREE.Vector3()

  // Lazy shared seasonal particles (anime petals, autumn ginkgo leaves, winter snowfall)
  type ParticleKind = 'anime' | 'autumn' | 'snow'
  interface ParticleBank {
    mesh: THREE.InstancedMesh
    seeds: { x: number; y: number; z: number; speed: number; phase: number }[]
    spanY: number
    floorY: number
    swayX: number
    swayZ: number
    spinA: number
    spinB: number
  }
  const particleBanks = new Map<ParticleKind, ParticleBank>()

  function ensureParticles(kind: ParticleKind): ParticleBank {
    const existing = particleBanks.get(kind)
    if (existing) return existing
    let geo: THREE.BufferGeometry
    let mat: THREE.Material
    let count: number
    let palette: number[]
    let spanY: number
    let floorY: number
    let swayX: number
    let swayZ: number
    let spinA: number
    let spinB: number

    if (kind === 'anime') {
      const s = new THREE.Shape()
      s.moveTo(0, -0.036)
      s.quadraticCurveTo(-0.04, 0.012, -0.014, 0.035)
      s.lineTo(0, 0.024)
      s.quadraticCurveTo(0.038, 0.044, 0.022, -0.002)
      s.closePath()
      geo = new THREE.ShapeGeometry(s, 4)
      mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      ;(mat as THREE.MeshBasicMaterial).forceSinglePass = true
      count = 260
      palette = [0xffc4d8, 0xffe4ee, 0xfff5db, 0xffa8c4]
      spanY = 2.8
      floorY = 0.16
      swayX = 0.45
      swayZ = 0.35
      spinA = 1.4
      spinB = 1.9
    } else if (kind === 'autumn') {
      const s = new THREE.Shape()
      s.moveTo(0, -0.032)
      s.lineTo(0.003, -0.01)
      s.quadraticCurveTo(0.029, -0.008, 0.046, 0.018)
      s.quadraticCurveTo(0.033, 0.044, 0.005, 0.038)
      s.lineTo(0.002, 0.028)
      s.quadraticCurveTo(-0.022, 0.046, -0.045, 0.022)
      s.lineTo(-0.003, -0.01)
      s.closePath()
      geo = new THREE.ShapeGeometry(s, 4)
      mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      count = 320
      palette = [0xf6c632, 0xeba51e, 0xffd95a, 0xdf6422]
      spanY = 2.8
      floorY = 0.14
      swayX = 0.42
      swayZ = 0.35
      spinA = 1.8
      spinB = 2.2
    } else {
      geo = new THREE.OctahedronGeometry(0.032, 0)
      mat = new THREE.MeshBasicMaterial({ color: 0xf7fbff, transparent: true, opacity: 0.94 })
      count = 440
      palette = [0xffffff]
      spanY = 3.4
      floorY = 0.12
      swayX = 0.28
      swayZ = 0.26
      spinA = 1.0
      spinB = 0.8
    }

    const mesh = new THREE.InstancedMesh(geo, mat, count)
    const seeds = Array.from({ length: count }, (_, i) => ({
      x: -1.3 + (hash(i * 3.1 + count) - 0.5) * 14.4,
      y: 0.2 + hash(i * 5.7 + count) * spanY,
      z: 1.4 + (hash(i * 7.3 + count) - 0.5) * 12.2,
      speed: (kind === 'snow' ? 0.26 : 0.18) + hash(i * 11.1 + count) * 0.22,
      phase: hash(i * 17.9 + count) * Math.PI * 2,
    }))
    seeds.forEach((_, i) => mesh.setColorAt(i, tmpColor.setHex(palette[i % palette.length])))
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.visible = false
    root.add(mesh)
    const bank: ParticleBank = { mesh, seeds, spanY, floorY, swayX, swayZ, spinA, spinB }
    particleBanks.set(kind, bank)
    return bank
  }

  // Lazy animated 虎溪「小白」 sightseeing shuttles (autumn, snow, lego)
  let shuttleGroup: THREE.Group | undefined
  let buses: THREE.InstancedMesh | undefined
  let routes: { curve: THREE.CatmullRomCurve3; speed: number; offset: number }[] = []

  function ensureShuttles() {
    if (shuttleGroup) return shuttleGroup
    shuttleGroup = new THREE.Group()
    shuttleGroup.visible = false
    root.add(shuttleGroup)

    const busParts: THREE.BufferGeometry[] = []
    function busPart(w: number, h: number, d: number, x: number, y: number, z: number, hex: number) {
      const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z)
      const rgb = new Float32Array(g.attributes.position.count * 3)
      tmpColor.setHex(hex)
      for (let i = 0; i < rgb.length; i += 3) tmpColor.toArray(rgb, i)
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
      busParts.push(g)
    }
    busPart(0.132, 0.056, 0.31, 0, 0.046, 0, 0xf6f8fa)
    busPart(0.138, 0.015, 0.29, 0, 0.044, 0, 0xa63426)
    busPart(0.14, 0.018, 0.31, 0, 0.136, 0, 0xf6f8fa)
    busPart(0.11, 0.048, 0.014, 0, 0.102, 0.13, 0x5c8492)
    busPart(0.105, 0.016, 0.016, 0, 0.05, 0.156, 0xffe082)
    for (const x of [-0.06, 0.06]) {
      for (const z of [-0.1, 0.045]) {
        busPart(0.011, 0.056, 0.011, x, 0.102, z, 0x4e6268)
        busPart(0.018, 0.036, 0.042, x, 0.019, z, 0x2c3840)
      }
    }
    const busGeo = mergeGeometries(busParts)!
    busParts.forEach((g) => g.dispose())
    routes = [0, 2, 4].map((roadIdx, i) => ({
      curve: new THREE.CatmullRomCurve3(
        asWorld(roadPixels[roadIdx]).map(([x, z]) => new THREE.Vector3(x, 0.042, z)),
        false,
        'centripetal',
      ),
      speed: [0.044, 0.038, 0.041][i],
      offset: [0.08, 0.42, 0.72][i],
    }))
    buses = new THREE.InstancedMesh(busGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), routes.length)
    buses.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    buses.frustumCulled = false
    shuttleGroup.add(buses)
    return shuttleGroup
  }

  function show(id: CampusStyleId) {
    for (const [pk, bank] of particleBanks) bank.mesh.visible = pk === id
    if (id === 'anime' || id === 'autumn' || id === 'snow') {
      ensureParticles(id).mesh.visible = true
    }

    const showShuttles = id === 'autumn' || id === 'snow' || id === 'lego'
    if (showShuttles) ensureShuttles().visible = true
    else if (shuttleGroup) shuttleGroup.visible = false
  }

  function update(time: number, activeStyle: CampusStyleId) {
    if (activeStyle === 'anime' || activeStyle === 'autumn' || activeStyle === 'snow') {
      const bank = particleBanks.get(activeStyle)
      if (bank && bank.mesh.visible) {
        const { mesh, seeds, spanY, floorY, swayX, swayZ, spinA, spinB } = bank
        for (let i = 0; i < seeds.length; i++) {
          const s = seeds[i]
          const y = (((s.y - time * s.speed) % spanY) + spanY) % spanY + floorY
          const x = s.x + Math.sin(time * 0.8 + s.phase) * swayX
          const z = s.z + Math.cos(time * 0.65 + s.phase) * swayZ
          pos.set(x, y, z)
          quat.setFromEuler(euler.set(time * spinA + s.phase, time * spinB, s.phase))
          mat4.compose(pos, quat, scl.set(1, 1, 1))
          mesh.setMatrixAt(i, mat4)
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    }

    if (shuttleGroup?.visible && buses) {
      const yLift = activeStyle === 'lego' ? 0.035 : 0
      for (let i = 0; i < routes.length; i++) {
        const sh = routes[i]
        const raw = (time * sh.speed + sh.offset) % 2
        const forward = raw <= 1
        const u = forward ? raw : 2 - raw
        sh.curve.getPointAt(u, tmpPt)
        const ahead = u > 0.999 ? u - 0.001 : u + 0.001
        sh.curve.getPointAt(ahead, tmpTan).sub(tmpPt)
        if ((ahead > u) !== forward) tmpTan.negate()
        tmpPt.y += wetlandRise(tmpPt.x, tmpPt.z) + yLift
        buses.setMatrixAt(i, mat4.makeRotationY(Math.atan2(tmpTan.x, tmpTan.z)).setPosition(tmpPt))
      }
      buses.instanceMatrix.needsUpdate = true
    }
  }

  return { root, show, update, dispose() {
    disposeDrawables(root)
    particleBanks.clear()
    routes.length = 0
    root.clear()
  } }
}
