import { computed, ref, type ComputedRef, type Ref } from 'vue'

export type CampusMood = 'day' | 'twilight'

const STORAGE_KEY = 'cqu-campus-mood'

function readStoredMood(): CampusMood {
  try {
    if (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(STORAGE_KEY) === 'twilight'
    ) {
      return 'twilight'
    }
  } catch {
    // Ignore storage errors in restricted or private browsing contexts.
  }
  return 'day'
}

function applyMoodToDocument(mood: CampusMood): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.campusMood = mood
  }
}

function getBeijingHour(timestamp = Date.now()): number {
  return (new Date(timestamp).getUTCHours() + 8) % 24
}

export const campusMood: Ref<CampusMood> = ref<CampusMood>(readStoredMood())

const clockTick = ref<number>(Date.now())

export const isBeijingEvening: ComputedRef<boolean> = computed(() => {
  const hour = getBeijingHour(clockTick.value)
  return hour >= 18 || hour < 6
})

export function initCampusMood(): CampusMood {
  clockTick.value = Date.now()
  const mood = readStoredMood()
  campusMood.value = mood
  applyMoodToDocument(mood)
  return mood
}

export function setCampusMood(mood: CampusMood): void {
  campusMood.value = mood
  applyMoodToDocument(mood)
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, mood)
    }
  } catch {
    // Ignore storage write errors.
  }
}

export function toggleCampusMood(): CampusMood {
  const next: CampusMood = campusMood.value === 'twilight' ? 'day' : 'twilight'
  setCampusMood(next)
  return next
}
