<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import {
  campusMood,
  initCampusMood,
  toggleCampusMood,
} from '@/utils/campus-mood'
import type { CampusStyleId } from '@/utils/campus-style'
import HuxiCampusArt from './HuxiCampusArt.vue'
import HuxiSceneLoader from './HuxiSceneLoader.vue'
import type { CampusFootprintState, CampusView } from './huxi-campus'
import type { createSummitScene } from './summit-scene'
import { campusGuide } from './huxi-guide'
import { getLandmarkSpineColor, getVenueMeta } from './huxi-venues'
import {
  campusMarkerAnchor,
  positionFallbackMarkers,
  type CampusActivityMarker,
  type CampusMarkerBinding,
} from './campus-activity-markers'

const props = withDefaults(
  defineProps<{
    compact?: boolean
    defer?: boolean
    activityMap?: boolean
    activityMarkers?: CampusActivityMarker[]
    selectedVenue?: string | null
    focusTarget?: string | null
    hoveredVenue?: string | null
    cameraOffsetX?: number
    switchableFootprint?: boolean
    pickLandmarks?: boolean
    footprintMode?: boolean
    footprint?: CampusFootprintState | null
    hideViewSwitch?: boolean
    hideCoordinate?: boolean
    hideMoodToggle?: boolean
    tabletop?: boolean
    campusStyle?: CampusStyleId
  }>(),
  {
    compact: false,
    defer: false,
    activityMap: false,
    activityMarkers: () => [],
    selectedVenue: null,
    focusTarget: null,
    hoveredVenue: null,
    cameraOffsetX: 0,
    pickLandmarks: false,
    footprintMode: false,
    footprint: null,
    hideViewSwitch: false,
    hideCoordinate: false,
    hideMoodToggle: false,
    tabletop: false,
    campusStyle: 'maquette',
  },
)

const emit = defineEmits<{
  'select-venue': [id: string]
  'select-landmark': [landmark: string]
}>()

const host = ref<HTMLDivElement>()
const ready = ref(false)
const revealed = ref(false)
const unavailable = ref(false)
const reduced = ref(false)
const paused = ref(false)
const retiring = ref(false)
const styleLoading = ref(false)
const hoveredLandmark = ref<string | null>(null)
const hoveredName = computed(() =>
  hoveredLandmark.value ? getVenueMeta(hoveredLandmark.value)?.name ?? null : null,
)
const isAudit =
  typeof location !== 'undefined' &&
  new URLSearchParams(location.search).has('audit')
const selectedView = ref<string>(props.focusTarget || 'overview')

const views: { id: CampusView; label: string; name?: string }[] = [
  { id: 'overview', label: '全景' },
  { id: 'eastGate', label: '东门', name: '东大门' },
  { id: 'library', label: '图书馆' },
  { id: 'lake', label: '云湖' },
  { id: 'sports', label: '体育中心' },
  { id: 'plan', label: '俯瞰' },
  { id: 'courts', label: '球场', name: '梅园球场' },
  { id: 'garden', label: '园林', name: '校园园林' },
  { id: 'studentCenter', label: '剧场', name: '学生活动中心' },
]

const visibleMarkers = computed(() =>
  props.activityMarkers.filter((item) => campusMarkerAnchor(item.landmark)),
)

const attendedLandmarkSet = computed(
  () => new Set(props.footprint?.attended ?? []),
)

const registeredLandmarkSet = computed(() => {
  const attended = attendedLandmarkSet.value
  return new Set(
    (props.footprint?.registered ?? []).filter((key) => !attended.has(key)),
  )
})

const activeGuide = computed(
  () => campusGuide[selectedView.value as CampusView] ?? null,
)

const fallbackCaption = computed(() => {
  if (selectedView.value === 'plan' && ready.value && !retiring.value) {
    return '俯瞰方位 · 上北下南'
  }
  if (
    ready.value &&
    !retiring.value &&
    selectedView.value !== 'overview' &&
    selectedView.value !== 'plan'
  ) {
    const meta = getVenueMeta(selectedView.value)
    if (meta) return meta.name
  }
  return '重庆大学 · 虎溪校区'
})

function selectView(id: CampusView) {
  selectedView.value = id
  scene?.focusPoint(id, !reduced.value && !paused.value)
  emit('select-landmark', id)
}

function pickLandmark(landmark: string) {
  hoveredLandmark.value = null
  selectedView.value = landmark
  scene?.focusPoint(landmark, !reduced.value && !paused.value)
  emit('select-landmark', landmark)
}

function handleMarkerClick(marker: CampusActivityMarker) {
  emit('select-venue', marker.id)
  emit('select-landmark', marker.landmark)
}

let scene: ReturnType<typeof createSummitScene> | undefined
let observer: IntersectionObserver | undefined
let markerResize: ResizeObserver | undefined
let fallbackWidth = 0, fallbackHeight = 0
let media: MediaQueryList | undefined
let disposed = false
let started = false
let visible = true
let pagePreparing = false
let initializeTimer: ReturnType<typeof setTimeout> | undefined
let initFrame: number | undefined
let revealFrame: number | undefined

function markerBindings(): CampusMarkerBinding[] {
  return Array.from(
    host.value?.parentElement?.querySelectorAll<HTMLElement>(
      '[data-map-landmark]',
    ) || [],
  ).map((element) => ({ element, landmark: element.dataset.mapLandmark! }))
}

let bindings: CampusMarkerBinding[] = []
function syncMarkers() {
  if (disposed || !host.value || retiring.value) return
  bindings = markerBindings()
  if (scene && ready.value) {
    scene.setActivityMarkers(bindings)
  } else if (bindings.length > 0 && fallbackWidth && fallbackHeight) {
    positionFallbackMarkers(
      bindings,
      fallbackWidth,
      fallbackHeight,
    )
  }
}

watch(
  [() => props.activityMarkers, ready, retiring, unavailable],
  syncMarkers,
  { flush: 'post', deep: true },
)

watch(
  () => props.focusTarget,
  (target) => {
    const next = target || 'overview'
    if (selectedView.value === next && !scene) return
    selectedView.value = next
    scene?.focusPoint(next, !reduced.value && !paused.value)
  },
)

watch(
  () => props.cameraOffsetX,
  (offset) => {
    scene?.setCameraOffset(offset ?? 0, !reduced.value && !paused.value)
  },
)

watch(
  () => props.footprint,
  (state) => {
    if (props.footprintMode) {
      scene?.setFootprint(state ?? null)
    }
  },
  { deep: true },
)

watch(() => props.footprintMode, enabled => {
  scene?.setFootprintMode(enabled, props.footprint ?? null)
})

watch(campusMood, (nextMood) => {
  scene?.setMood(nextMood, !reduced.value && !paused.value)
})

watch(
  () => props.campusStyle,
  (nextStyle) => {
    const id = nextStyle || 'maquette'
    const immediate = scene?.setStyle(
      id,
      id === 'lego' && !reduced.value && !paused.value,
    )
    if (scene) styleLoading.value = immediate === false
  },
)

function playBuildUp() {
  scene?.playBuildUp()
}

defineExpose({ playBuildUp })

function isPortalBusy() {
  return (
    props.defer ||
    !!document.documentElement.dataset.routeTransition ||
    retiring.value ||
    !!host.value?.closest('#route-portal-content, [inert]')
  )
}

function queueInitialize() {
  if (
    disposed ||
    started ||
    props.defer ||
    !visible ||
    document.hidden ||
    initializeTimer ||
    initFrame
  )
    return
  if (isPortalBusy()) {
    initializeTimer = setTimeout(() => {
      initializeTimer = undefined
      if (disposed || props.defer || !visible || document.hidden) return
      if (isPortalBusy()) {
        queueInitialize()
        return
      }
      void initialize()
    }, 220)
    return
  }
  initFrame = requestAnimationFrame(() => {
    initFrame = undefined
    if (disposed || props.defer || !visible || document.hidden) return
    if (isPortalBusy()) {
      queueInitialize()
      return
    }
    void initialize()
  })
}

function syncMotion() {
  retiring.value = pagePreparing || !!host.value?.closest('[inert]')
  scene?.setActive(
    !props.defer &&
      visible &&
      !document.hidden &&
      !paused.value &&
      !reduced.value &&
      !retiring.value,
  )
  if (!started) queueInitialize()
}

function preferenceChange() {
  reduced.value = !!media?.matches
  syncMotion()
}

function toggleMotion() {
  paused.value = !paused.value
  try {
    localStorage.setItem('cqu-motion', paused.value ? 'paused' : 'active')
  } catch {}
}

function toggleMood() {
  toggleCampusMood()
}

watch(paused, syncMotion)
watch(() => props.defer, syncMotion)

async function initialize() {
  if (started || disposed) return
  if (isPortalBusy()) {
    queueInitialize()
    return
  }
  started = true
  try {
    // The WebGL engine is fetched only when this scene enters the viewport.
    const { createSummitScene } = await import('./summit-scene')
    if (disposed || !host.value) return
    if (isPortalBusy()) {
      started = false
      queueInitialize()
      return
    }
    scene = createSummitScene(
      host.value,
      () => {
        scene = undefined
        ready.value = false
        revealed.value = false
        styleLoading.value = false
        unavailable.value = true
      },
      {
        switchableFootprint: props.switchableFootprint,
        pickLandmarks: props.pickLandmarks,
        onLandmarkPick: pickLandmark,
        onLandmarkHover: (landmark) => {
          hoveredLandmark.value = landmark
        },
        footprintMode: props.footprintMode,
        initialTarget: selectedView.value,
        initialMood: campusMood.value,
        initialStyle: props.campusStyle || 'maquette',
        initialOffsetX: props.cameraOffsetX ?? 0,
        initialFootprint: props.footprintMode ? (props.footprint ?? null) : undefined,
        onStyleReady: () => {
          styleLoading.value = false
        },
      },
    )
    if (isAudit) {
      ;(window as any).__huxi = scene
    }
    const st = scene.styleState()
    styleLoading.value = st.requested !== st.ready
    ready.value = true
    syncMotion()
    if (isAudit || reduced.value) {
      revealed.value = true
    } else {
      revealFrame = requestAnimationFrame(() => {
        revealFrame = undefined
        if (!disposed) revealed.value = true
      })
    }
  } catch {
    unavailable.value = true
  }
}

function pageLayerChanged(event: Event) {
  pagePreparing =
    (event as CustomEvent<{ preparing?: boolean }>).detail?.preparing === true
  syncMotion()
  if (visible && !started) queueInitialize()
}

onMounted(() => {
  initCampusMood()
  if (host.value) {
    // WebGL's own observer projects the same bindings after resizing. Only
    // measure the SVG while it owns the pins (initial mount or context loss).
    markerResize = new ResizeObserver(([entry]) => {
      if (ready.value || retiring.value) return
      fallbackWidth = entry.contentRect.width
      fallbackHeight = entry.contentRect.height
      positionFallbackMarkers(bindings, fallbackWidth, fallbackHeight)
    })
    bindings = markerBindings()
    markerResize.observe(host.value)
    watch(ready, (live) => {
      if (!host.value) return
      if (live) markerResize?.unobserve(host.value)
      else markerResize?.observe(host.value)
    })
  }
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduced.value = media.matches
  try {
    paused.value = localStorage.getItem('cqu-motion') === 'paused'
  } catch {}
  media.addEventListener('change', preferenceChange)
  document.addEventListener('visibilitychange', syncMotion)
  document.addEventListener('cqu:page-layer-change', pageLayerChanged)
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) queueInitialize()
        syncMotion()
      },
      { threshold: 0.05 },
    )
    if (host.value) observer.observe(host.value)
  } else queueInitialize()
})

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(initializeTimer)
  if (initFrame !== undefined) cancelAnimationFrame(initFrame)
  if (revealFrame !== undefined) cancelAnimationFrame(revealFrame)
  observer?.disconnect()
  markerResize?.disconnect()
  media?.removeEventListener('change', preferenceChange)
  document.removeEventListener('visibilitychange', syncMotion)
  document.removeEventListener('cqu:page-layer-change', pageLayerChanged)
  if ((window as any).__huxi === scene) delete (window as any).__huxi
  scene?.dispose()
})
</script>

<template>
  <div
    :class="[
      'summit-scene campus-scene',
      {
        'summit-scene--compact': compact,
        'summit-scene--tabletop': tabletop,
        'is-footprint': footprintMode,
        'is-ready': ready && !retiring,
        'is-revealed': revealed && ready && !retiring,
        'is-instant': isAudit || reduced,
      },
    ]"
    role="group"
    aria-label="重庆大学虎溪校区三维视图"
    :data-campus-view="selectedView"
    :data-campus-mood="campusMood"
    :data-campus-style="campusStyle"
  >
    <div class="scene-halo" aria-hidden="true" />
    <div
      v-if="hoveredName && ready && !retiring && !unavailable"
      class="scene-hover-label"
      aria-hidden="true"
    >
      {{ hoveredName }}
    </div>
    <HuxiCampusArt v-if="unavailable || retiring" class="scene-fallback" />
    <Transition name="huxi-loader-dissolve">
      <HuxiSceneLoader
        v-if="!revealed && !unavailable && !retiring"
        :mood="campusMood"
        :camera-offset-x="cameraOffsetX"
      />
    </Transition>
    <Transition name="huxi-bar-fade">
      <div
        v-if="styleLoading && ready && !retiring"
        class="scene-style-progress"
        aria-hidden="true"
      />
    </Transition>
    <div
      ref="host"
      class="scene-canvas"
      :style="{ display: retiring ? 'none' : undefined }"
      aria-hidden="true"
    />
    <button
      v-for="marker in visibleMarkers"
      v-show="!retiring"
      :key="marker.id"
      type="button"
      :class="[
        'campus-activity-pin',
        {
          'is-ongoing': marker.ongoing_count > 0,
          'is-selected': selectedVenue === marker.id,
          'is-hovered': hoveredVenue === marker.id,
          'is-footprint-attended':
            footprintMode && attendedLandmarkSet.has(marker.landmark),
          'is-footprint-registered':
            footprintMode &&
            !attendedLandmarkSet.has(marker.landmark) &&
            registeredLandmarkSet.has(marker.landmark),
        },
      ]"
      :style="{ '--pin-spine': getLandmarkSpineColor(marker.id) }"
      :data-map-landmark="marker.landmark"
      :data-map-venue="marker.id"
      :aria-label="`${marker.name}，${marker.count} 场活动${marker.ongoing_count ? `，${marker.ongoing_count} 场进行中` : ''}`"
      :aria-pressed="selectedVenue === marker.id"
      aria-controls="campus-map-results"
      @click="handleMarkerClick(marker)"
    >
      <span class="campus-activity-pin__badge" aria-hidden="true">
        <span class="campus-activity-pin__spine" />
        <span class="campus-activity-pin__count">{{ marker.count }}</span>
        <span class="campus-activity-pin__name">{{ marker.name }}</span>
      </span>
      <span class="campus-activity-pin__stem" aria-hidden="true" />
    </button>
    <button
      v-if="
        !activityMap &&
        !footprintMode &&
        !hideViewSwitch &&
        ready &&
        !retiring &&
        !unavailable &&
        (selectedView === 'overview' || selectedView === 'plan')
      "
      class="campus-east-gate-pin"
      type="button"
      aria-label="聚焦东大门"
      @click="selectView('eastGate')"
    >
      <span>东大门</span><span aria-hidden="true">↗</span>
    </button>
    <div v-if="!hideCoordinate" class="scene-coordinate" aria-hidden="true">
      <span>虎溪</span
      ><span v-if="ready && !retiring && !unavailable" class="campus-compass"
        ><b>↑</b> N</span
      >
    </div>
    <div
      v-if="!hideViewSwitch && ready && !retiring && !unavailable"
      class="campus-view-switch"
      aria-label="校园观察视角"
    >
      <button
        v-for="view in views"
        :key="view.id"
        type="button"
        :aria-pressed="selectedView === view.id"
        :aria-label="`查看${view.name || view.label}`"
        @click="selectView(view.id)"
      >
        {{ view.label }}
      </button>
    </div>
    <div v-if="ready || unavailable" class="scene-caption">
      <a
        v-if="activeGuide && ready && !retiring"
        :href="activeGuide.source"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="`${activeGuide.caption}，查看官方资料（新窗口）`"
        class="campus-source-link"
        >{{ activeGuide.caption }} ↗</a
      >
      <span v-else>{{ fallbackCaption }}</span>
      <div class="scene-caption-actions">
        <button
          v-if="!hideMoodToggle && ready && !retiring && !unavailable"
          type="button"
          class="scene-mood-toggle"
          :aria-pressed="campusMood === 'twilight'"
          aria-label="切换虎溪校园昼夜氛围"
          @click="toggleMood"
        >
          <svg
            v-if="campusMood === 'twilight'"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="8" cy="8" r="3.1" fill="currentColor" />
            <path
              d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3"
              stroke="currentColor"
              stroke-width="1.35"
              stroke-linecap="round"
            />
          </svg>
          <svg v-else viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M12.6 9.8A5.1 5.1 0 0 1 6.2 3.4a5.3 5.3 0 1 0 6.4 6.4Z"
              fill="currentColor"
            />
            <circle cx="11.8" cy="4.2" r="1.15" fill="#f0c36d" />
          </svg>
          {{ campusMood === 'twilight' ? '晴日' : '山城暮色' }}
        </button>
        <button
          v-if="ready && !reduced && !unavailable"
          type="button"
          :aria-pressed="paused"
          aria-label="暂停校园动效"
          @click="toggleMotion"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path v-if="paused" d="M5 3l8 5-8 5z" />
            <path v-else d="M4 3h3v10H4zm5 0h3v10H9z" />
          </svg>
          {{ paused ? '继续动效' : '暂停动效' }}
        </button>
        <span v-else class="scene-static">{{
          ready ? '静态显示' : '加载中…'
        }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.huxi-loader-dissolve-leave-active {
  transition:
    opacity 0.48s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.58s cubic-bezier(0.22, 1, 0.36, 1);
}

.huxi-loader-dissolve-leave-to {
  opacity: 0;
  transform: scale(1.035);
}

.is-instant .huxi-loader-dissolve-leave-active {
  transition: none;
}

.scene-style-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  z-index: 15;
  overflow: hidden;
  pointer-events: none;
  background: rgba(166, 52, 38, 0.14);
}

.scene-style-progress::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 36%;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent 0%, #a63426 50%, transparent 100%);
  animation: scene-style-slide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

.campus-scene[data-campus-mood='twilight'] .scene-style-progress {
  background: rgba(240, 195, 109, 0.16);
}

.campus-scene[data-campus-mood='twilight'] .scene-style-progress::after {
  background: linear-gradient(90deg, transparent 0%, #f0c36d 50%, transparent 100%);
}

.scene-hover-label {
  position: absolute;
  left: var(--hover-x, 0);
  top: var(--hover-y, 0);
  z-index: 3;
  transform: translate(-50%, calc(-100% - 14px));
  padding: 4px 9px;
  border: 1px solid rgba(252, 249, 242, 0.85);
  border-radius: 5px;
  background: rgba(22, 35, 40, 0.94);
  color: #fcf9f2;
  font-size: 12px;
  font-weight: 650;
  line-height: 1.35;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 6px 14px -6px rgba(14, 24, 29, 0.5);
}

.campus-scene[data-campus-mood='twilight'] .scene-hover-label {
  border-color: rgba(240, 195, 109, 0.75);
  background: rgba(18, 35, 44, 0.95);
  color: #f9e5b8;
}

@keyframes scene-style-slide {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(310%);
  }
}

.huxi-bar-fade-enter-active {
  transition: opacity 0.25s ease 0.12s;
}

.huxi-bar-fade-leave-active {
  transition: opacity 0.2s ease;
}

.huxi-bar-fade-enter-from,
.huxi-bar-fade-leave-to {
  opacity: 0;
}

.scene-caption-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  margin-left: auto;
}

.scene-mood-toggle {
  border-color: rgba(45, 56, 62, 0.28);
  background: rgba(25, 23, 21, 0.88);
  color: #f8f3e8;
  white-space: nowrap;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.scene-mood-toggle:hover {
  background: rgba(18, 28, 34, 0.96);
  border-color: rgba(240, 195, 109, 0.62);
  color: #fff8ea;
}

.campus-scene[data-campus-mood='twilight'] .scene-mood-toggle {
  border-color: rgba(240, 195, 109, 0.45);
  background: rgba(14, 34, 42, 0.92);
  color: #f4e7ca;
}

.scene-mood-toggle[aria-pressed='true'] {
  background: rgba(56, 36, 18, 0.94);
  border-color: rgba(240, 195, 109, 0.72);
  color: #ffedc6;
  box-shadow: 0 0 12px -2px rgba(240, 195, 109, 0.32);
}

.scene-mood-toggle[aria-pressed='true']:hover {
  background: rgba(74, 46, 22, 0.98);
  border-color: #f0c36d;
  color: #fff8e6;
}

.scene-mood-toggle:focus-visible {
  outline: 2px solid #f0c36d;
  outline-offset: 2px;
}

/* 1px metal needle + high-contrast solid architectural flag pin */
.campus-activity-pin {
  position: absolute;
  left: var(--marker-x, -999px);
  top: var(--marker-y, -999px);
  transform: translate(-50%, -100%);
  z-index: 4;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
  color: #fcf9f2;
  transition:
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.18s ease;
}

/* Invisible >= 36x36px touch target without obscuring adjacent roofs */
.campus-activity-pin::before {
  content: '';
  position: absolute;
  inset: -6px -8px -4px -8px;
  min-width: 36px;
  min-height: 36px;
}

.campus-activity-pin__badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
  padding: 2px 8px 2px 5px;
  border-radius: 6px;
  background: #162328;
  border: 1px solid rgba(252, 249, 242, 0.32);
  box-shadow:
    0 4px 12px rgba(10, 18, 22, 0.28),
    0 1px 2px rgba(10, 18, 22, 0.24);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.campus-activity-pin__spine {
  width: 3px;
  height: 12px;
  border-radius: 1.5px;
  background: var(--pin-spine, #b83b28);
  flex-shrink: 0;
}

.campus-activity-pin__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 3px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.14);
  font-family: 'Spline Sans Mono', ui-monospace, SFMono-Regular, monospace;
  font-size: 11px;
  font-weight: 700;
  color: #fcf9f2;
}

.campus-activity-pin__name {
  color: #fcf9f2;
  letter-spacing: 0.01em;
}

.campus-activity-pin__stem {
  width: 1px;
  height: 16px;
  background: linear-gradient(
    to bottom,
    rgba(22, 35, 40, 0.92),
    rgba(196, 154, 72, 0.95)
  );
  position: relative;
}

.campus-activity-pin__stem::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -2px;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  transform: translateX(-50%);
  background: #d4a146;
  border: 1px solid #162328;
}

.campus-scene[data-campus-mood='twilight'] .campus-activity-pin__badge {
  background: #102029;
  border-color: rgba(240, 195, 109, 0.48);
  box-shadow:
    0 5px 14px rgba(0, 0, 0, 0.5),
    0 0 0 1px rgba(240, 195, 109, 0.14);
}

.campus-scene[data-campus-mood='twilight'] .campus-activity-pin__stem {
  background: linear-gradient(
    to bottom,
    rgba(240, 195, 109, 0.92),
    rgba(240, 195, 109, 0.45)
  );
}

.campus-activity-pin.is-ongoing .campus-activity-pin__badge {
  background: #93281b;
  border-color: rgba(255, 240, 212, 0.68);
}

.campus-activity-pin.is-ongoing .campus-activity-pin__spine {
  background: #f0c36d;
}

.campus-activity-pin.is-ongoing .campus-activity-pin__count {
  background: rgba(12, 18, 22, 0.28);
  color: #ffffff;
}

.campus-activity-pin.is-footprint-attended .campus-activity-pin__badge {
  background: #8e261a;
  border-color: #f0c36d;
  box-shadow:
    0 6px 16px rgba(142, 38, 26, 0.36),
    0 0 0 1px rgba(240, 195, 109, 0.35);
}

.campus-activity-pin.is-footprint-attended .campus-activity-pin__spine {
  background: #f0c36d;
}

.campus-activity-pin.is-footprint-attended .campus-activity-pin__count {
  background: rgba(12, 18, 22, 0.28);
  color: #ffffff;
}

.campus-activity-pin.is-footprint-registered .campus-activity-pin__badge {
  background: #17535b;
  border-color: rgba(196, 238, 242, 0.65);
}

.campus-activity-pin.is-footprint-registered .campus-activity-pin__spine {
  background: #9ee0e8;
}

.campus-activity-pin.is-footprint-registered .campus-activity-pin__count {
  background: rgba(12, 18, 22, 0.28);
  color: #ffffff;
}

.campus-activity-pin.is-hovered,
.campus-activity-pin:hover,
.campus-activity-pin:focus-visible {
  z-index: 8;
  transform: translate(-50%, -100%) scale(1.08);
}

.campus-activity-pin.is-hovered .campus-activity-pin__badge,
.campus-activity-pin:hover .campus-activity-pin__badge,
.campus-activity-pin:focus-visible .campus-activity-pin__badge {
  border-color: #f0c36d;
  box-shadow:
    0 8px 20px rgba(10, 18, 22, 0.38),
    0 0 0 2px rgba(240, 195, 109, 0.52);
}

.campus-activity-pin.is-selected {
  z-index: 10;
  transform: translate(-50%, -100%) scale(1.1);
}

.campus-activity-pin.is-selected .campus-activity-pin__badge {
  background: #93281b;
  border-color: #f0c36d;
  box-shadow:
    0 8px 22px rgba(147, 40, 27, 0.44),
    0 0 0 2.5px rgba(240, 195, 109, 0.65);
}

.campus-activity-pin.is-selected .campus-activity-pin__count {
  background: rgba(12, 18, 22, 0.3);
  color: #ffffff;
}

.campus-activity-pin.is-selected .campus-activity-pin__spine {
  background: #f0c36d;
}

.campus-activity-pin:focus-visible {
  outline: none;
}

@media (max-width: 767px) {
  .scene-caption-actions {
    gap: 4px;
  }
  .campus-activity-pin__badge {
    padding: 2px 6px 2px 4px;
    font-size: 11px;
  }
  .campus-activity-pin__stem {
    height: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scene-mood-toggle,
  .campus-activity-pin,
  .campus-activity-pin__badge {
    transition: none;
  }
}
</style>
