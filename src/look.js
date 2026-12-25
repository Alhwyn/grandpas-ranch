// The whole look in one place: a bright blue summer day with clean, warm sun.
// Change the colours here to restyle the world. The menus' colours are at the
// top of style.css.
import * as THREE from 'three';

export const LOOK = {
  skyHigh: '#1f74dc',
  skyMid: '#6db8f5',
  haze: '#d3e6ef', // horizon and distance
  hazeSun: '#fff0cf', // the same, looking towards the sun
  ridges: ['#a9c6de', '#7fa9c4', '#5b8f96'], // far to near
  cloud: ['#cfdff0', '#ffffff'],
  fillSky: '#b4cdf5',
  fillGround: '#8a8a5c',

  meadow: ['#4b8534', '#88ac44'],
  weeds: ['#5c7f34', '#8b9a44'],
  path: ['#c39a68', '#e3c08c'],
  flowers: ['#fff3d9', '#f2a65e', '#e77f7a', '#c9a4dc'],

  bark: ['#6f5747', '#a58c70'],
  birch: ['#b9a08f', '#f5e8d3'],
  cut: '#f6d49b',
  rock: ['#7d7482', '#b9ada6'],
  soil: ['#4f3426', '#7d553b'],
  sprout: ['#558a31', '#9cc44d'],
  leaf: ['#3f7f2a', '#86bf45'],
  carrot: ['#d8641f', '#f5963c'],
  berry: ['#b3202c', '#ea4a45'],
  corn: ['#e0a52c', '#ffe07a'],
  melon: ['#2f6238', '#5f9a4c'],
  petal: ['#e99a1f', '#ffd046'],
  cloudy: ['#ffd9a0', '#fffdf4'],
  denim: ['#3f5672', '#6f8caa'],
  skin: ['#c98d68', '#f0c19a'],
  pumpkin: ['#c4511f', '#f79a3a'],

  red: ['#a83227', '#d9523a'],
  cream: ['#ecd3a8', '#fff3d9'],
  gold: ['#d9942f', '#ffd277'],
  wood: ['#95613a', '#c98e55'],
  dark: ['#33222f', '#574152'],
  steel: ['#9fabb5', '#eef3f2'],
  rust: ['#8b6a5c', '#c0a898'],
  glove: ['#b97f3e', '#e8b566'],
  glass: ['#8fc0c6', '#d8efe6'],
  roof: ['#8f3b34', '#c65a42'],
  glow: '#ffdf8f',
};

const c = (hex) => {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
};
export const glsl = c;

// Distance fades to a haze that glows towards the sun, matching the sky.
const warm = new THREE.Color(LOOK.hazeSun);
const plain = new THREE.Color(LOOK.haze);
export const hazeGLSL = `
vec3 hazeToward(vec3 haze, float sunward) {
  return mix(haze, haze * vec3(${['r', 'g', 'b'].map((k) => (warm[k] / plain[k]).toFixed(4))}), pow(max(sunward, 0.0), 3.0) * 0.85);
}`;
// Where the land is awake. Color reaches `uWake.z` metres from the point `uWake.xy`; past that it is greyer by `uWake.w`,
// except round the farms in `uVale` (x, z, how awake). `uRing` lights up the edge as it travels. See src/wake.js.
const wakeGLSL = `
uniform vec4 uWake;
uniform float uRing;
uniform vec3 uVale[5];
vec3 awake(vec3 color, vec2 at) {
  if (uWake.w <= 0.0 && uRing <= 0.0) return color;
  float away = distance(at, uWake.xy);
  float soft = 1.5 + uWake.z * 0.16;
  float asleep = uWake.w * smoothstep(uWake.z - soft, uWake.z + soft, away);
  for (int i = 0; i < 5; i++) asleep *= 1.0 - uVale[i].z * smoothstep(34.0, 14.0, distance(at, uVale[i].xy));
  float light = dot(color, vec3(0.3, 0.55, 0.15));
  color = mix(color, vec3(light) * vec3(0.93, 0.93, 1.0) * 0.94, asleep);
  float edge = (away - uWake.z) / (0.8 + uWake.z * 0.05);
  return color + vec3(1.0, 0.78, 0.35) * uRing * exp(-edge * edge) * (0.35 + 0.65 * light);
}`;
THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying vec3 vFogView;
#endif`;
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogView = mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  varying vec3 vFogView;
  uniform vec3 fogColor;
  uniform float fogNear;
  uniform float fogFar;
  ${wakeGLSL}
  ${hazeGLSL}
#endif`;
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  float fogDistance = length(vFogView);
  float fogFactor = smoothstep(fogNear, fogFar, fogDistance);
  float fogSunward = 0.0;
  #if NUM_DIR_LIGHTS > 0
    fogSunward = dot(vFogView / max(fogDistance, 0.001), directionalLights[0].direction);
  #endif
  vec3 fogHaze = hazeToward(sRGBTransferEOTF(vec4(fogColor, 1.0)).rgb, fogSunward);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(fogHaze, 1.0)).rgb, fogFactor);
  gl_FragColor.rgb = awake(gl_FragColor.rgb, (cameraPosition + (vec4(vFogView, 0.0) * viewMatrix).xyz).xz);
#endif`;

export const noiseGLSL = `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}`;
