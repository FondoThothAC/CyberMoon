// Megaestructura hueca KINO VICE: Ciudad Orbital (Cyber707)
// 8 biomas con transiciones PBR suaves, red vial conectada sin obstrucciones, 5 micro-negocios entrables 3D y 3 capas
import * as THREE from 'three';
import biomesJson from '../data/biomas.json';
import type { BiomesData, BiomeConfig, OrbitalLayer, SphericalCollider } from './types';
import type { TextureLibrary } from './textures';
import {
  createAtmosphereHalo,
  createBillboardTexture,
  createSpaceSkyDome,
  enhanceWetNeonMaterial,
  type WetNeonUniforms,
} from './orbitalShaders';

export const BIOMES_DATA = biomesJson as BiomesData;
export const ORBITAL_MERIDIAN_LONS = [30, 90, 150, 210, 270, 330];

export interface ForceFieldShaft {
  id: string;
  normal: THREE.Vector3;
  label: string;
}

export interface StuntRamp {
  normal: THREE.Vector3;
  forward: THREE.Vector3;
  position: THREE.Vector3;
}

export interface LoreTerminal {
  id: string;
  title: string;
  text: string;
  sectorId: string;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  layer: 'surface' | 'subcity' | 'core';
  mesh: THREE.Group;
}

export interface BreakableCrate {
  id: string;
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  layer: 'surface' | 'subcity';
  alive: boolean;
  respawnTimer: number;
}

export interface OrbitShip {
  mesh: THREE.Group;
  axis: THREE.Vector3;
  startPos: THREE.Vector3;
  speed: number;
  angle: number;
}

export type MicroBusinessCategory = 'ramen' | 'bar' | 'shop' | 'clinic' | 'blackmarket';

export interface OrbitalInterior {
  id: string;
  name: string;
  category: MicroBusinessCategory;
  sectorName: string;
  accentHex: number;
  layer: 'surface' | 'subcity';
  doorNormal: THREE.Vector3;
  doorPosition: THREE.Vector3;
  exitNormal: THREE.Vector3;
  interiorOrigin: THREE.Vector3;
  roomHalfW: number;
  roomHalfD: number;
  playerSpawnPos: THREE.Vector3;
  exitDoorPos: THREE.Vector3;
  counterPos: THREE.Vector3;
  counterPrompt: string;
}

export interface OrbitalWorldData {
  group: THREE.Group;
  planetRadius: number;
  sublevelRadius: number;
  coreRadius: number;
  skyMaterial: THREE.ShaderMaterial;
  atmosphereMaterial: THREE.ShaderMaterial;
  wetUniforms: WetNeonUniforms;
  coreOrb: THREE.Mesh;
  orbitalRing: THREE.Mesh;
  forceFieldShafts: ForceFieldShaft[];
  stuntRamps: StuntRamp[];
  loreTerminals: LoreTerminal[];
  crates: BreakableCrate[];
  interiors: OrbitalInterior[];
  colliders: SphericalCollider[];
  getNearbyColliders: (normal: THREE.Vector3, layer: OrbitalLayer) => SphericalCollider[];
  orbitShips: OrbitShip[];
  returnBeaconNormal: THREE.Vector3;
  spawnNormal: THREE.Vector3;
  spaceportShipNormal: THREE.Vector3;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const POLAR_CAP_SIN = Math.sin((35 * Math.PI) / 180); // ±35° para casquetes norte y sur

// Clasificación oficial Cyber707: 2 casquetes polares (Congelado / Sub-ciudad) + 6 gajos ecuatoriales de 60°
export function getBiomeAtDirection(dir: THREE.Vector3): BiomeConfig {
  const ny = THREE.MathUtils.clamp(dir.y, -1, 1);
  if (ny > POLAR_CAP_SIN) {
    return BIOMES_DATA.biomes.find((b) => b.region === 'north_cap') ?? BIOMES_DATA.biomes[0];
  }
  if (ny < -POLAR_CAP_SIN) {
    return BIOMES_DATA.biomes.find((b) => b.region === 'south_cap') ?? BIOMES_DATA.biomes[1];
  }

  let lon = Math.atan2(dir.z, dir.x); // -PI..PI
  if (lon < 0) lon += Math.PI * 2; // 0..2PI
  const wedgeIdx = Math.floor((lon / (Math.PI * 2)) * 6) % 6;
  return (
    BIOMES_DATA.biomes.find((b) => b.region === 'wedge' && b.wedgeIndex === wedgeIdx) ??
    BIOMES_DATA.biomes[2]
  );
}

// Convierte latitud y longitud en grados a vector normal unitario
export function latLonToNormal(latDeg: number, lonDeg: number): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return new THREE.Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    Math.cos(lat) * Math.sin(lon),
  ).normalize();
}

// Comprueba si una posición sobre la esfera pertenece a la red vial conectada (Bulevar Ecuatorial, 6 Avenidas Meridianas o Anillos Polares)
export function isOnOrbitalStreet(n: THREE.Vector3, extraMarginRad = 0): boolean {
  const ny = THREE.MathUtils.clamp(n.y, -1, 1);
  const latDeg = (Math.asin(ny) * 180) / Math.PI;
  const marginDeg = (extraMarginRad * 180) / Math.PI;

  // 1. Gran Bulevar Ecuatorial (lat ±3.8°)
  if (Math.abs(latDeg) < 3.8 + marginDeg) return true;

  // 2. Anillos Polares Norte y Sur (lat ±35°, ancho ±2.4°)
  if (Math.abs(Math.abs(latDeg) - 35) < 2.4 + marginDeg) return true;

  // 3. 6 Avenidas Meridianas conectando todos los gajos con los casquetes polares
  if (Math.abs(latDeg) < 68) {
    let lonDeg = (Math.atan2(n.z, n.x) * 180) / Math.PI;
    if (lonDeg < 0) lonDeg += 360;
    const cosLat = Math.max(0.28, Math.cos((latDeg * Math.PI) / 180));
    const halfWidthDeg = (2.6 + marginDeg) / cosLat;
    for (const mLon of ORBITAL_MERIDIAN_LONS) {
      let diff = Math.abs(lonDeg - mLon);
      if (diff > 180) diff = 360 - diff;
      if (diff < halfWidthDeg) return true;
    }
  }
  return false;
}

// Transición PBR suave entre los 8 biomas (sin cortes bruscos en los vértices del planeta)
const _wedgeColors: THREE.Color[] = [];
const _northCol = new THREE.Color();
const _southCol = new THREE.Color();
const _blendTmpA = new THREE.Color();
const _blendTmpB = new THREE.Color();

function initBiomeColorCache() {
  if (_wedgeColors.length > 0) return;
  const north = BIOMES_DATA.biomes.find((b) => b.region === 'north_cap') ?? BIOMES_DATA.biomes[0];
  const south = BIOMES_DATA.biomes.find((b) => b.region === 'south_cap') ?? BIOMES_DATA.biomes[1];
  _northCol.set(north.ground).lerp(new THREE.Color('#ffffff'), 0.14);
  _southCol.set(south.ground).lerp(new THREE.Color('#ffffff'), 0.1);
  for (let w = 0; w < 6; w++) {
    const b = BIOMES_DATA.biomes.find((x) => x.region === 'wedge' && x.wedgeIndex === w) ?? BIOMES_DATA.biomes[2];
    _wedgeColors.push(new THREE.Color(b.ground).lerp(new THREE.Color('#ffffff'), 0.12));
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleBlendedBiomeColor(dir: THREE.Vector3, out: THREE.Color): THREE.Color {
  initBiomeColorCache();
  let lon = Math.atan2(dir.z, dir.x);
  if (lon < 0) lon += Math.PI * 2;
  const sectorFloat = (lon / (Math.PI * 2)) * 6;
  const wIdx = Math.floor(sectorFloat) % 6;
  const frac = sectorFloat - Math.floor(sectorFloat); // 0..1 dentro del gajo de 60°

  // Suavizado angular de 14% en los bordes de cada gajo
  const feather = 0.14;
  _blendTmpA.copy(_wedgeColors[wIdx]);
  if (frac < feather) {
    const prevIdx = (wIdx + 5) % 6;
    const t = smoothstep(0, feather, frac);
    _blendTmpA.copy(_wedgeColors[prevIdx]).lerp(_wedgeColors[wIdx], 0.5 + 0.5 * t);
  } else if (frac > 1 - feather) {
    const nextIdx = (wIdx + 1) % 6;
    const t = smoothstep(1 - feather, 1, frac);
    _blendTmpA.copy(_wedgeColors[wIdx]).lerp(_wedgeColors[nextIdx], 0.5 * t);
  }

  // Mezcla polar suave con los casquetes Norte y Sur
  const ny = THREE.MathUtils.clamp(dir.y, -1, 1);
  const northMix = smoothstep(POLAR_CAP_SIN - 0.13, POLAR_CAP_SIN + 0.13, ny);
  const southMix = smoothstep(-POLAR_CAP_SIN + 0.13, -POLAR_CAP_SIN - 0.13, ny);

  out.copy(_blendTmpA);
  if (northMix > 0) out.lerp(_northCol, northMix);
  if (southMix > 0) out.lerp(_southCol, southMix);

  // Oscurecer ligeramente el pavimento sobre calles para mayor contraste de reflejos neón
  if (isOnOrbitalStreet(dir)) {
    _blendTmpB.setHex(0x161a24);
    out.lerp(_blendTmpB, 0.58);
  }
  return out;
}

// Clave de cubeta angular para búsqueda O(1) de colisiones en esfera con 1,000+ torres
const LAT_BINS = 18;
const LON_BINS = 36;
function getSpatialBucketCoords(n: THREE.Vector3): [number, number] {
  const lat = Math.asin(THREE.MathUtils.clamp(n.y, -1, 1));
  let lon = Math.atan2(n.z, n.x);
  if (lon < 0) lon += Math.PI * 2;
  const latIdx = Math.min(LAT_BINS - 1, Math.max(0, Math.floor(((lat + Math.PI / 2) / Math.PI) * LAT_BINS)));
  const lonIdx = Math.floor((lon / (Math.PI * 2)) * LON_BINS) % LON_BINS;
  return [latIdx, lonIdx];
}

export function buildOrbitalWorld(textures: TextureLibrary): OrbitalWorldData {
  const group = new THREE.Group();
  const R = BIOMES_DATA.planetRadius; // 260 m
  const Rsub = BIOMES_DATA.sublevelRadius; // 185 m
  const Rcore = BIOMES_DATA.coreRadius; // 72 m

  const colliders: SphericalCollider[] = [];
  const surfaceGrid = new Map<number, SphericalCollider[]>();
  const subcityGrid = new Map<number, SphericalCollider[]>();

  const registerCollider = (col: SphericalCollider) => {
    colliders.push(col);
    const [la, lo] = getSpatialBucketCoords(col.normal);
    const grid = col.layer === 'subcity' ? subcityGrid : surfaceGrid;
    for (let dla = -1; dla <= 1; dla++) {
      const nla = Math.max(0, Math.min(LAT_BINS - 1, la + dla));
      for (let dlo = -1; dlo <= 1; dlo++) {
        const nlo = (lo + dlo + LON_BINS) % LON_BINS;
        const key = nla * 100 + nlo;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(col);
      }
    }
  };

  const getNearbyColliders = (normal: THREE.Vector3, layer: OrbitalLayer): SphericalCollider[] => {
    if (layer === 'core') return [];
    const [la, lo] = getSpatialBucketCoords(normal);
    const grid = layer === 'subcity' ? subcityGrid : surfaceGrid;
    return grid.get(la * 100 + lo) ?? [];
  };

  const stuntRamps: StuntRamp[] = [];
  const loreTerminals: LoreTerminal[] = [];
  const crates: BreakableCrate[] = [];
  const interiors: OrbitalInterior[] = [];

  let seed = 7077;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const alignOnSphere = (obj: THREE.Object3D, normal: THREE.Vector3, radius: number, yaw = 0) => {
    obj.position.copy(normal).multiplyScalar(radius);
    const q = new THREE.Quaternion().setFromUnitVectors(WORLD_UP, normal);
    if (yaw !== 0) {
      q.multiply(new THREE.Quaternion().setFromAxisAngle(WORLD_UP, yaw));
    }
    obj.quaternion.copy(q);
  };

  const alignWithTangentForward = (
    obj: THREE.Object3D,
    normal: THREE.Vector3,
    tangentFwd: THREE.Vector3,
    radius: number,
  ) => {
    obj.position.copy(normal).multiplyScalar(radius);
    const fwd = tangentFwd.clone().projectOnPlane(normal).normalize();
    if (fwd.lengthSq() < 0.0001) fwd.set(0, 0, 1).projectOnPlane(normal).normalize();
    const left = new THREE.Vector3().crossVectors(normal, fwd).normalize();
    const m = new THREE.Matrix4().makeBasis(left, normal, fwd);
    obj.quaternion.setFromRotationMatrix(m);
  };

  // Uniforms PBR compartidos para ondas de lluvia y reflejos neón en el pavimento mojado
  const wetUniforms: WetNeonUniforms = {
    uTime: { value: 0 },
    uRainStrength: { value: 0.9 },
    uNeonA: { value: new THREE.Color('#00f0ff') },
    uNeonB: { value: new THREE.Color('#ff2e93') },
  };

  // ==================== 1. CIELO ESPACIAL + HALO FRESNEL & AURORA ====================
  const { mesh: skyMesh, material: skyMaterial } = createSpaceSkyDome(textures.cyberSkybox);
  group.add(skyMesh);

  const { mesh: atmoMesh, material: atmosphereMaterial } = createAtmosphereHalo(R + 38);
  group.add(atmoMesh);

  const orbitalRing = new THREE.Mesh(
    new THREE.TorusGeometry(R + 96, 2.2, 12, 128),
    new THREE.MeshStandardMaterial({
      color: 0x26293d,
      emissive: 0x00f0ff,
      emissiveIntensity: 0.95,
      metalness: 0.85,
      roughness: 0.25,
    }),
  );
  orbitalRing.rotation.x = Math.PI * 0.36;
  orbitalRing.rotation.y = 0.25;
  group.add(orbitalRing);

  // ==================== 2. CORTEZA EXTERIOR (R=260m) CON MEZCLA SUAVE DE 8 BIOMAS + SHADER MOJADO ====================
  const crustGeo = new THREE.SphereGeometry(R, 112, 76);
  const posAttr = crustGeo.attributes.position;
  const colorArr = new Float32Array(posAttr.count * 3);
  const tmpDir = new THREE.Vector3();
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    tmpDir.fromBufferAttribute(posAttr, i).normalize();
    sampleBlendedBiomeColor(tmpDir, tmpCol);
    colorArr[i * 3] = tmpCol.r;
    colorArr[i * 3 + 1] = tmpCol.g;
    colorArr[i * 3 + 2] = tmpCol.b;
  }
  crustGeo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));

  const crustWetMap = textures.cyberWetStreet.map.clone();
  crustWetMap.repeat.set(42, 24);
  crustWetMap.needsUpdate = true;
  const crustBump = textures.cyberWetStreet.bumpMap.clone();
  crustBump.repeat.set(42, 24);
  crustBump.needsUpdate = true;
  const crustRough = textures.cyberWetStreet.roughnessMap.clone();
  crustRough.repeat.set(42, 24);
  crustRough.needsUpdate = true;
  const crustEmis = textures.cyberWetStreet.emissiveMap.clone();
  crustEmis.repeat.set(42, 24);
  crustEmis.needsUpdate = true;

  const crustMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: crustWetMap,
    bumpMap: crustBump,
    bumpScale: 0.22,
    roughnessMap: crustRough,
    roughness: 0.42,
    metalness: 0.34,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: crustEmis,
    emissiveIntensity: 0.58,
  });
  enhanceWetNeonMaterial(crustMat, wetUniforms);
  const crustMesh = new THREE.Mesh(crustGeo, crustMat);
  crustMesh.receiveShadow = true;
  group.add(crustMesh);

  // Materiales compartidos PBR y neón
  const ringNeonCyan = new THREE.MeshStandardMaterial({
    color: 0x00d8ee,
    emissive: 0x00c8e0,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  const ringNeonMag = new THREE.MeshStandardMaterial({
    color: 0xe62e84,
    emissive: 0xd92678,
    emissiveIntensity: 0.68,
    roughness: 0.25,
  });
  const ringNeonGold = new THREE.MeshStandardMaterial({
    color: 0xe8b83a,
    emissive: 0xd9a82b,
    emissiveIntensity: 0.68,
    roughness: 0.25,
  });

  const metalPbrMat = new THREE.MeshStandardMaterial({
    map: textures.cyberMetal.map,
    bumpMap: textures.cyberMetal.bumpMap,
    bumpScale: 0.25,
    roughnessMap: textures.cyberMetal.roughnessMap,
    roughness: 0.55,
    metalness: 0.78,
  });

  const alleyStoreMat = new THREE.MeshStandardMaterial({
    map: textures.cyberAlleyStorefront.map,
    bumpMap: textures.cyberAlleyStorefront.bumpMap,
    bumpScale: 0.22,
    roughnessMap: textures.cyberAlleyStorefront.roughnessMap,
    roughness: 0.62,
    metalness: 0.35,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: textures.cyberAlleyStorefront.emissiveMap,
    emissiveIntensity: 1.55,
  });

  const wetPlazaMat = new THREE.MeshPhysicalMaterial({
    map: textures.cyberWetStreet.map,
    bumpMap: textures.cyberWetStreet.bumpMap,
    bumpScale: 0.16,
    roughnessMap: textures.cyberWetStreet.roughnessMap,
    roughness: 0.25,
    metalness: 0.38,
    clearcoat: 0.94,
    clearcoatRoughness: 0.1,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: textures.cyberWetStreet.emissiveMap,
    emissiveIntensity: 1.15,
  });
  enhanceWetNeonMaterial(wetPlazaMat, wetUniforms);

  const billboardMats = textures.cyberBillboards.map(
    (tex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.DoubleSide,
      }),
  );

  // ==================== 2B. RED VIAL CONECTADA: BULEVAR ECUATORIAL + 6 AVENIDAS MERIDIANAS + FAROLAS ====================
  // Bulevar Ecuatorial: bordes neón + carril central dorado
  for (const offset of [-13.5, 13.5]) {
    const curb = new THREE.Mesh(new THREE.TorusGeometry(R + 0.22, 0.36, 8, 144), ringNeonCyan);
    curb.rotation.x = Math.PI / 2;
    curb.position.y = offset;
    group.add(curb);
  }
  const eqCenterLine = new THREE.Mesh(new THREE.TorusGeometry(R + 0.18, 0.16, 6, 144), ringNeonGold);
  eqCenterLine.rotation.x = Math.PI / 2;
  group.add(eqCenterLine);

  // Anillos Polares (±35°) con bordes neón dobles
  const capRadius = Math.cos((35 * Math.PI) / 180) * (R + 0.22);
  const capY = Math.sin((35 * Math.PI) / 180) * (R + 0.22);
  for (const s of [1, -1]) {
    for (const dr of [-6.5, 6.5]) {
      const polarRing = new THREE.Mesh(
        new THREE.TorusGeometry(capRadius + dr * 0.55, 0.3, 8, 108),
        ringNeonMag,
      );
      polarRing.rotation.x = Math.PI / 2;
      polarRing.position.y = s * (capY + dr * 0.72);
      group.add(polarRing);
    }
  }

  // 6 Avenidas Meridianas (carriles norte-sur conectando los 6 gajos y los 2 casquetes)
  const roadStripGeo = new THREE.BoxGeometry(16, 0.24, 15.5);
  const curbGeo = new THREE.BoxGeometry(0.45, 0.42, 15.5);
  const lampPoleGeo = new THREE.CylinderGeometry(0.16, 0.22, 7.6, 7);
  lampPoleGeo.translate(0, 3.8, 0);
  const lampHeadGeo = new THREE.BoxGeometry(2.1, 0.34, 0.65);

  const roadTransforms: THREE.Matrix4[] = [];
  const lampPoleMatrices: THREE.Matrix4[] = [];
  const lampGlowMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // Segmentos de pavimento + farolas a lo largo del Bulevar Ecuatorial (cada 5°)
  for (let lon = 0; lon < 360; lon += 5) {
    const n = latLonToNormal(0, lon);
    const east = new THREE.Vector3(-Math.sin((lon * Math.PI) / 180), 0, Math.cos((lon * Math.PI) / 180)).normalize();
    alignWithTangentForward(dummy, n, east, R - 0.04);
    dummy.scale.set(1.5, 1, 1.55);
    dummy.updateMatrix();
    roadTransforms.push(dummy.matrix.clone());

    // Farolas cyberpunk en ambas aceras cada 15°
    if (lon % 15 === 0) {
      for (const side of [-1, 1] as const) {
        const lampN = latLonToNormal(side * 3.15, lon);
        alignWithTangentForward(dummy, lampN, east, R);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoleMatrices.push(dummy.matrix.clone());

        dummy.position.addScaledVector(lampN, 7.6);
        dummy.updateMatrix();
        lampGlowMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // Segmentos de pavimento + farolas a lo largo de las 6 Avenidas Meridianas
  for (const mLon of ORBITAL_MERIDIAN_LONS) {
    for (let lat = -60; lat <= 60; lat += 4) {
      if (Math.abs(lat) < 4) continue; // Cruce con bulevar ecuatorial ya cubierto
      const n = latLonToNormal(lat, mLon);
      const north = new THREE.Vector3(0, 1, 0).projectOnPlane(n).normalize();
      alignWithTangentForward(dummy, n, north, R - 0.04);
      dummy.scale.set(1.05, 1, 1.25);
      dummy.updateMatrix();
      roadTransforms.push(dummy.matrix.clone());

      if (Math.abs(lat) % 12 === 0) {
        const cosLat = Math.max(0.32, Math.cos((lat * Math.PI) / 180));
        for (const side of [-1, 1] as const) {
          const lampN = latLonToNormal(lat, mLon + (side * 2.1) / cosLat);
          alignWithTangentForward(dummy, lampN, north, R);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          lampPoleMatrices.push(dummy.matrix.clone());

          dummy.position.addScaledVector(lampN, 7.6);
          dummy.updateMatrix();
          lampGlowMatrices.push(dummy.matrix.clone());
        }
      }
    }
  }

  // Instanciar toda la red de calles húmedas + farolas en solo 3 draw calls
  if (roadTransforms.length > 0) {
    const roadInst = new THREE.InstancedMesh(roadStripGeo, wetPlazaMat, roadTransforms.length);
    roadInst.receiveShadow = true;
    roadTransforms.forEach((m, i) => roadInst.setMatrixAt(i, m));
    roadInst.instanceMatrix.needsUpdate = true;
    roadInst.computeBoundingSphere();
    group.add(roadInst);
  }
  if (lampPoleMatrices.length > 0) {
    const poleInst = new THREE.InstancedMesh(lampPoleGeo, metalPbrMat, lampPoleMatrices.length);
    const glowInst = new THREE.InstancedMesh(lampHeadGeo, ringNeonCyan, lampGlowMatrices.length);
    lampPoleMatrices.forEach((m, i) => poleInst.setMatrixAt(i, m));
    lampGlowMatrices.forEach((m, i) => glowInst.setMatrixAt(i, m));
    poleInst.instanceMatrix.needsUpdate = true;
    glowInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    glowInst.computeBoundingSphere();
    group.add(poleInst, glowInst);
  }
  // Evitar variable no usada curbGeo al mantenerla disponible si hace falta
  curbGeo.dispose();

  // ==================== 3. PUNTOS CLAVE Y 4 POZOS DE CAMPO DE FUERZA ====================
  const spawnNormal = latLonToNormal(0, 30); // Cruce Bulevar Ecuatorial × Callejón Neón
  const returnBeaconNormal = latLonToNormal(-2.2, 26.2); // Baliza Sonora 1958 sobre el Bulevar
  const spaceportShipNormal = latLonToNormal(8, 150);

  const forceFieldShafts: ForceFieldShaft[] = [
    { id: 'shaft_neon', normal: latLonToNormal(11.5, 30), label: 'Pozo Centro de Neón' },
    { id: 'shaft_spaceport', normal: latLonToNormal(8, 158), label: 'Pozo Puerto Espacial' },
    { id: 'shaft_frozen', normal: latLonToNormal(58, 30), label: 'Pozo Sector Congelado' },
    { id: 'shaft_undercity', normal: latLonToNormal(-58, 30), label: 'Pozo Sur Sub-ciudad' },
  ];

  const shaftBeamMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shaftCoreMat = new THREE.MeshBasicMaterial({
    color: 0xff2e93,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  forceFieldShafts.forEach((shaft) => {
    const shaftGroup = new THREE.Group();
    const height = R - Rcore + 26;
    const midR = (R + Rcore) * 0.5 + 8;

    const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, height, 20, 1, true), shaftBeamMat);
    const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, height, 14, 1, true), shaftCoreMat);
    shaftGroup.add(outerBeam, innerBeam);

    for (let r = Rcore + 6; r <= R + 4; r += 26) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(9.0, 0.85, 10, 24), metalPbrMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = r - midR;
      shaftGroup.add(collar);

      const neonRing = new THREE.Mesh(
        new THREE.TorusGeometry(8.3, 0.28, 8, 24),
        r > Rsub ? ringNeonCyan : ringNeonMag,
      );
      neonRing.rotation.x = Math.PI / 2;
      neonRing.position.y = r - midR;
      shaftGroup.add(neonRing);
    }

    alignOnSphere(shaftGroup, shaft.normal, midR);
    group.add(shaftGroup);
  });

  // Baliza holográfica de regreso a Sonora 1958
  {
    const beacon = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.5, 0.9, 16), metalPbrMat);
    base.position.y = 0.45;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, 0.22, 10, 28),
      ringNeonGold,
    );
    ring.position.y = 3.1;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.0),
      new THREE.MeshBasicMaterial({
        map: createBillboardTexture('SONORA 1958', 'PULSA [F] PARA VOLVER', '#ffd54f', '#00f0ff'),
        side: THREE.DoubleSide,
      }),
    );
    sign.position.y = 6.0;
    beacon.add(base, ring, sign);
    alignOnSphere(beacon, returnBeaconNormal, R);
    group.add(beacon);
  }

  // ==================== 4. DISTRITO HÉROE: CALLEJÓN NEÓN + 5 MICRO-NEGOCIOS ENTRABLES 3D ====================
  const heroFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.cyberFacade.map,
    bumpMap: textures.cyberFacade.bumpMap,
    bumpScale: 0.35,
    roughnessMap: textures.cyberFacade.roughnessMap,
    roughness: 0.48,
    metalness: 0.52,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: textures.cyberFacade.emissiveMap,
    emissiveIntensity: 1.55,
  });

  // Construir edificios del Callejón Neón dejando paso libre por el Bulevar Ecuatorial (lat ±3.8°) y la Avenida 30°
  {
    const alleyUp = spawnNormal.clone();
    const alleyFwd = new THREE.Vector3(0, 1, 0).projectOnPlane(alleyUp).normalize();
    const alleyRight = new THREE.Vector3().crossVectors(alleyFwd, alleyUp).normalize();

    const tangentToNormal = (tx: number, tz: number): THREE.Vector3 =>
      alleyUp
        .clone()
        .multiplyScalar(R)
        .addScaledVector(alleyRight, tx)
        .addScaledVector(alleyFwd, tz)
        .normalize();

    const alleySides = [-1, 1] as const;
    for (let row = -5; row <= 5; row++) {
      const tz = row * 14.0;
      // Dejar cruce abierto del Bulevar Ecuatorial (row 0) y del Pozo Norte (row 3..4)
      if (row === 0 || row === 4) continue;

      for (const side of alleySides) {
        const tx = side * (16.5 + (Math.abs(row) % 2) * 1.8);
        const n = tangentToNormal(tx, tz);
        const locLeft = new THREE.Vector3().crossVectors(n, alleyFwd).normalize();
        const locFwd = new THREE.Vector3().crossVectors(locLeft, n).normalize();

        const bGroup = new THREE.Group();
        const w = 10 + ((Math.abs(row * 7 + side) % 3) * 2.0);
        const d = 10.5;
        const podiumH = 11.5;
        const upperH = 38 + ((Math.abs(row * 13 + side * 5) % 6) * 10);

        const podium = new THREE.Mesh(new THREE.BoxGeometry(w, podiumH, d), alleyStoreMat);
        podium.position.y = podiumH * 0.5 - 1.0;
        podium.castShadow = true;
        podium.receiveShadow = true;
        bGroup.add(podium);

        const tower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, upperH, d * 0.88), heroFacadeMat);
        tower.position.y = podiumH + upperH * 0.5 - 1.0;
        tower.castShadow = true;
        tower.receiveShadow = true;
        bGroup.add(tower);

        const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 5.5, d * 0.64), metalPbrMat);
        crown.position.y = podiumH + upperH + 1.6;
        bGroup.add(crown);

        const trimMat = (row + side) % 2 === 0 ? ringNeonCyan : ringNeonMag;
        const neonBand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.55, d * 0.92), trimMat);
        neonBand.position.y = podiumH + 0.1;
        bGroup.add(neonBand);

        const topNeon = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.65, d * 0.68), trimMat);
        topNeon.position.y = podiumH + upperH + 4.5;
        bGroup.add(topNeon);

        const signMat = billboardMats[Math.abs(row * 3 + (side > 0 ? 1 : 0)) % billboardMats.length];
        const signH = 8.5 + (Math.abs(row) % 3) * 2.8;
        const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, signH), signMat);
        signMesh.position.set(side * (w * 0.5 + 1.8), podiumH + 5 + (Math.abs(row) % 3) * 8, 0);
        signMesh.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        bGroup.add(signMesh);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 0.35), metalPbrMat);
        strut.position.set(side * (w * 0.5 + 0.8), signMesh.position.y, 0);
        bGroup.add(strut);

        bGroup.position.copy(n).multiplyScalar(R);
        const basis = new THREE.Matrix4().makeBasis(locLeft, n, locFwd);
        bGroup.quaternion.setFromRotationMatrix(basis);
        group.add(bGroup);

        registerCollider({
          normal: n.clone(),
          baseRadius: Math.max(w, d) * 0.58,
          height: podiumH + upperH + 4.5,
          layer: 'surface',
        });
      }
    }

    // 6 Puentes aéreos iluminados cruzando por encima del Callejón Neón
    const bridgeConfigs: [number, number][] = [
      [-36, 20],
      [-15, 27],
      [14, 19],
      [34, 34],
      [-24, 46],
      [25, 52],
    ];
    bridgeConfigs.forEach(([tz, elev], idx) => {
      const n = tangentToNormal(0, tz);
      const locLeft = new THREE.Vector3().crossVectors(n, alleyFwd).normalize();
      const locFwd = new THREE.Vector3().crossVectors(locLeft, n).normalize();

      const bridge = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(30, 2.4, 4.2), metalPbrMat);
      const railL = new THREE.Mesh(new THREE.BoxGeometry(30, 0.35, 0.3), idx % 2 === 0 ? ringNeonCyan : ringNeonMag);
      railL.position.set(0, -1.25, 2.0);
      const railR = railL.clone();
      railR.position.z = -2.0;

      const hangSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), billboardMats[idx % billboardMats.length]);
      hangSign.position.set(0, -3.9, 0);

      bridge.add(deck, railL, railR, hangSign);
      bridge.position.copy(n).multiplyScalar(R + elev);
      const basis = new THREE.Matrix4().makeBasis(locLeft, n, locFwd);
      bridge.quaternion.setFromRotationMatrix(basis);
      group.add(bridge);
    });

    const alleyLights: [number, number, number, number][] = [
      [0, -14, 11, 0x00f0ff],
      [0, 6, 13, 0xff2e93],
      [0, 26, 14, 0xffd86b],
      [0, -34, 12, 0x7cfcff],
    ];
    alleyLights.forEach(([tx, tz, elev, hex]) => {
      const pLight = new THREE.PointLight(hex, 28, 62, 1.4);
      pLight.position.copy(tangentToNormal(tx, tz)).multiplyScalar(R + elev);
      group.add(pLight);
    });
  }

  // ==================== 4B. 5 MICRO-NEGOCIOS ENTRABLES (FACHADAS EN CALLE + INTERIORES 3D AMUEBLADOS) ====================
  interface MicroBizSpec {
    id: string;
    name: string;
    subtitle: string;
    category: MicroBusinessCategory;
    sectorName: string;
    accentHex: number;
    accentCss: string;
    secondaryCss: string;
    layer: 'surface' | 'subcity';
    doorLat: number;
    doorLon: number;
    streetOutLat: number;
    streetOutLon: number;
    counterPrompt: string;
  }

  const microBizSpecs: MicroBizSpec[] = [
    {
      id: 'biz_int_ramen',
      name: 'Ramen Noodle 707',
      subtitle: 'PULSA [F] PARA ENTRAR',
      category: 'ramen',
      sectorName: 'Callejón Neón',
      accentHex: 0xff8c42,
      accentCss: '#ff8c42',
      secondaryCss: '#ff2e93',
      layer: 'surface',
      doorLat: 2.2,
      doorLon: 32.3,
      streetOutLat: 1.8,
      streetOutLon: 31.3,
      counterPrompt: '[F] Pedir Ramen Cibernético (+50 HP y Turbo · $60 MXN)',
    },
    {
      id: 'biz_int_bar',
      name: 'Bar Neón 707',
      subtitle: 'CLUB HOLOGRÁFICO · [F]',
      category: 'bar',
      sectorName: 'Centro de Neón',
      accentHex: 0xff2e93,
      accentCss: '#ff2e93',
      secondaryCss: '#00f0ff',
      layer: 'surface',
      doorLat: -2.2,
      doorLon: 32.3,
      streetOutLat: -1.8,
      streetOutLon: 31.3,
      counterPrompt: '[F] Cobrar propinas / Trago Neón (+$180 MXN o +35 HP)',
    },
    {
      id: 'biz_int_shop',
      name: 'Armería & Taller 707',
      subtitle: 'MEJORAS Y NAVES · [F]',
      category: 'shop',
      sectorName: 'Bulevar Ecuatorial',
      accentHex: 0x00f0ff,
      accentCss: '#00f0ff',
      secondaryCss: '#ffd54f',
      layer: 'surface',
      doorLat: -3.2,
      doorLon: 35.5,
      streetOutLat: -2.2,
      streetOutLon: 35.5,
      counterPrompt: '[F] Abrir Taller Orbital, Pinturas y Mejoras',
    },
    {
      id: 'biz_int_clinic',
      name: 'Clínica Ciber-Med',
      subtitle: 'SALUD Y ESCUDO · [F]',
      category: 'clinic',
      sectorName: 'Avenida Norte 30°',
      accentHex: 0x7cffb2,
      accentCss: '#7cffb2',
      secondaryCss: '#00f0ff',
      layer: 'surface',
      doorLat: 6.4,
      doorLon: 32.3,
      streetOutLat: 6.4,
      streetOutLon: 31.2,
      counterPrompt: '[F] Curación Ciber-Med Total + Escudo ($80 MXN)',
    },
    {
      id: 'biz_int_blackmarket',
      name: 'Mercado Negro 707',
      subtitle: 'CONTRABANDO SUB-CIUDAD · [F]',
      category: 'blackmarket',
      sectorName: 'Bóveda Sub-ciudad',
      accentHex: 0xb388ff,
      accentCss: '#b388ff',
      secondaryCss: '#ff8a65',
      layer: 'subcity',
      doorLat: 9.5,
      doorLon: 32.0,
      streetOutLat: 9.5,
      streetOutLon: 30.8,
      counterPrompt: '[F] Vender datos encriptados (+$320 MXN)',
    },
  ];

  microBizSpecs.forEach((spec, idx) => {
    const layerR = spec.layer === 'subcity' ? Rsub : R;
    const doorNormal = latLonToNormal(spec.doorLat, spec.doorLon);
    const exitNormal = latLonToNormal(spec.streetOutLat, spec.streetOutLon);
    const faceDir = exitNormal.clone().sub(doorNormal).projectOnPlane(doorNormal).normalize();

    // 1) Fachada luminosa a nivel de calle con arco de entrada abierto y neón
    const storefront = new THREE.Group();
    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      emissive: spec.accentHex,
      emissiveIntensity: 0.92,
      roughness: 0.22,
    });
    const darkShellMat = new THREE.MeshStandardMaterial({
      color: 0x161a29,
      roughness: 0.52,
      metalness: 0.55,
    });

    // Kiosko / tienda exterior compacta con puerta brillante orientada hacia la calle (+Z)
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.4, 5.2), darkShellMat);
    body.position.set(0, 2.7, -1.6);
    storefront.add(body);

    // Marco de puerta luminoso (portal abierto)
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 0.45), accentMat);
    frameTop.position.set(0, 3.45, 1.05);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.5, 0.45), accentMat);
    frameL.position.set(-1.48, 1.75, 1.05);
    const frameR = frameL.clone();
    frameR.position.x = 1.48;

    // Fondo luminoso del umbral (sensación de interior encendido)
    const portalGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.65, 3.25),
      new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    portalGlow.position.set(0, 1.65, 1.02);

    // Toldo + letrero gigante legible desde la calle
    const awning = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.28, 2.1), accentMat);
    awning.position.set(0, 4.15, 1.4);
    awning.rotation.x = 0.14;

    const signTex = createBillboardTexture(spec.name.toUpperCase(), spec.subtitle, spec.accentCss, spec.secondaryCss);
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 2.1),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
    );
    signBoard.position.set(0, 5.9, 1.15);

    // Alfombra holográfica en el suelo frente a la puerta
    const matPad = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.4),
      new THREE.MeshBasicMaterial({
        color: spec.accentHex,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
      }),
    );
    matPad.rotation.x = -Math.PI / 2;
    matPad.position.set(0, 0.12, 2.4);

    storefront.add(frameTop, frameL, frameR, portalGlow, awning, signBoard, matPad);
    alignWithTangentForward(storefront, doorNormal, faceDir, layerR - 0.1);
    group.add(storefront);

    // Colisionador sólido + azotea pisable para el kiosko del micro-negocio
    const bodyNormal = doorNormal.clone().addScaledVector(faceDir, -1.6 / layerR).normalize();
    registerCollider({
      normal: bodyNormal,
      baseRadius: 3.55,
      height: 5.35,
      layer: spec.layer,
    });

    // 2) Habitación Interior 3D plana, amueblada e iluminada (zona aislada bajo la esfera, y = -620)
    const interiorOrigin = new THREE.Vector3(idx * 55 - 110, -620, 0);
    const roomHalfW = 9.0;
    const roomHalfD = 7.5;
    const roomH = 5.4;

    const roomGroup = new THREE.Group();
    roomGroup.position.copy(interiorOrigin);

    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1e2e,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.8,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x16192a,
      map: textures.cyberMetal.map,
      roughness: 0.58,
      metalness: 0.45,
    });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2, 0.4, roomHalfD * 2), floorMat);
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2, 0.4, roomHalfD * 2), darkShellMat);
    ceiling.position.y = roomH + 0.2;
    roomGroup.add(ceiling);

    // 4 Paredes interiores
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2, roomH, 0.5), wallMat);
    backWall.position.set(0, roomH / 2, -roomHalfD);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(roomHalfW * 2, roomH, 0.5), wallMat);
    frontWall.position.set(0, roomH / 2, roomHalfD);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, roomH, roomHalfD * 2), wallMat);
    leftWall.position.set(-roomHalfW, roomH / 2, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, roomH, roomHalfD * 2), wallMat);
    rightWall.position.set(roomHalfW, roomH / 2, 0);
    roomGroup.add(backWall, frontWall, leftWall, rightWall);

    // Tiras de luz neón en techo y rodapié
    for (const sx of [-roomHalfW + 0.35, roomHalfW - 0.35]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, roomHalfD * 1.85), accentMat);
      strip.position.set(sx, roomH - 0.35, 0);
      roomGroup.add(strip);
    }

    // Mostrador principal al fondo (z = -3.6) con panel holográfico
    const counter = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.15, 1.5), darkShellMat);
    counter.position.set(0, 0.58, -3.6);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 1.7), accentMat);
    counterTop.position.set(0, 1.2, -3.6);
    roomGroup.add(counter, counterTop);

    // Taburetes / mesas / pantallas específicas del micro-negocio
    for (let s = -2; s <= 2; s++) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.78, 10), metalPbrMat);
      stool.position.set(s * 1.65, 0.39, -1.9);
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 10), accentMat);
      cushion.position.set(s * 1.65, 0.82, -1.9);
      roomGroup.add(stool, cushion);
    }

    // Letrero neón interior sobre el mostrador
    const wallSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 2.2),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    wallSign.position.set(0, 3.6, -roomHalfD + 0.35);
    roomGroup.add(wallSign);

    // NPC dependiente estilizado detrás del mostrador
    const vendor = new THREE.Group();
    vendor.position.set(0, 0, -5.0);
    const vTorso = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.8, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x242a3d, roughness: 0.45 }),
    );
    vTorso.position.y = 1.25;
    const vHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf2c9b0, roughness: 0.55 }),
    );
    vHead.position.y = 1.88;
    const vVisor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), accentMat);
    vVisor.position.set(0, 1.9, 0.18);
    vendor.add(vTorso, vHead, vVisor);
    roomGroup.add(vendor);

    // Mesas laterales / estanterías decorativas
    for (const side of [-1, 1] as const) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 4.8), metalPbrMat);
      shelf.position.set(side * (roomHalfW - 0.9), 1.6, -0.5);
      roomGroup.add(shelf);
    }

    // Puerta de salida luminosa al frente (z = +roomHalfD - 0.3)
    const exitMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.0,
    });
    const exitArch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.5, 0.25), exitMat);
    exitArch.position.set(0, 1.75, roomHalfD - 0.35);
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 1.0),
      new THREE.MeshBasicMaterial({
        map: createBillboardTexture('SALIDA', '[F] VOLVER A LA CALLE', '#00f0ff', '#ffd54f'),
      }),
    );
    exitSign.position.set(0, 4.05, roomHalfD - 0.38);
    exitSign.rotation.y = Math.PI;
    roomGroup.add(exitArch, exitSign);

    // Iluminación interior cálida + acento neón
    const roomMainLight = new THREE.PointLight(0xfff1dc, 34, 28, 1.2);
    roomMainLight.position.set(0, 4.4, 0.5);
    const roomAccentLight = new THREE.PointLight(spec.accentHex, 26, 22, 1.3);
    roomAccentLight.position.set(0, 3.4, -4.0);
    roomGroup.add(roomMainLight, roomAccentLight);

    group.add(roomGroup);

    interiors.push({
      id: spec.id,
      name: spec.name,
      category: spec.category,
      sectorName: spec.sectorName,
      accentHex: spec.accentHex,
      layer: spec.layer,
      doorNormal,
      doorPosition: doorNormal.clone().multiplyScalar(layerR),
      exitNormal,
      interiorOrigin,
      roomHalfW,
      roomHalfD,
      playerSpawnPos: interiorOrigin.clone().add(new THREE.Vector3(0, 0, roomHalfD - 2.3)),
      exitDoorPos: interiorOrigin.clone().add(new THREE.Vector3(0, 0, roomHalfD - 0.9)),
      counterPos: interiorOrigin.clone().add(new THREE.Vector3(0, 0, -2.0)),
      counterPrompt: spec.counterPrompt,
    });
  });

  // ==================== 5. 950+ MEGATORRES INSTANCIADAS (RESPETANDO TODA LA RED VIAL) ====================
  const TOTAL_SURFACE_CANDIDATES = 1380;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  interface TowerPlacement {
    normal: THREE.Vector3;
    w: number;
    h: number;
    d: number;
    yaw: number;
    shade: number;
  }

  const sectorBuckets = new Map<string, TowerPlacement[]>();
  BIOMES_DATA.biomes.forEach((b) => sectorBuckets.set(b.id, []));

  for (let i = 0; i < TOTAL_SURFACE_CANDIDATES; i++) {
    const y = 1 - ((i + 0.5) / TOTAL_SURFACE_CANDIDATES) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.08;
    const normal = new THREE.Vector3(
      Math.cos(theta) * radAtY,
      y + (rand() - 0.5) * 0.015,
      Math.sin(theta) * radAtY,
    ).normalize();

    // Respetar toda la red vial (Bulevar Ecuatorial, 6 Avenidas Meridianas, 2 Anillos Polares)
    if (isOnOrbitalStreet(normal, 0.018)) continue;
    // Respetar Callejón Neón Héroe, Baliza Sonora, Puerto Espacial, Pozos y Fachadas de Micro-negocios
    if (normal.angleTo(spawnNormal) < 0.21) continue;
    if (normal.angleTo(returnBeaconNormal) < 0.07) continue;
    if (normal.angleTo(spaceportShipNormal) < 0.14) continue;
    if (forceFieldShafts.some((s) => normal.angleTo(s.normal) < 0.095)) continue;
    if (interiors.some((b) => b.layer === 'surface' && normal.angleTo(b.doorNormal) < 0.065)) continue;

    const biome = getBiomeAtDirection(normal);

    let minH = 16;
    let maxH = 54;
    let w = 6.5 + rand() * 8.5;
    let d = 6.5 + rand() * 8.5;

    if (biome.id === 'neon') {
      minH = 26;
      maxH = 92;
      w = 7.5 + rand() * 8.5;
      d = 7.5 + rand() * 8.5;
    } else if (biome.id === 'spaceport') {
      minH = 18;
      maxH = 74;
      w = 9 + rand() * 10;
    } else if (biome.id === 'gardens') {
      minH = 12;
      maxH = 44;
    } else if (biome.id === 'water') {
      minH = 14;
      maxH = 56;
    } else if (biome.id === 'droid_desert') {
      minH = 10;
      maxH = 38;
    } else if (biome.id === 'frozen') {
      minH = 18;
      maxH = 66;
    } else if (biome.id === 'undercity') {
      minH = 22;
      maxH = 72;
    }

    const h = minH + Math.pow(rand(), 1.35) * (maxH - minH);
    const yaw = rand() * Math.PI * 2;
    const shade = 0.78 + rand() * 0.34;

    sectorBuckets.get(biome.id)?.push({ normal, w, h, d, yaw, shade });

    registerCollider({
      normal: normal.clone(),
      baseRadius: Math.max(w, d) * 0.58,
      height: h + 1.0,
      layer: 'surface',
    });
  }

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeo.translate(0, 0.5, 0);
  const instColor = new THREE.Color();
  const allRoofProps: { normal: THREE.Vector3; topR: number; w: number; h: number; yaw: number }[] = [];

  BIOMES_DATA.biomes.forEach((biome) => {
    const list = sectorBuckets.get(biome.id) ?? [];
    if (list.length === 0) return;

    const usesMetal = biome.id === 'spaceport' || biome.id === 'undercity' || biome.id === 'droid_desert';
    const basePack = usesMetal ? textures.cyberMetal : textures.cyberFacade;

    const bldgMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(biome.building).lerp(new THREE.Color('#c8d4ea'), 0.22),
      map: basePack.map,
      bumpMap: basePack.bumpMap,
      bumpScale: 0.26,
      roughnessMap: basePack.roughnessMap,
      roughness: usesMetal ? 0.54 : 0.48,
      metalness: usesMetal ? 0.58 : 0.34,
      emissive: new THREE.Color(biome.neon).lerp(new THREE.Color('#d8e8ff'), 0.22),
      emissiveMap: textures.cyberFacade.emissiveMap,
      emissiveIntensity: biome.id === 'neon' ? 0.78 : 0.54,
    });

    const neonCrownMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(biome.neon),
      emissive: new THREE.Color(biome.neon),
      emissiveIntensity: 0.88,
      roughness: 0.22,
    });

    const towerInst = new THREE.InstancedMesh(unitBoxGeo, bldgMat, list.length);
    const crownInst = new THREE.InstancedMesh(unitBoxGeo, neonCrownMat, list.length);
    towerInst.castShadow = false;
    towerInst.receiveShadow = true;

    list.forEach((p, idx) => {
      alignOnSphere(dummy, p.normal, R - 1.2, p.yaw);
      dummy.scale.set(p.w, p.h + 1.2, p.d);
      dummy.updateMatrix();
      towerInst.setMatrixAt(idx, dummy.matrix);

      instColor.setRGB(p.shade, p.shade, p.shade);
      towerInst.setColorAt(idx, instColor);

      alignOnSphere(dummy, p.normal, R + p.h - 0.3, p.yaw);
      dummy.scale.set(p.w * 1.03, 0.9, p.d * 1.03);
      dummy.updateMatrix();
      crownInst.setMatrixAt(idx, dummy.matrix);

      if (idx % 2 === 0) {
        allRoofProps.push({
          normal: p.normal,
          topR: R + p.h + 0.4,
          w: p.w * 0.42,
          h: 3.5 + (idx % 5) * 2.4,
          yaw: p.yaw,
        });
      }
    });

    towerInst.instanceMatrix.needsUpdate = true;
    if (towerInst.instanceColor) towerInst.instanceColor.needsUpdate = true;
    towerInst.computeBoundingSphere();
    crownInst.instanceMatrix.needsUpdate = true;
    crownInst.computeBoundingSphere();

    group.add(towerInst, crownInst);
  });

  if (allRoofProps.length > 0) {
    const roofInst = new THREE.InstancedMesh(unitBoxGeo, metalPbrMat, allRoofProps.length);
    allRoofProps.forEach((rp, idx) => {
      alignOnSphere(dummy, rp.normal, rp.topR, rp.yaw);
      dummy.scale.set(rp.w, rp.h, rp.w * 0.85);
      dummy.updateMatrix();
      roofInst.setMatrixAt(idx, dummy.matrix);
    });
    roofInst.instanceMatrix.needsUpdate = true;
    roofInst.computeBoundingSphere();
    group.add(roofInst);
  }

  // ==================== 6. HITOS MONUMENTALES POR SECTOR (DOMOS, GRÚAS, NAUFRAGIO, CRISTALES, JARDINES) ====================
  for (let i = 0; i < 3; i++) {
    const n = latLonToNormal(-14 + i * 14, 315 + i * 16);
    const domeGroup = new THREE.Group();
    const domeRad = 18 + i * 4;
    const domeShell = new THREE.Mesh(
      new THREE.SphereGeometry(domeRad, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({
        color: 0x7cffb2,
        emissive: 0x1f4d2a,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.38,
        roughness: 0.12,
        metalness: 0.15,
        depthWrite: false,
      }),
    );
    const frameRing = new THREE.Mesh(new THREE.TorusGeometry(domeRad, 0.9, 8, 28), metalPbrMat);
    frameRing.rotation.x = Math.PI / 2;
    const coreTree = new THREE.Mesh(
      new THREE.ConeGeometry(domeRad * 0.48, domeRad * 0.85, 9),
      new THREE.MeshStandardMaterial({ color: 0x3b8f42, emissive: 0x1b4d24, emissiveIntensity: 0.5, roughness: 0.8 }),
    );
    coreTree.position.y = domeRad * 0.42;
    domeGroup.add(domeShell, frameRing, coreTree);
    alignOnSphere(domeGroup, n, R - 1.5);
    group.add(domeGroup);
  }

  {
    const portGroup = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 1.4, 24), metalPbrMat);
    const padRing = new THREE.Mesh(
      new THREE.TorusGeometry(19.5, 0.6, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xffb300, emissiveIntensity: 1.7 }),
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.9;
    portGroup.add(pad, padRing);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const gantry = new THREE.Mesh(new THREE.BoxGeometry(3.2, 44, 3.2), metalPbrMat);
      gantry.position.set(Math.cos(a) * 23, 22, Math.sin(a) * 23);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(14, 2.4, 2.6), metalPbrMat);
      arm.position.set(Math.cos(a) * 16, 42, Math.sin(a) * 16);
      arm.rotation.y = -a;
      portGroup.add(gantry, arm);
    }
    alignOnSphere(portGroup, spaceportShipNormal, R - 0.5);
    group.add(portGroup);
  }

  {
    const wreckN = latLonToNormal(-12, 222);
    const wreck = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 48), metalPbrMat);
    alignOnSphere(wreck, wreckN, R + 3.5, 0.4);
    wreck.rotateX(0.28);
    group.add(wreck);
  }

  for (let i = 0; i < 12; i++) {
    const n = latLonToNormal(52 + (i % 3) * 10, i * 30 + 15);
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 34 + (i % 4) * 10, 6),
      new THREE.MeshPhysicalMaterial({
        color: 0x9ffcff,
        emissive: 0x4fc3f7,
        emissiveIntensity: 0.45,
        roughness: 0.14,
        metalness: 0.2,
        clearcoat: 1.0,
      }),
    );
    alignOnSphere(spire, n, R + 14);
    group.add(spire);
  }

  // ==================== 7. CAPA 2: BÓVEDA DE SUB-CIUDAD ILUMINADA (R=185m, 260 TORRES) ====================
  const subFloor = new THREE.Mesh(
    new THREE.SphereGeometry(Rsub, 64, 42),
    new THREE.MeshStandardMaterial({
      color: 0x262030,
      map: textures.cyberMetal.map,
      bumpMap: textures.cyberMetal.bumpMap,
      bumpScale: 0.25,
      roughness: 0.62,
      metalness: 0.65,
    }),
  );
  subFloor.receiveShadow = true;
  group.add(subFloor);

  const subCeiling = new THREE.Mesh(
    new THREE.SphereGeometry(R - 14, 48, 32),
    new THREE.MeshStandardMaterial({
      color: 0x161222,
      emissive: 0x2b1d4a,
      emissiveIntensity: 0.5,
      side: THREE.BackSide,
      roughness: 0.8,
      metalness: 0.5,
    }),
  );
  group.add(subCeiling);

  const SUB_COUNT = 260;
  const subTowerMat = new THREE.MeshStandardMaterial({
    color: 0x625478,
    map: textures.cyberAlleyStorefront.map,
    bumpMap: textures.cyberAlleyStorefront.bumpMap,
    bumpScale: 0.25,
    emissive: new THREE.Color('#ff8a65').lerp(new THREE.Color('#b388ff'), 0.5),
    emissiveMap: textures.cyberAlleyStorefront.emissiveMap,
    emissiveIntensity: 1.45,
    roughness: 0.55,
    metalness: 0.55,
  });
  const subInst = new THREE.InstancedMesh(unitBoxGeo, subTowerMat, SUB_COUNT);
  let subIdx = 0;

  for (let i = 0; i < SUB_COUNT + 80 && subIdx < SUB_COUNT; i++) {
    const y = 1 - ((i + 0.5) / (SUB_COUNT + 80)) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i * 1.7;
    const normal = new THREE.Vector3(Math.cos(theta) * radAtY, y, Math.sin(theta) * radAtY).normalize();

    if (Math.abs(normal.y) < 0.055) continue; // Corredor ecuatorial libre en Sub-ciudad
    if (forceFieldShafts.some((s) => normal.angleTo(s.normal) < 0.13)) continue;
    if (interiors.some((b) => b.layer === 'subcity' && normal.angleTo(b.doorNormal) < 0.1)) continue;

    const w = 7.5 + rand() * 8;
    const d = 7.5 + rand() * 8;
    const h = 14 + rand() * 34;

    alignOnSphere(dummy, normal, Rsub - 1.2, rand() * Math.PI);
    dummy.scale.set(w, h + 1.2, d);
    dummy.updateMatrix();
    subInst.setMatrixAt(subIdx, dummy.matrix);
    subIdx++;

    registerCollider({
      normal: normal.clone(),
      baseRadius: Math.max(w, d) * 0.58,
      height: h + 0.8,
      layer: 'subcity',
    });
  }
  subInst.count = subIdx;
  subInst.instanceMatrix.needsUpdate = true;
  subInst.computeBoundingSphere();
  group.add(subInst);

  // ==================== 8. CAPA 3: EL NÚCLEO EN GRAVEDAD CERO (R=72m) ====================
  const coreShell = new THREE.Mesh(
    new THREE.SphereGeometry(Rcore, 40, 28),
    new THREE.MeshStandardMaterial({
      color: 0x10182b,
      emissive: 0x0a2940,
      emissiveIntensity: 0.65,
      side: THREE.BackSide,
      roughness: 0.55,
      metalness: 0.7,
    }),
  );
  group.add(coreShell);

  const coreOrb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(11.5, 2),
    new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.1,
      roughness: 0.15,
      metalness: 0.3,
    }),
  );
  group.add(coreOrb);

  for (let k = 0; k < 3; k++) {
    const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(28 + k * 14, 1.35, 10, 48), metalPbrMat);
    plazaRing.rotation.set(k * 0.75, k * 0.9, 0.3);
    group.add(plazaRing);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(28 + k * 14, 0.35, 8, 48),
      k % 2 === 0 ? ringNeonCyan : ringNeonMag,
    );
    glowRing.rotation.copy(plazaRing.rotation);
    group.add(glowRing);
  }

  const coreLight = new THREE.PointLight(0x00f0ff, 55, 140, 1.2);
  coreLight.position.set(0, 0, 0);
  group.add(coreLight);

  // ==================== 9. RAMPAS DE ACROBACIA, TERMINALES DE LORE Y CAJAS ROMPIBLES ====================
  const rampCoords: [number, number][] = [
    [0, 46],
    [0, 104],
    [0, 166],
    [0, 224],
    [0, 284],
    [0, 344],
  ];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xff2e93,
    emissive: 0xff2e93,
    emissiveIntensity: 0.9,
    metalness: 0.6,
    roughness: 0.3,
  });
  rampCoords.forEach(([lat, lon]) => {
    const n = latLonToNormal(lat, lon);
    const fwd = new THREE.Vector3(-n.z, 0, n.x).normalize();
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.2, 11), rampMat);
    alignWithTangentForward(ramp, n, fwd, R + 0.6);
    ramp.rotateX(-0.24);
    group.add(ramp);
    stuntRamps.push({
      normal: n,
      forward: fwd,
      position: n.clone().multiplyScalar(R),
    });
  });

  const sectorTerminalCoords: Record<string, [number, number]> = {
    neon: [1.5, 28.4],
    water: [2.0, 90],
    spaceport: [2.0, 146],
    droid_desert: [2.0, 210],
    gardens: [2.0, 270],
    hydroponic_jungle: [2.0, 330],
    frozen: [44, 30],
    undercity: [-44, 30],
  };

  const makeTerminalMesh = (accentHex: string): THREE.Group => {
    const tg = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 1.2, 8), metalPbrMat);
    ped.position.y = 0.6;
    const col = new THREE.Color(accentHex);
    const holo = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 2.0,
        roughness: 0.1,
      }),
    );
    holo.position.y = 2.6;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.7, 3.6, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 2.4;
    tg.add(ped, holo, beam);
    return tg;
  };

  BIOMES_DATA.biomes.forEach((b) => {
    const [lat, lon] = sectorTerminalCoords[b.id] ?? [0, 0];
    const n = latLonToNormal(lat, lon);
    const mesh = makeTerminalMesh(b.neon);
    alignOnSphere(mesh, n, R);
    group.add(mesh);
    loreTerminals.push({
      id: `lore_${b.id}`,
      title: b.loreTitle,
      text: b.loreText,
      sectorId: b.id,
      position: n.clone().multiplyScalar(R),
      normal: n,
      layer: 'surface',
      mesh,
    });
  });

  const subLore = BIOMES_DATA.innerLayers[0];
  if (subLore) {
    const n = latLonToNormal(11.5, 31.8);
    const mesh = makeTerminalMesh('#b388ff');
    alignOnSphere(mesh, n, Rsub);
    group.add(mesh);
    loreTerminals.push({
      id: subLore.id,
      title: subLore.loreTitle,
      text: subLore.loreText,
      sectorId: 'undercity',
      position: n.clone().multiplyScalar(Rsub),
      normal: n,
      layer: 'subcity',
      mesh,
    });
  }
  const coreLore = BIOMES_DATA.innerLayers[1];
  if (coreLore) {
    const pos = new THREE.Vector3(0, -12, 22);
    const mesh = makeTerminalMesh('#00f0ff');
    mesh.position.copy(pos);
    group.add(mesh);
    loreTerminals.push({
      id: coreLore.id,
      title: coreLore.loreTitle,
      text: coreLore.loreText,
      sectorId: 'core',
      position: pos,
      normal: pos.clone().normalize(),
      layer: 'core',
      mesh,
    });
  }

  // 32 Cajas energéticas rompibles repartidas a lo largo de calles y sub-ciudad
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x262938,
    emissive: 0x00f0ff,
    emissiveIntensity: 1.1,
    roughness: 0.35,
    metalness: 0.7,
  });
  for (let i = 0; i < 32; i++) {
    const isSub = i >= 24;
    const isAlley = i < 8;
    const n = isAlley
      ? latLonToNormal(-3.0 + i * 1.1, 29.0 + (i % 2) * 2.0)
      : latLonToNormal(i % 2 === 0 ? 1.8 : -1.8, (i * 27 + 40) % 360);
    const rad = isSub ? Rsub : R;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), crateMat);
    alignOnSphere(mesh, n, rad + 0.78);
    group.add(mesh);
    crates.push({
      id: `crate_${i}`,
      mesh,
      position: n.clone().multiplyScalar(rad + 0.78),
      normal: n,
      layer: isSub ? 'subcity' : 'surface',
      alive: true,
      respawnTimer: 0,
    });
  }

  // ==================== 10. 42 CARRILES DE TRÁFICO AÉREO NEÓN (SUPERFICIE + SUB-CIUDAD) ====================
  const orbitShips: OrbitShip[] = [];
  const shipColors = [0x00f0ff, 0xff2e93, 0xffd54f, 0x7cffb2, 0xb388ff];

  for (let i = 0; i < 42; i++) {
    const isSubTraffic = i >= 34;
    const tier = i % 3;
    const alt = isSubTraffic ? Rsub + 22 + (i % 3) * 8 : R + 28 + tier * 24;
    const colHex = shipColors[i % shipColors.length];

    const ship = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 6.2), metalPbrMat);
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.38, 4.6),
      new THREE.MeshBasicMaterial({ color: colHex }),
    );
    glow.position.y = -0.3;
    const trail = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.35, 14),
      new THREE.MeshBasicMaterial({
        color: colHex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    trail.position.z = -9.5;
    ship.add(hull, glow, trail);

    const startDir =
      i < 10
        ? latLonToNormal(-6 + i * 2.2, 24 + (i % 3) * 6)
        : latLonToNormal(((i * 29) % 120) - 60, (i * 53) % 360);
    const startPos = startDir.clone().multiplyScalar(alt);
    const axis = new THREE.Vector3(Math.sin(i * 1.7), Math.cos(i * 2.3), Math.sin(i * 0.9)).normalize();
    if (Math.abs(axis.dot(startDir)) > 0.82) axis.set(0, 1, 0);

    ship.position.copy(startPos);
    group.add(ship);

    orbitShips.push({
      mesh: ship,
      axis,
      startPos,
      speed: (isSubTraffic ? 0.14 : 0.08 + tier * 0.025) * (i % 2 === 0 ? 1 : -1),
      angle: rand() * Math.PI * 2,
    });
  }

  return {
    group,
    planetRadius: R,
    sublevelRadius: Rsub,
    coreRadius: Rcore,
    skyMaterial,
    atmosphereMaterial,
    wetUniforms,
    coreOrb,
    orbitalRing,
    forceFieldShafts,
    stuntRamps,
    loreTerminals,
    crates,
    interiors,
    colliders,
    getNearbyColliders,
    orbitShips,
    returnBeaconNormal,
    spawnNormal,
    spaceportShipNormal,
  };
}
