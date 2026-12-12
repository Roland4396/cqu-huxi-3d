// Lazy dynamic-import orchestrator for CQU Huxi's 7 genuine 3D sculptural style worlds.
// Zero extra bundles or geometry built on default `maquette` boot; every style world loads
// on demand with stale-request cancellation, shared seasonal particles & 小白 shuttles,
// and 100% leak-free teardown.
import * as THREE from 'three'
import { disposeDrawables } from './huxi-dispose'
import type { campusLamplight } from './huxi-lamplight'
import type { Canopy } from './huxi-clearance'
import type { CampusStyleId } from '@/utils/campus-style'
import type { HuxiSurfaceSampler } from './huxi-surface-sampler'
import type { HuxiWorldContext, HuxiWorldHandle } from './huxi-world-shared'

export function buildHuxiStyleProps(
  campusGroup: THREE.Group,
  trees: Canopy[],
  shrubs: Canopy[],
  roofSeats: { x: number; y: number; z: number; hex: number }[],
  foliageMeshes: THREE.Object3D[],
  light: ReturnType<typeof campusLamplight>,
  shadowDepth: THREE.MeshDepthMaterial,
  groundSeat: (x: number, z: number) => number | null,
  display: THREE.Group,
  displayLeaves: THREE.Object3D | undefined,
  withNaturalSurfaces: (build: () => HuxiWorldHandle) => HuxiWorldHandle,
  onWorldReady?: (style: CampusStyleId) => void,
) {
  const root = new THREE.Group()
  root.name = 'huxi-style-props'

  const worlds = new Map<CampusStyleId, HuxiWorldHandle>()

  let motion: ReturnType<typeof import('./huxi-world-motion').buildWorldMotion> | undefined
  let sampler: HuxiSurfaceSampler | undefined
  const getSampler: HuxiWorldContext['getSampler'] = (create) => {
    if (!sampler) sampler = create(campusGroup, foliageMeshes)
    return sampler
  }

  const ctx: HuxiWorldContext = {
    campusGroup,
    outlineCache: new Map(),
    foliageMeshes,
    getSampler,
    trees,
    shrubs,
    roofSeats,
    lamplight: light,
    shadowDepth,
    groundSeat,
  }

  const loaders = {
    lego: () => import('./huxi-world-lego').then(m => m.buildHuxiLegoWorld),
    holo: () => import('./huxi-world-holo').then(m => m.buildHuxiHoloWorld),
    anime: () => import('./huxi-world-anime').then(m => m.buildHuxiAnimeWorld),
    snow: () => import('./huxi-world-snow').then(m => m.buildHuxiSnowWorld),
    shanshui: () => import('./huxi-world-shanshui').then(m => m.buildHuxiShanshuiWorld),
    autumn: () => import('./huxi-world-autumn').then(m => m.buildHuxiAutumnWorld),
    papercut: () => import('./huxi-world-papercut').then(m => m.buildHuxiPapercutWorld),
  }
  let requested: CampusStyleId = 'maquette'
  let loadError = ''
  let activeStyle: CampusStyleId = 'maquette'
  let activeWorld: HuxiWorldHandle | undefined
  let styleToken = 0
  let disposed = false
  let lastTime = 0
  let lastMood = 0

  function applyWorldVisibility(id: CampusStyleId, world: HuxiWorldHandle | undefined) {
    if (activeWorld && activeWorld !== world) activeWorld.group.visible = false
    activeWorld = world
    if (activeWorld) activeWorld.group.visible = true

    const replacesCampus = id === 'lego' || id === 'holo'
    display.visible = !replacesCampus || !activeWorld

    const customFoliage = id !== 'maquette' && !!activeWorld
    if (displayLeaves) displayLeaves.visible = !customFoliage
    for (const fm of foliageMeshes) fm.visible = !customFoliage

    motion?.show(id)
  }

  function isSeasonal(style: CampusStyleId) {
    return style === 'lego' || style === 'snow' || style === 'autumn' || style === 'anime'
  }

  // Start downloading a world's code ahead of a likely click (hover, focus or
  // touch on its button). Only the modules are fetched: nothing is built or
  // allocated, and a failure here is left for setStyle to report.
  function prefetch(style: CampusStyleId) {
    if (disposed || style === 'maquette' || worlds.has(style)) return
    loaders[style]().catch(() => {})
    if (isSeasonal(style) && !motion) import('./huxi-world-motion').catch(() => {})
  }

  function setStyle(style: CampusStyleId) {
    requested = style
    const token = ++styleToken
    loadError = ''
    const cached = worlds.get(style)
    if (style === 'maquette' || cached) {
      activeStyle = style
      applyWorldVisibility(style, cached)
      update(lastTime, lastMood)
      return true
    }
    // Imports are cached by the module loader. Check the ticket BEFORE allocating
    // any geometry (also covers unmount). Keep the complete old frame until commit.
    const seasonal = isSeasonal(style)
    Promise.all([loaders[style](), seasonal && !motion ? import('./huxi-world-motion') : undefined])
      .then(([build, module]) => {
        if (disposed || token !== styleToken) return
        if (module && !motion) { motion = module.buildWorldMotion(); root.add(motion.root) }
        const handle = withNaturalSurfaces(() => build(ctx))
        handle.group.traverse(o => {
          if (o instanceof THREE.Mesh && o.castShadow) o.customDepthMaterial ??= shadowDepth
        })
        worlds.set(style, handle)
        if (worlds.has('lego') && worlds.has('snow') && worlds.has('autumn')) sampler = undefined
        root.add(handle.group)
        activeStyle = style
        applyWorldVisibility(style, handle)
        update(lastTime, lastMood)
        onWorldReady?.(style)
      }).catch(error => {
        if (!disposed && token === styleToken) {
          loadError = String(error)
          console.error('Could not activate campus edition:', style, error)
        }
      })
    return false
  }

  function update(time: number, mood: number) {
    lastTime = time
    lastMood = mood
    activeWorld?.update?.(time, mood)

    motion?.update(time, activeStyle)
  }

  function disposeHandle(handle: HuxiWorldHandle, shared: Set<THREE.BufferGeometry>) {
    handle.dispose?.()
    disposeDrawables(handle.group, handle.textures, shared)
    handle.group.clear()
  }

  function cancelLoads() { styleToken++ }

  function dispose() {
    disposed = true
    cancelLoads()
    const shared = new Set(ctx.outlineCache.values())
    for (const w of worlds.values()) disposeHandle(w, shared)
    shared.forEach(geometry => geometry.dispose())
    ctx.outlineCache.clear()
    worlds.clear()

    motion?.dispose()
    motion = undefined
    root.clear()
    sampler = undefined
    activeWorld = undefined
  }

  return { root, setStyle, prefetch, update, cancelLoads, dispose,
    state: () => ({ requested, ready: activeStyle, error: loadError, built: worlds.size,
      visibleWorlds: [...worlds].filter(([,w]) => w.group.visible).map(([id]) => id),
      campusVisible: display.visible }),
  }
}
