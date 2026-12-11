import * as THREE from 'three'
import type { CampusStyleId } from '@/utils/campus-style'
import type { CampusFocusSource } from './huxi-campus'

interface OutlinePreset {
  ink: string
  halo: string
  inkOpacity: number
  haloOpacity: number
  innerRimOpacity: number
  strokePx: number
  haloPx: number
  creaseOpacity: number
  occludedOpacity: number
  pulseAmp: number
}

interface StyleOutlineTheme {
  day: OutlinePreset
  twilight: OutlinePreset
  depthBias: number
}

const OUTLINE_THEMES: Record<CampusStyleId, StyleOutlineTheme> = {
  maquette: {
    depthBias: 0.0014,
    day: {
      ink: '#E8961E',
      halo: '#FFD36B',
      inkOpacity: 0.90,
      haloOpacity: 0.58,
      innerRimOpacity: 0.24,
      strokePx: 4.4,
      haloPx: 14.5,
      creaseOpacity: 0.42,
      occludedOpacity: 0.28,
      pulseAmp: 0.04,
    },
    twilight: {
      ink: '#FFD573',
      halo: '#FF9B2B',
      inkOpacity: 0.94,
      haloOpacity: 0.68,
      innerRimOpacity: 0.28,
      strokePx: 4.5,
      haloPx: 16.5,
      creaseOpacity: 0.36,
      occludedOpacity: 0.30,
      pulseAmp: 0.08,
    },
  },
  lego: {
    depthBias: 0.0024,
    day: {
      ink: '#1492F0',
      halo: '#62CEFF',
      inkOpacity: 0.92,
      haloOpacity: 0.58,
      innerRimOpacity: 0.24,
      strokePx: 4.5,
      haloPx: 14.5,
      creaseOpacity: 0.40,
      occludedOpacity: 0.28,
      pulseAmp: 0.04,
    },
    twilight: {
      ink: '#FFD654',
      halo: '#FF9C1A',
      inkOpacity: 0.94,
      haloOpacity: 0.66,
      innerRimOpacity: 0.28,
      strokePx: 4.5,
      haloPx: 16.5,
      creaseOpacity: 0.34,
      occludedOpacity: 0.30,
      pulseAmp: 0.08,
    },
  },
  shanshui: {
    depthBias: 0.0014,
    day: {
      ink: '#E23A28',
      halo: '#F5C758',
      inkOpacity: 0.90,
      haloOpacity: 0.60,
      innerRimOpacity: 0.22,
      strokePx: 4.5,
      haloPx: 15.0,
      creaseOpacity: 0.42,
      occludedOpacity: 0.26,
      pulseAmp: 0.04,
    },
    twilight: {
      ink: '#F5D67A',
      halo: '#64D4C0',
      inkOpacity: 0.93,
      haloOpacity: 0.64,
      innerRimOpacity: 0.26,
      strokePx: 4.5,
      haloPx: 16.5,
      creaseOpacity: 0.36,
      occludedOpacity: 0.28,
      pulseAmp: 0.07,
    },
  },
  anime: {
    depthBias: 0.0014,
    day: {
      ink: '#1E82FF',
      halo: '#94E4FF',
      inkOpacity: 0.93,
      haloOpacity: 0.64,
      innerRimOpacity: 0.28,
      strokePx: 4.7,
      haloPx: 15.5,
      creaseOpacity: 0.44,
      occludedOpacity: 0.28,
      pulseAmp: 0.05,
    },
    twilight: {
      ink: '#FFC27A',
      halo: '#FF628C',
      inkOpacity: 0.94,
      haloOpacity: 0.70,
      innerRimOpacity: 0.30,
      strokePx: 4.7,
      haloPx: 17.5,
      creaseOpacity: 0.38,
      occludedOpacity: 0.30,
      pulseAmp: 0.08,
    },
  },
  papercut: {
    depthBias: 0.0014,
    day: {
      ink: '#D45424',
      halo: '#FFD075',
      inkOpacity: 0.90,
      haloOpacity: 0.58,
      innerRimOpacity: 0.24,
      strokePx: 4.5,
      haloPx: 14.5,
      creaseOpacity: 0.42,
      occludedOpacity: 0.26,
      pulseAmp: 0.04,
    },
    twilight: {
      ink: '#FFF4C8',
      halo: '#FF7818',
      inkOpacity: 0.95,
      haloOpacity: 0.74,
      innerRimOpacity: 0.30,
      strokePx: 4.6,
      haloPx: 18.0,
      creaseOpacity: 0.36,
      occludedOpacity: 0.30,
      pulseAmp: 0.10,
    },
  },
  holo: {
    depthBias: 0.0018,
    day: {
      ink: '#8AFBFF',
      halo: '#00C8F5',
      inkOpacity: 0.96,
      haloOpacity: 0.74,
      innerRimOpacity: 0.28,
      strokePx: 4.2,
      haloPx: 18.0,
      creaseOpacity: 0.42,
      occludedOpacity: 0.34,
      pulseAmp: 0.12,
    },
    twilight: {
      ink: '#8AFBFF',
      halo: '#00C8F5',
      inkOpacity: 0.96,
      haloOpacity: 0.74,
      innerRimOpacity: 0.28,
      strokePx: 4.2,
      haloPx: 18.0,
      creaseOpacity: 0.42,
      occludedOpacity: 0.34,
      pulseAmp: 0.12,
    },
  },
  autumn: {
    depthBias: 0.0014,
    day: {
      ink: '#D63822',
      halo: '#FFD24C',
      inkOpacity: 0.90,
      haloOpacity: 0.60,
      innerRimOpacity: 0.24,
      strokePx: 4.5,
      haloPx: 15.0,
      creaseOpacity: 0.42,
      occludedOpacity: 0.26,
      pulseAmp: 0.04,
    },
    twilight: {
      ink: '#FFD966',
      halo: '#FF7A30',
      inkOpacity: 0.94,
      haloOpacity: 0.68,
      innerRimOpacity: 0.28,
      strokePx: 4.6,
      haloPx: 16.5,
      creaseOpacity: 0.36,
      occludedOpacity: 0.28,
      pulseAmp: 0.08,
    },
  },
  snow: {
    depthBias: 0.0014,
    day: {
      ink: '#1A75D2',
      halo: '#7CCFFF',
      inkOpacity: 0.92,
      haloOpacity: 0.62,
      innerRimOpacity: 0.26,
      strokePx: 4.5,
      haloPx: 15.0,
      creaseOpacity: 0.44,
      occludedOpacity: 0.28,
      pulseAmp: 0.04,
    },
    twilight: {
      ink: '#ACE6FF',
      halo: '#3C9AFF',
      inkOpacity: 0.94,
      haloOpacity: 0.70,
      innerRimOpacity: 0.28,
      strokePx: 4.6,
      haloPx: 17.5,
      creaseOpacity: 0.36,
      occludedOpacity: 0.30,
      pulseAmp: 0.08,
    },
  },
}

interface ParsedTheme {
  depthBias: number
  dayInk: THREE.Color
  twilightInk: THREE.Color
  dayHalo: THREE.Color
  twilightHalo: THREE.Color
  day: OutlinePreset
  twilight: OutlinePreset
}

const PARSED_THEMES = Object.fromEntries(
  (Object.keys(OUTLINE_THEMES) as CampusStyleId[]).map((id) => {
    const t = OUTLINE_THEMES[id]
    return [
      id,
      {
        depthBias: t.depthBias,
        dayInk: new THREE.Color(t.day.ink),
        twilightInk: new THREE.Color(t.twilight.ink),
        dayHalo: new THREE.Color(t.day.halo),
        twilightHalo: new THREE.Color(t.twilight.halo),
        day: t.day,
        twilight: t.twilight,
      },
    ]
  }),
) as Record<CampusStyleId, ParsedTheme>

function circleTaps(count: number, phase = 0): string {
  const items: string[] = []
  for (let i = 0; i < count; i++) {
    const a = ((i + phase) / count) * Math.PI * 2
    items.push(`vec2(${Math.cos(a).toFixed(5)}, ${Math.sin(a).toFixed(5)})`)
  }
  return items.join(', ')
}

const MASK_VERTEX_SHADER = `
void main() {
  vec4 localPos = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    localPos = instanceMatrix * localPos;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * localPos;
}
`

const MASK_FRAGMENT_SHADER = `
void main() {
  float z = clamp(gl_FragCoord.z, 0.0, 1.0);
  float enc = floor(z * 16777215.0 + 0.5);
  float r = floor(enc / 65536.0);
  float g = floor((enc - r * 65536.0) / 256.0);
  float b = enc - r * 65536.0 - g * 256.0;
  gl_FragColor = vec4(r / 255.0, g / 255.0, b / 255.0, 1.0);
}
`

const COMPOSITE_VERTEX_SHADER = `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const COMPOSITE_FRAGMENT_SHADER = `
uniform sampler2D uMaskTex;
uniform vec2 uInvRtSize;
uniform float uCssToPx;
uniform vec3 uInkColor;
uniform vec3 uHaloColor;
uniform float uInkOpacity;
uniform float uHaloOpacity;
uniform float uInnerRimOpacity;
uniform float uStrokePx;
uniform float uHaloPx;
uniform float uCreaseOpacity;
uniform float uCreaseThreshold;
uniform float uOccludedPass;
uniform float uOccludedOpacity;
uniform float uDepthBias;
uniform float uOpacity;

const vec2 RING_8[8] = vec2[8](${circleTaps(8, 0.0)});
const vec2 RING_16_A[16] = vec2[16](${circleTaps(16, 0.0)});
const vec2 RING_16_B[16] = vec2[16](${circleTaps(16, 0.5)});
const vec2 RING_16_C[16] = vec2[16](${circleTaps(16, 0.25)});
const vec2 RING_16_D[16] = vec2[16](${circleTaps(16, 0.75)});

float unpackDepth(vec4 c) {
  vec3 bytes = floor(c.rgb * 255.0 + 0.5);
  return (bytes.r * 65536.0 + bytes.g * 256.0 + bytes.b) / 16777215.0;
}

void main() {
  vec2 uv = gl_FragCoord.xy * uInvRtSize;
  vec2 cssToUv = uCssToPx * uInvRtSize;
  vec4 center = texture2D(uMaskTex, uv);

  if (center.a > 0.5) {
    if (uOccludedPass > 0.5) {
      discard;
    }
    float cDepth = unpackDepth(center);
    float creaseA = 0.0;
    if (uCreaseThreshold > 0.0 && uCreaseOpacity > 0.001) {
      vec2 stepUv = cssToUv * 1.2;
      vec4 sN = texture2D(uMaskTex, uv + vec2(0.0, stepUv.y));
      vec4 sS = texture2D(uMaskTex, uv - vec2(0.0, stepUv.y));
      vec4 sE = texture2D(uMaskTex, uv + vec2(stepUv.x, 0.0));
      vec4 sW = texture2D(uMaskTex, uv - vec2(stepUv.x, 0.0));
      float dN = sN.a > 0.5 ? unpackDepth(sN) - cDepth : 0.0;
      float dS = sS.a > 0.5 ? unpackDepth(sS) - cDepth : 0.0;
      float dE = sE.a > 0.5 ? unpackDepth(sE) - cDepth : 0.0;
      float dW = sW.a > 0.5 ? unpackDepth(sW) - cDepth : 0.0;
      float maxJump = max(max(dN, dS), max(dE, dW));
      creaseA = smoothstep(uCreaseThreshold, uCreaseThreshold * 2.2, maxJump) * uCreaseOpacity * uOpacity;
    }

    float rimA = 0.0;
    if (uInnerRimOpacity > 0.001) {
      float outCount = 0.0;
      vec2 rimStep = cssToUv * 2.6;
      for (int i = 0; i < 8; i++) {
        vec4 s = texture2D(uMaskTex, uv + RING_8[i] * rimStep);
        if (s.a < 0.5) outCount += 1.0;
      }
      rimA = smoothstep(0.0, 0.55, outCount / 8.0) * uInnerRimOpacity * uOpacity;
    }

    float outA = creaseA + rimA * (1.0 - creaseA);
    if (outA < 0.01) discard;
    vec3 outRgb = (uInkColor * creaseA + uHaloColor * rimA * (1.0 - creaseA)) / outA;
    gl_FragDepth = clamp(cDepth - uDepthBias, 0.0, 1.0);
    gl_FragColor = vec4(outRgb, outA);
    #include <colorspace_fragment>
    return;
  }

  float minDepth = 1.0;
  float innerMax = 0.0;
  float midMax = 0.0;
  float outerMax = 0.0;
  float outerSum = 0.0;

  vec2 rInner = cssToUv * (uStrokePx * 0.38);
  for (int i = 0; i < 8; i++) {
    vec4 s = texture2D(uMaskTex, uv + RING_8[i] * rInner);
    if (s.a > 0.5) {
      innerMax = 1.0;
      minDepth = min(minDepth, unpackDepth(s));
    }
  }

  vec2 rMid = cssToUv * (uStrokePx * 0.72);
  for (int i = 0; i < 16; i++) {
    vec4 s = texture2D(uMaskTex, uv + RING_16_A[i] * rMid);
    if (s.a > 0.5) {
      midMax = 1.0;
      minDepth = min(minDepth, unpackDepth(s));
    }
  }

  vec2 rOuter = cssToUv * uStrokePx;
  for (int i = 0; i < 16; i++) {
    vec4 s = texture2D(uMaskTex, uv + RING_16_B[i] * rOuter);
    if (s.a > 0.5) {
      outerMax = 1.0;
      outerSum += 1.0;
      minDepth = min(minDepth, unpackDepth(s));
    }
  }

  float strokeAlpha = max(max(innerMax, midMax), outerMax * smoothstep(0.0, 0.22, outerSum / 16.0));

  if (uOccludedPass > 0.5) {
    float occAlpha = strokeAlpha * uOccludedOpacity * uOpacity;
    if (occAlpha < 0.01) discard;
    gl_FragDepth = clamp(minDepth - uDepthBias, 0.0, 1.0);
    gl_FragColor = vec4(uInkColor, occAlpha);
    #include <colorspace_fragment>
    return;
  }

  float b1 = 0.0;
  float b2 = 0.0;
  float b3 = 0.0;
  float b4 = 0.0;

  if (uHaloPx > 0.05 && uHaloOpacity > 0.005) {
    vec2 rB1 = cssToUv * (uStrokePx + uHaloPx * 0.18);
    vec2 rB2 = cssToUv * (uStrokePx + uHaloPx * 0.42);
    vec2 rB3 = cssToUv * (uStrokePx + uHaloPx * 0.70);
    vec2 rB4 = cssToUv * (uStrokePx + uHaloPx * 1.00);
    for (int i = 0; i < 16; i++) {
      vec4 s1 = texture2D(uMaskTex, uv + RING_16_A[i] * rB1);
      if (s1.a > 0.5) {
        b1 += 1.0;
        minDepth = min(minDepth, unpackDepth(s1));
      }
      vec4 s2 = texture2D(uMaskTex, uv + RING_16_B[i] * rB2);
      if (s2.a > 0.5) {
        b2 += 1.0;
        minDepth = min(minDepth, unpackDepth(s2));
      }
      vec4 s3 = texture2D(uMaskTex, uv + RING_16_C[i] * rB3);
      if (s3.a > 0.5) {
        b3 += 1.0;
        minDepth = min(minDepth, unpackDepth(s3));
      }
      vec4 s4 = texture2D(uMaskTex, uv + RING_16_D[i] * rB4);
      if (s4.a > 0.5) {
        b4 += 1.0;
        minDepth = min(minDepth, unpackDepth(s4));
      }
    }
  }

  float bloom = clamp(((b1 * 0.38 + b2 * 0.28 + b3 * 0.20 + b4 * 0.14) / 16.0) * 1.65, 0.0, 1.0);
  float haloCov = pow(bloom, 1.35);

  float aInk = strokeAlpha * uInkOpacity * uOpacity;
  float aHalo = haloCov * uHaloOpacity * uOpacity;
  float outA = aInk + aHalo * (1.0 - aInk);
  if (outA < 0.01) discard;

  vec3 outRgb = (uInkColor * aInk + uHaloColor * aHalo * (1.0 - aInk)) / outA;
  gl_FragDepth = clamp(minDepth - uDepthBias, 0.0, 1.0);
  gl_FragColor = vec4(outRgb, outA);
  #include <colorspace_fragment>
}
`

interface CachedFocusEntry {
  group: THREE.Group
  bounds: THREE.Box3
  isGroundPlan: boolean
  instanced: THREE.InstancedMesh[]
}

export function createHuxiFocusOutline(
  getFocusMeshes: (tag: string) => CampusFocusSource | null,
) {
  let targetTag: string | null = null
  let initialized = false
  let disposed = false

  let maskTarget: THREE.WebGLRenderTarget | undefined
  let maskMaterial: THREE.ShaderMaterial | undefined
  let compositeMaterial: THREE.ShaderMaterial | undefined
  let quadGeo: THREE.BufferGeometry | undefined
  let compScene: THREE.Scene | undefined
  let compCamera: THREE.OrthographicCamera | undefined
  let maskScene: THREE.Scene | undefined
  let activeGroup: THREE.Group | undefined

  const cache = new Map<string, CachedFocusEntry>()
  const drawingSize = new THREE.Vector2()
  const cornerVec = new THREE.Vector3()
  const instBox = new THREE.Box3()
  const instMat = new THREE.Matrix4()

  function ensureGpu() {
    if (initialized) return
    initialized = true

    maskTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    })

    maskMaterial = new THREE.ShaderMaterial({
      vertexShader: MASK_VERTEX_SHADER,
      fragmentShader: MASK_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: true,
      transparent: false,
    })

    compositeMaterial = new THREE.ShaderMaterial({
      vertexShader: COMPOSITE_VERTEX_SHADER,
      fragmentShader: COMPOSITE_FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      blending: THREE.NormalBlending,
      uniforms: {
        uMaskTex: { value: maskTarget.texture },
        uInvRtSize: { value: new THREE.Vector2(1, 1) },
        uCssToPx: { value: 1 },
        uInkColor: { value: new THREE.Color(0xe8961e) },
        uHaloColor: { value: new THREE.Color(0xffd36b) },
        uInkOpacity: { value: 0.90 },
        uHaloOpacity: { value: 0.58 },
        uInnerRimOpacity: { value: 0.24 },
        uStrokePx: { value: 4.4 },
        uHaloPx: { value: 14.5 },
        uCreaseOpacity: { value: 0.42 },
        uCreaseThreshold: { value: 0.0026 },
        uOccludedPass: { value: 0 },
        uOccludedOpacity: { value: 0.28 },
        uDepthBias: { value: 0.0014 },
        uOpacity: { value: 1 },
      },
    })

    quadGeo = new THREE.BufferGeometry()
    quadGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    )

    compScene = new THREE.Scene()
    const quad = new THREE.Mesh(quadGeo, compositeMaterial)
    quad.frustumCulled = false
    compScene.add(quad)
    compCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    maskScene = new THREE.Scene()
  }

  function getOrBuildEntry(tag: string): CachedFocusEntry | null {
    const cached = cache.get(tag)
    if (cached) return cached

    const source = getFocusMeshes(tag)
    if (!source) return null

    ensureGpu()
    const group = new THREE.Group()
    group.name = `focus-mask:${tag}`
    const bounds = new THREE.Box3()
    const instanced: THREE.InstancedMesh[] = []

    for (const batch of source.instances) {
      if (!batch.count) continue
      const mesh = new THREE.InstancedMesh(batch.geometry, maskMaterial!, batch.count)
      mesh.instanceMatrix.array.set(batch.matrices.subarray(0, batch.count * 16))
      mesh.instanceMatrix.needsUpdate = true
      mesh.frustumCulled = false
      group.add(mesh)
      instanced.push(mesh)

      if (!batch.geometry.boundingBox) batch.geometry.computeBoundingBox()
      const localBox = batch.geometry.boundingBox
      if (localBox && !localBox.isEmpty()) {
        for (let i = 0; i < batch.count; i++) {
          instMat.fromArray(batch.matrices, i * 16)
          instBox.copy(localBox).applyMatrix4(instMat)
          bounds.union(instBox)
        }
      }
    }

    for (const geo of source.statics) {
      const mesh = new THREE.Mesh(geo, maskMaterial!)
      mesh.frustumCulled = false
      group.add(mesh)

      if (!geo.boundingBox) geo.computeBoundingBox()
      if (geo.boundingBox && !geo.boundingBox.isEmpty()) {
        bounds.union(geo.boundingBox)
      }
    }

    if (bounds.isEmpty()) {
      instanced.forEach((m) => m.dispose())
      group.clear()
      return null
    }

    const entry: CachedFocusEntry = {
      group,
      bounds,
      isGroundPlan: source.isGroundPlan,
      instanced,
    }
    cache.set(tag, entry)
    return entry
  }

  function setTarget(tag: string | null) {
    targetTag = tag
  }

  function hasTarget() {
    return targetTag !== null
  }

  function render(
    renderer: THREE.WebGLRenderer,
    camera: THREE.OrthographicCamera,
    cssWidth: number,
    cssHeight: number,
    dpr: number,
    style: CampusStyleId,
    moodProgress: number,
    elapsed: number,
    opacity: number,
  ) {
    if (disposed || !targetTag || opacity <= 0.002 || cssWidth <= 0 || cssHeight <= 0) return

    const entry = getOrBuildEntry(targetTag)
    if (!entry) return

    ensureGpu()
    if (!maskTarget || !compositeMaterial || !maskScene || !compScene || !compCamera) return

    renderer.getDrawingBufferSize(drawingSize)
    const rtW = Math.max(1, Math.floor(drawingSize.x))
    const rtH = Math.max(1, Math.floor(drawingSize.y))
    if (maskTarget.width !== rtW || maskTarget.height !== rtH) {
      maskTarget.setSize(rtW, rtH)
    }

    const theme = PARSED_THEMES[style] ?? PARSED_THEMES.maquette
    const t = THREE.MathUtils.clamp(moodProgress, 0, 1)
    const pulseAmp = THREE.MathUtils.lerp(theme.day.pulseAmp, theme.twilight.pulseAmp, t)
    const pulse = pulseAmp > 0 ? 1 + Math.sin(elapsed * 2.4) * pulseAmp : 1

    const strokePx = THREE.MathUtils.lerp(theme.day.strokePx, theme.twilight.strokePx, t)
    const haloPx = THREE.MathUtils.lerp(theme.day.haloPx, theme.twilight.haloPx, t) * pulse

    // Project 8 world AABB corners to CSS pixels for tight screen-space scissoring.
    const { min, max } = entry.bounds
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (let ix = 0; ix < 2; ix++) {
      const wx = ix ? max.x : min.x
      for (let iy = 0; iy < 2; iy++) {
        const wy = iy ? max.y : min.y
        for (let iz = 0; iz < 2; iz++) {
          const wz = iz ? max.z : min.z
          cornerVec.set(wx, wy, wz).project(camera)
          const px = (cornerVec.x + 1) * 0.5 * cssWidth
          const py = (cornerVec.y + 1) * 0.5 * cssHeight
          if (px < minX) minX = px
          if (py < minY) minY = py
          if (px > maxX) maxX = px
          if (py > maxY) maxY = py
        }
      }
    }

    const pad = Math.ceil(strokePx + haloPx + 10)
    const sx = Math.max(0, Math.floor(minX - pad))
    const sy = Math.max(0, Math.floor(minY - pad))
    const ex = Math.min(cssWidth, Math.ceil(maxX + pad))
    const ey = Math.min(cssHeight, Math.ceil(maxY + pad))
    const sw = ex - sx
    const sh = ey - sy
    if (sw <= 0 || sh <= 0) return

    const u = compositeMaterial.uniforms
    u.uInvRtSize.value.set(1 / rtW, 1 / rtH)
    u.uCssToPx.value = rtW / cssWidth || dpr
    u.uInkColor.value.lerpColors(theme.dayInk, theme.twilightInk, t)
    u.uHaloColor.value.lerpColors(theme.dayHalo, theme.twilightHalo, t)
    u.uInkOpacity.value = THREE.MathUtils.lerp(theme.day.inkOpacity, theme.twilight.inkOpacity, t)
    u.uHaloOpacity.value = THREE.MathUtils.lerp(theme.day.haloOpacity, theme.twilight.haloOpacity, t) * pulse
    u.uInnerRimOpacity.value = THREE.MathUtils.lerp(theme.day.innerRimOpacity, theme.twilight.innerRimOpacity, t)
    u.uStrokePx.value = strokePx
    u.uHaloPx.value = haloPx
    u.uCreaseOpacity.value = THREE.MathUtils.lerp(theme.day.creaseOpacity, theme.twilight.creaseOpacity, t)
    u.uCreaseThreshold.value = entry.isGroundPlan ? 0 : 0.0026
    u.uOccludedOpacity.value = THREE.MathUtils.lerp(theme.day.occludedOpacity, theme.twilight.occludedOpacity, t)
    u.uDepthBias.value = theme.depthBias
    u.uOpacity.value = THREE.MathUtils.clamp(opacity, 0, 1)

    if (activeGroup !== entry.group) {
      if (activeGroup) maskScene.remove(activeGroup)
      maskScene.add(entry.group)
      activeGroup = entry.group
    }

    const prevAutoClear = renderer.autoClear

    // Pass 1: Render focused landmark geometry mask & 24-bit depth.
    renderer.setScissorTest(false)
    renderer.setRenderTarget(maskTarget)
    renderer.autoClear = true
    renderer.clear(true, true, false)
    renderer.render(maskScene, camera)

    // Pass 2: Composite view-projected 3渲2 outline + bloom onto main canvas inside scissor rect.
    renderer.setRenderTarget(null)
    renderer.autoClear = false
    renderer.setScissor(sx, sy, sw, sh)
    renderer.setScissorTest(true)

    u.uOccludedPass.value = 0
    compositeMaterial.depthFunc = THREE.LessEqualDepth
    renderer.render(compScene, compCamera)

    u.uOccludedPass.value = 1
    compositeMaterial.depthFunc = THREE.GreaterDepth
    renderer.render(compScene, compCamera)

    renderer.setScissorTest(false)
    renderer.autoClear = prevAutoClear
  }

  function dispose() {
    if (disposed) return
    disposed = true
    activeGroup = undefined
    maskScene?.clear()
    compScene?.clear()
    for (const entry of cache.values()) {
      entry.instanced.forEach((m) => m.dispose())
      entry.group.clear()
    }
    cache.clear()
    maskTarget?.dispose()
    maskMaterial?.dispose()
    compositeMaterial?.dispose()
    quadGeo?.dispose()
    maskTarget = undefined
    maskMaterial = undefined
    compositeMaterial = undefined
    quadGeo = undefined
    compScene = undefined
    compCamera = undefined
    maskScene = undefined
  }

  return {
    setTarget,
    hasTarget,
    render,
    dispose,
  }
}
