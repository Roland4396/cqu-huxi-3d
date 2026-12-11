import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { campusLamplight } from './huxi-lamplight'
import { buildHuxiStyleProps } from './huxi-style-props'
import { getCampusStyleMeta, type CampusStyleId } from '@/utils/campus-style'
import { compactCampus } from './huxi-render-layout'
import { packCampusInstances } from './huxi-finish-batches'
import type { HuxiWorldHandle } from './huxi-world-shared'
import { staticGroup } from './huxi-static'
import { buildEast } from './huxi-zones-east'
import { buildNorth } from './huxi-zones-north'
import { buildSouth, wetlandRise } from './huxi-zones-south'
import type { ZoneKit } from './huxi-zone-kit'
import { poolType } from './huxi-wordmark'
import { buildGates } from './huxi-gates'
import { eastPool, gatePixel, gateSites, northRoof, westCrown } from './huxi-gate-survey'
import { campusLetterpress, type GateLettering } from './huxi-letterpress'
import { buildAmenities } from './huxi-amenities'
import {
  TREE_CLEARANCE,
  canopyRadius,
  distanceToFootprint,
  lineClearance,
  insidePolygon,
  type Footprint,
  type Canopy,
} from './huxi-clearance'
import {
  landmarks,
  lakePixels,
  jinLakePixels,
  huxiRiverPixels,
  fitnessTrailPixels,
  asWorld,
  perimeterPixels,
  roadPixels,
  mapPoint,
  parkPixels,
  gardenPathPixels,
} from './huxi-layout'

export type CampusView =
  | 'overview'
  | 'library'
  | 'lake'
  | 'sports'
  | 'plan'
  | 'courts'
  | 'garden'
  | 'studentCenter'
  | 'eastGate'

export interface CampusCameraTarget {
  x: number
  z: number
  zoom: number
  yaw: number
  distance: number
}

export interface CampusFootprintState {
  attended: string[]
  registered: string[]
}

export interface CampusFocusSource {
  instances: { geometry: THREE.BufferGeometry; matrices: Float32Array; count: number }[]
  statics: THREE.BufferGeometry[]
  isGroundPlan: boolean
}

const GROUND_FOCUS_TAGS = new Set([
  'track',
  'courts',
  'songTrack',
  'swTrack',
  'swimPool',
  'lake',
  'jinLake',
  'fountain',
  'garden',
])

export interface BuildHuxiCampusOptions {
  switchableFootprint?: boolean
  footprintMode?: boolean
  initialFootprint?: CampusFootprintState | null
  onStyleReady?: (style: CampusStyleId) => void
}

export const campusViews: Record<CampusView, CampusCameraTarget> = {
  overview: { x: -1.10, z: 1.35, zoom: 0.82, yaw: 0.03, distance: 18 },
  eastGate: {
    x: landmarks.eastGate.x,
    z: landmarks.eastGate.z,
    zoom: 4.05,
    yaw: 0.84,
    distance: 39,
  },
  library: { ...landmarks.library, zoom: 2.0, yaw: -0.12, distance: 18 },
  lake: { ...landmarks.lake, zoom: 2.0, yaw: 0.12, distance: 18 },
  sports: { x: 3.45, z: -2.8, zoom: 1.8, yaw: 0.2, distance: 18 },
  plan: { x: -1.30, z: 1.56, zoom: 0.74, yaw: Math.PI - 0.59, distance: 0.01 },
  courts: { ...landmarks.courts, zoom: 2.3, yaw: 0.2, distance: 18 },
  garden: { ...landmarks.garden, zoom: 1.8, yaw: -0.18, distance: 18 },
  studentCenter: {
    ...landmarks.studentCenter,
    zoom: 2.6,
    yaw: -0.1,
    distance: 18,
  },
}

// Gate roof seats need not coincide with a surveyed road centreline.
const gateFlagSeats: Record<string, { x: number; z: number }> = {
  northGate: mapPoint(gatePixel('northGate', northRoof.x, northRoof.z)),
  westGate: mapPoint(gatePixel('west1Gate', westCrown.u, westCrown.v)),
}
const northGateCenter = mapPoint(gatePixel('northGate', -.124, .066))

/** Camera targets covering all mapped Huxi campus landmarks. */
export const campusLandmarkViews: Record<string, CampusCameraTarget> = {
  teaching: { ...landmarks.teaching, zoom: 2.15, yaw: 0.08, distance: 18 },
  information: { ...landmarks.information, zoom: 2.35, yaw: 0.24, distance: 18 },
  library: { ...campusViews.library },
  firstLab: { ...landmarks.firstLab, zoom: 2.4, yaw: 0.16, distance: 18 },
  secondLab: { ...landmarks.secondLab, zoom: 2.35, yaw: -0.16, distance: 18 },
  studentCenter: { ...campusViews.studentCenter },
  art: { ...landmarks.art, zoom: 2.4, yaw: 0.06, distance: 18 },
  humanities: { ...landmarks.humanities, zoom: 2.35, yaw: 0.34, distance: 18 },
  administration: {
    ...landmarks.administration,
    zoom: 2.35,
    yaw: -0.14,
    distance: 18,
  },
  science: { ...landmarks.science, zoom: 2.35, yaw: -0.22, distance: 18 },
  engineeringLab: { ...landmarks.engineeringLab, zoom: 2.25, yaw: -0.24, distance: 18 },
  energyBuilding: { ...landmarks.energyBuilding, zoom: 2.35, yaw: -0.28, distance: 18 },
  collegeComplex: { ...landmarks.collegeComplex, zoom: 2.15, yaw: -0.18, distance: 18 },
  sports: { ...campusViews.sports },
  track: { ...landmarks.track, zoom: 2.1, yaw: 0.14, distance: 18 },
  courts: { ...campusViews.courts },
  songTrack: { ...landmarks.songTrack, zoom: 2.15, yaw: -0.22, distance: 18 },
  swimPool: { ...landmarks.swimPool, zoom: 2.55, yaw: -0.28, distance: 18 },
  swTrack: { ...landmarks.swTrack, zoom: 2.05, yaw: -0.26, distance: 18 },
  // Seen along the default bearing, the library tower stands in front of the
  // twin shells; turn the close-up a little to the south-west to clear it.
  secondTennis: { ...landmarks.secondTennis, zoom: 2.55, yaw: -0.5, distance: 18 },
  songyuan: { ...landmarks.songyuan, zoom: 1.95, yaw: -0.22, distance: 18 },
  zhuyuan: { ...landmarks.zhuyuan, zoom: 1.95, yaw: -0.14, distance: 18 },
  meiyuan: { ...landmarks.meiyuan, zoom: 2.05, yaw: -0.05, distance: 18 },
  lanyuan: { ...landmarks.lanyuan, zoom: 1.95, yaw: -0.08, distance: 18 },
  heyuan: { ...landmarks.heyuan, zoom: 2.0, yaw: -0.22, distance: 18 },
  eastGate: { ...campusViews.eastGate },
  northGate: { ...northGateCenter, zoom: 13, yaw: -.44, distance: 43 },
  westGate: { ...landmarks.westGate, zoom: 18, yaw: -2.26, distance: 43 },
  lake: { ...campusViews.lake },
  jinLake: { ...landmarks.jinLake, zoom: 2.2, yaw: -0.16, distance: 18 },
  fountain: { ...landmarks.fountain, zoom: 2.55, yaw: -0.05, distance: 18 },
  garden: { ...campusViews.garden },
}

const PLACED_LANDMARK_TAGS: Record<string, string> = {
  art: 'art',
  humanities: 'humanities',
  teaching: 'teaching',
  firstLab: 'firstLab',
  secondLab: 'secondLab',
  administration: 'administration',
  information: 'information',
  'library-pergola': 'library',
  'yunhu-fountain': 'lake',
  library: 'library',
  ...Object.fromEntries(Object.values(gateSites).map((s) => [s.placed, s.group])),
  sports: 'sports',
  track: 'track',
  'track-furniture': 'track',
  'meiyuan-courts': 'courts',
  'student-center': 'studentCenter',
  'lake-life': 'lake',
  'historic-gate-paving': '__bg_arch',
  'science:1308,955': 'science',
  'engineering:1240,1075': 'engineeringLab',
  'energy:1142,978': 'energyBuilding',
  'college:1325,518': 'collegeComplex',
  'track:1094,581': 'songTrack',
  'courts:1172,574': 'songTrack',
  'swim:975,615': 'swimPool',
  'track:947,1072': 'swTrack',
  'courts:1019,1072': 'swTrack',
  'courts:1089,1215': 'swTrack',
  'shells:1631,945': 'secondTennis',
  'song:1009,439': 'songyuan',
  'song:1013,375': 'songyuan',
  'song:1025,318': 'songyuan',
  'song:1068,280': 'songyuan',
  'songGrey:1118,350': 'songyuan',
  'songGrey:1146,408': 'songyuan',
  'song:981,537': 'songyuan',
  'canteen2:1126,464': 'songyuan',
  'zhu:1232,384': 'zhuyuan',
  'zhu:1304,362': 'zhuyuan',
  'zhu:1306,302': 'zhuyuan',
  'zhu:1260,264': 'zhuyuan',
  'zhu:1178,280': 'zhuyuan',
  'zhu:1228,323': 'zhuyuan',
  'courts:1226,289': 'zhuyuan',
  'canteen1:1404,332': 'zhuyuan',
  'mei:1601,412': 'meiyuan',
  'mei:1604,381': 'meiyuan',
  'mei:1607,326': 'meiyuan',
  'mei:1611,283': 'meiyuan',
  'mei:1525,286': 'meiyuan',
  'mei:1525,349': 'meiyuan',
  'canteen3:1538,1012': 'lanyuan',
  'lan:1579,1046': 'lanyuan',
  'lan:1605,1076': 'lanyuan',
  'lan:1500,1074': 'lanyuan',
  'lan:1539,1117': 'lanyuan',
  'lan:1566,1151': 'lanyuan',
  'lan:1442,1131': 'lanyuan',
  'lan:1461,1171': 'lanyuan',
  'lan:1491,1198': 'lanyuan',
  'heCanteen:1187,1200': 'heyuan',
  'he:1188,1261': 'heyuan',
  'he:1258,1261': 'heyuan',
  'he:1188,1301': 'heyuan',
  'he:1258,1301': 'heyuan',
  'ju:1367,1255': 'heyuan',
}

const FOOTPRINT_FLAG_HEIGHTS: Record<string, number> = {
  library: 1.68,
  eastGate: 0.75,
  northGate: northRoof.y,
  westGate: westCrown.y,
  sports: 0.96,
  track: 0.11,
  courts: 0.11,
  songTrack: 0.11,
  swimPool: 0.22,
  swTrack: 0.11,
  secondTennis: 0.47,
  studentCenter: 0.86,
  teaching: 0.80,
  firstLab: 0.69,
  information: 1.04,
  secondLab: 0.65,
  humanities: 0.70,
  art: 0.72,
  administration: 0.74,
  science: 0.76,
  engineeringLab: 1.02,
  energyBuilding: 0.90,
  collegeComplex: 0.48,
  songyuan: 0.66,
  zhuyuan: 0.66,
  meiyuan: 0.66,
  lanyuan: 0.66,
  heyuan: 0.67,
  fountain: 0.16,
  lake: 0.11,
  jinLake: 0.1,
  garden: 0.12,
}

// Independent streams: lighting an extra dorm room must never move a tree.
function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Original miniature geometry, based on CQU's public maps and exterior photos.
 * Composition is condensed, not surveyed. No third-party model or photo textures.
 * Repeated architectural details are instanced by geometry/material, not draw calls.
 */
export function buildHuxiCampus(options?: BuildHuxiCampusOptions) {
  let clayMode = !!options?.footprintMode
  const switchable = !!options?.switchableFootprint
  const footprintMode = clayMode || switchable
  const root = new THREE.Group()
  root.name = 'Huxi campus — interpretive miniature'
  const campusGroup = new THREE.Group()
  campusGroup.name = 'huxi-maquette'
  root.add(campusGroup)
  const footprints: Footprint[] = []
  const trees: Canopy[] = []
  const shrubs: Canopy[] = []
  const plantingPaths: { points: number[][]; width: number }[] = []
  // Sample actual flat box faces in their placed (rotated/scaled) frame.
  // Conservative world AABBs veto roof furniture, overlapping wings and gables
  // across compounds. A gate with a raked canopy never becomes a seat.
  const roofCandidates: { x: number; y: number; z: number; hex: number }[] = []
  const roofObstacles: THREE.Box3[] = []
  let buildingBounds: THREE.Box3 | undefined
  let currentTag: string | null = null
  let focusTag: string | null = null

  const taggedMeshes = new Map<string, { mesh: THREE.Mesh; originalMaterial: THREE.Material }[]>()
  const rawFocusInstances = new Map<
    string,
    { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; castShadow: boolean; isFoliage: boolean }[]
  >()
  const signEntries: { tag: string; material: THREE.MeshBasicMaterial }[] = []
  const naturalVertexColors = new WeakMap<THREE.Mesh, Float32Array>()

  function registerTaggedMesh(tag: string, target: THREE.Mesh, originalMaterial: THREE.Material) {
    let list = taggedMeshes.get(tag)
    if (!list) {
      list = []
      taggedMeshes.set(tag, list)
    }
    if (originalMaterial instanceof THREE.ShaderMaterial && target.geometry.hasAttribute('color')) {
      const attr = target.geometry.getAttribute('color') as THREE.BufferAttribute
      naturalVertexColors.set(target, new Float32Array(attr.array))
    }
    list.push({ mesh: target, originalMaterial })
  }

  // Adjacent wings share a landscape setback, not one clearance box per slab.
  const compoundBounds = new Map<string, THREE.Box3>()
  const dormCourts: Record<string, string> = {
    'song:1013,375': 'song-west',
    'song:1025,318': 'song-west',
    'songGrey:1118,350': 'song-east',
    'songGrey:1146,408': 'song-east',
    'zhu:1232,384': 'zhu-south',
    'zhu:1304,362': 'zhu-south',
    'mei:1601,412': 'mei-east',
    'mei:1604,381': 'mei-east',
    'mei:1607,326': 'mei-east',
    'mei:1611,283': 'mei-east',
    'mei:1525,286': 'mei-west',
    'mei:1525,349': 'mei-west',
    'he:1188,1261': 'he-courts',
    'he:1258,1261': 'he-courts',
    'he:1188,1301': 'he-courts',
    'he:1258,1301': 'he-courts',
    'lan:1579,1046': 'lan-east',
    'lan:1605,1076': 'lan-east',
    'lan:1500,1074': 'lan-middle',
    'lan:1539,1117': 'lan-middle',
    'lan:1566,1151': 'lan-middle',
    'lan:1442,1131': 'lan-west',
    'lan:1461,1171': 'lan-west',
    'lan:1491,1198': 'lan-west',
  }
  function reserve(name: string, bounds: THREE.Box3) {
    const court = dormCourts[name]
    if (court) {
      const compound = compoundBounds.get(court) ?? new THREE.Box3()
      compoundBounds.set(court, compound.union(bounds))
      return
    }
    if (!bounds.isEmpty())
      footprints.push({
        name,
        minX: bounds.min.x,
        maxX: bounds.max.x,
        minZ: bounds.min.z,
        maxZ: bounds.max.z,
      })
  }
  let parent: THREE.Group = campusGroup
  let placement = new THREE.Matrix4()
  function placed(
    name: string,
    local: number[],
    target: { x: number; z: number },
    sx: number,
    sy: number,
    rotation: number,
    create: () => void,
  ) {
    const prevTag = currentTag
    const prevFocusTag = focusTag
    const mappedTag = PLACED_LANDMARK_TAGS[name]
    if (footprintMode) currentTag = mappedTag ?? '__bg_arch'
    focusTag = mappedTag && mappedTag !== '__bg_arch' ? mappedTag : null
    const group = new THREE.Group()
    group.name = name
    group.scale.set(sx, sy, sx)
    group.rotation.y = rotation
    const offset = new THREE.Vector3(local[0], 0, local[1])
      .multiply(group.scale)
      .applyAxisAngle(THREE.Object3D.DEFAULT_UP, rotation)
    group.position.set(target.x - offset.x, 0, target.z - offset.z)
    campusGroup.add(group)
    group.updateMatrix()
    parent = group
    placement = group.matrix
    const architecture = name !== 'lake-life'
    if (architecture) buildingBounds = new THREE.Box3()
    create()
    if (buildingBounds) {
      // Instanced details were collected in world space; ordinary meshes include
      // the final roof/sign/track transforms, not their unplaced local geometry.
      group.updateWorldMatrix(true, true)
      group.traverse(o => {
        if (o instanceof THREE.Mesh) roofObstacles.push(new THREE.Box3().setFromObject(o))
      })
      buildingBounds.union(new THREE.Box3().setFromObject(group))
      reserve(name, buildingBounds)
      buildingBounds = undefined
    }
    parent = campusGroup
    placement = new THREE.Matrix4()
    currentTag = prevTag
    focusTag = prevFocusTag
  }
  const textures: THREE.Texture[] = []
  const ownedGeometries = new Set<THREE.BufferGeometry>()
  const ownedMaterials = new Set<THREE.Material>()
  const lamplight = campusLamplight()
  const mat = (
    color: number,
    roughness = 0.82,
    extra?: Partial<THREE.MeshStandardMaterialParameters>,
    surfaceClass = 0,
  ) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, ...extra })
    lamplight.install(m, surfaceClass)
    ownedMaterials.add(m)
    return m
  }
  // Chalk, grass, masonry and painted courts are diffuse at maquette scale.
  // Keep actual glass, copper, steel and the flag finishes on the PBR path.
  const matte = (color: number, surfaceClass = 0) => {
    const m = new THREE.MeshLambertMaterial({ color })
    lamplight.install(m, surfaceClass)
    ownedMaterials.add(m)
    return m
  }
  const materials = {
    // Neutral receivers: instance tints are the measured sRGB facade/roof colours.
    tileRoof: matte(0xffffff),
    warmStone: matte(0xffffff),
    coolStone: matte(0xffffff),
    glassDim: mat(0x3a5060, 0.39, { metalness: 0.13, emissive: 0x3a5060, emissiveIntensity: 0 }, 5),
    dormLit: mat(0x465964, 0.38, { emissive: 0xffc062, emissiveIntensity: 0 }, 5),
    labLit: mat(0x526973, 0.32, { emissive: 0xf6dcaa, emissiveIntensity: 0 }, 5),
    blueRoof: matte(0x8497a1),
    shale: matte(0x4a4f54),
    vermilion: matte(0xc63a28),
    sandstone: matte(0xc2a68d),
    ashlar: matte(0xc5bfb0),
    porcelain: matte(0xeceff2),
    apron: matte(0x2d6fa8, 3),
    terracotta: matte(0xb54e38),
    shell: matte(0xd8d3cc),
    trail: matte(0xd97254, 4),
    base: mat(0x24343b, 0.88, { metalness: 0.06 }, 2),
    ground: matte(0x879970, 3),
    lawn: matte(0x7a9860, 3),
    bank: matte(0xe2dac0, 4),
    path: matte(0xddd4b6, 4),
    road: matte(0x5d6e6e, 4),
    brick: matte(0xb53d2c),
    red: matte(0xc2422e),
    copper: mat(0xc95a3d, 0.44, { metalness: 0.28 }),
    dark: matte(0x283c42),
    roof: matte(0x9ea59d),
    cream: matte(0xe6e1cd),
    glass: mat(0x3a6a70, 0.24, {
      metalness: 0.22,
      emissive: 0xf7b44a,
      emissiveIntensity: 0,
    }, 5),
    steel: mat(0xacb8b8, 0.36, { metalness: 0.32 }),
    gold: mat(0xebb962, 0.36, {
      metalness: 0.34,
      emissive: 0xf4b252,
      emissiveIntensity: 0,
    }, 2),
    white: matte(0xf3eee0),
    wood: matte(0x916e4b),
    field: matte(0x5e8b62, 3),
    track: matte(0xc2694f, 4),
    leaves: matte(0x7d9758, 1),
    courtBlue: matte(0x4e8da6, 4),
    courtSurround: matte(0x5d8278, 3),
    meadow: matte(0x94a86e, 3),
    flower: matte(0xffffff, 1),
  }
  const recessOriginals = new Set<THREE.Material>([
    materials.dark,
    materials.glass,
    materials.glassDim,
    materials.labLit,
    materials.dormLit,
    materials.gold,
  ])
  const trimOriginals = new Set<THREE.Material>([
    materials.roof,
    materials.blueRoof,
    materials.steel,
    materials.tileRoof,
    materials.shell,
    materials.lawn,
    materials.meadow,
    materials.leaves,
  ])

  const plasterMaterials = footprintMode
    ? {
        main: mat(0xeae4d7, 0.9, { metalness: 0.02 }),
        trim: mat(0xddd6c6, 0.92, { metalness: 0.02 }),
        recess: mat(0xc5beb0, 0.78, { metalness: 0.06, emissive: 0x4b6a7d, emissiveIntensity: 0 }),
      }
    : undefined
  const plasterFor = (m: THREE.Material) =>
    recessOriginals.has(m)
      ? plasterMaterials!.recess
      : trimOriginals.has(m)
        ? plasterMaterials!.trim
        : plasterMaterials!.main

  // Extrude the end gable along the ridge, then centre it on the unit cube.
  const section = new THREE.Shape([
    new THREE.Vector2(-0.5, -0.5),
    new THREE.Vector2(0.5, -0.5),
    new THREE.Vector2(0, 0.5),
  ])
  const gable = new THREE.ExtrudeGeometry(section, { depth: 1, bevelEnabled: false })
    .translate(0, 0, -0.5)
    .rotateY(Math.PI / 2)
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const sphere = new THREE.IcosahedronGeometry(1, 2)
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8)
  const cone = new THREE.ConeGeometry(1, 1, 7)
  const matrix = new THREE.Matrix4()
  const position = new THREE.Vector3(),
    scale = new THREE.Vector3()
  const quaternion = new THREE.Quaternion(), tilt = new THREE.Quaternion(), rollAxis = new THREE.Vector3(0, 0, 1)
  const batches = new Map<
    string,
    {
      geometry: THREE.BufferGeometry
      material: THREE.Material
      castShadow: boolean
      matrices: THREE.Matrix4[]
      colors: number[]
      tag: string | null
    }
  >()
  function instance(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
    color?: number,
    castShadow = true,
    roll = 0,
    rake?: { du: number; dy: number },
  ) {
    ownedGeometries.add(geometry)
    const finish = material, roofTint = color
    let tag = footprintMode ? currentTag : null
    if (!switchable && plasterMaterials && tag === '__bg_arch') {
      material = plasterFor(material)
      color = undefined
      tag = null // immutable background; never participates in flag/status swaps
    }
    const key = `${geometry.id}|${material.uuid}|${tag ?? ''}|${castShadow}`
    if (!batches.has(key)) batches.set(key, { geometry, material, castShadow, matrices: [], colors: [], tag })
    const batch = batches.get(key)!
    quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ry)
    if (roll) quaternion.multiply(tilt.setFromAxisAngle(rollAxis, roll))
    matrix.compose(position.set(x, y, z), quaternion, scale.set(sx, sy, sz))
    // Shear the depth axis of a raked canopy while retaining one cube batch.
    if (rake) {
      matrix.elements[8] += rake.du
      matrix.elements[9] += rake.dy
    }
    const worldMatrix = matrix.clone().premultiply(placement)
    batch.matrices.push(worldMatrix)
    if (!footprintMode && focusTag) {
      let list = rawFocusInstances.get(focusTag)
      if (!list) {
        list = []
        rawFocusInstances.set(focusTag, list)
      }
      const isFoliage =
        finish === materials.leaves ||
        finish === materials.flower ||
        (geometry === cylinder && finish === materials.wood)
      list.push({ geometry, matrix: worldMatrix, castShadow, isFoliage })
    }
    if (buildingBounds) {
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      const bounds = geometry.boundingBox!.clone().applyMatrix4(worldMatrix)
      buildingBounds.union(bounds)
      if (bounds.max.y > 0.22) roofObstacles.push(bounds)
      const isGate = parent.name.includes('gate')
      if (geometry === cube && !roll && !rake && bounds.max.y > 0.24 &&
          (!isGate || (parent.name === 'east-gate' && y === 0.744)) && sy < 0.18) {
        const e = worldMatrix.elements
        const w = Math.hypot(e[0], e[2]), d = Math.hypot(e[8], e[10])
        const nx = Math.floor(w / 0.17), nz = Math.floor(d / 0.17)
        const hex = roofTint ?? (finish as THREE.MeshLambertMaterial).color.getHex()
        for (let i = 0; i < nx; ++i) for (let j = 0; j < nz; ++j) {
          const u = (i + 0.5) / nx - 0.5, v = (j + 0.5) / nz - 0.5
          roofCandidates.push({ x: e[12] + u*e[0] + v*e[8], z: e[14] + u*e[2] + v*e[10], y: bounds.max.y, hex })
        }
      }
    }
    if (color !== undefined) batch.colors[batch.matrices.length - 1] = color
  }
  function box(m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) {
    instance(cube, m, x, y, z, w, h, d, ry)
  }
  // Explicitly classify ground paint, not every thin box: roof seams, nets,
  // fencing, and railings of the same material still cast their usual shadows.
  function groundBox(...[m, x, y, z, w, h, d, ry]: Parameters<typeof box>) {
    instance(cube, m, x, y, z, w, h, d, ry, undefined, false)
  }
  // Batching a loose amenity mesh must preserve its original receive-only shading.
  function receiveInstance(
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    ry = 0,
  ) {
    instance(g, m, x, y, z, sx, sy, sz, ry, undefined, false)
  }
  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, y = 0) {
    ownedGeometries.add(geometry)
    ownedMaterials.add(material)
    const bg = !switchable && !!plasterMaterials && currentTag === '__bg_arch'
    const result = new THREE.Mesh(
      geometry,
      bg && !(material instanceof THREE.ShaderMaterial) && !(material instanceof THREE.MeshBasicMaterial)
        ? plasterFor(material)
        : material,
    )
    result.position.y = y
    result.receiveShadow = true
    result.userData.campusTag = bg ? null : (currentTag ?? focusTag)
    parent.add(result)
    return result
  }
  const press = campusLetterpress()
  textures.push(press.texture)
  const stamp: GateLettering = (id, x, y, z, w, h, yaw = 0) =>
    press.stamp(id, x, y, z, w, h, yaw, placement, currentTag ?? '', buildingBounds)

  function smoothShape(points: number[][]) {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    const p = curve.getPoints(100)
    return new THREE.Shape(p.map((v) => new THREE.Vector2(v.x, -v.z)))
  }
  function slab(shape: THREE.Shape, y: number, depth: number, material: THREE.Material, bevel = 0) {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      steps: 1,
      curveSegments: 24,
    })
    g.rotateX(-Math.PI / 2)
    return mesh(g, material, y)
  }
  // Same-height roads (or paths) with the same footprint tag share buffers.
  // Keep tracing each original curve for the planting clearance contract.
  const groundRibbons = new Map<
    string,
    {
      positions: number[]
      indices: number[]
      material: THREE.Material
      tag: string | null
    }
  >()
  function ribbonGeometry(positions: number[], indices: number[]) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  function ribbon(points: number[][], width: number, y: number, material: THREE.Material, closed = false) {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, y, z)),
      closed,
      'centripetal',
    )
    const ground =
      parent === campusGroup &&
      (material === materials.path || material === materials.road || material === materials.trail)
    const key = `${material.uuid}/${currentTag ?? ''}`
    const data = (ground && groundRibbons.get(key)) || {
      positions: [],
      indices: [],
      material,
      tag: currentTag,
    }
    const { positions, indices } = data
    const offset = positions.length / 3
    for (let i = 0; i <= 100; i++) {
      const p = curve.getPointAt(i / 100),
        t = curve.getTangentAt(i / 100)
      const ax=p.x-t.z*width/2,az=p.z+t.x*width/2,bx=p.x+t.z*width/2,bz=p.z-t.x*width/2
      positions.push(ax,y+(ground?wetlandRise(ax,az):0),az,bx,y+(ground?wetlandRise(bx,bz):0),bz)
      if (i < 100) {
        const a = offset + i * 2
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
    if (ground) {
      groundRibbons.set(key, data)
      plantingPaths.push({
        points: curve.getSpacedPoints(100).map((p) => [p.x, p.z]),
        width,
      })
    } else {
      mesh(ribbonGeometry(positions, indices), material)
    }
    return curve
  }

  // A gently bevelled, layered model plinth: museum miniature, not a floating mountain.
  const polygonShape = (pixels: number[][]) =>
    new THREE.Shape(asWorld(pixels).map(([x, z]) => new THREE.Vector2(x, -z)))
  const outline = polygonShape(perimeterPixels)
  slab(outline, -0.52, 0.34, materials.base, 0.12)
  slab(outline, -0.19, 0.075, materials.gold, 0.045)
  slab(outline, -0.15, 0.13, materials.ground, 0.04)

  // Real campus relationships, selectively compressed: sports north-east, lake central,
  // library on its southern bank, teaching courts north, wooded landscape to the west.
  const lakeOutline = asWorld(lakePixels)
  const lakeShape = smoothShape(lakeOutline)
  if (footprintMode) currentTag = 'lake'
  focusTag = 'lake'
  const bank = slab(lakeShape, 0.031, 0.05, materials.bank)
  bank.scale.set(1.06, 1, 1.09)
  const waterTime = { value: 0 }
  const waterMood = { value: 0 }
  const waterDeepDay = new THREE.Color(0x377e7f)
  const waterShallowDay = new THREE.Color(0x69aea4)
  const waterDeepTwilight = new THREE.Color(0x102d3a)
  const waterShallowTwilight = new THREE.Color(0x1d4d5e)
  const waterPlasterDeepDay = new THREE.Color(0xc5cecc)
  const waterPlasterShallowDay = new THREE.Color(0xdadfd9)
  const waterPlasterDeepTwilight = new THREE.Color(0x283944)
  const waterPlasterShallowTwilight = new THREE.Color(0x374c59)
  const waterRegDeepDay = new THREE.Color(0x5fa2a8)
  const waterRegShallowDay = new THREE.Color(0x95c7cb)
  const waterRegDeepTwilight = new THREE.Color(0x1d505e)
  const waterRegShallowTwilight = new THREE.Color(0x2d6e7e)

  const poolInk = { value: 1 }
  const poolSign = mapPoint(gatePixel('eastGate', poolType.u, poolType.v + poolType.depth))
  const createWaterMaterial = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: waterTime,
        uInk: poolInk,
        uLetterpress: { value: press.texture },
        uMood: waterMood,
        uStyle: lamplight.style,
        uBuild: lamplight.build,
        deep: { value: waterDeepDay.clone() },
        shallow: { value: waterShallowDay.clone() },
        glow: { value: new THREE.Color(0xf4b252) },
      },
      vertexShader: `
      #ifdef USE_COLOR
        varying vec3 vTint;
      #endif
      varying vec2 vWater; void main(){
      #ifdef USE_COLOR
        vTint=color;
      #endif
      vWater=(modelMatrix*vec4(position,1.0)).xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uMood; uniform float uStyle; uniform float uBuild; uniform vec3 deep; uniform vec3 shallow; uniform vec3 glow; varying vec2 vWater;
      #ifdef USE_COLOR
        varying vec3 vTint;
        uniform sampler2D uLetterpress;
        uniform float uInk;
      #endif
      void main(){
        if (uStyle > 0.5 && uStyle < 1.5 && uBuild < 0.22) discard;
        float wave=sin(vWater.x*19.0+vWater.y*9.0+uTime*.7)*sin(vWater.y*24.0-vWater.x*4.0-uTime*.45);
        float broad=sin(vWater.y*2.8+vWater.x*1.1)*.5+.5;
        float shimmer=pow(max(wave,0.0),12.0);
        float bankGlow=smoothstep(0.15,0.95,broad)*0.16*uMood;
        vec3 c=mix(deep,shallow,.26+broad*.25)+mix(vec3(.055),glow*0.28,uMood)*shimmer+glow*bankGlow;
        #ifdef USE_COLOR
          c=vTint*mix(0.90+broad*.18,.42+broad*.10,uMood)+vec3(.035)*shimmer;
        #endif
        if (uStyle > 0.5 && uStyle < 1.5) {
          // LEGO 1x1 translucent light-blue stud tiles
          vec2 tileUV = vWater * 8.5;
          vec2 tf = fract(tileUV);
          float te = 1.0 - smoothstep(0.02, 0.08, min(min(tf.x, 1.0 - tf.x), min(tf.y, 1.0 - tf.y)));
          float sd = 1.0 - smoothstep(0.18, 0.30, length(tf - 0.5));
          float sh = 0.5 + 0.5 * sin(floor(tileUV.x) * 1.7 + floor(tileUV.y) * 2.3 + uTime * 1.4);
          c = mix(vec3(0.04, 0.34, 0.62), vec3(0.16, 0.68, 0.94), 0.45 + 0.35 * sh);
          c = mix(c, vec3(0.70, 0.94, 1.0), sd * 0.24) * (1.0 - te * 0.28);
          c += vec3(0.04, 0.22, 0.36) * uMood * (0.4 + 0.4 * sh);
        } else if (uStyle > 1.5 && uStyle < 2.5) {
          // Song Dynasty ink-wash ripple water
          float rip = abs(sin(vWater.x * 12.0 + sin(vWater.y * 6.5 + uTime * 0.55) * 1.8));
          float ln = 1.0 - smoothstep(0.04, 0.16, rip);
          c = mix(vec3(0.27, 0.51, 0.47), vec3(0.05, 0.18, 0.24), ln * 0.45 + uMood * 0.35);
        } else if (uStyle > 2.5 && uStyle < 3.5) {
          // Shinkai anime sparkling cerulean / sunset water
          float glt = pow(max(0.0, sin(vWater.x * 18.0 + uTime * 1.9) * sin(vWater.y * 20.0 - uTime * 1.5)), 10.0);
          c = mix(vec3(0.14, 0.58, 0.88), mix(vec3(.23,.18,.39),vec3(.56,.26,.26),broad), uMood) + mix(vec3(0.88, 0.96, 1.0), vec3(1.0, 0.82, 0.62), uMood) * glt * 0.95;
        } else if (uStyle > 3.5 && uStyle < 4.5) {
          // Paper-cut stepped concentric ripples
          float rng = fract(length(vWater - vec2(${landmarks.lake.x.toFixed(2)}, ${landmarks.lake.z.toFixed(2)})) * 4.5);
          float cut = 1.0 - smoothstep(0.0, 0.12, rng);
          c = mix(vec3(0.56, 0.75, 0.80), vec3(0.74, 0.86, 0.89), smoothstep(0.2, 0.8, rng)) - cut * 0.12;
          c = mix(c, mix(vec3(.29,.16,.068),vec3(.69,.41,.15),rng) + cut*.09, uMood);
        } else if (uStyle > 4.5 && uStyle < 5.5) {
          // Cyber neon data-flow streamlines
          float flow = smoothstep(0.55, 0.95, sin(vWater.y * 14.0 - uTime * 3.4 + sin(vWater.x * 4.5) * 1.5));
          c = vec3(0.01, 0.10, 0.18) + vec3(0.14, 0.80, 1.0) * (0.11 + 0.56 * flow);
        } else if (uStyle > 5.5 && uStyle < 6.5) {
          // Golden autumn reflection tint
          c = mix(c, vec3(0.30, 0.45, 0.36), 0.22) + vec3(0.50, 0.34, 0.08) * (0.12 + 0.15 * broad);
        } else if (uStyle > 6.5) {
          // Winter frosted slate-ice mirror
          float iw = 0.5 + 0.5 * sin(vWater.x * 7.0 + vWater.y * 10.0 + uTime * 0.35);
          c = mix(vec3(0.26, 0.40, 0.50), vec3(0.72, 0.82, 0.90), 0.35 + 0.25 * iw) * (1.0 - 0.45 * uMood);
        }
        #ifdef USE_COLOR
          // Intersect the reflected sightline with the pool lettering plane.
          // Only the east basin is in this region; other water keeps its own ink.
          vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
          if (eye.x>.01 && vWater.x>=${poolSign.x} && vWater.y>=${poolSign.z-poolType.width-.04} && vWater.y<=${poolSign.z+.04}) {
            float t=(vWater.x-${poolSign.x})/eye.x;
            vec2 uv=vec2((${poolSign.z}-vWater.y+t*eye.z)/${poolType.width},
                         (${eastPool.top}+t*eye.y-${poolType.base})/${poolType.height}+.018*wave);
            if (all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1)))) {
              float ink=texture2D(uLetterpress,(vec2(4.,772.)+uv*vec2(1528.,120.))/vec2(2048.,1024.)).a;
              vec3 metal = uStyle == 5. ? vec3(.96,.49,.12) : vec3(.36,.034,.023);
              float seated = uStyle == 1. ? smoothstep(.34,.48,uBuild) : 1.;
              c=mix(c,metal,ink*.67*uInk*seated);
            }
          }
        #endif
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    })
  const waterMaterial = createWaterMaterial()
  const jinWaterMaterial = footprintMode ? createWaterMaterial() : waterMaterial
  // Vertex tint distinguishes turquoise pool tiles from the dark river, without
  // a material per basin. These uniforms are never changed by setFootprint.
  const bgWaterMaterial = createWaterMaterial()
  bgWaterMaterial.vertexColors = true
  ownedMaterials.add(bgWaterMaterial)
  function bgSurface(shape: THREE.Shape, x: number, z: number, y: number, tint: number) {
    const geo = new THREE.ShapeGeometry(shape, 32).rotateX(-Math.PI / 2)
    const taggable = footprintMode && (currentTag === 'swimPool' || currentTag === 'eastGate')
    const c = new THREE.Color(!switchable && footprintMode && !taggable ? 0xc6cfcb : tint),
      rgb = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    const surface = mesh(geo, bgWaterMaterial, y)
    surface.position.x = x
    surface.position.z = z
    surface.userData.campusTag = taggable ? currentTag : switchable ? '__bg_water' : null
  }
  const riverShape = polygonShape(huxiRiverPixels)
  bgSurface(riverShape, 0, 0, 0.062, 0x3d8380)
  const waterGeo = new THREE.ShapeGeometry(lakeShape, 48)
  // Keep local xy for the shader; orient the mesh instead of its geometry.
  const water = mesh(waterGeo, waterMaterial, 0.088)
  water.rotation.x = -Math.PI / 2
  ribbon(lakeOutline, 0.055, 0.095, materials.white, true)
  currentTag = null
  focusTag = null

  // Road skeleton traced in the SAME reference coordinates as the landmarks.
  for (const [i, line] of roadPixels.entries()) ribbon(asWorld(line), 0.18, 0.036 + i * 0.0004, materials.road)
  // The east entrance opens westward onto the existing campus axis. It is not
  // the four-pillar replica monument farther inside the campus.
  ribbon(
    asWorld([
      [1956, 637],
      [2090, 637],
      [2168, 637],
    ]),
    0.35,
    0.048,
    materials.path,
  )
  ribbon(asWorld(fitnessTrailPixels), 0.065, 0.048, materials.trail)
  for (const [i, park] of parkPixels.entries()) {
    if (i < 2) {
      if (footprintMode) currentTag = 'garden'
      focusTag = 'garden'
    }
    slab(smoothShape(asWorld(park)), 0.024, 0.008, i ? materials.meadow : materials.lawn)
    currentTag = null
    focusTag = null
  }
  for (const [i, path] of gardenPathPixels.entries()) {
    if (footprintMode && i < 4) currentTag = 'garden'
    ribbon(asWorld(path), 0.068, 0.042 + (i % 3) * 0.0008, materials.path)
    currentTag = null
  }
  for (const line of [
    [
      [1585, 615],
      [1670, 572],
      [1760, 586],
    ],
    [
      [1670, 905],
      [1840, 905],
      [1870, 811],
      [1950, 747],
      [1950, 612],
    ],
    [
      [1630, 735],
      [1700, 760],
      [1840, 768],
    ],
    [
      [1560, 493],
      [1540, 565],
      [1490, 595],
      [1430, 615],
    ],
  ])
    ribbon(asWorld(line), 0.12, 0.046, materials.path)

  for (const { positions, indices, material, tag } of groundRibbons.values()) {
    currentTag = tag
    mesh(ribbonGeometry(positions, indices), material)
  }
  currentTag = null
  groundRibbons.clear()

  // Circular fountain plaza west of Yun Lake; not a second anonymous building.
  if (footprintMode) currentTag = 'fountain'
  focusTag = 'fountain'
  for (const [radius, height, color] of [
    [0.47, 0.07, materials.bank],
    [0.38, 0.09, materials.roof],
    [0.32, 0.1, materials.glass],
    [0.24, 0.12, materials.bank],
    [0.16, 0.14, materials.glass],
  ] as const) {
    const m = mesh(new THREE.CylinderGeometry(radius, radius, 0.026, 48), color, height)
    m.position.x = landmarks.fountain.x
    m.position.z = landmarks.fountain.z
  }
  currentTag = null
  focusTag = null
  footprints.push({
    name: 'fountain-plaza',
    minX: landmarks.fountain.x - 0.5,
    maxX: landmarks.fountain.x + 0.5,
    minZ: landmarks.fountain.z - 0.5,
    maxZ: landmarks.fountain.z + 0.5,
  })

  placed('library', [1.6, 1.7], landmarks.library, 0.5, 0.85, 0, () => {
    // Library: characteristic red L silhouette, deep reveals, copper fins, glazed podium.
    groundBox(materials.path, 1.55, 0.075, 1.75, 3.45, 0.09, 1.65)
    box(materials.dark, 1.6, 0.98, 2.0, 2.15, 1.81, 0.54)
    box(materials.red, 1.6, 1.02, 2.3, 2.24, 1.9, 0.14)
    box(materials.red, 0.48, 1.02, 2.03, 0.13, 1.9, 0.66)
    box(materials.red, 2.73, 1.02, 2.03, 0.13, 1.9, 0.66)
    box(materials.red, 1.6, 1.95, 2.03, 2.38, 0.12, 0.72)
    // Recessed front with closely spaced red blades, repeated in a single GPU batch.
    for (let i = 0; i < 29; i++)
      box(materials.copper, 0.56 + i * 0.075, 1.14, 1.69, 0.033, 1.48, 0.18)
    box(materials.red, 2.56, 0.46, 1.44, 1.52, 0.72, 0.6)
    box(materials.dark, 2.72, 0.44, 1.126, 1.03, 0.3, 0.012)
    for (let i = 0; i < 10; i++)
      box(materials.copper, 2.24 + i * 0.102, 0.44, 1.11, 0.016, 0.3, 0.035)
    box(materials.glass, 0.98, 0.28, 1.28, 1.4, 0.4, 0.68)
    box(materials.brick, 0.98, 0.67, 1.29, 1.64, 0.47, 0.81)
    box(materials.roof, 0.98, 0.92, 1.29, 1.66, 0.035, 0.83)
    for (let i = 0; i < 12; i++) {
      box(materials.dark, 0.25 + i * 0.13, 0.67, 0.875, 0.083, 0.3, 0.014)
      box(materials.cream, 0.25 + i * 0.13, 0.48, 0.86, 0.022, 0.04, 0.045)
    }
    for (let i = 0; i < 7; i++)
      box(materials.brick, 0.27 + i * 0.23, 0.26, 0.9, 0.06, 0.41, 0.1)
    for (let i = 0; i < 4; i++)
      box(
        materials.bank,
        0.7,
        0.065 + i * 0.029,
        0.61 + i * 0.082,
        1.82,
        0.065,
        0.12,
      )
    // Tiny terrace seams, handrails, and roof furniture retain detail at close-up zoom.
    for (let i = 0; i < 14; i++)
      box(materials.cream, 0.15 + i * 0.11, 0.116, 0.5, 0.012, 0.008, 0.24)
    box(materials.steel, 1.76, 0.98, 1.27, 0.023, 0.11, 0.72)
    box(materials.steel, 0.15, 0.98, 1.27, 0.023, 0.11, 0.72)
    for (let i = 0; i < 3; i++)
      box(materials.roof, 1.1 + i * 0.36, 1.998, 2.05, 0.2, 0.1, 0.25)

    stamp('library', 1.6, 2.22, 1.57, 1.32, 0.23, Math.PI)
    for (const x of [1.1, 2.1])
      box(materials.steel, x, 2.07, 1.59, 0.02, 0.24, 0.02)
  })
  const primitives = { cube, gable, cylinder, sphere, pane: new THREE.PlaneGeometry(1, 1) }
  const kit: ZoneKit = {
    m: materials,
    windowRandom: seeded(0x48555849),
    mesh,
    water: bgSurface,
    part: (shape, ...args) => instance(primitives[shape], ...args),
    place: (name, px, py, bearing, draw) =>
      placed(name, [0, 0], mapPoint([px, py]), 1, 1, -THREE.MathUtils.degToRad(bearing), draw),
  }
  buildGates(kit, stamp)
  buildEast(kit)
  buildNorth(kit)
  buildSouth(kit)

  placed('sports', [3.27, -2.56], landmarks.sports, 0.7, 0.9, 0, () => {
    // Sports centre: broad curved metal roof, roof lanterns, and a finned lower wing.
    const sx = 3.27,
      sz = -2.56
    groundBox(materials.path, sx, 0.073, sz, 1.95, 0.09, 1.73)
    box(materials.dark, sx, 0.38, sz, 1.58, 0.6, 1.27)
    for (let i = 0; i < 5; i++)
      box(
        materials.brick,
        sx,
        0.12 + i * 0.032,
        sz - 0.78 - i * 0.045,
        1.87,
        0.032,
        0.09,
      )
    const roofShape = new THREE.Shape()
    roofShape.moveTo(-0.9, 0)
    roofShape.quadraticCurveTo(0, 0.34, 0.9, 0)
    roofShape.lineTo(0.9, -0.07)
    roofShape.quadraticCurveTo(0, 0.25, -0.9, -0.07)
    roofShape.closePath()
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 1.38,
      bevelEnabled: false,
      curveSegments: 28,
    })
    const roof = mesh(roofGeo, materials.steel)
    roof.position.set(sx, 0.82, sz - 0.69)
    roof.castShadow = true
    for (let i = 0; i < 7; i++) {
      const x = sx - 0.65 + i * 0.216
      box(
        materials.glass,
        x,
        0.87 + 0.11 * (1 - ((x - sx) / 0.9) ** 2),
        sz,
        0.047,
        0.055,
        0.7,
      )
    }
    box(materials.cream, sx + 0.97, 0.33, sz, 0.28, 0.49, 1.38)
    for (let i = 0; i < 15; i++)
      box(
        materials.steel,
        sx + 1.08,
        0.46,
        sz - 0.65 + i * 0.091,
        0.32,
        0.63,
        0.026,
        -0.2,
      )
    for (let i = 0; i < 11; i++)
      box(
        materials.steel,
        sx - 0.79 + i * 0.158,
        0.45,
        sz - 0.65,
        0.036,
        0.43,
        0.03,
      )
  })
  // The track is WEST of the sports centre, with its long axis north–south.
  placed('track', [3.35, -0.77], landmarks.track, 0.95, 1, Math.PI / 2, () => {
    // Adjacent athletics oval, with actual lane lines and a marked football pitch.
    function oval(w: number, d: number) {
      const s = new THREE.Shape(),
        r = d / 2,
        a = w / 2 - r
      s.moveTo(-a, -r)
      s.lineTo(a, -r)
      s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false)
      s.lineTo(-a, r)
      s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false)
      s.closePath()
      return s
    }
    const fieldX = 3.35,
      fieldZ = -0.77
    const apron = slab(oval(1.97, 1.26), 0.041, 0.013, materials.apron)
    apron.position.set(fieldX, 0.041, fieldZ)
    const track = slab(oval(1.8, 1.1), 0.055, 0.025, materials.track)
    track.position.x = fieldX
    track.position.z = fieldZ
    const turf = slab(oval(1.37, 0.68), 0.082, 0.005, materials.field)
    turf.position.x = fieldX
    turf.position.z = fieldZ
    for (let i = 0; i < 4; i++) {
      const points = oval(1.46 + i * 0.085, 0.77 + i * 0.085)
        .getPoints(56)
        .map((v) => new THREE.Vector3(v.x + fieldX, 0.088, fieldZ - v.y))
      mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points, true),
          100,
          0.006,
          3,
          true,
        ),
        materials.white,
      )
    }
    groundBox(materials.white, fieldX, 0.09, fieldZ, 0.009, 0.007, 0.5)
    for (const z of [-0.25, 0.25])
      groundBox(materials.white, fieldX, 0.09, fieldZ + z, 1.05, 0.007, 0.009)
    for (const x of [-0.53, 0.53])
      groundBox(materials.white, fieldX + x, 0.09, fieldZ, 0.009, 0.007, 0.5)
    const circle = new THREE.TorusGeometry(0.115, 0.005, 3, 32)
    circle.rotateX(-Math.PI / 2)
    const centre = mesh(circle, materials.white, 0.09)
    centre.position.x = fieldX
    centre.position.z = fieldZ
    for (const x of [-0.55, 0.55]) {
      for (const z of [-0.11, 0.11])
        box(materials.white, fieldX + x, 0.13, fieldZ + z, 0.014, 0.11, 0.014)
      box(materials.white, fieldX + x, 0.19, fieldZ, 0.014, 0.014, 0.23)
    }
  })
  // Jin Lake sits west / slightly south of Yun Lake, separated by the curving main road.
  const jin = smoothShape(asWorld(jinLakePixels))
  if (footprintMode) currentTag = 'jinLake'
  focusTag = 'jinLake'
  slab(jin, 0.045, 0.025, materials.bank)
  const jinWater = mesh(new THREE.ShapeGeometry(jin), jinWaterMaterial, 0.08)
  jinWater.rotation.x = -Math.PI / 2
  currentTag = null
  focusTag = null
  buildAmenities({ materials, box, groundBox, receiveInstance, mesh, placed })
  // Small furnishings stay on the park and lake promenades, not in neighbouring buildings.
  for (const p of [
    [1660, 699],
    [1690, 746],
    [1760, 585],
    [1430, 871],
    [1490, 918],
  ]) {
    const { x, z } = mapPoint(p)
    buildingBounds = new THREE.Box3()
    box(materials.wood, x, 0.17, z, 0.24, 0.035, 0.105)
    box(materials.wood, x, 0.235, z + 0.055, 0.24, 0.11, 0.025)
    for (const dx of [-0.08, 0.08])
      box(materials.dark, x + dx, 0.1, z, 0.025, 0.14, 0.075)
    reserve(`bench:${x},${z}`, buildingBounds)
    buildingBounds = undefined
  }
  for (const p of [
    [1685, 750],
    [1710, 745],
    [1640, 700],
    [1640, 601],
    [1790, 575],
    [1900, 776],
    [1915, 741],
    [1985, 740],
    [1545, 926],
  ]) {
    const { x, z } = mapPoint(p)
    buildingBounds = new THREE.Box3()
    instance(cylinder, materials.dark, x, 0.21, z, 0.012, 0.34, 0.012)
    instance(sphere, materials.gold, x, 0.4, z, 0.039, 0.041, 0.039)
    reserve(`lamp:${x},${z}`, buildingBounds)
    buildingBounds = undefined
  }
  for (const [name, bounds] of compoundBounds) reserve(name, bounds)
  const random = seeded(9129)
  const treeColors = [0xe1edb8, 0xb7cd8c, 0x97b778, 0xb1c298, 0xadc480]
  const shores = [lakeShape, jin, riverShape].map((shape) => shape.getPoints(150).map((p) => [p.x, -p.y]))
  const boundary = outline.getPoints(150).map((p) => [p.x, -p.y])
  const extent = (points: number[][]) => ({
    minX: Math.min(...points.map((p) => p[0])),
    maxX: Math.max(...points.map((p) => p[0])),
    minZ: Math.min(...points.map((p) => p[1])),
    maxZ: Math.max(...points.map((p) => p[1])),
  })
  const pathBoxes = plantingPaths.map((p) => extent(p.points)),
    shoreBoxes = shores.map(extent)
  const contacts = plantingPaths.map((p) => lineClearance(p.points)),
    shoreContacts = shores.map((p) => lineClearance(p, true))
  const boundaryContact = lineClearance(boundary, true)
  function near(x: number, z: number, b: ReturnType<typeof extent>, pad: number) {
    return x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad
  }
  let rejectedTrees = 0
  function blockedPlant(x: number, z: number, radius: number) {
    return (
      footprints.some(
        (b) =>
          near(x, z, b, radius + TREE_CLEARANCE) && distanceToFootprint(x, z, b) < radius + TREE_CLEARANCE,
      ) ||
      plantingPaths.some(
        (p, i) =>
          near(x, z, pathBoxes[i], radius + p.width / 2 + 0.025) &&
          contacts[i](x, z, radius + p.width / 2 + 0.025),
      ) ||
      shores.some(
        (p, i) =>
          near(x, z, shoreBoxes[i], radius + 0.06) &&
          (insidePolygon(x, z, p) || shoreContacts[i](x, z, radius + 0.06)),
      ) ||
      !insidePolygon(x, z, boundary) ||
      boundaryContact(x, z, radius + 0.025) ||
      trees.some((t) => Math.hypot(t.x - x, t.z - z) < radius + t.radius + 0.025) ||
      shrubs.some((t) => Math.hypot(t.x - x, t.z - z) < radius + t.radius + 0.025)
    )
  }
  // Only the original central park and its planting are interactive as garden.
  const parks = parkPixels.map(asWorld)
  const parkBoxes = parks.map(extent)
  function plantTag(x: number, z: number): string | null {
    if (!footprintMode) return null
    return insidePolygon(x, z, parks[0]) || insidePolygon(x, z, parks[1]) ? 'garden' : null
  }
  function tree(x: number, z: number, size = 0.22, pine = false, ginkgo?: number) {
    const h = size * 1.2 + random() * 0.08
    const rotation = random() * 2
    const color = ginkgo ?? treeColors[Math.floor(random() * treeColors.length)]
    const radius = canopyRadius(size)
    if (blockedPlant(x, z, radius)) {
      rejectedTrees++
      return
    }
    trees.push({ x, z, radius })
    placement.makeTranslation(0, wetlandRise(x,z), 0)
    const prevTag = currentTag
    if (footprintMode) currentTag = ginkgo === undefined ? plantTag(x, z) : null
    instance(cylinder, materials.wood, x, h / 2 + 0.04, z, 0.025, h, 0.025)
    instance(
      pine ? cone : sphere,
      ginkgo === undefined ? materials.leaves : materials.flower,
      x,
      h + size * 0.55,
      z,
      size,
      size * (pine ? 2.5 : 1.25),
      size,
      rotation,
      color,
    )
    if (size > 0.25)
      instance(
        sphere,
        materials.leaves,
        x + size * 0.35,
        h + size * 0.35,
        z + 0.05,
        size * 0.75,
        size * 0.83,
        size * 0.8,
        0,
        0xbdcc9c,
      )
    placement.identity()
    currentTag = prevTag
  }
  // Individual surveyed shoulders, before the general planting pass: preserve
  // the negative space beside the courts and keep gold off collectible gardens.
  const ginkgos = [
    [1633, 562],
    [1576, 569],
    [1568, 586],
    [1561, 605],
    [1557, 624],
    [1606, 707],
    [1613, 740],
    [1625, 771],
    [1629, 804],
    [1659, 871],
    [1677, 883],
    [1704, 886],
    [2037, 606],
    [2062, 606],
    [2087, 606],
  ]
  for (const [i, pixel] of ginkgos.entries()) {
    const { x, z } = mapPoint(pixel)
    tree(x, z, 0.079 + (i % 3) * 0.001, false, i % 2 ? 0xdfb43a : 0xe8be2b)
  }
  for (let row = 0; row < 15; row++)
    for (let col = 0; col < 13; col++) {
      const x = -5.0 + col * 0.34 + (random() - 0.5) * 0.17
      const z = -1.5 + row * 0.3 + (random() - 0.5) * 0.14
      const size = 0.11 + random() * 0.07
      if (parks.some((p) => insidePolygon(x, z, p))) tree(x, z, size, (row + col) % 4 === 0)
    }
  for (const p of [
    [1650, 830],
    [1665, 853],
    [1680, 880],
    [1705, 897],
    [1900, 790],
    [1927, 770],
    [1974, 704],
    [2060, 680],
    [2075, 735],
    [1590, 565],
    [1555, 565],
    [1765, 585],
    [2010, 498],
    [2020, 570],
    [2070, 531],
    [2070, 605],
    [2118, 570],
  ]) {
    const { x, z } = mapPoint(p)
    tree(x, z, 0.15)
  }
  // Shelter belts along the ten surveyed avenues. Sample their shoulders, not
  // their centre lines; skip any site taken by a compound, bridge or another crown.
  for (let station = 6; station <= 94 && trees.length < 52; station += 8) {
    for (const [roadIndex, path] of plantingPaths.slice(0, roadPixels.length).entries()) {
      const p = path.points[station],
        q = path.points[station + 1]
      const dx = q[0] - p[0],
        dz = q[1] - p[1],
        len = Math.hypot(dx, dz)
      if (!len) continue
      const sign = (station + roadIndex) % 3 === 0 ? -1 : 1,
        offset = sign * 0.27
      for (const side of [-1, 1])
        tree(
          p[0] + (side * offset * dz) / len,
          p[1] - (side * offset * dx) / len,
          0.096 + (roadIndex % 3) * 0.009,
        )
    }
  }
  // Walk staggered grids within the traced lawns. Interleave parks so a big
  // easy-to-fill patch cannot spend the reserve before we reach the river.
  const groves = parks.map((park, i) => {
    const b = parkBoxes[i],
      sites: number[][] = []
    for (let r = 0, z = b.minZ + 0.07; z <= b.maxZ; z += 0.205, r++) {
      for (let x = b.minX + 0.08 + (r % 2) * 0.095; x <= b.maxX; x += 0.213) {
        const px = x + (random() - 0.5) * 0.075,
          pz = z + (random() - 0.5) * 0.075
        if (insidePolygon(px, pz, park)) sites.push([px, pz])
      }
    }
    return sites
  })
  for (let row = 0; row < Math.max(...groves.map((g) => g.length)) && trees.length < 82; row++) {
    for (const [i, grove] of groves.entries()) {
      const p = grove[row]
      if (p && trees.length < 82) tree(p[0], p[1], 0.085 + random() * 0.053, (row + i) % 6 === 0)
    }
  }
  function shrub(x: number, z: number, radius: number, bloom = false) {
    if (blockedPlant(x, z, radius)) return
    shrubs.push({ x, z, radius })
    placement.makeTranslation(0, wetlandRise(x,z), 0)
    const prevTag = currentTag
    if (footprintMode) currentTag = plantTag(x, z)
    instance(sphere, materials.leaves, x, 0.064, z, radius, 0.048, radius, 0, 0xc2cd95)
    if (bloom)
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3
        instance(
          sphere,
          materials.flower,
          x + Math.sin(angle) * radius * 0.45,
          0.118,
          z + Math.cos(angle) * radius * 0.45,
          radius * 0.35,
          0.033,
          radius * 0.35,
          0,
          [0xc6a1cf, 0xeac781, 0xe1d9c4][i],
        )
      }
    placement.identity()
    currentTag = prevTag
  }
  for (let row = 0; row < 28; row++)
    for (let col = 0; col < 22; col++) {
      const x = -5.0 + col * 0.2 + (random() - 0.5) * 0.06
      const z = -1.5 + row * 0.17 + (random() - 0.5) * 0.06
      if (parks.some((p) => insidePolygon(x, z, p)))
        shrub(x, z, 0.06 + random() * 0.025, (col + row) % 3 === 0)
    }
  // Low bank plantings fit the narrow land between the orange trail and river.
  for(const index of [4,7]){
    const b=parkBoxes[index]
    for(let z=b.minZ;z<b.maxZ;z+=.109) for(let x=b.minX;x<b.maxX;x+=.133){
      if(insidePolygon(x,z,parks[index]) && wetlandRise(x,z)>.014)
        shrub(x,z,.045,false)
    }
  }
  // CQU's May 2024 flower-border update explicitly names the library's north side.
  // Render mixed low blooms rather than inventing another row of large trees.
  for (let i = 0; i < 9; i++) {
    const p = mapPoint([1680 + i * 7, 747])
    shrub(p.x, p.z, 0.045, true)
  }
  for (const p of [
    [2023, 540],
    [2023, 552],
    [2045, 533],
    [2089, 590],
    [2110, 581],
    [2100, 541],
    [2040, 597],
  ]) {
    const { x, z } = mapPoint(p)
    shrub(x, z, 0.062, true)
  }

  placed('lake-life', [0, 0], { x: landmarks.lake.x, z: landmarks.lake.z + 0.1 }, 0.7, 0.8, 0, () => {
    // Two swans: readable silhouettes at the lake close-up, not particle effects.
    const swans = new THREE.Group()
    parent.add(swans)
    for (const [x, z, angle] of [
      [0.44, -0.11, 0.15],
      [0.04, -0.42, -0.35],
    ]) {
      const swan = new THREE.Group()
      swan.position.set(x, 0.12, z)
      swan.rotation.y = angle
      const body = new THREE.Mesh(sphere, materials.white)
      body.scale.set(0.08, 0.045, 0.12)
      swan.add(body)
      const neckPath = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, -0.04),
        new THREE.Vector3(0, 0.1, -0.06),
        new THREE.Vector3(0, 0.13, -0.1),
        new THREE.Vector3(0, 0.1, -0.13),
      ])
      const neckGeo = new THREE.TubeGeometry(neckPath, 12, 0.012, 5, false)
      ownedGeometries.add(neckGeo)
      const neckMesh = new THREE.Mesh(neckGeo, materials.white)
      swan.add(neckMesh)
      const beak = new THREE.Mesh(cube, materials.copper)
      beak.position.set(0, 0.1, -0.144)
      beak.scale.set(0.019, 0.015, 0.036)
      swan.add(beak)
      if (footprintMode) {
        body.userData.campusTag = neckMesh.userData.campusTag = beak.userData.campusTag = 'lake'
      }
      swans.add(swan)
      ribbon(
        [
          [x - 0.1, z + 0.12],
          [x - 0.14, z + 0.23],
          [x - 0.18, z + 0.32],
        ],
        0.007,
        0.097,
        materials.bank,
      )
      ribbon(
        [
          [x + 0.1, z + 0.12],
          [x + 0.14, z + 0.23],
          [x + 0.18, z + 0.32],
        ],
        0.007,
        0.097,
        materials.bank,
      )
    }
  })
  signEntries.push(...press.bake(campusGroup, ownedGeometries, ownedMaterials))
  for (const entry of signEntries) lamplight.print(entry.material)
  staticGroup(
    campusGroup,
    ownedGeometries,
    new Set(Array.from(batches.values(), (b) => b.geometry)),
    registerTaggedMesh,
  )
  const instanceColor = new THREE.Color()
  // Only collectible garden foliage has vertex tint. Keep its shader variant
  // resident and neutralise the multipliers while its material is plaster.
  const naturalTints = new WeakMap<THREE.Mesh, Float32Array>()
  const foliageMeshes: THREE.Object3D[] = []
  for (const batch of batches.values()) {
    const instanced = new THREE.InstancedMesh(batch.geometry, batch.material, batch.matrices.length)
    batch.matrices.forEach((m, i) => instanced.setMatrixAt(i, m))
    // No all-white color buffer for architectural/line batches.
    if (batch.colors.length)
      for (let i = 0; i < batch.matrices.length; i++)
        instanced.setColorAt(i, instanceColor.setHex(batch.colors[i] ?? 0xffffff))
    // Write opaque architecture/decor depth before shading the broad base
    // beneath it. Especially important when a close-up fills the viewport.
    instanced.renderOrder = batch.castShadow ? -1 : 0
    instanced.castShadow = batch.castShadow
    instanced.receiveShadow = true
    instanced.computeBoundingSphere()
    campusGroup.add(instanced)
    if (
      batch.material === materials.leaves ||
      batch.material === materials.flower ||
      (batch.geometry === cylinder && batch.material === materials.wood)
    ) {
      foliageMeshes.push(instanced)
    }
    if (footprintMode && batch.tag) {
      if (instanced.instanceColor)
        naturalTints.set(instanced, new Float32Array(instanced.instanceColor.array))
      registerTaggedMesh(batch.tag, instanced, batch.material)
    }
  }

  batches.clear()
  const showLayout = switchable
    ? compactCampus(campusGroup, ownedGeometries, foliageMeshes, waterMaterial, jinWaterMaterial,
        new Set(taggedMeshes.get('__bg_arch')?.map(e => e.mesh)), plasterFor)
    : undefined
  showLayout?.(clayMode)
  // Render lists are siblings of the semantic source: ray sampling and ink outlines
  // still see exactly the original coloured geometry and never the submission proxies.
  const display = new THREE.Group()
  root.add(display)
  display.add(campusGroup)
  const packed = switchable
    ? packCampusInstances(campusGroup, display, foliageMeshes, lamplight, ownedGeometries, ownedMaterials)
    : undefined
  const roofSeats = roofCandidates.filter(p => !roofObstacles.some(b =>
    b.max.y > p.y + 1e-6 && b.min.x < p.x + 0.056 && b.max.x > p.x - 0.056 &&
    b.min.z < p.z + 0.056 && b.max.z > p.z - 0.056))
  const sharedShadowDepth = new THREE.MeshDepthMaterial()
  ownedMaterials.add(sharedShadowDepth)
  const styleProps = buildHuxiStyleProps(
    campusGroup,
    trees,
    shrubs,
    roofSeats,
    foliageMeshes,
    lamplight,
    sharedShadowDepth,
    (x, z) => blockedPlant(x, z, 0.056) || wetlandRise(x, z) > 0 ? null :
      parks.some(poly => insidePolygon(x, z, poly)) ? 0.032 : 0.02,
    display, packed?.leaves, withNaturalSurfaces,
    style => { commitStyle(style); options?.onStyleReady?.(style) },
  )
  roofCandidates.length = roofObstacles.length = 0
  root.add(styleProps.root)

  // Footprint mode materials & architectural miniature roof flags
  // Strictly added AFTER trees, shrubs, and footprints are finalized.
  type FootprintStatus = 'unvisited' | 'registered' | 'attended'
  const footprintMoodPairs: {
    material: THREE.MeshStandardMaterial
    day: THREE.Color
    twilight: THREE.Color
  }[] = []
  let registeredMaterials:
    | {
        main: THREE.MeshStandardMaterial
        trim: THREE.MeshStandardMaterial
        recess: THREE.MeshStandardMaterial
      }
    | undefined
  let flagMaterials:
    | {
        brassPole: THREE.MeshStandardMaterial
        celadonPole: THREE.MeshStandardMaterial
        attendedPennant: THREE.MeshStandardMaterial
        registeredPennant: THREE.MeshStandardMaterial
      }
    | undefined
  // Pack only visited landmarks into the front of each status batch.
  interface FlagBatch {
    posts: THREE.InstancedMesh
    cloth: THREE.InstancedMesh
    flags: { x: number; y: number; z: number; phase: number; scale: number }[]
  }
  let flagGroup: THREE.Group | undefined
  let flagBatches: Record<'attended' | 'registered', FlagBatch> | undefined
  const flagMatrix = new THREE.Matrix4()
  const flagScale = new THREE.Vector3()
  let flagTime: number | undefined

  function flutter(batch: FlagBatch) {
    if (!batch.flags.length) return
    for (let i = 0; i < batch.flags.length; i++) {
      const f = batch.flags[i]
      flagMatrix.makeRotationY(flagTime === undefined ? 0 : Math.sin(flagTime * 2.1 + f.phase) * 0.14)
      flagMatrix.scale(flagScale.setScalar(f.scale))
      flagMatrix.setPosition(f.x + 0.01*f.scale, f.y + 0.445*f.scale, f.z)
      batch.cloth.setMatrixAt(i, flagMatrix)
    }
    batch.cloth.instanceMatrix.needsUpdate = true
  }
  let currentMoodProgress = 0
  let lakeStatus: FootprintStatus = 'attended'
  let jinLakeStatus: FootprintStatus = 'attended'

  if (plasterMaterials) {
    const { main: plasterMain, trim: plasterTrim, recess: plasterRecess } = plasterMaterials
    const regMain = mat(0xc4dfe0, 0.78, {
      metalness: 0.08,
      emissive: 0x2e7d87,
      emissiveIntensity: 0,
    })
    const regTrim = mat(0x7fb5ba, 0.74, { metalness: 0.1 })
    const regRecess = mat(0x2e7d87, 0.42, {
      metalness: 0.18,
      emissive: 0x56beca,
      emissiveIntensity: 0,
    })

    registeredMaterials = {
      main: regMain,
      trim: regTrim,
      recess: regRecess,
    }
    footprintMoodPairs.push(
      {
        material: plasterMain,
        day: new THREE.Color(0xeae4d7),
        twilight: new THREE.Color(0x435663),
      },
      {
        material: plasterTrim,
        day: new THREE.Color(0xddd6c6),
        twilight: new THREE.Color(0x364754),
      },
      {
        material: plasterRecess,
        day: new THREE.Color(0xc5beb0),
        twilight: new THREE.Color(0x293944),
      },
      {
        material: regMain,
        day: new THREE.Color(0xc4dfe0),
        twilight: new THREE.Color(0x2d5f6b),
      },
      {
        material: regTrim,
        day: new THREE.Color(0x7fb5ba),
        twilight: new THREE.Color(0x234b56),
      },
      {
        material: regRecess,
        day: new THREE.Color(0x2e7d87),
        twilight: new THREE.Color(0x48a2ad),
      },
    )

    flagMaterials = {
      brassPole: mat(0xe3b660, 0.28, {
        metalness: 0.56,
        emissive: 0xf0c36d,
        emissiveIntensity: 0.08,
      }),
      celadonPole: mat(0xc4d4d6, 0.34, { metalness: 0.44 }),
      attendedPennant: mat(0xc23b28, 0.46, {
        metalness: 0.14,
        side: THREE.DoubleSide,
        emissive: 0xd9613c,
        emissiveIntensity: 0.08,
      }),
      registeredPennant: mat(0x2e7d87, 0.46, {
        metalness: 0.14,
        side: THREE.DoubleSide,
        emissive: 0x3fa3af,
        emissiveIntensity: 0.08,
      }),
    }

    const pedestalGeo = new THREE.CylinderGeometry(0.042, 0.052, 0.024, 12)
    const poleGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.52, 8)
    const finialGeo = new THREE.SphereGeometry(0.022, 8, 6)
    const pennantShape = new THREE.Shape()
    pennantShape.moveTo(0, 0.075)
    pennantShape.lineTo(0.27, 0.01)
    pennantShape.lineTo(0, -0.075)
    pennantShape.closePath()
    const pennantGeo = new THREE.ShapeGeometry(pennantShape)
    const parts = [
      pedestalGeo.translate(0, 0.012, 0),
      poleGeo.translate(0, 0.27, 0),
      finialGeo.translate(0, 0.54, 0),
    ]
    const postGeo = mergeGeometries(parts)!
    parts.forEach((g) => g.dispose())
    ownedGeometries.add(postGeo)
    ownedGeometries.add(pennantGeo)

    const group = new THREE.Group()
    flagGroup = group
    group.visible = clayMode
    group.name = 'footprint-flags'
    root.add(group)
    const capacity = Object.keys(FOOTPRINT_FLAG_HEIGHTS).length
    function batch(postMaterial: THREE.Material, clothMaterial: THREE.Material): FlagBatch {
      const posts = new THREE.InstancedMesh(postGeo, postMaterial, capacity)
      const cloth = new THREE.InstancedMesh(pennantGeo, clothMaterial, capacity)
      cloth.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      // Zero instances submit no primitives. Keeping these tiny batches in
      // the render list also warms their fixed shader variants on frame one.
      posts.count = cloth.count = 0
      posts.frustumCulled = cloth.frustumCulled = false
      group.add(posts, cloth)
      return { posts, cloth, flags: [] }
    }
    flagBatches = {
      attended: batch(flagMaterials.brassPole, flagMaterials.attendedPennant),
      registered: batch(flagMaterials.celadonPole, flagMaterials.registeredPennant),
    }
  }

  // Lightweight warm architectural light pools for Chongqing twilight (no shadows, no meshes).
  const lanternLights = (
    [
      [landmarks.library, 1.45, 0xffbe66, 4.5, 5.8],
      [mapPoint(gatePixel('eastGate', -.79, .32)), .48, 0xffc978, .84, 1.8],
      [mapPoint(gatePixel('eastGate', 1.00, .37)), .27, 0xffca8a, .31, 1.14],
      [mapPoint(gatePixel('northGate', .13, -.20)), .30, 0xffc986, .26, 1.20],
      [landmarks.studentCenter, 1.15, 0xffb85c, 3.8, 5.0],
      [landmarks.lake, 1.35, 0xffc470, 4.0, 5.6],
      [{ x: -2.4, z: -3.2 }, 1.45, 0xffb95e, 3.6, 5.8],
      [{ x: -3.2, z: 3.8 }, 1.50, 0xffc26b, 3.8, 6.0],
    ] as const
  ).map(([point, y, color, maxIntensity, distance]) => {
    const light = new THREE.PointLight(color, 0, distance, 1.6)
    light.position.set(point.x, y, point.z)
    light.castShadow = false
    root.add(light)
    return { light, maxIntensity }
  })
  const moodColorPairs: {
    material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
    day: THREE.Color
    twilight: THREE.Color
  }[] = [
    {
      material: materials.base,
      day: new THREE.Color(0x24343b),
      twilight: new THREE.Color(0x142028),
    },
    {
      material: materials.ground,
      day: new THREE.Color(0x879970),
      twilight: new THREE.Color(0x465b55),
    },
    {
      material: materials.lawn,
      day: new THREE.Color(0x7a9860),
      twilight: new THREE.Color(0x3b584d),
    },
    {
      material: materials.meadow,
      day: new THREE.Color(0x94a86e),
      twilight: new THREE.Color(0x4b6355),
    },
    {
      material: materials.leaves,
      day: new THREE.Color(0x7d9758),
      twilight: new THREE.Color(0x486258),
    },
    {
      material: materials.road,
      day: new THREE.Color(0x5d6e6e),
      twilight: new THREE.Color(0x35474f),
    },
    {
      material: materials.bank,
      day: new THREE.Color(0xe2dac0),
      twilight: new THREE.Color(0x9fa8a3),
    },
    {
      material: materials.path,
      day: new THREE.Color(0xddd4b6),
      twilight: new THREE.Color(0x99a39f),
    },
    {
      material: materials.cream,
      day: new THREE.Color(0xe6e1cd),
      twilight: new THREE.Color(0xb5c0c4),
    },
    {
      material: materials.roof,
      day: new THREE.Color(0x9ea59d),
      twilight: new THREE.Color(0x647580),
    },
    {
      material: materials.glass,
      day: new THREE.Color(0x3a6a70),
      twilight: new THREE.Color(0xd99b43),
    },
  ]

  for (const [material, twilight] of [
    [materials.tileRoof, 0x949db2],
    [materials.warmStone, 0xacbac4],
    [materials.coolStone, 0x91a3af],
    [materials.glassDim, 0x263c4c],
    [materials.dormLit, 0x80644d],
    [materials.labLit, 0x76848a],
    [materials.blueRoof, 0x505f70],
    [materials.shale, 0x353e48],
    [materials.vermilion, 0x873d30],
    [materials.sandstone, 0x8b827c],
    [materials.ashlar, 0x879398],
    [materials.porcelain, 0xa7b4bf],
    [materials.apron, 0x294f69],
    [materials.terracotta, 0x804c40],
    [materials.shell, 0x94a1af],
    [materials.trail, 0x996453],
  ] as const)
    moodColorPairs.push({ material, day: material.color.clone(), twilight: new THREE.Color(twilight) })

  function applyWaterColors(
    target: THREE.ShaderMaterial,
    status: FootprintStatus,
    t: number,
  ) {
    if (!clayMode || status === 'attended') {
      target.uniforms.deep.value.lerpColors(waterDeepDay, waterDeepTwilight, t)
      target.uniforms.shallow.value.lerpColors(
        waterShallowDay,
        waterShallowTwilight,
        t,
      )
    } else if (status === 'registered') {
      target.uniforms.deep.value.lerpColors(
        waterRegDeepDay,
        waterRegDeepTwilight,
        t,
      )
      target.uniforms.shallow.value.lerpColors(
        waterRegShallowDay,
        waterRegShallowTwilight,
        t,
      )
    } else {
      target.uniforms.deep.value.lerpColors(
        waterPlasterDeepDay,
        waterPlasterDeepTwilight,
        t,
      )
      target.uniforms.shallow.value.lerpColors(
        waterPlasterShallowDay,
        waterPlasterShallowTwilight,
        t,
      )
    }
  }

  function resolveFootprintMaterial(
    original: THREE.Material,
    status: FootprintStatus,
  ): THREE.Material {
    if (status === 'attended' || !plasterMaterials || !registeredMaterials) {
      return original
    }
    const palette =
      status === 'registered' ? registeredMaterials : plasterMaterials
    if (recessOriginals.has(original)) return palette.recess
    if (trimOriginals.has(original)) return palette.trim
    return palette.main
  }

  const lastStatus = new Map<string, FootprintStatus>()
  let lastFootprint: CampusFootprintState | null = null
  function withNaturalSurfaces(build: () => HuxiWorldHandle) {
    // A first visit from clay/twilight must produce the same sculpture as a
    // daylight visit. No render occurs during this synchronous survey transaction.
    const mood = currentMoodProgress, clay = clayMode && switchable, fp = lastFootprint
    if (clay) setFootprintMode(false, null)
    if (mood) setMood(0)
    try { return build() } finally {
      if (clay) setFootprintMode(true, fp)
      if (mood) setMood(mood)
    }
  }
  function setFootprint(state: CampusFootprintState | null) {
    lastFootprint = state
    if (!footprintMode) return false
    const attendedSet = new Set(state?.attended ?? [])
    const registeredSet = new Set(state?.registered ?? [])
    const statusOf = (tag: string): FootprintStatus => {
      if (!clayMode || attendedSet.has(tag)) return 'attended'
      if (registeredSet.has(tag)) return 'registered'
      return 'unvisited'
    }

    let changed = false
    for (const [tag, entries] of taggedMeshes) {
      const status = statusOf(tag)
      if (lastStatus.get(tag) === status) continue
      changed = true
      lastStatus.set(tag, status)
      for (const entry of entries) {
        const vColors = naturalVertexColors.get(entry.mesh)
        if (vColors) {
          const attr = entry.mesh.geometry.getAttribute('color') as THREE.BufferAttribute
          const arr = attr.array as Float32Array
          if (status === 'attended') {
            arr.set(vColors)
          } else {
            const fill = status === 'registered' ? waterRegDeepDay : waterPlasterDeepDay
            for (let i = 0; i < arr.length; i += 3) fill.toArray(arr, i)
          }
          attr.needsUpdate = true
          continue
        }
        const tint = naturalTints.get(entry.mesh)
        if (tint) {
          const colors = (entry.mesh as THREE.InstancedMesh).instanceColor!
          if (status === 'attended') colors.array.set(tint)
          else colors.array.fill(1)
          colors.needsUpdate = true
        }
        entry.mesh.material = resolveFootprintMaterial(
          entry.originalMaterial,
          status,
        )
      }
    }
    if (!changed) return false
    packed?.refresh()
    for (const entry of signEntries) {
      const status = statusOf(entry.tag)
      entry.material.opacity =
        status === 'attended' ? 1 : status === 'registered' ? 0.62 : 0.24
    }

    poolInk.value = statusOf('eastGate') === 'attended' ? 1 : 0
    lakeStatus = statusOf('lake')
    jinLakeStatus = statusOf('jinLake')
    applyWaterColors(waterMaterial, lakeStatus, currentMoodProgress)
    if (jinWaterMaterial !== waterMaterial) {
      applyWaterColors(jinWaterMaterial, jinLakeStatus, currentMoodProgress)
    }

    if (flagBatches) {
      flagBatches.attended.flags.length = flagBatches.registered.flags.length = 0
      let phaseIndex = 0
      for (const [key, y] of Object.entries(FOOTPRINT_FLAG_HEIGHTS)) {
        const status = statusOf(key)
        if (clayMode && status !== 'unvisited') {
          const batch = flagBatches[status]
          const { x, z } = gateFlagSeats[key] ?? landmarks[key as keyof typeof landmarks]
          const scale = key === 'westGate' ? .48 : key === 'northGate' ? .68 : 1
          batch.posts.setMatrixAt(batch.flags.length, flagMatrix.makeScale(scale,scale,scale).setPosition(x,y,z))
          batch.flags.push({ x, y, z, scale, phase: phaseIndex * 0.73 })
        }
        phaseIndex++
      }
      for (const batch of Object.values(flagBatches)) {
        batch.posts.count = batch.cloth.count = batch.flags.length
        batch.posts.instanceMatrix.needsUpdate = true
        flutter(batch)
      }
    }
    return true
  }

  function setFootprintMode(enabled: boolean, state: CampusFootprintState | null) {
    if (!switchable || enabled === clayMode) return false
    clayMode = enabled
    showLayout!(enabled)
    if (flagGroup) flagGroup.visible = enabled
    lastStatus.clear()
    setFootprint(state)
    return true
  }

  function setMood(progress: number) {
    const t = THREE.MathUtils.clamp(progress, 0, 1)
    currentMoodProgress = t
    for (let i = 0; i < moodColorPairs.length; i++) {
      const pair = moodColorPairs[i]
      pair.material.color.lerpColors(pair.day, pair.twilight, t)
    }
    materials.glassDim.emissiveIntensity = 0.15 * t
    materials.dormLit.emissiveIntensity = 1.65 * t
    materials.labLit.emissiveIntensity = 1.25 * t
    materials.glass.emissiveIntensity = 1.55 * t
    materials.glass.roughness = THREE.MathUtils.lerp(0.24, 0.18, t)
    materials.gold.emissiveIntensity = 0.55 * t
    for (let i = 0; i < footprintMoodPairs.length; i++) {
      const pair = footprintMoodPairs[i]
      pair.material.color.lerpColors(pair.day, pair.twilight, t)
    }
    if (plasterMaterials && registeredMaterials) {
      plasterMaterials.recess.emissiveIntensity = 0.12 * t
      registeredMaterials.main.emissiveIntensity = 0.2 * t
      registeredMaterials.recess.emissiveIntensity = 0.45 * t
    }
    if (flagMaterials) {
      flagMaterials.brassPole.emissiveIntensity = 0.08 + 0.35 * t
      flagMaterials.attendedPennant.emissiveIntensity = 0.08 + 0.32 * t
      flagMaterials.registeredPennant.emissiveIntensity = 0.08 + 0.3 * t
    }
    applyWaterColors(waterMaterial, lakeStatus, t)
    if (jinWaterMaterial !== waterMaterial) {
      applyWaterColors(jinWaterMaterial, jinLakeStatus, t)
    }
    packed?.palette()
    waterMood.value = t
    lamplight.mood.value = t
    lamplight.count.value = t > 0 ? lanternLights.length : 0
    for (let i = 0; i < lanternLights.length; i++) {
      const { light, maxIntensity } = lanternLights[i]
      // Keep the light count (and hence the program key) stable across moods.
      light.intensity = maxIntensity * t
    }
  }
  function commitStyle(style: CampusStyleId) {
    lamplight.style.value = getCampusStyleMeta(style).index
  }
  function setStyle(style: CampusStyleId) {
    if (!styleProps.setStyle(style)) return false
    commitStyle(style)
    return true
  }
  function setBuild(progress: number) {
    lamplight.build.value = THREE.MathUtils.clamp(progress, 0, 1)
  }
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh && obj.castShadow) obj.customDepthMaterial = sharedShadowDepth
  })
  const swans = campusGroup.getObjectByName('lake-life')!
  function getFocusMeshes(tag: string): CampusFocusSource | null {
    const tagged = taggedMeshes.get(tag) ?? []
    const rawInst = rawFocusInstances.get(tag) ?? []
    if (!tagged.length && !rawInst.length) return null

    const isGroundPlan = GROUND_FOCUS_TAGS.has(tag)
    const foliageSet = new Set<THREE.Object3D>(foliageMeshes)

    const baseTagged = tagged.filter((entry) => {
      if (tag === 'garden') {
        return entry.originalMaterial === materials.lawn || entry.originalMaterial === materials.meadow
      }
      if (tag === 'lake' || tag === 'jinLake') {
        return entry.mesh.parent !== swans
      }
      return !foliageSet.has(entry.mesh)
    })
    const baseRaw = rawInst.filter((item) => !item.isFoliage)

    const hasShadowCasters =
      baseTagged.some((entry) => entry.mesh.castShadow) ||
      baseRaw.some((item) => item.castShadow)

    const selectedTagged =
      isGroundPlan || !hasShadowCasters
        ? baseTagged
        : baseTagged.filter((entry) => entry.mesh.castShadow)
    const selectedRaw =
      isGroundPlan || !hasShadowCasters
        ? baseRaw
        : baseRaw.filter((item) => item.castShadow)

    const groupedInst = new Map<THREE.BufferGeometry, { arrays: Float32Array[]; total: number }>()
    const statics: THREE.BufferGeometry[] = []

    for (const entry of selectedTagged) {
      if (entry.mesh instanceof THREE.InstancedMesh) {
        let bucket = groupedInst.get(entry.mesh.geometry)
        if (!bucket) {
          bucket = { arrays: [], total: 0 }
          groupedInst.set(entry.mesh.geometry, bucket)
        }
        const slice = entry.mesh.instanceMatrix.array.subarray(0, entry.mesh.count * 16) as Float32Array
        bucket.arrays.push(slice)
        bucket.total += entry.mesh.count
      } else {
        statics.push(entry.mesh.geometry)
      }
    }

    if (selectedRaw.length) {
      const byGeo = new Map<THREE.BufferGeometry, THREE.Matrix4[]>()
      for (const item of selectedRaw) {
        let list = byGeo.get(item.geometry)
        if (!list) {
          list = []
          byGeo.set(item.geometry, list)
        }
        list.push(item.matrix)
      }
      for (const [geometry, list] of byGeo) {
        const arr = new Float32Array(list.length * 16)
        for (let i = 0; i < list.length; i++) list[i].toArray(arr, i * 16)
        let bucket = groupedInst.get(geometry)
        if (!bucket) {
          bucket = { arrays: [], total: 0 }
          groupedInst.set(geometry, bucket)
        }
        bucket.arrays.push(arr)
        bucket.total += list.length
      }
    }

    const instances: CampusFocusSource['instances'] = []
    for (const [geometry, bucket] of groupedInst) {
      const matrices = new Float32Array(bucket.total * 16)
      let offset = 0
      for (const arr of bucket.arrays) {
        matrices.set(arr, offset)
        offset += arr.length
      }
      instances.push({ geometry, matrices, count: bucket.total })
    }

    if (!instances.length && !statics.length) return null
    return { instances, statics, isGroundPlan }
  }
  setMood(0)
  if (footprintMode) setFootprint(options?.initialFootprint ?? null)
  return {
    root,
    planting: {
      trees,
      shrubs,
      footprints,
      paths: plantingPaths,
      shores,
      boundary,
      rejectedTrees,
    },
    moodMaterials: {
      base: materials.base,
      ground: materials.ground,
      lawn: materials.lawn,
      glass: materials.glass,
      gold: materials.gold,
      water: waterMaterial,
    },
    setMood,
    setStyle,
    styleState: styleProps.state,
    cancelLoads: styleProps.cancelLoads,
    setBuild,
    setFootprint,
    setFootprintMode,
    getFocusMeshes,
    update(time: number) {
      waterTime.value = time
      lamplight.time.value = time
      styleProps.update(time, currentMoodProgress)
      // The water shader animates; the swan silhouettes retain their map position.
      swans.position.y = Math.sin(time * 0.16) * 0.004
      if (clayMode && flagBatches) {
        flagTime = time
        flutter(flagBatches.attended)
        flutter(flagBatches.registered)
      }
    },
    dispose() {
      styleProps.dispose()
      root.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose()
      })
      lamplight.dispose()
      lanternLights.forEach(({ light }) => light.dispose())
      ownedGeometries.forEach((g) => g.dispose())
      ownedMaterials.forEach((m) => m.dispose())
      textures.forEach((t) => t.dispose())
      rawFocusInstances.clear()
      taggedMeshes.clear()
      root.clear()
    },
  }
}
