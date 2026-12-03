import * as THREE from 'three';

/**
 * Dynamic 24-Hour Day-Night Sky Dome Shader:
 * Transitions seamlessly across daylight, golden sunrise/sunset, twilight, and starry moonlit night
 * with physical solar disc, atmospheric Mie halo, subtle high clouds, moon glow, and procedural stars.
 */
export function createSunsetSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.78, 0.14, -0.6).normalize() },
      uMoonDir: { value: new THREE.Vector3(0.78, 0.35, 0.6).normalize() },
      uZenithColor: { value: new THREE.Color(0x1f2338) },
      uMidColor: { value: new THREE.Color(0x7c3e32) },
      uHorizonColor: { value: new THREE.Color(0xd97d42) },
      uSunColor: { value: new THREE.Color(0xffd28a) },
      uNightFactor: { value: 0.0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.1, 1.0);
        float horizonMix = smoothstep(-0.04, 0.24, h);
        float zenithMix = smoothstep(0.16, 0.78, h);

        vec3 sky = mix(uHorizonColor, uMidColor, horizonMix);
        sky = mix(sky, uZenithColor, zenithMix);

        // Solar disc & atmospheric Mie glow (fades cleanly below horizon)
        float sunVis = smoothstep(-0.06, 0.06, uSunDir.y);
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float wideGlow = pow(sunDot, 5.0) * 0.42 * sunVis;
        float coreGlow = pow(sunDot, 48.0) * 0.65 * sunVis;
        float sunDisc = smoothstep(0.9985, 0.9993, sunDot) * 1.45 * sunVis;

        // Soft silver moon & night halo opposite the sun
        float moonVis = smoothstep(0.15, 0.75, uNightFactor) * smoothstep(-0.02, 0.12, uMoonDir.y);
        float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
        float moonHalo = pow(moonDot, 18.0) * 0.28 * moonVis;
        float moonDisc = smoothstep(0.9988, 0.9994, moonDot) * 1.15 * moonVis;
        vec3 moonCol = vec3(0.78, 0.86, 1.0);

        // Procedural pinpoint twinkling starfield visible in upper night sky
        float starMask = smoothstep(0.04, 0.20, h) * smoothstep(0.25, 0.85, uNightFactor);
        float starGlow = 0.0;
        if (starMask > 0.01) {
          vec3 scaled = dir * 145.0;
          vec3 grid = floor(scaled);
          vec3 local = fract(scaled) - 0.5;
          float rnd = hash31(grid);
          if (rnd > 0.986) {
            float d = length(local);
            float dotStar = smoothstep(0.26, 0.04, d);
            float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + rnd * 5.0) + rnd * 90.0);
            starGlow = dotStar * ((rnd - 0.986) / 0.014) * twinkle * starMask * 1.4;
          }
        }

        // Subtle high dusty cloud bands catching ambient light
        float cloudBand = sin(dir.x * 5.0 + uTime * 0.02) * cos(dir.z * 4.0 - uTime * 0.015);
        float cloudMask = smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.28, 0.56, h));
        float clouds = smoothstep(0.15, 0.75, cloudBand * 0.5 + 0.5) * cloudMask * (0.18 * (1.0 - uNightFactor * 0.65));

        vec3 col = sky
          + uSunColor * (wideGlow + coreGlow + sunDisc)
          + moonCol * (moonHalo + moonDisc)
          + vec3(0.88, 0.92, 1.0) * starGlow
          + mix(uHorizonColor, uSunColor, 0.45) * clouds;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Lightweight Volumetric Sunbeam / God-Ray Cone Shader:
 * Designed to stay fast on mid-range GPUs (single-pass additive mesh with soft edge fresnel,
 * longitudinal attenuation, and gentle dust-mote turbulence).
 */
export function createVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xff9c52) },
      uIntensity: { value: 0.22 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        // Soft silhouette falloff so beam edges never look like hard geometry
        float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float edgeFade = pow(facing, 1.65);

        // Axial fade from bright upper source down to soft ground dissipation
        float topFade = smoothstep(1.0, 0.72, vUv.y);
        float bottomFade = smoothstep(0.0, 0.35, vUv.y);

        // Subtle drifting dusty streaks inside the sunbeam
        float streaks = 0.78 + 0.22 * sin(vUv.x * 18.85 + uTime * 0.35 + vUv.y * 4.0);
        float moteDrift = 0.88 + 0.12 * cos(vUv.y * 14.0 - uTime * 0.55);

        float alpha = edgeFade * topFade * bottomFade * streaks * moteDrift * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Lightweight Asphalt Heat Shimmer Ribbon Shader:
 * Simulates rising thermal convection distortion waves hovering just above hot rural asphalt.
 * Uses pure single-pass math (zero extra full-screen FBO passes) for rock-solid mid-range performance.
 */
export function createHeatShimmerMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 1.0 },
      uTint: { value: new THREE.Color(0xffbc78) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float rise = sin(pos.x * 0.85 + uTime * 3.4) * cos(pos.y * 3.2 - uTime * 4.8);
        pos.z += rise * 0.12 * uStrength * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      uniform vec3 uTint;
      varying vec2 vUv;

      void main() {
        float w1 = sin(vUv.x * 38.0 + sin(vUv.y * 9.0 - uTime * 4.6) * 2.1 + uTime * 1.4);
        float w2 = cos(vUv.x * 23.0 - uTime * 2.2 + vUv.y * 14.0);
        float ripple = smoothstep(0.15, 0.95, (w1 * 0.5 + w2 * 0.5) * 0.5 + 0.5);

        float verticalFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);

        float alpha = ripple * verticalFade * edgeFade * 0.14 * uStrength;
        gl_FragColor = vec4(uTint, alpha);
      }
    `,
  });
}

/**
 * Drifting Golden Dust Motes Particle Shader
 */
export function createDustMotesMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffc98b) },
      uPixelRatio: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        p.x += mod(uTime * (0.45 + aSeed * 0.55) + aSeed * 40.0, 48.0) - 24.0;
        p.y += sin(uTime * (0.6 + aSeed) + aSeed * 12.0) * 0.45;
        p.z += cos(uTime * 0.4 + aSeed * 9.0) * 0.6;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((16.0 + aSeed * 18.0) * uPixelRatio / max(-mvPosition.z, 1.0), 1.5, 6.0);
        vAlpha = 0.25 + 0.35 * (sin(uTime * 1.4 + aSeed * 25.0) * 0.5 + 0.5);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(uColor, soft * vAlpha);
      }
    `,
  });
}
