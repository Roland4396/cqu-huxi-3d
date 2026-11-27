import { landmarks, projectHuxiArt } from './huxi-layout'

export interface CampusActivityMarker {
  id: string
  name: string
  landmark: string
  count: number
  ongoing_count: number
}

export interface CampusMarkerBinding {
  element: HTMLElement
  landmark: string
}

// Annotation heights above the miniature's ground/roofs, not real elevations.
const height: Partial<Record<keyof typeof landmarks, number>> = {
  library: 1.7, eastGate: 0.9, information: 1.06, teaching: 0.84,
  firstLab: 0.8, secondLab: 0.8, art: 0.76, humanities: 0.74,
  administration: 0.78, studentCenter: 0.86, sports: 0.9,
  science: 0.86, engineeringLab: 1.12, energyBuilding: 1.0,
  collegeComplex: 0.62, songTrack: 0.24, swimPool: 0.34,
  swTrack: 0.24, secondTennis: 0.6,
  songyuan: 0.78, zhuyuan: 0.78, meiyuan: 0.78, lanyuan: 0.78, heyuan: 0.78,
  northGate: 0.48, westGate: 0.44,
}

export function campusMarkerAnchor(landmark: string) {
  if (!Object.prototype.hasOwnProperty.call(landmarks, landmark)) return null
  const point = landmarks[landmark as keyof typeof landmarks]
  return { ...point, y: height[landmark as keyof typeof landmarks] ?? 0.2 }
}

// Shared by the canvas and SVG projectors: ownership follows the keyed pin.
const lastPosition = new WeakMap<HTMLElement, { x: number; y: number; inFrame?: boolean }>()

export function positionCampusMarker(element: HTMLElement, x: number, y: number, width: number, height: number, inDepth = true) {
  const inFrame = inDepth && x >= 16 && x <= width - 16 && y >= 36 && y <= height - 78
  let last = lastPosition.get(element)
  if (!last) {
    last = { x: Infinity, y: Infinity }
    lastPosition.set(element, last)
  }
  if (Math.abs(x - last.x) >= 0.25) {
    element.style.setProperty('--marker-x', `${x}px`)
    last.x = x
  }
  if (Math.abs(y - last.y) >= 0.25) {
    element.style.setProperty('--marker-y', `${y}px`)
    last.y = y
  }
  if (inFrame !== last.inFrame) {
    element.style.visibility = inFrame ? 'visible' : 'hidden'
    element.dataset.inFrame = String(inFrame)
    last.inFrame = inFrame
  }
}

export function positionFallbackMarkers(bindings: CampusMarkerBinding[], width: number, height: number) {
  // SVG uses viewBox="0 0 600 380" with xMidYMid meet, including letterboxing.
  const scale = Math.min(width / 600, height / 380)
  for (const { element, landmark } of bindings) {
    const anchor = campusMarkerAnchor(landmark)
    if (!anchor) { positionCampusMarker(element, 0, 0, width, height, false); continue }
    const p = projectHuxiArt(anchor.x, anchor.y, anchor.z)
    positionCampusMarker(element, (width - 600 * scale) / 2 + p.x * scale,
      (height - 380 * scale) / 2 + p.y * scale, width, height)
  }
}
