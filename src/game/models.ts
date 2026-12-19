// Constructores procedurales 3D compuestos (3 a 12 piezas por modelo, pivote al suelo)
import * as THREE from 'three';
import type { TextureLibrary } from './textures';
import type {
  HoloUniforms,
  PaintFinishId,
  ShopItem,
  VehicleArchetype,
  VehicleCustomConfig,
  VehicleCustomHandles,
  WeaponId,
} from './types';
import { DEFAULT_VEHICLE_CUSTOM } from './types';

export const ORBITAL_SHOP_ITEMS: ShopItem[] = [
  {
    id: 'upg_turbo',
    type: 'upgrade',
    world: 'orbital',
    name: 'Turbo Overdrive 707',
    zone: 'Taller Orbital',
    price: 1200,
    description: '+28% velocidad punta en Aerodeslizador y Caza Orbital + recarga ultrarrápida de turbo y jetpack.',
  },
  {
    id: 'upg_armor',
    type: 'upgrade',
    world: 'orbital',
    name: 'Blindaje de Grafeno',
    zone: 'Taller Orbital',
    price: 1450,
    description: 'Sube salud máxima a 160 HP y regenera escudo táctico fuera de combate contra drones.',
  },
  {
    id: 'upg_ship_cannons',
    type: 'upgrade',
    world: 'orbital',
    name: 'Cañones de Plasma en Nave',
    zone: 'Armería Cyber707',
    price: 1750,
    description: 'Dispara ráfagas dobles de plasma directamente desde el Aerodeslizador 707 y el Caza Orbital 3D.',
  },
  {
    id: 'livery_cyan',
    type: 'livery',
    world: 'orbital',
    name: 'Pintura Cian Neón (Base)',
    zone: 'Personalización',
    price: 0,
    liveryHex: 0x1a2640,
    accentHex: 0x00f0ff,
    description: 'Acabado azul medianoche con líneas cian estándar de Cyber707.',
  },
  {
    id: 'livery_sakura',
    type: 'livery',
    world: 'orbital',
    name: 'Pintura Magenta Tokio',
    zone: 'Personalización',
    price: 550,
    liveryHex: 0x351438,
    accentHex: 0xff2e93,
    description: 'Chasis púrpura perlado con neón rosa eléctrico para tus naves y deslizadores.',
  },
  {
    id: 'livery_solar',
    type: 'livery',
    world: 'orbital',
    name: 'Pintura Oro Solar',
    zone: 'Personalización',
    price: 750,
    liveryHex: 0x453212,
    accentHex: 0xffc83d,
    description: 'Aleación dorada metálica con propulsores ámbar de alta potencia.',
  },
  {
    id: 'livery_stealth',
    type: 'livery',
    world: 'orbital',
    name: 'Pintura Sigilo Carbón',
    zone: 'Personalización',
    price: 900,
    liveryHex: 0x10131a,
    accentHex: 0x7cffb2,
    description: 'Fibra de carbono mate con acentos verde hidropónico táctico.',
  },
  {
    id: 'biz_neon_bar',
    type: 'business',
    world: 'orbital',
    name: 'Bar Neón 707',
    zone: 'Centro de Neón',
    price: 1600,
    incomePerTick: 190,
    description: 'Club holográfico en el Callejón Neón. Genera +$190 MXN cada 20 segundos.',
  },
  {
    id: 'biz_shipyard',
    type: 'business',
    world: 'orbital',
    name: 'Astillero Privado SE',
    zone: 'Puerto Espacial',
    price: 2400,
    incomePerTick: 290,
    description: 'Hangar de reparación de cargueros orbitales. Genera +$290 MXN cada 20 segundos.',
  },
  {
    id: 'biz_hydro_dome',
    type: 'business',
    world: 'orbital',
    name: 'Bio-Domo Hidropónico',
    zone: 'Domo de Selva',
    price: 2900,
    incomePerTick: 360,
    description: 'Exportación de oxígeno y cultivos verticales. Genera +$360 MXN cada 20 segundos.',
  },
  {
    id: 'biz_blackmarket',
    type: 'business',
    world: 'orbital',
    name: 'Bóveda del Mercado Negro',
    zone: 'Sub-ciudad Sur',
    price: 3600,
    incomePerTick: 480,
    description: 'Red de contrabando subterráneo en Capa 2. Genera +$480 MXN cada 20 segundos.',
  },
];

export const VEHICLE_ARCHETYPES: Record<string, VehicleArchetype> = {
  sedan58: {
    id: 'sedan58',
    name: 'El Dorado 58',
    bodyColor: 0x2a7f87,
    roofColor: 0xf4ead3,
    maxSpeed: 34,
    accel: 22,
    turnSpeed: 2.35,
    length: 4.6,
    width: 1.95,
  },
  pickup58: {
    id: 'pickup58',
    name: 'Troca Yaqui 58',
    bodyColor: 0xb64b2c,
    roofColor: 0xeedfc4,
    maxSpeed: 31,
    accel: 20,
    turnSpeed: 2.15,
    length: 4.8,
    width: 2.0,
  },
  roadster58: {
    id: 'roadster58',
    name: 'Kino Roadster',
    bodyColor: 0xc92c2a,
    roofColor: 0x261d19,
    maxSpeed: 42,
    accel: 29,
    turnSpeed: 2.6,
    length: 4.4,
    width: 1.9,
  },
  turboCdmx: {
    id: 'turboCdmx',
    name: 'Deportivo CDMX Turbo',
    bodyColor: 0xd99b26,
    roofColor: 0x1b1a18,
    maxSpeed: 48,
    accel: 34,
    turnSpeed: 2.75,
    length: 4.5,
    width: 1.95,
  },
  police58: {
    id: 'police58',
    name: 'Patrulla Sonora 58',
    bodyColor: 0x1b1e24,
    roofColor: 0xf2ede2,
    maxSpeed: 41,
    accel: 28,
    turnSpeed: 2.55,
    isPolice: true,
    length: 4.7,
    width: 1.98,
  },
  hover707: {
    id: 'hover707',
    name: 'Aerodeslizador 707',
    bodyColor: 0x1a1e30,
    roofColor: 0x00f0ff,
    maxSpeed: 64,
    accel: 46,
    turnSpeed: 2.9,
    isHover: true,
    length: 4.6,
    width: 2.15,
  },
  taxi707: {
    id: 'taxi707',
    name: 'Cyber-Taxi 707',
    bodyColor: 0xe6b21e,
    roofColor: 0x161922,
    maxSpeed: 58,
    accel: 42,
    turnSpeed: 2.95,
    isHover: true,
    length: 4.5,
    width: 2.08,
  },
  cyberbike707: {
    id: 'cyberbike707',
    name: 'Moto Neón 707',
    bodyColor: 0x1b152b,
    roofColor: 0xff2e93,
    maxSpeed: 76,
    accel: 62,
    turnSpeed: 3.55,
    isHover: true,
    isBike: true,
    length: 2.95,
    width: 1.05,
  },
  convoy707: {
    id: 'convoy707',
    name: 'Blindado Sindicato 707',
    bodyColor: 0x2c141d,
    roofColor: 0xff3b5c,
    maxSpeed: 54,
    accel: 32,
    turnSpeed: 2.1,
    isHover: true,
    length: 6.4,
    width: 2.65,
  },
  starship707: {
    id: 'starship707',
    name: 'Caza Orbital 707',
    bodyColor: 0x252236,
    roofColor: 0xff2e93,
    maxSpeed: 96,
    accel: 62,
    turnSpeed: 2.5,
    isHover: true,
    isShip: true,
    length: 5.8,
    width: 4.4,
  },
};

export interface CharacterRig {
  group: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee: THREE.Object3D;
  rightKnee: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow: THREE.Object3D;
  rightElbow: THREE.Object3D;
  weaponMount: THREE.Group;
  hairLeft?: THREE.Object3D;
  hairRight?: THREE.Object3D;
  coatLeft?: THREE.Object3D;
  coatRight?: THREE.Object3D;
  jetpackFlames?: THREE.Mesh[];
  customGlbGroup?: THREE.Group;
}

// Gradiente Cel-Shading de 4 tonos (estilo Anime / Jet Set Radio) y material de contorno tintado
let _toonGradient: THREE.DataTexture | null = null;
export function getToonGradientMap(): THREE.DataTexture {
  if (_toonGradient) return _toonGradient;
  const bands = new Uint8Array([78, 140, 205, 255]);
  const tex = new THREE.DataTexture(bands, bands.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _toonGradient = tex;
  return tex;
}

const _inkOutlineMat = new THREE.MeshBasicMaterial({
  color: 0x090c16,
  side: THREE.BackSide,
});

function createCelMaterial(
  color: number,
  options?: { emissive?: number; emissiveIntensity?: number; side?: THREE.Side },
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    side: options?.side ?? THREE.FrontSide,
  });
}

function addInkOutline(mesh: THREE.Mesh, scale = 1.06): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, _inkOutlineMat);
  outline.scale.setScalar(scale);
  outline.userData.isCelOutline = true;
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

// Geometrías curvas compartidas (cero cubos tipo Minecraft)
let _heroHeadGeo: THREE.LatheGeometry | null = null;
function getCurvedAnimeHeadGeo(): THREE.LatheGeometry {
  if (_heroHeadGeo) return _heroHeadGeo;
  const pts = [
    new THREE.Vector2(0.0, -0.185),
    new THREE.Vector2(0.068, -0.168), // mentón suave anime
    new THREE.Vector2(0.132, -0.115), // mandíbula curva
    new THREE.Vector2(0.172, -0.03), // mejillas
    new THREE.Vector2(0.185, 0.055), // sienes
    new THREE.Vector2(0.168, 0.138),
    new THREE.Vector2(0.105, 0.186),
    new THREE.Vector2(0.0, 0.2),
  ];
  _heroHeadGeo = new THREE.LatheGeometry(pts, 20);
  _heroHeadGeo.computeVertexNormals();
  return _heroHeadGeo;
}

let _heroTorsoGeo: THREE.LatheGeometry | null = null;
function getCurvedHeroTorsoGeo(): THREE.LatheGeometry {
  if (_heroTorsoGeo) return _heroTorsoGeo;
  const pts = [
    new THREE.Vector2(0.138, 0.0), // cadera
    new THREE.Vector2(0.115, 0.14), // cintura estilizada
    new THREE.Vector2(0.135, 0.24),
    new THREE.Vector2(0.175, 0.35), // torso / chaqueta curva
    new THREE.Vector2(0.188, 0.44), // hombros redondeados
    new THREE.Vector2(0.142, 0.51),
    new THREE.Vector2(0.072, 0.54),
  ];
  _heroTorsoGeo = new THREE.LatheGeometry(pts, 18);
  _heroTorsoGeo.computeVertexNormals();
  return _heroTorsoGeo;
}

let _npcJacketGeo: THREE.LatheGeometry | null = null;
function getCurvedNpcTorsoGeo(): THREE.LatheGeometry {
  if (_npcJacketGeo) return _npcJacketGeo;
  const pts = [
    new THREE.Vector2(0.165, 0.0),
    new THREE.Vector2(0.195, 0.12),
    new THREE.Vector2(0.205, 0.32),
    new THREE.Vector2(0.225, 0.48),
    new THREE.Vector2(0.185, 0.57),
    new THREE.Vector2(0.085, 0.61),
  ];
  _npcJacketGeo = new THREE.LatheGeometry(pts, 14);
  _npcJacketGeo.computeVertexNormals();
  return _npcJacketGeo;
}

let _skirtGeo: THREE.LatheGeometry | null = null;
function getCurvedSkirtGeo(): THREE.LatheGeometry {
  if (_skirtGeo) return _skirtGeo;
  const pts = [
    new THREE.Vector2(0.29, -0.25),
    new THREE.Vector2(0.245, -0.14),
    new THREE.Vector2(0.185, -0.02),
    new THREE.Vector2(0.142, 0.07),
  ];
  _skirtGeo = new THREE.LatheGeometry(pts, 20);
  _skirtGeo.computeVertexNormals();
  return _skirtGeo;
}

// Protagonista original estilo Anime / Jet Set Radio (silueta curva cel-shaded, patines neón, audífonos y cabello dinámico)
export function createAnimeHeroModel(textures: TextureLibrary): CharacterRig {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Paleta Jet Set Radio / Anime Cyber707 equilibrada (sin brillo quemado)
  const skinMat = createCelMaterial(0xf8d9c8);
  const suitMat = createCelMaterial(0x1b2038);
  const jacketMat = createCelMaterial(0xe4edf7);
  const accentMat = createCelMaterial(0xff528b);
  const goldMat = createCelMaterial(0xf2be42);
  const hairMat = createCelMaterial(0xbec8ff);
  const cyanNeonMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const magentaNeonMat = new THREE.MeshBasicMaterial({ color: 0xff3b94 });

  const hips = new THREE.Group();
  hips.position.y = 0.96;
  group.add(hips);

  // 1. Piernas curvas orgánicas (Capsule + articulaciones esféricas + patines callejeros Jet Set Radio)
  const makeLeg = (xOffset: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.28, 8, 14), suitMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    addInkOutline(thigh, 1.07);
    hip.add(thigh);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.014, 8, 16), goldMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = -0.32;
    hip.add(strap);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), accentMat);
    kneeCap.position.set(0, 0, 0.024);
    addInkOutline(kneeCap, 1.08);
    knee.add(kneeCap);

    // Pantorrilla y bota curva estilizada
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.27, 8, 14), jacketMat);
    calf.position.y = -0.2;
    calf.castShadow = true;
    addInkOutline(calf, 1.07);
    knee.add(calf);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 16), cyanNeonMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.08;
    knee.add(cuff);

    // Tenis / patín aerodinámico curvo (cero cajas)
    const skateBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.16, 8, 14), suitMat);
    skateBody.rotation.x = Math.PI / 2;
    skateBody.scale.set(1.0, 1.0, 0.85);
    skateBody.position.set(0, -0.41, 0.055);
    skateBody.castShadow = true;
    addInkOutline(skateBody, 1.08);
    knee.add(skateBody);

    // Dos ruedas luminosas de patín en línea estilo Jet Set Radio
    for (const wz of [-0.03, 0.12]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 8, 14), cyanNeonMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(0, -0.495, wz);
      knee.add(wheel);
    }

    return { hip, knee };
  };

  const leftLegData = makeLeg(-0.11);
  const rightLegData = makeLeg(0.11);
  const leftLeg = leftLegData.hip;
  const rightLeg = rightLegData.hip;
  const leftKnee = leftLegData.knee;
  const rightKnee = rightLegData.knee;
  hips.add(leftLeg, rightLeg);

  // 2. Falda plisada curva y cinturón callejero
  const skirt = new THREE.Mesh(getCurvedSkirtGeo(), createCelMaterial(0x1b2038, { side: THREE.DoubleSide }));
  skirt.position.y = -0.02;
  skirt.castShadow = true;
  addInkOutline(skirt, 1.04);
  hips.add(skirt);

  const skirtRim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.016, 8, 24), magentaNeonMat);
  skirtRim.rotation.x = Math.PI / 2;
  skirtRim.position.y = -0.26;
  hips.add(skirtRim);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 8, 20), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.06;
  hips.add(belt);

  // 3. Columna articulada + chaqueta anime curva esculpida
  const spine = new THREE.Group();
  spine.position.y = 0.07;
  hips.add(spine);

  const torso = new THREE.Mesh(getCurvedHeroTorsoGeo(), jacketMat);
  torso.scale.set(1.04, 1.0, 0.86);
  torso.castShadow = true;
  addInkOutline(torso, 1.05);
  spine.add(torso);

  const chestAccent = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 8, 20), cyanNeonMat);
  chestAccent.rotation.x = Math.PI / 2;
  chestAccent.position.set(0, 0.34, 0.01);
  spine.add(chestAccent);

  // Cuello deportivo abierto estilo streetwear futurista
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.128, 0.036, 10, 20),
    accentMat,
  );
  collar.rotation.x = Math.PI / 2 + 0.16;
  collar.position.set(0, 0.51, -0.01);
  addInkOutline(collar, 1.08);
  spine.add(collar);

  // Faldones curvos dinámicos de la chaqueta (Capsule esculpida)
  const makeCoatTail = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.135, 0.06, -0.12);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.04, -0.24, -0.07),
      new THREE.Vector3(side * 0.09, -0.52, -0.14),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.045, 8, false), jacketMat);
    tail.scale.set(1.6, 1.0, 0.45);
    tail.castShadow = true;
    addInkOutline(tail, 1.08);
    pivot.add(tail);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), cyanNeonMat);
    tip.position.set(side * 0.09, -0.53, -0.14);
    pivot.add(tip);
    return pivot;
  };
  const coatLeft = makeCoatTail(-1);
  const coatRight = makeCoatTail(1);
  spine.add(coatLeft, coatRight);

  // 4. Brazos curvos con hombro, codo y guantelete
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.44, 0);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), jacketMat);
    addInkOutline(pauldron, 1.08);
    shoulder.add(pauldron);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 8, 12), jacketMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    addInkOutline(upperArm, 1.08);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), accentMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 8, 12), suitMat);
    forearm.position.y = -0.12;
    addInkOutline(forearm, 1.08);
    elbow.add(forearm);

    const wristGlow = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 8, 14), cyanNeonMat);
    wristGlow.rotation.x = Math.PI / 2;
    wristGlow.position.y = -0.2;
    elbow.add(wristGlow);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
    hand.position.y = -0.265;
    addInkOutline(hand, 1.08);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArmData = makeArm(-1);
  const rightArmData = makeArm(1);
  const leftArm = leftArmData.shoulder;
  const rightArm = rightArmData.shoulder;
  const leftElbow = leftArmData.elbow;
  const rightElbow = rightArmData.elbow;
  spine.add(leftArm, rightArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.26, 0.14);
  rightElbow.add(weaponMount);

  // 5. Cuello, cabeza anime curva, audífonos Jet Set Radio y coletas curvas en tubo
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.06, 6, 10), skinMat);
  neck.position.y = 0.56;
  spine.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.75;
  spine.add(head);

  const headMesh = new THREE.Mesh(getCurvedAnimeHeadGeo(), skinMat);
  headMesh.scale.set(1.0, 1.0, 0.96);
  headMesh.castShadow = true;
  addInkOutline(headMesh, 1.055);
  head.add(headMesh);

  // Rostro anime sobre parche curvo pegado al contorno frontal
  const faceCurvedGeo = new THREE.SphereGeometry(0.184, 16, 12, -0.62, 1.24, 1.08, 1.05);
  const faceMesh = new THREE.Mesh(
    faceCurvedGeo,
    new THREE.MeshBasicMaterial({
      map: textures.animeFaceMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  faceMesh.rotation.y = Math.PI / 2;
  faceMesh.position.set(0, -0.01, 0.006);
  head.add(faceMesh);

  // Cabello estilizado curvo + flequillo dinámico
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.208, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCrown.position.set(0, 0.025, -0.012);
  hairCrown.castShadow = true;
  addInkOutline(hairCrown, 1.05);
  head.add(hairCrown);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.202, 16, 14), hairMat);
  hairBack.scale.set(1.02, 1.05, 0.85);
  hairBack.position.set(0, -0.01, -0.058);
  addInkOutline(hairBack, 1.05);
  head.add(hairBack);

  for (let i = -1; i <= 1; i++) {
    const bangCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(i * 0.055, 0.16, 0.11),
      new THREE.Vector3(i * 0.08, 0.08, 0.185),
      new THREE.Vector3(i * 0.095, 0.005, 0.175),
    ]);
    const bang = new THREE.Mesh(new THREE.TubeGeometry(bangCurve, 8, 0.026, 7, false), hairMat);
    head.add(bang);
  }

  // Coletas gemelas curvas estilo anime (TubeGeometry fluida)
  const makeTwinTail = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.195, 0.06, -0.085);

    const clip = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.015, 8, 14), magentaNeonMat);
    pivot.add(clip);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.12, -0.14, -0.1),
      new THREE.Vector3(side * 0.18, -0.4, -0.16),
      new THREE.Vector3(side * 0.11, -0.68, -0.2),
    ]);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.048, 10, false), hairMat);
    strand.castShadow = true;
    addInkOutline(strand, 1.08);
    pivot.add(strand);

    return pivot;
  };
  const hairLeft = makeTwinTail(-1);
  const hairRight = makeTwinTail(1);
  head.add(hairLeft, hairRight);

  // Audífonos Jet Set Radio curvos sobre la cabeza
  const headBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.215, 0.022, 8, 20, Math.PI),
    accentMat,
  );
  headBand.position.set(0, 0.02, 0);
  addInkOutline(headBand, 1.08);
  head.add(headBand);
  for (const side of [-1, 1] as const) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.05, 14), suitMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.215, 0.01, 0);
    addInkOutline(cup, 1.08);
    const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 8, 16), cyanNeonMat);
    cupRing.rotation.y = Math.PI / 2;
    cupRing.position.set(side * 0.242, 0.01, 0);
    head.add(cup, cupRing);
  }

  // Visor curvo translúcido alrededor de los ojos
  const curvedVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.196, 0.196, 0.058, 16, 1, true, -0.58, 1.16),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    }),
  );
  curvedVisor.position.set(0, 0.025, 0.012);
  head.add(curvedVisor);

  // Mochila Jetpack aerodinámica curva (cero cubos)
  const jetpackGroup = new THREE.Group();
  jetpackGroup.position.set(0, 0.31, -0.18);
  const packShell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), suitMat);
  packShell.scale.set(1.05, 1.18, 0.65);
  addInkOutline(packShell, 1.08);
  jetpackGroup.add(packShell);

  const jetpackFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x4df6ff,
    transparent: true,
    opacity: 0.88,
  });
  for (const side of [-1, 1] as const) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.16, 8, 12), jacketMat);
    pod.position.set(side * 0.125, -0.02, -0.02);
    addInkOutline(pod, 1.08);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 14), cyanNeonMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(side * 0.125, -0.14, -0.02);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.42, 10), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(side * 0.125, -0.36, -0.02);
    flame.visible = false;
    jetpackGroup.add(pod, ring, flame);
    jetpackFlames.push(flame);
  }
  spine.add(jetpackGroup);

  const customGlbGroup = new THREE.Group();
  customGlbGroup.name = 'hero_custom_glb_slot';
  customGlbGroup.visible = false;
  group.add(customGlbGroup);

  return {
    group,
    hips,
    spine,
    head,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    weaponMount,
    hairLeft,
    hairRight,
    coatLeft,
    coatRight,
    jetpackFlames,
    customGlbGroup,
  };
}

// Construye un personaje articulado curvo estilo Anime / Jet Set Radio (ciudadanos callejeros, droides y 1958)
export function createCharacterModel(
  textures: TextureLibrary,
  options: {
    shirtColor: number;
    pantsColor: number;
    skinColor?: number;
    hatColor?: number;
    isDroid?: boolean;
    isCyberCitizen?: boolean;
    neonColor?: number;
  },
): CharacterRig {
  const group = new THREE.Group();
  const skinColor = options.skinColor ?? 0xe8b99a;
  const neonHex = options.neonColor ?? 0x00e5ff;
  const isStylized = Boolean(options.isCyberCitizen || options.isDroid);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const pantsMat = isStylized
    ? createCelMaterial(options.pantsColor)
    : new THREE.MeshStandardMaterial({ color: options.pantsColor, roughness: 0.78, metalness: 0.08 });
  const shirtMat = isStylized
    ? createCelMaterial(options.shirtColor, {
        emissive: options.isDroid ? options.shirtColor : 0x000000,
        emissiveIntensity: options.isDroid ? 0.18 : 0,
      })
    : new THREE.MeshStandardMaterial({ color: options.shirtColor, roughness: 0.72, metalness: 0.08 });
  const skinMat = isStylized
    ? createCelMaterial(skinColor)
    : new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.56, metalness: 0.04 });
  const shoeMat = isStylized
    ? createCelMaterial(0x181c2b)
    : new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.45 });
  const neonMat = new THREE.MeshBasicMaterial({ color: neonHex });

  const hips = new THREE.Group();
  hips.position.y = 0.9;
  group.add(hips);

  const makeLeg = (xOffset: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.24, 6, 12), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    if (isStylized) addInkOutline(thigh, 1.07);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.24, 6, 12), pantsMat);
    shin.position.y = -0.18;
    shin.castShadow = true;
    if (isStylized) addInkOutline(shin, 1.07);
    knee.add(shin);

    // Tenis curvo urbano (Capsule redondeada)
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.14, 6, 12), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.0, 1.0, 0.8);
    shoe.position.set(0, -0.4, 0.05);
    shoe.castShadow = true;
    if (isStylized) addInkOutline(shoe, 1.08);
    knee.add(shoe);

    if (isStylized) {
      const strip = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 14), neonMat);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(0, -0.45, 0.04);
      knee.add(strip);
    }

    return { hip, knee };
  };

  const leftLegData = makeLeg(-0.125);
  const rightLegData = makeLeg(0.125);
  const leftLeg = leftLegData.hip;
  const rightLeg = rightLegData.hip;
  const leftKnee = leftLegData.knee;
  const rightKnee = rightLegData.knee;
  hips.add(leftLeg, rightLeg);

  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.026, 8, 18),
    isStylized ? neonMat : new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.45 }),
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.03;
  hips.add(belt);

  const spine = new THREE.Group();
  spine.position.y = 0.04;
  hips.add(spine);

  // Torso curvo esculpido estilo sudadera / chaqueta streetwear (cero cubos)
  const torso = new THREE.Mesh(getCurvedNpcTorsoGeo(), shirtMat);
  torso.scale.set(1.02, 1.0, 0.78);
  torso.castShadow = true;
  if (isStylized) addInkOutline(torso, 1.055);
  spine.add(torso);

  if (options.isCyberCitizen) {
    const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 8, 18), shirtMat);
    hoodCollar.rotation.x = Math.PI / 2 + 0.14;
    hoodCollar.position.set(0, 0.56, -0.02);
    addInkOutline(hoodCollar, 1.07);

    const chestStripe = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.013, 6, 18), neonMat);
    chestStripe.rotation.x = Math.PI / 2;
    chestStripe.position.set(0, 0.4, 0);

    const pack = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), shoeMat);
    pack.scale.set(0.95, 1.15, 0.6);
    pack.position.set(0, 0.34, -0.17);
    addInkOutline(pack, 1.07);
    spine.add(hoodCollar, chestStripe, pack);
  }

  const makeArm = (xOffset: number): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.52, 0);

    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), shirtMat);
    shoulder.add(joint);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.18, 6, 10), shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    if (isStylized) addInkOutline(upper, 1.07);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.16, 6, 10), shirtMat);
    lower.position.y = -0.12;
    if (isStylized) addInkOutline(lower, 1.07);
    elbow.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skinMat);
    hand.position.y = -0.26;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArmData = makeArm(-0.275);
  const rightArmData = makeArm(0.275);
  const leftArm = leftArmData.shoulder;
  const rightArm = rightArmData.shoulder;
  const leftElbow = leftArmData.elbow;
  const rightElbow = rightArmData.elbow;
  spine.add(leftArm, rightArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.25, 0.14);
  rightElbow.add(weaponMount);

  const head = new THREE.Group();
  head.position.y = 0.78;
  spine.add(head);

  const headMesh = new THREE.Mesh(
    options.isDroid ? new THREE.SphereGeometry(0.2, 16, 14) : getCurvedAnimeHeadGeo(),
    skinMat,
  );
  headMesh.scale.set(0.98, 1.02, 0.96);
  headMesh.castShadow = true;
  if (isStylized) addInkOutline(headMesh, 1.06);
  head.add(headMesh);

  // Visor curvo envolvente (cero barras cuadradas)
  const shades = new THREE.Mesh(
    new THREE.CylinderGeometry(0.192, 0.192, 0.062, 14, 1, true, -0.65, 1.3),
    isStylized
      ? neonMat
      : new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.15, metalness: 0.85, side: THREE.DoubleSide }),
  );
  shades.position.set(0, 0.02, 0.008);
  head.add(shades);

  if (options.isCyberCitizen && !options.isDroid) {
    const hairMat = createCelMaterial(options.hatColor ?? 0x262040);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hair.position.set(0, 0.03, -0.015);
    addInkOutline(hair, 1.06);
    head.add(hair);

    // Accesorio callejero variado (audífonos curvos o coleta trasera)
    const stylePick = (options.shirtColor + options.pantsColor) % 3;
    if (stylePick === 0) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 6, 16, Math.PI), neonMat);
      band.position.y = 0.02;
      head.add(band);
    } else if (stylePick === 1) {
      const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 6, 10), hairMat);
      pony.position.set(0, -0.04, -0.2);
      pony.rotation.x = 0.45;
      addInkOutline(pony, 1.07);
      head.add(pony);
    } else {
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.195, 14, 10), createCelMaterial(options.shirtColor));
      beanie.scale.set(1.05, 0.72, 1.15);
      beanie.position.set(0, 0.12, -0.04);
      addInkOutline(beanie, 1.06);
      head.add(beanie);
    }
  } else if (options.hatColor !== undefined && !options.isDroid) {
    const hatMat = new THREE.MeshStandardMaterial({
      color: options.hatColor,
      roughness: 0.88,
      metalness: 0.04,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 14), hatMat);
    brim.position.y = 0.17;
    brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.16, 12), hatMat);
    crown.position.y = 0.25;
    crown.castShadow = true;
    head.add(brim, crown);
  }

  return {
    group,
    hips,
    spine,
    head,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    weaponMount,
  };
}

// Inyecta brillo holográfico Fresnel + onda prismática animada en MeshPhysicalMaterial
function createSculptedHullMaterial(
  baseHex: number,
  textures: TextureLibrary,
  holoUniforms: HoloUniforms,
  useHoloWrap = false,
): THREE.MeshPhysicalMaterial {
  const pack = useHoloWrap ? textures.holoPrismWrap : textures.cyberCarbonHull;
  const mat = new THREE.MeshPhysicalMaterial({
    color: baseHex,
    map: pack.map,
    bumpMap: pack.bumpMap,
    bumpScale: 0.032,
    roughnessMap: pack.roughnessMap,
    roughness: 0.22,
    metalness: 0.78,
    clearcoat: 1.0,
    clearcoatRoughness: 0.09,
    iridescence: 0.9,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [180, 620],
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHoloTime = holoUniforms.uHoloTime;
    shader.uniforms.uHoloIntensity = holoUniforms.uHoloIntensity;
    shader.uniforms.uHoloSpeed = holoUniforms.uHoloSpeed;
    shader.uniforms.uHoloShift = holoUniforms.uHoloShift;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vHoloLocalPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vHoloLocalPos = position;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform float uHoloIntensity;
        uniform float uHoloSpeed;
        uniform float uHoloShift;
        varying vec3 vHoloLocalPos;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        if (uHoloIntensity > 0.01) {
          vec3 nDir = normalize(vNormal);
          vec3 vDir = normalize(vViewPosition);
          float fresnel = pow(1.0 - clamp(abs(dot(nDir, vDir)), 0.0, 1.0), 2.25);
          float wave = sin(vHoloLocalPos.z * 2.4 - uHoloTime * uHoloSpeed + vHoloLocalPos.x * 1.35) * 0.5 + 0.5;
          float phase = fresnel * 3.4 + wave * 2.1 + uHoloTime * 0.45 * uHoloSpeed + uHoloShift;
          vec3 holoRgb = 0.52 + 0.48 * cos(phase + vec3(0.0, 2.094, 4.188));
          float scanBand = smoothstep(0.74, 0.98, wave) * 0.36;
          gl_FragColor.rgb += holoRgb * (fresnel * 0.58 + scanBand * 0.35) * uHoloIntensity;
        }
        #include <dithering_fragment>
        `,
      );
  };
  mat.customProgramCacheKey = () => 'kino_vice_holo_hull_v1';
  return mat;
}

const FINISH_PRESETS: Record<
  PaintFinishId,
  {
    metalness: number;
    roughness: number;
    clearcoat: number;
    iridescence: number;
    useHoloMap: boolean;
    holoMult: number;
    holoSpeed: number;
    holoShift: number;
    bumpScale: number;
  }
> = {
  holo_prism: {
    metalness: 0.72,
    roughness: 0.19,
    clearcoat: 1.0,
    iridescence: 1.0,
    useHoloMap: true,
    holoMult: 1.05,
    holoSpeed: 1.65,
    holoShift: 0.0,
    bumpScale: 0.028,
  },
  chrome_iridescent: {
    metalness: 0.96,
    roughness: 0.11,
    clearcoat: 1.0,
    iridescence: 1.0,
    useHoloMap: false,
    holoMult: 0.88,
    holoSpeed: 1.15,
    holoShift: 1.4,
    bumpScale: 0.022,
  },
  carbon_titanium: {
    metalness: 0.76,
    roughness: 0.28,
    clearcoat: 0.94,
    iridescence: 0.38,
    useHoloMap: false,
    holoMult: 0.32,
    holoSpeed: 0.9,
    holoShift: 0.4,
    bumpScale: 0.044,
  },
  cyber_gold: {
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.95,
    iridescence: 0.72,
    useHoloMap: false,
    holoMult: 0.55,
    holoSpeed: 1.2,
    holoShift: 3.1,
    bumpScale: 0.03,
  },
  vapor_mirage: {
    metalness: 0.62,
    roughness: 0.16,
    clearcoat: 1.0,
    iridescence: 1.0,
    useHoloMap: true,
    holoMult: 1.28,
    holoSpeed: 2.35,
    holoShift: 2.4,
    bumpScale: 0.024,
  },
  obsidian_matte: {
    metalness: 0.36,
    roughness: 0.66,
    clearcoat: 0.18,
    iridescence: 0.14,
    useHoloMap: false,
    holoMult: 0.15,
    holoSpeed: 0.7,
    holoShift: 0.0,
    bumpScale: 0.048,
  },
};

const _tmpLedColor = new THREE.Color();

export function applyVehicleCustomization(
  handles: VehicleCustomHandles,
  config: VehicleCustomConfig,
  textures: TextureLibrary,
): void {
  const preset = FINISH_PRESETS[config.finish] ?? FINISH_PRESETS.holo_prism;
  const pack = preset.useHoloMap ? textures.holoPrismWrap : textures.cyberCarbonHull;

  handles.holoUniforms.uHoloIntensity.value = config.holoIntensity * preset.holoMult;
  handles.holoUniforms.uHoloSpeed.value = preset.holoSpeed;
  handles.holoUniforms.uHoloShift.value = preset.holoShift;

  const baseCol = new THREE.Color(config.baseColor);
  if (config.finish === 'cyber_gold') {
    baseCol.lerp(new THREE.Color('#d8a63c'), 0.48);
  } else if (config.finish === 'obsidian_matte') {
    baseCol.multiplyScalar(0.55);
  }

  for (const mat of handles.hullMaterials) {
    mat.color.copy(baseCol);
    mat.map = pack.map;
    mat.bumpMap = pack.bumpMap;
    mat.roughnessMap = pack.roughnessMap;
    mat.bumpScale = preset.bumpScale;
    mat.metalness = preset.metalness;
    mat.roughness = preset.roughness;
    mat.clearcoat = preset.clearcoat;
    mat.iridescence = preset.iridescence;
    mat.needsUpdate = true;
  }

  const decalTex = textures.decals[config.decal] ?? null;
  const showDecal = Boolean(decalTex && config.decal !== 'none');
  for (let i = 0; i < handles.decalMeshes.length; i++) {
    handles.decalMeshes[i].visible = showDecal;
  }
  for (const dMat of handles.decalMaterials) {
    dMat.map = decalTex;
    dMat.emissiveMap = decalTex;
    dMat.opacity = config.decalOpacity;
    dMat.needsUpdate = true;
  }

  // Colores base inmediatos por zona LED
  const zonePairs: [keyof VehicleCustomHandles['ledMaterials'], string][] = [
    ['underglow', config.leds.underglow],
    ['trim', config.leds.trim],
    ['headlights', config.leds.headlights],
    ['thrusters', config.leds.thrusters],
  ];
  for (const [zone, hex] of zonePairs) {
    for (const lMat of handles.ledMaterials[zone]) {
      lMat.color.set(hex);
      lMat.emissive.set(hex);
      lMat.emissiveIntensity = config.leds.intensity;
    }
  }
}

export function updateVehicleCustomAnimation(
  handles: VehicleCustomHandles,
  config: VehicleCustomConfig,
  elapsedSec: number,
): void {
  handles.holoUniforms.uHoloTime.value = elapsedSec;

  const baseIntensity = config.leds.intensity;
  const mode = config.leds.mode;

  const updateZone = (
    mats: THREE.MeshStandardMaterial[],
    hex: string,
    phaseOffset: number,
    isHeadlight = false,
  ) => {
    if (mats.length === 0) return;
    let mult = 1;
    if (mode === 'pulse') {
      mult = 0.7 + 0.42 * (0.5 + 0.5 * Math.sin(elapsedSec * 3.8 + phaseOffset));
    } else if (mode === 'strobe') {
      const beat = Math.sin(elapsedSec * 14.0 + phaseOffset);
      mult = beat > 0.25 ? 1.45 : isHeadlight ? 0.72 : 0.22;
    }

    if (mode === 'rainbow' && !isHeadlight) {
      const h = (elapsedSec * 0.22 + phaseOffset * 0.14) % 1;
      _tmpLedColor.setHSL(h, 0.95, 0.56);
      for (const m of mats) {
        m.color.copy(_tmpLedColor);
        m.emissive.copy(_tmpLedColor);
        m.emissiveIntensity = baseIntensity * 1.05;
      }
    } else {
      _tmpLedColor.set(hex);
      for (const m of mats) {
        m.color.copy(_tmpLedColor);
        m.emissive.copy(_tmpLedColor);
        m.emissiveIntensity = baseIntensity * mult;
      }
    }
  };

  updateZone(handles.ledMaterials.underglow, config.leds.underglow, 0.0);
  updateZone(handles.ledMaterials.trim, config.leds.trim, 1.4);
  updateZone(handles.ledMaterials.headlights, config.leds.headlights, 2.2, true);
  updateZone(handles.ledMaterials.thrusters, config.leds.thrusters, 3.1);
}

// Helper: crea una geometría biselada extruida a partir de un perfil 2D centrado en X (perfil lateral YZ)
function createSideExtrudedGeometry(
  pointsZY: [number, number][],
  width: number,
  bevelSize = 0.08,
  bevelThickness = 0.09,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pointsZY[0][0], pointsZY[0][1]);
  for (let i = 1; i < pointsZY.length; i++) {
    shape.lineTo(pointsZY[i][0], pointsZY[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.08, width - bevelThickness * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  // Centrar el grosor en X=0 y mapear perfil X_shape->+Z (frente), Y_shape->+Y (arriba)
  geo.translate(0, 0, -(Math.max(0.08, width - bevelThickness * 2)) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Helper: crea una geometría extruida en planta XZ (alas, difusores, spoilers)
function createPlanExtrudedGeometry(
  pointsXZ: [number, number][],
  thickness: number,
  bevelSize = 0.045,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pointsXZ[0][0], pointsXZ[0][1]);
  for (let i = 1; i < pointsXZ.length; i++) {
    shape.lineTo(pointsXZ[i][0], pointsXZ[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, thickness),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize * 0.7,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function makeLedMat(hex: number | string, intensity = 1.45): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: intensity,
    roughness: 0.16,
    metalness: 0.25,
  });
}

function makeDecalMat(tex: THREE.Texture | null, opacity = 0.92): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: tex,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity,
    roughness: 0.26,
    metalness: 0.2,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

// Construye un vehículo compuesto (clásico 1958, Aerodeslizador 707 esculpido PBR o Caza Orbital 3D)
export function createVehicleModel(
  archetype: VehicleArchetype,
  textures: TextureLibrary,
  overrideBodyColor?: number,
): {
  group: THREE.Group;
  chassisGroup: THREE.Group;
  customHandles?: VehicleCustomHandles;
  wheels: THREE.Object3D[];
  beaconLeft?: THREE.Mesh;
  beaconRight?: THREE.Mesh;
} {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);
  const nativeVisualGroup = new THREE.Group();
  nativeVisualGroup.name = 'native_vehicle_visual';
  const customGlbGroup = new THREE.Group();
  customGlbGroup.name = 'custom_glb_vehicle_slot';
  customGlbGroup.visible = false;
  chassisGroup.add(nativeVisualGroup, customGlbGroup);

  const wheels: THREE.Object3D[] = [];
  const bodyHex = overrideBodyColor ?? archetype.bodyColor;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(archetype.width * 1.4, archetype.length * 1.22),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: archetype.isShip ? 0.34 : 0.56,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // =========================================================================
  // 1. CAZA ORBITAL 707 — Fuselaje esculpido biselado, alas delta, cabina curva, calcomanías y 4 zonas LED
  // =========================================================================
  if (archetype.isShip) {
    const holoUniforms: HoloUniforms = {
      uHoloTime: { value: 0 },
      uHoloIntensity: { value: 0.85 },
      uHoloSpeed: { value: 1.2 },
      uHoloShift: { value: 1.2 },
    };
    const hullMat = createSculptedHullMaterial(bodyHex, textures, holoUniforms, false);
    const darkArmorMat = new THREE.MeshStandardMaterial({
      color: 0x161b28,
      map: textures.cyberMetal.map,
      bumpMap: textures.cyberMetal.bumpMap,
      bumpScale: 0.03,
      roughness: 0.38,
      metalness: 0.84,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f253c,
      roughness: 0.07,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.85,
      transmission: 0.22,
      transparent: true,
      opacity: 0.92,
    });

    const ledUnderglow = makeLedMat('#ff2e93', 1.55);
    const ledTrim = makeLedMat('#00f0ff', 1.55);
    const ledHeadlights = makeLedMat('#ffe6a3', 1.6);
    const ledThrusters = makeLedMat('#00f0ff', 1.85);

    // Fuselaje central perfilado (ExtrudeGeometry biselada, cero cajas)
    const fuselageGeo = createSideExtrudedGeometry(
      [
        [-2.45, 0.84],
        [-2.55, 1.26],
        [-1.35, 1.52],
        [0.45, 1.52],
        [2.05, 1.22],
        [3.35, 0.98],
        [2.35, 0.72],
        [0.1, 0.66],
        [-1.9, 0.72],
      ],
      1.38,
      0.12,
      0.14,
    );
    const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    nativeVisualGroup.add(fuselage);

    // Proa aerodinámica torneada + aguja de sensores
    const nosePoints = [
      new THREE.Vector2(0.02, 1.35),
      new THREE.Vector2(0.24, 0.92),
      new THREE.Vector2(0.48, 0.35),
      new THREE.Vector2(0.58, 0.0),
    ];
    const noseGeo = new THREE.LatheGeometry(nosePoints, 16);
    noseGeo.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.scale.set(1.12, 0.62, 1.0);
    nose.position.set(0, 0.98, 2.72);
    nose.castShadow = true;
    nativeVisualGroup.add(nose);

    const noseBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.045, 0.7, 8), darkArmorMat);
    noseBlade.rotation.x = Math.PI / 2;
    noseBlade.position.set(0, 0.98, 4.25);
    nativeVisualGroup.add(noseBlade);

    // Cabina panorámica curva + arco estructural metálico + visor luminoso
    const canopyGeo = new THREE.SphereGeometry(0.68, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.scale.set(0.84, 0.78, 2.15);
    canopy.position.set(0, 1.38, 0.58);
    nativeVisualGroup.add(canopy);

    const canopyFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.04, 8, 22, Math.PI),
      darkArmorMat,
    );
    canopyFrame.position.set(0, 1.42, 0.22);
    canopyFrame.rotation.x = 0.2;
    nativeVisualGroup.add(canopyFrame);

    const canopyRim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.024, 8, 24), ledHeadlights);
    canopyRim.rotation.x = Math.PI / 2;
    canopyRim.scale.set(0.95, 2.35, 1);
    canopyRim.position.set(0, 1.42, 0.55);
    nativeVisualGroup.add(canopyRim);

    // Faros frontales de doble óptica en mentón
    for (const sx of [-0.46, 0.46]) {
      const lamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 10), ledHeadlights);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(sx, 0.88, 2.65);
      nativeVisualGroup.add(lamp);
    }

    // Alas delta biseladas en planta (ExtrudeGeometry)
    const wingGeo = createPlanExtrudedGeometry(
      [
        [0, 1.15],
        [0.85, 0.88],
        [2.75, -0.58],
        [2.92, -1.48],
        [2.1, -1.65],
        [0.72, -1.35],
        [-0.72, -1.35],
        [-2.1, -1.65],
        [-2.92, -1.48],
        [-2.75, -0.58],
        [-0.85, 0.88],
      ],
      0.16,
      0.045,
    );
    const wings = new THREE.Mesh(wingGeo, hullMat);
    wings.position.set(0, 1.06, -0.1);
    wings.castShadow = true;
    wings.receiveShadow = true;
    nativeVisualGroup.add(wings);

    // Tomas de aire laterales esculpidas + estabilizadores en V + franjas LED de borde alar
    for (const side of [-1, 1] as const) {
      const intake = new THREE.Mesh(
        createSideExtrudedGeometry(
          [
            [-1.75, 0.78],
            [-1.65, 1.32],
            [0.85, 1.24],
            [1.35, 0.92],
            [0.95, 0.74],
          ],
          0.52,
          0.06,
          0.06,
        ),
        darkArmorMat,
      );
      intake.position.set(side * 0.92, 0.02, -0.15);
      intake.castShadow = true;
      nativeVisualGroup.add(intake);

      const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.08), ledTrim);
      intakeGlow.position.set(side * 0.92, 1.02, 1.16);
      nativeVisualGroup.add(intakeGlow);

      // Estabilizador vertical inclinado en V
      const tailFin = new THREE.Mesh(
        createSideExtrudedGeometry(
          [
            [-2.25, 1.12],
            [-2.58, 2.12],
            [-1.88, 2.02],
            [-1.12, 1.26],
          ],
          0.11,
          0.025,
          0.025,
        ),
        hullMat,
      );
      tailFin.position.set(side * 1.15, 0, 0);
      tailFin.rotation.z = -side * 0.28;
      tailFin.castShadow = true;
      nativeVisualGroup.add(tailFin);

      // Aleta de punta alar + cañón láser + franja neón de trim
      const wingtipPod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.55, 10), darkArmorMat);
      wingtipPod.rotation.x = Math.PI / 2;
      wingtipPod.position.set(side * 2.86, 1.02, -1.02);
      nativeVisualGroup.add(wingtipPod);

      const wingEdgeLed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 1.48), ledTrim);
      wingEdgeLed.position.set(side * 2.86, 1.14, -1.02);
      nativeVisualGroup.add(wingEdgeLed);

      // Franja LED diagonal sobre cada ala
      const wingStrip = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 0.09), ledTrim);
      wingStrip.position.set(side * 1.62, 1.13, -0.78);
      wingStrip.rotation.y = side * 0.56;
      nativeVisualGroup.add(wingStrip);
    }

    // Doble tobera vectorizada trasera con conos de plasma incandescentes (zona Thrusters)
    for (const tx of [-0.54, 0.54]) {
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.85, 16), darkArmorMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(tx, 1.04, -2.55);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 18), ledThrusters);
      ring.position.set(tx, 1.04, -2.96);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.88, 12), ledThrusters);
      core.rotation.x = -Math.PI / 2;
      core.position.set(tx, 1.04, -3.32);
      nativeVisualGroup.add(shroud, ring, core);
      wheels.push(core);
    }

    // Iluminación inferior repulsora (zona Underglow) + patines metálicos esculpidos
    const bellyRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 24), ledUnderglow);
    bellyRing.rotation.x = Math.PI / 2;
    bellyRing.position.set(0, 0.62, -0.15);
    nativeVisualGroup.add(bellyRing);

    for (const sx of [-0.88, 0.88]) {
      const underStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 2.3), ledUnderglow);
      underStrip.position.set(sx, 0.66, -0.1);
      const skid = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 2.1, 6, 10), darkArmorMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.24, 0.1);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.56, 8), darkArmorMat);
      strut.position.set(sx, 0.5, 0.1);
      nativeVisualGroup.add(underStrip, skid, strut);
    }

    // Calcomanías (proa dorsal + ambas alas delta)
    const decalMat = makeDecalMat(textures.decals.vanguard, 0.94);
    const noseDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.35), decalMat);
    noseDecal.rotation.x = -Math.PI / 2 - 0.16;
    noseDecal.position.set(0, 1.44, 1.82);

    const wingDecalL = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), decalMat);
    wingDecalL.rotation.x = -Math.PI / 2;
    wingDecalL.rotation.z = 0.22;
    wingDecalL.position.set(-1.75, 1.15, -0.82);

    const wingDecalR = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), decalMat);
    wingDecalR.rotation.x = -Math.PI / 2;
    wingDecalR.rotation.z = -0.22;
    wingDecalR.position.set(1.75, 1.15, -0.82);
    nativeVisualGroup.add(noseDecal, wingDecalL, wingDecalR);

    const customHandles: VehicleCustomHandles = {
      nativeVisualGroup,
      customGlbGroup,
      hullMaterials: [hullMat],
      holoUniforms,
      decalMeshes: [noseDecal, wingDecalL, wingDecalR],
      decalMaterials: [decalMat],
      ledMaterials: {
        underglow: [ledUnderglow],
        trim: [ledTrim],
        headlights: [ledHeadlights],
        thrusters: [ledThrusters],
      },
    };
    applyVehicleCustomization(customHandles, DEFAULT_VEHICLE_CUSTOM.starship707, textures);

    return { group, chassisGroup, customHandles, wheels };
  }

  // =========================================================================
  // 2. MOTO NEÓN 707 — Carenado curvo esculpido Lightcycle + ruedas sin buje
  // =========================================================================
  if (archetype.isBike) {
    const holoUniforms: HoloUniforms = {
      uHoloTime: { value: 0 },
      uHoloIntensity: { value: 0.55 },
      uHoloSpeed: { value: 1.4 },
      uHoloShift: { value: 0.6 },
    };
    const hullMat = createSculptedHullMaterial(bodyHex, textures, holoUniforms, false);
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x161922,
      map: textures.cyberMetal.map,
      roughness: 0.42,
      metalness: 0.78,
    });
    const neonTrim = makeLedMat(archetype.roofColor, 1.75);
    const cyanGlow = makeLedMat(0x00f0ff, 1.75);

    const fairingGeo = createSideExtrudedGeometry(
      [
        [-1.18, 0.55],
        [-0.95, 1.05],
        [-0.25, 0.92],
        [0.45, 1.24],
        [1.18, 0.96],
        [1.36, 0.62],
        [0.72, 0.42],
        [-0.78, 0.42],
      ],
      0.66,
      0.09,
      0.1,
    );
    const fairing = new THREE.Mesh(fairingGeo, hullMat);
    fairing.castShadow = true;
    nativeVisualGroup.add(fairing);

    const windshield = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({ color: 0x0e2438, roughness: 0.08, clearcoat: 1.0 }),
    );
    windshield.scale.set(0.84, 0.75, 1.45);
    windshield.position.set(0, 1.12, 0.66);
    windshield.rotation.x = 0.25;
    nativeVisualGroup.add(windshield);

    const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.54, 6, 10), darkMat);
    seat.rotation.x = Math.PI / 2;
    seat.scale.set(1.0, 0.52, 1.0);
    seat.position.set(0, 0.94, -0.32);
    nativeVisualGroup.add(seat);

    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.95), neonTrim);
      blade.position.set(side * 0.35, 0.74, 0.05);
      nativeVisualGroup.add(blade);
    }

    for (const wz of [1.08, -1.06]) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0, 0.48, wz);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.14, 10, 24), darkMat);
      tire.rotation.y = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 24), cyanGlow);
      rim.rotation.y = Math.PI / 2;
      wheelGroup.add(tire, rim);
      nativeVisualGroup.add(wheelGroup);
      wheels.push(wheelGroup);
    }

    return { group, chassisGroup, wheels };
  }

  // =========================================================================
  // 3. AERODESLIZADOR 707 Y VARIANTES HOVER — Supercar cyberpunk esculpido con biseles, alerón GT, 4 repulsores, calcomanías y 4 zonas LED
  // =========================================================================
  if (archetype.isHover) {
    const isTaxi = archetype.id === 'taxi707';
    const holoUniforms: HoloUniforms = {
      uHoloTime: { value: 0 },
      uHoloIntensity: { value: isTaxi ? 0.3 : 0.85 },
      uHoloSpeed: { value: 1.55 },
      uHoloShift: { value: 0.0 },
    };
    const hullMat = createSculptedHullMaterial(bodyHex, textures, holoUniforms, !isTaxi);
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x151924,
      map: textures.cyberCarbonHull.map,
      bumpMap: textures.cyberCarbonHull.bumpMap,
      bumpScale: 0.032,
      roughness: 0.36,
      metalness: 0.78,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d2134,
      roughness: 0.07,
      metalness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.75,
    });

    const ledUnderglow = makeLedMat(isTaxi ? '#ffd54f' : '#00f0ff', 1.45);
    const ledTrim = makeLedMat(isTaxi ? '#ffd54f' : '#ff2e93', 1.45);
    const ledHeadlights = makeLedMat('#aef9ff', 1.65);
    const ledThrusters = makeLedMat(isTaxi ? '#ff9100' : '#00f0ff', 1.75);

    const halfL = archetype.length * 0.5;
    const halfW = archetype.width * 0.5;

    // Chasis esculpido en cuña aerodinámica (ExtrudeGeometry biselada, perfil supercar)
    const bodyGeo = createSideExtrudedGeometry(
      [
        [-halfL * 0.96, 0.52],
        [-halfL * 1.02, 0.98],
        [-halfL * 0.65, 1.18],
        [-halfL * 0.15, 1.22],
        [halfL * 0.42, 1.04],
        [halfL * 0.98, 0.82],
        [halfL * 1.04, 0.54],
        [halfL * 0.78, 0.42],
        [-halfL * 0.76, 0.42],
      ],
      archetype.width * 0.94,
      0.11,
      0.13,
    );
    const sculptedBody = new THREE.Mesh(bodyGeo, hullMat);
    sculptedBody.castShadow = true;
    sculptedBody.receiveShadow = true;
    nativeVisualGroup.add(sculptedBody);

    // Cabina fastback esculpida + cúpula acristalada curva
    const cabinShellGeo = createSideExtrudedGeometry(
      [
        [-halfL * 0.58, 1.06],
        [-halfL * 0.26, 1.54],
        [halfL * 0.14, 1.54],
        [halfL * 0.52, 1.04],
      ],
      archetype.width * 0.72,
      0.09,
      0.1,
    );
    const cabinShell = new THREE.Mesh(cabinShellGeo, canopyMat);
    cabinShell.castShadow = true;
    nativeVisualGroup.add(cabinShell);

    // Arco de techo pintado + branquias de motor trasero
    const roofSpine = new THREE.Mesh(
      createSideExtrudedGeometry(
        [
          [-halfL * 0.52, 1.18],
          [-halfL * 0.24, 1.6],
          [halfL * 0.1, 1.6],
          [halfL * 0.22, 1.46],
          [-halfL * 0.18, 1.46],
        ],
        archetype.width * 0.46,
        0.05,
        0.06,
      ),
      hullMat,
    );
    nativeVisualGroup.add(roofSpine);

    for (let i = 0; i < 3; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(archetype.width * 0.48, 0.04, 0.18), carbonMat);
      louver.position.set(0, 1.38 - i * 0.08, -halfL * 0.34 - i * 0.24);
      louver.rotation.x = 0.22;
      nativeVisualGroup.add(louver);
    }

    // Pasos de rueda/alerones laterales anchos + faldones de fibra de carbono + cuchillas LED laterales (zona Trim)
    for (const side of [-1, 1] as const) {
      const fender = new THREE.Mesh(
        createSideExtrudedGeometry(
          [
            [-halfL * 0.88, 0.46],
            [-halfL * 0.72, 1.04],
            [halfL * 0.74, 0.96],
            [halfL * 0.92, 0.5],
          ],
          0.32,
          0.07,
          0.07,
        ),
        hullMat,
      );
      fender.position.set(side * (halfW - 0.1), 0, 0);
      fender.castShadow = true;
      nativeVisualGroup.add(fender);

      // Faldón lateral LED (Trim)
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, archetype.length * 0.84), ledTrim);
      sideBlade.position.set(side * (halfW + 0.08), 0.72, 0);
      nativeVisualGroup.add(sideBlade);

      // Tira de neón inferior lateral (Underglow)
      const underBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, archetype.length * 0.78), ledUnderglow);
      underBlade.position.set(side * (halfW - 0.16), 0.36, 0);
      nativeVisualGroup.add(underBlade);
    }

    // Splitter frontal agresivo + difusor trasero de carbono
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(archetype.width + 0.16, 0.09, 0.42), carbonMat);
    splitter.position.set(0, 0.44, halfL + 0.02);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(archetype.width * 0.92, 0.24, 0.34), carbonMat);
    diffuser.position.set(0, 0.5, -halfL - 0.02);
    nativeVisualGroup.add(splitter, diffuser);

    // Alerón trasero GT de doble soporte con placas LED (zona Trim)
    const wingBlade = new THREE.Mesh(
      createPlanExtrudedGeometry(
        [
          [-halfW - 0.08, 0.22],
          [halfW + 0.08, 0.22],
          [halfW + 0.02, -0.26],
          [-halfW - 0.02, -0.26],
        ],
        0.07,
        0.025,
      ),
      carbonMat,
    );
    wingBlade.position.set(0, 1.48, -halfL * 0.84);
    wingBlade.rotation.x = 0.14;
    wingBlade.castShadow = true;
    nativeVisualGroup.add(wingBlade);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.32), carbonMat);
      pylon.position.set(side * (halfW * 0.54), 1.26, -halfL * 0.82);
      pylon.rotation.x = -0.22;
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.52), ledTrim);
      endplate.position.set(side * (halfW + 0.08), 1.46, -halfL * 0.84);
      nativeVisualGroup.add(pylon, endplate);
    }

    // Barra óptica frontal futurista + colmillos LED (zona Headlights)
    const headBar = new THREE.Mesh(new THREE.BoxGeometry(archetype.width * 0.86, 0.09, 0.1), ledHeadlights);
    headBar.position.set(0, 0.78, halfL + 0.03);
    nativeVisualGroup.add(headBar);

    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), ledHeadlights);
      fang.position.set(side * (halfW * 0.72), 0.62, halfL + 0.02);
      fang.rotation.z = side * 0.35;
      nativeVisualGroup.add(fang);
    }

    // Barra trasera luminosa + doble propulsor turbo trasero (zona Thrusters)
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(archetype.width * 0.84, 0.11, 0.09), ledTrim);
    tailBar.position.set(0, 0.94, -halfL - 0.03);
    nativeVisualGroup.add(tailBar);

    for (const tx of [-0.52, 0.52]) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.42, 14), carbonMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(tx, 0.68, -halfL - 0.08);
      const glowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 12), ledThrusters);
      glowCore.rotation.x = Math.PI / 2;
      glowCore.position.set(tx, 0.68, -halfL - 0.26);
      nativeVisualGroup.add(exhaust, glowCore);
    }

    // 4 Repulsores antigravedad inclinados con anillos LED (zona Underglow)
    const thrusterPos: [number, number][] = [
      [-halfW * 0.92, halfL * 0.62],
      [halfW * 0.92, halfL * 0.62],
      [-halfW * 0.92, -halfL * 0.62],
      [halfW * 0.92, -halfL * 0.62],
    ];
    for (const [tx, tz] of thrusterPos) {
      const podGroup = new THREE.Group();
      podGroup.position.set(tx, 0.38, tz);
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.24, 14), carbonMat);
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 8, 18), ledUnderglow);
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = -0.1;
      const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.06, 12), ledUnderglow);
      coreDisc.position.y = -0.12;
      podGroup.add(housing, glowRing, coreDisc);
      nativeVisualGroup.add(podGroup);
      wheels.push(podGroup);
    }

    // Letrero TAXI 707 si aplica
    if (isTaxi) {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.24, 0.36),
        makeLedMat('#ffc83d', 1.85),
      );
      sign.position.set(0, 1.78, 0.02);
      nativeVisualGroup.add(sign);
    }

    // Calcomanías (cofre inclinado + flancos izquierdo y derecho)
    const decalMat = makeDecalMat(isTaxi ? null : textures.decals.dragon_707, 0.92);
    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.48), decalMat);
    hoodDecal.rotation.x = -Math.PI / 2 + 0.16;
    hoodDecal.position.set(0, 1.15, halfL * 0.56);

    const sideDecalL = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.52), decalMat);
    sideDecalL.rotation.y = -Math.PI / 2;
    sideDecalL.position.set(-halfW - 0.1, 0.82, 0.05);

    const sideDecalR = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.52), decalMat);
    sideDecalR.rotation.y = Math.PI / 2;
    sideDecalR.position.set(halfW + 0.1, 0.82, 0.05);
    nativeVisualGroup.add(hoodDecal, sideDecalL, sideDecalR);

    let beaconLeft: THREE.Mesh | undefined;
    let beaconRight: THREE.Mesh | undefined;
    if (archetype.isPolice) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.24), carbonMat);
      bar.position.set(0, 1.66, -0.05);
      nativeVisualGroup.add(bar);

      beaconLeft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10),
        makeLedMat(0xff2222, 1.5),
      );
      beaconLeft.position.set(-0.36, 1.78, -0.05);

      beaconRight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10),
        makeLedMat(0x2266ff, 1.5),
      );
      beaconRight.position.set(0.36, 1.78, -0.05);
      nativeVisualGroup.add(beaconLeft, beaconRight);
    }

    const customHandles: VehicleCustomHandles = {
      nativeVisualGroup,
      customGlbGroup,
      hullMaterials: [hullMat],
      holoUniforms,
      decalMeshes: [hoodDecal, sideDecalL, sideDecalR],
      decalMaterials: [decalMat],
      ledMaterials: {
        underglow: [ledUnderglow],
        trim: [ledTrim],
        headlights: [ledHeadlights],
        thrusters: [ledThrusters],
      },
    };
    if (!isTaxi) {
      applyVehicleCustomization(customHandles, DEFAULT_VEHICLE_CUSTOM.hover707, textures);
    } else {
      hoodDecal.visible = false;
      sideDecalL.visible = false;
      sideDecalR.visible = false;
    }

    return { group, chassisGroup, customHandles, wheels, beaconLeft, beaconRight };
  }

  // =========================================================================
  // 4. CLÁSICOS SONORA 1958 (Sedán, Pickup, Roadster, Patrulla)
  // =========================================================================
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.28,
    metalness: 0.42,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: archetype.roofColor,
    roughness: 0.3,
    metalness: 0.3,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaef,
    roughness: 0.14,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a3040,
    roughness: 0.1,
    metalness: 0.6,
    clearcoat: 1.0,
  });

  const lowerHull = new THREE.Mesh(
    new THREE.BoxGeometry(archetype.width, 0.68, archetype.length),
    bodyMat,
  );
  lowerHull.position.y = 0.66;
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  nativeVisualGroup.add(lowerHull);

  if (archetype.id === 'pickup58') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(archetype.width - 0.18, 0.64, 1.75), roofMat);
    cab.position.set(0, 1.3, 0.45);
    cab.castShadow = true;
    nativeVisualGroup.add(cab);

    const bedFloor = new THREE.Mesh(
      new THREE.BoxGeometry(archetype.width - 0.24, 0.12, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.9 }),
    );
    bedFloor.position.set(0, 0.96, -1.25);
    nativeVisualGroup.add(bedFloor);
  } else if (archetype.id === 'roadster58') {
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(archetype.width - 0.24, 0.42, 0.12), glassMat);
    windshield.position.set(0, 1.18, 0.65);
    windshield.rotation.x = -0.32;
    nativeVisualGroup.add(windshield);

    const interior = new THREE.Mesh(
      new THREE.BoxGeometry(archetype.width - 0.34, 0.28, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x6b2f1c, roughness: 0.78 }),
    );
    interior.position.set(0, 1.0, -0.2);
    nativeVisualGroup.add(interior);
  } else {
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(archetype.width - 0.22, 0.54, archetype.length * 0.48),
      roofMat,
    );
    cabin.position.set(0, 1.26, -0.08);
    cabin.castShadow = true;
    nativeVisualGroup.add(cabin);

    const glassWrap = new THREE.Mesh(
      new THREE.BoxGeometry(archetype.width - 0.18, 0.4, archetype.length * 0.44),
      glassMat,
    );
    glassWrap.position.set(0, 1.22, -0.08);
    nativeVisualGroup.add(glassWrap);
  }

  const finGeo = new THREE.BoxGeometry(0.14, 0.36, 1.28);
  const leftFin = new THREE.Mesh(finGeo, bodyMat);
  leftFin.position.set(-archetype.width * 0.45, 1.1, -archetype.length * 0.34);
  const rightFin = new THREE.Mesh(finGeo, bodyMat);
  rightFin.position.set(archetype.width * 0.45, 1.1, -archetype.length * 0.34);
  nativeVisualGroup.add(leftFin, rightFin);

  const bumperGeo = new THREE.BoxGeometry(archetype.width + 0.1, 0.2, 0.24);
  const frontBumper = new THREE.Mesh(bumperGeo, chromeMat);
  frontBumper.position.set(0, 0.5, archetype.length * 0.5 + 0.04);
  const rearBumper = new THREE.Mesh(bumperGeo, chromeMat);
  rearBumper.position.set(0, 0.5, -archetype.length * 0.5 - 0.04);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(archetype.width * 0.62, 0.22, 0.08), chromeMat);
  grille.position.set(0, 0.76, archetype.length * 0.5 + 0.01);
  nativeVisualGroup.add(frontBumper, rearBumper, grille);

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff4c2,
    emissive: 0xffe49c,
    emissiveIntensity: 0.85,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xd92626,
    emissive: 0xff2626,
    emissiveIntensity: 1.2,
  });

  const headGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12);
  headGeo.rotateX(Math.PI / 2);
  const hl = new THREE.Mesh(headGeo, headMat);
  hl.position.set(-archetype.width * 0.36, 0.78, archetype.length * 0.5 + 0.01);
  const hr = new THREE.Mesh(headGeo, headMat);
  hr.position.set(archetype.width * 0.36, 0.78, archetype.length * 0.5 + 0.01);

  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.08), tailMat);
  tl.position.set(-archetype.width * 0.38, 0.9, -archetype.length * 0.5 - 0.01);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.08), tailMat);
  tr.position.set(archetype.width * 0.38, 0.9, -archetype.length * 0.5 - 0.01);
  nativeVisualGroup.add(hl, hr, tl, tr);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9 });
  const whitewallMat = new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.65 });
  const wheelOffsets: [number, number][] = [
    [-archetype.width * 0.48, archetype.length * 0.31],
    [archetype.width * 0.48, archetype.length * 0.31],
    [-archetype.width * 0.48, -archetype.length * 0.31],
    [archetype.width * 0.48, -archetype.length * 0.31],
  ];

  for (const [wx, wz] of wheelOffsets) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, 0.38, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const whitewall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.275, 14),
      whitewallMat,
    );
    whitewall.rotation.z = Math.PI / 2;
    wheelGroup.add(whitewall);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.29, 12), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);

    group.add(wheelGroup);
    wheels.push(wheelGroup);
  }

  let beaconLeft: THREE.Mesh | undefined;
  let beaconRight: THREE.Mesh | undefined;
  if (archetype.isPolice) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.24), chromeMat);
    bar.position.set(0, 1.58, -0.05);
    nativeVisualGroup.add(bar);

    beaconLeft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10),
      makeLedMat(0xff2222, 1.5),
    );
    beaconLeft.position.set(-0.36, 1.72, -0.05);

    beaconRight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10),
      makeLedMat(0x2266ff, 1.5),
    );
    beaconRight.position.set(0.36, 1.72, -0.05);
    nativeVisualGroup.add(beaconLeft, beaconRight);
  }

  return { group, chassisGroup, wheels, beaconLeft, beaconRight };
}

export function createCardonCactus(textures: TextureLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.cactusSkin,
    roughness: 0.88,
    metalness: 0.02,
  });

  const mainHeight = 5.4 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * scale, 0.42 * scale, mainHeight, 9),
    mat,
  );
  trunk.position.y = mainHeight * 0.5;
  trunk.castShadow = true;
  g.add(trunk);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 8, 6), mat);
  cap.position.y = mainHeight;
  g.add(cap);

  const armBaseL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * scale, 0.24 * scale, 1.15 * scale, 8),
    mat,
  );
  armBaseL.rotation.z = Math.PI / 2;
  armBaseL.position.set(-0.65 * scale, mainHeight * 0.45, 0);
  const armUpL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * scale, 0.23 * scale, 2.2 * scale, 8),
    mat,
  );
  armUpL.position.set(-1.12 * scale, mainHeight * 0.45 + 1.0 * scale, 0);
  armUpL.castShadow = true;
  g.add(armBaseL, armUpL);

  const armBaseR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21 * scale, 0.23 * scale, 1.0 * scale, 8),
    mat,
  );
  armBaseR.rotation.z = -Math.PI / 2;
  armBaseR.position.set(0.58 * scale, mainHeight * 0.58, 0.1 * scale);
  const armUpR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19 * scale, 0.22 * scale, 1.85 * scale, 8),
    mat,
  );
  armUpR.position.set(1.0 * scale, mainHeight * 0.58 + 0.85 * scale, 0.1 * scale);
  armUpR.castShadow = true;
  g.add(armBaseR, armUpR);

  return g;
}

export function createPalmTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7d5d3f, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a3e,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  let curY = 0;
  let curX = 0;
  for (let i = 0; i < 5; i++) {
    const segH = 1.65 * scale;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry((0.28 - i * 0.03) * scale, (0.32 - i * 0.03) * scale, segH, 7),
      trunkMat,
    );
    seg.position.set(curX, curY + segH * 0.5, 0);
    seg.rotation.z = -0.05 * i;
    seg.castShadow = true;
    g.add(seg);
    curY += segH - 0.08 * scale;
    curX += 0.12 * i * scale;
  }

  const crown = new THREE.Group();
  crown.position.set(curX, curY, 0);
  for (let f = 0; f < 6; f++) {
    const angle = (f / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.08 * scale, 3.1 * scale), frondMat);
    frond.position.set(Math.sin(angle) * 1.45 * scale, 0.12 * scale, Math.cos(angle) * 1.45 * scale);
    frond.rotation.y = angle;
    frond.rotation.x = 0.32;
    frond.castShadow = true;
    crown.add(frond);
  }
  g.add(crown);
  return g;
}

export function createAdobeHouse(
  textures: TextureLibrary,
  width: number,
  depth: number,
  floors: 1 | 2,
  variantIndex: number,
): THREE.Group {
  const g = new THREE.Group();
  const adobeTextures = [
    textures.adobeWarm,
    textures.adobeOchre,
    textures.adobeCream,
    textures.adobeTerracotta,
  ];
  const wallMat = new THREE.MeshStandardMaterial({
    map: adobeTextures[variantIndex % adobeTextures.length],
    roughness: 0.9,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8d5236, roughness: 0.88 });
  const height = floors === 1 ? 4.2 : 7.8;

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.55, depth + 0.35), roofMat);
  parapet.position.y = height + 0.25;
  parapet.castShadow = true;
  g.add(parapet);

  for (let i = -1; i <= 1; i++) {
    const viga = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, depth + 0.9), trimMat);
    viga.position.set(i * (width * 0.28), height - 0.35, 0);
    g.add(viga);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.35, 0.22), trimMat);
  door.position.set(0, 1.18, depth / 2 + 0.06);
  g.add(door);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.18, 1.6), roofMat);
  awning.position.set(0, 3.1, depth / 2 + 0.8);
  awning.rotation.x = 0.14;
  awning.castShadow = true;
  g.add(awning);

  return g;
}

export function createCityBuilding(
  textures: TextureLibrary,
  width: number,
  depth: number,
  height: number,
  style: 'hermosillo' | 'cdmx',
  tintHex = 0xffffff,
): THREE.Group {
  const g = new THREE.Group();
  const tex = style === 'cdmx' ? textures.cdmxSkyscraper : textures.cityFacade;
  const facadeMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: tintHex,
    roughness: style === 'cdmx' ? 0.42 : 0.78,
    metalness: style === 'cdmx' ? 0.32 : 0.08,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: style === 'cdmx' ? 0xcfc9bc : 0xbca98b,
    roughness: 0.82,
  });

  const baseH = Math.min(4.5, height * 0.28);
  const podium = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, baseH, depth + 0.5), concreteMat);
  podium.position.y = baseH / 2;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  const towerH = Math.max(4, height - baseH);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(width, towerH, depth), facadeMat);
  tower.position.y = baseH + towerH / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 1.4, depth * 0.68), concreteMat);
  crown.position.y = height + 0.7;
  crown.castShadow = true;
  g.add(crown);

  if (style === 'cdmx' && height > 24) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.35, 6.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xdfe4e8, roughness: 0.25, metalness: 0.85 }),
    );
    spire.position.y = height + 4.5;
    g.add(spire);
  }

  return g;
}

// Dron de Combate 3D (Explorador, Interceptor veloz y Ejecutor Pesado Boss) con cel-shading y reflector dinámico
export function createPoliceDroneModel(
  isRogue = false,
  role: 'scout' | 'interceptor' | 'enforcer' = 'scout',
): {
  group: THREE.Group;
  ring: THREE.Object3D;
  beaconLeft: THREE.Mesh;
  beaconRight: THREE.Mesh;
  eyeMesh: THREE.Mesh;
  searchlightPivot: THREE.Group;
  searchlightBeam: THREE.Mesh;
} {
  const group = new THREE.Group();
  const isBoss = role === 'enforcer';
  const isFast = role === 'interceptor';

  const hullColor = isBoss ? 0x2b1124 : isFast ? 0x162238 : isRogue ? 0x281730 : 0x1a2030;
  const hullMat = createCelMaterial(hullColor);
  const trimMat = createCelMaterial(isBoss ? 0xe6b84c : 0xa5b4cf);
  const eyeColor = isBoss ? 0xffaa00 : isFast ? 0xff2e93 : isRogue ? 0xff9f1c : 0xff2244;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });

  // 1. Casco curvo cel-shaded con contorno de tinta
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 14), hullMat);
  core.scale.set(isFast ? 1.25 : 1.12, 0.7, isFast ? 1.48 : 1.25);
  addInkOutline(core, 1.06);
  group.add(core);

  // 2. Anillo giroscópico de estabilización (doble en Ejecutor Boss)
  const ring = new THREE.Group();
  const gyroTorus = new THREE.Mesh(new THREE.TorusGeometry(1.42, isBoss ? 0.12 : 0.085, 10, 26), trimMat);
  gyroTorus.rotation.x = Math.PI / 2;
  addInkOutline(gyroTorus, 1.06);
  ring.add(gyroTorus);

  if (isBoss) {
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.08, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xff528b }),
    );
    outerRing.rotation.x = Math.PI / 2;
    ring.add(outerRing);
  }

  for (let i = 0; i < (isBoss ? 6 : 4); i++) {
    const a = (i / (isBoss ? 6 : 4)) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 8), hullMat);
    fin.rotation.z = Math.PI / 2;
    fin.position.set(Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42);
    fin.rotation.y = -a;
    ring.add(fin);
  }
  group.add(ring);

  // 3. Ojo óptico frontal
  const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(isBoss ? 0.42 : 0.32, 14, 12), eyeMat);
  eyeMesh.position.set(0, -0.05, 1.06);
  group.add(eyeMesh);

  // 4. Balizas luminosas
  const beaconLeft = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.16, 6, 10),
    new THREE.MeshBasicMaterial({ color: isRogue || isBoss ? 0xff2e93 : 0xff2244 }),
  );
  beaconLeft.position.set(-0.64, 0.62, 0.1);
  const beaconRight = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.16, 6, 10),
    new THREE.MeshBasicMaterial({ color: isBoss ? 0xffc83d : isRogue ? 0xffc83d : 0x00d8ff }),
  );
  beaconRight.position.set(0.64, 0.62, 0.1);
  group.add(beaconLeft, beaconRight);

  // 5. Cañones inferiores curvos
  for (const sx of [-0.52, 0.52]) {
    const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.68, 6, 10), trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(sx, -0.48, 0.62);
    group.add(barrel);
  }

  // 6. Gimbal articulado para reflector volumétrico dinámico (+Z apunta al objetivo)
  const searchlightPivot = new THREE.Group();
  searchlightPivot.position.set(0, -0.56, 0.35);

  const lensHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.34, 12), trimMat);
  lensHousing.rotation.x = Math.PI / 2;
  searchlightPivot.add(lensHousing);

  const beamLen = isBoss ? 22 : 16.5;
  const beamRadius = isBoss ? 4.4 : 3.1;
  const beamGeo = new THREE.ConeGeometry(beamRadius, beamLen, 16, 1, true);
  beamGeo.translate(0, -beamLen / 2, 0);
  beamGeo.rotateX(-Math.PI / 2);

  const searchlightBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: isBoss ? 0xff7733 : isFast ? 0xff4da6 : isRogue ? 0xffa629 : 0x00d8ff,
      transparent: true,
      opacity: isBoss ? 0.18 : 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  searchlightPivot.add(searchlightBeam);
  group.add(searchlightPivot);

  if (isBoss) {
    group.scale.setScalar(1.52);
  } else if (isFast) {
    group.scale.setScalar(0.95);
  }

  return { group, ring, beaconLeft, beaconRight, eyeMesh, searchlightPivot, searchlightBeam };
}

export function createWeaponMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  if (weaponId === 'fists') return g;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.26, metalness: 0.86 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3d1e, roughness: 0.75 });
  const cyberMat = new THREE.MeshStandardMaterial({ color: 0x1c2135, roughness: 0.22, metalness: 0.84 });

  if (weaponId === 'revolver') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.32), metalMat);
    barrel.position.set(0, 0.04, 0.14);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), woodMat);
    grip.position.set(0, -0.04, 0);
    grip.rotation.x = 0.25;
    g.add(barrel, grip);
  } else if (weaponId === 'shotgun') {
    const barrel = new THREE.CylinderGeometry(0.032, 0.036, 0.72, 8);
    const barrelMesh = new THREE.Mesh(barrel, metalMat);
    barrelMesh.rotation.x = Math.PI / 2;
    barrelMesh.position.set(0, 0.05, 0.28);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.34), woodMat);
    stock.position.set(0, 0.01, -0.1);
    g.add(barrelMesh, stock);
  } else if (weaponId === 'plasma') {
    const neonCyan = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.0,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.38), cyberMat);
    body.position.set(0, 0.04, 0.16);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.34), neonCyan);
    rail.position.set(0, 0.085, 0.18);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.085), cyberMat);
    grip.position.set(0, -0.04, 0.01);
    grip.rotation.x = 0.22;
    g.add(body, rail, grip);
  } else if (weaponId === 'emp') {
    const neonMag = new THREE.MeshStandardMaterial({
      color: 0xff2e93,
      emissive: 0xff2e93,
      emissiveIntensity: 2.0,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.72), cyberMat);
    chassis.position.set(0, 0.04, 0.24);
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 14), neonMag);
    coil1.position.set(0, 0.05, 0.42);
    const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 14), neonMag);
    coil2.position.set(0, 0.05, 0.54);
    g.add(chassis, coil1, coil2);
  } else if (weaponId === 'gravity') {
    const neonViolet = new THREE.MeshStandardMaterial({
      color: 0xb388ff,
      emissive: 0xb388ff,
      emissiveIntensity: 2.2,
    });
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.76, 10), cyberMat);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, 0.05, 0.26);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 1), neonViolet);
    orb.position.set(0, 0.05, 0.66);
    g.add(cannon, orb);
  }

  return g;
}
