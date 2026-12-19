// Motor principal 3D de KINO VICE: Ciudad Orbital (Cyber707) + Sonora 1958
// Incluye esfera hueca de 3 capas, colisiones tangentes, suspensión/derrape/turbo, vuelo 3D,
// Núcleo de gravedad cero, impactos divertidos en droides/cajas y pool de partículas zero-GC
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createTextureLibrary, type TextureLibrary } from './textures';
import { SoundEngine } from './audio';
import { InputManager } from './input';
import {
  ORBITAL_SHOP_ITEMS,
  VEHICLE_ARCHETYPES,
  applyVehicleCustomization,
  createAnimeHeroModel,
  createCharacterModel,
  createVehicleModel,
  createWeaponMesh,
  updateVehicleCustomAnimation,
  type CharacterRig,
} from './models';
import { disposeGlbAsset, parseGlbFile, type LoadedGlbAsset } from './glbImporter';
import {
  SHOP_ITEMS,
  buildSonoraWorld,
  getSonoraZoneName,
  type SonoraWorldData,
} from './worldSonora';
import {
  BIOMES_DATA,
  ORBITAL_MERIDIAN_LONS,
  buildOrbitalWorld,
  getBiomeAtDirection,
  latLonToNormal,
  type LoreTerminal,
  type OrbitalInterior,
  type OrbitalWorldData,
} from './worldOrbital';
import {
  OrbitalWeatherSystem,
  createSoftParticleTexture,
  spawnOrbitalDrone,
  type DroneProjectile,
  type DroneRole,
  type OrbitalDroneEntity,
  type OrbitalTrafficUnit,
} from './orbitalSystems';
import {
  DELIVERY_WAYPOINTS,
  MISSIONS,
  RACE_WAYPOINTS,
  getExpressAerial8SectorsWaypoints,
  getExpressAerialPolarWaypoints,
  getExpressAlleyEquatorWaypoints,
  getExpressAlleyNeonWaypoints,
  getHackAllSectorsNodes,
  getHackNeonWaterNodes,
  getHackPolarPortNodes,
  getOrbitalBeaconWaypoints,
  getOrbitalCoreRaceWaypoints,
  getOrbitalExteriorShipWaypoints,
  getOrbitalGhostSignalWaypoints,
  getOrbitalSmuggleCryoWaypoints,
  getOrbitalSurfaceRaceWaypoints,
  type HackNodeSpec,
} from './missions';
import {
  DEFAULT_GAME_SETTINGS,
  DEFAULT_VEHICLE_CUSTOM,
  WEAPONS,
  type CameraMode,
  type CourierHudState,
  type CustomCraftTarget,
  type GameSettings,
  type GlbSlotId,
  type GlbSlotStatus,
  type HackHudState,
  type HudSnapshot,
  type MissionState,
  type OrbitalLayer,
  type PedestrianEntity,
  type VehicleCustomConfig,
  type VehicleCustomizationStore,
  type VehicleEntity,
  type WaveHudState,
  type WeaponId,
  type WorldMode,
} from './types';

const SAVE_KEY = 'kino_vice_progress_v2';
const SETTINGS_KEY = 'kino_vice_settings_v1';
const CUSTOM_KEY = 'kino_vice_vehicle_custom_v1';

interface SavedProgress {
  money: number;
  ownedItems: string[];
  completedMissions: string[];
  discoveredLoreIds: string[];
}

// Pool preasignado de partículas (propulsores, chispas de choque, cajas rotas, campos de fuerza)
interface ParticleSlot {
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

const MAX_PARTICLES = 260;

// Vectores temporales reutilizables fuera del bucle para cero GC
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _v6 = new THREE.Vector3();
const _colTangent = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _quat2 = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _colA = new THREE.Color();
const _colB = new THREE.Color();

export class KinoViceEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onPauseRequested: () => void;
  private onLoreScanned: (terminal: LoreTerminal) => void;
  private onOpenShopRequested?: () => void;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private textures: TextureLibrary;
  public sound: SoundEngine;
  public input: InputManager;

  // Iluminación dinámica
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private playerNeonLight: THREE.PointLight;

  // Mundos (arranca directo en DLC Ciudad Orbital según prioridad del usuario)
  private worldMode: WorldMode = 'orbital';
  private sonoraWorld: SonoraWorldData;
  private orbitalWorld: OrbitalWorldData;

  // Jugador
  private playerRig: CharacterRig;
  private playerPos = new THREE.Vector3();
  private playerVelY = 0;
  private playerYaw = Math.PI / 2;
  private playerGrounded = true;
  private playerWalkPhase = 0;
  private playerHealth = 100;
  private playerMaxHealth = 100;
  private playerAimTimer = 0;
  private playerLandSquash = 0;

  // Estado esférico, física tangencial suave y 3 capas + interiores 3D de micro-negocios
  private orbitalUp = new THREE.Vector3(0, 1, 0);
  private orbitalForward = new THREE.Vector3(0, 0, 1);
  private orbitalRadius = BIOMES_DATA.planetRadius;
  private orbitalAltitudeVel = 0;
  private orbitalLayer: OrbitalLayer = 'surface';
  private orbitalMoveVel = new THREE.Vector3(); // Momentum tangencial suave a pie
  private coreVelocity = new THREE.Vector3(); // Velocidad libre 3D en el Núcleo 0-G
  private rampCooldown = 0;

  // Micro-negocios entrables 3D (habitación de piso plano)
  private activeInterior: OrbitalInterior | null = null;
  private interiorYaw = Math.PI;
  private interiorCooldown = 0;
  private bizPayoutCooldowns = new Map<string, number>();

  // Cámara tercera/primera persona
  private cameraMode: CameraMode = 'third';
  private camYaw = Math.PI / 2;
  private camPitch = 0.25;
  private camCurrentPos = new THREE.Vector3();
  private camCurrentLook = new THREE.Vector3();

  // Entidades dinámicas
  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private drones: OrbitalDroneEntity[] = [];
  private droneProjectiles: DroneProjectile[] = [];
  private orbitalTraffic: OrbitalTrafficUnit[] = [];
  private weatherSystem: OrbitalWeatherSystem;
  private activeVehicle: VehicleEntity | null = null;
  private tracers: { line: THREE.Line; life: number }[] = [];

  // Sistema de partículas zero-GC
  private particlePoints: THREE.Points;
  private particleSpriteTex: THREE.CanvasTexture;
  private particlePositions = new Float32Array(MAX_PARTICLES * 3);
  private particleColors = new Float32Array(MAX_PARTICLES * 3);
  private particleSlots: ParticleSlot[] = [];
  private particleCursor = 0;
  private shipCollisionSfxCooldown = 0;

  // Parkour futurista (Jetpack Orbital + Dash Aéreo)
  private jetpackFuel = 100;
  private jetpackActive = false;
  private dashCooldown = 0;
  private dashActiveTimer = 0;
  private dashDir = new THREE.Vector3();
  private lastDamageElapsed = 0;

  // Armas y combate (3 armas Cyber707 en Orbital / 3 armas clásicas en Sonora 1958)
  private readonly orbitalWeaponOrder: WeaponId[] = ['plasma', 'emp', 'gravity'];
  private readonly sonoraWeaponOrder: WeaponId[] = ['fists', 'revolver', 'shotgun'];
  private weaponOrder: WeaponId[] = ['plasma', 'emp', 'gravity'];
  private weaponIndex = 0;
  private weaponCooldown = 0;
  private muzzleFlash: THREE.Mesh;

  // Sistema policial 5 estrellas (Sonora + Drones Orbitales)
  private wantedStars = 0;
  private wantedHeat = 0;
  private evadeTimer = 0;
  private policeSpawnTimer = 0;
  private wantedEvading = false;

  // Economía, mejoras y pinturas orbitales
  private money = 2000;
  private ownedItems: string[] = ['livery_cyan'];
  private activeLiveryId = 'livery_cyan';
  private activeLiveryHex = 0x1a2640;
  private discoveredLoreIds: string[] = [];
  private incomeTimer = 0;
  private rogueDronesRemaining = 0;
  private convoyVehicleId: string | null = null;

  // Misiones y carreras por fases
  private missionState: MissionState = {
    activeMissionId: null,
    stageIndex: 0,
    stageTotal: 0,
    timeRemaining: 0,
    objectiveText: '',
    targetPos: null,
    completedIds: [],
  };
  private waypointMesh: THREE.Group;
  private hackDomeMesh: THREE.Group;

  // Personalización visual avanzada (Pinturas holográficas, calcomanías y LEDs RGB por zona) + Importador GLB
  private vehicleCustom: VehicleCustomizationStore = {
    hover707: { ...DEFAULT_VEHICLE_CUSTOM.hover707, leds: { ...DEFAULT_VEHICLE_CUSTOM.hover707.leds } },
    starship707: {
      ...DEFAULT_VEHICLE_CUSTOM.starship707,
      leds: { ...DEFAULT_VEHICLE_CUSTOM.starship707.leds },
    },
  };
  private glbAssets: Partial<Record<GlbSlotId, LoadedGlbAsset>> = {};
  private glbSlotStatus: Record<GlbSlotId, GlbSlotStatus> = {
    hero: { loaded: false, fileName: '', scale: 1.0, yawDeg: 0, hasAnimations: false },
    hover707: { loaded: false, fileName: '', scale: 1.0, yawDeg: 0, hasAnimations: false },
    starship707: { loaded: false, fileName: '', scale: 1.0, yawDeg: 0, hasAnimations: false },
  };
  private glbMountedVehicleId: Partial<Record<'hover707' | 'starship707', string>> = {};

  // Estado de contratos de Pirateo (Domo 3D + defensa drones + secuencia [1-4] + EMP)
  private hackActive = false;
  private hackNodes: HackNodeSpec[] = [];
  private hackProgress = 0;
  private hackSequence: number[] = [1, 2, 3, 4];
  private hackStepIndex = 0;
  private hackDroneTimer = 0;
  private hackEmpFlashSec = 0;
  private hackInZone = false;
  private hackDistanceM = 0;

  // Estado de contratos de Entrega Express (Callejones en Aerodeslizador + Aros Aéreos en Caza)
  private courierActive = false;
  private courierMode: 'alley' | 'aerial' = 'alley';
  private courierWaypoints: THREE.Vector3[] = [];
  private courierStreak = 0;
  private courierBonusMoney = 0;
  private courierTimeBonusFlashSec = 0;

  // Avisos en pantalla, ajustes en vivo y Modo Oleadas 8 Sectores
  private settings: GameSettings = { ...DEFAULT_GAME_SETTINGS };
  private vehicleHoverAlt = 0;
  private waveActive = false;
  private waveNumber = 0;
  private waveTotalDrones = 0;
  private waveIntermissionTimer = 0;
  private waveDodgeStreak = 0;
  private bestWave = 0;
  private waveSectorName = 'Centro de Neón';
  private toastText: string | null = null;
  private toastTimer = 0;
  private interactPrompt: string | null = null;
  private hudThrottle = 0;
  private paused = false;

  constructor(options: {
    container: HTMLElement;
    minimapCanvas: HTMLCanvasElement;
    onHudUpdate: (hud: HudSnapshot) => void;
    onPauseRequested: () => void;
    onLoreScanned: (terminal: LoreTerminal) => void;
    onOpenShopRequested?: () => void;
  }) {
    this.container = options.container;
    this.minimapCanvas = options.minimapCanvas;
    this.minimapCtx = options.minimapCanvas.getContext('2d')!;
    this.onHudUpdate = options.onHudUpdate;
    this.onPauseRequested = options.onPauseRequested;
    this.onLoreScanned = options.onLoreScanned;
    this.onOpenShopRequested = options.onOpenShopRequested;

    // 1. Detectar software WebGL (SwiftShader/llvmpipe) solo para ajustar costo gráfico
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer PBR moderno (r160+)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.settings.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'block w-full h-full outline-none';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.showToast('Contexto WebGL pausado — restaurando...');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.showToast('Contexto WebGL restaurado.');
    });

    // 3. Escena y reflejos de entorno controlados (sin sobreexposición blanca)
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      (this.container.clientWidth || window.innerWidth) /
        (this.container.clientHeight || window.innerHeight),
      0.2,
      2400,
    );

    // Post-procesado Bloom neón controlado en GPUs de hardware (umbral alto 0.92 para no quemar colores)
    if (!this.isSoftwareGl) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        this.settings.bloomStrength,
        0.32,
        0.92,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // 4. Iluminación 3 puntos equilibrada (contraste nítido estilo Jet Set Radio / Anime)
    this.hemiLight = new THREE.HemisphereLight(0x7cfcff, 0x261a38, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xe6f2ff, 0.92);
    this.sunLight.position.set(160, 190, 110);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 460;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xff2e93, 0.32);
    this.rimLight.position.set(-140, -60, -120);
    this.scene.add(this.rimLight);

    // Luz neón sutil que sigue a la protagonista para dar volumen sin deslumbrar
    this.playerNeonLight = new THREE.PointLight(0x00f0ff, 4.8, 28, 1.5);
    this.scene.add(this.playerNeonLight);

    // 5. Sistemas base
    this.textures = createTextureLibrary(this.renderer);
    this.sound = new SoundEngine();
    this.input = new InputManager(this.renderer.domElement);

    // 6. Construir ambos mundos (inicia en Ciudad Orbital Cyber707)
    this.sonoraWorld = buildSonoraWorld(this.textures);
    this.orbitalWorld = buildOrbitalWorld(this.textures);
    this.sonoraWorld.group.visible = false;
    this.orbitalWorld.group.visible = true;
    this.scene.add(this.sonoraWorld.group);
    this.scene.add(this.orbitalWorld.group);

    // 7. Pool de partículas preasignado
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particleSlots.push({ life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
      this.particlePositions[i * 3 + 1] = -9999;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    this.particleSpriteTex = createSoftParticleTexture('orb');
    this.particlePoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.54,
        map: this.particleSpriteTex,
        vertexColors: true,
        transparent: true,
        alphaTest: 0.01,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // 7B. Sistema de clima dinámico por bioma
    this.weatherSystem = new OrbitalWeatherSystem(this.scene);

    // 8. Protagonista estilizada Anime-Cyberpunk
    this.playerRig = createAnimeHeroModel(this.textures);
    this.scene.add(this.playerRig.group);

    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
    );
    this.muzzleFlash.visible = false;
    this.scene.add(this.muzzleFlash);
    this.equipWeapon(this.weaponOrder[this.weaponIndex]);

    // Aro/baliza de misión y carreras + Domo Holográfico de Pirateo 3D
    this.waypointMesh = this.createWaypointBeacon();
    this.waypointMesh.visible = false;
    this.scene.add(this.waypointMesh);

    this.hackDomeMesh = this.createHackDomeMesh();
    this.hackDomeMesh.visible = false;
    this.scene.add(this.hackDomeMesh);

    // Cargar personalización visual antes de poblar los vehículos orbitales
    this.loadVehicleCustomization();

    // 9. Poblar entidades de ambos mundos
    this.spawnInitialSonoraEntities();
    this.spawnInitialOrbitalEntities();

    // 10. Colocar protagonista mirando a lo largo del Callejón Neón (Centro de Neón)
    this.placePlayerInOrbitalSpawn();
    this.loadProgress();
    this.loadSettings();
    if (!this.ownedItems.includes('livery_cyan')) this.ownedItems.push('livery_cyan');
    if (this.ownedItems.includes('upg_armor')) {
      this.playerMaxHealth = 160;
      this.playerHealth = 160;
    }
    this.applyWorldAtmosphere('orbital');
    this.applySettings();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.emitHud();
    this.showToast(
      'Ciudad Orbital Cyber707 — [G] Modo Oleadas · [F] Abordar / Locales · Ajustes en la barra superior',
      5.2,
    );
    this.startLoop();
  }

  private placePlayerInOrbitalSpawn(): void {
    this.activeInterior = null;
    this.orbitalLayer = 'surface';
    this.orbitalRadius = this.orbitalWorld.planetRadius;
    this.orbitalAltitudeVel = 0;
    this.orbitalMoveVel.set(0, 0, 0);
    this.orbitalUp.copy(this.orbitalWorld.spawnNormal);
    this.orbitalForward.set(0, 1, 0).projectOnPlane(this.orbitalUp).normalize();
    this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
    this.orientObjectOnSphere(this.playerRig.group, this.playerPos, this.orbitalUp, this.orbitalForward);
    this.camCurrentPos
      .copy(this.playerPos)
      .addScaledVector(this.orbitalUp, 3.8)
      .addScaledVector(this.orbitalForward, -7.8);
    this.camCurrentLook.copy(this.playerPos).addScaledVector(this.orbitalUp, 2.1);
  }

  private createWaypointBeacon(): THREE.Group {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.42, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: 1.8,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.2;
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.22, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xff2e93,
        emissive: 0xff2e93,
        emissiveIntensity: 1.6,
      }),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 1.2;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.4, 34, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 17;
    g.add(ring, innerRing, beam);
    return g;
  }

  // Emite una partícula desde el pool sin asignar memoria
  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    life = 0.55,
  ): void {
    const idx = this.particleCursor;
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    const slot = this.particleSlots[idx];
    slot.life = life;
    slot.maxLife = life;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;

    this.particlePositions[idx * 3] = x;
    this.particlePositions[idx * 3 + 1] = y;
    this.particlePositions[idx * 3 + 2] = z;

    _colA.setHex(colorHex);
    this.particleColors[idx * 3] = _colA.r;
    this.particleColors[idx * 3 + 1] = _colA.g;
    this.particleColors[idx * 3 + 2] = _colA.b;
  }

  private emitBurst(pos: THREE.Vector3, colorHex: number, count = 14, speed = 10): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        pos.x,
        pos.y,
        pos.z,
        (Math.random() - 0.5) * speed * 2,
        (Math.random() - 0.5) * speed * 2,
        (Math.random() - 0.5) * speed * 2,
        colorHex,
        0.4 + Math.random() * 0.45,
      );
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const slot = this.particleSlots[i];
      if (slot.life <= 0) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        this.particlePositions[i * 3 + 1] = -9999;
      } else {
        this.particlePositions[i * 3] += slot.vx * dt;
        this.particlePositions[i * 3 + 1] += slot.vy * dt;
        this.particlePositions[i * 3 + 2] += slot.vz * dt;
        slot.vx *= 0.96;
        slot.vy *= 0.96;
        slot.vz *= 0.96;
      }
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
    this.particlePoints.geometry.attributes.color.needsUpdate = true;
  }

  private loadProgress(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedProgress>;
        if (typeof parsed.money === 'number') this.money = parsed.money;
        if (Array.isArray(parsed.ownedItems)) this.ownedItems = parsed.ownedItems;
        if (Array.isArray(parsed.completedMissions)) {
          this.missionState.completedIds = parsed.completedMissions;
        }
        if (Array.isArray(parsed.discoveredLoreIds)) {
          this.discoveredLoreIds = parsed.discoveredLoreIds;
        }
      }
    } catch {
      // Sin guardado previo
    }
  }

  private saveProgress(): void {
    try {
      const data: SavedProgress = {
        money: Math.round(this.money),
        ownedItems: this.ownedItems,
        completedMissions: this.missionState.completedIds,
        discoveredLoreIds: this.discoveredLoreIds,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignorar errores de cuota
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.input.uiBlocksInput = p;
    if (p && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public showToast(message: string, duration = 3.5): void {
    this.toastText = message;
    this.toastTimer = duration;
    this.emitHud();
  }

  public getLoreEntries() {
    return this.orbitalWorld.loreTerminals.map((t) => ({
      id: t.id,
      title: t.title,
      text: t.text,
      sectorId: t.sectorId,
      layer: t.layer,
      discovered: this.discoveredLoreIds.includes(t.id),
    }));
  }

  // Invoca instantáneamente un Aerodeslizador o Caza Orbital 3D frente al jugador
  public summonOrbitalCraft(kind: 'hover707' | 'starship707'): void {
    if (this.worldMode !== 'orbital') {
      this.switchWorld('orbital');
    }
    if (this.activeVehicle) this.exitVehicle();

    const up = this.orbitalLayer === 'core' ? new THREE.Vector3(0, 1, 0) : this.orbitalUp.clone();
    const fwd = this.orbitalForward.clone().projectOnPlane(up).normalize();
    const spawnPos =
      this.orbitalLayer === 'core'
        ? this.playerPos.clone().addScaledVector(fwd, 7)
        : up
            .clone()
            .addScaledVector(fwd, 0.065)
            .normalize()
            .multiplyScalar(
              this.orbitalLayer === 'subcity'
                ? this.orbitalWorld.sublevelRadius
                : this.orbitalWorld.planetRadius,
            );

    const craft = this.spawnVehicle(
      kind,
      spawnPos,
      0,
      'none',
      'orbital',
      this.activeLiveryHex,
    );
    craft.orbitalUp = spawnPos.clone().normalize();
    craft.orbitalForward = fwd.clone().projectOnPlane(craft.orbitalUp).normalize();
    craft.orbitalRadius = spawnPos.length();
    craft.orbitalLayer = this.orbitalLayer;
    this.orientObjectOnSphere(craft.mesh, craft.position, craft.orbitalUp, craft.orbitalForward);
    this.emitBurst(craft.position, 0x00f0ff, 18, 9);
    this.showToast(
      kind === 'starship707'
        ? '¡Caza Orbital 707 desplegado! Pulsa [F] para volar en 3D.'
        : '¡Aerodeslizador 707 desplegado! Pulsa [F] para conducir.',
      3.5,
    );
  }

  private spawnInitialSonoraEntities(): void {
    const parked: [string, number, number, number, number?][] = [
      ['sedan58', -151, 8, 0, 0x2a7f87],
      ['pickup58', -164, -14, Math.PI, 0xb64b2c],
      ['roadster58', -144, -42, Math.PI / 2, 0xc92c2a],
      ['sedan58', 29, -18, 0, 0x4b7d5b],
      ['pickup58', 68, 12, Math.PI / 2, 0x8a5b32],
      ['turboCdmx', 222, -16, 0, 0xd99b26],
      ['police58', 112, 22, -Math.PI / 2],
    ];
    parked.forEach(([archId, x, z, rotY, color], idx) => {
      this.spawnVehicle(archId, new THREE.Vector3(x, 0, z), rotY, 'none', 'sonora', color, `parked_${idx}`);
    });

    const trafficColors = [0x3d7c8a, 0xc2653c, 0x5c8055, 0xc9a342, 0x7b4c5e, 0x455a75];
    const trafficArch = ['sedan58', 'pickup58', 'sedan58', 'roadster58'];
    this.sonoraWorld.roadLanes.forEach((lane, laneIdx) => {
      for (let k = 0; k < 2; k++) {
        const t = 0.22 + k * 0.52;
        const along = lane.min + (lane.max - lane.min) * t;
        const pos =
          lane.axis === 'x'
            ? new THREE.Vector3(along, 0, lane.coord)
            : new THREE.Vector3(lane.coord, 0, along);
        const rotY =
          lane.axis === 'x'
            ? lane.dir > 0
              ? Math.PI / 2
              : -Math.PI / 2
            : lane.dir > 0
              ? 0
              : Math.PI;
        const v = this.spawnVehicle(
          trafficArch[(laneIdx + k) % trafficArch.length],
          pos,
          rotY,
          'traffic',
          'sonora',
          trafficColors[(laneIdx * 2 + k) % trafficColors.length],
          `traffic_${laneIdx}_${k}`,
        );
        v.laneIndex = laneIdx;
        v.laneDir = lane.dir;
        v.speed = 11 + (k % 2) * 3;
      }
    });

    const shirts = [0xd85740, 0x2f7c85, 0xe2b857, 0x5b7d48, 0x9b5472, 0xeee1c4];
    const pants = [0x2e353f, 0x5c4433, 0x3b4d3e, 0x4a3d4f];
    this.sonoraWorld.sidewalks.forEach((sw, swIdx) => {
      for (let j = 0; j < 3; j++) {
        const zPos = sw.min + ((j + 0.5) / 3) * (sw.max - sw.min);
        const rig = createCharacterModel(this.textures, {
          shirtColor: shirts[(swIdx + j) % shirts.length],
          pantsColor: pants[(swIdx * 2 + j) % pants.length],
          hatColor: (swIdx + j) % 2 === 0 ? 0xcab286 : undefined,
        });
        const pos = new THREE.Vector3(sw.coord + (j % 2 === 0 ? -0.6 : 0.6), 0.22, zPos);
        rig.group.position.copy(pos);
        rig.group.visible = false;
        this.scene.add(rig.group);
        this.pedestrians.push({
          id: `ped_sonora_${swIdx}_${j}`,
          mesh: rig.group,
          leftLeg: rig.leftLeg,
          rightLeg: rig.rightLeg,
          leftArm: rig.leftArm,
          rightArm: rig.rightArm,
          position: pos,
          rotationY: j % 2 === 0 ? 0 : Math.PI,
          speed: 2.1 + (j % 3) * 0.35,
          walkPhase: j * 1.4,
          axis: sw.axis,
          minBound: sw.min,
          maxBound: sw.max,
          dir: j % 2 === 0 ? 1 : -1,
          fleeTimer: 0,
          hp: 50,
          alive: true,
          respawnTimer: 0,
          world: 'sonora',
        });
      }
    });
  }

  private spawnInitialOrbitalEntities(): void {
    const R = this.orbitalWorld.planetRadius;
    const Rsub = this.orbitalWorld.sublevelRadius;

    // 1. 18 Vehículos estacionados y abordables en calles de los 8 sectores y Sub-ciudad
    const parkedOrbital: [string, number, number, number, number][] = [
      // Centro de Neón / Callejón Héroe (varios modelos listos frente al jugador)
      ['hover707', 1.4, 29.0, R, 0x1a2640],
      ['cyberbike707', -1.2, 29.1, R, 0x201533],
      ['taxi707', 0.4, 34.2, R, 0xe6b21e],
      ['starship707', 3.6, 30.8, R, 0x271e3d],
      // Bulevar Ecuatorial y cruces de los otros 5 gajos
      ['hover707', 1.6, 88, R, 0x143347], // Reservorio de Agua
      ['cyberbike707', -1.6, 92, R, 0x122b3a],
      ['starship707', 6.5, 149, R, 0x3b2b18], // Puerto Espacial
      ['hover707', 1.6, 152, R, 0x3b2c1a],
      ['taxi707', -1.6, 208, R, 0xd49d1c], // Desierto de Droides
      ['cyberbike707', 1.6, 212, R, 0x422418],
      ['hover707', 1.6, 268, R, 0x1a382c], // Jardines Elevados
      ['taxi707', -1.6, 272, R, 0xe6b21e],
      ['cyberbike707', 1.6, 328, R, 0x163826], // Selva Hidropónica
      ['hover707', -1.6, 332, R, 0x1c2b3d],
      // Casquetes Polares (Sector Congelado y Sur)
      ['hover707', 36.2, 30, R, 0x1c3a4f],
      ['cyberbike707', -36.2, 30, R, 0x2e1a3d],
      // Capa 2: Bóveda de Sub-ciudad
      ['hover707', 6.5, 31.0, Rsub, 0x2f1c3b],
      ['cyberbike707', 11.2, 29.2, Rsub, 0x38192f],
    ];

    parkedOrbital.forEach(([archId, lat, lon, rad, col], idx) => {
      const n = latLonToNormal(lat, lon);
      const v = this.spawnVehicle(archId, n.clone().multiplyScalar(rad), 0, 'none', 'orbital', col, `orb_parked_${idx}`);
      v.orbitalUp = n.clone();
      v.orbitalForward = new THREE.Vector3(0, 1, 0).projectOnPlane(n).normalize();
      if (v.orbitalForward.lengthSq() < 0.01) v.orbitalForward.set(1, 0, 0);
      v.orbitalRadius = rad;
      v.orbitalLayer = rad < R - 10 ? 'subcity' : 'surface';
      if (v.archetype.isShip) v.shipVelocity = new THREE.Vector3();
      this.orientObjectOnSphere(v.mesh, v.position, v.orbitalUp, v.orbitalForward);
    });

    // 2. 96 NPCs articulados (Ciudadanos Cyberpunk + Droides) con patrulla local, plazas de negocios y multitud dinámica en los 8 sectores
    const citizenJackets = [0x1f2847, 0x3d193b, 0x153b3b, 0x452d19, 0x262140, 0x1e3829, 0x471b28];
    const citizenNeons = [0x00f0ff, 0xff2e93, 0x7cffb2, 0xffd54f, 0xb388ff, 0xff8c42];
    const hairColors = [0x1c1829, 0x472840, 0x2a3b52, 0xd4c8e8, 0x5c3624];
    const skinTones = [0xf2cbb5, 0xdba584, 0xc28b69, 0xf7dac8];

    const addOrbitalNpc = (
      idx: number,
      dir: THREE.Vector3,
      axis: THREE.Vector3,
      rad: number,
      isSub: boolean,
      isDroid: boolean,
      opts?: {
        isDynamicCrowd?: boolean;
        patrolCenter?: THREE.Vector3;
        patrolMaxAngle?: number;
        idleStationary?: boolean;
        speedRad?: number;
      },
    ) => {
      const neonCol = citizenNeons[idx % citizenNeons.length];
      const rig = createCharacterModel(this.textures, {
        shirtColor: isDroid ? neonCol : citizenJackets[idx % citizenJackets.length],
        pantsColor: isDroid ? 0x1e2230 : 0x181b26,
        skinColor: isDroid ? 0xa4b0c2 : skinTones[idx % skinTones.length],
        hatColor: hairColors[idx % hairColors.length],
        isDroid,
        isCyberCitizen: !isDroid,
        neonColor: neonCol,
      });

      const cleanDir = dir.clone().normalize();
      const layer: 'surface' | 'subcity' = isSub ? 'subcity' : 'surface';
      this.resolveOrbitalBuildingCollisions(cleanDir, rad, 0.9, layer);
      const pos = cleanDir.clone().multiplyScalar(rad);
      const fwd = _v2.crossVectors(axis, cleanDir);
      if (fwd.lengthSq() < 0.001) fwd.set(0, 1, 0).projectOnPlane(cleanDir);
      fwd.normalize();
      this.orientObjectOnSphere(rig.group, pos, cleanDir, fwd);
      this.scene.add(rig.group);

      const baseOrbSpeed =
        opts?.speedRad ?? (0.0085 + (idx % 4) * 0.0018) * (idx % 2 === 0 ? 1 : -1);

      this.pedestrians.push({
        id: `ped_orbital_${idx}`,
        mesh: rig.group,
        hips: rig.hips,
        spine: rig.spine,
        head: rig.head,
        leftLeg: rig.leftLeg,
        rightLeg: rig.rightLeg,
        leftKnee: rig.leftKnee,
        rightKnee: rig.rightKnee,
        leftArm: rig.leftArm,
        rightArm: rig.rightArm,
        leftElbow: rig.leftElbow,
        rightElbow: rig.rightElbow,
        position: pos,
        rotationY: 0,
        speed: 2.6 + (idx % 3) * 0.45,
        walkPhase: idx * 0.85,
        axis: 'z',
        minBound: -10,
        maxBound: 10,
        dir: 1,
        fleeTimer: 0,
        hp: 60,
        alive: true,
        respawnTimer: 0,
        world: 'orbital',
        orbitalAxis: axis.clone().normalize(),
        orbitalSpeed: baseOrbSpeed,
        orbitalRadius: rad,
        orbitalLayer: layer,
        isDynamicCrowd: opts?.isDynamicCrowd,
        patrolCenter: opts?.patrolCenter?.clone().normalize(),
        patrolMaxAngle: opts?.patrolMaxAngle,
        idleStationary: opts?.idleStationary,
        knockbackVel: new THREE.Vector3(),
        tumbleTimer: 0,
        tumbleSpin: new THREE.Vector3(),
      });
    };

    let npcCounter = 0;
    const spawnAnchor = this.orbitalWorld.spawnNormal.clone();

    // 2A) 18 Ciudadanos y Droides con patrulla local en las aceras del Callejón Neón (¡siempre activos cerca del inicio!)
    for (let i = 0; i < 18; i++) {
      const lat = -4.5 + i * 0.62;
      const sideLon = i % 2 === 0 ? 28.9 : 31.1;
      const dir = latLonToNormal(lat, sideLon);
      const lonRad = (sideLon * Math.PI) / 180;
      const meridianAxis = new THREE.Vector3(-Math.sin(lonRad), 0, Math.cos(lonRad)).normalize();
      addOrbitalNpc(npcCounter++, dir, meridianAxis, R, false, i % 4 === 0, {
        patrolCenter: spawnAnchor,
        patrolMaxAngle: 0.14,
      });
    }

    // 2B) 12 Ciudadanos/clientes charlando justo frente a los 6 micro-negocios y la plaza central
    this.orbitalWorld.interiors.forEach((shop, sIdx) => {
      const layerR = shop.layer === 'subcity' ? Rsub : R;
      const outwardDir = shop.exitNormal.clone().sub(shop.doorNormal).projectOnPlane(shop.doorNormal);
      if (outwardDir.lengthSq() < 0.000001) outwardDir.set(0, 1, 0).projectOnPlane(shop.doorNormal);
      outwardDir.normalize();
      const sideVec = new THREE.Vector3().crossVectors(shop.doorNormal, outwardDir).normalize();
      for (const side of [-1, 1] as const) {
        const n = shop.exitNormal
          .clone()
          .addScaledVector(outwardDir, 1.8 / layerR)
          .addScaledVector(sideVec, (side * 2.4) / layerR)
          .normalize();
        const walkAxis = new THREE.Vector3().crossVectors(n, outwardDir).normalize();
        addOrbitalNpc(npcCounter++, n, walkAxis, layerR, shop.layer === 'subcity', (sIdx + (side > 0 ? 1 : 0)) % 3 === 0, {
          idleStationary: side < 0,
          patrolCenter: shop.exitNormal,
          patrolMaxAngle: 0.06,
        });
      }
    });

    // 2C) 24 Multitud Dinámica de Sector: siempre acompañan la zona que exploras en los 8 biomas y Sub-ciudad
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const distRad = (14 + (i % 6) * 8) / R;
      const east = new THREE.Vector3(-Math.sin((30 * Math.PI) / 180), 0, Math.cos((30 * Math.PI) / 180)).normalize();
      const north = new THREE.Vector3().crossVectors(spawnAnchor, east).normalize();
      const dir = spawnAnchor
        .clone()
        .addScaledVector(east, Math.cos(ang) * distRad)
        .addScaledVector(north, Math.sin(ang) * distRad)
        .normalize();
      const walkDir = east
        .clone()
        .multiplyScalar(-Math.sin(ang + 0.4))
        .addScaledVector(north, Math.cos(ang + 0.4))
        .normalize();
      const walkAxis = new THREE.Vector3().crossVectors(dir, walkDir).normalize();
      addOrbitalNpc(npcCounter++, dir, walkAxis, R, false, i % 4 === 1, {
        isDynamicCrowd: true,
      });
    }

    // 2D) 24 Ciudadanos y Droides caminando por ambas aceras del Gran Bulevar Ecuatorial (lat ±2.65°)
    for (let i = 0; i < 24; i++) {
      const lon = (i * 15 + 7) % 360;
      const lat = i % 2 === 0 ? 2.65 : -2.65;
      const dir = latLonToNormal(lat, lon);
      const eqAxis = new THREE.Vector3(0, i % 2 === 0 ? 1 : -1, 0);
      addOrbitalNpc(npcCounter++, dir, eqAxis, R, false, i % 3 === 0);
    }

    // 2E) 12 NPCs recorriendo las 6 Avenidas Meridianas (conectando todos los biomas)
    for (let i = 0; i < 12; i++) {
      const mLon = ORBITAL_MERIDIAN_LONS[i % ORBITAL_MERIDIAN_LONS.length];
      const lat = -26 + ((i * 15) % 52);
      const dir = latLonToNormal(lat, mLon + (i % 2 === 0 ? 1.15 : -1.15));
      const lonRad = (mLon * Math.PI) / 180;
      const meridianAxis = new THREE.Vector3(-Math.sin(lonRad), 0, Math.cos(lonRad)).normalize();
      addOrbitalNpc(npcCounter++, dir, meridianAxis, R, false, i % 3 === 1);
    }

    // 2F) 10 Habitantes y Droides adicionales en la Bóveda de Sub-ciudad (corredor ecuatorial)
    for (let i = 0; i < 10; i++) {
      const lon = (i * 36 + 18) % 360;
      const lat = i % 2 === 0 ? 2.0 : -2.0;
      const dir = latLonToNormal(lat, lon);
      const subAxis = new THREE.Vector3(0, i % 2 === 0 ? 1 : -1, 0);
      addOrbitalNpc(npcCounter++, dir, subAxis, Rsub, true, i % 2 === 0);
    }

    // 3. 20 Vehículos de tráfico superficial circulando por el Bulevar Ecuatorial y las 6 Avenidas Meridianas (¡todos abordables con [F]!)
    const trafficPalette = [0x1c2b4a, 0x3b1a3d, 0x1a3b38, 0xe6b21e, 0x27203f, 0x1f2d38, 0x3a1829];
    const trafficTypes: ('hover707' | 'taxi707' | 'cyberbike707')[] = ['hover707', 'taxi707', 'cyberbike707', 'hover707'];

    for (let i = 0; i < 20; i++) {
      const archId = trafficTypes[i % trafficTypes.length];
      const bodyColor = archId === 'taxi707' ? 0xe6b21e : trafficPalette[i % trafficPalette.length];
      const built = createVehicleModel(VEHICLE_ARCHETYPES[archId], this.textures, bodyColor);

      const isEquatorial = i < 14;
      let startN: THREE.Vector3;
      let axis: THREE.Vector3;

      if (isEquatorial) {
        const laneDir = i % 2 === 0 ? 1 : -1;
        const lat = laneDir > 0 ? 1.55 : -1.55;
        const lon = (i * 26 + 12) % 360;
        startN = latLonToNormal(lat, lon);
        axis = new THREE.Vector3(0, laneDir, 0);
      } else {
        const mLon = ORBITAL_MERIDIAN_LONS[(i - 14) % ORBITAL_MERIDIAN_LONS.length];
        const lat = -24 + (i - 14) * 9;
        startN = latLonToNormal(lat, mLon);
        const lonRad = (mLon * Math.PI) / 180;
        axis = new THREE.Vector3(-Math.sin(lonRad), 0, Math.cos(lonRad)).normalize();
      }

      const startPos = startN.clone().multiplyScalar(R + 0.12);
      built.group.position.copy(startPos);
      this.scene.add(built.group);

      const spd = archId === 'cyberbike707' ? 0.115 : 0.082 + (i % 3) * 0.016;
      this.orbitalTraffic.push({
        id: `orb_traffic_${i}`,
        archetypeId: archId,
        bodyColor,
        mesh: built.group,
        axis,
        startPos,
        angle: 0,
        baseSpeed: spd,
        currentSpeed: spd,
        position: startPos.clone(),
        spinTimer: 0,
        knockVel: new THREE.Vector3(),
        honkCooldown: 0,
        hp: 95,
      });
    }
  }

  private spawnVehicle(
    archetypeId: string,
    pos: THREE.Vector3,
    rotY: number,
    driver: VehicleEntity['driver'],
    world: WorldMode,
    overrideColor?: number,
    customId?: string,
  ): VehicleEntity {
    const arch = VEHICLE_ARCHETYPES[archetypeId] ?? VEHICLE_ARCHETYPES.sedan58;
    const built = createVehicleModel(arch, this.textures, overrideColor);
    built.group.position.copy(pos);
    built.group.rotation.y = rotY;
    built.group.visible = world === this.worldMode;
    this.scene.add(built.group);

    const entity: VehicleEntity = {
      id: customId ?? `veh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      archetype: arch,
      mesh: built.group,
      chassisGroup: built.chassisGroup,
      customHandles: built.customHandles,
      wheels: built.wheels,
      beaconLeft: built.beaconLeft,
      beaconRight: built.beaconRight,
      position: pos.clone(),
      rotationY: rotY,
      speed: 0,
      lateralSpeed: 0,
      steerAngle: 0,
      boostEnergy: 100,
      suspPitch: 0,
      suspRoll: 0,
      hp: arch.isPolice ? 140 : 120,
      maxHp: arch.isPolice ? 140 : 120,
      driver,
      world,
    };

    // Aplicar acabado holográfico, calcomanía y LEDs guardados si es nave o aerodeslizador del jugador
    if (entity.customHandles && (arch.id === 'hover707' || arch.id === 'starship707')) {
      applyVehicleCustomization(entity.customHandles, this.vehicleCustom[arch.id], this.textures);
    }

    this.vehicles.push(entity);
    return entity;
  }

  // ==================== ESTUDIO VISUAL (PINTURAS HOLOGRÁFICAS, CALCOMANÍAS, LEDs RGB) ====================
  private loadVehicleCustomization(): void {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<VehicleCustomizationStore>;
      const merge = (target: CustomCraftTarget): VehicleCustomConfig => {
        const def = DEFAULT_VEHICLE_CUSTOM[target];
        const saved = parsed[target];
        return {
          ...def,
          ...(saved ?? {}),
          leds: { ...def.leds, ...(saved?.leds ?? {}) },
        };
      };
      this.vehicleCustom = {
        hover707: merge('hover707'),
        starship707: merge('starship707'),
      };
    } catch {
      // Mantener configuración por defecto
    }
  }

  private saveVehicleCustomization(): void {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(this.vehicleCustom));
    } catch {
      // Ignorar cuota de almacenamiento
    }
  }

  public getVehicleCustomization(target: CustomCraftTarget): VehicleCustomConfig {
    const cfg = this.vehicleCustom[target];
    return { ...cfg, leds: { ...cfg.leds } };
  }

  public updateVehicleCustomization(
    target: CustomCraftTarget,
    partial: Partial<Omit<VehicleCustomConfig, 'leds'>> & {
      leds?: Partial<VehicleCustomConfig['leds']>;
    },
  ): VehicleCustomConfig {
    const prev = this.vehicleCustom[target];
    const next: VehicleCustomConfig = {
      ...prev,
      ...partial,
      leds: { ...prev.leds, ...(partial.leds ?? {}) },
    };
    this.vehicleCustom[target] = next;
    this.saveVehicleCustomization();

    for (const v of this.vehicles) {
      if (v.archetype.id === target && v.customHandles) {
        applyVehicleCustomization(v.customHandles, next, this.textures);
      }
    }
    return this.getVehicleCustomization(target);
  }

  public resetVehicleCustomization(target: CustomCraftTarget): VehicleCustomConfig {
    const def = DEFAULT_VEHICLE_CUSTOM[target];
    return this.updateVehicleCustomization(target, { ...def, leds: { ...def.leds } });
  }

  public focusVehicleForStudio(target: CustomCraftTarget): void {
    if (this.worldMode !== 'orbital') {
      this.switchWorld('orbital');
    }
    if (this.activeVehicle && this.activeVehicle.archetype.id === target) {
      return;
    }
    // Buscar si ya hay uno cerca (< 22 m); si no, invocarlo frente al jugador para previsualización en vivo
    const nearby = this.vehicles.find(
      (v) =>
        v.world === 'orbital' &&
        v.archetype.id === target &&
        v.position.distanceTo(this.playerPos) < 22,
    );
    if (!nearby) {
      this.summonOrbitalCraft(target);
    }
  }

  // ==================== IMPORTADOR LOCAL DE MODELOS .GLB / .GLTF ====================
  public getGlbSlotStatus(): Record<GlbSlotId, GlbSlotStatus> {
    return {
      hero: { ...this.glbSlotStatus.hero },
      hover707: { ...this.glbSlotStatus.hover707 },
      starship707: { ...this.glbSlotStatus.starship707 },
    };
  }

  private findOrCreateVehicleForGlb(slot: 'hover707' | 'starship707'): VehicleEntity | null {
    if (this.activeVehicle && this.activeVehicle.archetype.id === slot && this.activeVehicle.customHandles) {
      return this.activeVehicle;
    }
    const existing = this.vehicles.find(
      (v) => v.world === 'orbital' && v.archetype.id === slot && v.customHandles,
    );
    if (existing) return existing;
    this.summonOrbitalCraft(slot);
    return (
      this.vehicles.find((v) => v.world === 'orbital' && v.archetype.id === slot && v.customHandles) ??
      null
    );
  }

  public async importGlbForSlot(slot: GlbSlotId, file: File): Promise<GlbSlotStatus> {
    const asset = await parseGlbFile(file, slot);
    // Limpiar modelo previo si existía
    this.clearGlbSlot(slot, true);

    this.glbAssets[slot] = asset;
    this.glbSlotStatus[slot] = {
      loaded: true,
      fileName: asset.fileName,
      scale: 1.0,
      yawDeg: 0,
      hasAnimations: asset.hasAnimations,
    };

    if (slot === 'hero') {
      if (this.playerRig.customGlbGroup) {
        this.playerRig.customGlbGroup.add(asset.wrapper);
        this.playerRig.customGlbGroup.visible = true;
        this.playerRig.hips.visible = false;
      }
    } else {
      const targetVeh = this.findOrCreateVehicleForGlb(slot);
      if (targetVeh?.customHandles) {
        targetVeh.customHandles.customGlbGroup.add(asset.wrapper);
        targetVeh.customHandles.customGlbGroup.visible = true;
        targetVeh.customHandles.nativeVisualGroup.visible = false;
        this.glbMountedVehicleId[slot] = targetVeh.id;
      }
    }

    this.emitBurst(this.playerPos, 0x00f0ff, 18, 9);
    this.showToast(`Modelo GLB cargado en ${slot}: ${asset.fileName}`, 3.8);
    this.emitHud();
    return { ...this.glbSlotStatus[slot] };
  }

  public updateGlbSlotTransform(slot: GlbSlotId, scale: number, yawDeg: number): GlbSlotStatus {
    const clampedScale = THREE.MathUtils.clamp(scale, 0.25, 3.0);
    const clampedYaw = THREE.MathUtils.clamp(yawDeg, -180, 180);
    this.glbSlotStatus[slot].scale = clampedScale;
    this.glbSlotStatus[slot].yawDeg = clampedYaw;

    const asset = this.glbAssets[slot];
    if (asset) {
      asset.wrapper.scale.setScalar(clampedScale);
      asset.wrapper.rotation.y = (clampedYaw * Math.PI) / 180;
    }
    return { ...this.glbSlotStatus[slot] };
  }

  public clearGlbSlot(slot: GlbSlotId, silent = false): GlbSlotStatus {
    const prev = this.glbAssets[slot];
    if (prev) {
      disposeGlbAsset(prev);
      delete this.glbAssets[slot];
    }

    if (slot === 'hero') {
      if (this.playerRig.customGlbGroup) {
        this.playerRig.customGlbGroup.clear();
        this.playerRig.customGlbGroup.visible = false;
      }
      this.playerRig.hips.visible = true;
    } else {
      const prevId = this.glbMountedVehicleId[slot];
      const veh = this.vehicles.find((v) => v.id === prevId || v.archetype.id === slot);
      if (veh?.customHandles) {
        veh.customHandles.customGlbGroup.clear();
        veh.customHandles.customGlbGroup.visible = false;
        veh.customHandles.nativeVisualGroup.visible = true;
      }
      delete this.glbMountedVehicleId[slot];
    }

    this.glbSlotStatus[slot] = {
      loaded: false,
      fileName: '',
      scale: 1.0,
      yawDeg: 0,
      hasAnimations: false,
    };

    if (!silent) {
      this.showToast(`Modelo nativo esculpido restaurado en ${slot}.`, 2.6);
      this.emitHud();
    }
    return { ...this.glbSlotStatus[slot] };
  }

  // ==================== DOMO DE PIRATEO 3D Y SECUENCIA DE DESENCRIPTACIÓN [1-4] ====================
  private createHackDomeMesh(): THREE.Group {
    const g = new THREE.Group();
    const domeGeo = new THREE.SphereGeometry(16, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const domeMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.16,
      wireframe: true,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    g.add(dome);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(16, 0.24, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.28;
    g.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(9.5, 0.16, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff2e93 }),
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.42;
    g.add(innerRing);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.72, 11, 10),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    pillar.position.y = 5.5;
    g.add(pillar);

    return g;
  }

  private generateHackSequence(): number[] {
    const seq: number[] = [];
    for (let i = 0; i < 4; i++) {
      seq.push(1 + Math.floor(Math.random() * 4));
    }
    return seq;
  }

  private positionHackDomeOnCurrentNode(): void {
    const node = this.hackNodes[this.missionState.stageIndex];
    if (!node) {
      this.hackDomeMesh.visible = false;
      return;
    }
    this.hackDomeMesh.visible = true;
    this.hackDomeMesh.position.copy(node.position);
    this.hackDomeMesh.quaternion.setFromUnitVectors(_up, node.normal);
  }

  public submitHackKey(digit: number): boolean {
    if (!this.hackActive) return false;
    if (!this.hackInZone) {
      this.showToast('Acércate al interior del domo holográfico para inyectar el código.', 2.2);
      return false;
    }
    const expected = this.hackSequence[this.hackStepIndex];
    if (digit === expected) {
      this.hackStepIndex++;
      this.sound.playCashRegister();
      this.emitBurst(this.playerPos, 0x00f0ff, 12, 8);
      if (this.hackStepIndex >= this.hackSequence.length) {
        // ¡Secuencia completada! +30% carga instantánea + Pulso EMP contra drones
        this.hackStepIndex = 0;
        this.hackSequence = this.generateHackSequence();
        this.hackProgress = Math.min(100, this.hackProgress + 30);
        this.hackEmpFlashSec = 1.45;
        this.emitBurst(this.playerPos, 0xff2e93, 34, 18);
        this.emitBurst(this.playerPos, 0x00f0ff, 26, 16);

        let stunned = 0;
        for (const d of this.drones) {
          const dist = d.position.distanceTo(this.playerPos);
          if (dist < 56) {
            d.hp -= 48;
            d.fireCooldown = Math.max(d.fireCooldown, 2.8);
            const push = _v1.subVectors(d.position, this.playerPos).normalize();
            d.position.addScaledVector(push, 7.5);
            stunned++;
          }
        }
        this.showToast(
          `¡SOBRECARGA EMP +30%! ${stunned > 0 ? `${stunned} drones aturdidos` : 'Firewall perforado'}`,
          2.8,
        );
      }
      this.emitHud();
      return true;
    } else {
      this.hackStepIndex = 0;
      this.showToast(`Código erróneo [${digit}] — Secuencia reiniciada.`, 1.8);
      this.emitHud();
      return false;
    }
  }

  // ==================== AJUSTES GRÁFICOS, VOLUMEN Y MANDO (EN VIVO) ====================
  private loadSettings(): void {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      this.settings = { ...DEFAULT_GAME_SETTINGS, ...parsed };
    } catch {
      this.settings = { ...DEFAULT_GAME_SETTINGS };
    }
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...partial };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignorar errores de cuota
    }
    this.applySettings();
    return { ...this.settings };
  }

  public resetSettings(): GameSettings {
    this.settings = { ...DEFAULT_GAME_SETTINGS };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignorar errores de cuota
    }
    this.applySettings();
    return { ...this.settings };
  }

  private applySettings(): void {
    // 1. Exposición, contraste, FOV y Bloom
    this.renderer.toneMappingExposure = THREE.MathUtils.clamp(this.settings.exposure, 0.45, 1.45);
    this.renderer.domElement.style.filter = `contrast(${this.settings.contrast.toFixed(2)})`;
    this.camera.fov = THREE.MathUtils.clamp(this.settings.fov, 55, 85);
    this.camera.updateProjectionMatrix();
    if (this.bloomPass) {
      this.bloomPass.strength = this.settings.bloomStrength;
      this.bloomPass.enabled = this.settings.bloomStrength > 0.01;
    }

    // 2. Contornos Cel-Shading estilo Jet Set Radio / Anime
    const showOutlines = this.settings.celOutlines;
    this.scene.traverse((obj) => {
      if (obj.userData && obj.userData.isCelOutline) {
        obj.visible = showOutlines;
      }
    });

    // 3. Calidad de clima y niebla atmosférica
    this.weatherSystem.setWeatherQuality(this.settings.weatherQuality);
    if (this.worldMode === 'sonora' && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = 0.0021 * this.settings.fogScale;
    }

    // 4. 4 canales independientes de audio
    this.sound.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume,
      this.settings.engineVolume,
    );

    // 5. Sensibilidad y opciones de mando/cámara
    this.input.cameraSensitivity = this.settings.cameraSensitivity;
    this.input.invertCamY = this.settings.invertCamY;
    this.input.invertFlightY = this.settings.invertFlightY;
  }

  private applyWorldAtmosphere(mode: WorldMode): void {
    if (mode === 'sonora') {
      const skyHex = 0xe8c796;
      this.scene.background = new THREE.Color(skyHex);
      this.scene.fog = new THREE.FogExp2(skyHex, 0.0021 * this.settings.fogScale);
      this.scene.environmentIntensity = 0.36;
      this.sunLight.color.setHex(0xfff1d0);
      this.sunLight.intensity = 1.25;
      this.hemiLight.color.setHex(0x9ad3f5);
      this.hemiLight.groundColor.setHex(0xc78f58);
      this.hemiLight.intensity = 0.62;
    } else {
      const spaceHex = 0x060712;
      this.scene.background = new THREE.Color(spaceHex);
      this.scene.fog = new THREE.FogExp2(0x141226, 0.0028 * this.settings.fogScale);
      this.scene.environmentIntensity = 0.32;
      this.sunLight.color.setHex(0xdcecff);
      this.sunLight.intensity = 0.92;
      this.hemiLight.color.setHex(0x7cfcff);
      this.hemiLight.groundColor.setHex(0x261a38);
      this.hemiLight.intensity = 0.48;
    }
  }

  public switchWorld(target: WorldMode): void {
    if (this.worldMode === target) return;
    if (this.activeVehicle) this.exitVehicle();
    if (this.waveActive) this.stopWaveMode(false);
    this.activeInterior = null;
    this.clearDroneProjectiles();

    this.worldMode = target;
    this.sonoraWorld.group.visible = target === 'sonora';
    this.orbitalWorld.group.visible = target === 'orbital';
    this.playerNeonLight.visible = target === 'orbital';

    this.vehicles.forEach((v) => {
      v.mesh.visible = v.world === target;
    });
    this.pedestrians.forEach((p) => {
      p.mesh.visible = p.world === target && p.alive;
    });
    this.drones.forEach((d) => {
      d.mesh.visible = target === 'orbital';
      if (d.spotLight) d.spotLight.visible = target === 'orbital';
    });
    this.orbitalTraffic.forEach((t) => {
      t.mesh.visible = target === 'orbital';
    });
    this.weatherSystem.setVisible(target === 'orbital');

    this.wantedStars = 0;
    this.wantedHeat = 0;
    this.wantedEvading = false;
    this.evadeTimer = 0;

    this.applyWorldAtmosphere(target);

    if (target === 'orbital') {
      this.weaponOrder = this.orbitalWeaponOrder;
      this.equipWeapon('plasma');
      this.placePlayerInOrbitalSpawn();
      this.sound.setStationById('orb');
      this.showToast('Bienvenido a Ciudad Orbital (Cyber707) — 8 sectores + Sub-ciudad + Núcleo 0-G', 4);
    } else {
      this.weaponOrder = this.sonoraWeaponOrder;
      this.equipWeapon('revolver');
      this.playerPos.set(-148, 0, 16);
      this.playerVelY = 0;
      this.playerYaw = Math.PI / 2;
      this.playerRig.group.quaternion.identity();
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
      this.sound.setStationById('xebk');
      this.showToast('Viajaste a Sonora, México — 1958', 3.5);
    }

    if (this.missionState.activeMissionId) {
      const mDef = MISSIONS.find((m) => m.id === this.missionState.activeMissionId);
      if (mDef && mDef.world !== target) {
        this.cancelMission('Misión cancelada al cambiar de mapa.');
      }
    }
    this.emitHud();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
    this.showToast(this.cameraMode === 'first' ? 'Cámara: Primera persona' : 'Cámara: Tercera persona', 2);
  }

  public cycleRadio(): void {
    const st = this.sound.nextStation();
    this.showToast(`Radio: ${st.dial} — ${st.name}`, 2.4);
  }

  public equipWeapon(id: WeaponId): void {
    this.weaponIndex = this.weaponOrder.indexOf(id);
    if (this.weaponIndex < 0) this.weaponIndex = 0;
    while (this.playerRig.weaponMount.children.length > 0) {
      this.playerRig.weaponMount.remove(this.playerRig.weaponMount.children[0]);
    }
    this.playerRig.weaponMount.add(createWeaponMesh(id));
    this.emitHud();
  }

  public startMission(missionId: string): void {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;

    if (def.world !== this.worldMode) {
      this.switchWorld(def.world);
    }
    this.cleanupMissionVehicles();

    this.missionState.activeMissionId = def.id;
    this.missionState.stageIndex = 0;
    this.missionState.timeRemaining = def.timeLimit;
    this.missionState.targetVehicleId = undefined;

    // Reiniciar estado de Pirateo y Entrega Express antes de iniciar nueva misión
    this.hackActive = false;
    this.hackNodes = [];
    this.hackProgress = 0;
    this.hackStepIndex = 0;
    this.hackDroneTimer = 0;
    this.hackEmpFlashSec = 0;
    this.hackInZone = false;
    this.hackDomeMesh.visible = false;
    this.courierActive = false;
    this.courierWaypoints = [];
    this.courierStreak = 0;
    this.courierBonusMoney = 0;
    this.courierTimeBonusFlashSec = 0;

    if (def.id === 'hack_neon_water' || def.id === 'hack_polar_port' || def.id === 'hack_all_sectors') {
      this.hackNodes =
        def.id === 'hack_neon_water'
          ? getHackNeonWaterNodes()
          : def.id === 'hack_polar_port'
            ? getHackPolarPortNodes()
            : getHackAllSectorsNodes();
      this.hackActive = true;
      this.hackProgress = 0;
      this.hackSequence = this.generateHackSequence();
      this.hackStepIndex = 0;
      this.hackDroneTimer = 3.2;
      this.missionState.stageTotal = this.hackNodes.length;
      this.missionState.targetPos = this.hackNodes[0].position.clone();
      this.missionState.objectiveText = `Pirateo 1 / ${this.hackNodes.length}: Entra al domo en ${this.hackNodes[0].sectorName} y completa [1-4].`;
      this.positionHackDomeOnCurrentNode();
    } else if (
      def.id === 'express_alley_neon' ||
      def.id === 'express_alley_equator' ||
      def.id === 'express_aerial_polar' ||
      def.id === 'express_aerial_8sectors'
    ) {
      const isAerial = def.id === 'express_aerial_polar' || def.id === 'express_aerial_8sectors';
      this.courierActive = true;
      this.courierMode = isAerial ? 'aerial' : 'alley';
      this.courierWaypoints =
        def.id === 'express_alley_neon'
          ? getExpressAlleyNeonWaypoints()
          : def.id === 'express_alley_equator'
            ? getExpressAlleyEquatorWaypoints()
            : def.id === 'express_aerial_polar'
              ? getExpressAerialPolarWaypoints()
              : getExpressAerial8SectorsWaypoints();
      this.missionState.stageTotal = this.courierWaypoints.length;
      this.missionState.targetPos = this.courierWaypoints[0].clone();
      const firstBiome = getBiomeAtDirection(this.courierWaypoints[0].clone().normalize()).name;
      this.missionState.objectiveText = isAerial
        ? `Entrega Aérea 1 / ${this.courierWaypoints.length}: Aro supersónico en ${firstBiome}.`
        : `Entrega Express 1 / ${this.courierWaypoints.length}: Callejón hacia ${firstBiome}.`;
      if (isAerial && !this.activeVehicle?.archetype.isShip) {
        this.summonOrbitalCraft('starship707');
      } else if (!isAerial && !this.activeVehicle?.archetype.isHover) {
        this.summonOrbitalCraft('hover707');
      }
    } else if (def.id === 'orbital_rogue_drones') {
      this.missionState.stageTotal = 5;
      this.rogueDronesRemaining = 5;
      const R = this.orbitalWorld.planetRadius;
      const droneCoords: [number, number, number][] = [
        [5, 31, R + 16],
        [-3, 33, R + 18],
        [9, 28, R + 20],
        [0, 200, R + 20],
        [-8, 212, R + 22],
      ];
      droneCoords.forEach(([lat, lon, rad], idx) => {
        const p = latLonToNormal(lat, lon).multiplyScalar(rad);
        this.drones.push(spawnOrbitalDrone(this.scene, p, true, `rogue_drone_${Date.now()}_${idx}`));
      });
      this.missionState.targetPos = latLonToNormal(5, 31).multiplyScalar(R + 16);
      this.missionState.objectiveText = 'Destruye los 5 Drones Rebeldes (restan 5) con Armas Cyber [1-3] o Caza Orbital.';
    } else if (def.id === 'orbital_convoy_heist') {
      this.missionState.stageTotal = 1;
      const R = this.orbitalWorld.planetRadius;
      const startN = latLonToNormal(1.5, 138); // Cerca de Puerto Espacial
      const convoy = this.spawnVehicle(
        'convoy707',
        startN.clone().multiplyScalar(R),
        0,
        'target',
        'orbital',
        0x3b1224,
        `mission_convoy_${Date.now()}`,
      );
      convoy.hp = 260;
      convoy.maxHp = 260;
      convoy.speed = 36;
      convoy.orbitalUp = startN.clone();
      convoy.orbitalForward = new THREE.Vector3(0, 1, 0).cross(startN).normalize();
      convoy.orbitalRadius = R;
      convoy.orbitalLayer = 'surface';
      this.orientObjectOnSphere(convoy.mesh, convoy.position, convoy.orbitalUp, convoy.orbitalForward);
      this.convoyVehicleId = convoy.id;
      this.missionState.targetVehicleId = convoy.id;
      this.missionState.targetPos = convoy.position.clone();
      // Dos drones escolta del sindicato
      for (let i = 0; i < 2; i++) {
        const dp = convoy.position.clone().addScaledVector(startN, 12 + i * 4);
        this.drones.push(spawnOrbitalDrone(this.scene, dp, false, `escort_drone_${Date.now()}_${i}`));
      }
      this.missionState.objectiveText = 'Intercepta y destruye el Blindado del Sindicato en el ecuador (100% blindaje).';
    } else if (def.id === 'orbital_smuggle_cryo') {
      const pts = getOrbitalSmuggleCryoWaypoints();
      this.missionState.stageTotal = pts.length;
      this.missionState.targetPos = pts[0].clone();
      this.missionState.objectiveText = 'Ve al Sector Congelado (Norte) y recoge la cápsula criogénica.';
    } else if (def.id === 'orbital_ghost_signal') {
      const pts = getOrbitalGhostSignalWaypoints();
      this.missionState.stageTotal = pts.length;
      this.missionState.targetPos = pts[0].clone();
      this.missionState.objectiveText = 'Hackea el Repetidor 1 / 3 en el Domo de Selva Hidropónica.';
    } else if (def.id === 'orbital_race_surface') {
      const pts = getOrbitalSurfaceRaceWaypoints();
      this.missionState.stageTotal = pts.length;
      this.missionState.targetPos = pts[0].clone();
      this.missionState.objectiveText = 'Fase 1 (Autos): Cruza el aro 1 / 6 en superficie.';
    } else if (def.id === 'orbital_race_exterior') {
      const pts = getOrbitalExteriorShipWaypoints();
      this.missionState.stageTotal = pts.length;
      this.missionState.targetPos = pts[0].clone();
      this.missionState.objectiveText = 'Fase 2 (Naves): Vuela por el aro aéreo 1 / 8 (sube al Caza Orbital).';
      if (!this.activeVehicle?.archetype.isShip) {
        this.summonOrbitalCraft('starship707');
      }
    } else if (def.id === 'orbital_race_core') {
      const pts = getOrbitalCoreRaceWaypoints();
      this.missionState.stageTotal = pts.length;
      this.missionState.targetPos = pts[0].clone();
      this.missionState.objectiveText = 'Fase 3 (Núcleo): Entra al pozo de Centro de Neón y baja al Núcleo 0-G (1 / 4).';
      if (!this.activeVehicle?.archetype.isShip) {
        this.summonOrbitalCraft('starship707');
      }
    } else if (def.id === 'orbital_beacons') {
      const pts = getOrbitalBeaconWaypoints();
      this.missionState.stageTotal = pts.length;
      this.missionState.targetPos = pts[0].clone();
      this.missionState.objectiveText = 'Activa la baliza orbital 1 / 4 (Centro de Neón).';
    } else if (def.id === 'delivery_kino') {
      this.missionState.stageTotal = DELIVERY_WAYPOINTS.length;
      this.missionState.targetPos = DELIVERY_WAYPOINTS[0].clone();
      this.missionState.objectiveText = 'Recoge la carga en el Muelle de Bahía de Kino.';
    } else if (def.id === 'pursuit_corridor') {
      this.missionState.stageTotal = 1;
      const bandit = this.spawnVehicle(
        'roadster58',
        new THREE.Vector3(-35, 0, 3.8),
        Math.PI / 2,
        'target',
        'sonora',
        0x111111,
        `mission_target_${Date.now()}`,
      );
      bandit.hp = 100;
      bandit.speed = 23;
      this.missionState.targetVehicleId = bandit.id;
      this.missionState.targetPos = bandit.position.clone();
      this.missionState.objectiveText = 'Intercepta y detén al contrabandista en la Carretera 100.';
    } else if (def.id === 'race_desert58') {
      this.missionState.stageTotal = RACE_WAYPOINTS.length;
      this.missionState.targetPos = RACE_WAYPOINTS[0].clone();
      this.missionState.objectiveText = 'Carrera 58: Cruza el punto de control 1 / 6.';
      const rival = this.spawnVehicle(
        'turboCdmx',
        new THREE.Vector3(this.playerPos.x + 8, 0, this.playerPos.z + 4),
        Math.PI / 2,
        'racer',
        'sonora',
        0xd92626,
        `mission_racer_${Date.now()}`,
      );
      rival.targetWaypointIndex = 0;
    }

    this.updateWaypointMesh();
    this.showToast(`Misión iniciada: ${def.title}`, 3.5);
    this.emitHud();
  }

  public cancelMission(reason = 'Misión cancelada.'): void {
    this.missionState.activeMissionId = null;
    this.missionState.targetPos = null;
    this.missionState.objectiveText = '';
    this.missionState.targetVehicleId = undefined;
    this.convoyVehicleId = null;
    this.rogueDronesRemaining = 0;
    this.hackActive = false;
    this.hackNodes = [];
    this.hackProgress = 0;
    this.hackDomeMesh.visible = false;
    this.courierActive = false;
    this.courierWaypoints = [];
    this.courierStreak = 0;
    this.courierBonusMoney = 0;
    this.waypointMesh.visible = false;
    this.cleanupMissionVehicles();
    this.showToast(reason, 3);
    this.emitHud();
  }

  private removeDroneEntity(drone: OrbitalDroneEntity): void {
    this.scene.remove(drone.mesh);
    if (drone.spotLight) this.scene.remove(drone.spotLight);
    if (drone.spotTarget) this.scene.remove(drone.spotTarget);
  }

  private clearDroneProjectiles(): void {
    for (const p of this.droneProjectiles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.droneProjectiles.length = 0;
  }

  private cleanupMissionVehicles(): void {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if ((v.driver === 'target' || v.driver === 'racer') && v !== this.activeVehicle) {
        this.scene.remove(v.mesh);
        this.vehicles.splice(i, 1);
      }
    }
    for (let i = this.drones.length - 1; i >= 0; i--) {
      if (this.drones[i].isRogue) {
        this.removeDroneEntity(this.drones[i]);
        this.drones.splice(i, 1);
      }
    }
  }

  public buyShopItem(itemId: string): { ok: boolean; message: string } {
    const allItems = [...ORBITAL_SHOP_ITEMS, ...SHOP_ITEMS];
    const item = allItems.find((i) => i.id === itemId);
    if (!item) return { ok: false, message: 'Artículo no encontrado.' };

    // Si es pintura ya comprada, equiparla gratis de inmediato
    if (item.type === 'livery' && this.ownedItems.includes(item.id)) {
      this.applyLivery(item.id, item.liveryHex ?? 0x1a2640);
      this.showToast(`Pintura equipada: ${item.name}`, 2.6);
      return { ok: true, message: `Equipada: ${item.name}` };
    }

    if ((item.type === 'business' || item.type === 'upgrade') && this.ownedItems.includes(item.id)) {
      return { ok: false, message: 'Ya posees esta mejora o negocio.' };
    }
    if (this.money < item.price) {
      return { ok: false, message: `Te faltan $${item.price - Math.round(this.money)} MXN.` };
    }

    this.money -= item.price;
    this.sound.playCashRegister();

    if (item.type === 'livery') {
      this.ownedItems.push(item.id);
      this.applyLivery(item.id, item.liveryHex ?? 0x1a2640);
      this.showToast(`¡Pintura desbloqueada y aplicada: ${item.name}!`, 3.5);
      return { ok: true, message: `Pintura aplicada: ${item.name}` };
    }

    if (item.type === 'upgrade') {
      this.ownedItems.push(item.id);
      if (item.id === 'upg_armor') {
        this.playerMaxHealth = 160;
        this.playerHealth = 160;
      }
      this.emitBurst(this.playerPos, 0x00f0ff, 22, 10);
      this.showToast(`¡Mejora instalada: ${item.name}!`, 4);
      return { ok: true, message: `Instalada: ${item.name}` };
    }

    if (item.type === 'business') {
      this.ownedItems.push(item.id);
      this.showToast(`¡Compraste ${item.name}! Ingresos cada 20 s.`, 4);
      return { ok: true, message: `¡Compraste ${item.name}!` };
    }

    if (!this.ownedItems.includes(item.id)) this.ownedItems.push(item.id);
    if (this.worldMode === 'sonora' && item.vehicleArchetypeId) {
      const spawnPos = new THREE.Vector3(
        this.playerPos.x + Math.sin(this.playerYaw) * 6.5,
        0,
        this.playerPos.z + Math.cos(this.playerYaw) * 6.5,
      );
      this.spawnVehicle(item.vehicleArchetypeId, spawnPos, this.playerYaw, 'none', 'sonora');
      this.showToast(`¡${item.name} entregado frente a ti! Pulsa [F].`, 4);
      return { ok: true, message: `${item.name} entregado.` };
    }

    this.summonOrbitalCraft(item.id === 'car_turbo' ? 'starship707' : 'hover707');
    return { ok: true, message: `${item.name} desplegado en Ciudad Orbital.` };
  }

  private applyLivery(id: string, hex: number): void {
    this.activeLiveryId = id;
    this.activeLiveryHex = hex;
    // Repintar instantáneamente el vehículo orbital activo o más cercano
    if (this.activeVehicle && this.activeVehicle.world === 'orbital') {
      this.recolorVehicleChassis(this.activeVehicle, hex);
    }
    this.emitHud();
  }

  private recolorVehicleChassis(v: VehicleEntity, hex: number): void {
    v.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshPhysicalMaterial) {
        if (child.material.metalness > 0.7 && child.material.clearcoat > 0.8) {
          child.material.color.setHex(hex);
        }
      }
    });
  }

  private orientObjectOnSphere(
    obj: THREE.Object3D,
    pos: THREE.Vector3,
    up: THREE.Vector3,
    forward: THREE.Vector3,
  ): void {
    obj.position.copy(pos);
    const right = _v1.crossVectors(up, forward).normalize();
    const orthoFwd = _v2.crossVectors(right, up).normalize();
    _mat4.makeBasis(right, up, orthoFwd);
    obj.quaternion.setFromRotationMatrix(_mat4);
  }

  private enterMicroBusiness(biz: OrbitalInterior): void {
    this.activeInterior = biz;
    this.interiorCooldown = 0.35;
    this.playerPos.copy(biz.playerSpawnPos);
    this.interiorYaw = Math.PI; // Mirando hacia el mostrador al fondo (-Z)
    this.camYaw = Math.PI;
    this.camPitch = 0.2;
    this.playerRig.group.visible = true;
    this.playerRig.group.quaternion.identity();
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.interiorYaw;
    this.camCurrentPos.set(this.playerPos.x, this.playerPos.y + 2.4, this.playerPos.z + 4.4);
    this.camCurrentLook.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z - 2.0);
    this.weatherSystem.setVisible(false);
    this.showToast(`Entraste a ${biz.name} — Acércate al mostrador y pulsa [F]`, 3.4);
    this.emitHud();
  }

  private exitMicroBusiness(): void {
    if (!this.activeInterior) return;
    const biz = this.activeInterior;
    this.activeInterior = null;
    this.interiorCooldown = 0.4;
    this.orbitalLayer = biz.layer;
    const baseR = biz.layer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;
    this.orbitalUp.copy(biz.exitNormal).normalize();
    this.orbitalForward
      .subVectors(biz.exitNormal, biz.doorNormal)
      .projectOnPlane(this.orbitalUp)
      .normalize();
    if (this.orbitalForward.lengthSq() < 0.001) {
      this.orbitalForward.set(0, 1, 0).projectOnPlane(this.orbitalUp).normalize();
    }
    this.orbitalRadius = baseR;
    this.orbitalAltitudeVel = 0;
    this.orbitalMoveVel.set(0, 0, 0);
    this.playerPos.copy(this.orbitalUp).multiplyScalar(baseR);
    this.orientObjectOnSphere(this.playerRig.group, this.playerPos, this.orbitalUp, this.orbitalForward);
    this.camCurrentPos
      .copy(this.playerPos)
      .addScaledVector(this.orbitalUp, 3.6)
      .addScaledVector(this.orbitalForward, -7.4);
    this.camCurrentLook.copy(this.playerPos).addScaledVector(this.orbitalUp, 1.8);
    this.weatherSystem.setVisible(true);
    this.showToast(`Saliste a ${biz.sectorName}`, 2.5);
    this.emitHud();
  }

  private interactMicroBusinessCounter(biz: OrbitalInterior): void {
    const now = this.clock.getElapsedTime();
    const nextReady = this.bizPayoutCooldowns.get(biz.id) ?? 0;

    if (biz.category === 'shop') {
      this.onOpenShopRequested?.();
      return;
    }
    if (biz.category === 'ramen') {
      if (this.money < 60) {
        this.showToast('Necesitas $60 MXN para el Ramen Cibernético.', 2.6);
        return;
      }
      this.money -= 60;
      this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 50);
      this.jetpackFuel = 100;
      this.sound.playCashRegister();
      this.emitBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff8c42, 16, 7);
      this.showToast('¡Ramen Cibernético! +50 HP y Jetpack al 100%', 3.2);
      this.saveProgress();
      return;
    }
    if (biz.category === 'clinic') {
      if (this.money < 80) {
        this.showToast('Necesitas $80 MXN para la Curación Ciber-Med.', 2.6);
        return;
      }
      this.money -= 80;
      this.playerHealth = this.playerMaxHealth;
      this.sound.playCashRegister();
      this.emitBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x7cffb2, 18, 7);
      this.showToast('¡Ciber-Med aplicado! Salud al 100% restaurada.', 3.2);
      this.saveProgress();
      return;
    }
    if (biz.category === 'bar') {
      if (now >= nextReady) {
        this.bizPayoutCooldowns.set(biz.id, now + 22);
        this.money += 180;
        this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 25);
        this.sound.playCashRegister();
        this.emitBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff2e93, 18, 8);
        this.showToast('¡Bar Neón 707! Cobraste +$180 MXN y +25 HP.', 3.2);
        this.saveProgress();
      } else {
        const wait = Math.ceil(nextReady - now);
        this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 15);
        this.showToast(`Trago Neón (+15 HP). Próximo cobro en ${wait}s.`, 2.4);
      }
      return;
    }
    if (biz.category === 'blackmarket') {
      if (now >= nextReady) {
        this.bizPayoutCooldowns.set(biz.id, now + 28);
        this.money += 320;
        this.sound.playCashRegister();
        this.emitBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xb388ff, 22, 9);
        this.showToast('¡Datos encriptados vendidos en el Mercado Negro! +$320 MXN', 3.4);
        this.saveProgress();
      } else {
        this.showToast(`El corredor prepara otro lote de datos (${Math.ceil(nextReady - now)}s).`, 2.5);
      }
    }
  }

  private handleInteract(): void {
    this.sound.unlock();
    if (this.interiorCooldown > 0) return;

    // 0. Interacción dentro de un micro-negocio 3D
    if (this.activeInterior) {
      if (this.playerPos.distanceTo(this.activeInterior.exitDoorPos) < 3.6) {
        this.exitMicroBusiness();
        return;
      }
      if (this.playerPos.distanceTo(this.activeInterior.counterPos) < 4.2) {
        this.interactMicroBusinessCounter(this.activeInterior);
        return;
      }
      return;
    }

    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }

    if (this.worldMode === 'sonora') {
      if (this.playerPos.distanceTo(this.sonoraWorld.orbitalPortalPos) < 9.5) {
        this.switchWorld('orbital');
        return;
      }
    } else {
      // 1. Entrar a un Micro-negocio 3D cercano
      for (const biz of this.orbitalWorld.interiors) {
        if (biz.layer !== this.orbitalLayer) continue;
        if (this.playerPos.distanceTo(biz.doorPosition) < 6.4) {
          this.enterMicroBusiness(biz);
          return;
        }
      }

      // 2. Verificar terminales de Lore cercanas
      for (const term of this.orbitalWorld.loreTerminals) {
        if (this.playerPos.distanceTo(term.position) < 5.2) {
          const isNew = !this.discoveredLoreIds.includes(term.id);
          if (isNew) {
            this.discoveredLoreIds.push(term.id);
            this.money += 150;
            this.sound.playCashRegister();
            this.saveProgress();
            this.emitBurst(term.position, 0x00f0ff, 18, 8);
          }
          this.onLoreScanned(term);
          return;
        }
      }

      // 3. Baliza de regreso a Sonora 1958
      const returnPos = _v1
        .copy(this.orbitalWorld.returnBeaconNormal)
        .multiplyScalar(this.orbitalWorld.planetRadius);
      if (this.orbitalLayer === 'surface' && this.playerPos.distanceTo(returnPos) < 7.5) {
        this.switchWorld('sonora');
        return;
      }

      // 4. Pozo con Campo de Fuerza (descender capa con [F]: Superficie -> Sub-ciudad -> Núcleo -> Superficie)
      const nearShaft = this.findNearestForceFieldShaft(0.085);
      if (nearShaft) {
        if (this.orbitalLayer === 'surface') {
          this.orbitalLayer = 'subcity';
          this.orbitalRadius = this.orbitalWorld.sublevelRadius;
          this.orbitalAltitudeVel = 0;
          this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
          this.emitBurst(this.playerPos, 0xb388ff, 20, 10);
          this.showToast('Campo de fuerza: descendiste a la Bóveda de Sub-ciudad.', 3.5);
          return;
        } else if (this.orbitalLayer === 'subcity') {
          this.orbitalLayer = 'core';
          this.orbitalRadius = this.orbitalWorld.coreRadius - 4;
          this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
          this.coreVelocity.set(0, 0, 0);
          this.emitBurst(this.playerPos, 0x00f0ff, 24, 12);
          this.showToast('¡Entraste al Núcleo en Gravedad Cero! Usa WASD + Espacio/Ctrl para flotar.', 4.2);
          return;
        } else {
          this.orbitalLayer = 'surface';
          this.orbitalRadius = this.orbitalWorld.planetRadius;
          this.orbitalUp.copy(nearShaft.normal);
          this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
          this.emitBurst(this.playerPos, 0x00f0ff, 22, 10);
          this.showToast('Campo de fuerza: ascendiste a la Superficie.', 3);
          return;
        }
      }
    }

    // 5. Abordar vehículo o nave espacial estacionada más cercana
    let closest: VehicleEntity | null = null;
    let bestDist = 7.6;
    for (const v of this.vehicles) {
      if (v.world !== this.worldMode) continue;
      const dist = this.playerPos.distanceTo(v.position);
      if (dist < bestDist) {
        bestDist = dist;
        closest = v;
      }
    }
    if (closest) {
      this.enterVehicle(closest);
      return;
    }

    // 6. ¡Abordar/tomar CUALQUIER vehículo del tráfico urbano orbital en la calle!
    if (this.worldMode === 'orbital') {
      let bestTrafficIdx = -1;
      let bestTrafficDist = 8.2;
      for (let i = 0; i < this.orbitalTraffic.length; i++) {
        const d = this.playerPos.distanceTo(this.orbitalTraffic[i].position);
        if (d < bestTrafficDist) {
          bestTrafficDist = d;
          bestTrafficIdx = i;
        }
      }
      if (bestTrafficIdx >= 0) {
        const tc = this.orbitalTraffic[bestTrafficIdx];
        const up = tc.position.clone().normalize();
        const fwd = new THREE.Vector3().crossVectors(tc.axis, up).normalize();
        const pos = up.clone().multiplyScalar(this.orbitalWorld.planetRadius);

        this.scene.remove(tc.mesh);
        this.orbitalTraffic.splice(bestTrafficIdx, 1);

        const hijacked = this.spawnVehicle(tc.archetypeId, pos, 0, 'none', 'orbital', tc.bodyColor);
        hijacked.orbitalUp = up;
        hijacked.orbitalForward = fwd;
        hijacked.orbitalRadius = this.orbitalWorld.planetRadius;
        hijacked.orbitalLayer = 'surface';
        this.orientObjectOnSphere(hijacked.mesh, hijacked.position, up, fwd);
        this.enterVehicle(hijacked);
        this.addWantedHeat(0.65, `¡Tomaste un ${hijacked.archetype.name} del tráfico!`);
      }
    }
  }

  private enterVehicle(v: VehicleEntity): void {
    const wasPolice = v.archetype.isPolice && v.driver !== 'player';
    this.activeVehicle = v;
    v.driver = 'player';
    this.playerRig.group.visible = false;
    if (this.worldMode === 'sonora') {
      this.camYaw = v.rotationY;
    } else {
      if (v.orbitalUp) this.orbitalUp.copy(v.orbitalUp);
      if (v.orbitalForward) this.orbitalForward.copy(v.orbitalForward);
      this.orbitalRadius = v.position.length();
      const baseR =
        this.orbitalLayer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;
      this.vehicleHoverAlt = Math.max(0, this.orbitalRadius - baseR);
      if (v.archetype.isShip) {
        v.shipVelocity = v.shipVelocity ?? new THREE.Vector3();
        this.showToast(
          'Caza Orbital: RT/W Acelerar · LT/S Frenar · Palanca girar/altura · RB/Clic Disparar',
          4.2,
        );
      } else if (v.archetype.isBike) {
        this.showToast(
          'Moto Neón 707: RT/W Acelerar · LT/S Frenar · Palanca Izq girar/elevar · Shift/X Turbo',
          4.0,
        );
      } else {
        this.showToast(
          `${v.archetype.name}: RT/W Acelerar · LT/S Frenar · Palanca girar y subir/bajar altura`,
          4.0,
        );
      }
    }
    if (wasPolice) {
      this.addWantedHeat(1.6, '¡Robaste una patrulla de Sonora!');
    }
  }

  private exitVehicle(): void {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.driver = 'none';
    this.activeVehicle = null;
    this.playerRig.group.visible = true;

    if (this.worldMode === 'sonora') {
      const sideX = Math.cos(v.rotationY) * 2.5;
      const sideZ = -Math.sin(v.rotationY) * 2.5;
      this.playerPos.set(v.position.x + sideX, 0, v.position.z + sideZ);
      this.playerYaw = v.rotationY;
      this.playerRig.group.position.copy(this.playerPos);
    } else {
      const curR = v.position.length();
      if (curR < 46) {
        this.orbitalLayer = 'core';
        this.playerPos.copy(v.position).add(new THREE.Vector3(3, 0, 0));
        this.coreVelocity.set(0, 0, 0);
      } else {
        this.orbitalLayer = curR < this.orbitalWorld.sublevelRadius + 14 ? 'subcity' : 'surface';
        const baseR =
          this.orbitalLayer === 'subcity'
            ? this.orbitalWorld.sublevelRadius
            : this.orbitalWorld.planetRadius;
        this.orbitalUp.copy(v.position).normalize();
        const sideRight = _v1.crossVectors(this.orbitalForward, this.orbitalUp).normalize();
        this.orbitalUp.addScaledVector(sideRight, 3.2 / baseR).normalize();
        this.resolveOrbitalBuildingCollisions(this.orbitalUp, baseR, 0.75, this.orbitalLayer);
        this.orbitalForward.projectOnPlane(this.orbitalUp).normalize();
        this.orbitalRadius = baseR;
        this.orbitalAltitudeVel = 0;
        this.orbitalMoveVel.set(0, 0, 0);
        this.playerPos.copy(this.orbitalUp).multiplyScalar(baseR);
      }
    }
  }

  private findNearestForceFieldShaft(maxAngleRad: number) {
    const curDir = this.playerPos.lengthSq() > 0.1 ? _v4.copy(this.playerPos).normalize() : this.orbitalUp;
    for (const shaft of this.orbitalWorld.forceFieldShafts) {
      if (curDir.angleTo(shaft.normal) < maxAngleRad) {
        return shaft;
      }
    }
    return null;
  }

  private addWantedHeat(amount: number, reason?: string): void {
    const prevStars = this.wantedStars;
    this.wantedHeat = Math.min(5, this.wantedHeat + amount);
    this.wantedStars = Math.min(5, Math.max(this.wantedStars, Math.ceil(this.wantedHeat)));
    this.evadeTimer = 0;
    this.wantedEvading = false;
    if (this.wantedStars > prevStars && reason) {
      this.showToast(`${reason} (${this.wantedStars}★)`, 3.2);
    }
  }

  private damageDrone(drone: OrbitalDroneEntity, dmg: number, isEmp: boolean): void {
    const finalDmg = isEmp ? dmg * 1.85 : dmg;
    drone.hp -= finalDmg;
    drone.hitFlashTimer = 0.14;
    this.emitBurst(drone.position, isEmp ? 0xff2e93 : 0x00f0ff, 12, 11);

    if (drone.hp <= 0) {
      const idx = this.drones.indexOf(drone);
      if (idx >= 0) this.drones.splice(idx, 1);
      this.removeDroneEntity(drone);
      this.sound.playExplosion();
      this.emitBurst(drone.position, 0xff6b2b, 32, 18);
      this.emitBurst(drone.position, 0x00f0ff, 16, 14);
      const bounty =
        drone.role === 'enforcer'
          ? 500
          : drone.role === 'interceptor'
            ? 175
            : drone.isRogue
              ? 250
              : 120;
      this.money += bounty;
      this.sound.playCashRegister();

      if (drone.fromWave) {
        const remainingWave = this.drones.filter((x) => x.fromWave).length;
        if (this.waveActive && remainingWave === 0) {
          const waveBonus = 200 + this.waveNumber * 120;
          this.money += waveBonus;
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 35);
          this.bestWave = Math.max(this.bestWave, this.waveNumber);
          this.waveIntermissionTimer = 4.2;
          this.sound.playWaveAlert(false);
          this.saveProgress();
          this.showToast(
            `¡OLEADA ${this.waveNumber} SUPERADA! +$${waveBonus} MXN · +35 Salud · Siguiente oleada en 4 s`,
            3.8,
          );
        } else {
          const roleLabel =
            drone.role === 'enforcer'
              ? 'Jefe Ejecutor'
              : drone.role === 'interceptor'
                ? 'Interceptor'
                : 'Dron Explorador';
          this.showToast(
            `¡${roleLabel} abatido! +$${bounty} MXN (restan ${remainingWave})`,
            2.2,
          );
        }
      } else if (drone.isRogue) {
        this.rogueDronesRemaining = Math.max(0, this.rogueDronesRemaining - 1);
        this.missionState.stageIndex = Math.max(0, 5 - this.rogueDronesRemaining);
        this.showToast(
          this.rogueDronesRemaining > 0
            ? `¡Dron Rebelde destruido! +$${bounty} MXN (restan ${this.rogueDronesRemaining})`
            : `¡Todos los Drones Rebeldes eliminados!`,
          2.6,
        );
      } else {
        this.addWantedHeat(0.85, '¡Dron Policial Orbital destruido!');
        this.showToast(`Dron Policial destruido +$${bounty} MXN`, 2.2);
      }
    } else if (!drone.isRogue && !drone.fromWave) {
      this.addWantedHeat(0.45, '¡Alerta de Seguridad Orbital!');
    }
  }

  private handleFire(): void {
    if (this.weaponCooldown > 0) return;

    // Cañones de Plasma montados en Caza Orbital (de serie) y Aerodeslizador 707 (con mejora Cañones)
    if (this.activeVehicle) {
      if (this.worldMode !== 'orbital') return;
      const canFireCraft =
        this.activeVehicle.archetype.isShip || this.ownedItems.includes('upg_ship_cannons');
      if (!canFireCraft) return;

      const hasUpgrade = this.ownedItems.includes('upg_ship_cannons');
      this.weaponCooldown = hasUpgrade ? 0.14 : 0.24;
      this.sound.playCyberShot('plasma');

      const forward = this.orbitalForward.clone().normalize();
      const right = _v1.crossVectors(forward, this.orbitalUp).normalize();
      for (const side of [-1, 1] as const) {
        const origin = this.activeVehicle.position
          .clone()
          .addScaledVector(right, side * 1.45)
          .addScaledVector(this.orbitalUp, 0.9)
          .addScaledVector(forward, 2.4);
        this.fireSingleRay(origin, forward, 165, hasUpgrade ? 46 : 34, 0x00f0ff, false, false);
      }
      return;
    }

    if (this.activeInterior) return; // Zona segura dentro de los micro-negocios

    const weapon = WEAPONS[this.weaponOrder[this.weaponIndex]];
    this.weaponCooldown = weapon.cooldown;
    this.playerAimTimer = 0.52;
    this.sound.unlock();

    if (weapon.id === 'plasma' || weapon.id === 'emp' || weapon.id === 'gravity') {
      this.sound.playCyberShot(weapon.id);
    } else if (weapon.id !== 'fists') {
      this.sound.playGunshot(weapon.id === 'shotgun');
    } else {
      this.sound.playImpact();
    }

    const origin = this.playerPos.clone();
    if (this.worldMode === 'sonora') origin.y += 1.45;
    else if (this.orbitalLayer !== 'core') origin.addScaledVector(this.orbitalUp, 1.45);

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    if (weapon.id !== 'fists') {
      (this.muzzleFlash.material as THREE.MeshBasicMaterial).color.setHex(weapon.tracerColor);
      this.muzzleFlash.position.copy(origin).addScaledVector(forward, 0.9);
      this.muzzleFlash.visible = true;
      window.setTimeout(() => {
        this.muzzleFlash.visible = false;
      }, 55);
    }

    let hitSomething = false;
    let lastEndPoint = origin.clone().addScaledVector(forward, weapon.range);
    for (let p = 0; p < weapon.pellets; p++) {
      const dir = forward.clone();
      dir.x += (Math.random() - 0.5) * weapon.spread;
      dir.y += (Math.random() - 0.5) * weapon.spread;
      dir.z += (Math.random() - 0.5) * weapon.spread;
      dir.normalize();
      const res = this.fireSingleRay(
        origin,
        dir,
        weapon.range,
        weapon.damage,
        weapon.tracerColor,
        weapon.id === 'emp',
        weapon.id === 'fists',
      );
      if (res.hit) hitSomething = true;
      lastEndPoint = res.endPoint;
    }

    // Onda expansiva del Cañón Gravitatorio (empuja droides, tráfico y daña drones en radio de 11.5 m)
    if (weapon.blastRadius && this.worldMode === 'orbital') {
      const blastCenter = hitSomething ? lastEndPoint : origin.clone().addScaledVector(forward, 26);
      this.sound.playExplosion();
      this.emitBurst(blastCenter, 0xb388ff, 34, 19);
      this.emitBurst(blastCenter, 0x00f0ff, 18, 15);
      const rSq = weapon.blastRadius * weapon.blastRadius;

      for (const drone of [...this.drones]) {
        if (drone.position.distanceToSquared(blastCenter) < rSq) {
          this.damageDrone(drone, 68, false);
        }
      }
      for (const ped of this.pedestrians) {
        if (ped.world === 'orbital' && ped.alive && ped.position.distanceToSquared(blastCenter) < rSq) {
          const pushDir = _v1.subVectors(ped.position, blastCenter).normalize();
          this.launchDroidFunny(ped, pushDir, 24);
          ped.fleeTimer = 9;
        }
      }
      for (const tc of this.orbitalTraffic) {
        if (tc.position.distanceToSquared(blastCenter) < rSq) {
          tc.spinTimer = 1.6;
          tc.knockVel.subVectors(tc.position, blastCenter).normalize().multiplyScalar(18);
          this.addWantedHeat(0.65, '¡Disturbio Gravitatorio detectado!');
        }
      }
      for (const veh of this.vehicles) {
        if (veh.world === 'orbital' && veh !== this.activeVehicle && veh.position.distanceToSquared(blastCenter) < rSq) {
          veh.hp -= 55;
          this.emitBurst(veh.position, 0xff9f1c, 16, 12);
        }
      }
    }

    // Pánico en peatones cercanos y alerta policial
    if (weapon.id !== 'fists') {
      let witness = false;
      for (const ped of this.pedestrians) {
        if (ped.world === this.worldMode && ped.alive && ped.position.distanceTo(this.playerPos) < 42) {
          ped.fleeTimer = 10;
          witness = true;
        }
      }
      if (!hitSomething && witness) {
        this.addWantedHeat(
          this.worldMode === 'orbital' ? 0.55 : 0.6,
          this.worldMode === 'orbital'
            ? '¡Drones Policiales alertados por disparos!'
            : '¡Disparos reportados a la policía!',
        );
      }
    }
  }

  private fireSingleRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    damage: number,
    tracerColor: number,
    isEmp: boolean,
    isMelee: boolean,
  ): { hit: boolean; endPoint: THREE.Vector3 } {
    const endPoint = origin.clone().addScaledVector(dir, range);
    let hit = false;

    if (this.worldMode === 'orbital') {
      // 1. Impacto en Drones Policiales y Rebeldes
      for (const drone of [...this.drones]) {
        const toDrone = _v1.subVectors(drone.position, origin);
        const proj = toDrone.dot(dir);
        if (proj > 0 && proj < range) {
          const perpSq = toDrone.lengthSq() - proj * proj;
          if (perpSq < 5.2) {
            this.damageDrone(drone, damage, isEmp);
            hit = true;
            endPoint.copy(drone.position);
            break;
          }
        }
      }

      // 2. Impacto en cajas energéticas rompibles
      if (!hit) {
        for (const crate of this.orbitalWorld.crates) {
          if (!crate.alive) continue;
          const toCrate = _v1.subVectors(crate.position, origin);
          const proj = toCrate.dot(dir);
          if (proj > 0 && proj < range) {
            const perpSq = toCrate.lengthSq() - proj * proj;
            if (perpSq < 1.8) {
              this.smashCrate(crate);
              hit = true;
              endPoint.copy(crate.position);
              break;
            }
          }
        }
      }

      // 3. Impacto en tráfico hover superficial
      if (!hit) {
        for (const tc of this.orbitalTraffic) {
          const toTc = _v1.subVectors(tc.position, origin);
          const proj = toTc.dot(dir);
          if (proj > 0 && proj < range) {
            const perpSq = toTc.lengthSq() - proj * proj;
            if (perpSq < 4.5) {
              tc.hp -= damage;
              tc.spinTimer = 1.25;
              tc.knockVel.copy(dir).multiplyScalar(14);
              this.emitBurst(tc.position, 0xffb300, 14, 11);
              this.sound.playImpact();
              this.addWantedHeat(0.75, '¡Ataque al tráfico orbital!');
              hit = true;
              endPoint.copy(tc.position);
              break;
            }
          }
        }
      }
    }

    // 4. Impacto en peatones o droides
    if (!hit) {
      for (const ped of this.pedestrians) {
        if (ped.world !== this.worldMode || !ped.alive) continue;
        const toPed = _v1.subVectors(ped.position, origin);
        if (this.worldMode === 'sonora') toPed.y += 1.0;
        const proj = toPed.dot(dir);
        if (proj > 0 && proj < range) {
          const perpSq = toPed.lengthSq() - proj * proj;
          if (perpSq < 1.25) {
            hit = true;
            endPoint.copy(origin).addScaledVector(dir, proj);
            if (this.worldMode === 'orbital') {
              this.launchDroidFunny(ped, dir, 17);
              ped.fleeTimer = 10;
              this.emitBurst(ped.position, 0x00f0ff, 12, 8);
              this.sound.playImpact();
              this.addWantedHeat(0.65, '¡Disturbio urbano en Ciudad Orbital!');
            } else {
              ped.hp -= damage;
              if (ped.hp <= 0) {
                ped.alive = false;
                ped.mesh.visible = false;
                ped.respawnTimer = 18;
                this.money += 35;
                this.addWantedHeat(1.15, '¡Policía alertada por tiroteo!');
              } else {
                ped.fleeTimer = 8;
              }
            }
            break;
          }
        }
      }
    }

    // 5. Impacto en vehículos (incluye Blindado del Sindicato y patrullas)
    if (!hit) {
      for (const veh of this.vehicles) {
        if (veh.world !== this.worldMode || veh === this.activeVehicle) continue;
        const toVeh = _v1.subVectors(veh.position, origin);
        if (this.worldMode === 'sonora') toVeh.y += 0.9;
        const proj = toVeh.dot(dir);
        if (proj > 0 && proj < range) {
          const perpSq = toVeh.lengthSq() - proj * proj;
          if (perpSq < 4.5) {
            const mult = isEmp && veh.archetype.isHover ? 1.55 : 1.0;
            veh.hp -= damage * mult;
            hit = true;
            endPoint.copy(origin).addScaledVector(dir, proj);
            this.emitBurst(endPoint, 0xffb300, 12, 10);
            this.sound.playImpact();
            if (veh.driver === 'police') this.addWantedHeat(1.2, '¡Ataque a una patrulla!');
            break;
          }
        }
      }
    }

    if (!isMelee) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        origin.clone().addScaledVector(dir, 0.7),
        endPoint,
      ]);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          color: tracerColor,
          transparent: true,
          opacity: 0.9,
        }),
      );
      this.scene.add(line);
      this.tracers.push({ line, life: 0.1 });
    }

    return { hit, endPoint };
  }

  private launchDroidFunny(ped: PedestrianEntity, pushDir: THREE.Vector3, power: number): void {
    const up = ped.position.clone().normalize();
    ped.knockbackVel = pushDir.clone().multiplyScalar(power).addScaledVector(up, 11);
    ped.tumbleTimer = 1.65;
    ped.tumbleSpin = new THREE.Vector3(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
    );
  }

  private smashCrate(crate: OrbitalWorldData['crates'][number]): void {
    crate.alive = false;
    crate.mesh.visible = false;
    crate.respawnTimer = 25;
    this.money += 80;
    this.sound.playCashRegister();
    this.emitBurst(crate.position, 0xffd54f, 22, 13);
    this.showToast('¡Caja energética destruida! +$80 MXN', 2.2);
    this.saveProgress();
  }

  // Calcula el radio de soporte sólido (azoteas de edificios, locales y techos de vehículos estacionados)
  private getOrbitalSupportRadius(
    upNormal: THREE.Vector3,
    currentRadius: number,
    layer: 'surface' | 'subcity',
  ): number {
    const layerBaseR = layer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;
    let bestR = layerBaseR;

    // 1. Azoteas y locales con margen generoso (+0.95 m > colisionador lateral +0.65 m) para pararse firme sin resbalar
    const candidates = this.orbitalWorld.getNearbyColliders(upNormal, layer);
    for (const c of candidates) {
      const roofR = layerBaseR + c.height;
      if (currentRadius < roofR - 3.2) continue;
      const dot = THREE.MathUtils.clamp(upNormal.dot(c.normal), -1, 1);
      const roofAng = (c.baseRadius + 0.95) / layerBaseR;
      if (dot > Math.cos(roofAng) && roofR > bestR) {
        bestR = roofR;
      }
    }

    // 2. Techos de vehículos estacionados en Ciudad Orbital (permite saltar encima y quedarse firme)
    if (layer === 'surface') {
      for (const veh of this.vehicles) {
        if (veh.world !== 'orbital' || veh === this.activeVehicle || !veh.orbitalUp) continue;
        const vehRoofR = veh.position.length() + (veh.archetype.isBike ? 1.2 : 1.75);
        if (currentRadius < vehRoofR - 2.2) continue;
        const dot = THREE.MathUtils.clamp(upNormal.dot(veh.orbitalUp), -1, 1);
        const vehAng = (veh.archetype.isBike ? 1.4 : 2.35) / layerBaseR;
        if (dot > Math.cos(vehAng) && vehRoofR > bestR) {
          bestR = vehRoofR;
        }
      }
    }

    return bestR;
  }

  // Colisiones híbridas multipasada por plano tangente con deslizamiento suave (cero trabas y aterrizaje sólido en azoteas)
  private resolveOrbitalBuildingCollisions(
    upNormal: THREE.Vector3,
    radius: number,
    entityRadius: number,
    layer: 'surface' | 'subcity',
    outPushNormal?: THREE.Vector3,
  ): boolean {
    let hit = false;
    const layerBaseR = layer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;
    const altAboveSurface = radius - layerBaseR;
    if (outPushNormal) outPushNormal.set(0, 0, 0);

    const candidates = this.orbitalWorld.getNearbyColliders(upNormal, layer);
    for (let pass = 0; pass < 2; pass++) {
      let passHit = false;
      for (const c of candidates) {
        // Nunca empujar lateralmente cuando el jugador está subiendo al borde o parado en la azotea
        if (altAboveSurface >= c.height - 1.85) continue;

        const dot = THREE.MathUtils.clamp(upNormal.dot(c.normal), -1, 1);
        const minAngle = (c.baseRadius + entityRadius) / layerBaseR;
        const cosMin = Math.cos(minAngle);
        if (dot > cosMin) {
          const tangentPush = _colTangent.copy(upNormal).addScaledVector(c.normal, -dot);
          if (tangentPush.lengthSq() < 0.000001) {
            tangentPush.set(1, 0, 0).projectOnPlane(c.normal);
          }
          tangentPush.normalize();
          const curAng = Math.acos(dot);
          const pushAng = minAngle - curAng + 0.0003;
          upNormal.addScaledVector(tangentPush, pushAng).normalize();
          if (outPushNormal) outPushNormal.add(tangentPush);
          hit = true;
          passHit = true;
        }
      }
      if (!passHit) break;
    }
    if (hit && outPushNormal && outPushNormal.lengthSq() > 0.0001) {
      outPushNormal.normalize();
    }
    return hit;
  }

  private resolveSonoraCollisions(pos: THREE.Vector3, radius: number): boolean {
    let hit = false;
    if (pos.x < -190 && Math.abs(pos.z - 18) > 4.2) {
      pos.x = -190;
      hit = true;
    }
    if (pos.x < -226) pos.x = -226;
    if (pos.x > 370) pos.x = 370;
    if (pos.z < -215) pos.z = -215;
    if (pos.z > 215) pos.z = 215;

    for (const c of this.sonoraWorld.colliders) {
      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.z += radius;
        }
        hit = true;
      }
    }
    return hit;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.getElapsedTime();

      this.update(dt, elapsed);
      if (!this.isSoftwareGl && this.composer && this.worldMode === 'orbital') {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    if (this.isSoftwareGl) this.frameId = window.setTimeout(tick, 16);
    else this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number): void {
    const inp = this.input.poll(dt);
    if (inp.pausePressed) {
      this.onPauseRequested();
      return;
    }
    if (this.paused) {
      for (const v of this.vehicles) {
        if (v.customHandles && (v.archetype.id === 'hover707' || v.archetype.id === 'starship707')) {
          updateVehicleCustomAnimation(v.customHandles, this.vehicleCustom[v.archetype.id], elapsed);
        }
      }
      for (const slot of ['hero', 'hover707', 'starship707'] as const) {
        this.glbAssets[slot]?.mixer?.update(dt);
      }
      return;
    }

    if (inp.cameraTogglePressed) this.toggleCameraMode();
    if (inp.radioPressed) this.cycleRadio();
    if (inp.interactPressed) this.handleInteract();
    if (inp.waveTogglePressed && this.worldMode === 'orbital') this.toggleWaveMode();

    if (this.hackActive && this.hackInZone && inp.hackDigit !== null) {
      this.submitHackKey(inp.hackDigit);
    } else if (inp.weaponSelect !== null) {
      if (inp.weaponSelect === 99) {
        this.equipWeapon(this.weaponOrder[(this.weaponIndex + 1) % this.weaponOrder.length]);
      } else if (inp.weaponSelect === -99) {
        this.equipWeapon(
          this.weaponOrder[(this.weaponIndex - 1 + this.weaponOrder.length) % this.weaponOrder.length],
        );
      } else if (inp.weaponSelect >= 1 && inp.weaponSelect <= 3) {
        this.equipWeapon(this.weaponOrder[inp.weaponSelect - 1]);
      }
    }

    if (this.weaponCooldown > 0) this.weaponCooldown -= dt;
    if (this.rampCooldown > 0) this.rampCooldown -= dt;
    if (this.interiorCooldown > 0) this.interiorCooldown = Math.max(0, this.interiorCooldown - dt);
    if (this.playerAimTimer > 0) this.playerAimTimer = Math.max(0, this.playerAimTimer - dt);
    if (this.playerLandSquash > 0) this.playerLandSquash = Math.max(0, this.playerLandSquash - dt * 4.5);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    // Regeneración táctica del Blindaje de Grafeno tras 4 s sin recibir daño
    if (
      this.ownedItems.includes('upg_armor') &&
      this.playerHealth < this.playerMaxHealth &&
      elapsed - this.lastDamageElapsed > 4.2
    ) {
      this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 9 * dt);
    }

    // Separar disparo en vehículo (RB / Clic Izq / E) del acelerador por gatillo (RT)
    const curWep = this.weaponOrder[this.weaponIndex];
    if (this.activeVehicle) {
      if (inp.vehicleFirePressed || (inp.vehicleFireHeld && this.weaponCooldown <= 0)) {
        this.handleFire();
      }
    } else {
      const autoFire = curWep === 'plasma' || curWep === 'revolver';
      if (inp.firePressed || (inp.fireHeld && this.weaponCooldown <= 0 && autoFire)) {
        this.handleFire();
      }
    }

    this.camYaw -= inp.camX;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - inp.camY, -0.62, 0.95);

    this.jetpackActive = false;
    if (this.worldMode === 'sonora') {
      this.updateSonora(dt, elapsed, inp);
    } else {
      this.updateOrbital(dt, elapsed, inp);
    }

    this.updateParticles(dt);

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        (this.tracers[i].line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Animar pinturas holográficas, LEDs RGB dinámicos y mezcladores GLB importados
    for (const v of this.vehicles) {
      if (v.customHandles && (v.archetype.id === 'hover707' || v.archetype.id === 'starship707')) {
        updateVehicleCustomAnimation(v.customHandles, this.vehicleCustom[v.archetype.id], elapsed);
      }
    }
    for (const slot of ['hero', 'hover707', 'starship707'] as const) {
      this.glbAssets[slot]?.mixer?.update(dt);
    }

    this.updateBusinessIncome(dt);
    this.updateMission(dt, elapsed);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    const speedRatio = this.activeVehicle
      ? Math.min(1.4, Math.abs(this.activeVehicle.speed) / this.activeVehicle.archetype.maxSpeed)
      : 0;
    const policeActive = this.wantedStars > 0 || this.drones.length > 0;
    this.sound.updateContinuous(
      speedRatio,
      Boolean(this.activeVehicle),
      policeActive,
      elapsed,
      this.worldMode === 'orbital',
      this.jetpackActive,
    );

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.drawMinimap();
      this.emitHud(inp.gamepadConnected, inp.gamepadName);
    }
  }

  // ==================== SONORA 1958 (CONSERVADO INTACTO) ====================
  private updateSonora(dt: number, elapsed: number, inp: ReturnType<InputManager['poll']>): void {
    this.textures.oceanWater.offset.x = (elapsed * 0.018) % 1;
    this.textures.oceanWater.offset.y = Math.sin(elapsed * 0.4) * 0.04;
    this.sonoraWorld.portalBeacon.rotation.y = elapsed * 1.4;
    this.sonoraWorld.portalBeacon.position.y = 4.2 + Math.sin(elapsed * 2.4) * 0.55;

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      const throttle = inp.throttle - inp.brake;
      const steer = -inp.steerX * this.settings.steerSensitivity;
      if (throttle > 0.05) v.speed += v.archetype.accel * throttle * dt;
      else if (throttle < -0.05) v.speed += v.archetype.accel * 0.78 * throttle * dt;
      else v.speed *= Math.exp(-2.1 * dt);
      if (inp.jumpHeld) v.speed *= Math.exp(-5.2 * dt);

      v.speed = THREE.MathUtils.clamp(v.speed, -v.archetype.maxSpeed * 0.42, v.archetype.maxSpeed);
      if (Math.abs(v.speed) > 0.4) {
        const turnFactor = Math.min(1, Math.abs(v.speed) / 8) * (v.speed >= 0 ? 1 : -1);
        v.rotationY += steer * v.archetype.turnSpeed * turnFactor * dt;
      }
      v.position.x += Math.sin(v.rotationY) * v.speed * dt;
      v.position.z += Math.cos(v.rotationY) * v.speed * dt;
      if (this.resolveSonoraCollisions(v.position, 2.0)) {
        if (Math.abs(v.speed) > 8) {
          this.sound.playImpact();
          this.emitBurst(v.position, 0xffb300, 10, 8);
        }
        v.speed *= -0.28;
      }

      v.mesh.position.copy(v.position);
      v.mesh.rotation.y = v.rotationY;
      if (v.chassisGroup) {
        v.suspRoll = THREE.MathUtils.damp(v.suspRoll, -steer * (v.speed / 30) * 0.14, 8, dt);
        v.suspPitch = THREE.MathUtils.damp(v.suspPitch, -throttle * 0.06, 8, dt);
        v.chassisGroup.rotation.z = v.suspRoll;
        v.chassisGroup.rotation.x = v.suspPitch;
      }
      v.wheels.forEach((w) => {
        w.rotation.x += v.speed * dt * 1.8;
      });
      this.playerPos.copy(v.position);
      this.playerYaw = v.rotationY;

      const targetFov = this.settings.fov + (Math.abs(v.speed) / v.archetype.maxSpeed) * 12;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();

      if (Math.abs(inp.camX) < 0.001 && Math.abs(v.speed) > 2) {
        const angleDiff = Math.atan2(Math.sin(v.rotationY - this.camYaw), Math.cos(v.rotationY - this.camYaw));
        this.camYaw += angleDiff * Math.min(1, dt * 2.4);
      }
    } else {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.settings.fov, 6, dt);
      this.camera.updateProjectionMatrix();

      const walkSpeed = inp.sprintHeld ? 12.2 : 6.6;
      const moveLen = Math.hypot(inp.moveX, inp.moveY);
      if (moveLen > 0.05) {
        const fwdX = Math.sin(this.camYaw);
        const fwdZ = Math.cos(this.camYaw);
        const dirX = fwdX * inp.moveY - fwdZ * inp.moveX;
        const dirZ = fwdZ * inp.moveY + fwdX * inp.moveX;
        const mag = Math.hypot(dirX, dirZ) || 1;
        this.playerPos.x += (dirX / mag) * walkSpeed * Math.min(1, moveLen) * dt;
        this.playerPos.z += (dirZ / mag) * walkSpeed * Math.min(1, moveLen) * dt;
        const targetYaw = Math.atan2(dirX / mag, dirZ / mag);
        const diff = Math.atan2(Math.sin(targetYaw - this.playerYaw), Math.cos(targetYaw - this.playerYaw));
        this.playerYaw += diff * Math.min(1, dt * 12);

        this.playerWalkPhase += dt * (inp.sprintHeld ? 13 : 8.5);
        this.playerRig.leftLeg.rotation.x = Math.sin(this.playerWalkPhase) * 0.65;
        this.playerRig.rightLeg.rotation.x = -Math.sin(this.playerWalkPhase) * 0.65;
        this.playerRig.leftArm.rotation.x = -Math.sin(this.playerWalkPhase) * 0.5;
        this.playerRig.rightArm.rotation.x = Math.sin(this.playerWalkPhase) * 0.35;
      } else {
        this.playerRig.leftLeg.rotation.x *= 0.82;
        this.playerRig.rightLeg.rotation.x *= 0.82;
      }

      const floorY = this.playerPos.x < -184 && Math.abs(this.playerPos.z - 18) < 4.3 ? 1.0 : 0;
      if (inp.jumpPressed && this.playerGrounded) {
        this.playerVelY = 8.4;
        this.playerGrounded = false;
      }
      this.playerVelY -= 21 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.playerVelY = 0;
        this.playerGrounded = true;
      }

      this.resolveSonoraCollisions(this.playerPos, 0.55);
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
    }

    this.sunLight.position.set(this.playerPos.x + 80, 145, this.playerPos.z + 65);
    this.sunLight.target.position.copy(this.playerPos);
    this.updateSonoraCamera(dt);
    this.updateSonoraVehiclesAndPolice(dt, elapsed);
    this.updateSonoraPedestrians(dt);
    this.updateSonoraInteractPrompt();
  }

  private updateSonoraCamera(dt: number): void {
    const targetHeight = this.activeVehicle ? 1.8 : 1.58;
    const lookTarget = _v1.set(this.playerPos.x, this.playerPos.y + targetHeight, this.playerPos.z);

    if (this.cameraMode === 'first') {
      this.playerRig.group.visible = false;
      const eyePos = _v2.set(
        this.playerPos.x + (this.activeVehicle ? Math.sin(this.playerYaw) * 0.2 : 0),
        this.playerPos.y + (this.activeVehicle ? 1.45 : 1.72),
        this.playerPos.z + (this.activeVehicle ? Math.cos(this.playerYaw) * 0.2 : 0),
      );
      const lookDir = _v3.set(
        Math.sin(this.camYaw) * Math.cos(this.camPitch),
        -Math.sin(this.camPitch),
        Math.cos(this.camYaw) * Math.cos(this.camPitch),
      );
      this.camera.position.copy(eyePos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(eyePos.x + lookDir.x * 15, eyePos.y + lookDir.y * 15, eyePos.z + lookDir.z * 15);
      return;
    }

    if (!this.activeVehicle) this.playerRig.group.visible = true;
    const dist = this.activeVehicle ? 9.5 : 6.4;
    const horiz = Math.cos(this.camPitch) * dist;
    const vert = Math.sin(this.camPitch) * dist + (this.activeVehicle ? 2.4 : 1.6);
    const desiredPos = _v2.set(
      lookTarget.x - Math.sin(this.camYaw) * horiz,
      Math.max(1.1, lookTarget.y + vert),
      lookTarget.z - Math.cos(this.camYaw) * horiz,
    );
    const alpha = 1 - Math.exp(-11 * dt);
    this.camCurrentPos.lerp(desiredPos, alpha);
    this.camCurrentLook.lerp(lookTarget, alpha);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateSonoraVehiclesAndPolice(dt: number, elapsed: number): void {
    let policeCount = 0;
    let closestPoliceDist = 999;

    for (const v of this.vehicles) {
      if (v.world !== 'sonora') continue;
      if (v.beaconLeft && v.beaconRight) {
        const flash = Math.sin(elapsed * 14) > 0;
        (v.beaconLeft.material as THREE.MeshStandardMaterial).emissiveIntensity =
          v.driver === 'police' || this.wantedStars > 0 ? (flash ? 2.6 : 0.2) : 0.2;
        (v.beaconRight.material as THREE.MeshStandardMaterial).emissiveIntensity =
          v.driver === 'police' || this.wantedStars > 0 ? (flash ? 0.2 : 2.6) : 0.2;
      }
      if (v === this.activeVehicle) continue;

      if (v.driver === 'traffic' && v.laneIndex !== undefined) {
        const lane = this.sonoraWorld.roadLanes[v.laneIndex];
        const distToPlayer = v.position.distanceTo(this.playerPos);
        v.speed = THREE.MathUtils.damp(v.speed, distToPlayer < 11 ? 0 : 12.5, 3.5, dt);
        v.position.x += Math.sin(v.rotationY) * v.speed * dt;
        v.position.z += Math.cos(v.rotationY) * v.speed * dt;
        if (lane.axis === 'x') {
          if (v.position.x > lane.max) v.position.x = lane.min;
          if (v.position.x < lane.min) v.position.x = lane.max;
        } else {
          if (v.position.z > lane.max) v.position.z = lane.min;
          if (v.position.z < lane.min) v.position.z = lane.max;
        }
        v.mesh.position.copy(v.position);
        v.wheels.forEach((w) => (w.rotation.x += v.speed * dt * 1.6));
      } else if (v.driver === 'police') {
        policeCount++;
        const dist = v.position.distanceTo(this.playerPos);
        closestPoliceDist = Math.min(closestPoliceDist, dist);
        if (this.wantedStars > 0) {
          const desiredAngle = Math.atan2(this.playerPos.x - v.position.x, this.playerPos.z - v.position.z);
          const diff = Math.atan2(Math.sin(desiredAngle - v.rotationY), Math.cos(desiredAngle - v.rotationY));
          v.rotationY += diff * Math.min(1, dt * 3.2);
          v.speed = THREE.MathUtils.damp(v.speed, dist < 7 ? 8 : 19 + this.wantedStars * 3.4, 2.5, dt);
          v.position.x += Math.sin(v.rotationY) * v.speed * dt;
          v.position.z += Math.cos(v.rotationY) * v.speed * dt;
          this.resolveSonoraCollisions(v.position, 2.0);
          v.mesh.position.copy(v.position);
          v.mesh.rotation.y = v.rotationY;
          if (dist < 4.3) this.damagePlayer(18 * dt);
        } else {
          v.speed *= Math.exp(-3 * dt);
        }
      } else if (v.driver === 'target') {
        v.speed = THREE.MathUtils.damp(v.speed, v.hp > 0 ? 25 : 0, 2.5, dt);
        v.position.x += Math.sin(v.rotationY) * v.speed * dt;
        v.position.z += Math.cos(v.rotationY) * v.speed * dt;
        if (v.position.x > 305) v.rotationY = -Math.PI / 2;
        if (v.position.x < -145) v.rotationY = Math.PI / 2;
        this.resolveSonoraCollisions(v.position, 2.0);
        v.mesh.position.copy(v.position);
        v.mesh.rotation.y = v.rotationY;
      } else if (v.driver === 'racer') {
        const wpIdx = v.targetWaypointIndex ?? 0;
        const wp = RACE_WAYPOINTS[wpIdx % RACE_WAYPOINTS.length];
        const desiredAngle = Math.atan2(wp.x - v.position.x, wp.z - v.position.z);
        const diff = Math.atan2(Math.sin(desiredAngle - v.rotationY), Math.cos(desiredAngle - v.rotationY));
        v.rotationY += diff * Math.min(1, dt * 3.5);
        v.speed = THREE.MathUtils.damp(v.speed, 26, 2.5, dt);
        v.position.x += Math.sin(v.rotationY) * v.speed * dt;
        v.position.z += Math.cos(v.rotationY) * v.speed * dt;
        this.resolveSonoraCollisions(v.position, 2.0);
        v.mesh.position.copy(v.position);
        v.mesh.rotation.y = v.rotationY;
        if (v.position.distanceTo(wp) < 10) v.targetWaypointIndex = (wpIdx + 1) % RACE_WAYPOINTS.length;
      }

      if (this.activeVehicle && v !== this.activeVehicle) {
        const dist = this.activeVehicle.position.distanceTo(v.position);
        if (dist < 3.6) {
          const push = _v1.subVectors(this.activeVehicle.position, v.position).normalize();
          this.activeVehicle.position.addScaledVector(push, (3.6 - dist) * 0.6);
          v.position.addScaledVector(push, -(3.6 - dist) * 0.4);
          if (Math.abs(this.activeVehicle.speed) > 9) {
            this.sound.playImpact();
            v.hp -= Math.abs(this.activeVehicle.speed) * 1.5;
            if (v.driver === 'police') this.addWantedHeat(1.0, '¡Chocaste una patrulla!');
          }
          this.activeVehicle.speed *= 0.45;
        }
      }
    }

    if (this.wantedStars > 0) {
      const desiredPolice = Math.min(4, this.wantedStars);
      this.policeSpawnTimer -= dt;
      if (policeCount < desiredPolice && this.policeSpawnTimer <= 0) {
        this.policeSpawnTimer = 4.5;
        const angle = Math.random() * Math.PI * 2;
        const spawnPos = new THREE.Vector3(
          THREE.MathUtils.clamp(this.playerPos.x + Math.cos(angle) * 58, -175, 320),
          0,
          THREE.MathUtils.clamp(this.playerPos.z + Math.sin(angle) * 58, -140, 140),
        );
        this.spawnVehicle('police58', spawnPos, 0, 'police', 'sonora');
      }
      if (closestPoliceDist > 68) {
        this.wantedEvading = true;
        this.evadeTimer += dt;
        if (this.evadeTimer >= 7.5) {
          this.evadeTimer = 0;
          this.wantedStars = Math.max(0, this.wantedStars - 1);
          this.wantedHeat = this.wantedStars;
          if (this.wantedStars === 0) {
            this.wantedEvading = false;
            this.showToast('¡Escapaste de la policía!', 3.2);
            for (let i = this.vehicles.length - 1; i >= 0; i--) {
              if (this.vehicles[i].driver === 'police') {
                this.scene.remove(this.vehicles[i].mesh);
                this.vehicles.splice(i, 1);
              }
            }
          }
        }
      } else {
        this.wantedEvading = false;
        this.evadeTimer = Math.max(0, this.evadeTimer - dt * 0.5);
      }
    }
  }

  private updateSonoraPedestrians(dt: number): void {
    for (const p of this.pedestrians) {
      if (p.world !== 'sonora') continue;
      if (!p.alive) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.alive = true;
          p.hp = 50;
          p.mesh.visible = true;
        }
        continue;
      }
      if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 6.5) {
        if (p.position.distanceTo(this.activeVehicle.position) < 2.35) {
          p.alive = false;
          p.mesh.visible = false;
          p.respawnTimer = 18;
          this.sound.playImpact();
          this.addWantedHeat(1.25, '¡Atropello reportado a la Comandancia!');
          continue;
        }
      }
      const speed = p.fleeTimer > 0 ? p.speed * 2.1 : p.speed;
      if (p.fleeTimer > 0) p.fleeTimer -= dt;
      if (p.axis === 'z') {
        p.position.z += p.dir * speed * dt;
        if (p.position.z > p.maxBound) p.dir = -1;
        if (p.position.z < p.minBound) p.dir = 1;
        p.rotationY = p.dir > 0 ? 0 : Math.PI;
      } else {
        p.position.x += p.dir * speed * dt;
        if (p.position.x > p.maxBound) p.dir = -1;
        if (p.position.x < p.minBound) p.dir = 1;
        p.rotationY = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      p.walkPhase += dt * speed * 2.8;
      p.leftLeg.rotation.x = Math.sin(p.walkPhase) * 0.55;
      p.rightLeg.rotation.x = -Math.sin(p.walkPhase) * 0.55;
      p.mesh.position.copy(p.position);
      p.mesh.rotation.y = p.rotationY;
    }
  }

  private updateSonoraInteractPrompt(): void {
    if (this.activeVehicle) {
      this.interactPrompt = '[F] Salir del vehículo';
      return;
    }
    if (this.playerPos.distanceTo(this.sonoraWorld.orbitalPortalPos) < 9.5) {
      this.interactPrompt = '[F] Viajar a Ciudad Orbital (Cyber707)';
      return;
    }
    for (const v of this.vehicles) {
      if (v.world === 'sonora' && this.playerPos.distanceTo(v.position) < 6.0) {
        this.interactPrompt = `[F] Subir a ${v.archetype.name}`;
        return;
      }
    }
    this.interactPrompt = null;
  }

  // ==================== ANIMACIÓN ARTICULADA MULTIJUNTURA DE LA PROTAGONISTA ====================
  private animateHeroRig(
    dt: number,
    elapsed: number,
    moveRatio: number,
    isSprinting: boolean,
    isAirborne: boolean,
    isJetpack: boolean,
    isDashing: boolean,
    altVel: number,
  ): void {
    const rig = this.playerRig;
    const aiming = this.playerAimTimer > 0;

    if (isDashing) {
      rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.88, 14, dt);
      rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, 0.42, 14, dt);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.48, 12, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.35, 12, dt);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.72, 12, dt);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.42, 12, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0.55, 12, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, aiming ? -1.35 : 0.45, 12, dt);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.45, 12, dt);
      rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, aiming ? -0.15 : -0.4, 12, dt);
    } else if (isAirborne) {
      const hoverTuck = isJetpack ? 0.25 : 0.45;
      rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, 0.96, 10, dt);
      rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, isJetpack ? 0.18 : 0.08, 10, dt);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -hoverTuck, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, hoverTuck * 0.6, 10, dt);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.85, 10, dt);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.52, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.4, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, aiming ? -1.4 : -0.25, 12, dt);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.5, 10, dt);
      rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, aiming ? -0.12 : -0.42, 10, dt);
    } else if (moveRatio > 0.06) {
      const strideAmp = isSprinting ? 0.82 : 0.56;
      const freq = isSprinting ? 14.5 : 9.6;
      this.playerWalkPhase += dt * freq * Math.min(1.2, 0.55 + moveRatio * 0.65);

      const s = Math.sin(this.playerWalkPhase);
      const c = Math.cos(this.playerWalkPhase);
      const bounce = Math.abs(c) * (isSprinting ? 0.075 : 0.042);

      rig.hips.position.y = THREE.MathUtils.damp(
        rig.hips.position.y,
        0.94 + bounce - this.playerLandSquash * 0.16,
        14,
        dt,
      );
      rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, s * 0.09, 12, dt);
      rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, isSprinting ? 0.22 : 0.08, 10, dt);
      rig.spine.rotation.y = THREE.MathUtils.damp(rig.spine.rotation.y, -s * 0.1, 12, dt);

      // Caderas y rodillas articuladas (la rodilla se flexiona al recoger la pierna atrás y avanzar)
      rig.leftLeg.rotation.x = s * strideAmp;
      rig.rightLeg.rotation.x = -s * strideAmp;
      const lKneeTarget = Math.max(0.05, -c * (isSprinting ? 1.15 : 0.72) + (s < 0 ? 0.35 : 0.08));
      const rKneeTarget = Math.max(0.05, c * (isSprinting ? 1.15 : 0.72) + (s > 0 ? 0.35 : 0.08));
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, lKneeTarget, 16, dt);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rKneeTarget, 16, dt);

      // Brazos y codos en contrafase (brazo derecho apunta firme al disparar)
      rig.leftArm.rotation.x = -s * (isSprinting ? 0.72 : 0.48);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, isSprinting ? -0.95 : -0.45, 12, dt);
      if (aiming) {
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.42, 18, dt);
        rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.1, 18, dt);
      } else {
        rig.rightArm.rotation.x = s * (isSprinting ? 0.62 : 0.4);
        rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, isSprinting ? -0.82 : -0.38, 12, dt);
      }
    } else {
      // Respiración idle natural y recuperación de aterrizaje
      const breathe = Math.sin(elapsed * 2.4);
      rig.hips.position.y = THREE.MathUtils.damp(
        rig.hips.position.y,
        0.94 + breathe * 0.012 - this.playerLandSquash * 0.16,
        10,
        dt,
      );
      rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, 0, 10, dt);
      rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, breathe * 0.025, 8, dt);
      rig.spine.rotation.y = THREE.MathUtils.damp(rig.spine.rotation.y, 0, 10, dt);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0.05, 10, dt);
      rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0.05, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0.04, 10, dt);
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.22, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, aiming ? -1.42 : 0.04, 14, dt);
      rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, aiming ? -0.1 : -0.24, 14, dt);
    }

    // Cabeza con ligero asentimiento y física secundaria para coletas + faldones del abrigo
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -rig.spine.rotation.x * 0.55, 10, dt);
    const speedFactor = isDashing ? 1.25 : moveRatio > 0.06 ? (isSprinting ? 1.0 : 0.55) : 0;
    const hairSwing = 0.2 + speedFactor * 0.56 + Math.sin(this.playerWalkPhase * 1.4) * 0.14 * speedFactor;
    const airLift = THREE.MathUtils.clamp(-altVel * 0.04, -0.35, 0.55);
    if (rig.hairLeft && rig.hairRight) {
      rig.hairLeft.rotation.x = THREE.MathUtils.damp(rig.hairLeft.rotation.x, hairSwing + airLift, 10, dt);
      rig.hairRight.rotation.x = THREE.MathUtils.damp(rig.hairRight.rotation.x, hairSwing + airLift + 0.06, 10, dt);
    }
    if (rig.coatLeft && rig.coatRight) {
      const coatLift = 0.14 + speedFactor * 0.48 + Math.cos(this.playerWalkPhase) * 0.12 * speedFactor + airLift * 0.6;
      rig.coatLeft.rotation.x = THREE.MathUtils.damp(rig.coatLeft.rotation.x, coatLift, 10, dt);
      rig.coatRight.rotation.x = THREE.MathUtils.damp(rig.coatRight.rotation.x, coatLift, 10, dt);
    }
  }

  // ==================== INTERIORES 3D DE MICRO-NEGOCIOS (FÍSICA PLANA LIMPIA) ====================
  private updateOrbitalInterior(dt: number, elapsed: number, inp: ReturnType<InputManager['poll']>): void {
    const biz = this.activeInterior!;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(0x161426);
    fog.density = 0.0005;

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64, 6, dt);
    this.camera.updateProjectionMatrix();

    const walkSpd = inp.sprintHeld ? 8.2 : 5.2;
    const moveLen = Math.hypot(inp.moveX, inp.moveY);
    if (moveLen > 0.05) {
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const dirX = fwdX * inp.moveY - fwdZ * inp.moveX;
      const dirZ = fwdZ * inp.moveY + fwdX * inp.moveX;
      const mag = Math.hypot(dirX, dirZ) || 1;
      this.playerPos.x += (dirX / mag) * walkSpd * Math.min(1, moveLen) * dt;
      this.playerPos.z += (dirZ / mag) * walkSpd * Math.min(1, moveLen) * dt;

      const targetYaw = Math.atan2(dirX / mag, dirZ / mag);
      const diff = Math.atan2(Math.sin(targetYaw - this.interiorYaw), Math.cos(targetYaw - this.interiorYaw));
      this.interiorYaw += diff * Math.min(1, dt * 13);
    }

    // Límites físicos de paredes y mostrador del local
    const ox = biz.interiorOrigin.x;
    const oz = biz.interiorOrigin.z;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, ox - biz.roomHalfW + 1.0, ox + biz.roomHalfW - 1.0);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, oz - 2.35, oz + biz.roomHalfD - 0.85);
    this.playerPos.y = biz.interiorOrigin.y;

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.quaternion.identity();
    this.playerRig.group.rotation.y = this.interiorYaw;
    this.animateHeroRig(dt, elapsed, Math.min(1, moveLen), inp.sprintHeld, false, false, false, 0);

    // Iluminación de relleno interior
    this.playerNeonLight.color.setHex(biz.accentHex);
    this.playerNeonLight.position.set(this.playerPos.x, this.playerPos.y + 2.6, this.playerPos.z);

    // Cámara interior limpia (3ra o 1ra persona)
    const lookTarget = _v1.set(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
    if (this.cameraMode === 'first') {
      this.playerRig.group.visible = false;
      const eye = _v2.set(this.playerPos.x, this.playerPos.y + 1.66, this.playerPos.z);
      const lookDir = _v3.set(
        Math.sin(this.camYaw) * Math.cos(this.camPitch),
        -Math.sin(this.camPitch),
        Math.cos(this.camYaw) * Math.cos(this.camPitch),
      );
      this.camera.position.copy(eye);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(eye.x + lookDir.x * 12, eye.y + lookDir.y * 12, eye.z + lookDir.z * 12);
    } else {
      this.playerRig.group.visible = true;
      const dist = 4.6;
      const desired = _v2.set(
        THREE.MathUtils.clamp(
          lookTarget.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
          ox - biz.roomHalfW + 0.6,
          ox + biz.roomHalfW - 0.6,
        ),
        THREE.MathUtils.clamp(lookTarget.y + Math.sin(this.camPitch) * dist + 1.15, biz.interiorOrigin.y + 1.1, biz.interiorOrigin.y + 4.7),
        THREE.MathUtils.clamp(
          lookTarget.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist,
          oz - biz.roomHalfD + 0.6,
          oz + biz.roomHalfD - 0.6,
        ),
      );
      const alpha = 1 - Math.exp(-12 * dt);
      this.camCurrentPos.lerp(desired, alpha);
      this.camCurrentLook.lerp(lookTarget, alpha);
      this.camera.position.copy(this.camCurrentPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.camCurrentLook);
    }

    // Prompts dentro del micro-negocio
    if (this.playerPos.distanceTo(biz.exitDoorPos) < 3.6) {
      this.interactPrompt = `[F] Salir de ${biz.name} a Ciudad Orbital`;
    } else if (this.playerPos.distanceTo(biz.counterPos) < 4.2) {
      this.interactPrompt = biz.counterPrompt;
    } else {
      this.interactPrompt = null;
    }
  }

  // ==================== CIUDAD ORBITAL CYBER707 (3 CAPAS + FÍSICAS + VUELO 3D + INTERIORES) ====================
  private updateOrbital(dt: number, elapsed: number, inp: ReturnType<InputManager['poll']>): void {
    // 0. Si el jugador está dentro de uno de los 5 micro-negocios 3D
    if (this.activeInterior) {
      this.updateOrbitalInterior(dt, elapsed, inp);
      return;
    }

    // 1. Animaciones ambientales (cielo GLSL, aurora atmosférica, anillo, núcleo y naves aéreas)
    this.orbitalWorld.skyMaterial.uniforms.uTime.value = elapsed;
    this.orbitalWorld.atmosphereMaterial.uniforms.uTime.value = elapsed;
    this.orbitalWorld.orbitalRing.rotation.z = elapsed * 0.05;
    this.orbitalWorld.coreOrb.rotation.y = elapsed * 0.7;
    this.orbitalWorld.coreOrb.rotation.x = elapsed * 0.45;
    this.orbitalWorld.coreOrb.scale.setScalar(1 + Math.sin(elapsed * 2.5) * 0.06);

    for (const ship of this.orbitalWorld.orbitShips) {
      ship.angle += ship.speed * dt;
      _quat.setFromAxisAngle(ship.axis, ship.angle);
      const nextPos = _v1.copy(ship.startPos).applyQuaternion(_quat);
      const lookPos = _v2
        .copy(ship.startPos)
        .applyQuaternion(_quat2.setFromAxisAngle(ship.axis, ship.angle + 0.08));
      ship.mesh.position.copy(nextPos);
      ship.mesh.lookAt(lookPos);
    }

    // Reaparición de cajas rompibles y colisión con el jugador/vehículo
    for (const crate of this.orbitalWorld.crates) {
      if (!crate.alive) {
        crate.respawnTimer -= dt;
        if (crate.respawnTimer <= 0) {
          crate.alive = true;
          crate.mesh.visible = true;
        }
        continue;
      }
      crate.mesh.rotation.y += dt * 0.8;
      if (this.playerPos.distanceTo(crate.position) < (this.activeVehicle ? 3.2 : 1.7)) {
        this.smashCrate(crate);
      }
    }

    // 100 Ciudadanos Cyberpunk y Droides articulados caminando sobre aceras reales (con multitud dinámica en los 8 sectores)
    const activeLayerForCrowd: 'surface' | 'subcity' | null =
      this.orbitalLayer === 'surface' ? 'surface' : this.orbitalLayer === 'subcity' ? 'subcity' : null;
    const crowdLayerR =
      activeLayerForCrowd === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;

    for (const p of this.pedestrians) {
      if (p.world !== 'orbital' || !p.alive) continue;

      if (p.tumbleTimer && p.tumbleTimer > 0 && p.knockbackVel && p.tumbleSpin) {
        p.tumbleTimer -= dt;
        p.position.addScaledVector(p.knockbackVel, dt);
        const up = _v1.copy(p.position).normalize();
        p.knockbackVel.addScaledVector(up, -15 * dt);
        const targetR = p.orbitalRadius ?? this.orbitalWorld.planetRadius;
        if (p.position.length() < targetR) {
          p.position.normalize().multiplyScalar(targetR);
          p.knockbackVel.multiplyScalar(-0.35);
        }
        p.mesh.position.copy(p.position);
        p.mesh.rotation.x += p.tumbleSpin.x * dt;
        p.mesh.rotation.y += p.tumbleSpin.y * dt;
        p.mesh.rotation.z += p.tumbleSpin.z * dt;
        continue;
      }

      // Reciclar suavemente la multitud dinámica cerca del sector actual del jugador
      if (p.isDynamicCrowd && activeLayerForCrowd && !this.activeInterior) {
        const distToPlayer = p.position.distanceTo(this.playerPos);
        if (distToPlayer > 88 || p.orbitalLayer !== activeLayerForCrowd) {
          const right = _v4.crossVectors(this.orbitalForward, this.orbitalUp);
          if (right.lengthSq() < 0.001) right.set(1, 0, 0).projectOnPlane(this.orbitalUp);
          right.normalize();
          const ang = (Math.random() - 0.5) * Math.PI * 1.45;
          const distM = 24 + Math.random() * 44;
          const newNormal = _v5
            .copy(this.orbitalUp)
            .addScaledVector(this.orbitalForward, (Math.cos(ang) * distM) / crowdLayerR)
            .addScaledVector(right, (Math.sin(ang) * distM) / crowdLayerR)
            .normalize();
          this.resolveOrbitalBuildingCollisions(newNormal, crowdLayerR, 1.0, activeLayerForCrowd);
          p.orbitalLayer = activeLayerForCrowd;
          p.orbitalRadius = crowdLayerR;
          p.position.copy(newNormal).multiplyScalar(crowdLayerR);

          const walkAngle = Math.random() * Math.PI * 2;
          const walkDir = _v6
            .copy(this.orbitalForward)
            .multiplyScalar(Math.cos(walkAngle))
            .addScaledVector(right, Math.sin(walkAngle))
            .projectOnPlane(newNormal)
            .normalize();
          if (p.orbitalAxis) {
            p.orbitalAxis.crossVectors(newNormal, walkDir).normalize();
            if (p.orbitalAxis.lengthSq() < 0.01) p.orbitalAxis.set(0, 1, 0);
          }
          p.orbitalSpeed = (0.0085 + Math.random() * 0.004) * (Math.random() < 0.5 ? 1 : -1);
          this.orientObjectOnSphere(p.mesh, p.position, newNormal, walkDir);
        }
      }

      if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 9) {
        if (p.position.distanceTo(this.activeVehicle.position) < 2.9) {
          const pushDir = _v1.subVectors(p.position, this.activeVehicle.position).normalize();
          this.launchDroidFunny(p, pushDir, Math.min(26, Math.abs(this.activeVehicle.speed) * 0.65));
          this.sound.playImpact();
          this.emitBurst(p.position, 0xff2e93, 14, 10);
          continue;
        }
      }

      if (p.fleeTimer > 0) p.fleeTimer -= dt;

      // Ciudadanos estacionarios frente a locales/plazas (respiración y mirada viva; corren si los asustas)
      if (p.idleStationary && p.fleeTimer <= 0) {
        p.walkPhase += dt * 2.4;
        const breathe = Math.sin(p.walkPhase);
        p.leftLeg.rotation.x = 0;
        p.rightLeg.rotation.x = 0;
        p.leftArm.rotation.x = breathe * 0.08;
        p.rightArm.rotation.x = -breathe * 0.08;
        if (p.head) p.head.rotation.y = Math.sin(p.walkPhase * 0.55) * 0.32;
        if (p.hips) p.hips.position.y = 0.89 + breathe * 0.015;
        continue;
      }

      if (p.orbitalAxis && p.orbitalSpeed) {
        const speedMult = p.fleeTimer > 0 ? 2.5 : 1.0;
        const targetR = p.orbitalRadius ?? this.orbitalWorld.planetRadius;
        _quat.setFromAxisAngle(p.orbitalAxis, p.orbitalSpeed * speedMult * dt);
        p.position.applyQuaternion(_quat);

        const up = _v1.copy(p.position).normalize();
        const pedLayer: 'surface' | 'subcity' = p.orbitalLayer === 'subcity' ? 'subcity' : 'surface';

        // Evitar que los peatones atraviesen rascacielos o kioskos
        const pushOut = _v4;
        if (this.resolveOrbitalBuildingCollisions(up, targetR, 0.72, pedLayer, pushOut)) {
          p.position.copy(up).multiplyScalar(targetR);
          p.orbitalSpeed = -p.orbitalSpeed;
        } else {
          p.position.copy(up).multiplyScalar(targetR);
        }

        // Mantener a los ciudadanos del Callejón Neón y locales patrullando su zona sin irse al polo
        if (p.patrolCenter && p.patrolMaxAngle && up.angleTo(p.patrolCenter) > p.patrolMaxAngle) {
          const toCenter = _v5.copy(p.patrolCenter).projectOnPlane(up);
          const curFwd = _v6.crossVectors(p.orbitalAxis, up);
          if (p.orbitalSpeed < 0) curFwd.negate();
          if (curFwd.dot(toCenter) < 0) {
            p.orbitalSpeed = -p.orbitalSpeed;
          }
        }

        const fwd = _v2.crossVectors(p.orbitalAxis, up).normalize();
        if (p.orbitalSpeed < 0) fwd.negate();
        this.orientObjectOnSphere(p.mesh, p.position, up, fwd);

        p.walkPhase += dt * (p.fleeTimer > 0 ? 13.5 : 7.4);
        const s = Math.sin(p.walkPhase);
        const c = Math.cos(p.walkPhase);
        p.leftLeg.rotation.x = s * 0.56;
        p.rightLeg.rotation.x = -s * 0.56;
        p.leftArm.rotation.x = -s * 0.42;
        p.rightArm.rotation.x = s * 0.42;
        if (p.leftKnee && p.rightKnee) {
          p.leftKnee.rotation.x = Math.max(0.05, -c * 0.65);
          p.rightKnee.rotation.x = Math.max(0.05, c * 0.65);
        }
        if (p.leftElbow && p.rightElbow) {
          p.leftElbow.rotation.x = -0.36;
          p.rightElbow.rotation.x = -0.36;
        }
        if (p.hips) {
          p.hips.position.y = 0.88 + Math.abs(c) * 0.04;
        }
      }
    }

    // 2. Clima dinámico (lluvia neón + ondas + polvo holo), iluminación PBR hemisférica, drones, proyectiles y tráfico
    const curBiome = getBiomeAtDirection(this.orbitalUp);
    const layerBaseR =
      this.orbitalLayer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;

    this.weatherSystem.update(
      dt,
      elapsed,
      this.playerPos,
      this.orbitalLayer === 'core' ? _up : this.orbitalUp,
      this.orbitalForward,
      curBiome.id,
      this.orbitalLayer,
      layerBaseR,
    );

    // Sincronizar shader de ondas de lluvia y reflejos neón en el pavimento mojado
    const wetU = this.orbitalWorld.wetUniforms;
    wetU.uTime.value = elapsed;
    wetU.uRainStrength.value = THREE.MathUtils.damp(
      wetU.uRainStrength.value,
      this.weatherSystem.currentRainStrength,
      2.5,
      dt,
    );
    wetU.uNeonA.value.lerp(_colA.set(curBiome.neon), Math.min(1, dt * 3));
    wetU.uNeonB.value.lerp(_colB.set(curBiome.accent), Math.min(1, dt * 3));

    this.updateDynamicOrbitalLighting(dt);
    this.updateWaveDirector(dt);
    this.updateOrbitalDrones(dt, elapsed);
    this.updateDroneProjectiles(dt);
    this.updateOrbitalSurfaceTraffic(dt);
    this.updateOrbitalConvoy(dt);

    // 3. Control del Jugador / Aerodeslizador / Moto / Nave 3D / Núcleo Gravedad Cero
    if (this.activeVehicle?.archetype.isShip) {
      this.updateOrbitalStarship(dt, inp);
    } else if (this.activeVehicle) {
      this.updateOrbitalHovercar(dt, elapsed, inp);
    } else if (this.orbitalLayer === 'core') {
      this.updateOrbitalCoreZeroG(dt, inp);
    } else {
      this.updateOrbitalOnFoot(dt, elapsed, inp);
    }

    // 4. Prompt contextual
    this.updateOrbitalInteractPrompt();
  }

  // ==================== DIRECTOR DE OLEADAS DE DRONES EN LOS 8 SECTORES ====================
  public toggleWaveMode(): boolean {
    if (this.worldMode !== 'orbital') {
      this.showToast('El Modo Oleadas está disponible en Ciudad Orbital.', 2.8);
      return false;
    }
    if (this.waveActive) {
      this.stopWaveMode(true);
      return false;
    }
    this.waveActive = true;
    this.waveNumber = 0;
    this.waveDodgeStreak = 0;
    this.waveIntermissionTimer = 0.25;
    this.sound.unlock();
    this.showToast('¡MODO OLEADAS ACTIVADO! Los drones cazan en los 8 sectores de Ciudad Orbital.', 3.4);
    this.emitHud();
    return true;
  }

  public stopWaveMode(announce = true): void {
    this.waveActive = false;
    this.waveNumber = 0;
    this.waveTotalDrones = 0;
    this.waveIntermissionTimer = 0;
    this.waveDodgeStreak = 0;
    for (let i = this.drones.length - 1; i >= 0; i--) {
      if (this.drones[i].fromWave) {
        this.removeDroneEntity(this.drones[i]);
        this.drones.splice(i, 1);
      }
    }
    if (announce) {
      this.showToast('Modo Oleadas desactivado. Ciudad Orbital vuelve a patrulla libre.', 2.8);
    }
    this.emitHud();
  }

  private spawnNextWave(): void {
    this.waveNumber += 1;
    const isBossWave = this.waveNumber % 3 === 0;
    const biome = getBiomeAtDirection(this.orbitalUp);
    this.waveSectorName = biome.name;

    const totalCount = Math.min(10, 3 + this.waveNumber);
    this.waveTotalDrones = totalCount;

    const pUp = this.orbitalLayer === 'core' ? new THREE.Vector3(0, 1, 0) : this.orbitalUp.clone();
    const right = new THREE.Vector3().crossVectors(this.orbitalForward, pUp).normalize();
    const waveScale = 1 + (this.waveNumber - 1) * 0.14;

    for (let i = 0; i < totalCount; i++) {
      let role: DroneRole = 'scout';
      if (isBossWave && i === 0) role = 'enforcer';
      else if (this.waveNumber >= 2 && i % 2 === 1) role = 'interceptor';

      const ang = (i / totalCount) * Math.PI * 2 + Math.random() * 0.4;
      const dist = role === 'enforcer' ? 54 : 38 + (i % 3) * 8;
      const alt = role === 'enforcer' ? 24 : 14 + (i % 3) * 4;
      const spawnPos = this.playerPos
        .clone()
        .addScaledVector(pUp, alt)
        .addScaledVector(right, Math.cos(ang) * dist)
        .addScaledVector(this.orbitalForward, Math.sin(ang) * dist);

      const allowSpot = !this.isSoftwareGl && this.drones.filter((x) => x.spotLight).length < 3;
      const drone = spawnOrbitalDrone(
        this.scene,
        spawnPos,
        role === 'enforcer',
        `wave_${this.waveNumber}_${i}_${Date.now()}`,
        allowSpot,
        role,
        true,
        waveScale,
      );
      if (!this.settings.celOutlines) {
        drone.mesh.traverse((o) => {
          if (o.userData?.isCelOutline) o.visible = false;
        });
      }
      this.drones.push(drone);
    }

    this.sound.playWaveAlert(isBossWave);
    this.showToast(
      isBossWave
        ? `¡OLEADA ${this.waveNumber} — JEFE EJECUTOR EN ${biome.name.toUpperCase()}! (${totalCount} drones)`
        : `¡OLEADA ${this.waveNumber} EN ${biome.name.toUpperCase()}! ${totalCount} drones de combate al acecho`,
      4.0,
    );
  }

  private updateWaveDirector(dt: number): void {
    if (!this.waveActive) return;
    const biome = getBiomeAtDirection(this.orbitalUp);
    this.waveSectorName = biome.name;

    if (this.waveIntermissionTimer > 0) {
      this.waveIntermissionTimer = Math.max(0, this.waveIntermissionTimer - dt);
      if (this.waveIntermissionTimer === 0) {
        this.spawnNextWave();
      }
    }
  }

  // Dispara un proyectil físico 3D de plasma esquivable desde un dron de combate
  private spawnDronePlasmaBolt(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    isRogue: boolean,
    role: DroneRole = 'scout',
    yawOffset = 0,
  ): void {
    const color = role === 'enforcer' ? 0xff2e93 : isRogue ? 0xff9f1c : role === 'interceptor' ? 0xff5e2b : 0xff2244;
    const radius = role === 'enforcer' ? 0.56 : 0.42;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 8, 8),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.copy(origin);
    this.scene.add(mesh);

    const dir = new THREE.Vector3().subVectors(targetPos, origin).normalize();
    if (Math.abs(yawOffset) > 0.001) {
      const upRef = this.orbitalLayer === 'core' ? _up : this.orbitalUp;
      dir.applyAxisAngle(upRef, yawOffset).normalize();
    }

    const boltSpeed = role === 'interceptor' ? 54 : role === 'enforcer' ? 44 : isRogue ? 42 : 48;
    const boltDmg = role === 'enforcer' ? 14 : role === 'interceptor' ? 10 : isRogue ? 12 : 8 + this.wantedStars * 1.6;
    this.droneProjectiles.push({
      mesh,
      position: origin.clone(),
      velocity: dir.multiplyScalar(boltSpeed),
      life: 2.8,
      damage: boltDmg,
      colorHex: color,
      dodgedAwarded: false,
    });
  }

  // Actualiza proyectiles de plasma 3D y premia esquivas perfectas con Dash Cibernético y multiplicador
  private updateDroneProjectiles(dt: number): void {
    const hitRadius = this.activeVehicle ? 3.1 : 1.35;
    const dodgeRadius = 4.2;
    const playerCenter = _v4.copy(this.playerPos);
    if (this.orbitalLayer !== 'core') playerCenter.addScaledVector(this.orbitalUp, 1.0);

    for (let i = this.droneProjectiles.length - 1; i >= 0; i--) {
      const p = this.droneProjectiles[i];
      p.life -= dt;
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      if (Math.random() < 0.55) {
        this.spawnParticle(p.position.x, p.position.y, p.position.z, 0, 0, 0, p.colorHex, 0.16);
      }

      const dist = p.position.distanceTo(playerCenter);
      if (this.dashActiveTimer > 0 && dist < dodgeRadius && !p.dodgedAwarded) {
        p.dodgedAwarded = true;
        this.waveDodgeStreak = Math.min(5, this.waveDodgeStreak + 1);
        const reward = 40 * this.waveDodgeStreak;
        this.money += reward;
        this.sound.playCashRegister();
        this.emitBurst(playerCenter, 0x00f0ff, 14, 9);
        this.showToast(
          this.waveDodgeStreak > 1
            ? `¡ESQUIVA PERFECTA x${this.waveDodgeStreak}! +$${reward} MXN`
            : `¡ESQUIVA PERFECTA DE PLASMA! +$${reward} MXN`,
          2.0,
        );
      } else if (this.dashActiveTimer <= 0 && dist < hitRadius) {
        this.waveDodgeStreak = 0;
        this.damagePlayer(p.damage);
        this.emitBurst(p.position, p.colorHex, 14, 10);
        this.sound.playImpact();
        p.life = 0;
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.droneProjectiles.splice(i, 1);
      }
    }
  }

  // Policía Orbital y Oleadas de Drones de Combate 3D con reflectores dinámicos y plasma esquivable
  private updateOrbitalDrones(dt: number, elapsed: number): void {
    let policeDroneCount = 0;
    let closestPoliceDist = 999;

    for (const d of this.drones) {
      if (!d.isRogue && !d.fromWave) policeDroneCount++;
      d.ring.rotation.y += dt * (d.role === 'interceptor' ? 7.2 : d.role === 'enforcer' ? 3.2 : 4.5);

      const flash = Math.sin(elapsed * 16 + d.orbitOffset) > 0;
      const bLeftMat = d.beaconLeft.material as THREE.MeshBasicMaterial;
      const bRightMat = d.beaconRight.material as THREE.MeshBasicMaterial;
      bLeftMat.color.setHex(
        d.role === 'enforcer'
          ? flash
            ? 0xff2e93
            : 0x3b1028
          : flash
            ? 0xff2244
            : 0x331018,
      );
      bRightMat.color.setHex(
        d.role === 'enforcer'
          ? flash
            ? 0x102840
            : 0x00f0ff
          : flash
            ? 0x102044
            : 0x00b0ff,
      );

      const eyeMat = d.eyeMesh.material as THREE.MeshBasicMaterial;
      const beamMat = d.searchlightBeam.material as THREE.MeshBasicMaterial;
      const baseEyeHex =
        d.role === 'enforcer'
          ? 0xff2e93
          : d.role === 'interceptor'
            ? 0xff7a1c
            : d.isRogue
              ? 0xff9f1c
              : 0xff2244;

      if (d.hitFlashTimer > 0) {
        d.hitFlashTimer -= dt;
        eyeMat.color.setHex(d.hitFlashTimer > 0 ? 0xffffff : baseEyeHex);
      }

      const distToPlayer = d.position.distanceTo(this.playerPos);
      if (!d.isRogue && !d.fromWave) closestPoliceDist = Math.min(closestPoliceDist, distToPlayer);

      const engage = d.fromWave ? true : d.isRogue ? distToPlayer < 135 : this.wantedStars > 0;
      const pUp = this.orbitalLayer === 'core' ? _v1.set(0, 1, 0) : _v1.copy(this.playerPos).normalize();

      if (engage) {
        const right = _v2.crossVectors(this.orbitalForward, pUp).normalize();
        const orbitRate = d.role === 'interceptor' ? 1.45 : d.role === 'enforcer' ? 0.55 : 0.9;
        const orbitAng = elapsed * orbitRate + d.orbitOffset;
        const desiredDist = this.activeVehicle?.archetype.isShip
          ? 28
          : d.role === 'enforcer'
            ? 24
            : d.role === 'interceptor'
              ? 15
              : 18;
        const hoverHeight = d.role === 'enforcer' ? 13 : 8.5;
        const targetPos = _v3
          .copy(this.playerPos)
          .addScaledVector(pUp, hoverHeight + Math.sin(elapsed * 2 + d.orbitOffset) * 2.5)
          .addScaledVector(right, Math.cos(orbitAng) * desiredDist)
          .addScaledVector(this.orbitalForward, Math.sin(orbitAng) * desiredDist);

        const toTarget = _v4.subVectors(targetPos, d.position);
        const speed =
          d.role === 'interceptor'
            ? 44
            : d.role === 'enforcer'
              ? 28
              : d.fromWave
                ? 36
                : d.isRogue
                  ? 32
                  : 28 + this.wantedStars * 5.2;
        if (toTarget.lengthSq() > 4) {
          toTarget.normalize();
          d.velocity.lerp(toTarget.multiplyScalar(speed), Math.min(1, dt * 3.4));
        }
        d.position.addScaledVector(d.velocity, dt);
        if (this.orbitalLayer === 'surface') {
          const minR = this.orbitalWorld.planetRadius + 5.2;
          if (d.position.length() < minR) d.position.normalize().multiplyScalar(minR);
        }

        d.mesh.position.copy(d.position);
        d.mesh.lookAt(this.playerPos);

        // Reflector dinámico fijado sobre el jugador (cambia a rojo/magenta intenso al telegrafiar disparo)
        const playerAimPoint = _v3.copy(this.playerPos).addScaledVector(pUp, 1.0);
        d.searchlightPivot.lookAt(playerAimPoint);
        beamMat.color.setHex(
          d.chargeTimer > 0 ? 0xff2244 : d.role === 'enforcer' ? 0xff2e93 : d.isRogue ? 0xff9f1c : 0xff3b5c,
        );
        beamMat.opacity = d.chargeTimer > 0 ? 0.3 : 0.18;
        if (d.spotLight && d.spotTarget) {
          d.spotLight.position.copy(d.position);
          d.spotTarget.position.copy(playerAimPoint);
          d.spotLight.color.setHex(d.chargeTimer > 0 ? 0xff2244 : d.role === 'enforcer' ? 0xff2e93 : 0xff5577);
        }

        // Telegrafiar disparo durante 0.38 s y lanzar proyectiles 3D físicos esquivables
        if (d.chargeTimer > 0) {
          d.chargeTimer -= dt;
          eyeMat.color.setHex(0xffffff);
          if (d.chargeTimer <= 0) {
            eyeMat.color.setHex(baseEyeHex);
            this.sound.playDroneLaser();
            if (d.role === 'enforcer') {
              for (const spread of [-0.18, -0.09, 0, 0.09, 0.18]) {
                this.spawnDronePlasmaBolt(d.position, playerAimPoint, d.isRogue, d.role, spread);
              }
            } else if (d.role === 'interceptor') {
              for (const spread of [-0.07, 0.07]) {
                this.spawnDronePlasmaBolt(d.position, playerAimPoint, d.isRogue, d.role, spread);
              }
            } else {
              this.spawnDronePlasmaBolt(d.position, playerAimPoint, d.isRogue, d.role, 0);
            }
          }
        } else {
          d.fireCooldown -= dt;
          if (d.fireCooldown <= 0 && distToPlayer < 86) {
            const baseCd =
              d.role === 'interceptor'
                ? 1.25
                : d.role === 'enforcer'
                  ? 1.95
                  : Math.max(1.05, 2.35 - this.wantedStars * 0.22);
            d.fireCooldown = baseCd + Math.random() * 0.5;
            d.chargeTimer = 0.38;
          }
        }
      } else {
        // Patrulla tranquila barriendo la calle con el reflector cian
        const bob = Math.sin(elapsed * 2 + d.orbitOffset) * 1.5;
        d.mesh.position.copy(d.position);
        d.mesh.position.y += bob * 0.1;
        const dUp = _v2.copy(d.position).normalize();
        const sweepTarget = _v3
          .copy(d.position)
          .addScaledVector(dUp, -10)
          .add(
            new THREE.Vector3(
              Math.sin(elapsed * 1.3 + d.orbitOffset) * 7,
              0,
              Math.cos(elapsed * 1.1 + d.orbitOffset) * 7,
            ),
          );
        d.searchlightPivot.lookAt(sweepTarget);
        beamMat.color.setHex(d.isRogue ? 0xff9f1c : 0x00e5ff);
        beamMat.opacity = 0.14;
        if (d.spotLight && d.spotTarget) {
          d.spotLight.position.copy(d.position);
          d.spotTarget.position.copy(sweepTarget);
          d.spotLight.color.setHex(0x00e5ff);
        }
      }
    }

    // Generación y evasión de Drones Policiales Orbitales según estrellas (1★ a 5★)
    if (this.wantedStars > 0) {
      const desiredDrones = Math.min(5, this.wantedStars + 1);
      this.policeSpawnTimer -= dt;
      if (policeDroneCount < desiredDrones && this.policeSpawnTimer <= 0) {
        this.policeSpawnTimer = 3.8;
        const pUp = this.orbitalLayer === 'core' ? new THREE.Vector3(0, 1, 0) : this.orbitalUp.clone();
        const right = new THREE.Vector3().crossVectors(this.orbitalForward, pUp).normalize();
        const ang = Math.random() * Math.PI * 2;
        const spawnPos = this.playerPos
          .clone()
          .addScaledVector(pUp, 22)
          .addScaledVector(right, Math.cos(ang) * 48)
          .addScaledVector(this.orbitalForward, Math.sin(ang) * 48);
        const allowSpot = !this.isSoftwareGl && this.drones.filter((x) => x.spotLight).length < 2;
        const polRole: DroneRole = this.wantedStars >= 4 && Math.random() < 0.45 ? 'interceptor' : 'scout';
        const polDrone = spawnOrbitalDrone(
          this.scene,
          spawnPos,
          false,
          `pol_drone_${Date.now()}`,
          allowSpot,
          polRole,
          false,
          1,
        );
        if (!this.settings.celOutlines) {
          polDrone.mesh.traverse((o) => {
            if (o.userData?.isCelOutline) o.visible = false;
          });
        }
        this.drones.push(polDrone);
      }

      if (closestPoliceDist > 82 || this.orbitalLayer === 'core') {
        this.wantedEvading = true;
        this.evadeTimer += dt;
        if (this.evadeTimer >= 7.0) {
          this.evadeTimer = 0;
          this.wantedStars = Math.max(0, this.wantedStars - 1);
          this.wantedHeat = this.wantedStars;
          if (this.wantedStars === 0) {
            this.wantedEvading = false;
            this.showToast('¡Escapaste de los Drones Policiales Orbitales!', 3.2);
            for (let i = this.drones.length - 1; i >= 0; i--) {
              if (!this.drones[i].isRogue && !this.drones[i].fromWave) {
                this.removeDroneEntity(this.drones[i]);
                this.drones.splice(i, 1);
              }
            }
          }
        }
      } else {
        this.wantedEvading = false;
        this.evadeTimer = Math.max(0, this.evadeTimer - dt * 0.5);
      }
    }
  }

  // Tráfico hover superficial reactivo: frena, toca claxon y gira al chocar
  private updateOrbitalSurfaceTraffic(dt: number): void {
    const R = this.orbitalWorld.planetRadius + 0.15;
    for (const tc of this.orbitalTraffic) {
      if (tc.honkCooldown > 0) tc.honkCooldown -= dt;

      if (tc.spinTimer > 0) {
        tc.spinTimer -= dt;
        tc.position.addScaledVector(tc.knockVel, dt);
        tc.knockVel.multiplyScalar(Math.exp(-3.2 * dt));
        tc.position.normalize().multiplyScalar(R);
        tc.mesh.position.copy(tc.position);
        tc.mesh.rotation.y += dt * 9;
        continue;
      }

      const distToPlayer = tc.position.distanceTo(this.playerPos);
      // Reacción de frenado + claxon si el jugador se cruza enfrente
      const targetSpd = distToPlayer < 14 ? 0 : tc.baseSpeed;
      if (distToPlayer < 13 && tc.honkCooldown <= 0) {
        tc.honkCooldown = 4.2;
        this.sound.playHorn();
      }
      tc.currentSpeed = THREE.MathUtils.damp(tc.currentSpeed, targetSpd, 4.5, dt);
      tc.angle += tc.currentSpeed * dt;

      _quat.setFromAxisAngle(tc.axis, tc.angle);
      tc.position.copy(tc.startPos).applyQuaternion(_quat);
      const up = _v1.copy(tc.position).normalize();
      const fwd = _v2.crossVectors(tc.axis, up).normalize();
      this.orientObjectOnSphere(tc.mesh, tc.position, up, fwd);

      // Choque físico con el vehículo del jugador
      if (this.activeVehicle && !this.activeVehicle.archetype.isShip && distToPlayer < 4.0) {
        const impactSpd = Math.abs(this.activeVehicle.speed);
        if (impactSpd > 10) {
          tc.spinTimer = 1.4;
          tc.knockVel.subVectors(tc.position, this.activeVehicle.position).normalize().multiplyScalar(impactSpd * 0.55);
          this.activeVehicle.speed *= 0.5;
          this.sound.playImpact();
          this.emitBurst(tc.position, 0xffb300, 16, 12);
          this.addWantedHeat(0.8, '¡Choque contra tráfico orbital!');
        }
      }
    }
  }

  // Movimiento del Blindado del Sindicato durante el Contrato 2
  private updateOrbitalConvoy(dt: number): void {
    if (!this.convoyVehicleId) return;
    const convoy = this.vehicles.find((v) => v.id === this.convoyVehicleId);
    if (!convoy || !convoy.orbitalUp || !convoy.orbitalForward) return;

    const R = this.orbitalWorld.planetRadius;
    const spd = convoy.hp > 0 ? 34 : 0;
    const arc = (spd * dt) / R;
    const rotAxis = _v1.crossVectors(convoy.orbitalUp, convoy.orbitalForward).normalize();
    _quat.setFromAxisAngle(rotAxis, arc);
    convoy.orbitalUp.applyQuaternion(_quat).normalize();
    convoy.orbitalForward.applyQuaternion(_quat).projectOnPlane(convoy.orbitalUp).normalize();
    convoy.position.copy(convoy.orbitalUp).multiplyScalar(R);
    this.orientObjectOnSphere(convoy.mesh, convoy.position, convoy.orbitalUp, convoy.orbitalForward);

    // Choque con el jugador daña al Blindado
    if (this.activeVehicle && this.activeVehicle !== convoy) {
      if (this.activeVehicle.position.distanceTo(convoy.position) < 5.0 && Math.abs(this.activeVehicle.speed) > 12) {
        convoy.hp -= Math.abs(this.activeVehicle.speed) * 1.1;
        this.activeVehicle.speed *= 0.45;
        this.sound.playImpact();
        this.emitBurst(convoy.position, 0xff6b2b, 20, 14);
      }
    }
  }

  private updateDynamicOrbitalLighting(dt: number): void {
    const rate = Math.min(1, dt * 3.5);
    const fog = this.scene.fog as THREE.FogExp2;

    // Sol dinámico que acompaña el hemisferio actual del jugador para sombras y reflejos PBR nítidos en todo el planeta
    const localUp = this.orbitalLayer === 'core' ? _up : this.orbitalUp;
    const localRight = _v1.crossVectors(this.orbitalForward, localUp).normalize();
    this.sunLight.position
      .copy(this.playerPos)
      .addScaledVector(localUp, 140)
      .addScaledVector(localRight, 65)
      .addScaledVector(this.orbitalForward, 50);
    this.sunLight.target.position.copy(this.playerPos);

    this.rimLight.position
      .copy(this.playerPos)
      .addScaledVector(localUp, 55)
      .addScaledVector(localRight, -95)
      .addScaledVector(this.orbitalForward, -75);

    this.playerNeonLight.position.copy(this.playerPos).addScaledVector(localUp, 3.2);

    const fogScale = this.settings.fogScale;
    if (this.orbitalLayer === 'core') {
      this.hemiLight.color.lerp(_colA.set('#7cfcff'), rate);
      this.hemiLight.groundColor.lerp(_colB.set('#ff2e93'), rate);
      this.playerNeonLight.color.lerp(_colA.set('#00f0ff'), rate);
      fog.color.lerp(_colA.set('#10142a'), rate);
      fog.density = THREE.MathUtils.damp(fog.density, 0.0046 * fogScale, 4, dt);
      this.orbitalWorld.atmosphereMaterial.uniforms.uColor.value.lerp(_colA.set('#00f0ff'), rate);
    } else if (this.orbitalLayer === 'subcity') {
      this.hemiLight.color.lerp(_colA.set('#b388ff'), rate);
      this.hemiLight.groundColor.lerp(_colB.set('#ff8a65'), rate);
      this.playerNeonLight.color.lerp(_colA.set('#b388ff'), rate);
      fog.color.lerp(_colA.set('#1d1528'), rate);
      fog.density = THREE.MathUtils.damp(fog.density, this.weatherSystem.currentFogDensity * fogScale, 4, dt);
    } else {
      const biome = getBiomeAtDirection(this.orbitalUp);
      this.hemiLight.color.lerp(_colA.set(biome.neon), rate);
      this.hemiLight.groundColor.lerp(_colB.set(biome.ground), rate);
      this.playerNeonLight.color.lerp(_colA.set(biome.neon), rate);
      this.rimLight.color.lerp(_colB.set(biome.accent), rate);
      fog.color.lerp(_colA.set(biome.fogTint), rate);
      fog.density = THREE.MathUtils.damp(fog.density, this.weatherSystem.currentFogDensity * fogScale, 3.5, dt);
      this.orbitalWorld.atmosphereMaterial.uniforms.uColor.value.lerp(_colA.set(biome.neon), rate);
      this.orbitalWorld.atmosphereMaterial.uniforms.uSecondaryColor.value.lerp(_colB.set(biome.accent), rate);
    }
  }

  // Vuelo libre 3D con el Caza Orbital 707: gatillos RT/LT aceleran/frenan, palanca gira y ajusta altura
  private updateOrbitalStarship(dt: number, inp: ReturnType<InputManager['poll']>): void {
    const ship = this.activeVehicle!;
    const hasTurbo = this.ownedItems.includes('upg_turbo');
    const boosting = inp.sprintHeld && ship.boostEnergy > 4;
    if (boosting) ship.boostEnergy = Math.max(0, ship.boostEnergy - (hasTurbo ? 24 : 32) * dt);
    else ship.boostEnergy = Math.min(100, ship.boostEnergy + (hasTurbo ? 28 : 18) * dt);

    const netThrottle = inp.throttle - inp.brake;
    const steerInput = inp.steerX * this.settings.steerSensitivity;
    const altInput = inp.altitudeY;

    const turboMult = hasTurbo ? 1.28 : 1.0;
    const maxSpd = ship.archetype.maxSpeed * turboMult * (boosting ? 1.45 : 1.0);
    if (netThrottle > 0.05) {
      ship.speed += ship.archetype.accel * turboMult * (boosting ? 1.5 : 1) * netThrottle * dt;
    } else if (netThrottle < -0.05) {
      ship.speed += ship.archetype.accel * 0.8 * netThrottle * dt;
    } else {
      ship.speed *= Math.exp(-1.5 * dt);
    }
    ship.speed = THREE.MathUtils.clamp(ship.speed, -18, maxSpd);

    // Orientación 3D fluida: palanca X gira izquierda/derecha, palanca Y ajusta altura/cabeceo
    const yawRate = (-steerInput * 2.05 - inp.camX * 20) * dt;
    const pitchRate = (-inp.camY * 14 + altInput * 1.45) * dt;

    const shipRight = _v1.crossVectors(this.orbitalForward, this.orbitalUp).normalize();
    _quat.setFromAxisAngle(this.orbitalUp, yawRate);
    this.orbitalForward.applyQuaternion(_quat).normalize();
    _quat2.setFromAxisAngle(shipRight, pitchRate);
    this.orbitalForward.applyQuaternion(_quat2).normalize();
    this.orbitalUp.applyQuaternion(_quat2).normalize();

    // Suave auto-nivelación hacia la normal del planeta cuando está en el exterior (libre en el Núcleo)
    const curR = ship.position.length();
    if (curR > this.orbitalWorld.coreRadius + 10) {
      const radialUp = _v2.copy(ship.position).normalize();
      this.orbitalUp.lerp(radialUp, Math.min(1, dt * 1.4)).normalize();
      this.orbitalForward.projectOnPlane(this.orbitalUp).normalize();
    }

    // Desplazamiento 3D con sub-pasos y colisión sólida contra TODOS los edificios, azoteas y torres (cero atravesar paredes)
    if (this.shipCollisionSfxCooldown > 0) this.shipCollisionSfxCooldown = Math.max(0, this.shipCollisionSfxCooldown - dt);

    const moveStep = _v3.copy(this.orbitalForward).multiplyScalar(ship.speed * dt);
    const vertThrust = altInput * 36 * dt;
    moveStep.addScaledVector(this.orbitalUp, vertThrust);

    const stepLen = moveStep.length();
    const subSteps = Math.max(1, Math.min(8, Math.ceil(stepLen / 1.35)));
    const invSteps = 1 / subSteps;

    const R = this.orbitalWorld.planetRadius;
    const Rsub = this.orbitalWorld.sublevelRadius;
    const shipColRadius = 2.85;
    const totalWallNormal = _v4.set(0, 0, 0);
    let hitWall = false;
    let hitRoof = false;

    for (let s = 0; s < subSteps; s++) {
      const prevR = ship.position.length();
      ship.position.addScaledVector(moveStep, invSteps);

      let nextR = ship.position.length();
      const inShaft = Boolean(this.findNearestForceFieldShaft(0.08));

      if (!inShaft) {
        if (this.orbitalLayer === 'surface' && nextR < R + 1.55) {
          ship.position.normalize().multiplyScalar(R + 1.55);
          nextR = R + 1.55;
        } else if (this.orbitalLayer === 'subcity') {
          if (nextR < Rsub + 1.55) {
            ship.position.normalize().multiplyScalar(Rsub + 1.55);
            nextR = Rsub + 1.55;
          }
          if (nextR > R - 16) {
            ship.position.normalize().multiplyScalar(R - 16);
            nextR = R - 16;
          }
        } else if (this.orbitalLayer === 'core') {
          if (nextR > this.orbitalWorld.coreRadius - 4) {
            ship.position.normalize().multiplyScalar(this.orbitalWorld.coreRadius - 4);
            nextR = this.orbitalWorld.coreRadius - 4;
          }
          if (nextR < 15) {
            ship.position.normalize().multiplyScalar(15);
            nextR = 15;
          }
        }
      } else {
        if (nextR < 44) this.orbitalLayer = 'core';
        else if (nextR < R - 12) this.orbitalLayer = 'subcity';
        else this.orbitalLayer = 'surface';
      }

      if (nextR > R + 68) {
        ship.position.normalize().multiplyScalar(R + 68);
        nextR = R + 68;
      }

      // Colisión sólida 3D contra edificios (paredes laterales + techos/azoteas) en Superficie y Sub-ciudad
      if (!inShaft && (this.orbitalLayer === 'surface' || this.orbitalLayer === 'subcity')) {
        const layer: 'surface' | 'subcity' = this.orbitalLayer;
        const layerBaseR = layer === 'subcity' ? Rsub : R;
        const curUp = _v5.copy(ship.position).normalize();
        const prevAlt = prevR - layerBaseR;
        const candidates = this.orbitalWorld.getNearbyColliders(curUp, layer);

        for (let pass = 0; pass < 2; pass++) {
          let passHit = false;
          const curAlt = nextR - layerBaseR;
          for (const c of candidates) {
            if (curAlt >= c.height + 1.45) continue;

            const dot = THREE.MathUtils.clamp(curUp.dot(c.normal), -1, 1);
            const minAngle = (c.baseRadius + shipColRadius) / layerBaseR;
            if (dot > Math.cos(minAngle)) {
              // Impacto desde arriba sobre una azotea: rebotar / deslizar por encima del techo
              if (prevAlt >= c.height + 0.15) {
                nextR = layerBaseR + c.height + 1.5;
                ship.position.copy(curUp).multiplyScalar(nextR);
                hitRoof = true;
                passHit = true;
                continue;
              }

              // Impacto lateral contra la fachada del rascacielos: expulsar firmemente hacia afuera
              const tangentPush = _v6.copy(curUp).addScaledVector(c.normal, -dot);
              if (tangentPush.lengthSq() < 0.000001) {
                tangentPush.set(1, 0, 0).projectOnPlane(c.normal);
              }
              tangentPush.normalize();
              const curAng = Math.acos(dot);
              const pushAng = minAngle - curAng + 0.0006;
              curUp.addScaledVector(tangentPush, pushAng).normalize();
              ship.position.copy(curUp).multiplyScalar(nextR);
              totalWallNormal.add(tangentPush);
              hitWall = true;
              passHit = true;
            }
          }
          if (!passHit) break;
        }
      }
    }

    // Respuesta física real al choque con edificios (rebote, chispas, sonido de impacto y sacudida de casco)
    if (hitWall || hitRoof) {
      if (hitWall && totalWallNormal.lengthSq() > 0.0001) {
        totalWallNormal.normalize();
        const headOn = Math.max(0, -this.orbitalForward.dot(totalWallNormal));
        const impactSpd = Math.abs(ship.speed) * (0.35 + headOn * 0.65);

        if (headOn > 0.52 && ship.speed > 12) {
          // Choque frontal: rebote limpio hacia atrás + desvío del morro
          ship.speed = -Math.min(14, ship.speed * 0.36);
          this.orbitalForward.addScaledVector(totalWallNormal, headOn * 0.72).normalize();
        } else {
          // Roce lateral: frenar y deslizar por la fachada sin penetrar jamás
          ship.speed *= Math.max(0.26, 1 - headOn * 0.74);
          this.orbitalForward.addScaledVector(totalWallNormal, headOn * 0.92).normalize();
        }
        // Mantener vector forward ortogonal a up sin desestabilizar
        const shipUpRef = _v2.copy(ship.position).normalize();
        this.orbitalUp.lerp(shipUpRef, 0.35).normalize();

        if (impactSpd > 6 && this.shipCollisionSfxCooldown <= 0) {
          this.shipCollisionSfxCooldown = 0.24;
          this.sound.playImpact();
          const sparkPos = _v1.copy(ship.position).addScaledVector(totalWallNormal, -1.6);
          this.emitBurst(sparkPos, 0xffa630, 20, 15);
          this.emitBurst(sparkPos, 0x00f0ff, 10, 12);
          if (ship.chassisGroup) {
            ship.suspRoll += (Math.random() > 0.5 ? 1 : -1) * 0.36;
            ship.suspPitch -= 0.18;
          }
          if (impactSpd > 36) {
            this.showToast('¡Impacto contra estructura! Maniobra evasiva', 1.6);
          }
        }
      } else if (hitRoof) {
        const roofUp = _v2.copy(ship.position).normalize();
        const downward = this.orbitalForward.dot(roofUp);
        if (downward < 0) {
          this.orbitalForward.addScaledVector(roofUp, -downward + 0.12).normalize();
        }
        ship.speed *= 0.78;
        if (this.shipCollisionSfxCooldown <= 0) {
          this.shipCollisionSfxCooldown = 0.28;
          this.sound.playImpact();
          this.emitBurst(ship.position, 0xffc857, 12, 10);
        }
      }
    }

    this.playerPos.copy(ship.position);
    this.orbitalRadius = ship.position.length();
    ship.orbitalUp = this.orbitalUp.clone();
    ship.orbitalForward = this.orbitalForward.clone();
    this.orientObjectOnSphere(ship.mesh, ship.position, this.orbitalUp, this.orbitalForward);

    // Alabeo y cabeceo expresivo en alas al girar y cambiar altura
    if (ship.chassisGroup) {
      ship.suspRoll = THREE.MathUtils.damp(ship.suspRoll, steerInput * 0.48, 7, dt);
      ship.suspPitch = THREE.MathUtils.damp(ship.suspPitch, -altInput * 0.24, 7, dt);
      ship.chassisGroup.rotation.z = ship.suspRoll;
      ship.chassisGroup.rotation.x = ship.suspPitch;
    }

    // Estela de propulsores
    if (Math.abs(ship.speed) > 4 || boosting) {
      const rear = _v1.copy(ship.position).addScaledVector(this.orbitalForward, -3.2);
      this.spawnParticle(
        rear.x,
        rear.y,
        rear.z,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        boosting ? 0xff2e93 : 0x00f0ff,
        0.4,
      );
    }

    // Cámara dinámica con FOV ampliado en turbo
    const targetFov =
      this.settings.fov + 2 + (Math.abs(ship.speed) / ship.archetype.maxSpeed) * 16 + (boosting ? 6 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    if (this.cameraMode === 'first') {
      const eye = _v1.copy(ship.position).addScaledVector(this.orbitalUp, 1.9).addScaledVector(this.orbitalForward, 1.2);
      this.camera.position.copy(eye);
      this.camera.up.copy(this.orbitalUp);
      this.camera.lookAt(eye.x + this.orbitalForward.x * 20, eye.y + this.orbitalForward.y * 20, eye.z + this.orbitalForward.z * 20);
    } else {
      const desiredPos = _v1
        .copy(ship.position)
        .addScaledVector(this.orbitalUp, 4.4)
        .addScaledVector(this.orbitalForward, -13.5);
      const lookTarget = _v2.copy(ship.position).addScaledVector(this.orbitalForward, 6);
      const alpha = 1 - Math.exp(-9 * dt);
      this.camCurrentPos.lerp(desiredPos, alpha);
      this.camCurrentLook.lerp(lookTarget, alpha);
      this.camera.position.copy(this.camCurrentPos);
      this.camera.up.lerp(this.orbitalUp, alpha).normalize();
      this.camera.lookAt(this.camCurrentLook);
    }
  }

  // Conducción de Aerodeslizador y Moto Neón: gatillos RT/LT aceleran/frenan, palanca gira y ajusta altura hover
  private updateOrbitalHovercar(dt: number, elapsed: number, inp: ReturnType<InputManager['poll']>): void {
    const v = this.activeVehicle!;
    const layer = this.orbitalLayer === 'subcity' ? 'subcity' : 'surface';
    const baseR = layer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;

    const hasTurbo = this.ownedItems.includes('upg_turbo');
    const boosting = inp.sprintHeld && v.boostEnergy > 4;
    if (boosting) v.boostEnergy = Math.max(0, v.boostEnergy - (hasTurbo ? 25 : 34) * dt);
    else v.boostEnergy = Math.min(100, v.boostEnergy + (hasTurbo ? 30 : 20) * dt);

    const netThrottle = inp.throttle - inp.brake;
    const steer = -inp.steerX * this.settings.steerSensitivity;
    const altInput = inp.altitudeY;
    const drifting = inp.dashPressed || (inp.brake > 0.3 && Math.abs(v.speed) > 14 && Math.abs(steer) > 0.25);

    const turboMult = hasTurbo ? 1.28 : 1.0;
    const maxSpd = v.archetype.maxSpeed * turboMult * (boosting ? 1.48 : 1.0);

    if (netThrottle > 0.05) {
      v.speed += v.archetype.accel * turboMult * (boosting ? 1.55 : 1) * netThrottle * dt;
    } else if (netThrottle < -0.05) {
      v.speed += v.archetype.accel * 0.85 * netThrottle * dt;
    } else {
      v.speed *= Math.exp(-2.2 * dt);
    }

    if (drifting) {
      v.speed *= Math.exp(-0.9 * dt);
      v.lateralSpeed = THREE.MathUtils.damp(v.lateralSpeed, -steer * v.speed * 0.42, 4.5, dt);
    } else {
      v.lateralSpeed = THREE.MathUtils.damp(v.lateralSpeed, 0, 7.5, dt);
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -18, maxSpd);

    const turnScale = drifting ? 1.38 : 1.0;
    if (Math.abs(steer) > 0.02) {
      _quat.setFromAxisAngle(this.orbitalUp, steer * v.archetype.turnSpeed * turnScale * dt);
      this.orbitalForward.applyQuaternion(_quat).projectOnPlane(this.orbitalUp).normalize();
    }

    // Desplazamiento tangente con sub-pasos para evitar atravesar muros a velocidad turbo
    if (this.shipCollisionSfxCooldown > 0) this.shipCollisionSfxCooldown = Math.max(0, this.shipCollisionSfxCooldown - dt);
    const rightVec = _v1.crossVectors(this.orbitalForward, this.orbitalUp).normalize();
    const velVec = _v2
      .copy(this.orbitalForward)
      .multiplyScalar(v.speed)
      .addScaledVector(rightVec, v.lateralSpeed);
    const speedMag = velVec.length();
    const vehColRadius = v.archetype.isBike ? 1.45 : 2.35;
    const totalHoverWall = _v4.set(0, 0, 0);
    let hoverHitWall = false;

    if (speedMag > 0.05) {
      const moveDir = velVec.divideScalar(speedMag);
      const totalArc = (speedMag * dt) / Math.max(20, this.orbitalRadius);
      const hoverSteps = Math.max(1, Math.min(6, Math.ceil((speedMag * dt) / 1.4)));
      const stepArc = totalArc / hoverSteps;

      for (let s = 0; s < hoverSteps; s++) {
        const rotAxis = _v3.crossVectors(this.orbitalUp, moveDir).normalize();
        _quat.setFromAxisAngle(rotAxis, stepArc);
        this.orbitalUp.applyQuaternion(_quat).normalize();
        this.orbitalForward.applyQuaternion(_quat).projectOnPlane(this.orbitalUp).normalize();
        moveDir.applyQuaternion(_quat).projectOnPlane(this.orbitalUp).normalize();

        const stepWall = _v5;
        if (this.resolveOrbitalBuildingCollisions(this.orbitalUp, this.orbitalRadius, vehColRadius, layer, stepWall)) {
          totalHoverWall.add(stepWall);
          hoverHitWall = true;
        }
      }
    }

    // Rampas de salto orbitales
    if (layer === 'surface' && this.rampCooldown <= 0 && v.speed > 14 && this.vehicleHoverAlt < 3) {
      for (const ramp of this.orbitalWorld.stuntRamps) {
        if (this.orbitalUp.angleTo(ramp.normal) < 0.055) {
          this.orbitalAltitudeVel = 15.5 + v.speed * 0.22;
          this.rampCooldown = 1.8;
          this.money += 50;
          this.sound.playCashRegister();
          this.emitBurst(this.playerPos, 0x00f0ff, 22, 12);
          this.showToast('¡Salto Orbital! +$50 MXN', 2.2);
          break;
        }
      }
    }

    // Control de altura hover suave con palanca arriba/abajo (Espacio/Ctrl en teclado)
    const maxHoverAlt = layer === 'subcity' ? 14 : v.archetype.isBike ? 18 : 34;
    if (Math.abs(altInput) > 0.04) {
      this.vehicleHoverAlt = THREE.MathUtils.clamp(
        this.vehicleHoverAlt + altInput * 22 * dt,
        0,
        maxHoverAlt,
      );
      this.orbitalAltitudeVel = 0;
    }

    const supportR = this.getOrbitalSupportRadius(this.orbitalUp, this.orbitalRadius, layer);
    const desiredHoverR = Math.max(supportR, baseR + this.vehicleHoverAlt);

    if (this.vehicleHoverAlt > 0.3) {
      this.orbitalRadius = THREE.MathUtils.damp(this.orbitalRadius, desiredHoverR, 8, dt);
      this.orbitalAltitudeVel = 0;
    } else {
      // Gravedad radial suave para saltos en rampa y aterrizaje en azoteas/calles
      this.orbitalAltitudeVel -= 18 * dt;
      this.orbitalRadius += this.orbitalAltitudeVel * dt;
      if (this.orbitalRadius < supportR) {
        if (this.orbitalAltitudeVel < -9) {
          this.emitBurst(this.playerPos, 0x7cfcff, 10, 7);
        }
        this.orbitalRadius = supportR;
        this.orbitalAltitudeVel = 0;
      }
    }

    // Pase final de seguridad contra muros tras ajustar altitud
    const finalWall = _v5;
    if (this.resolveOrbitalBuildingCollisions(this.orbitalUp, this.orbitalRadius, vehColRadius, layer, finalWall)) {
      totalHoverWall.add(finalWall);
      hoverHitWall = true;
    }

    if (hoverHitWall && totalHoverWall.lengthSq() > 0.0001) {
      totalHoverWall.normalize();
      const headOn = Math.max(0, -this.orbitalForward.dot(totalHoverWall));
      if (Math.abs(v.speed) > 9 && headOn > 0.28 && this.shipCollisionSfxCooldown <= 0) {
        this.shipCollisionSfxCooldown = 0.22;
        this.sound.playImpact();
        this.emitBurst(this.playerPos, 0xffb300, 14, 11);
      }
      if (headOn > 0.58 && v.speed > 14) {
        v.speed = -Math.min(10, v.speed * 0.32);
      } else {
        v.speed *= Math.max(0.24, 1 - headOn * 0.76);
      }
      this.orbitalForward.addScaledVector(totalHoverWall, headOn * 0.55).projectOnPlane(this.orbitalUp).normalize();
    }

    this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
    v.position.copy(this.playerPos);
    v.orbitalUp = this.orbitalUp.clone();
    v.orbitalForward = this.orbitalForward.clone();
    this.orientObjectOnSphere(v.mesh, v.position, this.orbitalUp, this.orbitalForward);

    // Suspensión reactiva + inclinación deportiva + cabeceo al subir/bajar
    if (v.chassisGroup) {
      const rollFactor = v.archetype.isBike ? 0.56 : 0.24;
      v.suspPitch = THREE.MathUtils.damp(
        v.suspPitch,
        -netThrottle * 0.08 - altInput * 0.16 - (boosting ? 0.06 : 0),
        8,
        dt,
      );
      v.suspRoll = THREE.MathUtils.damp(v.suspRoll, -steer * (v.speed / 32) * rollFactor, 8, dt);
      v.chassisGroup.rotation.x = v.suspPitch;
      v.chassisGroup.rotation.z = v.suspRoll;
      v.chassisGroup.position.y = v.archetype.isBike ? 0 : Math.sin(elapsed * 6) * 0.08;
    }
    if (v.archetype.isBike) {
      v.wheels.forEach((w) => (w.rotation.x += v.speed * dt * 2.1));
    }

    // Partículas de propulsores y derrape
    if (Math.abs(v.speed) > 5 || boosting || this.vehicleHoverAlt > 1.5) {
      const tail = _v1
        .copy(v.position)
        .addScaledVector(this.orbitalForward, -2.4)
        .addScaledVector(this.orbitalUp, 0.55);
      this.spawnParticle(
        tail.x,
        tail.y,
        tail.z,
        (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 2.5,
        boosting ? 0xff2e93 : drifting ? 0xffd54f : 0x00f0ff,
        0.38,
      );
    }

    const targetFov =
      this.settings.fov + (Math.abs(v.speed) / v.archetype.maxSpeed) * 14 + (boosting ? 8 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    this.updateOrbitalCamera(dt, v.archetype.isBike ? 8.6 : 11.4, v.archetype.isBike ? 1.85 : 2.2);
  }

  // Movimiento a pie mejorado: momentum tangencial fluido, aterrizaje FIRME en azoteas/vehículos, Jetpack, Dash y rig cel-shaded
  private updateOrbitalOnFoot(dt: number, elapsed: number, inp: ReturnType<InputManager['poll']>): void {
    const targetFov =
      this.dashActiveTimer > 0
        ? this.settings.fov + 13
        : this.jetpackActive
          ? this.settings.fov + 5
          : this.settings.fov;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    if (Math.abs(inp.camX) > 0.0001) {
      _quat.setFromAxisAngle(this.orbitalUp, -inp.camX);
      this.orbitalForward.applyQuaternion(_quat).projectOnPlane(this.orbitalUp).normalize();
    }

    const layer = this.orbitalLayer === 'subcity' ? 'subcity' : 'surface';
    const baseR = layer === 'subcity' ? this.orbitalWorld.sublevelRadius : this.orbitalWorld.planetRadius;
    const prevSupportR = this.getOrbitalSupportRadius(this.orbitalUp, this.orbitalRadius, layer);
    const wasOnStructure = prevSupportR > baseR + 0.5 && this.orbitalRadius <= prevSupportR + 0.7;
    const hasTurbo = this.ownedItems.includes('upg_turbo');

    const right = _v1.crossVectors(this.orbitalForward, this.orbitalUp).normalize();
    const moveVec = _v2
      .set(0, 0, 0)
      .addScaledVector(this.orbitalForward, inp.moveY)
      .addScaledVector(right, inp.moveX);

    // Dash Aéreo / Cibernético ([V] o Clic Derecho o RB)
    if (inp.dashPressed && this.dashCooldown <= 0) {
      this.dashCooldown = hasTurbo ? 0.95 : 1.35;
      this.dashActiveTimer = 0.24;
      if (moveVec.lengthSq() > 0.01) this.dashDir.copy(moveVec).normalize();
      else this.dashDir.copy(this.orbitalForward);
      this.orbitalAltitudeVel = Math.max(this.orbitalAltitudeVel, 4.8);
      this.sound.playDash();
      this.emitBurst(this.playerPos, 0x00f0ff, 16, 12);
    }

    const moveInputMag = Math.min(1, moveVec.length());
    const maxWalkSpeed = inp.sprintHeld ? (hasTurbo ? 23 : 19.5) : 11.4;

    if (this.dashActiveTimer > 0) {
      this.dashActiveTimer -= dt;
      const dashArc = (52 * dt) / this.orbitalRadius;
      const rotAxis = _v3.crossVectors(this.orbitalUp, this.dashDir).normalize();
      _quat.setFromAxisAngle(rotAxis, dashArc);
      this.orbitalUp.applyQuaternion(_quat).normalize();
      this.orbitalForward.applyQuaternion(_quat).projectOnPlane(this.orbitalUp).normalize();
      this.dashDir.projectOnPlane(this.orbitalUp).normalize();
      this.orbitalMoveVel.copy(this.dashDir).multiplyScalar(18);
      this.spawnParticle(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        0x00f0ff,
        0.26,
      );
    } else {
      // Aceleración y frenado tangencial suave (al soltar el stick se queda 100% quieta sobre cualquier estructura)
      this.orbitalMoveVel.projectOnPlane(this.orbitalUp);
      if (moveInputMag > 0.05) {
        moveVec.normalize().multiplyScalar(maxWalkSpeed * moveInputMag);
        this.orbitalMoveVel.lerp(moveVec, 1 - Math.exp(-13 * dt));
      } else {
        this.orbitalMoveVel.multiplyScalar(Math.exp(-15 * dt));
        if (this.orbitalMoveVel.lengthSq() < 0.04) this.orbitalMoveVel.set(0, 0, 0);
      }
      const curSpeed = this.orbitalMoveVel.length();
      if (curSpeed > 0.08) {
        const moveDir = _v4.copy(this.orbitalMoveVel).divideScalar(curSpeed);
        const arcAngle = (curSpeed * dt) / this.orbitalRadius;
        const rotAxis = _v3.crossVectors(this.orbitalUp, moveDir).normalize();
        _quat.setFromAxisAngle(rotAxis, arcAngle);
        this.orbitalUp.applyQuaternion(_quat).normalize();
        this.orbitalForward.applyQuaternion(_quat).projectOnPlane(this.orbitalUp).normalize();
        this.orbitalMoveVel.applyQuaternion(_quat).projectOnPlane(this.orbitalUp);
      }
    }

    // Recalcular soporte tras movimiento horizontal para fijar pies sobre azoteas y techos sin rebotes
    const supportR = this.getOrbitalSupportRadius(this.orbitalUp, this.orbitalRadius, layer);
    if (
      wasOnStructure &&
      supportR > baseR + 0.5 &&
      Math.abs(this.orbitalRadius - supportR) < 0.9 &&
      this.orbitalAltitudeVel <= 0 &&
      !inp.jumpPressed
    ) {
      this.orbitalRadius = supportR;
      this.orbitalAltitudeVel = 0;
    }

    const shaft = this.findNearestForceFieldShaft(0.06);
    const onGround = this.orbitalRadius <= supportR + 0.35;
    if (shaft && (inp.jumpHeld || inp.descendHeld)) {
      const climbSpeed = 38;
      if (inp.jumpHeld) this.orbitalRadius += climbSpeed * dt;
      if (inp.descendHeld) this.orbitalRadius -= climbSpeed * dt;
      this.orbitalAltitudeVel = 0;

      this.spawnParticle(
        this.playerPos.x + (Math.random() - 0.5) * 1.4,
        this.playerPos.y + (Math.random() - 0.5) * 1.4,
        this.playerPos.z + (Math.random() - 0.5) * 1.4,
        0,
        0,
        0,
        0x00f0ff,
        0.35,
      );

      if (this.orbitalRadius >= this.orbitalWorld.planetRadius) {
        this.orbitalRadius = this.orbitalWorld.planetRadius;
        if (this.orbitalLayer !== 'surface') {
          this.orbitalLayer = 'surface';
          this.showToast('Campo de fuerza: Superficie de Ciudad Orbital', 2.5);
        }
      } else if (this.orbitalRadius <= this.orbitalWorld.coreRadius + 6) {
        this.orbitalLayer = 'core';
        this.coreVelocity.set(0, 0, 0);
        this.showToast('¡Entraste al Núcleo en Gravedad Cero!', 3.2);
      } else if (this.orbitalRadius < this.orbitalWorld.planetRadius - 14) {
        this.orbitalLayer = 'subcity';
      }
    } else {
      if (inp.jumpPressed && onGround) {
        this.orbitalAltitudeVel = 14.2;
      } else if (inp.jumpHeld && !onGround && this.jetpackFuel > 3) {
        this.jetpackActive = true;
        this.jetpackFuel = Math.max(0, this.jetpackFuel - (hasTurbo ? 24 : 34) * dt);
        this.orbitalAltitudeVel = Math.min(24, this.orbitalAltitudeVel + 46 * dt);
        this.spawnParticle(
          this.playerPos.x,
          this.playerPos.y,
          this.playerPos.z,
          -this.orbitalUp.x * 7 + (Math.random() - 0.5) * 2.5,
          -this.orbitalUp.y * 7 + (Math.random() - 0.5) * 2.5,
          -this.orbitalUp.z * 7 + (Math.random() - 0.5) * 2.5,
          0x00f0ff,
          0.32,
        );
      } else if (!onGround || this.orbitalAltitudeVel > 0) {
        this.orbitalAltitudeVel -= 20 * dt;
      } else {
        this.orbitalAltitudeVel = 0;
      }

      this.orbitalRadius += this.orbitalAltitudeVel * dt;
      const maxHoverR = layer === 'subcity' ? this.orbitalWorld.planetRadius - 16 : baseR + 105;
      if (this.orbitalRadius > maxHoverR) {
        this.orbitalRadius = maxHoverR;
        this.orbitalAltitudeVel = Math.min(0, this.orbitalAltitudeVel);
      }
      const nextSupportR = this.getOrbitalSupportRadius(this.orbitalUp, this.orbitalRadius, layer);
      if (this.orbitalRadius <= nextSupportR) {
        if (this.orbitalAltitudeVel < -9) {
          this.playerLandSquash = 1.0;
          this.emitBurst(this.playerPos, 0x7cfcff, 8, 6);
        }
        this.orbitalRadius = nextSupportR;
        this.orbitalAltitudeVel = 0;
      }
      const landedNow = this.orbitalRadius <= nextSupportR + 0.35;
      if (landedNow || !this.jetpackActive) {
        const recharge = landedNow ? (hasTurbo ? 48 : 34) : 7;
        this.jetpackFuel = Math.min(100, this.jetpackFuel + recharge * dt);
      }
    }

    // Mostrar llamas del Jetpack cuando está activo o durante Dash
    if (this.playerRig.jetpackFlames) {
      const showFlame = this.jetpackActive || this.dashActiveTimer > 0;
      for (const fl of this.playerRig.jetpackFlames) {
        fl.visible = showFlame;
        if (showFlame) fl.scale.y = 0.8 + Math.random() * 0.6;
      }
    }

    // Colisión lateral con radio 0.65 (< margen de azotea 0.95) para nunca ser expulsado de un techo
    const pushWall = _v4;
    if (this.resolveOrbitalBuildingCollisions(this.orbitalUp, this.orbitalRadius, 0.65, layer, pushWall)) {
      const intoWall = this.orbitalMoveVel.dot(pushWall);
      if (intoWall < 0) this.orbitalMoveVel.addScaledVector(pushWall, -intoWall);
    }
    this.orbitalForward.projectOnPlane(this.orbitalUp).normalize();
    this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
    this.orientObjectOnSphere(this.playerRig.group, this.playerPos, this.orbitalUp, this.orbitalForward);

    // Animación articulada completa (rodillas, codos, cadera, columna, apuntado, cabello y abrigo)
    const speedRatio = Math.min(1.1, this.orbitalMoveVel.length() / 11.4);
    const finalSupportR = this.getOrbitalSupportRadius(this.orbitalUp, this.orbitalRadius, layer);
    this.animateHeroRig(
      dt,
      elapsed,
      speedRatio,
      inp.sprintHeld,
      this.orbitalRadius > finalSupportR + 0.55,
      this.jetpackActive,
      this.dashActiveTimer > 0,
      this.orbitalAltitudeVel,
    );

    this.updateOrbitalCamera(dt, 7.6, 1.72);
  }

  // Física de Gravedad Cero dentro del Núcleo central habitable (R < coreRadius)
  private updateOrbitalCoreZeroG(dt: number, inp: ReturnType<InputManager['poll']>): void {
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();

    const thrust = inp.sprintHeld ? 38 : 22;
    this.coreVelocity.addScaledVector(camFwd, inp.moveY * thrust * dt);
    this.coreVelocity.addScaledVector(camRight, inp.moveX * thrust * dt);
    if (inp.jumpHeld) this.coreVelocity.y += thrust * dt;
    if (inp.descendHeld) this.coreVelocity.y -= thrust * dt;
    this.coreVelocity.multiplyScalar(Math.exp(-2.0 * dt));

    this.playerPos.addScaledVector(this.coreVelocity, dt);

    // Flotación suave del cabello y abrigo en Gravedad Cero
    if (this.playerRig.hairLeft && this.playerRig.hairRight) {
      this.playerRig.hairLeft.rotation.x = THREE.MathUtils.damp(this.playerRig.hairLeft.rotation.x, 0.85, 5, dt);
      this.playerRig.hairRight.rotation.x = THREE.MathUtils.damp(this.playerRig.hairRight.rotation.x, 0.85, 5, dt);
    }

    // Evitar penetrar el reactor central o salir sin pozo
    const dist = this.playerPos.length();
    const maxCoreDist = this.orbitalWorld.coreRadius - 4;
    if (dist < 15) this.playerPos.normalize().multiplyScalar(15);
    if (dist > maxCoreDist) {
      const shaft = this.findNearestForceFieldShaft(0.11);
      if (shaft) {
        this.orbitalLayer = 'subcity';
        this.orbitalUp.copy(this.playerPos).normalize();
        this.orbitalRadius = this.orbitalWorld.sublevelRadius;
        this.playerPos.copy(this.orbitalUp).multiplyScalar(this.orbitalRadius);
        this.showToast('Saliste del Núcleo hacia la Bóveda de Sub-ciudad.', 3);
        return;
      } else {
        this.playerPos.normalize().multiplyScalar(maxCoreDist);
      }
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.camYaw;

    // Cámara flotante 3D en el Núcleo
    const distCam = this.cameraMode === 'first' ? 0.1 : 7.5;
    if (this.cameraMode === 'first') {
      this.playerRig.group.visible = false;
      this.camera.position.copy(this.playerPos).add(new THREE.Vector3(0, 1.5, 0));
      const lookDir = _v1.set(
        Math.sin(this.camYaw) * Math.cos(this.camPitch),
        -Math.sin(this.camPitch),
        Math.cos(this.camYaw) * Math.cos(this.camPitch),
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(
        this.camera.position.x + lookDir.x * 15,
        this.camera.position.y + lookDir.y * 15,
        this.camera.position.z + lookDir.z * 15,
      );
    } else {
      this.playerRig.group.visible = true;
      const desired = _v1.set(
        this.playerPos.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * distCam,
        this.playerPos.y + Math.sin(this.camPitch) * distCam + 1.8,
        this.playerPos.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * distCam,
      );
      const alpha = 1 - Math.exp(-9 * dt);
      this.camCurrentPos.lerp(desired, alpha);
      this.camCurrentLook.lerp(this.playerPos, alpha);
      this.camera.position.copy(this.camCurrentPos);
      this.camera.up.lerp(_up, alpha).normalize();
      this.camera.lookAt(this.camCurrentLook);
    }
  }

  private updateOrbitalCamera(dt: number, dist: number, eyeHeight: number): void {
    const rightVec = _v1.crossVectors(this.orbitalForward, this.orbitalUp).normalize();
    if (this.cameraMode === 'first') {
      this.playerRig.group.visible = false;
      const eye = _v2.copy(this.playerPos).addScaledVector(this.orbitalUp, eyeHeight);
      const pitchedFwd = _v3
        .copy(this.orbitalForward)
        .applyAxisAngle(rightVec, -this.camPitch)
        .normalize();
      this.camera.position.copy(eye);
      this.camera.up.copy(this.orbitalUp);
      this.camera.lookAt(eye.x + pitchedFwd.x * 16, eye.y + pitchedFwd.y * 16, eye.z + pitchedFwd.z * 16);
      return;
    }

    if (!this.activeVehicle) this.playerRig.group.visible = true;
    const pitchOffset = Math.sin(this.camPitch) * dist + 2.8;
    const backOffset = Math.cos(this.camPitch) * dist;
    const desiredPos = _v2
      .copy(this.playerPos)
      .addScaledVector(this.orbitalUp, Math.max(1.8, pitchOffset))
      .addScaledVector(this.orbitalForward, -backOffset);
    const lookAtPos = _v3.copy(this.playerPos).addScaledVector(this.orbitalUp, 1.8);

    const alpha = 1 - Math.exp(-10 * dt);
    this.camCurrentPos.lerp(desiredPos, alpha);
    this.camCurrentLook.lerp(lookAtPos, alpha);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.up.lerp(this.orbitalUp, alpha).normalize();
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateOrbitalInteractPrompt(): void {
    if (this.activeVehicle) {
      this.interactPrompt = this.activeVehicle.archetype.isShip
        ? '[F] Aterrizar y salir del Caza Orbital'
        : `[F] Bajar de ${this.activeVehicle.archetype.name}`;
      return;
    }
    for (const biz of this.orbitalWorld.interiors) {
      if (biz.layer === this.orbitalLayer && this.playerPos.distanceTo(biz.doorPosition) < 6.4) {
        this.interactPrompt = `[F] Entrar a ${biz.name}`;
        return;
      }
    }
    for (const term of this.orbitalWorld.loreTerminals) {
      if (this.playerPos.distanceTo(term.position) < 5.2) {
        this.interactPrompt = `[F] Leer terminal de Lore: ${term.title}`;
        return;
      }
    }
    const returnPos = _v1
      .copy(this.orbitalWorld.returnBeaconNormal)
      .multiplyScalar(this.orbitalWorld.planetRadius);
    if (this.orbitalLayer === 'surface' && this.playerPos.distanceTo(returnPos) < 7.5) {
      this.interactPrompt = '[F] Viajar a Sonora 1958';
      return;
    }
    const shaft = this.findNearestForceFieldShaft(0.085);
    if (shaft) {
      if (this.orbitalLayer === 'surface') {
        this.interactPrompt = '[F] o [Ctrl] Descender a Sub-ciudad por el campo de fuerza';
      } else if (this.orbitalLayer === 'subcity') {
        this.interactPrompt = '[Espacio] Subir a Superficie · [F] o [Ctrl] Bajar al Núcleo 0-G';
      } else {
        this.interactPrompt = '[F] Regresar a la Superficie por el campo de fuerza';
      }
      return;
    }
    for (const v of this.vehicles) {
      if (v.world === 'orbital' && this.playerPos.distanceTo(v.position) < 7.6) {
        this.interactPrompt = `[F] Abordar ${v.archetype.name}`;
        return;
      }
    }
    for (const tc of this.orbitalTraffic) {
      if (this.playerPos.distanceTo(tc.position) < 8.2) {
        const archName = VEHICLE_ARCHETYPES[tc.archetypeId]?.name ?? 'Vehículo Cyber707';
        this.interactPrompt = `[F] Subir a ${archName} (tráfico)`;
        return;
      }
    }
    this.interactPrompt = null;
  }

  private damagePlayer(amount: number): void {
    this.lastDamageElapsed = this.clock.getElapsedTime();
    this.playerHealth = Math.max(0, this.playerHealth - amount);
    if (this.playerHealth <= 0) {
      this.playerHealth = this.playerMaxHealth;
      this.wantedStars = 0;
      this.wantedHeat = 0;
      this.wantedEvading = false;
      this.clearDroneProjectiles();
      if (this.waveActive) {
        this.bestWave = Math.max(this.bestWave, Math.max(0, this.waveNumber - 1));
        this.stopWaveMode(false);
      }
      for (let i = this.drones.length - 1; i >= 0; i--) {
        if (!this.drones[i].isRogue) {
          this.removeDroneEntity(this.drones[i]);
          this.drones.splice(i, 1);
        }
      }
      const fine = Math.min(250, Math.round(this.money * 0.15));
      this.money = Math.max(0, this.money - fine);
      if (this.activeVehicle) this.exitVehicle();
      if (this.worldMode === 'sonora') this.playerPos.set(-148, 0, 16);
      else this.placePlayerInOrbitalSpawn();
      this.showToast(`Detenido — Multa de $${fine} MXN.`, 4);
    }
  }

  private updateBusinessIncome(dt: number): void {
    let total = 0;
    const allBiz = [...ORBITAL_SHOP_ITEMS, ...SHOP_ITEMS];
    for (const item of allBiz) {
      if (item.type === 'business' && item.incomePerTick && this.ownedItems.includes(item.id)) {
        total += item.incomePerTick;
      }
    }
    if (total <= 0) return;
    this.incomeTimer += dt;
    if (this.incomeTimer >= 20) {
      this.incomeTimer = 0;
      this.money += total;
      this.sound.playCashRegister();
      this.showToast(`Ingresos de tus negocios: +$${total} MXN`, 3);
    }
  }

  private updateWaypointMesh(): void {
    if (!this.missionState.targetPos) {
      this.waypointMesh.visible = false;
      return;
    }
    this.waypointMesh.visible = true;
    this.waypointMesh.position.copy(this.missionState.targetPos);
    if (this.worldMode === 'orbital' && this.missionState.targetPos.lengthSq() > 1) {
      const normal = _v1.copy(this.missionState.targetPos).normalize();
      this.waypointMesh.quaternion.setFromUnitVectors(_up, normal);
    } else {
      this.waypointMesh.quaternion.identity();
    }
  }

  private updateMission(dt: number, elapsed: number): void {
    if (!this.missionState.activeMissionId) return;
    const def = MISSIONS.find((m) => m.id === this.missionState.activeMissionId);
    if (!def) return;

    this.missionState.timeRemaining -= dt;
    if (this.missionState.timeRemaining <= 0) {
      this.cancelMission(`Tiempo agotado en "${def.title}".`);
      return;
    }
    if (this.waypointMesh.visible) {
      this.waypointMesh.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.09);
    }

    const advanceWaypoints = (
      pts: THREE.Vector3[],
      hitDist: number,
      labelFn: (nextIdx: number) => string,
      onStep?: (completedIdx: number) => void,
    ) => {
      if (!this.missionState.targetPos) return;
      if (this.playerPos.distanceTo(this.missionState.targetPos) < hitDist) {
        const doneIdx = this.missionState.stageIndex;
        this.missionState.stageIndex++;
        onStep?.(doneIdx);
        if (this.missionState.stageIndex >= pts.length) {
          this.completeMission(def);
        } else {
          this.missionState.targetPos = pts[this.missionState.stageIndex].clone();
          this.missionState.objectiveText = labelFn(this.missionState.stageIndex);
          this.updateWaypointMesh();
          this.sound.playCashRegister();
          this.emitBurst(this.playerPos, 0x00f0ff, 18, 12);
        }
      }
    };

    if (this.hackEmpFlashSec > 0) this.hackEmpFlashSec = Math.max(0, this.hackEmpFlashSec - dt);
    if (this.courierTimeBonusFlashSec > 0) {
      this.courierTimeBonusFlashSec = Math.max(0, this.courierTimeBonusFlashSec - dt);
    }

    // 1. Contratos de PIRATEO (Domo 3D + Defensa de drones + Secuencia [1-4] + Pulso EMP)
    if (this.hackActive) {
      const node = this.hackNodes[this.missionState.stageIndex];
      if (!node) {
        this.completeMission(def);
        return;
      }
      this.hackDomeMesh.visible = true;
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.028;
      this.hackDomeMesh.scale.setScalar(pulse);
      if (this.hackDomeMesh.children[2]) {
        this.hackDomeMesh.children[2].rotation.z = elapsed * 1.6;
      }

      const dist = this.playerPos.distanceTo(node.position);
      this.hackDistanceM = Math.round(dist);
      this.hackInZone = dist <= 16.5;

      if (this.hackInZone) {
        this.hackProgress = Math.min(100, this.hackProgress + 11.5 * dt);
        this.hackDroneTimer -= dt;
        const activeHackDrones = this.drones.filter((d) => d.isRogue).length;
        if (this.hackDroneTimer <= 0 && activeHackDrones < 4) {
          this.hackDroneTimer = 5.4;
          const angle = Math.random() * Math.PI * 2;
          const right = _v1.crossVectors(node.normal, _up);
          if (right.lengthSq() < 0.01) right.set(1, 0, 0);
          right.normalize();
          const fwd = _v2.crossVectors(right, node.normal).normalize();
          const spawnPos = node.position
            .clone()
            .addScaledVector(right, Math.cos(angle) * 28)
            .addScaledVector(fwd, Math.sin(angle) * 28)
            .addScaledVector(node.normal, 18);
          const role: DroneRole = Math.random() < 0.35 ? 'interceptor' : 'scout';
          this.drones.push(
            spawnOrbitalDrone(
              this.scene,
              spawnPos,
              true,
              `hack_drone_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              false,
              role,
              false,
            ),
          );
        }
        this.missionState.objectiveText = `Pirateando ${node.nodeName} (${Math.round(this.hackProgress)}%) — Teclea [${this.hackSequence[this.hackStepIndex]}] para EMP`;
      } else {
        this.hackProgress = Math.max(0, this.hackProgress - 2.2 * dt);
        this.missionState.objectiveText = `Entra al domo en ${node.sectorName} (${this.hackDistanceM} m) para extraer datos.`;
      }

      if (this.hackProgress >= 100) {
        this.missionState.stageIndex++;
        this.hackProgress = 0;
        this.hackStepIndex = 0;
        this.hackSequence = this.generateHackSequence();
        this.sound.playCashRegister();
        this.emitBurst(node.position, 0x00f0ff, 28, 16);
        if (this.missionState.stageIndex >= this.hackNodes.length) {
          this.completeMission(def);
        } else {
          const nextNode = this.hackNodes[this.missionState.stageIndex];
          this.missionState.targetPos = nextNode.position.clone();
          this.missionState.objectiveText = `Nodo extraído. Dirígete a ${nextNode.nodeName} (${nextNode.sectorName}).`;
          this.positionHackDomeOnCurrentNode();
          this.updateWaypointMesh();
          this.showToast(`¡Nodo ${this.missionState.stageIndex}/${this.hackNodes.length} pirateado!`, 2.6);
        }
      }
      return;
    }

    // 2. Contratos de ENTREGA EXPRESS (Callejones en Aerodeslizador + Aros Aéreos en Caza Orbital)
    if (this.courierActive && this.courierWaypoints.length > 0) {
      const hitDist = this.courierMode === 'aerial' ? 18.5 : 14.5;
      advanceWaypoints(
        this.courierWaypoints,
        hitDist,
        (i) => {
          const b = getBiomeAtDirection(this.courierWaypoints[i].clone().normalize());
          return this.courierMode === 'aerial'
            ? `Entrega Aérea ${i + 1} / ${this.courierWaypoints.length}: Aro turbo en ${b.name}`
            : `Entrega Express ${i + 1} / ${this.courierWaypoints.length}: Callejón en ${b.name}`;
        },
        () => {
          const speedKmh = this.activeVehicle ? Math.abs(this.activeVehicle.speed) * 3.8 : 0;
          const fastThreshold = this.courierMode === 'aerial' ? 125 : 88;
          if (speedKmh >= fastThreshold) {
            this.courierStreak++;
          } else {
            this.courierStreak = Math.max(0, this.courierStreak - 1);
          }
          const mult = Math.min(3.0, 1 + this.courierStreak * 0.35);
          const stepBonus = Math.round((this.courierMode === 'aerial' ? 170 : 140) * mult);
          this.courierBonusMoney += stepBonus;
          this.missionState.timeRemaining += 6;
          this.courierTimeBonusFlashSec = 1.65;

          // Impulso turbo automático al atravesar aros aéreos en Caza Orbital
          if (this.courierMode === 'aerial' && this.activeVehicle) {
            this.activeVehicle.boostEnergy = 100;
            this.activeVehicle.speed = Math.min(
              this.activeVehicle.archetype.maxSpeed * 1.4,
              this.activeVehicle.speed + 24,
            );
          }
          this.showToast(`¡+6s · x${mult.toFixed(1)} · +$${stepBonus} bono velocidad!`, 1.9);
        },
      );
      return;
    }

    if (def.id === 'orbital_rogue_drones') {
      const rogues = this.drones.filter((d) => d.isRogue);
      if (rogues.length === 0) {
        this.completeMission(def);
      } else {
        let nearest = rogues[0];
        let bestDist = nearest.position.distanceTo(this.playerPos);
        for (const r of rogues) {
          const dd = r.position.distanceTo(this.playerPos);
          if (dd < bestDist) {
            bestDist = dd;
            nearest = r;
          }
        }
        this.missionState.targetPos = nearest.position.clone();
        this.updateWaypointMesh();
        this.missionState.objectiveText = `Elimina los Drones Rebeldes restantes (${rogues.length} / 5).`;
      }
    } else if (def.id === 'orbital_convoy_heist' && this.convoyVehicleId) {
      const convoy = this.vehicles.find((v) => v.id === this.convoyVehicleId);
      if (!convoy || convoy.hp <= 0) {
        if (convoy) {
          this.sound.playExplosion();
          this.emitBurst(convoy.position, 0xff6b2b, 38, 22);
        }
        this.convoyVehicleId = null;
        this.completeMission(def);
      } else {
        this.missionState.targetPos = convoy.position.clone();
        this.updateWaypointMesh();
        const pct = Math.max(0, Math.round((convoy.hp / convoy.maxHp) * 100));
        this.missionState.objectiveText = `Destruye el Blindado del Sindicato (Blindaje: ${pct}%).`;
      }
    } else if (def.id === 'orbital_smuggle_cryo') {
      const pts = getOrbitalSmuggleCryoWaypoints();
      advanceWaypoints(
        pts,
        15,
        (i) =>
          i === 1
            ? '¡Alerta policial! Llega al Pozo de Centro de Neón y desciende con [F] o [Ctrl].'
            : 'Entrega la cápsula criogénica en el Mercado Negro de Sub-ciudad.',
        (doneIdx) => {
          if (doneIdx === 0) {
            this.addWantedHeat(2.2, '¡Contrabando detectado! Drones en persecución');
          }
        },
      );
    } else if (def.id === 'orbital_ghost_signal') {
      const pts = getOrbitalGhostSignalWaypoints();
      advanceWaypoints(
        pts,
        15,
        (i) =>
          i === 1
            ? 'Hackea el Repetidor 2 / 3 en Jardines Elevados.'
            : i === 2
              ? 'Hackea el Repetidor 3 / 3 en Centro de Neón junto al Pozo.'
              : '¡Baja por el Pozo hasta la Plaza Central del Núcleo 0-G para borrar el rastro!',
        (doneIdx) => {
          if (doneIdx <= 2) {
            this.addWantedHeat(1.1, '¡Intrusión en red corporativa!');
          }
        },
      );
    } else if (def.id === 'orbital_race_surface') {
      const pts = getOrbitalSurfaceRaceWaypoints();
      advanceWaypoints(pts, 13.5, (i) => {
        const b = getBiomeAtDirection(pts[i].clone().normalize());
        return `Fase 1 (Autos): Aro ${i + 1} / ${pts.length} — ${b.name}`;
      });
    } else if (def.id === 'orbital_race_exterior') {
      const pts = getOrbitalExteriorShipWaypoints();
      advanceWaypoints(pts, 17, (i) => {
        const b = getBiomeAtDirection(pts[i].clone().normalize());
        return `Fase 2 (Naves): Aro aéreo ${i + 1} / ${pts.length} — ${b.name}`;
      });
    } else if (def.id === 'orbital_race_core') {
      const pts = getOrbitalCoreRaceWaypoints();
      advanceWaypoints(pts, 15, (i) => `Fase 3 (Núcleo): Tramo ${i + 1} / ${pts.length} hacia el centro 0-G`);
    } else if (def.id === 'orbital_beacons') {
      const pts = getOrbitalBeaconWaypoints();
      advanceWaypoints(pts, 12, (i) => {
        const b = getBiomeAtDirection(pts[i].clone().normalize());
        return `Baliza ${i + 1} / ${pts.length}: ${b.name}`;
      });
    } else if (def.id === 'delivery_kino') {
      advanceWaypoints(DELIVERY_WAYPOINTS, 9.5, () => 'Lleva la carga a Cine Sonora (Hermosillo).');
    } else if (def.id === 'race_desert58') {
      advanceWaypoints(RACE_WAYPOINTS, 11.5, (i) => `Carrera 58: Punto de control ${i + 1} / ${RACE_WAYPOINTS.length}`);
    } else if (def.id === 'pursuit_corridor' && this.missionState.targetVehicleId) {
      const target = this.vehicles.find((v) => v.id === this.missionState.targetVehicleId);
      if (!target || target.hp <= 0) {
        this.completeMission(def);
      } else {
        this.missionState.targetPos = target.position.clone();
        this.updateWaypointMesh();
        this.missionState.objectiveText = `Detén al contrabandista (Integridad: ${Math.max(0, Math.round(target.hp))}%)`;
      }
    }
  }

  private completeMission(def: (typeof MISSIONS)[number]): void {
    const extraBonus = this.courierActive ? this.courierBonusMoney : 0;
    const totalPay = def.reward + extraBonus;
    this.money += totalPay;
    if (!this.missionState.completedIds.includes(def.id)) {
      this.missionState.completedIds.push(def.id);
    }
    this.missionState.activeMissionId = null;
    this.missionState.targetPos = null;
    this.missionState.objectiveText = '';
    this.convoyVehicleId = null;
    this.hackActive = false;
    this.hackNodes = [];
    this.hackProgress = 0;
    this.hackDomeMesh.visible = false;
    this.courierActive = false;
    this.courierWaypoints = [];
    this.courierStreak = 0;
    this.courierBonusMoney = 0;
    this.waypointMesh.visible = false;
    this.cleanupMissionVehicles();
    this.sound.playCashRegister();
    this.showToast(
      extraBonus > 0
        ? `¡Completada: ${def.title}! +$${totalPay} MXN (incl. +$${extraBonus} velocidad)`
        : `¡Completada: ${def.title}! +$${totalPay} MXN`,
      4.5,
    );
    this.emitHud();
  }

  private drawMinimap(): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.worldMode === 'sonora') {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(0, 0, w, h);
      const scale = 0.42;
      const toMap = (wx: number, wz: number): [number, number] => [
        w / 2 + (wx - this.playerPos.x) * scale,
        h / 2 + (wz - this.playerPos.z) * scale,
      ];
      const [seaX] = toMap(-192, 0);
      if (seaX > 0) {
        ctx.fillStyle = '#4e8ea1';
        ctx.fillRect(0, 0, Math.min(w, seaX), h);
      }
      ctx.strokeStyle = '#4c463d';
      ctx.lineWidth = 5;
      const seg = (x1: number, z1: number, x2: number, z2: number) => {
        const [a, b] = toMap(x1, z1);
        const [c, d] = toMap(x2, z2);
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(c, d);
        ctx.stroke();
      };
      seg(-170, 0, 315, 0);
      seg(-158, -105, -158, 105);
      seg(35, -115, 35, 115);
      seg(100, -115, 100, 115);
      seg(225, -130, 225, 130);
      seg(290, -130, 290, 130);

      if (this.missionState.targetPos) {
        const [tx, ty] = toMap(this.missionState.targetPos.x, this.missionState.targetPos.z);
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(Math.max(8, Math.min(w - 8, tx)), Math.max(8, Math.min(h - 8, ty)), 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-this.playerYaw + Math.PI);
      ctx.fillStyle = '#a9261e';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Radar esférico Cyber707 mostrando pozos de campo de fuerza, terminales de lore, vehículos y objetivo
      ctx.fillStyle = '#120f1c';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) * 0.43;

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      const right = _v1.crossVectors(this.orbitalForward, this.orbitalUp).normalize();
      const plotDir = (worldDir: THREE.Vector3, color: string, size: number) => {
        const xProj = worldDir.dot(right);
        const yProj = worldDir.dot(this.orbitalForward);
        const rx = cx + xProj * rad * 0.92;
        const ry = cy - yProj * rad * 0.92;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(rx, ry, size, 0, Math.PI * 2);
        ctx.fill();
      };

      for (const s of this.orbitalWorld.forceFieldShafts) plotDir(s.normal, '#ff2e93', 4);
      for (const biz of this.orbitalWorld.interiors) {
        if (biz.layer === this.orbitalLayer) plotDir(biz.doorNormal, '#ff9f1c', 4.2);
      }
      for (const t of this.orbitalWorld.loreTerminals) {
        if (t.layer === 'surface') plotDir(t.normal, '#7cfcff', 2.4);
      }
      for (const v of this.vehicles) {
        if (v.world === 'orbital' && v !== this.activeVehicle && v.orbitalUp) {
          const col =
            v.driver === 'target' ? '#ff3b5c' : v.archetype.isShip ? '#ffd54f' : '#a8ff8f';
          plotDir(v.orbitalUp, col, v.driver === 'target' ? 4.5 : 3.0);
        }
      }
      for (const d of this.drones) {
        if (d.position.lengthSq() > 1) {
          plotDir(_v2.copy(d.position).normalize(), d.isRogue ? '#ff9f1c' : '#ff2244', 3.4);
        }
      }
      if (this.missionState.targetPos && this.missionState.targetPos.lengthSq() > 1) {
        plotDir(this.missionState.targetPos.clone().normalize(), '#ffd86b', 5.5);
      }

      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6.5);
      ctx.lineTo(cx + 4.5, cy + 5);
      ctx.lineTo(cx - 4.5, cy + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  private emitHud(gamepadConnected = false, gamepadName = ''): void {
    const isOrbital = this.worldMode === 'orbital';
    let zoneName = '';
    let sectorId = 'sonora';
    let sectorAccent = '#a9261e';
    let sublevelLabel = 'Sonora, 1958';

    if (!isOrbital) {
      zoneName = getSonoraZoneName(this.playerPos.x, this.playerPos.z);
    } else if (this.activeInterior) {
      zoneName = this.activeInterior.name;
      sectorId = 'neon';
      sectorAccent = `#${this.activeInterior.accentHex.toString(16).padStart(6, '0')}`;
      sublevelLabel = `Interior · ${this.activeInterior.sectorName}`;
    } else if (this.orbitalLayer === 'core') {
      zoneName = 'El Núcleo (Gravedad Cero)';
      sectorId = 'core';
      sectorAccent = '#00f0ff';
      sublevelLabel = 'Capa 3 · Núcleo 0-G';
    } else if (this.orbitalLayer === 'subcity') {
      const b = getBiomeAtDirection(this.orbitalUp);
      zoneName = `Bóveda Sub-ciudad (${b.name})`;
      sectorId = 'undercity';
      sectorAccent = '#b388ff';
      sublevelLabel = 'Capa 2 · Sub-ciudad';
    } else {
      const b = getBiomeAtDirection(this.orbitalUp);
      zoneName = b.name;
      sectorId = b.id;
      sectorAccent = b.neon;
      sublevelLabel = 'Capa 1 · Superficie Orbital';
    }

    const activeMissionDef = this.missionState.activeMissionId
      ? MISSIONS.find((m) => m.id === this.missionState.activeMissionId)
      : null;

    const waveDrones = this.drones.filter((d) => d.fromWave);
    const waveState: WaveHudState = {
      active: this.waveActive,
      waveNumber: this.waveNumber,
      dronesRemaining: waveDrones.length,
      dronesTotal: this.waveTotalDrones,
      intermissionSec: Math.ceil(this.waveIntermissionTimer),
      bossAlive: waveDrones.some((d) => d.role === 'enforcer'),
      dodgeStreak: this.waveDodgeStreak,
      bestWave: this.bestWave,
      sectorName: this.waveSectorName,
    };

    const controlsHint = this.activeVehicle
      ? gamepadConnected
        ? 'RT Acelerar · LT Frenar · Palanca Izq girar/altura · RB Disparar · X Turbo'
        : 'W/RT Acelerar · S/LT Frenar · A/D Girar · Espacio/Ctrl Altura · Clic Disparar'
      : isOrbital
        ? gamepadConnected
          ? 'Stick Izq mover · A Saltar/Jetpack · RB Dash · RT Disparar · [G] Oleadas'
          : 'WASD Mover · Espacio Jetpack · V/Clic Der Dash · Clic Izq Disparar · G Oleadas'
        : 'WASD Mover · Espacio Saltar · F Abordar vehículo · Clic Izq Disparar';

    const currentHackNode = this.hackNodes[this.missionState.stageIndex];
    const hackState: HackHudState = {
      active: this.hackActive,
      nodeName: currentHackNode?.nodeName ?? '',
      sectorName: currentHackNode?.sectorName ?? '',
      nodeIndex: this.missionState.stageIndex + 1,
      nodeTotal: this.hackNodes.length,
      progress: Math.round(this.hackProgress),
      inZone: this.hackInZone,
      distanceM: this.hackDistanceM,
      sequence: [...this.hackSequence],
      stepIndex: this.hackStepIndex,
      empFlashSec: this.hackEmpFlashSec,
    };

    const courierMult = Math.min(3.0, 1 + this.courierStreak * 0.35);
    const courierState: CourierHudState = {
      active: this.courierActive,
      mode: this.courierMode,
      checkpointIndex: this.missionState.stageIndex + 1,
      checkpointTotal: this.courierWaypoints.length,
      streak: this.courierStreak,
      multiplier: Number(courierMult.toFixed(1)),
      bonusMoney: this.courierBonusMoney,
      timeBonusFlashSec: this.courierTimeBonusFlashSec,
    };

    this.onHudUpdate({
      world: this.worldMode,
      orbitalLayer: this.orbitalLayer,
      sectorId,
      sectorAccent,
      zoneName,
      sublevelLabel,
      weatherLabel: isOrbital ? this.weatherSystem.currentLabel : 'Sol Sonorense',
      money: Math.round(this.money),
      health: Math.round(this.playerHealth),
      maxHealth: this.playerMaxHealth,
      wantedStars: this.wantedStars,
      wantedEvading: this.wantedEvading,
      activeDrones: this.drones.length,
      inVehicle: Boolean(this.activeVehicle),
      inShip: Boolean(this.activeVehicle?.archetype.isShip),
      vehicleName: this.activeVehicle ? this.activeVehicle.archetype.name : 'A pie',
      speedKmh: this.activeVehicle
        ? Math.round(Math.abs(this.activeVehicle.speed) * 3.8)
        : this.dashActiveTimer > 0
          ? 145
          : 0,
      boostPct: this.activeVehicle ? Math.round(this.activeVehicle.boostEnergy) : 100,
      jetpackPct: Math.round(this.jetpackFuel),
      dashReady: this.dashCooldown <= 0.05,
      weaponName: this.activeVehicle
        ? this.activeVehicle.archetype.isShip || this.ownedItems.includes('upg_ship_cannons')
          ? 'Cañones Plasma Nave'
          : 'Sin armas en vehículo'
        : WEAPONS[this.weaponOrder[this.weaponIndex]].name,
      cameraMode: this.cameraMode,
      radioStation: this.sound.getCurrentStation(),
      radioMuted: this.sound.isMuted(),
      mission: {
        activeTitle: activeMissionDef?.title ?? null,
        objectiveText: this.missionState.objectiveText,
        timeRemaining: Math.max(0, Math.ceil(this.missionState.timeRemaining)),
        progressLabel: activeMissionDef
          ? `${this.missionState.stageIndex}/${this.missionState.stageTotal}`
          : '',
      },
      wave: waveState,
      hack: hackState,
      courier: courierState,
      customGlbSlots: this.getGlbSlotStatus(),
      controlsHint,
      interactPrompt: this.interactPrompt,
      toastText: this.toastText,
      gamepadConnected,
      gamepadName,
      ownedItems: [...this.ownedItems],
      activeLiveryId: this.activeLiveryId,
      completedMissions: [...this.missionState.completedIds],
      discoveredLoreIds: [...this.discoveredLoreIds],
    });
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.weatherSystem.dispose();
    this.particleSpriteTex.dispose();
    this.input.dispose();
    this.sound.dispose();
    this.renderer.dispose();
  }
}
