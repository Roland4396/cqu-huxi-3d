import * as THREE from 'three'

// No point shadows in this rig. A uniform loop bound avoids emitting repeated
// copies of the full BRDF, especially costly on software / mobile drivers.
// Lights remain resident at all times; daylight simply has zero iterations.
// Shared style uniforms (huxiStyle, huxiBuild, huxiTime, huxiMood) transform the
// entire campus across all 8 editions with ZERO shader recompilations.
const stock = THREE.ShaderChunk.lights_fragment_begin
const begin = stock.indexOf('PointLight pointLight;')
const end = stock.indexOf('#pragma unroll_loop_end', begin)
const lights =
  begin < 0 || end < 0
    ? stock
    : stock.slice(0, begin) +
      `
#if NUM_POINT_LIGHT_SHADOWS == 0
for (int lamp = 0; lamp < min(huxiLitCount, NUM_POINT_LIGHTS); ++lamp) {
  getPointLightInfo(pointLights[lamp], geometryPosition, directLight);
  if (directLight.visible) {
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
}
#else
` +
      stock.slice(begin, end) +
      '#pragma unroll_loop_end\n#endif\n' +
      stock.slice(end + '#pragma unroll_loop_end'.length)

const sunSampling = `
#include <shadowmap_pars_fragment>
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
float huxiSunVisibility(sampler2DShadow atlas, vec2 size, float strength,
                        float bias, float radius, vec4 coord) {
  vec3 p = coord.xyz / coord.w;
  p.z += bias;
  if (p.z > 1.0 || any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p.xy, vec2(1.0)))) return 1.0;
  return mix(1.0, texture(atlas, p), strength);
}
#define getShadow huxiSunVisibility
#endif
`

const studioRig = '#if NUM_DIR_LIGHTS == 2 && NUM_HEMI_LIGHTS == 1 && NUM_DIR_LIGHT_SHADOWS == 1'
const irradiance = `${studioRig}
varying vec3 huxiFill;
varying vec3 huxiSun;
#endif
`
const styleVertexDecl = `
uniform float huxiStyle, huxiBuild, huxiTime, huxiClass;
varying vec3 huxiWPos;
varying vec3 huxiWNorm;
#ifdef USE_INSTANCING
varying vec2 huxiFaceUV;
#endif
varying float huxiBuildVis;
`
const buildLayer = `    float _nh = clamp((_hp.y + 0.58) / 2.35, 0.0, 1.0);
    float _wv = clamp((huxiBuild * 1.25 - _nh) * 5.2, 0.0, 1.0);
    huxiBuildVis = _wv;
    float _ez = 1.0 - (1.0 - _wv)*(1.0 - _wv)*(1.0 - _wv);
    float _dr = (1.0 - _ez) * 0.85;
    #ifdef USE_INSTANCING
      transformed.y += _dr / max(length(instanceMatrix[1].xyz), 0.02);
    #else
      transformed.y += _dr;
    #endif
`
const styleVertexBegin = `
#include <begin_vertex>
{
  vec4 _hpLocal = vec4(transformed, 1.0);

  #ifdef USE_INSTANCING
    _hpLocal = instanceMatrix * _hpLocal;
    huxiFaceUV = uv;
  #endif
  vec4 _hp = modelMatrix * _hpLocal;
  huxiWPos = _hp.xyz;
  huxiWNorm = inverseTransformDirection(transformedNormal, viewMatrix);
  huxiBuildVis = 1.0;
  if (huxiStyle > 0.5 && huxiStyle < 1.5 && huxiBuild < 0.999) {
${buildLayer}
  } else if (((huxiStyle > 2.5 && huxiStyle < 3.5) || (huxiStyle > 5.5 && huxiStyle < 6.5)) && huxiClass > 0.5 && huxiClass < 1.5) {
    float _sw = sin(huxiTime * 1.9 + _hp.x * 2.1 + _hp.z * 1.7) * 0.015;
    #ifdef USE_INSTANCING
      transformed.x += _sw / max(length(instanceMatrix[0].xyz), 0.05);
    #else
      transformed.x += _sw;
    #endif
  }
}
`

const styleFragmentDecl = `
uniform int huxiLitCount;
uniform float huxiStyle, huxiBuild, huxiTime, huxiMood, huxiClass;
varying vec3 huxiWPos;
varying vec3 huxiWNorm;
#ifdef USE_INSTANCING
varying vec2 huxiFaceUV;
#endif
varying float huxiBuildVis;
`

const styleColorTransform = `
#include <color_fragment>
vec3 huxiExtraEmit = vec3(0.0);
if (huxiStyle > 0.5) {
  if (huxiStyle > 0.5 && huxiStyle < 1.5 && huxiBuild < 0.999 && huxiBuildVis < 0.04) discard;
  vec3 _wn = normalize(huxiWNorm);
  float _ridge = clamp(length(fwidth(_wn)) * 1.55, 0.0, 1.0);
  // Pixel-width face contours on instanced architecture; normal derivatives
  // alone miss the silhouette of a planar facade or a hard, faceted roof.
  float faceEdge = 0.0;
  #ifdef USE_INSTANCING
    vec2 deriv = max(fwidth(huxiFaceUV), vec2(0.0001));
    vec2 edge = min(huxiFaceUV, 1.0-huxiFaceUV) / deriv;
    faceEdge = (1.0-smoothstep(0.28,1.1,min(edge.x,edge.y))) *
               (1.0-smoothstep(0.14,0.55,max(deriv.x,deriv.y)));
  #endif
  float _luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 _c = diffuseColor.rgb;
  if (huxiStyle > 0.5 && huxiStyle < 1.5) {
    // 1. LEGO Architecture Brick Edition
    _c = clamp(mix(vec3(_luma), _c, 1.42), 0.0, 1.0);
    if (huxiClass > 1.5 && huxiClass < 2.5) {
      _c = vec3(0.045, 0.052, 0.062);
    } else if (huxiClass > 2.5 && huxiClass < 3.5) {
      _c = mix(vec3(0.08, 0.37, 0.16), vec3(0.16, 0.48, 0.21), clamp(_luma * 1.1, 0.0, 1.0));
      vec2 _su = fract(huxiWPos.xz * 7.2) - 0.5;
      float _sr = 1.0 - smoothstep(0.22, 0.34, length(_su));
      _c *= mix(0.94, 1.09, _sr);
    } else if (huxiClass > 3.5 && huxiClass < 4.5) {
      _c = mix(vec3(0.22, 0.24, 0.26), vec3(0.36, 0.38, 0.40), smoothstep(0.32, 0.72, _luma));
    } else {
      float _cy = fract(huxiWPos.y * 30.0);
      float _cs = 1.0 - smoothstep(0.0, 0.12, min(_cy, 1.0 - _cy));
      float _ri = floor(huxiWPos.y * 30.0);
      float _bx = fract((huxiWPos.x + huxiWPos.z) * 9.5 + 0.5 * mod(_ri, 2.0));
      float _vs = 1.0 - smoothstep(0.0, 0.06, min(_bx, 1.0 - _bx));
      float _wm = 1.0 - smoothstep(0.65, 0.88, abs(_wn.y));
      _c *= 1.0 - _wm * max(_cs * 0.16, _vs * 0.11);
      vec2 _ru = fract(huxiWPos.xz * 8.2) - 0.5;
      float _ts = smoothstep(0.75, 0.95, _wn.y) * (1.0 - smoothstep(0.20, 0.32, length(_ru)));
      _c *= 1.0 + _ts * 0.08;
    }
    _c *= 1.0 - _ridge * 0.15;
  } else if (huxiStyle > 1.5 && huxiStyle < 2.5) {
    // 2. Song Dynasty Blue-Green Shan-Shui Scroll
    float _gr = fract(sin(dot(floor(huxiWPos.xz * 30.0), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 _xuan = vec3(0.86, 0.82, 0.72) * (0.96 + 0.06 * _gr);
    float _wash = 0.5 + 0.5 * sin(huxiWPos.x * 0.7 + sin(huxiWPos.z * 0.65) * 1.4);
    if (huxiClass > 1.5 && huxiClass < 2.5) {
      _c = mix(vec3(0.18, 0.28, 0.31), vec3(0.74, 0.67, 0.54), smoothstep(-0.55, 0.0, huxiWPos.y));
    } else if (huxiClass > 2.5 && huxiClass < 3.5) {
      _c = mix(mix(vec3(0.065, 0.30, 0.20), vec3(0.036, 0.18, 0.24), _wash), _xuan, 0.09);
    } else if (huxiClass > 0.5 && huxiClass < 1.5) {
      _c = mix(vec3(0.022, 0.13, 0.10), vec3(0.11, 0.32, 0.20), _wash);
      _c = mix(_c, vec3(0.84, 0.69, 0.36), smoothstep(0.65, 0.95, _wn.y) * 0.22);
    } else if (huxiClass > 3.5 && huxiClass < 4.5) {
      _c = mix(_xuan, vec3(0.64, 0.59, 0.50), 0.44);
    } else {
      float _warm = clamp(_c.r - _c.b, 0.0, 1.0);
      vec3 _ochre = vec3(0.48, 0.16, 0.062);
      vec3 _indigo = vec3(0.055, 0.15, 0.22);
      _c = mix(mix(_indigo, _xuan, smoothstep(0.16, 0.72, _luma)), _ochre, smoothstep(0.07, 0.26, _warm));
      _c = mix(_c, vec3(0.84, 0.69, 0.38), smoothstep(0.75, 0.98, _wn.y) * 0.14);
    }
    _c = mix(_c, vec3(0.09, 0.13, 0.13), max(smoothstep(0.18, 0.58, _ridge)*0.65, faceEdge*0.40));
    _c = mix(_c, _xuan * 0.98, 0.034);
  } else if (huxiStyle > 2.5 && huxiStyle < 3.5) {
    // 3. Shinkai / Ghibli Cel-Shaded Anime Diorama
    _c = clamp(mix(vec3(_luma), _c, 1.12), 0.0, 1.0);
    if (huxiClass > 2.5 && huxiClass < 3.5) {
      _c = mix(vec3(0.17, 0.50, 0.26), vec3(0.34, 0.65, 0.31), smoothstep(0.25, 0.65, _luma));
    } else if (huxiClass > 1.5 && huxiClass < 2.5) {
      _c = mix(vec3(0.22, 0.25, 0.35), vec3(0.88, 0.84, 0.76), smoothstep(-0.52, 0.0, huxiWPos.y));
    }
    _c = mix(_c, vec3(.20,.13,.30), huxiMood * .16);
    _c = mix(_c, vec3(0.12, 0.11, 0.22), max(smoothstep(0.24, 0.56, _ridge)*0.70, faceEdge*0.37));
  } else if (huxiStyle > 3.5 && huxiStyle < 4.5) {
    // 4. Omoshiro Paper-Cut Shadowbox & Backlit Night-Lamp
    float _fb = fract(sin(dot(floor(huxiWPos.xz * 38.0), vec2(12.9898, 78.233))) * 43758.5453);
    if (huxiClass > 1.5 && huxiClass < 2.5) {
      float _sh = fract(huxiWPos.y * 52.0);
      float _sl = 1.0 - smoothstep(0.0, 0.18, min(_sh, 1.0 - _sh));
      _c = mix(vec3(0.62, 0.48, 0.34), vec3(0.88, 0.82, 0.72), smoothstep(-0.55, 0.0, huxiWPos.y));
      _c *= 1.0 - _sl * 0.28;
    } else if (huxiClass > 2.5 && huxiClass < 3.5) {
      _c = vec3(0.78, 0.82, 0.72) * (0.97 + 0.05 * _fb);
    } else if (huxiClass > 3.5 && huxiClass < 4.5) {
      _c = vec3(0.82, 0.76, 0.66) * (0.97 + 0.05 * _fb);
    } else {
      float _warm = clamp(_c.r - _c.b, 0.0, 1.0);
      _c = mix(mix(vec3(0.78, 0.64, 0.48), vec3(0.92, 0.88, 0.80), smoothstep(0.22, 0.68, _luma)), vec3(0.76, 0.46, 0.34), smoothstep(0.08, 0.28, _warm));
      _c *= (0.97 + 0.05 * _fb) * (1.0 - (1.0 - smoothstep(0.0, 0.14, fract(huxiWPos.y * 42.0))) * 0.08);
    }
    _c = mix(_c, vec3(0.44, 0.30, 0.19), smoothstep(0.20, 0.58, _ridge) * 0.44);
    float _ig = smoothstep(0.04, 0.38, huxiWPos.y) * (1.0 - smoothstep(0.65, 0.95, _wn.y));
    huxiExtraEmit += vec3(1.0, 0.60, 0.18) * huxiMood * (0.20 * _ig + 0.45 * step(4.5, huxiClass));
  } else if (huxiStyle > 4.5 && huxiStyle < 5.5) {
    // 5. Cyber Holographic CAD War-Room
    vec2 _gu = fract(huxiWPos.xz * 1.8);
    float _gl = 1.0 - smoothstep(0.0, 0.045, min(min(_gu.x, 1.0 - _gu.x), min(_gu.y, 1.0 - _gu.y)));
    float _sp = fract((huxiWPos.x * 0.055 + huxiWPos.z * 0.045) - huxiTime * 0.18);
    float _sw = exp(-pow((_sp - 0.5) * 16.0, 2.0));
    vec3 _cy = vec3(0.12, 0.88, 1.0);
    vec3 _am = vec3(1.0, 0.68, 0.22);
    float _warmAccent = smoothstep(0.14, 0.38, _c.r - _c.b);
    vec3 _wc = mix(_cy, _am, _warmAccent * 0.85);
    if (huxiClass > 1.5 && huxiClass < 4.5) {
      _c = vec3(0.02, 0.06, 0.10);
      huxiExtraEmit += _cy * (_gl * 0.24 + _sw * 0.28);
    } else {
      _c = mix(vec3(0.06, 0.19, 0.28), vec3(0.15, 0.11, 0.05), _warmAccent * 0.5);
      float _eg = max(smoothstep(0.12, 0.48, _ridge), faceEdge*0.85);
      float _eb = 1.0 - smoothstep(0.0, 0.12, fract(huxiWPos.y * 18.0));
      huxiExtraEmit += _wc * (_eg * 0.76 + _eb * 0.12 + _sw * 0.46 + step(4.5, huxiClass) * 0.35);
    }
  } else if (huxiStyle > 5.5 && huxiStyle < 6.5) {
    // 6. Golden Ginkgo Autumn Season
    if (huxiClass > 0.5 && huxiClass < 1.5) {
      float _ht = 0.5 + 0.5 * sin(huxiWPos.x * 1.9 + 2.4 * sin(huxiWPos.z * 1.25));
      vec3 _gold = vec3(0.95, 0.52, 0.042);
      vec3 _amb = vec3(0.86, 0.44, 0.12);
      vec3 _red = vec3(0.75, 0.20, 0.14);
      vec3 _ac = _ht < 0.68 ? mix(_gold, vec3(0.92, 0.67, 0.075), _ht / 0.68) : (_ht < 0.88 ? _amb : _red);
      _c = mix(_c, _ac, 0.90);
    } else if (huxiClass > 2.5 && huxiClass < 3.5) {
      float _sk = smoothstep(.28,.84, sin(huxiWPos.x*.93 + sin(huxiWPos.z*1.14)));
      _c = mix(_c * vec3(1.14, 1.02, 0.76), vec3(0.94, 0.75, 0.24), _sk * 0.12);
    } else {
      _c *= vec3(1.06, 1.01, 0.93);
    }
  } else if (huxiStyle > 6.5) {
    // 7. Winter First Snow Globe
    float _sn = fract(sin(dot(floor(huxiWPos.xz * 22.0), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 _snow = mix(vec3(0.86, 0.91, 0.98), vec3(0.97, 0.985, 1.0), 0.65 + 0.35 * _sn);
    if (huxiClass > 3.5 && huxiClass < 4.5) {
      _c = mix(_c * vec3(0.62, 0.73, 0.84), _snow, 0.19);
    } else if (huxiClass > 2.5 && huxiClass < 3.5) {
      _c = mix(_c, _snow, 0.86);
    } else if (huxiClass > 0.5 && huxiClass < 1.5) {
      _c = mix(_c * vec3(0.46, 0.66, 0.76), _snow, 0.11 + 0.84 * smoothstep(0.10, 0.70, _wn.y));
    } else if (huxiClass < 0.5) {
      _c = mix(_c * vec3(0.96, 0.98, 1.02), _snow, smoothstep(0.54, 0.82, _wn.y) * 0.92);
    }
    if (huxiClass > 4.5) {
      huxiExtraEmit += vec3(1.0, 0.65, 0.26) * (0.28 + 0.65 * huxiMood);
    }
  }
  diffuseColor.rgb = _c;
}
`

const studioVertex = `
${studioRig}
vec3 n = normalize(transformedNormal);
huxiFill = getHemisphereLightIrradiance(hemisphereLights[0], n)
         + directionalLights[1].color * max(dot(n, directionalLights[1].direction), 0.0);
huxiSun = directionalLights[0].color * max(dot(n, directionalLights[0].direction), 0.0);
#endif
`

const studioFragment = `
${studioRig}
DirectionalLightShadow sun = directionalLightShadows[0];
float vis = receiveShadow ? getShadow(directionalShadowMap[0], sun.shadowMapSize, sun.shadowIntensity,
  sun.shadowBias, sun.shadowRadius, vDirectionalShadowCoord[0]) : 1.0;
vec3 irradiance = huxiFill + huxiSun * vis;
if (huxiStyle > 0.5 && huxiStyle < 1.5) {
  vec3 _vd = normalize(vViewPosition);
  vec3 _hv = normalize(directionalLights[0].direction + _vd);
  float _sp = pow(max(dot(normal, _hv), 0.0), 42.0) * vis;
  totalEmissiveRadiance += vec3(1.0, 0.99, 0.97) * _sp * 0.34;
} else if (huxiStyle > 2.5 && huxiStyle < 3.5) {
  float _lit = max(dot(normal, directionalLights[0].direction), 0.0) * vis;
  float _band = smoothstep(0.16, 0.21, _lit) * 0.58 + smoothstep(0.58, 0.64, _lit) * 0.42;
  vec3 _sh = mix(vec3(0.45, 0.53, 0.85), vec3(0.35, 0.26, 0.56), huxiMood);
  vec3 _hi = mix(vec3(1.18, 1.13, 1.03), vec3(1.19, 0.69, 0.54), huxiMood);
  irradiance = mix(_sh * 1.45, _hi * 2.55, _band);
} else if (huxiStyle > 4.5 && huxiStyle < 5.5) {
  irradiance = irradiance * 0.26 + vec3(0.06, 0.20, 0.28);
} else if (huxiStyle > 6.5) {
  vec3 _vd = normalize(vViewPosition);
  vec3 _hv = normalize(directionalLights[0].direction + _vd);
  float _fs = pow(max(dot(normal, _hv), 0.0), 26.0) * vis * smoothstep(0.55, 0.85, huxiWNorm.y);
  totalEmissiveRadiance += vec3(0.85, 0.94, 1.0) * _fs * 0.26;
}
for (int lamp = 0; lamp < min(huxiLitCount, NUM_POINT_LIGHTS); ++lamp) {
  vec3 delta = pointLights[lamp].position + vViewPosition;
  float d2 = dot(delta, delta);
  float reach = pointLights[lamp].distance;
  if (d2 < reach*reach) {
    float d = sqrt(max(d2, 1e-8));
    irradiance += pointLights[lamp].color * max(dot(normal, delta/d), 0.0)
                * getDistanceAttenuation(d, reach, pointLights[lamp].decay);
  }
}
reflectedLight.directDiffuse = irradiance * BRDF_Lambert(material.diffuseColor);
#else
${lights}
#include <lights_fragment_maps>
#include <lights_fragment_end>
#endif`

export function campusLamplight() {
  const count = { value: 0 }
  const style = { value: 0 }
  const build = { value: 1 }
  const time = { value: 0 }
  const mood = { value: 0 }
  const dfg = new Set<THREE.IUniform<THREE.Texture | null>>()
  const install = (
    material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
    surfaceClass = 0,
  ) => {
    material.userData.huxiSurfaceClass = surfaceClass
    const classUniform = { value: surfaceClass }
    material.onBeforeCompile = (shader) => {
      if (shader.uniforms.dfgLUT) dfg.add(shader.uniforms.dfgLUT)
      shader.uniforms.huxiLitCount = count
      shader.uniforms.huxiStyle = style
      shader.uniforms.huxiBuild = build
      shader.uniforms.huxiTime = time
      shader.uniforms.huxiMood = mood
      shader.uniforms.huxiClass = classUniform
      shader.vertexShader =
        styleVertexDecl +
        shader.vertexShader.replace('#include <begin_vertex>', styleVertexBegin)
      if (material instanceof THREE.MeshLambertMaterial) {
        shader.vertexShader =
          irradiance +
          shader.vertexShader
            .replace('#include <common>', '#include <common>\n#include <lights_pars_begin>')
            .replace('#include <normal_vertex>', '#include <normal_vertex>\n' + studioVertex)
        shader.fragmentShader =
          irradiance +
          shader.fragmentShader.replace(
            /#include <lights_fragment_begin>\s+#include <lights_fragment_maps>\s+#include <lights_fragment_end>/,
            studioFragment,
          )
      }
      shader.fragmentShader =
        styleFragmentDecl +
        shader.fragmentShader
          .replace('#include <color_fragment>', styleColorTransform)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += huxiExtraEmit;')
          .replace('#include <lights_fragment_begin>', lights)
          .replace('#include <shadowmap_pars_fragment>', sunSampling)
    }
  }
  // Atlas ink (including the LEGO display tile) follows the same world-height
  // landing wave as the relief underneath. Keep its sampled alpha / clay opacity.
  function print(material: THREE.MeshBasicMaterial) {
    material.onBeforeCompile = shader => {
      shader.uniforms.huxiStyle = style
      shader.uniforms.huxiBuild = build
      shader.vertexShader = 'uniform float huxiStyle, huxiBuild; varying float huxiBuildVis;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          huxiBuildVis = 1.;
          if (huxiStyle == 1. && huxiBuild < .999) {
            vec4 _hp = modelMatrix * vec4(transformed, 1.);
            ${buildLayer}
          }`)
      shader.fragmentShader = 'uniform float huxiStyle; varying float huxiBuildVis;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          if (huxiBuildVis < .04) discard;
          if (huxiStyle == 5.) {
            float warm = smoothstep(.035,.24,diffuseColor.r-diffuseColor.b);
            diffuseColor.rgb = mix(vec3(.38,.91,.98), vec3(1.,.6,.18), warm);
          }`)
    }
  }
  // Brick build-up wave without re-tinting authentic LEGO ABS plastic colors.
  function installBrickBuild(material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.huxiStyle = style
      shader.uniforms.huxiBuild = build
      shader.vertexShader =
        'uniform float huxiStyle, huxiBuild;\nvarying float huxiBuildVis;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          huxiBuildVis = 1.0;
          if (huxiStyle > 0.5 && huxiStyle < 1.5 && huxiBuild < 0.999) {
            vec4 _hpLocal = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              _hpLocal = instanceMatrix * _hpLocal;
            #endif
            vec4 _hp = modelMatrix * _hpLocal;
            ${buildLayer}
          }`,
        )
      shader.fragmentShader =
        'varying float huxiBuildVis;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nif (huxiBuildVis < 0.04) discard;',
        )
    }
  }
  return {
    print,
    installBrickBuild,
    count,
    style,
    build,
    time,
    mood,
    install,
    dispose() {
      // compile() also visits hidden finishes whose LUT is still null.
      for (const u of dfg) if (u.value) { u.value.dispose(); break }
      dfg.clear()
    },
  }
}
