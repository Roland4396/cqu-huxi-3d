import * as THREE from 'three'

// Faceted, freestanding capitals on the pool curb. Counters go all the way
// through the metal, so the oblique elevation and the cast shadows read as type.
export function poolContours() {
  const bowl = '20 60 80 82 88 68 28 08 02'
  const hole = '23 25 36 56 65 63 52 32'
  const outlines: Record<string, string[]> = {
    C: ['20 60 81 72 52 32 23 25 36 56 77 68 28 08 02'],
    H: ['00 20 23 63 60 80 88 68 65 25 28 08'],
    O: [bowl, hole],
    N: ['00 20 26 60 80 88 68 62 28 08'],
    G: ['20 60 81 84 44 43 63 62 32 23 25 36 56 77 68 28 08 02'],
    Q: [bowl, hole, '53 73 90 70'],
    I: ['20 60 61 51 57 67 68 28 27 37 31 21'],
    U: ['20 60 82 88 68 62 52 32 22 28 08 02'],
    V: ['30 50 88 68 42 28 08'],
    E: ['00 80 82 22 23 63 65 25 26 86 88 08'],
    R: ['00 20 23 43 60 80 55 75 87 68 08', '25 26 56 66 55'],
    S: ['10 60 82 85 25 26 76 68 28 06 03 63 62 32 12'],
    T: ['30 50 56 86 88 08 06 36'],
    Y: ['30 50 54 88 68 44 28 08 34'],
  }
  const shapes: THREE.Shape[] = []
  let x = 0
  for (const char of 'CHONGQING UNIVERSITY') {
    if (char === ' ') {
      x += 5
      continue
    }
    const rings = outlines[char].map((loop) =>
      loop.split(' ').map((p) => new THREE.Vector2(x + Number(p[0]), Number(p[1]))),
    )
    const shape = new THREE.Shape(rings[0])
    if (['O', 'Q', 'R'].includes(char)) shape.holes.push(new THREE.Path(rings[1]))
    shapes.push(shape)
    if (char === 'Q') shapes.push(new THREE.Shape(rings[2]))
    x += 10
  }
  return { shapes, width: x - 2, height: 8 }
}

// Position in the east gate's frame; the water shader projects this same
// sculpture onto the mirror pool, without a second pass or render target.
export const poolType = { u: -1.242, v: 0.105, base: 0.103, width: 0.88, height: 0.053, depth: 0.012 }
export function poolLetters() {
  const { shapes, width, height } = poolContours()
  return new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false }).scale(
    poolType.width / width,
    poolType.height / height,
    poolType.depth,
  )
}
