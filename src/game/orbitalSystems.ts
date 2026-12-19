// Sistemas vivos de Ciudad Orbital: Clima 3-Capas por Bioma (Lluvia Neón + Ondas + Polvo Holográfico), Drones con Reflector Dinámico y Proyectiles Esquivables
import * as THREE from 'three';
import { createPoliceDroneModel } from './models';
import type { OrbitalLayer, WeatherQuality } from './types';

export type DroneRole = 'scout' | 'interceptor' | 'enforcer';

export interface OrbitalDroneEntity {
  id: string;
  role: DroneRole;
  fromWave: boolean;
  mesh: THREE.Group;
  ring: THREE.Object3D;
  beaconLeft: THREE.Mesh;
  beaconRight: THREE.Mesh;
  eyeMesh: THREE.Mesh;
  searchlightPivot: THREE.Group;
  searchlightBeam: THREE.Mesh;
  spotLight?: THREE.SpotLight;
  spotTarget?: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  hp: number;
  maxHp: number;
  isRogue: boolean;
  fireCooldown: number;
  chargeTimer: number; // Telegrafiado visual previo al disparo de plasma
  orbitOffset: number;
  hitFlashTimer: number;
}

export interface DroneProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  damage: number;
  colorHex: number;
  dodgedAwarded: boolean; // Para premiar esquivas perfectas con Dash
}

export interface OrbitalTrafficUnit {
  id: string;
  archetypeId: 'hover707' | 'taxi707' | 'cyberbike707';
  bodyColor: number;
  mesh: THREE.Group;
  axis: THREE.Vector3;
  startPos: THREE.Vector3;
  angle: number;
  baseSpeed: number;
  currentSpeed: number;
  position: THREE.Vector3;
  spinTimer: number;
  knockVel: THREE.Vector3;
  honkCooldown: number;
  hp: number;
}

const PRECIP_COUNT = 340;
const DUST_COUNT = 220;
const RIPPLE_COUNT = 24;

const _wUp = new THREE.Vector3();
const _wRight = new THREE.Vector3();
const _wFwd = new THREE.Vector3();
const _wColA = new THREE.Color();
const _wColB = new THREE.Color();
const _wQuat = new THREE.Quaternion();
const _worldUp = new THREE.Vector3(0, 1, 0);

export interface WeatherPreset {
  label: string;
  colorA: number;
  colorB: number;
  dustColorA: number;
  dustColorB: number;
  radialSpeed: number;
  tangentialSpeed: number;
  isRain: boolean;
  rainStrength: number; // 0..1 para shader de ondas en el pavimento
  fogDensity: number;
  size: number;
}

// Claves exactamente alineadas con src/data/biomas.json
export const WEATHER_PRESETS: Record<string, WeatherPreset> = {
  neon: {
    label: 'Lluvia Neón · Ondas',
    colorA: 0x00f0ff,
    colorB: 0xff2e93,
    dustColorA: 0x62f8ff,
    dustColorB: 0xff66b8,
    radialSpeed: -36,
    tangentialSpeed: 4.5,
    isRain: true,
    rainStrength: 1.0,
    fogDensity: 0.0034,
    size: 0.34,
  },
  water: {
    label: 'Tormenta de Bruma',
    colorA: 0x5eeeff,
    colorB: 0xbef5ff,
    dustColorA: 0x7ceeff,
    dustColorB: 0x4fc3f7,
    radialSpeed: -30,
    tangentialSpeed: 6.5,
    isRain: true,
    rainStrength: 0.92,
    fogDensity: 0.0042,
    size: 0.36,
  },
  frozen: {
    label: 'Ventisca Criogénica',
    colorA: 0xe6f8ff,
    colorB: 0x7ad4ff,
    dustColorA: 0xc2f0ff,
    dustColorB: 0x82e9ff,
    radialSpeed: -7.2,
    tangentialSpeed: 9.5,
    isRain: false,
    rainStrength: 0.25,
    fogDensity: 0.0038,
    size: 0.46,
  },
  droid_desert: {
    label: 'Tormenta de Arena',
    colorA: 0xffbf66,
    colorB: 0xd98038,
    dustColorA: 0xffe082,
    dustColorB: 0xff9f43,
    radialSpeed: -2.2,
    tangentialSpeed: 21.0,
    isRain: false,
    rainStrength: 0.0,
    fogDensity: 0.0044,
    size: 0.42,
  },
  hydroponic_jungle: {
    label: 'Llovizna y Bio-Esporas',
    colorA: 0x6bffa8,
    colorB: 0x9eff70,
    dustColorA: 0x7cffb2,
    dustColorB: 0xd8ff78,
    radialSpeed: 2.8,
    tangentialSpeed: 4.2,
    isRain: false,
    rainStrength: 0.55,
    fogDensity: 0.0036,
    size: 0.4,
  },
  gardens: {
    label: 'Brisa y Pétalos Neón',
    colorA: 0xa8ff9c,
    colorB: 0xffe799,
    dustColorA: 0xa8ff8f,
    dustColorB: 0x7cfcff,
    radialSpeed: -2.0,
    tangentialSpeed: 5.8,
    isRain: false,
    rainStrength: 0.22,
    fogDensity: 0.0024,
    size: 0.38,
  },
  spaceport: {
    label: 'Chispas y Vapor Orbital',
    colorA: 0xffa640,
    colorB: 0x8fa8cc,
    dustColorA: 0xffd54f,
    dustColorB: 0x00f0ff,
    radialSpeed: 6.2,
    tangentialSpeed: 8.5,
    isRain: false,
    rainStrength: 0.35,
    fogDensity: 0.0033,
    size: 0.36,
  },
  undercity: {
    label: 'Lluvia Ácida y Vapor',
    colorA: 0xb388ff,
    colorB: 0xff8a65,
    dustColorA: 0xc299ff,
    dustColorB: 0xff7043,
    radialSpeed: -16.0,
    tangentialSpeed: 4.0,
    isRain: true,
    rainStrength: 0.78,
    fogDensity: 0.0058,
    size: 0.38,
  },
  core: {
    label: 'Polvo Cuántico 0-G',
    colorA: 0x00f0ff,
    colorB: 0xff2e93,
    dustColorA: 0x00f0ff,
    dustColorB: 0xff5ca8,
    radialSpeed: 0,
    tangentialSpeed: 5.5,
    isRain: false,
    rainStrength: 0.0,
    fogDensity: 0.0046,
    size: 0.4,
  },
};

// Genera sprites circulares suaves (cero cuadros/cubos en PointsMaterial)
export function createSoftParticleTexture(kind: 'orb' | 'flake' = 'orb'): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (kind === 'flake') {
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.78)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, 'rgba(255,255,255,0.86)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.24)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (kind === 'flake') {
    ctx.save();
    ctx.translate(half, half);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, half * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface RippleSlot {
  lx: number;
  lz: number;
  age: number;
  maxAge: number;
  mesh: THREE.Mesh;
}

// Clima 3-capas zero-GC: (1) Rayos de lluvia neón / precipitación, (2) Polvo holográfico flotante, (3) Ondas en el suelo
export class OrbitalWeatherSystem {
  public group = new THREE.Group();
  public currentLabel = 'Lluvia Neón · Ondas';
  public currentRainStrength = 1.0;
  public currentFogDensity = 0.0034;

  // Capa 1A: Rayos inclinados de lluvia neón (LineSegments)
  private rainLines: THREE.LineSegments;
  private rainPositions = new Float32Array(PRECIP_COUNT * 6);
  private rainColors = new Float32Array(PRECIP_COUNT * 6);

  // Capa 1B: Partículas de precipitación (nieve, arena, esporas, pétalos, chispas)
  private precipPoints: THREE.Points;
  private precipPositions = new Float32Array(PRECIP_COUNT * 3);
  private precipColors = new Float32Array(PRECIP_COUNT * 3);
  private precipMaterial: THREE.PointsMaterial;

  private localOffsets = new Float32Array(PRECIP_COUNT * 3);
  private phases = new Float32Array(PRECIP_COUNT);

  // Capa 2: Polvo holográfico flotante en los 8 sectores
  private dustPoints: THREE.Points;
  private dustPositions = new Float32Array(DUST_COUNT * 3);
  private dustColors = new Float32Array(DUST_COUNT * 3);
  private dustLocalOffsets = new Float32Array(DUST_COUNT * 3);
  private dustPhases = new Float32Array(DUST_COUNT);
  private precipTex: THREE.CanvasTexture;
  private dustTex: THREE.CanvasTexture;

  // Capa 3: Anillos de ondas de impacto de lluvia sobre el asfalto húmedo
  private ripples: RippleSlot[] = [];
  private activeRippleLimit = RIPPLE_COUNT;
  private activePrecipCount = PRECIP_COUNT;
  private activeDustCount = DUST_COUNT;

  public setWeatherQuality(quality: WeatherQuality): void {
    const mult = quality === 'low' ? 0.35 : quality === 'medium' ? 0.68 : 1.0;
    this.activePrecipCount = Math.max(40, Math.floor(PRECIP_COUNT * mult));
    this.activeDustCount = Math.max(30, Math.floor(DUST_COUNT * mult));
    this.activeRippleLimit = Math.max(6, Math.floor(RIPPLE_COUNT * mult));
    this.rainLines.geometry.setDrawRange(0, this.activePrecipCount * 2);
    this.precipPoints.geometry.setDrawRange(0, this.activePrecipCount);
    this.dustPoints.geometry.setDrawRange(0, this.activeDustCount);
  }

  constructor(scene: THREE.Scene) {
    // Inicializar offsets de precipitación
    for (let i = 0; i < PRECIP_COUNT; i++) {
      this.localOffsets[i * 3] = (Math.random() - 0.5) * 62;
      this.localOffsets[i * 3 + 1] = Math.random() * 34 - 2;
      this.localOffsets[i * 3 + 2] = (Math.random() - 0.5) * 62;
      this.phases[i] = Math.random() * Math.PI * 2;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    rainGeo.setAttribute('color', new THREE.BufferAttribute(this.rainColors, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);

    this.precipTex = createSoftParticleTexture('flake');
    this.dustTex = createSoftParticleTexture('orb');

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.precipPositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.precipColors, 3));
    this.precipMaterial = new THREE.PointsMaterial({
      size: 0.42,
      map: this.precipTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.01,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.precipPoints = new THREE.Points(pGeo, this.precipMaterial);
    this.precipPoints.frustumCulled = false;
    this.group.add(this.precipPoints);

    // Inicializar polvo holográfico flotante
    for (let i = 0; i < DUST_COUNT; i++) {
      this.dustLocalOffsets[i * 3] = (Math.random() - 0.5) * 54;
      this.dustLocalOffsets[i * 3 + 1] = Math.random() * 20 + 0.5;
      this.dustLocalOffsets[i * 3 + 2] = (Math.random() - 0.5) * 54;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(this.dustColors, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        size: 0.28,
        map: this.dustTex,
        vertexColors: true,
        transparent: true,
        alphaTest: 0.01,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.dustPoints.frustumCulled = false;
    this.group.add(this.dustPoints);

    // Pool de anillos de ondas de lluvia sobre la superficie
    const ringGeo = new THREE.RingGeometry(0.18, 0.3, 18);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x00f0ff : 0xff2e93,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.ripples.push({
        lx: (Math.random() - 0.5) * 34,
        lz: (Math.random() - 0.5) * 34,
        age: Math.random() * 0.75,
        maxAge: 0.55 + Math.random() * 0.35,
        mesh,
      });
    }

    scene.add(this.group);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    upDir: THREE.Vector3,
    fwdDir: THREE.Vector3,
    sectorId: string,
    layer: OrbitalLayer,
    surfaceRadius: number,
  ): void {
    if (!this.group.visible) return;
    const key = layer === 'core' ? 'core' : layer === 'subcity' ? 'undercity' : sectorId;
    const preset = WEATHER_PRESETS[key] ?? WEATHER_PRESETS.neon;
    this.currentLabel = preset.label;
    this.currentRainStrength = THREE.MathUtils.damp(this.currentRainStrength, preset.rainStrength, 2.5, dt);
    this.currentFogDensity = THREE.MathUtils.damp(this.currentFogDensity, preset.fogDensity, 2.5, dt);
    this.precipMaterial.size = THREE.MathUtils.damp(this.precipMaterial.size, preset.size, 4, dt);

    _wUp.copy(upDir).normalize();
    _wFwd.copy(fwdDir).projectOnPlane(_wUp);
    if (_wFwd.lengthSq() < 0.001) _wFwd.set(0, 0, 1).projectOnPlane(_wUp);
    _wFwd.normalize();
    _wRight.crossVectors(_wUp, _wFwd).normalize();

    this.rainLines.visible = preset.isRain;
    this.precipPoints.visible = !preset.isRain;

    _wColA.setHex(preset.colorA);
    _wColB.setHex(preset.colorB);

    const span = 30;
    const maxY = 28;
    const minY = -2;

    for (let i = 0; i < PRECIP_COUNT; i++) {
      const i3 = i * 3;
      const phase = this.phases[i];

      let lx = this.localOffsets[i3] + (preset.tangentialSpeed + Math.sin(elapsed + phase) * 1.3) * dt;
      let ly = this.localOffsets[i3 + 1] + preset.radialSpeed * dt;
      let lz = this.localOffsets[i3 + 2] + Math.cos(elapsed * 0.8 + phase) * 1.5 * dt;

      if (lx > span) lx -= span * 2;
      if (lx < -span) lx += span * 2;
      if (lz > span) lz -= span * 2;
      if (lz < -span) lz += span * 2;
      if (ly < minY) ly = maxY;
      if (ly > maxY) ly = minY;

      this.localOffsets[i3] = lx;
      this.localOffsets[i3 + 1] = ly;
      this.localOffsets[i3 + 2] = lz;

      const wx = playerPos.x + _wRight.x * lx + _wUp.x * ly + _wFwd.x * lz;
      const wy = playerPos.y + _wRight.y * lx + _wUp.y * ly + _wFwd.y * lz;
      const wz = playerPos.z + _wRight.z * lx + _wUp.z * ly + _wFwd.z * lz;

      const mix = (i % 7) / 6;
      const cr = _wColA.r * (1 - mix) + _wColB.r * mix;
      const cg = _wColA.g * (1 - mix) + _wColB.g * mix;
      const cb = _wColA.b * (1 - mix) + _wColB.b * mix;

      if (preset.isRain) {
        const i6 = i * 6;
        const streakLen = 1.65;
        const slant = 0.22;
        this.rainPositions[i6] = wx;
        this.rainPositions[i6 + 1] = wy;
        this.rainPositions[i6 + 2] = wz;
        this.rainPositions[i6 + 3] = wx - _wUp.x * streakLen + _wRight.x * slant;
        this.rainPositions[i6 + 4] = wy - _wUp.y * streakLen + _wRight.y * slant;
        this.rainPositions[i6 + 5] = wz - _wUp.z * streakLen + _wRight.z * slant;

        this.rainColors[i6] = cr * 0.4;
        this.rainColors[i6 + 1] = cg * 0.4;
        this.rainColors[i6 + 2] = cb * 0.4;
        this.rainColors[i6 + 3] = cr;
        this.rainColors[i6 + 4] = cg;
        this.rainColors[i6 + 5] = cb;
      } else {
        this.precipPositions[i3] = wx;
        this.precipPositions[i3 + 1] = wy;
        this.precipPositions[i3 + 2] = wz;
        this.precipColors[i3] = cr;
        this.precipColors[i3 + 1] = cg;
        this.precipColors[i3 + 2] = cb;
      }
    }

    if (preset.isRain) {
      this.rainLines.geometry.attributes.position.needsUpdate = true;
      this.rainLines.geometry.attributes.color.needsUpdate = true;
    } else {
      this.precipPoints.geometry.attributes.position.needsUpdate = true;
      this.precipPoints.geometry.attributes.color.needsUpdate = true;
    }

    // Capa 2: Polvo holográfico flotante en los 8 sectores
    _wColA.setHex(preset.dustColorA);
    _wColB.setHex(preset.dustColorB);
    const dSpan = 26;
    for (let i = 0; i < DUST_COUNT; i++) {
      const i3 = i * 3;
      const ph = this.dustPhases[i];
      let dx = this.dustLocalOffsets[i3] + Math.sin(elapsed * 0.7 + ph) * 1.4 * dt;
      let dy = this.dustLocalOffsets[i3 + 1] + Math.cos(elapsed * 0.9 + ph * 1.3) * 0.75 * dt;
      let dz = this.dustLocalOffsets[i3 + 2] + Math.cos(elapsed * 0.6 + ph) * 1.4 * dt;

      if (dx > dSpan) dx -= dSpan * 2;
      if (dx < -dSpan) dx += dSpan * 2;
      if (dz > dSpan) dz -= dSpan * 2;
      if (dz < -dSpan) dz += dSpan * 2;
      if (dy > 20) dy = 0.6;
      if (dy < 0.4) dy = 19.5;

      this.dustLocalOffsets[i3] = dx;
      this.dustLocalOffsets[i3 + 1] = dy;
      this.dustLocalOffsets[i3 + 2] = dz;

      this.dustPositions[i3] = playerPos.x + _wRight.x * dx + _wUp.x * dy + _wFwd.x * dz;
      this.dustPositions[i3 + 1] = playerPos.y + _wRight.y * dx + _wUp.y * dy + _wFwd.y * dz;
      this.dustPositions[i3 + 2] = playerPos.z + _wRight.z * dx + _wUp.z * dy + _wFwd.z * dz;

      const t = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + ph);
      this.dustColors[i3] = (_wColA.r * (1 - t) + _wColB.r * t) * 0.9;
      this.dustColors[i3 + 1] = (_wColA.g * (1 - t) + _wColB.g * t) * 0.9;
      this.dustColors[i3 + 2] = (_wColA.b * (1 - t) + _wColB.b * t) * 0.9;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
    this.dustPoints.geometry.attributes.color.needsUpdate = true;

    // Capa 3: Ondas concéntricas de lluvia sobre la superficie tangente
    const showRipples = preset.isRain && layer !== 'core';
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!showRipples || i >= this.activeRippleLimit) {
        r.mesh.visible = false;
        continue;
      }
      r.mesh.visible = true;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.age = 0;
        r.lx = (Math.random() - 0.5) * 32;
        r.lz = (Math.random() - 0.5) * 32;
        r.maxAge = 0.5 + Math.random() * 0.35;
        const mat = r.mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(i % 2 === 0 ? preset.colorA : preset.colorB);
      }
      const p = r.age / r.maxAge;
      const rx = playerPos.x + _wRight.x * r.lx + _wFwd.x * r.lz;
      const ry = playerPos.y + _wRight.y * r.lx + _wFwd.y * r.lz;
      const rz = playerPos.z + _wRight.z * r.lx + _wFwd.z * r.lz;
      const len = Math.hypot(rx, ry, rz) || 1;
      const nx = rx / len;
      const ny = ry / len;
      const nz = rz / len;
      r.mesh.position.set(nx * (surfaceRadius + 0.12), ny * (surfaceRadius + 0.12), nz * (surfaceRadius + 0.12));
      _wQuat.setFromUnitVectors(_worldUp, _wUp.set(nx, ny, nz));
      r.mesh.quaternion.copy(_wQuat);
      const sc = 0.4 + p * 3.6;
      r.mesh.scale.set(sc, sc, sc);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.55;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.precipPoints.geometry.dispose();
    this.precipMaterial.dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.precipTex.dispose();
    this.dustTex.dispose();
    for (const r of this.ripples) {
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    }
  }
}

// Crea un dron de combate policial, rebelde o de oleada con reflector dinámico articulado
export function spawnOrbitalDrone(
  scene: THREE.Scene,
  pos: THREE.Vector3,
  isRogue: boolean,
  id: string,
  enableRealSpotLight = false,
  role: DroneRole = 'scout',
  fromWave = false,
  waveScale = 1,
): OrbitalDroneEntity {
  const model = createPoliceDroneModel(isRogue, role);
  model.group.position.copy(pos);
  scene.add(model.group);

  let spotLight: THREE.SpotLight | undefined;
  let spotTarget: THREE.Object3D | undefined;
  if (enableRealSpotLight) {
    const spotHex =
      role === 'enforcer' ? 0xff7733 : role === 'interceptor' ? 0xff4da6 : isRogue ? 0xffa629 : 0x00d8ff;
    spotLight = new THREE.SpotLight(
      spotHex,
      role === 'enforcer' ? 18 : 13,
      54,
      Math.PI / 5.5,
      0.55,
      1.45,
    );
    spotLight.position.set(0, -0.4, 0.4);
    spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, -14, 6);
    model.group.add(spotLight, spotTarget);
    spotLight.target = spotTarget;
  }

  const baseHp = role === 'enforcer' ? 280 : role === 'interceptor' ? 95 : isRogue ? 115 : 85;
  const maxHp = Math.round(baseHp * waveScale);

  return {
    id,
    role,
    fromWave,
    mesh: model.group,
    ring: model.ring,
    beaconLeft: model.beaconLeft,
    beaconRight: model.beaconRight,
    eyeMesh: model.eyeMesh,
    searchlightPivot: model.searchlightPivot,
    searchlightBeam: model.searchlightBeam,
    spotLight,
    spotTarget,
    position: pos.clone(),
    velocity: new THREE.Vector3(),
    hp: maxHp,
    maxHp,
    isRogue,
    fireCooldown: role === 'interceptor' ? 1.15 : 1.55 + Math.random() * 0.9,
    chargeTimer: 0,
    orbitOffset: Math.random() * Math.PI * 2,
    hitFlashTimer: 0,
  };
}
