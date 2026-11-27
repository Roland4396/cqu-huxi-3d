import { createStaticVNode } from 'vue'
import { eastPool, gateBlocks, gateIds, gateRing, eastScreens } from './huxi-gate-survey'
import { massPlans, gatePlans, contourPath } from './huxi-mass-plan'
import {
  landmarks,
  asWorld,
  perimeterPixels,
  huxiRiverPixels,
  fitnessTrailPixels,
  bridgePixels,
  mapPoint,
  lakePixels,
  jinLakePixels,
  roadPixels,
  parkPixels,
  gardenPathPixels,
  projectHuxiArt,
} from './huxi-layout'
import { distanceToFootprint, insidePolygon, distanceToLine } from './huxi-clearance'

// Lightweight, original vector counterpart. Always available before WebGL or after loss.
const point = (x: number, y: number, z: number) => {
  const p = projectHuxiArt(x, y, z)
  return `${p.x.toFixed(2)},${p.y.toFixed(2)}`
}
const poly = (points: number[][]) => points.map(([x, y, z]) => point(x, y, z)).join(' ')
const blocks = [
  {
    x: landmarks.library.x,
    z: landmarks.library.z + 0.17,
    w: 1.15,
    d: 0.32,
    h: 1.6,
    paint: 'library',
  },
  {
    x: landmarks.library.x + 0.46,
    z: landmarks.library.z - 0.15,
    w: 0.78,
    d: 0.3,
    h: 0.61,
    paint: 'brick',
  },
  {
    x: landmarks.art.x,
    z: landmarks.art.z,
    w: 0.83,
    d: 0.7,
    h: 0.43,
    paint: 'art',
  },
  {
    x: landmarks.teaching.x,
    z: landmarks.teaching.z,
    w: 2.05,
    d: 0.65,
    h: 0.53,
    paint: 'cream',
  },
  {
    x: landmarks.firstLab.x,
    z: landmarks.firstLab.z,
    w: 0.69,
    d: 1.02,
    h: 0.56,
    paint: 'cream',
  },
  {
    x: landmarks.information.x,
    z: landmarks.information.z,
    w: 1.25,
    d: 0.75,
    h: 0.71,
    paint: 'stone',
  },
  {
    x: landmarks.administration.x,
    z: landmarks.administration.z,
    w: 0.91,
    d: 0.75,
    h: 0.56,
    paint: 'stone',
  },
  {
    x: landmarks.sports.x,
    z: landmarks.sports.z,
    w: 1.35,
    d: 0.98,
    h: 0.72,
    paint: 'sports',
  },
  {
    ...landmarks.secondLab,
    w: 0.93,
    d: 1.02,
    h: 0.52,
    paint: 'cream',
  },
  {
    ...landmarks.humanities,
    w: 1.1,
    d: 0.65,
    h: 0.51,
    paint: 'cream',
  },
]

const courts = Array.from({ length: 15 }, (_, i) => ({
  x: landmarks.courts.x - 0.62 + (i % 5) * 0.225,
  z: landmarks.courts.z - 0.79 + Math.floor(i / 5) * 0.375,
  w: 0.195,
  d: 0.31,
}))
const mapPoly = (points: number[][], y = 0) => poly(asWorld(points).map(([x, z]) => [x, y, z]))
const ovalPoints = Array.from({ length: 40 }, (_, i) => [
  landmarks.track.x + Math.cos((i * Math.PI) / 20) * 0.5,
  0.05,
  landmarks.track.z + Math.sin((i * Math.PI) / 20) * 0.83,
])
const face = (
  b: { x: number; z: number; w: number; d: number; h: number },
  side: 'top' | 'front' | 'side',
) => {
  const x = b.x - b.w / 2,
    X = b.x + b.w / 2,
    z = b.z - b.d / 2,
    Z = b.z + b.d / 2,
    h = b.h
  return poly(
    side === 'top'
      ? [
          [x, h, z],
          [X, h, z],
          [X, h, Z],
          [x, h, Z],
        ]
      : side === 'front'
        ? [
            [x, 0, z],
            [X, 0, z],
            [X, h, z],
            [x, h, z],
          ]
        : [
            [X, 0, z],
            [X, 0, Z],
            [X, h, Z],
            [X, h, z],
          ],
  )
}
// Sparse park clusters, not decorative rows cutting across buildings. The SVG
// has its own simplified masses, so reserve their whole footprint as well.
const treeCandidates = [
  [-3.8, -0.3],
  [-3.15, -0.25],
  [-2.7, -0.65],
  [-2.3, -0.1],
  [-4.3, 0.1],
  [-3.6, 0.35],
  [-3.75, 2.4],
  [-2.8, 2.08],
  [-2.3, 3.45],
  [-0.23, 3.45],
  [0.3, 2.05],
  [4.1, 0.05],
  [4.25, 0.6],
]
const treeRadius = 0.23
const reserves = blocks.map((b) => ({
  name: 'svg-building',
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
}))
reserves.push(
  ...[...massPlans, ...gatePlans.map(g => ({ rings:g.roofs.map(r => r.ring) }))].map(({ rings }) => {
    const pts = rings.flat().map(mapPoint)
    return {
      name: 'compound',
      minX: Math.min(...pts.map((p) => p.x)),
      maxX: Math.max(...pts.map((p) => p.x)),
      minZ: Math.min(...pts.map((p) => p.z)),
      maxZ: Math.max(...pts.map((p) => p.z)),
    }
  }),
)
const shores = [lakePixels, jinLakePixels, huxiRiverPixels].map(asWorld)
const trees = treeCandidates.filter(
  ([x, z]) =>
    reserves.every((b) => distanceToFootprint(x, z, b) >= treeRadius + 0.08) &&
    shores.every((p) => !insidePolygon(x, z, p) && distanceToLine(x, z, p, true) >= treeRadius + 0.06),
)

// Only module-owned numeric geometry and palette tokens enter this fragment.
// Cache markup, never a mounted VNode (which would retain the first route’s DOM).
function draw() {
  const svg: string[] = []
  function polygon(points: string, fill: string, stroke?: string, width?: number, round = false) {
    svg.push(
      `<polygon points="${points}" fill="var(--art-${fill})"` +
        (stroke ? ` stroke="var(--art-${stroke})" stroke-width="${width}"` : '') +
        (round ? ' stroke-linejoin="round"' : '') +
        '/>',
    )
  }
  function line(points: string, stroke: string, width: number) {
    svg.push(
      `<polyline points="${points}" fill="none" stroke="var(--art-${stroke})" stroke-width="${width}"/>`,
    )
  }
  svg.push(
    '<g><ellipse cx="303" cy="226" rx="176" ry="63" fill="var(--art-shadow)" opacity="var(--art-shadow-opacity)"/>',
  )
  polygon(mapPoly(perimeterPixels, -0.4), 'base-fill', 'base-stroke', 2.2)
  polygon(mapPoly(perimeterPixels), 'ground-fill', 'ground-stroke', 2, true)
  const pathD = (points: string, closed = false) => 'M' + points.split(' ').join('L') + (closed ? 'Z' : '')
  for (const [patches, fill] of [
    [parkPixels.slice(0, 1), 'park-primary'],
    [parkPixels.slice(1), 'park-secondary'],
  ] as const)
    svg.push(
      `<path d="${patches.map((p) => pathD(mapPoly(p, 0.015), true)).join('')}" fill="var(--art-${fill})"/>`,
    )
  for (const [lines, stroke, width] of [
    [gardenPathPixels, 'path-stroke', 1.7],
    [roadPixels, 'road-stroke', 4],
  ] as const)
    svg.push(
      `<path d="${lines.map((p) => pathD(mapPoly(p, 0.02))).join('')}" fill="none" stroke="var(--art-${stroke})" stroke-width="${width}"/>`,
    )
  for (const lake of [lakePixels, jinLakePixels])
    polygon(mapPoly(lake, 0.04), 'lake-fill', 'lake-stroke', 3, true)
  polygon(mapPoly(huxiRiverPixels, 0.04), 'lake-fill', 'lake-stroke', 0.65, true)
  svg.push(
    `<polyline fill="none" stroke="#d97254" stroke-width="1.3" points="${mapPoly(fitnessTrailPixels, 0.05)}"/>`,
  )
  for (const [px, py, width, length, angle] of bridgePixels) {
    const a = (angle * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a)
    const ends = [-1, 1].map((t) => [px + (t * length * c) / 2, py + (t * length * s) / 2])
    line(mapPoly(ends, 0.11), 'path-stroke', width * 0.18)
  }
  polygon(poly(ovalPoints), 'track-fill', 'track-stroke', 5)
  let pitches = '',
    markings = ''
  for (const { x, z, w, d } of courts) {
    const l = x - w / 2,
      r = x + w / 2,
      n = z - d / 2,
      s = z + d / 2
    pitches += pathD(
      poly([
        [l, 0.03, n],
        [r, 0.03, n],
        [r, 0.03, s],
        [l, 0.03, s],
      ]),
      true,
    )
    markings += pathD(
      poly([
        [l, 0.031, z],
        [r, 0.031, z],
      ]),
    )
  }
  svg.push(`<path d="${pitches}" fill="var(--art-court-fill)" stroke="var(--art-court-stroke)" stroke-width=".5"/>
    <path d="${markings}" fill="none" stroke="var(--art-court-stroke)" stroke-width=".5"/>`)
  // Reorder only non-overlapping silhouettes within each painter layer. This
  // keeps all occlusion relationships, while equal inks become ONE SVG path.
  type Bounds = { l: number; r: number; t: number; b: number }
  type Painter = { depth: number; bounds: Bounds; inks?: Map<string, string>; draw?: () => void }
  const painters: Painter[] = []
  const bounds = (points: { x: number; y: number }[], h: number): Bounds => ({
    l: Math.min(...points.map((p) => p.x)),
    r: Math.max(...points.map((p) => p.x)),
    t: Math.min(...points.map((p) => p.y)) - 26 * h,
    b: Math.max(...points.map((p) => p.y)),
  })
  const overlaps = (a: Bounds, b: Bounds) => a.l <= b.r && a.r >= b.l && a.t <= b.b && a.b >= b.t
  const depth = (x: number, z: number) => 0.34 * x - 0.49 * z
  for (const { kind, x: px, y: py, h, fill, rings } of massPlans) {
    const { x, z } = mapPoint([px, py])
    const bbox = bounds(
      rings.flat().map((p) => {
        const q = mapPoint(p)
        return projectHuxiArt(q.x, 0, q.z)
      }),
      h,
    )
    const top: string[] = [],
      sides: string[] = [],
      fronts: string[] = []
    for (const ring of rings) {
      const pts = ring.map(mapPoint)
      const at = (p: (typeof pts)[number], height: number): [number, number] => {
        const q = projectHuxiArt(p.x, height, p.z)
        return [q.x, q.y]
      }
      top.push(contourPath(pts.map((p) => at(p, h))))
      if (h <= 0.1) continue
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i],
          q = pts[(i + 1) % pts.length],
          dx = q.x - p.x,
          dz = q.z - p.z
        if (0.34 * dz + 0.49 * dx <= 0) continue
        ;(dx > dz ? fronts : sides).push(contourPath([at(p, 0), at(q, 0), at(q, h), at(p, h)]))
      }
    }
    const material = kind === 'theater' ? 'brick' : kind === 'engineering' ? 'stone' : 'cream'
    const inks = new Map<string, string>()
    if (fronts.length) inks.set(`var(--art-block-${material})`, fronts.join(''))
    if (sides.length) inks.set(`var(--art-block-${material}-side)`, sides.join(''))
    inks.set(fill, top.join(''))
    painters.push({ depth: depth(x, z), bounds: bbox, inks })
  }
  // Add gates to the same depth-sorted painter as adjacent buildings, rather
  // than drawing every gate on top of the completed campus.
  for (const id of gateIds) {
    const solids = [...gateBlocks[id]]
    if (id === 'eastGate') {
      solids.push(...eastScreens, eastPool)
    }
    if (id === 'historicGate') for (const b of gateBlocks[id])
      solids.push({...b,w:b.w+.041,d:b.d+.041,bottom:.067,top:.125,ink:0x636763},
        {...b,w:b.w+.018,d:b.d+.018,bottom:b.top,top:b.top+.056,ink:0xa09f93})
    // Separate the closed stone courses, gallery glazing and open lintel
    // holes at their actual elevations (the generic mass painter starts at 0).
    for(const b of solids) {
      const pts=gateRing(id,b).map(mapPoint)
      const ringAt=(height:number) => pts.map((p,i):[number,number] => {
        const q=projectHuxiArt(p.x,height+(i<2?-1:1)*(b.rake?.dy ?? 0)/2,p.z)
        return [q.x,q.y]
      })
      const lo=ringAt(b.bottom), hi=ringAt(b.top),
        ink=b.material==='glassDim' ? '#526977' : '#'+b.ink.toString(16).padStart(6,'0')
      painters.push({
        depth:pts.reduce((d,p)=>d+depth(p.x,p.z),0)/4 + b.top*.51,
        bounds:bounds(pts.map(p=>projectHuxiArt(p.x,0,p.z)),b.top+(b.rake?.dy??0)/2),
        draw:()=>{
          let walls=''
          for(let i=0;i<4;i++) {
            const j=(i+1)%4
            if(.34*(pts[j].z-pts[i].z)+.49*(pts[j].x-pts[i].x)>0)
              walls+=contourPath([lo[i],lo[j],hi[j],hi[i]])
          }
          svg.push(`<g data-gate="${id}"><path d="${walls}" fill="color-mix(in srgb,${ink} 75%,var(--art-block-cream-side))"/><path d="${contourPath(hi)}" fill="color-mix(in srgb,${ink} 72%,var(--art-building-top))"/></g>`)
        },
      })
    }
  }
  blocks.forEach((b, i) =>
    painters.push({
      depth: depth(b.x, b.z),
      bounds: bounds(
        [-1, 1].flatMap((s) =>
          [-1, 1].map((t) => projectHuxiArt(b.x + (s * b.w) / 2, 0, b.z + (t * b.d) / 2)),
        ),
        b.h,
      ),
      draw: () => {
        polygon(face(b, 'front'), `block-${b.paint}`)
        polygon(face(b, 'side'), `block-${b.paint}-side`)
        polygon(face(b, 'top'), i === 0 ? 'library-top' : 'building-top')
        const fins = i === 0 ? 22 : i > 2 ? 6 : 0
        let lines = ''
        for (let n = 1; n <= fins; n++) {
          const x = b.x - b.w / 2 + (n * b.w) / (fins + 1),
            z = b.z - b.d / 2 - 0.01
          const d = `M${point(x, i ? 0.18 : 0.16, z)}L${point(x, b.h - (i ? 0.13 : 0.12), z)}`
          lines += d
        }
        if (lines)
          svg.push(
            `<path d="${lines}" stroke="var(--art-${i ? 'window-stroke' : 'library-fins'})" stroke-width="${i ? 2 : 1.2}"/>`,
          )
      },
    }),
  )
  const layers: Painter[][] = []
  for (const p of painters.sort((a, b) => a.depth - b.depth)) {
    let layer = 0
    for (let i = layers.length - 1; i >= 0; i--)
      if (layers[i].some((q) => overlaps(p.bounds, q.bounds))) {
        layer = i + 1
        break
      }
    ;(layers[layer] ??= []).push(p)
  }
  for (const layer of layers) {
    const ink = new Map<string, string[]>()
    // Each individual shape's facade precedes its roof. Emit these separately
    // even when a colour is shared by buildings in this disjoint layer.
    for (const roof of [false, true]) {
      ink.clear()
      for (const p of layer)
        if (p.inks)
          for (const [fill, d] of p.inks) {
            if (fill.startsWith('#') !== roof) continue
            const paths = ink.get(fill) ?? []
            paths.push(d)
            ink.set(fill, paths)
          }
      for (const [fill, paths] of ink)
        svg.push(`<path fill="${fill}" d="${paths.join('')}" fill-rule="evenodd"/>`)
    }
    for (const p of layer) p.draw?.()
  }
  trees.forEach(([x, z], i) =>
    svg.push(`<g transform="translate(${point(x, 0.14, z)})">
    <ellipse cy="3" rx="7" ry="3" fill="var(--art-tree-shadow)" opacity=".25"/>
    <path d="M0 2V-9" stroke="var(--art-tree-trunk)" stroke-width="1.5"/>
    <ellipse cy="-11" rx="5.5" ry="7" fill="var(--art-canopy-${i % 3})"/></g>`),
  )
  svg.push(`<text transform="translate(${point(landmarks.eastGate.x,.91,landmarks.eastGate.z)})" fill="var(--art-east-label-fill)" stroke="var(--art-east-label-stroke)" stroke-width="2.5" paint-order="stroke" text-anchor="middle" font-size="8">东大门</text>
    <text x="300" y="309" fill="var(--art-caption-fill)" font-size="8" letter-spacing="3" text-anchor="middle">HUXI · CAMPUS MINIATURE</text></g>`)
  return svg.join('')
}

const drawing = draw()
export const HuxiDrawing = () => createStaticVNode(drawing, 1)
