/** Plan-view clearance in model units; no physics engine or surveyed metres. */
export type Footprint = {
  name: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
export type Canopy = { x: number; z: number; radius: number }
export const TREE_CLEARANCE = 0.08

export function distanceToFootprint(x: number, z: number, b: Footprint) {
  return Math.hypot(
    Math.max(b.minX - x, 0, x - b.maxX),
    Math.max(b.minZ - z, 0, z - b.maxZ),
  )
}

export function distanceToSegment(
  x: number,
  z: number,
  a: number[],
  b: number[],
) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  const length2 = dx * dx + dz * dz
  const t = length2
    ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length2))
    : 0
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
}

export function insidePolygon(x: number, z: number, points: number[][]) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j]
    if (
      a[1] > z !== b[1] > z &&
      x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside
  }
  return inside
}

export function distanceToLine(
  x: number,
  z: number,
  points: number[][],
  closed = false,
) {
  let distance = Infinity
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++)
    distance = Math.min(
      distance,
      distanceToSegment(x, z, points[i], points[(i + 1) % points.length]),
    )
  return distance
}

export function canopyRadius(size: number) {
  // Include the offset secondary crown on larger trees, not only the trunk centre.
  return size > 0.25
    ? Math.max(size, Math.hypot(size * 0.35, 0.05) + size * 0.8)
    : size
}

/** Immutable broad phase for a traced line. Most canopy candidates never need
 * a projection onto any of its segments (a road can have 100 short chords). */
export function lineClearance(points: number[][], closed = false) {
  const segments = points.slice(0, closed ? points.length : -1).map(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length],
      dx = u - x,
      dz = v - z
    return {
      x,
      z,
      dx,
      dz,
      length2: dx * dx + dz * dz,
      minX: Math.min(x, u),
      minZ: Math.min(z, v),
      maxX: Math.max(x, u),
      maxZ: Math.max(z, v),
    }
  })
  return (x: number, z: number, pad: number) =>
    segments.some((s) => {
      if (x < s.minX - pad || x > s.maxX + pad || z < s.minZ - pad || z > s.maxZ + pad) return false
      const u = x - s.x,
        v = z - s.z
      const t = s.length2 ? Math.min(1, Math.max(0, (u * s.dx + v * s.dz) / s.length2)) : 0
      return (u - t * s.dx) ** 2 + (v - t * s.dz) ** 2 < pad * pad
    })
}
