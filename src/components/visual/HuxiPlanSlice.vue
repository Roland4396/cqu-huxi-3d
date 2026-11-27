<script lang="ts">
import { createStaticVNode } from 'vue'
import { massPlans, gatePlans, contourPath } from './huxi-mass-plan'
import {
  gardenPathPixels,
  jinLakePixels,
  lakePixels,
  landmarkPixels,
  parkPixels,
  perimeterPixels,
  bridgePixels,
  fitnessTrailPixels,
  huxiRiverPixels,
  roadPixels,
} from './huxi-layout'
import {
  HUXI_MAPPED_VENUES,
  type HuxiVenueMeta,
} from './huxi-venues'

const VIEW_X = 780
const VIEW_Y = 180
const VIEW_W = 1480
const VIEW_H = 1300

function toPoints(coords: readonly (readonly number[])[]): string {
  return coords.map(([x, y]) => `${x},${y}`).join(' ')
}

const perimeterPoints = toPoints(perimeterPixels)
const lakePoints = toPoints(lakePixels)
const jinLakePoints = toPoints(jinLakePixels)
const parkPolygons = parkPixels.map((p) => toPoints(p))
const roadPolylines = [
  ...roadPixels.map((line) => toPoints(line)),
  toPoints([
    [1984, 637],
    [2090, 637],
    [2168, 637],
  ]),
]
const gardenPolylines = gardenPathPixels.map((line) => toPoints(line))

interface PlanNode {
  venue: HuxiVenueMeta
  x: number
  y: number
  leftPct: string
  topPct: string
  labelDx: number
  labelDy: number
  anchor: 'start' | 'middle' | 'end'
  shortName: string
}

const SHORT_LABELS: Record<string, string> = {
  'huxi-teaching': '一教',
  'huxi-information': '信息楼',
  'huxi-library': '图书馆',
  'huxi-first-lab': '一实验',
  'huxi-second-lab': '二实验',
  'huxi-student-center': '学活',
  'huxi-art': '艺术楼',
  'huxi-humanities': '文科楼',
  'huxi-administration': '综合楼',
  'huxi-science': '理科楼',
  'huxi-engineering-lab': '工科实验楼',
  'huxi-energy': '储能大楼',
  'huxi-college-complex': '学院综合楼',
  'huxi-sports': '体育中心',
  'huxi-track': '田径场',
  'huxi-courts': '梅园球场',
  'huxi-song-track': '松园运动场',
  'huxi-swim': '游泳池',
  'huxi-sw-track': '西南运动场',
  'huxi-second-tennis': '第二网球场',
  'huxi-songyuan': '松园',
  'huxi-zhuyuan': '竹园',
  'huxi-meiyuan': '梅园',
  'huxi-lanyuan': '兰园',
  'huxi-heyuan': '荷园',
  'huxi-east-gate': '东大门',
  'huxi-north-gate': '大北门',
  'huxi-west-gate': '西一门',
  'huxi-yun-lake': '云湖',
  'huxi-jin-lake': '缙湖',
  'huxi-fountain': '圆形广场',
  'huxi-garden': '园林',
}

const LABEL_OFFSETS: Record<
  string,
  { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }
> = {
  'huxi-sports': { dx: 0, dy: -28, anchor: 'middle' },
  'huxi-track': { dx: 0, dy: -28, anchor: 'middle' },
  'huxi-courts': { dx: 0, dy: -28, anchor: 'middle' },
  'huxi-information': { dx: 0, dy: -26, anchor: 'middle' },
  'huxi-administration': { dx: 0, dy: -26, anchor: 'middle' },
  'huxi-teaching': { dx: 0, dy: -24, anchor: 'middle' },
  'huxi-first-lab': { dx: 0, dy: -24, anchor: 'middle' },
  'huxi-east-gate': { dx: -16, dy: -24, anchor: 'end' },
  'huxi-fountain': { dx: 0, dy: -24, anchor: 'middle' },
  'huxi-yun-lake': { dx: 0, dy: 30, anchor: 'middle' },
  'huxi-garden': { dx: 0, dy: -26, anchor: 'middle' },
  'huxi-humanities': { dx: 0, dy: 34, anchor: 'middle' },
  'huxi-art': { dx: 18, dy: 30, anchor: 'start' },
  'huxi-jin-lake': { dx: -14, dy: 34, anchor: 'end' },
  'huxi-library': { dx: 0, dy: 36, anchor: 'middle' },
  'huxi-second-lab': { dx: -12, dy: 34, anchor: 'end' },
  'huxi-student-center': { dx: 0, dy: 36, anchor: 'middle' },
  'huxi-science': { dx: -14, dy: -26, anchor: 'end' },
  'huxi-engineering-lab': { dx: 16, dy: 36, anchor: 'start' },
  'huxi-energy': { dx: -16, dy: -26, anchor: 'end' },
  'huxi-college-complex': { dx: -14, dy: 36, anchor: 'end' },
  'huxi-song-track': { dx: 16, dy: 36, anchor: 'start' },
  'huxi-swim': { dx: -14, dy: -26, anchor: 'end' },
  'huxi-sw-track': { dx: 0, dy: -30, anchor: 'middle' },
  'huxi-second-tennis': { dx: 18, dy: 28, anchor: 'start' },
  'huxi-songyuan': { dx: 0, dy: -28, anchor: 'middle' },
  'huxi-zhuyuan': { dx: 0, dy: -28, anchor: 'middle' },
  'huxi-meiyuan': { dx: -14, dy: -26, anchor: 'end' },
  'huxi-lanyuan': { dx: 16, dy: 34, anchor: 'start' },
  'huxi-heyuan': { dx: 0, dy: 36, anchor: 'middle' },
  'huxi-north-gate': { dx: 16, dy: -12, anchor: 'start' },
  'huxi-west-gate': { dx: 18, dy: 8, anchor: 'start' },
}

// Survey-only annotations don't create collectible venues or extra focus buttons.
const gateNotes = [
  ['northSmallGate','小北门',0,-22], ['north2Gate','北二门',0,-18],
  ['historicGate','复刻老校门',-12,21], ['west2Gate','西二门',16,20],
  ['west3Gate','西三门',14,26],
] as const
const planNodes: PlanNode[] = HUXI_MAPPED_VENUES.map((venue) => {
  const coords =
    landmarkPixels[venue.landmark as keyof typeof landmarkPixels] ?? [1650, 675]
  const [x, y] = coords
  const offset = LABEL_OFFSETS[venue.id] ?? {
    dx: 0,
    dy: 28,
    anchor: 'middle' as const,
  }
  return {
    venue,
    x,
    y,
    leftPct: `${(((x - VIEW_X) / VIEW_W) * 100).toFixed(3)}%`,
    topPct: `${(((y - VIEW_Y) / VIEW_H) * 100).toFixed(3)}%`,
    labelDx: offset.dx,
    labelDy: offset.dy,
    anchor: offset.anchor,
    shortName: SHORT_LABELS[venue.id] ?? venue.name,
  }
})

interface FootprintRect {
  id: string
  x: number
  y: number
  w: number
  h: number
  rx?: number
  category: HuxiVenueMeta['category']
}

const buildingMasses: FootprintRect[] = [
  { id: 'huxi-teaching', x: 1790 - 78, y: 542 - 22, w: 156, h: 44, rx: 4, category: 'brick' },
  { id: 'huxi-first-lab', x: 1936 - 28, y: 560 - 38, w: 56, h: 76, rx: 4, category: 'brick' },
  { id: 'huxi-information', x: 2075 - 48, y: 455 - 28, w: 96, h: 56, rx: 4, category: 'brick' },
  { id: 'huxi-library', x: 1740 - 52, y: 805 - 26, w: 104, h: 52, rx: 4, category: 'brick' },
  { id: 'huxi-second-lab', x: 1560 - 36, y: 835 - 38, w: 72, h: 76, rx: 4, category: 'brick' },
  { id: 'huxi-art', x: 1870 - 32, y: 725 - 26, w: 64, h: 52, rx: 4, category: 'arts' },
  { id: 'huxi-humanities', x: 2070 - 42, y: 705 - 24, w: 84, h: 48, rx: 4, category: 'arts' },
  { id: 'huxi-administration', x: 1542 - 36, y: 486 - 28, w: 72, h: 56, rx: 4, category: 'brick' },
  { id: 'huxi-sports', x: 2078 - 52, y: 332 - 38, w: 104, h: 76, rx: 16, category: 'park' },
  { id: 'huxi-courts', x: 1734 - 50, y: 371 - 54, w: 100, h: 108, rx: 4, category: 'park' },
]

// The underlay contains only coordinates from the local plan. Color is inherited
// from --plan-*; per-venue selection and keyboard targets stay real, reactive nodes.
const layer = (tag: string, cls: string, points: string) =>
  `<${tag} class="${cls}" points="${points}"/>`
// Coalesce repeated outlines by ink: native SVG insertion costs depend on
// path/node count even when Vue has only a single static vnode.
const planInk = new Map<string,string[]>()
for(const {kind,rings} of massPlans) {
  const ink=['track','study','courts','swim'].includes(kind) ? kind : 'built'
  const paths=planInk.get(ink) ?? []
  for(const ring of rings) paths.push('M'+ring.map(([x,y])=>Math.round(x)+','+Math.round(y)).join(' ')+'Z')
  planInk.set(ink,paths)
}
const underlay = [
  '<g><g class="plan-grid">',
  ...[950, 1150, 1350, 1550, 1750, 1950, 2150].map(x => `<line x1="${x}" x2="${x}" y1="${VIEW_Y}" y2="${VIEW_Y + VIEW_H}"/>`),
  ...[300, 500, 700, 900, 1100, 1300].map(y => `<line y1="${y}" y2="${y}" x1="${VIEW_X}" x2="${VIEW_X + VIEW_W}"/>`),
  '</g>', layer('polygon', 'plan-perimeter', perimeterPoints),
  ...parkPolygons.map(p => layer('polygon', 'plan-park', p)),
  ...gardenPolylines.map(p => layer('polyline', 'plan-garden-path', p)),
  ...roadPolylines.map(p => layer('polyline', 'plan-road', p)),
  layer('polyline','plan-fitness',toPoints(fitnessTrailPixels)),
  layer('polygon','plan-river',toPoints(huxiRiverPixels)),
  ...bridgePixels.map(([x,y,w,d,a]) => `<rect class="plan-bridge" transform="translate(${x} ${y}) rotate(${a})" x="${-d/2}" y="${-w/2}" width="${d}" height="${w}"/>`),
  ...Array.from(planInk,([ink,paths])=>`<path class="plan-mass plan-mass--${ink}" d="${paths.join('')}" fill-rule="evenodd"/>`),
  ...gatePlans.flatMap(({roofs}) => roofs.map(r =>
    `<path class="plan-gate-roof" d="${contourPath(r.ring)}" fill="${r.fill}"/>`)),
  '</g>',
].join('')
const MASS_TO_VENUE_ID = (m: (typeof massPlans)[number]): string | null => {
  switch (m.kind) {
    case 'theater':
      return 'huxi-student-center'
    case 'science':
      return 'huxi-science'
    case 'engineering':
      return 'huxi-engineering-lab'
    case 'energy':
      return 'huxi-energy'
    case 'college':
      return 'huxi-college-complex'
    case 'swim':
      return 'huxi-swim'
    case 'shells':
      return 'huxi-second-tennis'
    case 'song':
    case 'songGrey':
    case 'canteen2':
      return 'huxi-songyuan'
    case 'zhu':
    case 'canteen1':
      return 'huxi-zhuyuan'
    case 'mei':
      return 'huxi-meiyuan'
    case 'lan':
    case 'canteen3':
      return 'huxi-lanyuan'
    case 'he':
    case 'heCanteen':
    case 'ju':
      return 'huxi-heyuan'
    case 'track':
      return m.y < 650 ? 'huxi-song-track' : 'huxi-sw-track'
    case 'courts':
      if (m.x === 1226) return 'huxi-zhuyuan'
      return m.y < 650 ? 'huxi-song-track' : 'huxi-sw-track'
    default:
      return null
  }
}

const surveyedVenuePaths = (() => {
  const byId = new Map<string, string[]>()
  for (const m of massPlans) {
    const venueId = MASS_TO_VENUE_ID(m)
    if (!venueId) continue
    const list = byId.get(venueId) ?? []
    for (const ring of m.rings) list.push(contourPath(ring))
    byId.set(venueId, list)
  }
  for (const {venue,roofs} of gatePlans) {
    if (!venue) continue
    const list = byId.get(venue) ?? []
    list.push(...roofs.map(r => contourPath(r.ring)))
    byId.set(venue,list)
  }
  const catById = new Map(HUXI_MAPPED_VENUES.map((v) => [v.id, v.category]))
  return Array.from(byId, ([id, rings]) => ({
    id,
    d: rings.join(''),
    rule: (gatePlans.some(g=>g.venue===id) ? 'nonzero' : 'evenodd') as 'nonzero'|'evenodd',
    category: catById.get(id) ?? ('brick' as const),
  }))
})()
const PlanUnderlay = () => createStaticVNode(underlay, 1)
</script>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { campusMood } from '@/utils/campus-mood'
import { getVenueMeta } from './huxi-venues'

const props = withDefaults(
  defineProps<{
    selectedVenue?: string | null
    interactive?: boolean
    highlightedVenues?: string[]
    compact?: boolean
    disabled?: boolean
  }>(),
  {
    selectedVenue: null,
    interactive: false,
    highlightedVenues: () => [],
    compact: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  'select-venue': [id: string]
}>()

const hoveredId = ref<string | null>(null)

const isTwilight = computed(() => campusMood.value === 'twilight')

const selectedMeta = computed(() => getVenueMeta(props.selectedVenue))

const isOffMapSelection = computed(
  () => !!props.selectedVenue && !selectedMeta.value,
)

const highlightedSet = computed(() => {
  const set = new Set<string>()
  for (const key of props.highlightedVenues || []) {
    const meta = getVenueMeta(key)
    if (meta) set.add(meta.id)
  }
  return set
})

const selectedNode = computed(
  () =>
    planNodes.find((n) => n.venue.id === selectedMeta.value?.id) ?? null,
)

const activeDetailMeta = computed(() => {
  if (hoveredId.value) return getVenueMeta(hoveredId.value)
  return selectedMeta.value
})

function handleSelect(venueId: string) {
  if (!props.interactive || props.disabled) return
  emit('select-venue', venueId)
}
</script>

<template>
  <div
    :class="[
      'huxi-plan-slice',
      {
        'is-twilight': isTwilight,
        'is-interactive': interactive,
        'is-compact': compact,
        'is-disabled': disabled,
        'is-off-map': interactive && isOffMapSelection,
      },
    ]"
    :role="interactive ? 'group' : undefined"
    :aria-label="interactive ? '虎溪校区二维建筑测绘选址平面图' : undefined"
    :aria-hidden="!interactive ? 'true' : undefined"
  >
    <div v-if="interactive && !compact" class="huxi-plan-slice__header">
      <span class="huxi-plan-slice__code">HUXI · 1:2500 PLAN</span>
      <span class="huxi-plan-slice__status">
        <template v-if="selectedMeta">
          已落钉 · {{ selectedMeta.name }}
        </template>
        <template v-else-if="isOffMapSelection">
          非虎溪校内坐标
        </template>
        <template v-else>
          点击图纸建筑节点直接选址
        </template>
      </span>
    </div>

    <div class="huxi-plan-slice__stage" :style="{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }">
      <svg
        class="huxi-plan-slice__svg"
        :viewBox="`${VIEW_X} ${VIEW_Y} ${VIEW_W} ${VIEW_H}`"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        aria-hidden="true"
      >
        <PlanUnderlay />

        <!-- Yun Lake & Jin Lake -->
        <polygon
          :class="[
            'plan-water',
            {
              'is-active':
                selectedMeta?.id === 'huxi-yun-lake' ||
                highlightedSet.has('huxi-yun-lake'),
            },
          ]"
          :points="lakePoints"
        />
        <polygon
          :class="[
            'plan-water',
            {
              'is-active':
                selectedMeta?.id === 'huxi-jin-lake' ||
                highlightedSet.has('huxi-jin-lake'),
            },
          ]"
          :points="jinLakePoints"
        />

        <!-- Track oval -->
        <rect
          :class="[
            'plan-track',
            {
              'is-active':
                selectedMeta?.id === 'huxi-track' ||
                highlightedSet.has('huxi-track'),
            },
          ]"
          :x="landmarkPixels.track[0] - 40"
          :y="landmarkPixels.track[1] - 66"
          width="80"
          height="132"
          rx="40"
        />
        <rect
          class="plan-track-inner"
          :x="landmarkPixels.track[0] - 24"
          :y="landmarkPixels.track[1] - 46"
          width="48"
          height="92"
          rx="24"
        />

        <!-- Circular fountain plaza -->
        <circle
          :class="[
            'plan-fountain',
            {
              'is-active':
                selectedMeta?.id === 'huxi-fountain' ||
                highlightedSet.has('huxi-fountain'),
            },
          ]"
          :cx="landmarkPixels.fountain[0]"
          :cy="landmarkPixels.fountain[1]"
          r="30"
        />
        <circle
          class="plan-fountain-core"
          :cx="landmarkPixels.fountain[0]"
          :cy="landmarkPixels.fountain[1]"
          r="15"
        />

        <!-- Architectural building footprints -->
        <rect
          v-for="b in buildingMasses"
          :key="b.id"
          :class="[
            'plan-building',
            `plan-building--${b.category}`,
            {
              'is-selected': selectedMeta?.id === b.id,
              'is-highlighted': highlightedSet.has(b.id),
              'is-hovered': hoveredId === b.id,
            },
          ]"
          :x="b.x"
          :y="b.y"
          :width="b.w"
          :height="b.h"
          :rx="b.rx ?? 4"
        />

        <template v-for="sv in surveyedVenuePaths" :key="`sv-${sv.id}`">
          <path
            v-if="selectedMeta?.id === sv.id || hoveredId === sv.id || highlightedSet.has(sv.id)"
            :class="[
              'plan-building',
              `plan-building--${sv.category}`,
              {
                'is-selected': selectedMeta?.id === sv.id,
                'is-hovered': hoveredId === sv.id,
                'is-highlighted': highlightedSet.has(sv.id),
              },
            ]"
            :d="sv.d"
            :fill-rule="sv.rule"
          />
        </template>

        <!-- Highlighted venue markers (for non-interactive or ambient emphasis) -->
        <g v-if="!interactive" class="plan-ambient-pins">
          <g
            v-for="node in planNodes.filter(
              (n) =>
                selectedMeta?.id === n.venue.id ||
                highlightedSet.has(n.venue.id),
            )"
            :key="`amb-${node.venue.id}`"
          >
            <circle
              :cx="node.x"
              :cy="node.y"
              r="18"
              :fill="node.venue.spineColor"
              fill-opacity="0.22"
            />
            <circle
              :cx="node.x"
              :cy="node.y"
              r="8"
              :fill="node.venue.spineColor"
              stroke="currentColor"
              stroke-width="3"
            />
          </g>
        </g>

        <!-- Interactive drafting node labels -->
        <g v-if="interactive" class="plan-labels">
          <text v-for="[key,name,dx,dy] in gateNotes" :key="key" class="plan-label plan-label--survey"
            :x="landmarkPixels[key][0]+dx" :y="landmarkPixels[key][1]+dy"
            :text-anchor="key.startsWith('west') ? 'start' : 'middle'">{{ name }}</text>
          <text
            v-for="node in planNodes"
            :key="`lbl-${node.venue.id}`"
            :x="node.x + node.labelDx"
            :y="node.y + node.labelDy"
            :text-anchor="node.anchor"
            :class="[
              'plan-label',
              {
                'is-selected': selectedMeta?.id === node.venue.id,
                'is-hovered': hoveredId === node.venue.id,
                'is-highlighted': highlightedSet.has(node.venue.id),
              },
            ]"
          >
            {{ node.shortName }}
          </text>
        </g>

        <!-- Cinnabar architectural crosshair pulse on selected landmark -->
        <g
          v-if="selectedNode"
          class="plan-crosshair"
          :transform="`translate(${selectedNode.x}, ${selectedNode.y})`"
        >
          <circle class="plan-crosshair__pulse" cx="0" cy="0" r="32" />
          <circle class="plan-crosshair__ring" cx="0" cy="0" r="21" />
          <line x1="-34" y1="0" x2="-14" y2="0" />
          <line x1="14" y1="0" x2="34" y2="0" />
          <line x1="0" y1="-34" x2="0" y2="-14" />
          <line x1="0" y1="14" x2="0" y2="34" />
        </g>

        <!-- Compass north mark & scale bar -->
        <g v-if="!compact" class="plan-cartouche">
          <g transform="translate(842, 246)">
            <circle cx="0" cy="0" r="24" class="plan-compass-ring" />
            <polygon points="0,-17 6,4 0,0 -6,4" class="plan-compass-arrow" />
            <text x="0" y="38" text-anchor="middle" class="plan-meta-text">
              N
            </text>
          </g>
          <g transform="translate(1990, 1400)">
            <line x1="0" y1="0" x2="150" y2="0" class="plan-scale-line" />
            <line x1="0" y1="-6" x2="0" y2="6" class="plan-scale-line" />
            <line x1="75" y1="-4" x2="75" y2="4" class="plan-scale-line" />
            <line x1="150" y1="-6" x2="150" y2="6" class="plan-scale-line" />
            <text x="75" y="-12" text-anchor="middle" class="plan-meta-text">
              1:2500 · HUXI
            </text>
          </g>
        </g>
      </svg>

      <!-- Accessible HTML button pins aligned 1:1 with SVG viewBox -->
      <div v-if="interactive" class="huxi-plan-slice__nodes">
        <button
          v-for="node in planNodes"
          :key="node.venue.id"
          type="button"
          :class="[
            'huxi-plan-node',
            {
              'is-selected': selectedMeta?.id === node.venue.id,
              'is-highlighted': highlightedSet.has(node.venue.id),
            },
          ]"
          :style="{
            left: node.leftPct,
            top: node.topPct,
            '--node-spine': node.venue.spineColor,
          }"
          :disabled="disabled"
          :aria-label="`在平面图中选择${node.venue.name}（${node.venue.group}）`"
          :aria-pressed="selectedMeta?.id === node.venue.id"
          :data-plan-venue="node.venue.id"
          @click="handleSelect(node.venue.id)"
          @mouseenter="hoveredId = node.venue.id"
          @mouseleave="hoveredId = null"
          @focus="hoveredId = node.venue.id"
          @blur="hoveredId = null"
        >
          <span class="huxi-plan-node__dot" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div v-if="interactive && !compact" class="huxi-plan-slice__footer">
      <template v-if="activeDetailMeta">
        <span
          class="huxi-plan-slice__swatch"
          :style="{ backgroundColor: activeDetailMeta.spineColor }"
          aria-hidden="true"
        />
        <strong class="huxi-plan-slice__name">{{ activeDetailMeta.name }}</strong>
        <span class="huxi-plan-slice__lore">{{ activeDetailMeta.lore }}</span>
      </template>
      <template v-else-if="isOffMapSelection">
        <span class="huxi-plan-slice__lore">
          当前选择为线上或校外地点，活动不会标注在虎溪校内三维沙盘上。
        </span>
      </template>
      <template v-else>
        <span class="huxi-plan-slice__lore">
          点击图纸上任意建筑坐标即可同步落钉，也可直接从下方列表选择地点。
        </span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.huxi-plan-slice {
  --plan-bg: rgba(246, 242, 232, 0.92);
  --plan-border: rgba(45, 56, 62, 0.16);
  --plan-grid: rgba(45, 56, 62, 0.08);
  --plan-plinth-fill: rgba(236, 230, 216, 0.92);
  --plan-plinth-stroke: rgba(74, 88, 92, 0.44);
  --plan-park-fill: rgba(122, 152, 96, 0.24);
  --plan-park-stroke: rgba(74, 120, 86, 0.28);
  --plan-road: rgba(93, 110, 110, 0.42);
  --plan-path: rgba(138, 124, 96, 0.36);
  --plan-water-fill: rgba(46, 125, 135, 0.28);
  --plan-water-stroke: rgba(46, 125, 135, 0.72);
  --plan-building-fill: rgba(252, 249, 242, 0.94);
  --plan-building-stroke: rgba(34, 48, 54, 0.56);
  --plan-ink: #191715;
  --plan-muted: #575046;
  --plan-accent: #b83b28;
  --plan-label-halo: rgba(246, 242, 232, 0.92);
  --plan-node-ring: #fcf9f2;

  position: relative;
  border-radius: 14px;
  border: 1px solid var(--plan-border);
  background: var(--plan-bg);
  color: var(--plan-ink);
  overflow: hidden;
  transition:
    opacity 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.huxi-plan-slice.is-twilight {
  --plan-bg: rgba(16, 29, 38, 0.92);
  --plan-border: rgba(240, 195, 109, 0.22);
  --plan-grid: rgba(240, 195, 109, 0.09);
  --plan-plinth-fill: rgba(24, 42, 54, 0.88);
  --plan-plinth-stroke: rgba(240, 195, 109, 0.42);
  --plan-park-fill: rgba(74, 120, 86, 0.28);
  --plan-park-stroke: rgba(126, 178, 138, 0.32);
  --plan-road: rgba(148, 176, 190, 0.32);
  --plan-path: rgba(212, 190, 146, 0.26);
  --plan-water-fill: rgba(46, 125, 135, 0.42);
  --plan-water-stroke: rgba(114, 196, 206, 0.72);
  --plan-building-fill: rgba(34, 54, 68, 0.94);
  --plan-building-stroke: rgba(232, 218, 188, 0.52);
  --plan-ink: #f4efe4;
  --plan-muted: #c2bab0;
  --plan-accent: #e26a58;
  --plan-label-halo: rgba(16, 29, 38, 0.92);
  --plan-node-ring: #101d26;
}

.huxi-plan-slice.is-compact {
  border: none;
  background: transparent;
  border-radius: 0;
  pointer-events: none;
}

.huxi-plan-slice.is-off-map .huxi-plan-slice__stage {
  opacity: 0.46;
  filter: saturate(0.45);
}

.huxi-plan-slice.is-disabled {
  opacity: 0.62;
}

.huxi-plan-slice__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--plan-border);
  font-size: 12px;
  line-height: 1.3;
}

.huxi-plan-slice__code {
  font-family: 'Spline Sans Mono', ui-monospace, SFMono-Regular, monospace;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--plan-muted);
}

.huxi-plan-slice__status {
  font-weight: 600;
  color: var(--plan-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.huxi-plan-slice__stage {
  position: relative;
  width: 100%;
  transition:
    opacity 0.25s ease,
    filter 0.25s ease;
}

/* The compact preview uses precisely the same viewBox-to-stage transform. */

.huxi-plan-slice__svg {
  display: block;
  width: 100%;
  height: 100%;
}

.huxi-plan-slice__svg :deep(.plan-grid line) {
  stroke: var(--plan-grid);
  stroke-width: 2;
  stroke-dasharray: 8 10;
}

.huxi-plan-slice__svg :deep(.plan-perimeter) {
  fill: var(--plan-plinth-fill);
  stroke: var(--plan-plinth-stroke);
  stroke-width: 4;
  stroke-linejoin: round;
}

.huxi-plan-slice__svg :deep(.plan-park) {
  fill: var(--plan-park-fill);
  stroke: var(--plan-park-stroke);
  stroke-width: 2.5;
  stroke-linejoin: round;
}

.huxi-plan-slice__svg :deep(.plan-garden-path) {
  stroke: var(--plan-path);
  stroke-width: 3;
  stroke-dasharray: 7 7;
  stroke-linecap: round;
}

.huxi-plan-slice__svg :deep(.plan-road) {
  stroke: var(--plan-road);
  stroke-width: 8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.huxi-plan-slice__svg :deep(.plan-river) {
  fill: var(--plan-water-fill);
  stroke: var(--plan-water-stroke);
  stroke-width: 2;
}
.huxi-plan-slice__svg :deep(.plan-fitness) { stroke: #d97254; stroke-width: 4; }
.huxi-plan-slice__svg :deep(.plan-mass), .huxi-plan-slice__svg :deep(.plan-bridge) {
  fill: var(--plan-building-fill);
  stroke: var(--plan-building-stroke);
  stroke-width: 2.4;
  stroke-linejoin: round;
}
.huxi-plan-slice__svg :deep(.plan-mass--track) { fill: rgba(178,93,70,.36); }
.huxi-plan-slice__svg :deep(.plan-mass--swim) { fill: var(--plan-water-fill); }
.huxi-plan-slice__svg :deep(.plan-mass--courts) { fill: var(--plan-park-fill); }
.huxi-plan-slice__svg :deep(.plan-mass--study) { opacity: .65; stroke-dasharray: 5 3; }

.plan-water {
  fill: var(--plan-water-fill);
  stroke: var(--plan-water-stroke);
  stroke-width: 3.5;
  stroke-linejoin: round;
  transition:
    fill 0.2s ease,
    stroke-width 0.2s ease;
}

.plan-water.is-active {
  fill: rgba(46, 125, 135, 0.56);
  stroke-width: 5.5;
}

.plan-track {
  fill: rgba(184, 59, 40, 0.16);
  stroke: rgba(184, 59, 40, 0.52);
  stroke-width: 3.5;
}

.plan-track.is-active {
  fill: rgba(184, 59, 40, 0.34);
  stroke: var(--plan-accent);
  stroke-width: 5.5;
}

.plan-track-inner {
  fill: rgba(74, 120, 86, 0.32);
  stroke: rgba(255, 255, 255, 0.45);
  stroke-width: 2;
}

.plan-fountain {
  fill: var(--plan-water-fill);
  stroke: var(--plan-water-stroke);
  stroke-width: 3;
}

.plan-fountain.is-active {
  fill: rgba(46, 125, 135, 0.54);
  stroke-width: 5;
}

.plan-fountain-core {
  fill: var(--plan-plinth-fill);
  stroke: var(--plan-water-stroke);
  stroke-width: 2;
}

.plan-building {
  fill: var(--plan-building-fill);
  stroke: var(--plan-building-stroke);
  stroke-width: 3;
  transition:
    fill 0.18s ease,
    stroke 0.18s ease,
    stroke-width 0.18s ease;
}

.plan-building--brick.is-selected,
.plan-building--brick.is-hovered {
  fill: rgba(184, 59, 40, 0.28);
  stroke: #b83b28;
  stroke-width: 5;
}

.plan-building--arts.is-selected,
.plan-building--arts.is-hovered {
  fill: rgba(148, 94, 20, 0.28);
  stroke: #945e14;
  stroke-width: 5;
}

.plan-building--park.is-selected,
.plan-building--park.is-hovered {
  fill: rgba(74, 120, 86, 0.3);
  stroke: #4a7856;
  stroke-width: 5;
}

.plan-building--water.is-selected,
.plan-building--water.is-hovered {
  fill: rgba(46, 125, 135, 0.34);
  stroke: #2e7d87;
  stroke-width: 5;
}

.plan-building.is-highlighted {
  stroke-width: 4.5;
}

.plan-label {
  fill: var(--plan-ink);
  font-size: 23px;
  font-weight: 600;
  paint-order: stroke;
  stroke: var(--plan-label-halo);
  stroke-width: 7px;
  stroke-linejoin: round;
  opacity: 0.84;
  pointer-events: none;
  transition: opacity 0.16s ease;
}

.plan-label--survey { font-size: 19px; font-weight: 500; }
.huxi-plan-slice__svg :deep(.plan-gate-roof) {
  stroke: var(--plan-building-stroke);
  stroke-width: .7;
  stroke-linejoin: round;
}

.plan-label.is-selected,
.plan-label.is-hovered {
  opacity: 1;
  font-weight: 700;
  fill: var(--plan-accent);
}

.plan-crosshair line {
  stroke: var(--plan-accent);
  stroke-width: 4;
  stroke-linecap: round;
}

.plan-crosshair__ring {
  fill: none;
  stroke: var(--plan-accent);
  stroke-width: 3.5;
}

.plan-crosshair__pulse {
  fill: var(--plan-accent);
  fill-opacity: 0.14;
  stroke: var(--plan-accent);
  stroke-width: 2.5;
  transform-box: fill-box;
  transform-origin: center;
  animation: plan-pulse 2.2s ease-out infinite;
}

@keyframes plan-pulse {
  0% {
    opacity: 0.85;
    transform: scale(0.75);
  }
  70% {
    opacity: 0.18;
    transform: scale(1.28);
  }
  100% {
    opacity: 0;
    transform: scale(1.38);
  }
}

.plan-compass-ring {
  stroke: var(--plan-plinth-stroke);
  stroke-width: 2.5;
  fill: none;
}

.plan-compass-arrow {
  fill: var(--plan-accent);
}

.plan-scale-line {
  stroke: var(--plan-plinth-stroke);
  stroke-width: 3;
}

.plan-meta-text {
  fill: var(--plan-muted);
  font-family: 'Spline Sans Mono', ui-monospace, SFMono-Regular, monospace;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.huxi-plan-slice__nodes {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.huxi-plan-node {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
}

.huxi-plan-node:disabled {
  cursor: not-allowed;
}

.huxi-plan-node__dot {
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: var(--node-spine, #b83b28);
  border: 2px solid var(--plan-node-ring);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.huxi-plan-node:hover .huxi-plan-node__dot,
.huxi-plan-node:focus-visible .huxi-plan-node__dot {
  transform: scale(1.32);
  box-shadow: 0 0 0 3px rgba(184, 59, 40, 0.24);
}

.huxi-plan-node.is-selected .huxi-plan-node__dot {
  transform: scale(1.38);
  background: var(--plan-accent);
  box-shadow: 0 0 0 3px rgba(184, 59, 40, 0.32);
}

.huxi-plan-node.is-highlighted .huxi-plan-node__dot {
  box-shadow: 0 0 0 3px rgba(240, 195, 109, 0.45);
}

.huxi-plan-node:focus-visible {
  outline: 2px solid var(--plan-accent);
  outline-offset: 1px;
}

.huxi-plan-slice__footer {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 8px 12px;
  border-top: 1px solid var(--plan-border);
  font-size: 12px;
  line-height: 1.45;
  min-height: 36px;
}

.huxi-plan-slice__swatch {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
  transform: translateY(-1px);
}

.huxi-plan-slice__name {
  font-weight: 700;
  color: var(--plan-ink);
  flex-shrink: 0;
}

.huxi-plan-slice__lore {
  color: var(--plan-muted);
}

@media (prefers-reduced-motion: reduce) {
  .plan-crosshair__pulse {
    animation: none;
    opacity: 0.45;
  }
  .huxi-plan-slice,
  .huxi-plan-slice__stage,
  .huxi-plan-node__dot,
  .plan-building,
  .plan-water,
  .plan-label {
    transition: none;
  }
}
</style>
