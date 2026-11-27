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

export type { CampusMood }

export interface SummitSceneOptions {
  footprintMode?: boolean
  initialTarget?: string | null
  initialMood?: CampusMood
  initialOffsetX?: number
  initialFootprint?: CampusFootprintState | null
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
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  })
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
    campus = buildHuxiCampus(options)
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
    throw error
  }
  scene.add(campus.root)
  const moodPalette = {
    day: {
      sunColor: new THREE.Color(0xffe3b8),
      sunIntensity: 3.25,
      hemiSky: new THREE.Color(0xf3efe4),
      hemiGround: new THREE.Color(0x3d5258),
      hemiIntensity: 2.15,
      rimColor: new THREE.Color(0xb8dce3),
      rimIntensity: 1.35,
      exposure: 1.18,
    },
    twilight: {
      sunColor: new THREE.Color(0x7fa8d6),
      sunIntensity: 0.95,
      hemiSky: new THREE.Color(0x3b5e7d),
      hemiGround: new THREE.Color(0x16242c),
      hemiIntensity: 1.15,
      rimColor: new THREE.Color(0xe8a85a),
      rimIntensity: 0.9,
      exposure: 1.12,
    },
  }
  const hemi = new THREE.HemisphereLight(
    moodPalette.day.hemiSky,
    moodPalette.day.hemiGround,
    moodPalette.day.hemiIntensity,
  )
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(
    moodPalette.day.sunColor,
    moodPalette.day.sunIntensity,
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
    moodPalette.day.rimColor,
    moodPalette.day.rimIntensity,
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
  let moodTween: gsap.core.Tween | undefined
  const moodState = { progress: selectedMood === 'twilight' ? 1 : 0 }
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
    const zoom = view.zoom * THREE.MathUtils.lerp(1, halfHeight / Math.max(5.1, 7.15 / aspect), view.detail)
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
  function applyMood(progress: number) {
    const t = THREE.MathUtils.clamp(progress, 0, 1)
    if (t === appliedMood) return
    appliedMood = t
    sun.color.lerpColors(
      moodPalette.day.sunColor,
      moodPalette.twilight.sunColor,
      t,
    )
    sun.intensity = THREE.MathUtils.lerp(
      moodPalette.day.sunIntensity,
      moodPalette.twilight.sunIntensity,
      t,
    )
    hemi.color.lerpColors(
      moodPalette.day.hemiSky,
      moodPalette.twilight.hemiSky,
      t,
    )
    hemi.groundColor.lerpColors(
      moodPalette.day.hemiGround,
      moodPalette.twilight.hemiGround,
      t,
    )
    hemi.intensity = THREE.MathUtils.lerp(
      moodPalette.day.hemiIntensity,
      moodPalette.twilight.hemiIntensity,
      t,
    )
    rim.color.lerpColors(
      moodPalette.day.rimColor,
      moodPalette.twilight.rimColor,
      t,
    )
    rim.intensity = THREE.MathUtils.lerp(
      moodPalette.day.rimIntensity,
      moodPalette.twilight.rimIntensity,
      t,
    )
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      moodPalette.day.exposure,
      moodPalette.twilight.exposure,
      t,
    )
    campus.setMood(t)
  }
  function setMood(mood: CampusMood, animated = true) {
    if (disposed || lost) return
    selectedMood = mood
    const target = mood === 'twilight' ? 1 : 0
    moodTween?.kill()
    moodTween = undefined
    if (!animated || !active) {
      const unchanged = moodState.progress === target
      moodState.progress = target
      applyMood(target)
      if (!unchanged) render()
      return
    }
    moodTween = gsap.to(moodState, {
      progress: target,
      duration: 0.95,
      ease: 'power2.inOut',
      onUpdate: () => {
        applyMood(moodState.progress)
      },
      onComplete: () => {
        moodState.progress = target
        applyMood(target)
        moodTween = undefined
        render()
      },
    })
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
    const idle =
      !dragging &&
      !tween?.isActive() &&
      !moodTween?.isActive() &&
      !offsetTween?.isActive() &&
      Math.abs(targetPointerX - pointerX) < 0.003
    const idleInterval = Math.min(1200, Math.max(120, lastRenderMs * 4))
    if (now - previous < (idle ? idleInterval : 32)) return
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
      moodTween?.kill()
      moodTween = undefined
      offsetTween?.kill()
      offsetTween = undefined
      moodState.progress = selectedMood === 'twilight' ? 1 : 0
      applyMood(moodState.progress)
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
  applyMood(moodState.progress)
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
    activityMarkers = []
    tween?.kill()
    moodTween?.kill()
    moodTween = undefined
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
      renderer.dispose()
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
    setMood, setFootprint, setActivityMarkers, dispose,
  }
}
