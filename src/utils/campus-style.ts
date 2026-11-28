import { ref } from 'vue'

export type CampusStyleId =
  | 'maquette'
  | 'lego'
  | 'shanshui'
  | 'anime'
  | 'papercut'
  | 'holo'
  | 'autumn'
  | 'snow'

export interface CampusStyleMeta {
  id: CampusStyleId
  index: number
  label: string
  short: string
  en: string
  accent: string
  badge: string
  seal?: string
}

export const CAMPUS_STYLES: readonly CampusStyleMeta[] = [
  {
    id: 'maquette',
    index: 0,
    label: '建筑沙盘',
    short: '沙盘',
    en: 'ARCHITECTURAL MAQUETTE',
    accent: '#A63426',
    badge: '1:2500 MAQUETTE',
  },
  {
    id: 'lego',
    index: 1,
    label: '乐高积木',
    short: '乐高',
    en: 'LEGO ARCHITECTURE MOC',
    accent: '#D01012',
    badge: 'BRICK EDITION',
  },
  {
    id: 'shanshui',
    index: 2,
    label: '青绿山水',
    short: '青绿',
    en: 'SONG DYNASTY INK SCROLL',
    accent: '#236B6E',
    badge: '巴渝青绿卷',
    seal: '虎溪',
  },
  {
    id: 'anime',
    index: 3,
    label: '动漫手绘',
    short: '动漫',
    en: 'CEL-SHADED ANIME DIORAMA',
    accent: '#3B74C4',
    badge: 'CEL DIORAMA',
  },
  {
    id: 'papercut',
    index: 4,
    label: '纸雕夜灯',
    short: '纸雕',
    en: 'OMOSHIRO PAPER-CUT LIGHTBOX',
    accent: '#B56B3D',
    badge: 'PAPER LIGHTBOX',
  },
  {
    id: 'holo',
    index: 5,
    label: '赛博全息',
    short: '全息',
    en: 'HOLOGRAPHIC CAD WAR-ROOM',
    accent: '#0EB8D4',
    badge: 'LIDAR SCAN HUD',
  },
  {
    id: 'autumn',
    index: 6,
    label: '金秋银杏',
    short: '金秋',
    en: 'GOLDEN GINKGO SEASON',
    accent: '#CC8A1A',
    badge: '金秋 · 小白观光车',
  },
  {
    id: 'snow',
    index: 7,
    label: '冬日初雪',
    short: '初雪',
    en: 'FIRST SNOW GLOBE',
    accent: '#4A7BB0',
    badge: '初雪 · 小白观光车',
  },
] as const

const STORAGE_KEY = 'huxi-campus-style-v1'
const STYLE_MAP = Object.fromEntries(CAMPUS_STYLES.map((s) => [s.id, s])) as Record<
  CampusStyleId,
  CampusStyleMeta
>

export function isCampusStyle(value: string | null | undefined): value is CampusStyleId {
  return !!value && Object.prototype.hasOwnProperty.call(STYLE_MAP, value)
}

export function getCampusStyleMeta(id: CampusStyleId): CampusStyleMeta {
  return STYLE_MAP[id] || STYLE_MAP.maquette
}

export const campusStyle = ref<CampusStyleId>('maquette')

function syncDocumentStyle(id: CampusStyleId, updateUrl: boolean) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.campusStyle = id
  }
  if (updateUrl && typeof window !== 'undefined') {
    try {
      const url = new URL(window.location.href)
      if (id === 'maquette') url.searchParams.delete('style')
      else url.searchParams.set('style', id)
      window.history.replaceState(window.history.state, '', url.toString())
    } catch {}
  }
}

export function initCampusStyle(): CampusStyleId {
  let resolved: CampusStyleId = 'maquette'
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('style')?.trim().toLowerCase()
    if (isCampusStyle(param)) {
      resolved = param
    } else {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (isCampusStyle(stored)) resolved = stored
      } catch {}
    }
  }
  campusStyle.value = resolved
  syncDocumentStyle(resolved, false)
  return resolved
}

export function setCampusStyle(id: CampusStyleId) {
  if (!isCampusStyle(id)) return
  campusStyle.value = id
  syncDocumentStyle(id, true)
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {}
}
