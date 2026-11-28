import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { wetlandRise } from './huxi-zones-south'
import type { campusLamplight } from './huxi-lamplight'
import {
  asWorld,
  landmarks,
  roadPixels,
} from './huxi-layout'
import type { Canopy } from './huxi-clearance'
import type { CampusStyleId } from '@/utils/campus-style'

const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return v - Math.floor(v)
}

/** Bespoke procedural 3D props & animated set-dressing for CQU Huxi's 7 artistic style editions.
 * All geometries are instanced or tightly batched, toggled instantaneously, and cleanly disposed. */
export function buildHuxiStyleProps(
  trees: Canopy[],
  shrubs: Canopy[],
  roofSeats: { x: number; y: number; z: number; hex: number }[],
  foliageMeshes: THREE.Object3D[],
  light: ReturnType<typeof campusLamplight>,
  groundSeat: (x: number, z: number) => number | null,
) {
  const root = new THREE.Group()
  root.name = 'huxi-style-props'
  const ownedGeos: THREE.BufferGeometry[] = []
  const ownedMats: THREE.Material[] = []
  const ownedTexs: THREE.Texture[] = []
  const instancedMeshes: THREE.InstancedMesh[] = []

  const trackGeo = <G extends THREE.BufferGeometry>(g: G): G => (ownedGeos.push(g), g)
  const trackMat = <M extends THREE.Material>(m: M): M => (ownedMats.push(m), m)
  const trackInst = (m: THREE.InstancedMesh) => (instancedMeshes.push(m), m)

  const mat4 = new THREE.Matrix4()
  const quat = new THREE.Quaternion()
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()
  const euler = new THREE.Euler()
  const tmpColor = new THREE.Color()

  function batch(parts: THREE.BufferGeometry[], mat: THREE.Material) {
    const geo = trackGeo(mergeGeometries(parts)!)
    parts.forEach(p => p.dispose())
    return new THREE.Mesh(geo, mat)
  }
  function moving(geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    const mesh = trackInst(new THREE.InstancedMesh(geo, mat, n))
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    return mesh
  }

  // =========================================================================
  // 1. LEGO ARCHITECTURE PROPS (Studs + Brick Trees + Black Display Nameplate)
  // =========================================================================
  const legoGroup = new THREE.Group()
  legoGroup.visible = false
  root.add(legoGroup)

  const legoPlasticMat = trackMat(
    new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.04 }),
  )
  const studList: { x: number; y: number; z: number; hex: number }[] = []
  for (let gx = -7.9; gx <= 5.2; gx += 0.27) {
    for (let gz = -4.3; gz <= 6.8; gz += 0.27) {
      const y = groundSeat(gx, gz)
      if (y === null) continue
      studList.push({
        x: gx,
        y,
        z: gz,
        hex: Math.round((gx + gz) * 4) % 2 === 0 ? 0x2e8b47 : 0x237841,
      })
    }
  }
  studList.push(...roofSeats)

  const studGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.029, 16))
  const studMesh = trackInst(new THREE.InstancedMesh(studGeo, legoPlasticMat, studList.length))
  studList.forEach((s, i) => {
    mat4.makeTranslation(s.x, s.y + 0.0145, s.z)
    studMesh.setMatrixAt(i, mat4)
    studMesh.setColorAt(i, tmpColor.setHex(s.hex))
  })
  studMesh.receiveShadow = true
  legoGroup.add(studMesh)

  // LEGO Brick-Built Layered Round-Plate Trees at exact 82 tree & shrub sites
  const legoTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 1, 8))
  const legoTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6c4a2b, roughness: 0.25 }))
  const legoTrunks = trackInst(new THREE.InstancedMesh(legoTrunkGeo, legoTrunkMat, trees.length))
  const plateGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 12))
  const legoPlates = trackInst(
    new THREE.InstancedMesh(plateGeo, legoPlasticMat, trees.length * 3 + shrubs.length),
  )
  const legoTreeHex = [0x237841, 0x4b9f4a, 0x184632, 0x73b839, 0xe6b800]
  let lpIdx = 0
  trees.forEach((tr, i) => {
    const r = Math.max(0.08, tr.radius)
    const h = 0.22 + r * 1.1, base = 0.02 + wetlandRise(tr.x, tr.z)
    mat4.compose(pos.set(tr.x, base + h * 0.5, tr.z), quat.identity(), scl.set(1, h, 1))
    legoTrunks.setMatrixAt(i, mat4)
    const hex = i < 15 ? 0xf2cd37 : legoTreeHex[i % legoTreeHex.length]
    for (const [hf, rf] of [
      [0.95, 2.2],
      [1.17, 1.65],
      [1.39, 1.05],
    ]) {
      mat4.compose(pos.set(tr.x, base + h * hf, tr.z), quat.identity(), scl.set(r * rf, h * 0.22, r * rf))
      legoPlates.setMatrixAt(lpIdx, mat4)
      legoPlates.setColorAt(lpIdx, tmpColor.setHex(hex))
      lpIdx++
    }
  })
  shrubs.forEach((sh, i) => {
    const r = Math.max(0.045, sh.radius)
    mat4.compose(pos.set(sh.x, wetlandRise(sh.x, sh.z) + 0.02 + r * 0.36, sh.z), quat.identity(), scl.set(r * 1.85, r * 0.72, r * 1.85))
    legoPlates.setMatrixAt(lpIdx, mat4)
    legoPlates.setColorAt(lpIdx, tmpColor.setHex(i % 3 === 0 ? 0x4b9f4a : 0x237841))
    lpIdx++
  })
  legoTrunks.castShadow = legoPlates.castShadow = true
  legoTrunks.receiveShadow = legoPlates.receiveShadow = true
  legoGroup.add(legoTrunks, legoPlates)

  // Black LEGO Architecture glossy printed nameplate tile on east-front plinth border
  const plateCanvas = document.createElement('canvas')
  plateCanvas.width = 1024
  plateCanvas.height = 160
  const pCtx = plateCanvas.getContext('2d')!
  pCtx.fillStyle = '#11151A'
  pCtx.fillRect(0, 0, 1024, 160)
  pCtx.strokeStyle = '#333C46'
  pCtx.lineWidth = 6
  pCtx.strokeRect(10, 10, 1004, 140)
  pCtx.fillStyle = '#F2F0E6'
  pCtx.font = '700 44px "Spline Sans Mono", sans-serif'
  pCtx.textAlign = 'center'
  pCtx.textBaseline = 'middle'
  pCtx.fillText('CHONGQING UNIVERSITY · HUXI CAMPUS', 512, 82)
  const plateTex = new THREE.CanvasTexture(plateCanvas)
  plateTex.colorSpace = THREE.SRGBColorSpace
  ownedTexs.push(plateTex)
  const nameplateGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.08, 0.44))
  const nameplateTop = trackMat(new THREE.MeshBasicMaterial({ map: plateTex }))
  const uv = nameplateGeo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++)
    if (i < 8 || i >= 12) uv.setXY(i, 0.01, 0.5)
  const nameplate = new THREE.Mesh(nameplateGeo, nameplateTop)
  light.print(nameplateTop)
  light.install(legoPlasticMat)
  light.install(legoTrunkMat)
  nameplate.position.set(1.9, -0.05, -4.65)
  nameplate.rotation.y = Math.PI
  legoGroup.add(nameplate)

  // =========================================================================
  // 2. SHAN-SHUI INK SCROLL PROPS (Drifting Song Ink-Mist Ribbons)
  // =========================================================================
  const shanshuiGroup = new THREE.Group()
  shanshuiGroup.visible = false
  root.add(shanshuiGroup)

  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = 512
  cloudCanvas.height = 192
  const cCtx = cloudCanvas.getContext('2d')!
  for (let lobe = 0; lobe < 5; lobe++) {
    cCtx.save()
    cCtx.translate(95 + 80*lobe, 95 + 15*Math.sin(lobe*1.8))
    cCtx.scale(93, 32 + 8*Math.cos(lobe))
    const grad = cCtx.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, 'rgba(255,250,233,0.83)')
    grad.addColorStop(0.52, 'rgba(245,240,220,0.45)')
    grad.addColorStop(1, 'rgba(245,240,220,0)')
    cCtx.fillStyle = grad
    cCtx.fillRect(-1,-1,2,2)
    cCtx.restore()
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas)
  cloudTex.colorSpace = THREE.SRGBColorSpace
  ownedTexs.push(cloudTex)

  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  )
  const mistGeo = trackGeo(new THREE.PlaneGeometry(1, 1))
  mistGeo.rotateX(-Math.PI / 2)
  const mistSpecs: [number, number, number, number, number][] = [
    [1.4, 0.2, 0.62, 3.8, 1.3], // Yun Lake mist
    [-2.4, 0.8, 0.56, 3.5, 1.25], // Jin Lake & garden mist
    [-4.2, 4.4, 0.72, 4.4, 1.5], // Huxi River southwest bend
    [3.8, 2.2, 0.65, 3.8, 1.35], // East river & humanities mist
    [-5.8, -2.5, 0.68, 3.6, 1.3], // Songyuan perimeter mist
    [2.6, -3.6, 0.62, 3.5, 1.25], // North Sports mist
  ]
  const mist = moving(mistGeo, mistMat, mistSpecs.length)
  mistMat.side = THREE.FrontSide
  shanshuiGroup.add(mist)

  // =========================================================================
  // 3. ANIME CEL DIORAMA PROPS (Drifting Petals)
  // =========================================================================
  const animeGroup = new THREE.Group()
  animeGroup.visible = false
  root.add(animeGroup)

  const petal = new THREE.Shape()
  petal.moveTo(0,-0.033)
  petal.quadraticCurveTo(-0.038,0.012,-0.012,0.032)
  petal.lineTo(0,0.023)
  petal.quadraticCurveTo(0.036,0.042,0.020,-0.002)
  petal.closePath()
  const petalGeo = trackGeo(new THREE.ShapeGeometry(petal, 4))
  const petalMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  )
  petalMat.forceSinglePass = true
  const PETAL_COUNT = 240
  const petals = trackInst(new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT))
  const petalSeeds = Array.from({ length: PETAL_COUNT }, (_, i) => ({
    x: -1.4 + (hash(i * 3.1) - 0.5) * 14.2,
    y: 0.3 + hash(i * 5.7) * 2.5,
    z: 1.4 + (hash(i * 7.3) - 0.5) * 11.8,
    speed: 0.22 + hash(i * 11.1) * 0.24,
    phase: hash(i * 17.9) * Math.PI * 2,
  }))
  const petalHex = [0xffd7e5, 0xffe8f0, 0xfff6da, 0xffc1d6]
  petalSeeds.forEach((_, i) => petals.setColorAt(i, tmpColor.setHex(petalHex[i % petalHex.length])))
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  petals.frustumCulled = false
  animeGroup.add(petals)

  // =========================================================================
  // 4. PAPER-CUT LIGHTBOX PROPS (Origami Trees + Concentric Cut-Paper Ripples)
  // =========================================================================
  const papercutGroup = new THREE.Group()
  papercutGroup.visible = false
  root.add(papercutGroup)

  const origamiConeGeo = trackGeo(new THREE.ConeGeometry(0.5, 1.0, 4))
  const origamiTrunkGeo = trackGeo(new THREE.BoxGeometry(0.024, 1, 0.024))
  const origamiMat = trackMat(new THREE.MeshLambertMaterial({ flatShading: true }))
  const origamiTrunkMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x9e7d5b }))
  const origamiTrunks = trackInst(
    new THREE.InstancedMesh(origamiTrunkGeo, origamiTrunkMat, trees.length),
  )
  const origamiCrowns = trackInst(
    new THREE.InstancedMesh(origamiConeGeo, origamiMat, trees.length * 2 + shrubs.length),
  )
  const paperHex = [0xf2eae0, 0xdfd3c0, 0xb6c4ae, 0xd9b69a, 0xece4d5]
  let ocIdx = 0
  trees.forEach((tr, i) => {
    const r = Math.max(0.08, tr.radius)
    const h = 0.22 + r * 1.15
    mat4.compose(pos.set(tr.x, h * 0.5, tr.z), quat.identity(), scl.set(1, h, 1))
    origamiTrunks.setMatrixAt(i, mat4)
    const hex = paperHex[i % paperHex.length]
    for (const [hf, rf, sy] of [
      [1.0, 2.2, 1.75],
      [1.45, 1.45, 1.4],
    ]) {
      quat.setFromEuler(euler.set(0, hash(i + hf) * Math.PI, 0))
      mat4.compose(pos.set(tr.x, h * hf, tr.z), quat, scl.set(r * rf, r * sy, r * rf))
      origamiCrowns.setMatrixAt(ocIdx, mat4)
      origamiCrowns.setColorAt(ocIdx, tmpColor.setHex(hex))
      ocIdx++
    }
  })
  shrubs.forEach((sh, i) => {
    const r = Math.max(0.045, sh.radius)
    quat.setFromEuler(euler.set(0, hash(i * 3) * Math.PI, 0))
    mat4.compose(pos.set(sh.x, 0.075, sh.z), quat, scl.set(r * 1.9, r * 1.35, r * 1.9))
    origamiCrowns.setMatrixAt(ocIdx, mat4)
    origamiCrowns.setColorAt(ocIdx, tmpColor.setHex(i % 2 ? 0xc4cebc : 0xebe2d4))
    ocIdx++
  })
  origamiTrunks.castShadow = origamiCrowns.castShadow = true
  origamiTrunks.receiveShadow = origamiCrowns.receiveShadow = true
  papercutGroup.add(origamiTrunks, origamiCrowns)

  // Concentric laser-cut paper ripple rings on Yun Lake
  const rippleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf5efe3, side: THREE.DoubleSide }))
  papercutGroup.add(batch(Array.from({ length: 3 }, (_, i) =>
    new THREE.RingGeometry(0.24 + i*0.26, 0.27 + i*0.26, 48)
      .rotateX(-Math.PI/2).translate(landmarks.lake.x, 0.098 + i*0.004, landmarks.lake.z)), rippleMat))

  // =========================================================================
  // 5. CYBER HOLOGRAPHIC CAD PROPS (Coordinate Ring + Hero Telemetry Beacons)
  // =========================================================================
  const holoGroup = new THREE.Group()
  holoGroup.visible = false
  root.add(holoGroup)

  const holoInk = trackMat(new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.68, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }))
  holoInk.forceSinglePass = true
  const cyan = 0x38d7ed, amber = 0xffb555
  // Dial and all 72 tick marks occupy one coplanar rotating coordinate frame.
  const dialParts: THREE.BufferGeometry[] = [
    new THREE.RingGeometry(8.5, 8.54, 128).rotateX(-Math.PI/2),
    new THREE.RingGeometry(8.12, 8.14, 128).rotateX(-Math.PI/2),
  ]
  for (let i = 0; i < 72; i++) {
    const a = i*Math.PI/36, major = i%6 === 0
    dialParts.push(new THREE.BoxGeometry(major ? 0.05 : 0.025, 0.01, major ? 0.32 : 0.15)
      .rotateY(-a + Math.PI/2).translate(Math.cos(a)*8.33, 0.01, Math.sin(a)*8.33))
  }
  const dialInk = trackMat(holoInk.clone())
  dialInk.color.setHex(cyan)
  const dial = batch(dialParts, dialInk)
  dial.position.set(-1.3, -0.42, 1.45)
  holoGroup.add(dial)
  const beaconGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.072, 1.9, 16, 1, true))
  const pulseGeo = trackGeo(new THREE.RingGeometry(0.18, 0.20, 32).rotateX(-Math.PI/2))
  const heroBeacons: [keyof typeof landmarks, number, boolean][] = [
    ['library', 1.68, false],
    ['engineeringLab', 1.05, false],
    ['art', 0.75, false],
    ['eastGate', 0.78, true],
    ['northGate', 0.65, true],
  ]
  const beams = trackInst(new THREE.InstancedMesh(beaconGeo, holoInk, heroBeacons.length))
  const pulses = moving(pulseGeo, holoInk, heroBeacons.length)
  heroBeacons.forEach(([id, y, gate], i) => {
    const p = landmarks[id]
    beams.setMatrixAt(i, mat4.makeTranslation(p.x, y+0.95, p.z))
    beams.setColorAt(i, tmpColor.setHex(gate ? amber : cyan))
    pulses.setColorAt(i, tmpColor)
  })
  holoGroup.add(beams, pulses)

  // =========================================================================
  // 6. AUTUMN GINKGO LEAVES & 7. WINTER SNOWFALL + ANIMATED 「小白」 SHUTTLES!
  // =========================================================================
  const autumnGroup = new THREE.Group()
  autumnGroup.visible = false
  root.add(autumnGroup)

  const LEAF_COUNT = 300
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, -0.028)
  leafShape.lineTo(0.003, -0.010)
  leafShape.quadraticCurveTo(0.026,-0.008,0.042,0.016)
  leafShape.quadraticCurveTo(0.030,0.041,0.004,0.035)
  leafShape.lineTo(0.002,0.025)
  leafShape.quadraticCurveTo(-0.019,0.043,-0.041,0.020)
  leafShape.lineTo(-0.003,-0.010)
  leafShape.closePath()
  const ginkgoLeafGeo = trackGeo(new THREE.ShapeGeometry(leafShape, 4))
  const ginkgoLeafMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }))
  const ginkgoLeaves = trackInst(new THREE.InstancedMesh(ginkgoLeafGeo, ginkgoLeafMat, LEAF_COUNT))
  const leafSeeds = Array.from({ length: LEAF_COUNT }, (_, i) => ({
    x: -1.4 + (hash(i * 2.7) - 0.5) * 14.0,
    y: 0.25 + hash(i * 4.3) * 2.6,
    z: 1.4 + (hash(i * 6.9) - 0.5) * 11.6,
    speed: 0.16 + hash(i * 9.3) * 0.2,
    phase: hash(i * 13.7) * Math.PI * 2,
  }))
  const ginkgoHex = [0xf6c632, 0xeba51e, 0xffd95a, 0xdf7b24]
  leafSeeds.forEach((_, i) => ginkgoLeaves.setColorAt(i, tmpColor.setHex(ginkgoHex[i % ginkgoHex.length])))
  ginkgoLeaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  ginkgoLeaves.frustumCulled = false
  autumnGroup.add(ginkgoLeaves)

  const snowGroup = new THREE.Group()
  snowGroup.visible = false
  root.add(snowGroup)

  const SNOW_COUNT = 400
  const snowFlakeGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0))
  const snowFlakeMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf5faff, transparent: true, opacity: 0.92 }),
  )
  const snowFlakes = trackInst(new THREE.InstancedMesh(snowFlakeGeo, snowFlakeMat, SNOW_COUNT))
  const snowSeeds = Array.from({ length: SNOW_COUNT }, (_, i) => ({
    x: -1.4 + (hash(i * 4.1) - 0.5) * 14.8,
    y: 0.15 + hash(i * 6.3) * 3.1,
    z: 1.4 + (hash(i * 8.9) - 0.5) * 12.2,
    speed: 0.28 + hash(i * 12.7) * 0.24,
    phase: hash(i * 19.3) * Math.PI * 2,
  }))
  snowFlakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  snowFlakes.frustumCulled = false
  snowGroup.add(snowFlakes)

  // Shared Animated Miniature 虎溪「小白」 Campus Sightseeing Shuttles (visible in autumn & snow!)
  const shuttleGroup = new THREE.Group()
  shuttleGroup.visible = false
  root.add(shuttleGroup)

  const makeRoadCurve = (idx: number) => {
    const pts = roadPixels[idx]
    if (!pts || pts.length < 3) return null
    return new THREE.CatmullRomCurve3(
      asWorld(pts).map(([x, z]) => new THREE.Vector3(x, 0.038, z)),
      false,
      'centripetal',
    )
  }
  // One vertex-painted 小白 prototype, three rigid instances, including the
  // open-sided cabin, crimson belt and warm headlamp. No per-wheel draw calls.
  const busParts: THREE.BufferGeometry[] = []
  function busPart(w: number, h: number, d: number, x: number, y: number, z: number, hex: number) {
    const g = new THREE.BoxGeometry(w,h,d).translate(x,y,z)
    const rgb = new Float32Array(g.attributes.position.count * 3)
    tmpColor.setHex(hex)
    for (let i = 0; i < rgb.length; i += 3) tmpColor.toArray(rgb,i)
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3))
    busParts.push(g)
  }
  busPart(.115,.05,.27,0,.041,0,0xf6f8fa)
  busPart(.119,.012,.25,0,.039,0,0xa63426)
  busPart(.122,.016,.27,0,.12,0,0xf6f8fa)
  busPart(.096,.044,.012,0,.089,.114,0x76979d)
  busPart(.09,.013,.012,0,.045,.136,0xffda80)
  for (const x of [-.053,.053]) for (const z of [-.09,.035]) {
    busPart(.009,.05,.009,x,.09,z,0x4e6268)
    busPart(.015,.031,.037,x,.017,z,0x34424a)
  }
  const busGeo = trackGeo(mergeGeometries(busParts)!)
  busParts.forEach(g => g.dispose())
  const routes = [0,1,2].map((i) => ({
    curve: makeRoadCurve(i)!, speed: [0.044,0.038,0.041][i], offset: [0.08,0.42,0.72][i],
  }))
  const buses = moving(busGeo, trackMat(new THREE.MeshLambertMaterial({ vertexColors: true })), routes.length)
  shuttleGroup.add(buses)

  let activeStyle: CampusStyleId = 'maquette'
  const tmpPt = new THREE.Vector3()
  const tmpTan = new THREE.Vector3()

  function setStyle(style: CampusStyleId) {
    activeStyle = style
    legoGroup.visible = style === 'lego'
    shanshuiGroup.visible = style === 'shanshui'
    animeGroup.visible = style === 'anime'
    papercutGroup.visible = style === 'papercut'
    holoGroup.visible = style === 'holo'
    autumnGroup.visible = style === 'autumn'
    snowGroup.visible = style === 'snow'
    shuttleGroup.visible = style === 'autumn' || style === 'snow'

    const hideOrganic = style === 'lego' || style === 'papercut'
    for (const fm of foliageMeshes) fm.visible = !hideOrganic
  }

  function update(time: number, mood: number) {
    if (activeStyle === 'shanshui') {
      mistMat.opacity = 0.72 - mood * 0.34
      for (let i = 0; i < mistSpecs.length; i++) {
        const [x,z,y,w,d] = mistSpecs[i], t = time*(0.14+i*0.03), phase = i*1.15
        mat4.makeScale(w,1,d).setPosition(x + Math.sin(t+phase)*0.85, y, z + Math.cos(t*0.7+phase)*0.25)
        mist.setMatrixAt(i,mat4)
      }
      mist.instanceMatrix.needsUpdate = true
    } else if (activeStyle === 'anime') {
      for (let i = 0; i < PETAL_COUNT; i++) {
        const s = petalSeeds[i]
        const y = ((s.y - time * s.speed) % 2.6 + 2.6) % 2.6 + 0.16
        const x = s.x + Math.sin(time * 0.8 + s.phase) * 0.45
        const z = s.z + Math.cos(time * 0.65 + s.phase) * 0.35
        pos.set(x, y, z)
        quat.setFromEuler(euler.set(time * 1.4 + s.phase, time * 1.9, s.phase))
        mat4.compose(pos, quat, scl.set(1, 1, 1))
        petals.setMatrixAt(i, mat4)
      }
      petals.instanceMatrix.needsUpdate = true
    } else if (activeStyle === 'holo') {
      dial.rotation.y = time * 0.045
      for (let i = 0; i < heroBeacons.length; i++) {
        const [id,y] = heroBeacons[i], lp = landmarks[id]
        const s = 0.85 + 0.45 * ((time * 0.55 + i * 0.2) % 1)
        pulses.setMatrixAt(i,mat4.makeScale(s,1,s).setPosition(lp.x,y+0.08,lp.z))
      }
      pulses.instanceMatrix.needsUpdate = true
    } else if (activeStyle === 'autumn') {
      for (let i = 0; i < LEAF_COUNT; i++) {
        const s = leafSeeds[i]
        const y = ((s.y - time * s.speed) % 2.6 + 2.6) % 2.6 + 0.14
        const x = s.x + Math.sin(time * 0.9 + s.phase) * 0.4
        const z = s.z + Math.cos(time * 0.7 + s.phase) * 0.35
        pos.set(x, y, z)
        quat.setFromEuler(euler.set(time * 1.8 + s.phase, time * 2.2, Math.sin(time + s.phase)))
        mat4.compose(pos, quat, scl.set(1, 1, 1))
        ginkgoLeaves.setMatrixAt(i, mat4)
      }
      ginkgoLeaves.instanceMatrix.needsUpdate = true
    } else if (activeStyle === 'snow') {
      for (let i = 0; i < SNOW_COUNT; i++) {
        const s = snowSeeds[i]
        const y = ((s.y - time * s.speed) % 3.1 + 3.1) % 3.1 + 0.12
        const x = s.x + Math.sin(time * 0.6 + s.phase) * 0.25
        const z = s.z + Math.cos(time * 0.5 + s.phase) * 0.25
        pos.set(x, y, z)
        quat.setFromEuler(euler.set(time + s.phase, time * 0.8, 0))
        mat4.compose(pos, quat, scl.set(1, 1, 1))
        snowFlakes.setMatrixAt(i, mat4)
      }
      snowFlakes.instanceMatrix.needsUpdate = true
    }

    if (shuttleGroup.visible) {
      for (let i = 0; i < routes.length; i++) {
        const sh = routes[i]
        // Ping-pong smoothly along each surveyed road segment
        const raw = (time * sh.speed + sh.offset) % 2
        const forward = raw <= 1
        const u = forward ? raw : 2 - raw
        sh.curve.getPointAt(u, tmpPt)
        const ahead = u > 0.999 ? u - 0.001 : u + 0.001
        sh.curve.getPointAt(ahead, tmpTan).sub(tmpPt)
        if ((ahead > u) !== forward) tmpTan.negate()
        tmpPt.y += wetlandRise(tmpPt.x, tmpPt.z)
        buses.setMatrixAt(i, mat4.makeRotationY(Math.atan2(tmpTan.x, tmpTan.z)).setPosition(tmpPt))
      }
      buses.instanceMatrix.needsUpdate = true
    }
  }

  function dispose() {
    instancedMeshes.forEach((m) => m.dispose())
    ownedGeos.forEach((g) => g.dispose())
    ownedMats.forEach((m) => m.dispose())
    ownedTexs.forEach((t) => t.dispose())
    root.clear()
  }

  return { root, setStyle, update, dispose }
}
