import * as THREE from 'three'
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
import type { CampusMood } from '@/utils/campus-mood'
import type { CampusStyleId } from '@/utils/campus-style'

export type { CampusMood, CampusStyleId }

export interface SummitSceneOptions {
  switchableFootprint?: boolean
  footprintMode?: boolean
  initialTarget?: string | null
  initialMood?: CampusMood
  initialStyle?: CampusStyleId
  initialOffsetX?: number
  initialFootprint?: CampusFootprintState | null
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
  const camera = new THREE.OrthographicCamera(-8, 8, 6, -6, 0.1, 90)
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
  let targetPointerX = 0,
    pointerX = 0,
    dragging = false,
    startX = 0,
    dragStart = 0,
    dragOffset = 0
  let selectedTarget = options?.initialTarget || 'overview'
  let tween: gsap.core.Tween | undefined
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
  const view = poseFor(selectedTarget)
  let halfHeight = 6.2,
    aspect = 1,
    lastWidth = 0,
    lastHeight = 0
  const gatePin = new THREE.Vector3()
  const origin = new THREE.Vector3()
  const north = new THREE.Vector3()
  const overlayStyle = host.parentElement?.style
  let lastNorth = Infinity, gateX = Infinity, gateY = Infinity
  let bufferDirty = false
  let lastDpr = 0
  const lastPose = { x: NaN, z: NaN, zoom: NaN, yaw: NaN, distance: NaN, shift: NaN }
  const markerPoint = new THREE.Vector3()
  let activityMarkers: { element: HTMLElement; anchor: THREE.Vector3 }[] = []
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
    const halfWidth = halfHeight * aspect
    const styleZoomScale =
      view.detail > 0.01
        ? 1
        : selectedStyle === 'snow'
          ? 0.80
          : selectedStyle === 'shanshui' || selectedStyle === 'papercut'
            ? 0.86
            : selectedStyle === 'anime'
              ? 0.92
              : 1
    const zoom =
      view.zoom *
      styleZoomScale *
      THREE.MathUtils.lerp(1, halfHeight / Math.max(5.1, 7.15 / aspect), view.detail)
    const frustumShift = (offsetState.ratio * 2 * halfWidth) / zoom
    const yaw = 0.59 + view.yaw + dragOffset + pointerX * 0.075
    if (
      !force && view.x === lastPose.x && view.z === lastPose.z &&
      zoom === lastPose.zoom && view.distance === lastPose.distance &&
      yaw === lastPose.yaw && frustumShift === lastPose.shift
    ) return
    lastPose.x = view.x
    lastPose.z = view.z
    lastPose.zoom = zoom
    lastPose.distance = view.distance
    lastPose.yaw = yaw
    lastPose.shift = frustumShift
    camera.left = -halfWidth + frustumShift
    camera.right = halfWidth + frustumShift
    camera.top = halfHeight
    camera.bottom = -halfHeight
    camera.position.set(
      view.x + Math.sin(yaw) * view.distance,
      14,
      view.z - Math.cos(yaw) * view.distance,
    )
    camera.lookAt(view.x, 0.2, view.z)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    origin.set(view.x, 0.2, view.z).project(camera)
    north.set(view.x, 0.2, view.z - 1).project(camera)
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
    positionCamera(bufferDirty)
    bufferDirty = false
    renderer.render(scene, camera)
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
    applyMood(moodProgress, true)
    if (style === 'lego' && replayOnReady) playBuildUp()
    else {
      buildTween?.kill()
      buildTween = undefined
      buildState.progress = 1
      applyBuild(1)
      render()
    }
  }
  function setStyle(style: CampusStyleId, animateLego = false) {
    if (disposed || lost) return
    if (style !== selectedStyle && buildTween) {
      buildTween.kill()
      buildTween = undefined
      buildState.progress = 1
      applyBuild(1)
    }
    replayOnReady = animateLego
    if (campus.setStyle(style)) activateStyle(style)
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
    const idle =
      !dragging &&
      !tween?.isActive() &&
      !moodMoving &&
      !buildTween?.isActive() &&
      !offsetTween?.isActive() &&
      !animatedStyle &&
      Math.abs(targetPointerX - pointerX) < 0.003
    const idleInterval = Math.min(1200, Math.max(120, lastRenderMs * 4))
    if (now - previous < (idle ? idleInterval : 32)) return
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
    pointerX += (targetPointerX - pointerX) * 0.07
    campus.update(elapsed)
    render()
  }
  function focusPoint(target: string, animated = true) {
    if (disposed || lost) return
    selectedTarget = target || 'overview'
    dragOffset = 0
    targetPointerX = 0
    pointerX = 0
    tween?.kill()
    const dest = poseFor(selectedTarget)
    if (!animated) {
      const unchanged =
        Math.abs(view.x - dest.x) < 1e-4 &&
        Math.abs(view.z - dest.z) < 1e-4 &&
        Math.abs(view.zoom - dest.zoom) < 1e-4 &&
        Math.abs(view.yaw - dest.yaw) < 1e-4 &&
        Math.abs(view.distance - dest.distance) < 1e-4
      Object.assign(view, dest)
      if (!unchanged) render()
      return
    }
    tween = gsap.to(view, {
      ...dest,
      duration: 1.05,
      ease: 'power3.inOut',
      onUpdate: () => {
        if (!active) render()
      },
      onComplete: render,
    })
  }
  function focusLandmark(id: CampusView, animated = true) {
    focusPoint(id, animated)
  }
  function pointerDown(e: PointerEvent) {
    if (!active || selectedTarget === 'plan' || e.button !== 0) return
    dragging = true
    startX = e.clientX
    dragStart = dragOffset
    // pan-y in CSS deliberately preserves vertical scrolling on phones.
    host.setPointerCapture(e.pointerId)
    host.dataset.dragging = 'true'
  }
  function pointerMove(e: PointerEvent) {
    if (!active || selectedTarget === 'plan') return
    if (dragging) {
      dragOffset = THREE.MathUtils.clamp(
        dragStart + (e.clientX - startX) * 0.004,
        -0.55,
        0.55,
      )
    } else if (e.pointerType === 'mouse') {
      targetPointerX = e.offsetX / (lastWidth || 1) - 0.5
    }
  }
  function pointerEnd(e: PointerEvent) {
    dragging = false
    delete host.dataset.dragging
    if (host.hasPointerCapture(e.pointerId))
      host.releasePointerCapture(e.pointerId)
  }
  function pointerLeave() {
    targetPointerX = 0
  }
  function setActive(value: boolean) {
    if (disposed || lost || active === value) return
    active = value
    cancelAnimationFrame(frame)
    if (active) {
      previous = performance.now()
      frame = requestAnimationFrame(animate)
    } else {
      tween?.kill()
      if (buildTween) {
        buildTween.kill()
        buildTween = undefined
        buildState.progress = 1
        applyBuild(1)
      }
      moodMoving = false
      offsetTween?.kill()
      offsetTween = undefined
      moodProgress = selectedMood === 'twilight' ? 1 : 0
      applyMood(moodProgress)
      campus.update(elapsed)
      offsetState.ratio = targetOffsetRatio
      Object.assign(view, poseFor(selectedTarget))
      pointerX = 0
      targetPointerX = 0
      dragging = false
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
  host.addEventListener('pointerdown', pointerDown)
  host.addEventListener('pointermove', pointerMove, { passive: true })
  host.addEventListener('pointerup', pointerEnd)
  host.addEventListener('pointercancel', pointerEnd)
  host.addEventListener('lostpointercapture', pointerEnd)
  host.addEventListener('pointerleave', pointerLeave)
  canvas.addEventListener('webglcontextlost', contextLost)
  function dispose() {
    if (disposed) return
    disposed = true
    campus.cancelLoads()
    activityMarkers = []
    tween?.kill()
    moodMoving = false
    buildTween?.kill()
    buildTween = undefined
    offsetTween?.kill()
    offsetTween = undefined
    cancelAnimationFrame(frame)
    pendingStill?.disconnect()
    observer.disconnect()
    host.removeEventListener('pointerdown', pointerDown)
    host.removeEventListener('pointermove', pointerMove)
    host.removeEventListener('pointerup', pointerEnd)
    host.removeEventListener('pointercancel', pointerEnd)
    host.removeEventListener('lostpointercapture', pointerEnd)
    host.removeEventListener('pointerleave', pointerLeave)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.remove()
    function releaseGpu() {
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
