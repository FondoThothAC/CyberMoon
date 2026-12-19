// Tipos y constantes compartidas de KINO VICE — Ciudad Orbital (Cyber707) + Sonora 1958
import type * as THREE from 'three';

export type WorldMode = 'sonora' | 'orbital';
export type OrbitalLayer = 'surface' | 'subcity' | 'core';
export type CameraMode = 'third' | 'first';
export type WeaponId = 'fists' | 'revolver' | 'shotgun' | 'plasma' | 'emp' | 'gravity';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  range: number;
  cooldown: number;
  spread: number;
  pellets: number;
  tracerColor: number;
  blastRadius?: number;
  empBonus?: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fists: {
    id: 'fists',
    name: 'Puños',
    damage: 25,
    range: 3.4,
    cooldown: 0.4,
    spread: 0.05,
    pellets: 1,
    tracerColor: 0xffd166,
  },
  revolver: {
    id: 'revolver',
    name: 'Revólver .38',
    damage: 45,
    range: 85,
    cooldown: 0.34,
    spread: 0.016,
    pellets: 1,
    tracerColor: 0xffd166,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Escopeta 12G',
    damage: 26,
    range: 42,
    cooldown: 0.82,
    spread: 0.08,
    pellets: 5,
    tracerColor: 0xffb347,
  },
  plasma: {
    id: 'plasma',
    name: 'Pistola Plasma 707',
    damage: 36,
    range: 135,
    cooldown: 0.19,
    spread: 0.012,
    pellets: 1,
    tracerColor: 0x00f0ff,
  },
  emp: {
    id: 'emp',
    name: 'Rifle Pulsos EMP',
    damage: 24,
    range: 120,
    cooldown: 0.42,
    spread: 0.032,
    pellets: 3,
    tracerColor: 0xff2e93,
    empBonus: 1.85,
  },
  gravity: {
    id: 'gravity',
    name: 'Cañón Gravitatorio',
    damage: 78,
    range: 95,
    cooldown: 0.88,
    spread: 0.01,
    pellets: 1,
    tracerColor: 0xb388ff,
    blastRadius: 11.5,
  },
};

export interface BiomeConfig {
  id: string;
  name: string;
  region: 'north_cap' | 'south_cap' | 'wedge';
  wedgeIndex: number;
  ground: string;
  building: string;
  accent: string;
  neon: string;
  fogTint: string;
  propStyle: string;
  loreTitle: string;
  loreText: string;
}

export interface InnerLayerLore {
  id: string;
  name: string;
  loreTitle: string;
  loreText: string;
}

export interface BiomesData {
  planetName: string;
  planetRadius: number;
  sublevelRadius: number;
  coreRadius: number;
  biomes: BiomeConfig[];
  innerLayers: InnerLayerLore[];
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  label?: string;
}

export interface SphericalCollider {
  normal: THREE.Vector3;
  baseRadius: number; // Radio físico del edificio en metros sobre la tangente
  height: number;
  layer: 'surface' | 'subcity';
}

export interface VehicleArchetype {
  id: string;
  name: string;
  bodyColor: number;
  roofColor: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  isPolice?: boolean;
  isHover?: boolean;
  isShip?: boolean; // Nave espacial con vuelo libre 3D
  isBike?: boolean; // Motocicleta neón inclinable
  length: number;
  width: number;
}

export type CustomCraftTarget = 'hover707' | 'starship707';

export type PaintFinishId =
  | 'holo_prism'
  | 'chrome_iridescent'
  | 'carbon_titanium'
  | 'cyber_gold'
  | 'vapor_mirage'
  | 'obsidian_matte';

export type DecalId =
  | 'none'
  | 'dragon_707'
  | 'vanguard'
  | 'jsr_graffiti'
  | 'cyber_stripes'
  | 'bio_circuit';

export type LedMode = 'solid' | 'pulse' | 'rainbow' | 'strobe';

export interface VehicleLedConfig {
  underglow: string;
  trim: string;
  headlights: string;
  thrusters: string;
  mode: LedMode;
  intensity: number; // 0.3..2.5
}

export interface VehicleCustomConfig {
  finish: PaintFinishId;
  baseColor: string;
  holoIntensity: number; // 0..1.5
  decal: DecalId;
  decalOpacity: number; // 0.15..1.0
  leds: VehicleLedConfig;
}

export interface VehicleCustomizationStore {
  hover707: VehicleCustomConfig;
  starship707: VehicleCustomConfig;
}

export const DEFAULT_VEHICLE_CUSTOM: VehicleCustomizationStore = {
  hover707: {
    finish: 'holo_prism',
    baseColor: '#192a48',
    holoIntensity: 0.85,
    decal: 'dragon_707',
    decalOpacity: 0.92,
    leds: {
      underglow: '#00f0ff',
      trim: '#ff2e93',
      headlights: '#aef9ff',
      thrusters: '#00f0ff',
      mode: 'pulse',
      intensity: 1.45,
    },
  },
  starship707: {
    finish: 'chrome_iridescent',
    baseColor: '#1b2238',
    holoIntensity: 0.95,
    decal: 'vanguard',
    decalOpacity: 0.94,
    leds: {
      underglow: '#ff2e93',
      trim: '#00f0ff',
      headlights: '#ffe6a3',
      thrusters: '#00f0ff',
      mode: 'pulse',
      intensity: 1.55,
    },
  },
};

export interface HoloUniforms {
  uHoloTime: { value: number };
  uHoloIntensity: { value: number };
  uHoloSpeed: { value: number };
  uHoloShift: { value: number };
}

export interface VehicleCustomHandles {
  nativeVisualGroup: THREE.Group;
  customGlbGroup: THREE.Group;
  hullMaterials: THREE.MeshPhysicalMaterial[];
  holoUniforms: HoloUniforms;
  decalMeshes: THREE.Mesh[];
  decalMaterials: THREE.MeshStandardMaterial[];
  ledMaterials: {
    underglow: THREE.MeshStandardMaterial[];
    trim: THREE.MeshStandardMaterial[];
    headlights: THREE.MeshStandardMaterial[];
    thrusters: THREE.MeshStandardMaterial[];
  };
}

export type GlbSlotId = 'hero' | 'hover707' | 'starship707';

export interface GlbSlotStatus {
  loaded: boolean;
  fileName: string;
  scale: number;
  yawDeg: number;
  hasAnimations: boolean;
}

export interface VehicleEntity {
  id: string;
  archetype: VehicleArchetype;
  mesh: THREE.Group;
  chassisGroup?: THREE.Group; // Subgrupo para inclinar suspensión (pitch/roll)
  customHandles?: VehicleCustomHandles;
  wheels: THREE.Object3D[];
  beaconLeft?: THREE.Mesh;
  beaconRight?: THREE.Mesh;
  position: THREE.Vector3;
  rotationY: number;
  speed: number;
  lateralSpeed: number; // Velocidad lateral de derrape
  steerAngle: number;
  boostEnergy: number; // 0..100 para turbo
  suspPitch: number;
  suspRoll: number;
  hp: number;
  maxHp: number;
  driver: 'none' | 'player' | 'traffic' | 'police' | 'target' | 'racer';
  laneIndex?: number;
  laneDir?: number;
  targetWaypointIndex?: number;
  world: WorldMode;
  // Estado esférico y de vuelo 3D en Ciudad Orbital
  orbitalUp?: THREE.Vector3;
  orbitalForward?: THREE.Vector3;
  orbitalRadius?: number;
  orbitalAltVel?: number;
  orbitalLayer?: OrbitalLayer;
  shipVelocity?: THREE.Vector3;
}

export interface PedestrianEntity {
  id: string;
  mesh: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  head?: THREE.Object3D;
  leftKnee?: THREE.Object3D;
  rightKnee?: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  position: THREE.Vector3;
  rotationY: number;
  speed: number;
  walkPhase: number;
  axis: 'x' | 'z';
  minBound: number;
  maxBound: number;
  dir: number;
  fleeTimer: number;
  hp: number;
  alive: boolean;
  respawnTimer: number;
  world: WorldMode;
  // Datos orbitales y física divertida de empuje/rebote (ragdoll ligero)
  orbitalAxis?: THREE.Vector3;
  orbitalSpeed?: number;
  orbitalRadius?: number;
  orbitalLayer?: 'surface' | 'subcity';
  isDynamicCrowd?: boolean;
  patrolCenter?: THREE.Vector3;
  patrolMaxAngle?: number;
  idleStationary?: boolean;
  knockbackVel?: THREE.Vector3;
  tumbleTimer?: number;
  tumbleSpin?: THREE.Vector3;
}

export interface ShopItem {
  id: string;
  type: 'business' | 'vehicle' | 'upgrade' | 'livery';
  world?: WorldMode;
  name: string;
  zone: string;
  price: number;
  description: string;
  incomePerTick?: number;
  vehicleArchetypeId?: string;
  liveryHex?: number;
  accentHex?: number;
  worldPos?: { x: number; z: number };
}

export interface MissionDef {
  id: string;
  title: string;
  category:
    | 'Pirateo'
    | 'Entrega Express'
    | 'Entrega'
    | 'Persecución'
    | 'Carrera'
    | 'Carrera Fase 1'
    | 'Carrera Fase 2'
    | 'Carrera Fase 3'
    | 'Contrato Cyber'
    | 'Orbital';
  world: WorldMode;
  reward: number;
  timeLimit: number;
  description: string;
}

export interface MissionState {
  activeMissionId: string | null;
  stageIndex: number;
  stageTotal: number;
  timeRemaining: number;
  objectiveText: string;
  targetPos: THREE.Vector3 | null;
  targetVehicleId?: string;
  completedIds: string[];
}

export interface RadioStation {
  id: string;
  dial: string;
  name: string;
  genre: string;
}

export const RADIO_STATIONS: RadioStation[] = [
  { id: 'orb', dial: 'ORBITAL FM 707', name: 'Synthwave Cyber707', genre: 'Transmisión Orbital' },
  { id: 'xebk', dial: 'XEBK 580 AM', name: 'Boleros de Kino', genre: 'Bolero costero' },
  { id: 'xeh', dial: 'XEH 920 AM', name: 'Norteña del Desierto', genre: 'Norteña sonorense' },
  { id: 'xew', dial: 'XEW 1040 AM', name: 'Mambo & Swing CDMX', genre: 'Orquesta 1958' },
  { id: 'off', dial: 'SIN SEÑAL', name: 'Radio apagada', genre: 'Silencio' },
];

export interface AxisCalibration {
  axisIndex: number;
  sign: 1 | -1;
}

export interface GamepadMapping {
  moveX: AxisCalibration;
  moveY: AxisCalibration;
  camX: AxisCalibration;
  camY: AxisCalibration;
  restValues: number[];
  deadzone: number;
  buttons: {
    jump: number;
    sprint: number;
    interact: number;
    camera: number;
    fire: number;
    radio: number;
  };
}

export type WeatherQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  // Gráficos e iluminación
  exposure: number; // 0.55..1.35 (default 0.86 — equilibrado sin encandilar)
  contrast: number; // 0.75..1.30 (default 1.0)
  bloomStrength: number; // 0.0..0.75 (default 0.22)
  celOutlines: boolean; // Contornos estilo Jet Set Radio / Anime
  weatherQuality: WeatherQuality; // Densidad de lluvia neón, ondas y polvo holográfico
  fogScale: number; // 0.35..1.5 (default 0.9)
  fov: number; // 60..88 (default 72)
  // Audio independiente (0..1)
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  engineVolume: number;
  // Mando y controles
  cameraSensitivity: number; // 0.4..2.0
  steerSensitivity: number; // 0.5..1.8
  invertCamY: boolean;
  invertFlightY: boolean;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  exposure: 0.86,
  contrast: 1.0,
  bloomStrength: 0.22,
  celOutlines: true,
  weatherQuality: 'high',
  fogScale: 0.9,
  fov: 72,
  masterVolume: 0.72,
  musicVolume: 0.65,
  sfxVolume: 0.82,
  engineVolume: 0.6,
  cameraSensitivity: 1.0,
  steerSensitivity: 1.0,
  invertCamY: false,
  invertFlightY: false,
};

export interface WaveHudState {
  active: boolean;
  waveNumber: number;
  dronesRemaining: number;
  dronesTotal: number;
  intermissionSec: number;
  bossAlive: boolean;
  dodgeStreak: number;
  bestWave: number;
  sectorName: string;
}

export interface HackHudState {
  active: boolean;
  nodeName: string;
  sectorName: string;
  nodeIndex: number;
  nodeTotal: number;
  progress: number; // 0..100
  inZone: boolean;
  distanceM: number;
  sequence: number[]; // 4 dígitos del 1 al 4
  stepIndex: number; // 0..3
  empFlashSec: number;
}

export interface CourierHudState {
  active: boolean;
  mode: 'alley' | 'aerial';
  checkpointIndex: number;
  checkpointTotal: number;
  streak: number;
  multiplier: number;
  bonusMoney: number;
  timeBonusFlashSec: number;
}

export interface HudSnapshot {
  world: WorldMode;
  orbitalLayer: OrbitalLayer;
  sectorId: string;
  sectorAccent: string;
  zoneName: string;
  sublevelLabel: string;
  weatherLabel: string;
  money: number;
  health: number;
  maxHealth: number;
  wantedStars: number;
  wantedEvading: boolean;
  activeDrones: number;
  wave: WaveHudState;
  hack: HackHudState;
  courier: CourierHudState;
  customGlbSlots: Record<GlbSlotId, GlbSlotStatus>;
  inVehicle: boolean;
  inShip: boolean;
  vehicleName: string;
  speedKmh: number;
  boostPct: number;
  jetpackPct: number;
  dashReady: boolean;
  weaponName: string;
  cameraMode: CameraMode;
  radioStation: RadioStation;
  radioMuted: boolean;
  mission: {
    activeTitle: string | null;
    objectiveText: string;
    timeRemaining: number;
    progressLabel: string;
  };
  interactPrompt: string | null;
  toastText: string | null;
  controlsHint: string;
  gamepadConnected: boolean;
  gamepadName: string;
  ownedItems: string[];
  activeLiveryId: string;
  completedMissions: string[];
  discoveredLoreIds: string[];
}
