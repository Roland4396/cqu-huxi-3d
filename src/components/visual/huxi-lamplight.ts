import * as THREE from 'three'

// No point shadows in this rig. A uniform loop bound avoids emitting repeated
// copies of the full BRDF, especially costly on software / mobile drivers.
// Lights remain resident at all times; daylight simply has zero iterations.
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

// At this architectural scale one hardware-filtered 2048² texel already
// resolves the eaves. Use native bilinear PCF (4 depth comparisons); the wide
// stochastic penumbra is unnecessary for the static directional sun.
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

// Chalk surfaces have no specular lobe. Sky/rim/sun irradiance is constant on
// each planar face: interpolate it, then apply the full-resolution shadow atlas
// per pixel. Leave all glass and metal on Three's stock per-fragment PBR path.
// Fall back to the stock chunks if the studio lighting rig ever changes.
const studioRig = '#if NUM_DIR_LIGHTS == 2 && NUM_HEMI_LIGHTS == 1 && NUM_DIR_LIGHT_SHADOWS == 1'
const irradiance = `${studioRig}
varying vec3 huxiFill;
varying vec3 huxiSun;
#endif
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
  // r186 binds its shared DFG lookup after onBeforeCompile. Retain the
  // uniform, not renderer internals: freeing only materials would leave the
  // LUT's texture-disposal listener pointing into this retired GL context.
  let dfg: THREE.IUniform<THREE.Texture | null> | undefined
  const install = (material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial) => {
    material.onBeforeCompile = (shader) => {
      if (shader.uniforms.dfgLUT) dfg = shader.uniforms.dfgLUT
      shader.uniforms.huxiLitCount = count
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
        'uniform int huxiLitCount;\n' +
        shader.fragmentShader
          .replace('#include <lights_fragment_begin>', lights)
          .replace('#include <shadowmap_pars_fragment>', sunSampling)
    }
  }
  return { count, install, dispose() { dfg?.value?.dispose(); dfg = undefined } }
}
