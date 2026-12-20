// Adaptive resolution for slow GPUs. The scene is fill-rate bound: on an
// integrated GPU at device pixel ratio 2, the heavier editions take 35–60 ms of
// GPU time per frame. While frames are rendered continuously, this measures
// the GPU time of each frame (EXT_disjoint_timer_query_webgl2, no stalls) and
// moves the pixel ratio in 0.25 steps between 1 and the device ratio (max 2).
// Each edition keeps its own ratio. Without the extension (Safari, Firefox)
// or on a ratio-1 screen nothing is measured and nothing changes.

const WINDOW = 20
const SLOW_MS = 24 // median above this: fewer pixels
const FAST_MS = 12 // median below this: more pixels (a step up costs ~1.4-1.6x)
const STEP = 0.25

export function createAdaptiveResolution(gl: WebGL2RenderingContext, maxRatio: () => number) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const caps = new Map<string, number>()
  const samples: number[] = []
  let key = ''
  let active: WebGLQuery | null = null
  let pending: WebGLQuery | null = null

  const enabled = () => !!ext && maxRatio() > 1

  function drop(query: WebGLQuery | null) {
    if (query) gl.deleteQuery(query)
  }

  /** Pixel ratio to render with for the current edition (never above the
   * device ratio, and never lowered below 1). */
  function ratio() {
    return Math.min(maxRatio(), Math.max(1, caps.get(key) ?? Infinity))
  }

  /** Switch to another edition; returns true when the ratio changes. */
  function setKey(next: string) {
    const before = ratio()
    key = next
    samples.length = 0
    return ratio() !== before
  }

  /** Call around the GPU work of a continuously rendered frame. */
  function begin() {
    if (!ext || active || pending || !enabled()) return false
    active = gl.createQuery()
    if (!active) return false
    gl.beginQuery(ext.TIME_ELAPSED_EXT, active)
    return true
  }

  function end() {
    if (!ext || !active) return
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    pending = active
    active = null
  }

  /** Reads a finished measurement; returns true when the ratio changes. */
  function poll() {
    if (!ext || !pending) return false
    if (!gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE)) return false
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT)
    const ms = Number(gl.getQueryParameter(pending, gl.QUERY_RESULT)) / 1e6
    drop(pending)
    pending = null
    if (disjoint || !Number.isFinite(ms)) return false
    samples.push(ms)
    if (samples.length < WINDOW) return false
    const median = [...samples].sort((a, b) => a - b)[WINDOW >> 1]
    samples.length = 0
    const current = ratio()
    let next = current
    if (median > SLOW_MS && current > 1) next = Math.max(1, current - STEP)
    else if (median < FAST_MS && current < maxRatio()) next = Math.min(maxRatio(), current + STEP)
    if (next === current) return false
    caps.set(key, next)
    return true
  }

  /** Forget measurements that no longer describe the next frames. */
  function reset() {
    samples.length = 0
  }

  function dispose() {
    if (ext && active) gl.endQuery(ext.TIME_ELAPSED_EXT)
    drop(active)
    drop(pending)
    active = pending = null
    samples.length = 0
  }

  return { ratio, setKey, begin, end, poll, reset, dispose }
}
