<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { campusMood, initCampusMood, toggleCampusMood } from '@/utils/campus-mood'
import {
  CAMPUS_STYLES,
  campusStyle,
  getCampusStyleMeta,
  initCampusStyle,
  setCampusStyle,
  type CampusStyleId,
} from '@/utils/campus-style'
import SummitScene from '@/components/visual/SummitScene.vue'
import HuxiPlanSlice from '@/components/visual/HuxiPlanSlice.vue'
import {
  HUXI_MAPPED_VENUES,
  getVenueMeta,
  type HuxiVenueMeta,
} from '@/components/visual/huxi-venues'

const GITHUB_URL = 'https://github.com/Roland4396/cqu-huxi-3d'
const DEFAULT_ATTENDED = [
  'library',
  'engineeringLab',
  'science',
  'studentCenter',
  'songyuan',
  'swimPool',
  'eastGate',
  'lake',
]
const DEFAULT_REGISTERED = ['collegeComplex', 'lanyuan', 'northGate']

const isTwilight = computed(() => campusMood.value === 'twilight')
const styleMeta = computed(() => getCampusStyleMeta(campusStyle.value))
const sceneRef = ref<InstanceType<typeof SummitScene> | null>(null)
const isDesktop = ref(true)
const folioOpen = ref(true)
const panelTab = ref<'atlas' | 'plan'>('atlas')
const activeGroup = ref<string>('全部')
const focusedTarget = ref<string>('overview')
const selectedVenueId = ref<string | null>(null)
const sandboxMode = ref(false)

const attendedLandmarks = ref<string[]>([...DEFAULT_ATTENDED])
const registeredLandmarks = ref<string[]>([...DEFAULT_REGISTERED])

const groups = computed(() => [
  '全部',
  ...new Set(HUXI_MAPPED_VENUES.map((v) => v.group)),
])

const filteredVenues = computed(() =>
  activeGroup.value === '全部'
    ? HUXI_MAPPED_VENUES
    : HUXI_MAPPED_VENUES.filter((v) => v.group === activeGroup.value),
)

const selectedMeta = computed<HuxiVenueMeta | null>(() =>
  selectedVenueId.value ? getVenueMeta(selectedVenueId.value) : null,
)

const footprintState = computed(() => ({
  attended: attendedLandmarks.value,
  registered: registeredLandmarks.value,
}))

const highlightedPlanVenues = computed(() => {
  if (!sandboxMode.value) return []
  return HUXI_MAPPED_VENUES.filter(
    (v) =>
      attendedLandmarks.value.includes(v.landmark) ||
      registeredLandmarks.value.includes(v.landmark),
  ).map((v) => v.id)
})

const cameraOffsetX = computed(() =>
  isDesktop.value && folioOpen.value ? -0.10 : 0,
)

function sandboxStatus(landmark: string): 'attended' | 'registered' | 'unlit' {
  if (attendedLandmarks.value.includes(landmark)) return 'attended'
  if (registeredLandmarks.value.includes(landmark)) return 'registered'
  return 'unlit'
}

function cycleSandboxStatus(landmark: string) {
  const cur = sandboxStatus(landmark)
  attendedLandmarks.value = attendedLandmarks.value.filter((k) => k !== landmark)
  registeredLandmarks.value = registeredLandmarks.value.filter((k) => k !== landmark)
  if (cur === 'unlit') {
    attendedLandmarks.value = [...attendedLandmarks.value, landmark]
  } else if (cur === 'attended') {
    registeredLandmarks.value = [...registeredLandmarks.value, landmark]
  }
}

function lightAllSandbox() {
  attendedLandmarks.value = HUXI_MAPPED_VENUES.map((v) => v.landmark)
  registeredLandmarks.value = []
}

function resetSandbox() {
  attendedLandmarks.value = []
  registeredLandmarks.value = []
}

function focusVenue(venueId: string) {
  const meta = getVenueMeta(venueId)
  if (!meta) return
  selectedVenueId.value = meta.id
  focusedTarget.value = meta.landmark
}

function handleSceneLandmark(landmark: string) {
  focusedTarget.value = landmark
  const meta = getVenueMeta(landmark)
  selectedVenueId.value = meta ? meta.id : null
}

function resetOverview() {
  selectedVenueId.value = null
  focusedTarget.value = 'overview'
}

let mq: MediaQueryList | undefined

function onMediaChange() {
  isDesktop.value = !!mq?.matches
  if (!isDesktop.value) folioOpen.value = false
}

// A style world that fails to load (offline, or chunk names changed by a
// redeploy) leaves the previous edition on screen. Point the dock, theme, URL
// and saved choice back at it, and offer a reload that asks for it again.
const failedStyle = ref<CampusStyleId | null>(null)
const failedStyleLabel = computed(() =>
  failedStyle.value ? getCampusStyleMeta(failedStyle.value).label : '',
)

function chooseStyle(id: CampusStyleId) {
  failedStyle.value = null
  if (id === campusStyle.value && id === 'lego') {
    sceneRef.value?.playBuildUp()
    return
  }
  setCampusStyle(id)
}

function handleStyleError(failed: CampusStyleId, showing: CampusStyleId) {
  failedStyle.value = failed
  if (campusStyle.value === failed) setCampusStyle(showing)
}

function reloadWithFailedStyle() {
  const style = failedStyle.value
  if (!style) return
  const url = new URL(window.location.href)
  if (style === 'maquette') url.searchParams.delete('style')
  else url.searchParams.set('style', style)
  if (url.href === window.location.href) window.location.reload()
  else window.location.assign(url.href)
}

onMounted(() => {
  initCampusMood()
  initCampusStyle()
  mq = window.matchMedia('(min-width: 1024px)')
  isDesktop.value = mq.matches
  folioOpen.value = mq.matches
  mq.addEventListener('change', onMediaChange)
})

onBeforeUnmount(() => {
  mq?.removeEventListener('change', onMediaChange)
})
</script>

<template>
  <div :class="['huxi-showcase', { 'is-twilight': isTwilight }]" :data-style="campusStyle">
    <header class="showcase-topbar">
      <div class="showcase-brand">
        <span class="showcase-seal" aria-hidden="true">虎</span>
        <div class="showcase-brand__text">
          <strong class="showcase-brand__title">重庆大学虎溪校区</strong>
          <span class="showcase-brand__sub">1:2500 · {{ styleMeta.label }}</span>
        </div>
      </div>

      <div class="showcase-actions">
        <div class="mode-switch" role="group" aria-label="模型展示模式">
          <button
            type="button"
            :aria-pressed="!sandboxMode"
            :class="['mode-switch__btn', { 'is-active': !sandboxMode }]"
            @click="sandboxMode = false"
          >
            实景彩模
          </button>
          <button
            type="button"
            :aria-pressed="sandboxMode"
            :class="['mode-switch__btn', { 'is-active': sandboxMode }]"
            @click="sandboxMode = true"
          >
            素模点亮
          </button>
        </div>

        <button
          type="button"
          class="topbar-pill"
          :aria-pressed="isTwilight"
          @click="toggleCampusMood"
        >
          {{ isTwilight ? '☀ 晴日' : '☾ 山城暮色' }}
        </button>

        <a
          :href="GITHUB_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="topbar-pill"
          aria-label="在 GitHub 查看源码（新窗口打开）"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
          </svg>
          <span>GitHub</span>
        </a>
      </div>
    </header>

    <!-- In the page flow, so it never covers the top bar or the dock. -->
    <div v-if="failedStyle" class="style-load-alert" role="alert">
      <span class="style-load-alert__text">
        「{{ failedStyleLabel }}」没能加载，可能是网络中断，或网站刚更新过。
      </span>
      <button type="button" class="style-load-alert__retry" @click="reloadWithFailedStyle">
        刷新重试
      </button>
      <button
        type="button"
        class="style-load-alert__close"
        aria-label="关闭提示"
        @click="failedStyle = null"
      >
        ×
      </button>
    </div>

    <main class="showcase-stage">
      <div :class="['showcase-canvas-wrap', { 'has-folio': isDesktop && folioOpen }]">
        <SummitScene
          ref="sceneRef"
          switchable-footprint
          tabletop
          hide-mood-toggle
          :campus-style="campusStyle"
          :footprint-mode="sandboxMode"
          :footprint="sandboxMode ? footprintState : null"
          :focus-target="focusedTarget"
          :selected-venue="selectedVenueId"
          :camera-offset-x="cameraOffsetX"
          @select-landmark="handleSceneLandmark"
          @style-error="handleStyleError"
        />
      </div>

      <div
        v-if="campusStyle === 'shanshui'"
        class="huxi-ink-seal"
        aria-hidden="true"
      >
        <span>虎溪</span>
      </div>

      <div
        :class="['huxi-style-dock', { 'has-folio': isDesktop && folioOpen }]"
        role="group"
        aria-label="视觉风格"
      >
        <span class="huxi-style-dock__tag font-data">风格</span>
        <button
          v-for="s in CAMPUS_STYLES"
          :key="s.id"
          type="button"
          :class="{ 'is-active': campusStyle === s.id }"
          :aria-pressed="campusStyle === s.id"
          :style="{ '--st-accent': s.accent }"
          @click="chooseStyle(s.id)"
        >
          <i />
          {{ s.short }}
        </button>
        <button
          v-if="campusStyle === 'lego'"
          type="button"
          class="huxi-style-dock__action"
          @click="sceneRef?.playBuildUp()"
        >
          重新拼装
        </button>
      </div>

      <button
        v-if="!folioOpen"
        type="button"
        class="folio-reopen-btn"
        @click="folioOpen = true"
      >
        <span class="folio-reopen-btn__dot" aria-hidden="true" />
        地标与平面图
      </button>

      <aside
        v-if="folioOpen"
        class="showcase-folio"
        aria-label="虎溪校区地标导览"
      >
        <div class="folio-head">
          <div>
            <h1 class="folio-title">虎溪地标导览</h1>
          </div>
          <button
            type="button"
            class="folio-close-btn"
            aria-label="收起导览面板"
            @click="folioOpen = false"
          >
            收起
          </button>
        </div>

        <div class="folio-tabs" role="tablist" aria-label="导览视图切换">
          <button
            type="button"
            role="tab"
            :aria-selected="panelTab === 'atlas'"
            :class="['folio-tab', { 'is-active': panelTab === 'atlas' }]"
            @click="panelTab = 'atlas'"
          >
            地标列表
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="panelTab === 'plan'"
            :class="['folio-tab', { 'is-active': panelTab === 'plan' }]"
            @click="panelTab = 'plan'"
          >
            平面图
          </button>
        </div>

        <div v-if="sandboxMode" class="sandbox-bar">
          <div class="sandbox-bar__meta">
            <span class="font-data">已点亮 {{ attendedLandmarks.length }} / {{ HUXI_MAPPED_VENUES.length }}</span>
            <span class="sandbox-bar__hint">点击右侧按钮切换 彩 / 青 / 素</span>
          </div>
          <div class="sandbox-bar__actions">
            <button type="button" @click="lightAllSandbox">全部点亮</button>
            <button type="button" @click="resetSandbox">全部重置</button>
          </div>
        </div>

        <div v-if="selectedMeta" class="lore-card" :style="{ '--card-spine': selectedMeta.spineColor }">
          <div class="lore-card__head">
            <span class="lore-card__group font-data">{{ selectedMeta.group }}</span>
            <button type="button" class="lore-card__reset" @click="resetOverview">
              返回全景
            </button>
          </div>
          <h2 class="lore-card__title">{{ selectedMeta.name }}</h2>
          <p class="lore-card__body">{{ selectedMeta.lore }}</p>
          <div v-if="sandboxMode" class="lore-card__sandbox">
            <button
              type="button"
              class="lore-card__toggle"
              @click="cycleSandboxStatus(selectedMeta.landmark)"
            >
              显色：{{
                sandboxStatus(selectedMeta.landmark) === 'attended'
                  ? '彩模'
                  : sandboxStatus(selectedMeta.landmark) === 'registered'
                    ? '青瓷'
                    : '素模'
              }}
            </button>
          </div>
        </div>

        <div v-if="panelTab === 'atlas'" class="folio-body">
          <div class="group-chips" role="group" aria-label="按校园片区分组筛选">
            <button
              v-for="group in groups"
              :key="group"
              type="button"
              :aria-pressed="activeGroup === group"
              :class="['group-chip', { 'is-active': activeGroup === group }]"
              @click="activeGroup = group"
            >
              {{ group }}
            </button>
          </div>

          <div class="venue-list">
            <div
              v-for="venue in filteredVenues"
              :key="venue.id"
              :class="['venue-row', { 'is-selected': selectedVenueId === venue.id }]"
              :style="{ '--row-spine': venue.spineColor }"
            >
              <button
                type="button"
                class="venue-row__main"
                :aria-pressed="selectedVenueId === venue.id"
                @click="focusVenue(venue.id)"
              >
                <span class="venue-row__spine" aria-hidden="true" />
                <span class="venue-row__name">{{ venue.name }}</span>
                <span class="venue-row__group">{{ venue.group }}</span>
              </button>
              <button
                v-if="sandboxMode"
                type="button"
                :class="['venue-row__bulb', `is-${sandboxStatus(venue.landmark)}`]"
                :aria-label="`切换${venue.name}素模显色状态`"
                @click="cycleSandboxStatus(venue.landmark)"
              >
                {{
                  sandboxStatus(venue.landmark) === 'attended'
                    ? '彩'
                    : sandboxStatus(venue.landmark) === 'registered'
                      ? '青'
                      : '素'
                }}
              </button>
            </div>
          </div>
        </div>

        <div v-else class="folio-plan">
          <HuxiPlanSlice
            interactive
            :selected-venue="selectedVenueId"
            :highlighted-venues="highlightedPlanVenues"
            @select-venue="focusVenue"
          />
        </div>

        <p class="folio-foot font-data">
          左键拖拽旋转 · 右键平移 · 滚轮缩放
        </p>
      </aside>
    </main>
  </div>
</template>

<style scoped>
.huxi-showcase {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100dvh;
  min-height: 620px;
  overflow: hidden;
  background: radial-gradient(
      circle at 64% 46%,
      var(--tabletop-glow-a) 0%,
      var(--tabletop-glow-b) 42%,
      transparent 74%
    ),
    linear-gradient(160deg, var(--tabletop-bg-start) 0%, var(--tabletop-bg-end) 100%);
  color: var(--color-on-surface);
}

.showcase-topbar {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--topbar-divider);
  background: var(--topbar-bg);
  backdrop-filter: blur(12px);
}

.showcase-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.showcase-seal {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: #a63426;
  color: #fcf9f2;
  font-family: 'Songti SC', 'Noto Serif CJK SC', serif;
  font-size: 16px;
  font-weight: 700;
  box-shadow: inset 0 1px 0 rgba(240, 195, 109, 0.35);
}

.showcase-brand__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.showcase-brand__title {
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-on-surface);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.showcase-brand__sub {
  font-size: 11.5px;
  letter-spacing: 0.02em;
  color: var(--color-on-surface-variant);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.showcase-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.mode-switch {
  display: inline-flex;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-low);
}

.mode-switch__btn {
  padding: 5px 10px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-on-surface-variant);
  transition: background 0.16s ease, color 0.16s ease;
}

.mode-switch__btn.is-active {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.topbar-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 7px;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-lowest);
  color: var(--color-on-surface);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.topbar-pill:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.topbar-pill svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.showcase-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
}

.showcase-canvas-wrap {
  position: absolute;
  inset: 0;
}

.showcase-canvas-wrap :deep(.summit-scene),
.showcase-canvas-wrap :deep(.campus-scene) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.showcase-canvas-wrap :deep(.campus-scene .scene-caption) {
  left: 18px;
  right: 18px;
  transition: left 0.22s ease;
}

.showcase-canvas-wrap.has-folio :deep(.campus-scene .scene-caption) {
  left: 404px;
  right: 18px;
}

/* Reserve the lower-right part of the shelf for physical inscriptions.
   Keep the navigation stationary as editions are swapped, camera unchanged. */
.showcase-canvas-wrap :deep(.campus-scene .campus-view-switch) {
  left: 18px;
  transform: none;
}

.showcase-canvas-wrap.has-folio :deep(.campus-scene .campus-view-switch) {
  left: 404px;
  max-width: calc(100% - 424px);
}

.folio-reopen-btn {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 12;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border-radius: 8px;
  border: 1px solid var(--vellum-border-strong);
  background: var(--vellum-bg-strong);
  color: var(--color-on-surface);
  font-size: 13px;
  font-weight: 650;
  box-shadow: var(--vellum-shadow);
}

.folio-reopen-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.folio-reopen-btn__dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--color-primary);
}

.style-load-alert {
  position: relative;
  z-index: 19;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 18px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-primary) 26%, transparent);
  background: var(--color-primary-container);
  color: var(--color-on-primary-container);
  font-size: 12.5px;
  line-height: 1.45;
}

.style-load-alert__text {
  flex: 1;
  min-width: 0;
}

.style-load-alert__retry {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: 12px;
  font-weight: 650;
}

.style-load-alert__close {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 17px;
  line-height: 1;
}

.style-load-alert__close:hover {
  background: color-mix(in srgb, var(--color-primary) 14%, transparent);
}

.showcase-folio {
  position: absolute;
  top: 16px;
  left: 16px;
  bottom: 16px;
  width: 372px;
  z-index: 12;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid var(--vellum-border-strong);
  background: var(--vellum-bg-strong);
  box-shadow: var(--vellum-shadow);
  backdrop-filter: blur(12px);
  overflow: hidden;
}

.folio-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.folio-title {
  margin-top: 0;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-on-surface);
}

.folio-close-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-low);
  color: var(--color-on-surface-variant);
  font-size: 11.5px;
  font-weight: 600;
  flex-shrink: 0;
}

.folio-close-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.folio-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 3px;
  border-radius: 8px;
  background: var(--color-surface-container-low);
  border: 1px solid var(--color-outline-variant);
}

.folio-tab {
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 650;
  color: var(--color-on-surface-variant);
}

.folio-tab.is-active {
  background: var(--color-surface-container-lowest);
  color: var(--color-on-surface);
  box-shadow: var(--shadow-level1);
}

.sandbox-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--color-primary) 26%, transparent);
  background: var(--color-primary-container);
  color: var(--color-on-primary-container);
}

.sandbox-bar__meta {
  display: flex;
  flex-direction: column;
  font-size: 11px;
  line-height: 1.35;
}

.sandbox-bar__hint {
  opacity: 0.86;
}

.sandbox-bar__actions {
  display: flex;
  gap: 5px;
  flex-shrink: 0;
}

.sandbox-bar__actions button {
  padding: 4px 8px;
  border-radius: 5px;
  border: 1px solid currentColor;
  font-size: 11px;
  font-weight: 650;
}

.lore-card {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--color-outline-variant);
  border-left: 3.5px solid var(--card-spine, var(--color-primary));
  background: var(--color-surface-container-lowest);
  flex-shrink: 0;
}

.lore-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lore-card__group {
  font-size: 10.5px;
  color: var(--color-on-surface-variant);
  font-weight: 600;
}

.lore-card__reset {
  font-size: 11px;
  font-weight: 650;
  color: var(--color-primary);
}

.lore-card__title {
  margin-top: 3px;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-on-surface);
}

.lore-card__body {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--color-on-surface-variant);
}

.lore-card__sandbox {
  margin-top: 8px;
}

.lore-card__toggle {
  width: 100%;
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-low);
  color: var(--color-on-surface);
  font-size: 11.5px;
  font-weight: 650;
}

.folio-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-height: 0;
}

.group-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.group-chip {
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-lowest);
  color: var(--color-on-surface-variant);
  font-size: 11.5px;
  font-weight: 600;
}

.group-chip.is-active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.venue-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 2px;
}

.venue-row {
  display: flex;
  align-items: stretch;
  gap: 6px;
  border-radius: 7px;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-lowest);
}

.venue-row.is-selected {
  border-color: var(--row-spine, var(--color-primary));
  box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--row-spine, #a63426) 28%, transparent);
}

.venue-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px 7px 0;
  text-align: left;
}

.venue-row__spine {
  width: 3.5px;
  align-self: stretch;
  border-radius: 0 3px 3px 0;
  background: var(--row-spine, var(--color-primary));
  flex-shrink: 0;
}

.venue-row__name {
  font-size: 13px;
  font-weight: 650;
  color: var(--color-on-surface);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.venue-row__group {
  margin-left: auto;
  font-size: 11px;
  color: var(--color-on-surface-variant);
  flex-shrink: 0;
}

.venue-row__bulb {
  width: 32px;
  margin: 4px 5px 4px 0;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid var(--color-outline-variant);
  background: var(--color-surface-container-low);
  color: var(--color-on-surface-variant);
  flex-shrink: 0;
}

.venue-row__bulb.is-attended {
  background: #a63426;
  border-color: #a63426;
  color: #ffffff;
}

.venue-row__bulb.is-registered {
  background: #1e5d66;
  border-color: #1e5d66;
  color: #ffffff;
}

.folio-plan {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.folio-foot {
  font-size: 10.5px;
  color: var(--color-on-surface-variant);
  text-align: center;
  padding-top: 4px;
  border-top: 1px dashed var(--color-outline-variant);
}

@media (max-width: 1023px) {
  .showcase-topbar {
    padding: 8px 12px;
    flex-wrap: wrap;
    gap: 8px;
  }

  .showcase-brand__sub {
    display: none;
  }

  .showcase-actions {
    width: 100%;
    justify-content: space-between;
    gap: 6px;
  }

  .mode-switch__btn {
    padding: 4px 8px;
    font-size: 11.5px;
  }

  .topbar-pill {
    padding: 5px 9px;
    font-size: 11.5px;
  }

  .showcase-canvas-wrap :deep(.campus-scene .scene-coordinate) {
    top: 12px;
    right: 12px;
  }

  .showcase-canvas-wrap :deep(.campus-scene .scene-caption) {
    left: 10px;
    right: 10px;
    bottom: 10px;
  }

  .showcase-canvas-wrap :deep(.campus-scene .campus-view-switch) {
    left: 50%;
    transform: translateX(-50%);
    bottom: 54px;
    max-width: calc(100% - 20px);
  }

  .showcase-folio {
    top: auto;
    left: 10px;
    right: 10px;
    bottom: 10px;
    width: auto;
    max-height: 62dvh;
  }

  .folio-reopen-btn {
    top: 12px;
    left: 12px;
    padding: 7px 11px;
    font-size: 12px;
  }
}
/* Scroll the whole phone drawer; shrinking just its venue list would make
   the last rows unreachable when the Clay controls or a lore card are open. */
@media (max-width: 600px) {
  .showcase-folio { max-height: min(25dvh, 224px); overflow-y: auto; }
  .showcase-folio > *, .showcase-folio .venue-list { flex: none; }
  .showcase-folio .venue-list { overflow: visible; }
  .style-load-alert { padding: 6px 8px 6px 12px; font-size: 12px; }
}
</style>
