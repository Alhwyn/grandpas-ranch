import * as THREE from 'three';
import { LOOK, glsl, hazeGLSL, noiseGLSL } from './look.js';
import { wind } from './models.js';
export const skyShader = {
  uniforms: { uSun: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Color() }, uGrey: { value: 0 }, uBow: { value: 0 }, uDusk: { value: 0 }, uFlash: { value: 0 }, uTime: wind },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec3 vDirection;
    uniform vec3 uSun;
    uniform vec3 uHaze;
    uniform float uGrey;
    uniform float uBow;
    uniform float uDusk;
    uniform float uFlash;
    uniform float uSleep;
    uniform float uTime;
    ${hazeGLSL}
    ${noiseGLSL}
    float ridge(float a, float n, float seed) {
      vec2 p = vec2(cos(a), sin(a)) * n + seed;
      return noise2(p) * 0.6 + noise2(p * 2.3) * 0.28 + noise2(p * 5.1) * 0.12;
    }
    void main() {
      vec3 d = normalize(vDirection);
      float s = max(dot(d, uSun), 0.0) * (1.0 - uGrey);
      vec3 haze = hazeToward(uHaze, s);
      vec3 color = mix(haze, ${glsl(LOOK.skyMid)}, smoothstep(0.03, 0.26, d.y));
      color = mix(color, ${glsl(LOOK.skyHigh)}, smoothstep(0.2, 0.85, d.y));
      color = mix(color, mix(haze, vec3(0.36, 0.42, 0.48), smoothstep(0.0, 0.5, d.y)), uGrey * 0.85);
      color += ${glsl(LOOK.hazeSun)} * (pow(s, 7.0) * 0.32 + pow(s, 60.0) * 0.4);
      color = mix(color, vec3(1.0, 0.95, 0.8), smoothstep(0.9982, 0.9988, s));
      float arc = acos(clamp(dot(d, normalize(vec3(0.16, -0.12, -1.0))), -1.0, 1.0));
      float band = (arc - 0.55) / 0.075;
      vec3 bow = clamp(vec3(1.6 - abs(band - 1.0) * 3.2, 1.35 - abs(band - 0.55) * 3.4, 1.45 - abs(band - 0.12) * 3.4), 0.0, 1.0) + vec3(0.5, 0.0, 0.5) * smoothstep(0.12, 0.0, abs(band + 0.02));
      color += bow * uBow * 0.42 * smoothstep(0.02, 0.2, d.y);
      float a = atan(d.z, d.x);
      float soft = 0.0015;
      float h1 = 0.10 + ridge(a, 3.2, 3.0) * 0.13;
      float h2 = 0.06 + ridge(a, 4.6, 17.0) * 0.11;
      float h3 = 0.02 + ridge(a, 7.0, 41.0) * 0.09;
      vec3 r1 = mix(${glsl(LOOK.ridges[0])}, vec3(1.0, 0.96, 0.9), smoothstep(h1 - 0.035 - noise2(vec2(a * 40.0, 1.0)) * 0.03, h1 - 0.02, d.y) * smoothstep(0.158, 0.178, h1) * 0.6);
      color = mix(color, mix(haze, r1, 0.75), smoothstep(h1 + soft, h1 - soft, d.y));
      color = mix(color, mix(haze, ${glsl(LOOK.ridges[1])}, smoothstep(-0.02, h2, d.y) * 0.8), smoothstep(h2 + soft, h2 - soft, d.y));
      color = mix(color, mix(haze, ${glsl(LOOK.ridges[2])}, smoothstep(-0.03, h3, d.y) * 0.75), smoothstep(h3 + soft, h3 - soft, d.y));
      color = mix(haze, color, smoothstep(-0.01, 0.035, d.y));
      if (uDusk > 0.0) {
        vec3 night = mix(vec3(0.42, 0.16, 0.42), vec3(0.015, 0.02, 0.10), smoothstep(0.0, 0.55, d.y));
        float land = smoothstep(max(h1, max(h2, h3)) + soft, max(h1, max(h2, h3)) - soft, d.y);
        vec3 far = mix(night, vec3(0.10, 0.08, 0.22), land);
        vec2 grid = vec2(a * 34.0, d.y * 60.0);
        vec2 cell = floor(grid);
        float own = hash21(cell);
        vec2 off = fract(grid) - vec2(0.5) - 0.62 * (vec2(hash21(cell + 3.1), hash21(cell + 9.7)) - 0.5);
        float star = step(0.84, own) * smoothstep(0.05 + 0.13 * hash21(cell + 5.3), 0.0, length(off * vec2(sqrt(max(0.0, 1.0 - d.y * d.y)), 1.0))) * (0.55 + 0.45 * sin(uTime * 2.0 + own * 90.0));
        float milky = smoothstep(0.35, 0.0, abs(dot(d, normalize(vec3(0.7, -0.45, 0.35))))) * noise2(d.xz * 7.0 + d.y * 3.0);
        far += (1.0 - land) * (vec3(1.0, 0.95, 0.85) * star * 1.3 * smoothstep(0.95, 0.7, d.y) + vec3(0.30, 0.16, 0.45) * milky * 0.6);
        color = mix(color, far, uDusk);
      }
      color += vec3(0.55, 0.62, 0.85) * uFlash * (0.4 + 0.6 * d.y);
      gl_FragColor = vec4(mix(color, vec3(dot(color, vec3(0.3, 0.55, 0.15))) * vec3(0.9, 0.9, 0.98), uSleep), 1.0);
      #include <colorspace_fragment>
    }`,
};
