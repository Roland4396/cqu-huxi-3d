import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { gsap } from 'gsap'
import {
  buildHuxiCampus,
  campusLandmarkViews,
  campusViews,
  type CampusCameraTarget,
  type CampusFootprintState,
  type CampusView,
} from './huxi-campus'
import { landmarks } from './huxi-layout'
import { VENUE_TO_LANDMARK } from './huxi-venues'
import {
  campusMarkerAnchor,
  positionCampusMarker,
  type CampusMarkerBinding,
} from './campus-activity-markers'
import { createHuxiFocusOutline } from './huxi-focus-outline'
import { createHuxiLandmarkPicker } from './huxi-landmark-picker'
import type { CampusMood } from '@/utils/campus-mood'
import type { CampusStyleId } from '@/utils/campus-style'

export type { CampusMood, CampusStyleId }

export interface SummitSceneOptions {
  switchableFootprint?: boolean
  footprintMode?: boolean
  /** Name mapped landmarks under the mouse and select them on click or tap. */
  pickLandmarks?: boolean
  onLandmarkPick?: (landmark: string) => void
  onLandmarkHover?: (landmark: string | null) => void
  initialTarget?: string | null
  initialMood?: CampusMood
  initialStyle?: CampusStyleId
  initialOffsetX?: number
  initialFootprint?: CampusFootprintState | null
  onStyleReady?: (style: CampusStyleId) => void
}

// Resolve sRGB endpoints to linear colours once. A mood tick only mutates
// the existing lights, water and material uniforms.
function rig(sun: number, sunIntensity: number, sky: number, ground: number,
             hemiIntensity: number, rim: number, rimIntensity: number, exposure: number) {
  return {
    sunColor: new THREE.Color(sun), sunIntensity,
    hemiSky: new THREE.Color(sky), hemiGround: new THREE.Color(ground), hemiIntensity,
    rimColor: new THREE.Color(rim), rimIntensity, exposure,
  }
}
const daylight = {
  day: rig(0xffe3b8, 3.25, 0xf3efe4, 0x3d5258, 2.15, 0xb8dce3, 1.35, 1.18),
  twilight: rig(0x7fa8d6, 0.95, 0x3b5e7d, 0x16242c, 1.15, 0xe8a85a, 0.9, 1.12),
}
const scanRig = rig(0x62ecff, 1.05, 0x4ed8f0, 0x081a28, 0.72, 0xffb84d, 1.1, 1.24)
const lightRigs = {
  maquette: daylight, lego: daylight, holo: { day: scanRig, twilight: scanRig },
  anime: {
    day: rig(0xfff8e2, 3.4, 0xd8eeff, 0x7088b8, 2.25, 0xbee8ff, 1.5, 1.18),
    twilight: rig(0xff9c66, 2.05, 0xb874b8, 0x523156, 1.35, 0xff7e78, 1.85, 1.14),
  },
  shanshui: {
    day: rig(0xfff4d8, 2.25, 0xf8f3e4, 0x88998e, 1.45, 0xd4e5dd, 0.95, 1.04),
    twilight: rig(0xdfb888, 1.15, 0x6c899a, 0x283a42, 1.25, 0x86b0ba, 0.95, 1.12),
  },
  papercut: {
    day: rig(0xfff2dc, 3.0, 0xfff8ec, 0x9a8872, 2.1, 0xf0dfc6, 1.2, 1.14),
    twilight: rig(0xffa95c, 0.85, 0x4b3f54, 0x281e1a, 0.88, 0xffaf54, 1.4, 1.2),
  },
  autumn: {
    day: rig(0xffe1a8, 3.45, 0xfff4df, 0x6e5f44, 2.15, 0xffdba0, 1.45, 1.18),
    twilight: rig(0xe89c5a, 1.1, 0x7e6d94, 0x2a2024, 1.15, 0xdc8b5e, 1.05, 1.18),
  },
  snow: {
    day: rig(0xf4f9ff, 2.95, 0xe6f2ff, 0x6e839e, 2.25, 0xcce4ff, 1.4, 1.14),
    twilight: rig(0x9fc2f0, 1.05, 0x587aa8, 0x1f2d40, 1.25, 0x95b8ec, 1.1, 1.14),
  },
}

function resolveCameraTarget(target: string): CampusCameraTarget {
  if (Object.prototype.hasOwnProperty.call(campusViews, target)) {
    return campusViews[target as CampusView]
  }
  if (Object.prototype.hasOwnProperty.call(campusLandmarkViews, target)) {
    return campusLandmarkViews[target]
  }
  const mappedLandmark = VENUE_TO_LANDMARK[target]
  if (
    mappedLandmark &&
    Object.prototype.hasOwnProperty.call(campusLandmarkViews, mappedLandmark)
  ) {
    return campusLandmarkViews[mappedLandmark]
  }
  return campusViews.overview
}

function resolveFocusLandmark(target: string | null | undefined): string | null {
  if (!target || target === 'overview' || target === 'plan') return null
  const resolved = VENUE_TO_LANDMARK[target] ?? target
  return Object.prototype.hasOwnProperty.call(campusLandmarkViews, resolved) ? resolved : null
}

/** Three r186's state manager owns four placeholder textures and three scratch
 * framebuffers with no public disposal hook. Capture constructor allocations
 * on this private context only. Restore native methods before the first draw. */
function createOwnedRenderer(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  const textures: WebGLTexture[] = [], framebuffers: WebGLFramebuffer[] = []
  const texture = gl.createTexture, framebuffer = gl.createFramebuffer
  const t = Object.getOwnPropertyDescriptor(gl, 'createTexture')
  const f = Object.getOwnPropertyDescriptor(gl, 'createFramebuffer')
  function releaseScratch() {
    for (const resource of textures) gl.deleteTexture(resource)
    for (const resource of framebuffers) gl.deleteFramebuffer(resource)
    textures.length = framebuffers.length = 0
  }
  try {
    gl.createTexture = () => { const r = texture.call(gl); if (r) textures.push(r); return r }
    gl.createFramebuffer = () => { const r = framebuffer.call(gl); if (r) framebuffers.push(r); return r }
    const renderer = new THREE.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true})
    return {renderer, releaseRenderer() { renderer.dispose(); releaseScratch() }}
  } catch (error) {
    releaseScratch()
    throw error
  } finally {
    if (t) Object.defineProperty(gl, 'createTexture', t)
    else Reflect.deleteProperty(gl, 'createTexture')
    if (f) Object.defineProperty(gl, 'createFramebuffer', f)
    else Reflect.deleteProperty(gl, 'createFramebuffer')
  }
}

/** Compatible scene lifecycle; the former abstract summit is now a Huxi miniature. */
export function createSummitScene(
  host: HTMLElement,
  onContextLost: () => void,
  options?: SummitSceneOptions,
) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'default',
  })
  if (!context) throw new Error('WebGL2 unavailable')
  const {renderer, releaseRenderer} = createOwnedRenderer(canvas, context)
  const targetPixelRatio = () => Math.min(window.devicePixelRatio || 1, 2)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  // The architecture and sun do not move. Cache their shadow atlas after first render.
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  host.appendChild(canvas)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, 0.1, 120)
  const TARGET_Y = 0.2
  const CAMERA_Y = 14
  const BASE_YAW = 0.59
  const MIN_POLAR_ANGLE = 0.0005
  const MAX_POLAR_ANGLE = Math.PI * 0.44
  const MIN_ZOOM = 0.45
  const MAX_ZOOM = 26
  const TARGET_BOUNDS = { minX: -8.5, maxX: 6.0, minZ: -5.0, maxZ: 8.0 }
  const PARALLAX_AMPLITUDE = 0.075

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = false
  controls.dampingFactor = 0.08
  controls.enableRotate = true
  controls.enableZoom = true
  controls.enablePan = true
  controls.screenSpacePanning = false
  controls.rotateSpeed = 0.9
  controls.zoomSpeed = 1.0
  controls.panSpeed = 0.9
  controls.minPolarAngle = MIN_POLAR_ANGLE
  controls.maxPolarAngle = MAX_POLAR_ANGLE
  controls.minAzimuthAngle = -Infinity
  controls.maxAzimuthAngle = Infinity
  controls.minZoom = MIN_ZOOM
  controls.maxZoom = MAX_ZOOM
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.PAN,
  }
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN,
  }
  // OrbitControls' constructor writes an inline `cursor: auto` on the canvas,
  // which hides the stylesheet's grab/grabbing cursors. Hand it back to CSS.
  canvas.style.cursor = ''
  let campus: ReturnType<typeof buildHuxiCampus>
  try {
    campus = buildHuxiCampus({
      ...options,
      onStyleReady: style => {
        if (disposed || lost) return
        activateStyle(style)
      },
    })
  } catch (error) {
    releaseRenderer()
    renderer.forceContextLoss()
    canvas.remove()
    throw error
  }
  scene.add(campus.root)
  const palette = lightRigs.maquette
  const hemi = new THREE.HemisphereLight(
    palette.day.hemiSky,
    palette.day.hemiGround,
    palette.day.hemiIntensity,
  )
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(
    palette.day.sunColor,
    palette.day.sunIntensity,
  )
  sun.target.position.set(-1.30, 0, 1.56)
  scene.add(sun.target)
  sun.position.set(-5.5, 14.0, -5.44)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(Math.min(2048, renderer.capabilities.maxTextureSize))
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 9,
    bottom: -9,
    near: 4,
    far: 28,
  })
  sun.shadow.normalBias = 0.026
  sun.shadow.bias = -0.00015
  scene.add(sun)
  const rim = new THREE.DirectionalLight(
    palette.day.rimColor,
    palette.day.rimIntensity,
  )
  rim.position.set(5, 5, 6)
  scene.add(rim)

  let active = false,
    disposed = false,
    lost = false,
    frame = 0,
    previous = 0,
    elapsed = 0,
    lastRenderMs = 0
  let interacting = false,
    controlsMoving = false,
    syncingControls = false,
    userZoomFactor = 1,
    targetPointerX = 0,
    pointerX = 0
  let selectedTarget = options?.initialTarget || 'overview'
  let tween: gsap.core.Tween | undefined
  const focusOutline = createHuxiFocusOutline(campus.getFocusMeshes)
  const picker = options?.pickLandmarks
    ? createHuxiLandmarkPicker(Object.values(VENUE_TO_LANDMARK), campus.getFocusMeshes)
    : undefined
  let activeOutlineTarget = resolveFocusLandmark(selectedTarget)
  let outlineTween: gsap.core.Tween | undefined
  const outlineState = { opacity: activeOutlineTarget ? 1 : 0 }
  if (activeOutlineTarget) focusOutline.setTarget(activeOutlineTarget)
  let selectedMood: CampusMood = options?.initialMood || 'day'
  let selectedStyle: CampusStyleId = 'maquette'
  let replayOnReady = false
  let buildTween: gsap.core.Tween | undefined
  const buildState = { progress: 1 }
  let moodProgress = selectedMood === 'twilight' ? 1 : 0
  let moodFrom = moodProgress, moodTo = moodProgress, moodStart = 0, moodMoving = false
  let targetOffsetRatio = THREE.MathUtils.clamp(
    options?.initialOffsetX || 0,
    -0.4,
    0.4,
  )
  let offsetTween: gsap.core.Tween | undefined
  const offsetState = { ratio: targetOffsetRatio }
  // Interpolate the close-up calibration along with the actual camera pose.
  // This preserves the old landmark framing on both wide and narrow hosts.
  const poseFor = (id: string) => {
    const target = resolveCameraTarget(id)
    return { ...target, detail: target === campusViews.overview || target === campusViews.plan ? 0 : 1 }
  }
  const activePose = poseFor(selectedTarget)
  let halfHeight = 6.2,
    aspect = 1,
    lastWidth = 0,
    lastHeight = 0
  const gatePin = new THREE.Vector3()
  const origin = new THREE.Vector3()
  const north = new THREE.Vector3()
  const tmpSpherical = new THREE.Spherical()
  const tmpOffset = new THREE.Vector3()
  const parallaxAxis = new THREE.Vector3(0, 1, 0)
  const savedCamPos = new THREE.Vector3()
  const overlayStyle = host.parentElement?.style
  let lastNorth = Infinity, gateX = Infinity, gateY = Infinity
  let bufferDirty = false
  let lastDpr = 0
  const lastPose = {
    px: NaN, py: NaN, pz: NaN,
    tx: NaN, ty: NaN, tz: NaN,
    zoom: NaN, shift: NaN, halfWidth: NaN, halfHeight: NaN,
  }
  const markerPoint = new THREE.Vector3()
  let activityMarkers: { element: HTMLElement; anchor: THREE.Vector3 }[] = []
  function styleScaleFor(style: CampusStyleId, detail: number) {
    if (detail > 0.01) return 1
    if (style === 'snow') return 0.80
    if (style === 'shanshui' || style === 'papercut') return 0.86
    if (style === 'anime') return 0.92
    return 1
  }
  function baseZoomFor(pose: { zoom: number; detail: number }, style: CampusStyleId) {
    return (
      pose.zoom *
      styleScaleFor(style, pose.detail) *
      THREE.MathUtils.lerp(1, halfHeight / Math.max(5.1, 7.15 / aspect), pose.detail)
    )
  }
  function poseToSpherical(pose: { yaw: number; distance: number }) {
    const yaw = BASE_YAW + pose.yaw
    const ox = Math.sin(yaw) * pose.distance
    const oy = CAMERA_Y - TARGET_Y
    const oz = -Math.cos(yaw) * pose.distance
    return {
      radius: Math.hypot(pose.distance, oy),
      phi: THREE.MathUtils.clamp(
        Math.atan2(pose.distance, oy),
        MIN_POLAR_ANGLE,
        MAX_POLAR_ANGLE,
      ),
      theta: Math.atan2(ox, oz),
    }
  }
  function shortestAngleDelta(from: number, to: number) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from))
  }
  function clampTarget() {
    const clampedX = THREE.MathUtils.clamp(
      controls.target.x,
      TARGET_BOUNDS.minX,
      TARGET_BOUNDS.maxX,
    )
    const clampedZ = THREE.MathUtils.clamp(
      controls.target.z,
      TARGET_BOUNDS.minZ,
      TARGET_BOUNDS.maxZ,
    )
    const dx = clampedX - controls.target.x
    const dy = TARGET_Y - controls.target.y
    const dz = clampedZ - controls.target.z
    if (dx !== 0 || dy !== 0 || dz !== 0) {
      controls.target.set(clampedX, TARGET_Y, clampedZ)
      camera.position.x += dx
      camera.position.y += dy
      camera.position.z += dz
    }
  }
  function resetControlsInertia() {
    const posX = camera.position.x, posY = camera.position.y, posZ = camera.position.z
    const tgtX = controls.target.x, tgtY = controls.target.y, tgtZ = controls.target.z
    const wasDamping = controls.enableDamping
    syncingControls = true
    controls.enableDamping = false
    controls.update()
    camera.position.set(posX, posY, posZ)
    controls.target.set(tgtX, tgtY, tgtZ)
    camera.lookAt(controls.target)
    controls.update()
    controls.enableDamping = wasDamping
    syncingControls = false
  }
  function applyPose(pose: ReturnType<typeof poseFor>) {
    Object.assign(activePose, pose)
    userZoomFactor = 1
    pointerX = 0
    targetPointerX = 0
    const spherical = poseToSpherical(pose)
    controls.target.set(pose.x, TARGET_Y, pose.z)
    tmpSpherical.set(spherical.radius, spherical.phi, spherical.theta)
    tmpOffset.setFromSpherical(tmpSpherical)
    camera.position.copy(controls.target).add(tmpOffset)
    camera.zoom = THREE.MathUtils.clamp(
      baseZoomFor(activePose, selectedStyle),
      MIN_ZOOM,
      MAX_ZOOM,
    )
    camera.lookAt(controls.target)
    resetControlsInertia()
    controlsMoving = false
  }
  function bakeParallax() {
    const angle = pointerX * PARALLAX_AMPLITUDE
    pointerX = 0
    targetPointerX = 0
    if (Math.abs(angle) <= 1e-6) return
    tmpOffset.copy(camera.position).sub(controls.target).applyAxisAngle(parallaxAxis, -angle)
    camera.position.copy(controls.target).add(tmpOffset)
    camera.lookAt(controls.target)
    resetControlsInertia()
  }
  function positionMarkers() {
    const width = lastWidth, height = lastHeight
    if (!width || !height) return
    for (let i = 0; i < activityMarkers.length; i++) {
      const { element, anchor } = activityMarkers[i]
      markerPoint.copy(anchor).project(camera)
      positionCampusMarker(
        element,
        ((markerPoint.x + 1) * width) / 2,
        ((1 - markerPoint.y) * height) / 2,
        width,
        height,
        markerPoint.z >= -1 && markerPoint.z <= 1,
      )
    }
  }
  function setActivityMarkers(bindings: CampusMarkerBinding[]) {
    const next = bindings.flatMap(({ element, landmark }) => {
      const anchor = campusMarkerAnchor(landmark)
      return anchor
        ? [{ element, anchor: new THREE.Vector3(anchor.x, anchor.y, anchor.z) }]
        : []
    })
    activityMarkers = next
    if (next.length === 0) return
    positionMarkers()
  }
  function positionCamera(force: boolean) {
    clampTarget()
    const halfWidth = halfHeight * aspect
    const zoom = camera.zoom
    const frustumShift = (offsetState.ratio * 2 * halfWidth) / zoom
    if (
      !force &&
      camera.position.x === lastPose.px &&
      camera.position.y === lastPose.py &&
      camera.position.z === lastPose.pz &&
      controls.target.x === lastPose.tx &&
      controls.target.y === lastPose.ty &&
      controls.target.z === lastPose.tz &&
      zoom === lastPose.zoom &&
      frustumShift === lastPose.shift &&
      halfWidth === lastPose.halfWidth &&
      halfHeight === lastPose.halfHeight
    ) return
    lastPose.px = camera.position.x
    lastPose.py = camera.position.y
    lastPose.pz = camera.position.z
    lastPose.tx = controls.target.x
    lastPose.ty = controls.target.y
    lastPose.tz = controls.target.z
    lastPose.zoom = zoom
    lastPose.shift = frustumShift
    lastPose.halfWidth = halfWidth
    lastPose.halfHeight = halfHeight
    camera.left = -halfWidth + frustumShift
    camera.right = halfWidth + frustumShift
    camera.top = halfHeight
    camera.bottom = -halfHeight
    camera.lookAt(controls.target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    origin.copy(controls.target).project(camera)
    north.set(controls.target.x, controls.target.y, controls.target.z - 1).project(camera)
    const angle =
      (Math.atan2((north.x - origin.x) * aspect, north.y - origin.y) * 180) /
      Math.PI
    if (Math.abs(angle - lastNorth) >= 0.1) {
      overlayStyle?.setProperty('--campus-north', `${angle}deg`)
      lastNorth = angle
    }
    gatePin.set(landmarks.eastGate.x, 0.8, landmarks.eastGate.z).project(camera)
    const x = (gatePin.x + 1) * 50, y = (1 - gatePin.y) * 50
    if (Math.abs(x - gateX) * lastWidth / 100 >= 0.25) {
      overlayStyle?.setProperty('--east-gate-x', `${x}%`)
      gateX = x
    }
    if (Math.abs(y - gateY) * lastHeight / 100 >= 0.25) {
      overlayStyle?.setProperty('--east-gate-y', `${y}%`)
      gateY = y
    }
    positionMarkers()
  }
  // Resize/tween callbacks can also request a still while Flip is measuring.
  // Replay once on landing, even if motion is paused and there is no animation rAF.
  let pendingStill: MutationObserver | undefined
  function render() {
    if (disposed || lost || !lastWidth) return
    if (document.documentElement.dataset.routeTransition) {
      if (!pendingStill) {
        pendingStill = new MutationObserver(() => {
          if (document.documentElement.dataset.routeTransition) return
          pendingStill?.disconnect()
          pendingStill = undefined
          render()
        })
        pendingStill.observe(document.documentElement, {
          attributes: true, attributeFilter: ['data-route-transition'],
        })
      }
      return
    }
    const t0 = performance.now()
    if (bufferDirty) renderer.setDrawingBufferSize(lastWidth, lastHeight, lastDpr)
    const parallaxAngle = pointerX * PARALLAX_AMPLITUDE
    const hasParallax = Math.abs(parallaxAngle) > 1e-6
    if (hasParallax) {
      savedCamPos.copy(camera.position)
      tmpOffset
        .copy(camera.position)
        .sub(controls.target)
        .applyAxisAngle(parallaxAxis, -parallaxAngle)
      camera.position.copy(controls.target).add(tmpOffset)
    }
    try {
      positionCamera(bufferDirty || hasParallax)
      bufferDirty = false
      renderer.render(scene, camera)
      const buildAlpha = selectedStyle === 'lego' ? THREE.MathUtils.smoothstep(buildState.progress, 0.82, 1) : 1
      const outlineAlpha = outlineState.opacity * buildAlpha
      if (outlineAlpha > 0.002 && focusOutline.hasTarget()) {
        focusOutline.render(
          renderer,
          camera,
          lastWidth,
          lastHeight,
          lastDpr,
          selectedStyle,
          moodProgress,
          elapsed,
          outlineAlpha,
        )
      }
    } finally {
      if (hasParallax) {
        camera.position.copy(savedCamPos)
        camera.lookAt(controls.target)
      }
    }
    lastRenderMs = performance.now() - t0
  }
  function resize(width: number, height: number) {
    const dpr = targetPixelRatio()
    if (!width || !height || disposed || lost) return
    if (width === lastWidth && height === lastHeight && dpr === lastDpr) return
    lastWidth = width
    lastHeight = height
    aspect = width / height
    // Orthographic framing keeps the whole plinth, including on narrow phones.
    halfHeight = width <= 480 ? Math.max(5.3, 7.9 / aspect) : Math.max(5.5, 8.6 / aspect)
    if (!tween?.isActive()) {
      camera.zoom = THREE.MathUtils.clamp(
        baseZoomFor(activePose, selectedStyle) * userZoomFactor,
        MIN_ZOOM,
        MAX_ZOOM,
      )
    }
    bufferDirty = true
    lastDpr = dpr
    render()
  }
  let appliedMood = NaN
  let appliedStyleKey = ''
  function applyMood(progress: number, force = false) {
    const t = THREE.MathUtils.clamp(progress, 0, 1)
    if (!force && t === appliedMood && appliedStyleKey === selectedStyle) return
    appliedMood = t
    appliedStyleKey = selectedStyle
    const palette = lightRigs[selectedStyle]
    sun.color.lerpColors(
      palette.day.sunColor,
      palette.twilight.sunColor,
      t,
    )
    sun.intensity = THREE.MathUtils.lerp(
      palette.day.sunIntensity,
      palette.twilight.sunIntensity,
      t,
    )
    hemi.color.lerpColors(
      palette.day.hemiSky,
      palette.twilight.hemiSky,
      t,
    )
    hemi.groundColor.lerpColors(
      palette.day.hemiGround,
      palette.twilight.hemiGround,
      t,
    )
    hemi.intensity = THREE.MathUtils.lerp(
      palette.day.hemiIntensity,
      palette.twilight.hemiIntensity,
      t,
    )
    rim.color.lerpColors(
      palette.day.rimColor,
      palette.twilight.rimColor,
      t,
    )
    rim.intensity = THREE.MathUtils.lerp(
      palette.day.rimIntensity,
      palette.twilight.rimIntensity,
      t,
    )
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      palette.day.exposure,
      palette.twilight.exposure,
      t,
    )
    campus.setMood(t)
  }

  function applyBuild(progress: number) {
    campus.setBuild(progress)
    sun.shadow.intensity = THREE.MathUtils.smoothstep(progress, 0.78, 1)
  }
  function playBuildUp() {
    if (disposed || lost) return
    buildTween?.kill()
    buildTween = undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !active) {
      buildState.progress = 1
      applyBuild(1)
      render()
      return
    }
    buildState.progress = 0.02
    applyBuild(0.02)
    render()
    buildTween = gsap.to(buildState, {
      progress: 1,
      duration: 2.35,
      ease: 'power2.out',
      onUpdate: () => {
        applyBuild(buildState.progress)
        if (!active) render()
      },
      onComplete: () => {
        buildState.progress = 1
        applyBuild(1)
        buildTween = undefined
        render()
      },
    })
  }

  function activateStyle(style: CampusStyleId) {
    if (style !== selectedStyle) renderer.shadowMap.needsUpdate = true
    selectedStyle = style
    if (!tween?.isActive()) {
      camera.zoom = THREE.MathUtils.clamp(
        baseZoomFor(activePose, selectedStyle) * userZoomFactor,
        MIN_ZOOM,
        MAX_ZOOM,
      )
    }
    applyMood(moodProgress, true)
    if (style === 'lego' && replayOnReady) playBuildUp()
    else {
      buildTween?.kill()
      buildTween = undefined
      buildState.progress = 1
      applyBuild(1)
      render()
    }
    options?.onStyleReady?.(style)
  }
  function setStyle(style: CampusStyleId, animateLego = false): boolean {
    if (disposed || lost) return true
    if (style !== selectedStyle && buildTween) {
      buildTween.kill()
      buildTween = undefined
      buildState.progress = 1
      applyBuild(1)
    }
    replayOnReady = animateLego
    if (campus.setStyle(style)) {
      activateStyle(style)
      return true
    }
    return false
  }
  function setMood(mood: CampusMood, animated = true) {
    if (disposed || lost) return
    selectedMood = mood
    moodTo = mood === 'twilight' ? 1 : 0
    moodMoving = animated && active && moodProgress !== moodTo
    if (moodMoving) {
      moodFrom = moodProgress
      moodStart = performance.now()
    } else if (moodProgress !== moodTo) {
      moodProgress = moodTo
      applyMood(moodProgress)
      campus.update(elapsed)
      render()
    }
  }
  function setCameraOffset(offsetXRatio: number, animated = false) {
    if (disposed || lost) return
    const next = THREE.MathUtils.clamp(offsetXRatio || 0, -0.4, 0.4)
    targetOffsetRatio = next
    offsetTween?.kill()
    offsetTween = undefined
    if (!animated || !active) {
      const unchanged = Math.abs(offsetState.ratio - next) < 1e-4
      offsetState.ratio = next
      if (!unchanged) render()
      return
    }
    offsetTween = gsap.to(offsetState, {
      ratio: next,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        if (!active) render()
      },
      onComplete: () => {
        offsetState.ratio = next
        offsetTween = undefined
        render()
      },
    })
  }
  function setFootprintMode(enabled: boolean, state: CampusFootprintState | null) {
    if (disposed || lost || !campus.setFootprintMode(enabled, state)) return
    // The two finish indices describe the same casters; the flags do not cast.
    render()
  }
  function setFootprint(state: CampusFootprintState | null) {
    if (disposed || lost) return
    if (campus.setFootprint(state)) render()
  }
  function animate(now: number) {
    if (!active || disposed || lost) return
    frame = requestAnimationFrame(animate)
    if (document.documentElement.dataset.routeTransition) {
      previous = now
      return
    }
    const animatedStyle =
      selectedStyle === 'lego' ||
      selectedStyle === 'anime' ||
      selectedStyle === 'holo' ||
      selectedStyle === 'autumn' ||
      selectedStyle === 'snow' ||
      selectedStyle === 'shanshui' ||
      selectedStyle === 'papercut'
    const parallaxActive = Math.abs(targetPointerX - pointerX) >= 0.003
    const interactive =
      interacting ||
      controlsMoving ||
      parallaxActive ||
      !!tween?.isActive() ||
      !!offsetTween?.isActive() ||
      !!buildTween?.isActive() ||
      !!outlineTween?.isActive() ||
      moodMoving
    const idle = !interactive && !animatedStyle
    const idleInterval = Math.min(1200, Math.max(120, lastRenderMs * 4))
    const minInterval = interactive ? 0 : idle ? idleInterval : 32
    if (now - previous < minInterval) return
    // Reuse the scene clock: no tween, callbacks or temporary colours to
    // allocate on a mood change, including a reversal partway through.
    if (moodMoving) {
      const u = THREE.MathUtils.clamp((now - moodStart) / 950, 0, 1)
      const eased = u < 0.5 ? 4*u*u*u : 1 - 4*(1-u)*(1-u)*(1-u)
      moodProgress = THREE.MathUtils.lerp(moodFrom, moodTo, eased)
      applyMood(moodProgress)
      moodMoving = u < 1
    }
    elapsed += Math.min((now - previous) / 1000, 0.1)
    previous = now
    if (interacting || selectedTarget === 'plan' || tween?.isActive()) {
      targetPointerX = 0
    }
    pointerX += (targetPointerX - pointerX) * 0.07
    if (targetPointerX === 0 && Math.abs(pointerX) < 0.0005) pointerX = 0
    if (!tween?.isActive()) {
      const changed = controls.update()
      if (!changed && !interacting) controlsMoving = false
    }
    campus.update(elapsed)
    render()
  }
  function focusPoint(target: string, animated = true) {
    if (disposed || lost) return
    selectedTarget = target || 'overview'
    setHover(null)
    tween?.kill()
    tween = undefined
    const prevOutlineTarget = activeOutlineTarget
    const nextLandmark = resolveFocusLandmark(selectedTarget)
    activeOutlineTarget = nextLandmark
    outlineTween?.kill()
    outlineTween = undefined
    if (nextLandmark === null) {
      if (focusOutline.hasTarget() && animated && active && outlineState.opacity > 0.01) {
        outlineTween = gsap.to(outlineState, {
          opacity: 0,
          duration: 0.32,
          ease: 'power2.out',
          onUpdate: () => { if (!active) render() },
          onComplete: () => {
            outlineTween = undefined
            focusOutline.setTarget(null)
            render()
          },
        })
      } else {
        outlineState.opacity = 0
        focusOutline.setTarget(null)
      }
    } else if (prevOutlineTarget === nextLandmark && outlineState.opacity > 0.9) {
      focusOutline.setTarget(nextLandmark)
      outlineState.opacity = 1
    } else {
      focusOutline.setTarget(nextLandmark)
      if (!animated || !active) {
        outlineState.opacity = 1
      } else {
        outlineState.opacity = 0
        outlineTween = gsap.to(outlineState, {
          opacity: 1,
          duration: 0.55,
          delay: 0.16,
          ease: 'power2.out',
          onUpdate: () => { if (!active) render() },
          onComplete: () => {
            outlineTween = undefined
            render()
          },
        })
      }
    }
    const dest = poseFor(selectedTarget)
    const destSpherical = poseToSpherical(dest)
    const destZoom = THREE.MathUtils.clamp(
      baseZoomFor(dest, selectedStyle),
      MIN_ZOOM,
      MAX_ZOOM,
    )
    if (!animated) {
      pointerX = 0
      targetPointerX = 0
      tmpOffset.copy(camera.position).sub(controls.target)
      tmpSpherical.setFromVector3(tmpOffset)
      const unchanged =
        Math.abs(controls.target.x - dest.x) < 1e-4 &&
        Math.abs(controls.target.z - dest.z) < 1e-4 &&
        Math.abs(tmpSpherical.radius - destSpherical.radius) < 1e-4 &&
        Math.abs(tmpSpherical.phi - destSpherical.phi) < 1e-4 &&
        Math.abs(shortestAngleDelta(tmpSpherical.theta, destSpherical.theta)) < 1e-4 &&
        Math.abs(camera.zoom - destZoom) < 1e-4 &&
        Math.abs(activePose.detail - dest.detail) < 1e-4
      applyPose(dest)
      if (!unchanged || prevOutlineTarget !== nextLandmark) render()
      return
    }
    bakeParallax()
    resetControlsInertia()
    tmpOffset.copy(camera.position).sub(controls.target)
    tmpSpherical.setFromVector3(tmpOffset)
    const startTargetX = controls.target.x
    const startTargetZ = controls.target.z
    const startRadius = tmpSpherical.radius
    const startPhi = tmpSpherical.phi
    const startTheta = tmpSpherical.theta
    const startZoom = camera.zoom
    const startDetail = activePose.detail
    const startPoseZoom = activePose.zoom
    const deltaTheta = shortestAngleDelta(startTheta, destSpherical.theta)
    const flight = { progress: 0 }
    tween = gsap.to(flight, {
      progress: 1,
      duration: 1.05,
      ease: 'power3.inOut',
      onUpdate: () => {
        const u = flight.progress
        const targetZoom = THREE.MathUtils.clamp(
          baseZoomFor(dest, selectedStyle),
          MIN_ZOOM,
          MAX_ZOOM,
        )
        activePose.x = THREE.MathUtils.lerp(startTargetX, dest.x, u)
        activePose.z = THREE.MathUtils.lerp(startTargetZ, dest.z, u)
        activePose.detail = THREE.MathUtils.lerp(startDetail, dest.detail, u)
        activePose.zoom = THREE.MathUtils.lerp(startPoseZoom, dest.zoom, u)
        userZoomFactor = 1
        controls.target.set(activePose.x, TARGET_Y, activePose.z)
        tmpSpherical.set(
          THREE.MathUtils.lerp(startRadius, destSpherical.radius, u),
          THREE.MathUtils.lerp(startPhi, destSpherical.phi, u),
          startTheta + deltaTheta * u,
        )
        tmpOffset.setFromSpherical(tmpSpherical)
        camera.position.copy(controls.target).add(tmpOffset)
        camera.zoom = THREE.MathUtils.lerp(startZoom, targetZoom, u)
        resetControlsInertia()
        if (!active) render()
      },
      onComplete: () => {
        tween = undefined
        applyPose(dest)
        render()
      },
    })
  }
  function focusLandmark(id: CampusView, animated = true) {
    focusPoint(id, animated)
  }
  // Landmark picking. A press that stays within PICK_SLOP pixels and is
  // released within PICK_MAX_MS selects; anything longer is a drag or a hold.
  const PICK_SLOP = 6
  const PICK_MAX_MS = 650
  const pickPoint = new THREE.Vector2()
  const pickSavedPos = new THREE.Vector3()
  const pickOffset = new THREE.Vector3()
  let pressId = -1, pressX = 0, pressY = 0, pressTime = 0, pressMoved = false
  let hoverTag: string | null = null
  let hoverFrame = 0, hoverX = 0, hoverY = 0
  function landmarkAt(clientX: number, clientY: number): string | null {
    if (!picker || disposed || lost || !lastWidth || !lastHeight) return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    pickPoint.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    )
    // Pick through the pose that is drawn, including the pointer parallax.
    const parallaxAngle = pointerX * PARALLAX_AMPLITUDE
    const hasParallax = Math.abs(parallaxAngle) > 1e-6
    if (hasParallax) {
      pickSavedPos.copy(camera.position)
      pickOffset
        .copy(camera.position)
        .sub(controls.target)
        .applyAxisAngle(parallaxAxis, -parallaxAngle)
      camera.position.copy(controls.target).add(pickOffset)
      camera.lookAt(controls.target)
    }
    camera.updateMatrixWorld()
    try {
      return picker.pick(pickPoint, camera)
    } finally {
      if (hasParallax) {
        camera.position.copy(pickSavedPos)
        camera.lookAt(controls.target)
        camera.updateMatrixWorld()
      }
    }
  }
  function setHover(tag: string | null, clientX = 0, clientY = 0) {
    if (tag) {
      const frame = (host.parentElement ?? host).getBoundingClientRect()
      overlayStyle?.setProperty('--hover-x', `${Math.round(clientX - frame.left)}px`)
      overlayStyle?.setProperty('--hover-y', `${Math.round(clientY - frame.top)}px`)
    }
    if (tag === hoverTag) return
    hoverTag = tag
    canvas.style.cursor = tag ? 'pointer' : ''
    options?.onLandmarkHover?.(tag)
  }
  function updateHover() {
    hoverFrame = 0
    if (disposed || lost || interacting) return
    setHover(landmarkAt(hoverX, hoverY), hoverX, hoverY)
  }
  function onPickPointerMove(e: PointerEvent) {
    if (
      e.pointerId === pressId &&
      Math.hypot(e.clientX - pressX, e.clientY - pressY) > PICK_SLOP
    ) {
      pressMoved = true
    }
    if (e.pointerType !== 'mouse' || interacting) return
    hoverX = e.clientX
    hoverY = e.clientY
    if (!hoverFrame) hoverFrame = requestAnimationFrame(updateHover)
  }
  function onPickPointerUp(e: PointerEvent) {
    if (e.pointerId !== pressId) return
    pressId = -1
    if (pressMoved || performance.now() - pressTime > PICK_MAX_MS) return
    const tag = landmarkAt(e.clientX, e.clientY)
    if (tag) options?.onLandmarkPick?.(tag)
  }
  function onPickPointerCancel(e: PointerEvent) {
    if (e.pointerId === pressId) pressId = -1
  }
  function onControlsStart() {
    if (syncingControls || disposed || lost) return
    bakeParallax()
    if (tween) {
      tween.kill()
      tween = undefined
    }
    controlsMoving = true
  }
  function onControlsChange() {
    if (syncingControls || disposed || lost) return
    clampTarget()
    const baseZoom = baseZoomFor(activePose, selectedStyle)
    if (baseZoom > 0) userZoomFactor = camera.zoom / baseZoom
    controlsMoving = true
    // The model moved under a still cursor (wheel zoom); the next move re-picks.
    setHover(null)
    if (!active) render()
  }
  function onPointerDown(e: PointerEvent) {
    if (disposed || lost || (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2)) return
    if (picker) {
      setHover(null)
      // Only a primary touch or the left button can pick; a second finger
      // turns the gesture into a pinch.
      if (e.isPrimary && (e.pointerType !== 'mouse' || e.button === 0)) {
        pressId = e.pointerId
        pressX = e.clientX
        pressY = e.clientY
        pressTime = performance.now()
        pressMoved = false
      } else {
        pressMoved = true
      }
    }
    bakeParallax()
    interacting = true
    host.dataset.dragging = 'true'
  }
  function onPointerMove(e: PointerEvent) {
    if (!active || disposed || lost || interacting || selectedTarget === 'plan' || tween?.isActive()) return
    if (e.pointerType === 'mouse') {
      targetPointerX = e.offsetX / (lastWidth || 1) - 0.5
    }
  }
  function onPointerLeave() {
    targetPointerX = 0
    setHover(null)
  }
  function onPointerUp() {
    interacting = false
    delete host.dataset.dragging
  }
  function setActive(value: boolean) {
    if (disposed || lost || active === value) return
    active = value
    controls.enableDamping = value
    cancelAnimationFrame(frame)
    if (active) {
      previous = performance.now()
      frame = requestAnimationFrame(animate)
    } else {
      if (tween) {
        tween.kill()
        tween = undefined
        applyPose(poseFor(selectedTarget))
      } else {
        resetControlsInertia()
      }
      if (buildTween) {
        buildTween.kill()
        buildTween = undefined
        buildState.progress = 1
        applyBuild(1)
      }
      moodMoving = false
      offsetTween?.kill()
      offsetTween = undefined
      outlineTween?.kill()
      outlineTween = undefined
      activeOutlineTarget = resolveFocusLandmark(selectedTarget)
      focusOutline.setTarget(activeOutlineTarget)
      outlineState.opacity = activeOutlineTarget ? 1 : 0
      moodProgress = selectedMood === 'twilight' ? 1 : 0
      applyMood(moodProgress)
      campus.update(elapsed)
      offsetState.ratio = targetOffsetRatio
      pointerX = 0
      targetPointerX = 0
      interacting = false
      controlsMoving = false
      delete host.dataset.dragging
      if (
        !document.documentElement.dataset.routeTransition &&
        host.style.visibility !== 'hidden' &&
        host.style.display !== 'none' &&
        !host.closest('[inert]')
      ) {
        render()
      }
    }
  }
  function contextLost(e: Event) {
    e.preventDefault()
    lost = true
    active = false
    dispose()
    onContextLost()
  }
  campus.setStyle(options?.initialStyle ?? 'maquette')
  applyMood(moodProgress, true)
  const observer = new ResizeObserver(([entry]) => {
    resize(Math.round(entry.contentRect.width), Math.round(entry.contentRect.height))
  })
  observer.observe(host)
  controls.addEventListener('start', onControlsStart)
  controls.addEventListener('change', onControlsChange)
  canvas.addEventListener('pointerdown', onPointerDown, true)
  canvas.addEventListener('pointermove', onPointerMove, { passive: true })
  canvas.addEventListener('pointerleave', onPointerLeave)
  if (picker) {
    canvas.addEventListener('pointermove', onPickPointerMove, { passive: true })
    canvas.addEventListener('pointerup', onPickPointerUp)
    canvas.addEventListener('pointercancel', onPickPointerCancel)
  }
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  window.addEventListener('blur', onPointerUp)
  canvas.addEventListener('webglcontextlost', contextLost)
  function dispose() {
    if (disposed) return
    disposed = true
    campus.cancelLoads()
    activityMarkers = []
    tween?.kill()
    tween = undefined
    moodMoving = false
    buildTween?.kill()
    buildTween = undefined
    offsetTween?.kill()
    offsetTween = undefined
    outlineTween?.kill()
    outlineTween = undefined
    cancelAnimationFrame(frame)
    pendingStill?.disconnect()
    observer.disconnect()
    controls.removeEventListener('start', onControlsStart)
    controls.removeEventListener('change', onControlsChange)
    controls.dispose()
    canvas.removeEventListener('pointerdown', onPointerDown, true)
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerleave', onPointerLeave)
    canvas.removeEventListener('pointermove', onPickPointerMove)
    canvas.removeEventListener('pointerup', onPickPointerUp)
    canvas.removeEventListener('pointercancel', onPickPointerCancel)
    cancelAnimationFrame(hoverFrame)
    picker?.dispose()
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    window.removeEventListener('blur', onPointerUp)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.remove()
    function releaseGpu() {
      focusOutline.dispose()
      campus.dispose()
      sun.shadow.dispose()
      releaseRenderer()
      if (!lost) renderer.forceContextLoss()
    }
    // Detach synchronously, but don't make the driver delete programs and
    // buffers in the middle of a Flip tick. Bound retention on cancellation.
    if (document.documentElement.dataset.routeTransition && !lost) {
      const release = () => {
        afterFlight.disconnect()
        clearTimeout(deadline)
        releaseGpu()
      }
      const afterFlight = new MutationObserver(() => {
        if (!document.documentElement.dataset.routeTransition) release()
      })
      const deadline = setTimeout(release, 2000)
      afterFlight.observe(document.documentElement, { attributes: true, attributeFilter: ['data-route-transition'] })
    } else {
      releaseGpu()
    }
  }
  applyPose(activePose)
  try {
    resize(host.clientWidth, host.clientHeight)
  } catch (error) {
    dispose()
    throw error
  }
  return {
    setActive, focusLandmark, focusPoint, setCameraOffset,
    setMood, setStyle, playBuildUp, setFootprint, setFootprintMode, setActivityMarkers, dispose,
    styleState: campus.styleState,
    landmarkAt,
    // Sample the actual submitted camera and the engraved face, not a guessed
    // screen-space anchor. Queried only by the opt-in integration harness.
    survey: () => campus.planting.footprints.filter(f => f.name === 'east-gate' || f.name === 'historic-gate'),
    plaqueBounds: () => {
      let result: {left:number; top:number; right:number; bottom:number} | undefined
      scene.traverseVisible(o => {
        if (o.name !== 'collector-inscription' || !(o instanceof THREE.Mesh)) return
        const p = new THREE.Vector3(), a = o.geometry.attributes.position
        const r = host.getBoundingClientRect()
        const xs: number[] = [], ys: number[] = []
        for (let i=0; i<a.count; ++i) {
          p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(camera)
          xs.push(r.x+(p.x+1)*r.width/2)
          ys.push(r.y+(1-p.y)*r.height/2)
        }
        result = {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)}
      })
      return result
    },
    metrics: () => ({
      buildProgress: buildState.progress,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      programs: renderer.info.programs?.length ?? 0,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
  }
}
