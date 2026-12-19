// Shaders GLSL de Ciudad Orbital: Cielo Espacial, Atmósfera Fresnel+Aurora, Asfalto Húmedo con Ondas de Lluvia Neón (onBeforeCompile) y Carteles
import * as THREE from 'three';

export interface WetNeonUniforms {
  uTime: { value: number };
  uRainStrength: { value: number };
  uNeonA: { value: THREE.Color };
  uNeonB: { value: THREE.Color };
}

// Extiende un MeshPhysicalMaterial real con ondas concéntricas de lluvia neón y reflejos dinámicos sin perder PBR
export function enhanceWetNeonMaterial(
  material: THREE.MeshPhysicalMaterial,
  uniforms: WetNeonUniforms,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRainStrength = uniforms.uRainStrength;
    shader.uniforms.uNeonA = uniforms.uNeonA;
    shader.uniforms.uNeonB = uniforms.uNeonB;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWetWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uRainStrength;
        uniform vec3 uNeonA;
        uniform vec3 uNeonB;
        varying vec3 vWetWorldPos;

        float wetHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float rainRippleLayer(vec2 uv, float t) {
          vec2 cell = floor(uv);
          vec2 local = fract(uv) - 0.5;
          float h = wetHash(cell);
          float phase = fract(t * (0.65 + h * 0.55) + h * 6.2831);
          float dist = length(local);
          float ringRadius = phase * 0.48;
          float ring = smoothstep(0.055, 0.0, abs(dist - ringRadius));
          float fade = (1.0 - phase) * (1.0 - phase);
          return ring * fade * step(0.32, h);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Mapeo triplanar ligero sobre la esfera para charcos reflectantes y ondas de lluvia neón
        vec2 ripUvA = vWetWorldPos.xz * 0.32 + vec2(vWetWorldPos.y * 0.14);
        vec2 ripUvB = vWetWorldPos.xy * 0.28 + vec2(vWetWorldPos.z * 0.18);
        float rip = max(
          rainRippleLayer(ripUvA, uTime),
          rainRippleLayer(ripUvB + 3.7, uTime * 1.15)
        ) * uRainStrength;
        float puddle = smoothstep(0.35, 0.85, sin(vWetWorldPos.x * 0.14) * cos(vWetWorldPos.z * 0.14) * 0.5 + 0.5);
        roughnessFactor = clamp(roughnessFactor - puddle * 0.22 * uRainStrength - rip * 0.25, 0.06, 1.0);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 rUv1 = vWetWorldPos.xz * 0.32 + vec2(vWetWorldPos.y * 0.14);
        vec2 rUv2 = vWetWorldPos.xy * 0.28 + vec2(vWetWorldPos.z * 0.18);
        float r1 = rainRippleLayer(rUv1, uTime);
        float r2 = rainRippleLayer(rUv2 + 3.7, uTime * 1.15);
        vec3 rippleGlow = (uNeonA * r1 + uNeonB * r2) * uRainStrength * 0.92;
        float shimmer = (0.5 + 0.5 * sin(vWetWorldPos.x * 0.22 + vWetWorldPos.z * 0.22 + uTime * 1.6));
        totalEmissiveRadiance += rippleGlow + mix(uNeonA, uNeonB, shimmer) * (0.045 * uRainStrength);`,
      );
  };
  material.customProgramCacheKey = () => 'wet-neon-ripples-v2';
}

// Cúpula espacial GLSL 360° con panorama, nebulosa ionizada, corona solar y estrellas centelleantes
export function createSpaceSkyDome(skyPanorama?: THREE.Texture): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const fallbackData = new Uint8Array([8, 10, 22, 255]);
  const fallbackTex = new THREE.DataTexture(fallbackData, 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSkyTex: { value: skyPanorama ?? fallbackTex },
      uHasTex: { value: skyPanorama ? 1.0 : 0.0 },
      uPlanetDir: { value: new THREE.Vector3(0.52, 0.44, -0.73).normalize() },
      uSunDir: { value: new THREE.Vector3(0.75, 0.55, 0.36).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform sampler2D uSkyTex;
      uniform float uHasTex;
      uniform vec3 uPlanetDir;
      uniform vec3 uSunDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vDir);

        float az = atan(dir.z, dir.x);
        float u = abs(az) / 3.14159265;
        float v = clamp(asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265 + 0.5, 0.02, 0.98);

        vec3 baseSpace = mix(vec3(0.014, 0.017, 0.044), vec3(0.048, 0.026, 0.092), smoothstep(-0.35, 0.85, dir.y));
        vec3 pano = texture2D(uSkyTex, vec2(u, v)).rgb;
        vec3 col = mix(baseSpace, pano * 0.9 + baseSpace * 0.28, uHasTex * 0.82);

        // Nebulosa espacial dinámica con deriva lenta
        float drift = uTime * 0.025;
        float band = exp(-abs(dir.y * 2.0 + sin(dir.x * 3.2 + dir.z * 2.1 + drift) * 0.45) * 4.2);
        col += vec3(0.06, 0.016, 0.11) * band;
        col += vec3(0.0, 0.048, 0.085) * band * smoothstep(-0.2, 1.0, sin(dir.z * 4.8 - drift * 1.4));

        // Corona solar / estrella binaria en el horizonte espacial
        float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
        col += vec3(0.75, 0.92, 1.0) * pow(sunDot, 220.0) * 1.4;
        col += vec3(0.28, 0.58, 0.92) * pow(sunDot, 18.0) * 0.22;

        // Estrellas nítidas centelleantes en dos escalas
        vec3 gridA = floor(dir * 230.0);
        float sA = hash31(gridA);
        if (sA > 0.9915) {
          float twinkle = 0.68 + 0.32 * sin(uTime * 2.8 + sA * 64.0);
          col += vec3(0.84, 0.95, 1.0) * twinkle * 0.92;
        }
        vec3 gridB = floor(dir * 110.0);
        float sB = hash31(gridB);
        if (sB > 0.9965) {
          vec3 tint = sB > 0.9984 ? vec3(0.55, 0.96, 1.0) : vec3(1.0, 0.78, 0.92);
          col += tint * 1.1;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1650, 40, 28), material);
  return { mesh, material };
}

// Halo atmosférico espacial avanzado: dispersión Fresnel + ondas de aurora iónica + brillo de horizonte solar
export function createAtmosphereHalo(radius: number): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#00f0ff') },
      uSecondaryColor: { value: new THREE.Color('#ff2e93') },
      uSunDir: { value: new THREE.Vector3(0.75, 0.55, 0.36).normalize() },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocalDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vLocalDir = normalize(position);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec3 vLocalDir;
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uSunDir;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vPosW);
        float ndv = clamp(abs(dot(viewDir, vNormalW)), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.8);
        float aurora = 0.5 + 0.5 * sin(vLocalDir.x * 7.0 + vLocalDir.z * 6.0 + uTime * 0.9 + sin(vLocalDir.y * 5.0));
        float sunGlow = pow(max(0.0, dot(vLocalDir, normalize(uSunDir))), 3.0) * 0.45;
        vec3 col = mix(uColor, uSecondaryColor, aurora * 0.45) + vec3(0.35, 0.8, 1.0) * sunGlow;
        gl_FragColor = vec4(col, rim * (0.44 + aurora * 0.16));
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 34), material);
  return { mesh, material };
}

// Genera textura Canvas de letrero holográfico luminoso para distritos y locales interactivos
export function createBillboardTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  neonHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090916';
  ctx.fillRect(0, 0, 512, 192);

  // Marco neón doble
  ctx.strokeStyle = neonHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 468, 148);

  // Líneas de escaneo holográfico
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 28; y < 166; y += 10) {
    ctx.fillRect(28, y, 456, 3);
  }

  ctx.fillStyle = neonHex;
  ctx.font = 'bold 46px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 94);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillText(subtitle, 256, 142);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
