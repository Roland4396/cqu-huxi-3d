import {
  compounds,
  courtMatrix,
  dorm,
  drawing,
  ellipse,
  lintelGate,
  rectangle,
  runningTrack,
  type ZoneKit,
} from './huxi-zone-kit'

/** North residential belt. All roofs, dormers, arcades and shopfronts share
 * unit primitives; only ponds and track paint have special plan geometry. */
export function buildNorth(k: ZoneKit) {
  const { part, m } = k,
    { wall, roof, paint, facade } = drawing(k)
  compounds(
    k,
    [
      'song',
      'songGrey',
      'zhu',
      'mei',
      'college',
      'shops',
      'gate',
      'hospital',
      'canteen1',
      'canteen2',
      'swim',
      'track',
      'courts',
    ],
    ([kind, , py], w, d, h) => {
      switch (kind) {
        case 'song':
        case 'songGrey':
        case 'zhu':
        case 'mei':
          dorm(k, kind, w, d, h)
          break
        case 'gate':
          lintelGate(k, w, d, h, true)
          break
        case 'track':
          runningTrack(k, w, d)
          break
        case 'courts': {
          const bamboo = py < 400
          const [nx, nz] = bamboo ? [2, 1] : [3, 3]
          courtMatrix(k, w, d, nx, nz, bamboo)
          break
        }
        case 'shops':
        case 'hospital':
          facade(0, 0, w, d, h - 0.07, kind === 'shops' ? 0xdfc88e : 0xe3dfd0, 2)
          wall(0, h - 0.006, 0, w + 0.012, 0.025, d + 0.02, 0xb5ad9e)
          if (kind === 'shops') wall(0, 0.15, -d * 0.49, w, 0.016, 0.05, 0xdbcbaa)
          break
        case 'college':
          // Five south-facing fingers and the north circulation spine.
          wall(0, 0.21, -d * 0.41, w, 0.32, 0.12, 0xd6b074)
          for (let i = 0; i < 5; i++) {
            const x = (i - 2) * w * 0.218,
              length = d * (i === 2 ? 0.89 : 1)
            wall(x, 0.207, 0, 0.186, 0.34, length, 0xd6b074)
            for (let f = 0; f < 4; f++) {
              part('cube', m.glassDim, x, 0.112 + f * 0.073, 0, 0.189, 0.046, length * 0.86)
              wall(x, 0.087 + f * 0.073, 0, 0.224, 0.018, length, 0xe5e0d5)
            }
            wall(x, 0.22, length * 0.36, 0.194, 0.35, 0.068, 0x2b3036)
            part('cube', m.labLit, x, 0.218, length * 0.36, 0.198, 0.296, 0.033)
            roof(x, 0.404, 0, length + 0.026, 0.074, 0.233, 0x6eb8d8, Math.PI / 2)
          }
          break
        case 'canteen1': {
          // Two folded spans; the east one wraps an open rectangular light court.
          const left = -w * 0.25
          facade(left, 0, w * 0.47, d, 0.26, 0xe0d8ca, 2, 0.05, m.dormLit)
          roof(left, 0.34, 0, d + 0.022, 0.14, w * 0.49, 0xd8cfc2, Math.PI / 2)
          for (const x of [w * 0.064, w * 0.422]) {
            wall(x, 0.18, 0, w * 0.14, 0.26, d, 0xe0d8ca)
            roof(x, 0.338, 0, d, 0.12, w * 0.17, 0xd8cfc2, Math.PI / 2)
          }
          for (const z of [-d * 0.39, d * 0.39]) {
            facade(w * 0.25, z, w * 0.29, d * 0.21, 0.25, 0xe0d8ca, 2, 0.05, m.dormLit)
            roof(w * 0.25, 0.316, z, w * 0.34, 0.065, d * 0.23, 0xd8cfc2)
          }
          for (const [x, z] of [
            [-0.1, -0.21],
            [0.09, 0.19],
          ]) {
            wall(x, 0.38, z, 0.061, 0.28, 0.075, 0xe4dfd3, -0.12)
            wall(x + 0.016, 0.504, z, 0.063, 0.028, 0.09, 0xb7b8b1)
          }
          k.water(ellipse(0.081, 0.163), 0.666, -0.1, 0.071, 0x4cabc1)
          break
        }
        case 'canteen2':
          facade(0, 0, w, d, 0.245, 0xd0d1cc, 3, 0.05, m.dormLit)
          roof(0, 0.324, 0, w + 0.025, 0.041, d + 0.03, 0x3b4046)
          for (let i = 0; i < 5; i++) {
            wall((i - 2) * w * 0.215, 0.18, d * 0.56, 0.025, 0.27, 0.031, 0xd0d1cc)
            wall((i - 2) * w * 0.215, 0.309, d * 0.51, 0.025, 0.022, d * 0.24, 0xd0d1cc)
          }
          break
        case 'swim':
          paint(0, 0, w, d, 0xe4d8bc, 0.055)
          for (const x of [-0.085, 0.18]) {
            k.water(rectangle(0.218, d * 0.89), x, 0, 0.065, 0x34ace0)
            for (let lane = 1; lane < 6; lane++)
              part(
                'cube',
                m.shell,
                x - 0.109 + (lane * 0.218) / 6,
                0.072,
                0,
                0.004,
                0.006,
                d * 0.85,
                0,
                undefined,
                false,
              )
          }
          wall(-0.33, 0.105, 0, 0.145, 0.13, d, 0xe0dacf)
          wall(-0.33, 0.178, 0, 0.158, 0.024, d + 0.012, 0xf4f2e7)
          break
      }
    },
    (mass) => mass[2] < 650,
  )
}
