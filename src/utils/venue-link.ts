// `?venue=<landmark>` opens the exhibit on one landmark. The parameter follows
// the selection, so the address bar can be shared at any time; other
// parameters (`?style=`) are left as they are.
import { getVenueMeta, type HuxiVenueMeta } from '@/components/visual/huxi-venues'

const PARAM = 'venue'

/** The landmark named in the current address, if it is a known one. */
export function readLinkedVenue(): HuxiVenueMeta | null {
  if (typeof window === 'undefined') return null
  // Accepts landmark keys (`library`) and venue ids (`huxi-library`).
  return getVenueMeta(new URLSearchParams(window.location.search).get(PARAM)?.trim())
}

/** The current address with `?venue=` set to `landmark`, or removed for null. */
export function venueLink(landmark: string | null): string {
  const url = new URL(window.location.href)
  if (landmark) url.searchParams.set(PARAM, landmark)
  else url.searchParams.delete(PARAM)
  return url.href
}

export function syncVenueParam(landmark: string | null) {
  if (typeof window === 'undefined') return
  try {
    const href = venueLink(landmark)
    if (href !== window.location.href) {
      window.history.replaceState(window.history.state, '', href)
    }
  } catch {}
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {}
  // Plain-http previews and browsers without the async clipboard.
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
  document.body.appendChild(area)
  area.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {}
  area.remove()
  return copied
}
