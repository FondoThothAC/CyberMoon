// Mundo abierto Sonora 1958: Bahía de Kino, Mar de Cortés, Corredor Carretero, Hermosillo y CDMX
import * as THREE from 'three';
import type { TextureLibrary } from './textures';
import type { BoxCollider, ShopItem } from './types';
import {
  createAdobeHouse,
  createCardonCactus,
  createCityBuilding,
  createPalmTree,
} from './models';

export interface SonoraWorldData {
  group: THREE.Group;
  colliders: BoxCollider[];
  oceanMesh: THREE.Mesh;
  orbitalPortalPos: THREE.Vector3;
  portalBeacon: THREE.Mesh;
  roadLanes: { axis: 'x' | 'z'; coord: number; min: number; max: number; dir: number }[];
  sidewalks: { axis: 'x' | 'z'; coord: number; min: number; max: number }[];
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'biz_mariscos',
    type: 'business',
    name: 'Mariscos El Cardón',
    zone: 'Bahía de Kino',
    price: 1200,
    incomePerTick: 180,
    description: 'Palapa pesquera frente al malecón. Genera $180 MXN cada 20 s.',
    worldPos: { x: -158, z: -18 },
  },
  {
    id: 'biz_taller',
    type: 'business',
    name: 'Taller Mecánico El Yaqui',
    zone: 'Hermosillo',
    price: 2200,
    incomePerTick: 320,
    description: 'Taller de autos clásicos junto a la Carretera 100. Genera $320 MXN cada 20 s.',
    worldPos: { x: 24, z: -48 },
  },
  {
    id: 'biz_cine',
    type: 'business',
    name: 'Cine Sonora 58',
    zone: 'Hermosillo',
    price: 3600,
    incomePerTick: 520,
    description: 'Teatro art déco del centro. Genera $520 MXN cada 20 s.',
    worldPos: { x: 68, z: 36 },
  },
  {
    id: 'car_pickup',
    type: 'vehicle',
    name: 'Troca Yaqui 58',
    zone: 'Entrega inmediata',
    price: 900,
    vehicleArchetypeId: 'pickup58',
    description: 'Camioneta resistente ideal para el desierto y entregas.',
  },
  {
    id: 'car_roadster',
    type: 'vehicle',
    name: 'Kino Roadster Convertible',
    zone: 'Entrega inmediata',
    price: 1800,
    vehicleArchetypeId: 'roadster58',
    description: 'Descapotable ágil para carreras costeras y persecuciones.',
  },
  {
    id: 'car_turbo',
    type: 'vehicle',
    name: 'Deportivo CDMX Turbo',
    zone: 'Entrega inmediata',
    price: 3200,
    vehicleArchetypeId: 'turboCdmx',
    description: 'El coche más veloz de 1958, pintado en oro metálico.',
  },
];

// Determina el nombre de la zona actual en Sonora 1958 según posición (x, z)
export function getSonoraZoneName(x: number, z: number): string {
  if (x < -194) return 'Mar de Cortés';
  if (x < -75) return 'Bahía de Kino (1958)';
  if (x < -5) return 'Corredor Carretero 100';
  if (x < 145) return 'Hermosillo, Sonora';
  if (x < 195) return 'Autopista al Distrito';
  return 'CDMX — Distrito Metropolitano';
}

export function buildSonoraWorld(textures: TextureLibrary): SonoraWorldData {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];

  // 1. Terreno base amplio del desierto de Sonora (extendido hacia el horizonte)
  const desertGeo = new THREE.PlaneGeometry(1800, 1800);
  const desertMat = new THREE.MeshStandardMaterial({
    map: textures.desertSand,
    roughness: 0.94,
    metalness: 0.02,
  });
  const desertGround = new THREE.Mesh(desertGeo, desertMat);
  desertGround.rotation.x = -Math.PI / 2;
  desertGround.position.y = 0;
  desertGround.receiveShadow = true;
  group.add(desertGround);

  // 2. Mar de Cortés al oeste (x < -192)
  const oceanGeo = new THREE.PlaneGeometry(620, 1800, 12, 12);
  const oceanMat = new THREE.MeshStandardMaterial({
    map: textures.oceanWater,
    roughness: 0.22,
    metalness: 0.35,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(-502, 0.04, 0);
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // Franja de playa de arena clara junto al malecón
  const beachMat = new THREE.MeshStandardMaterial({ color: 0xe6c792, roughness: 0.95 });
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(34, 900), beachMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(-186, 0.02, 0);
  beach.receiveShadow = true;
  group.add(beach);

  // 3. Muelle pesquero de madera y pangas en Bahía de Kino
  const pierMat = new THREE.MeshStandardMaterial({ map: textures.woodPier, roughness: 0.88 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(46, 0.55, 8.5), pierMat);
  pierDeck.position.set(-206, 0.72, 18);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  group.add(pierDeck);

  // Pilotes del muelle
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4e3522, roughness: 0.92 });
  for (let px = -226; px <= -186; px += 8) {
    for (const pz of [14.4, 21.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.2, 7), postMat);
      post.position.set(px, 0.2, pz);
      group.add(post);
    }
  }

  // Dos pangas pesqueras amarradas junto al muelle
  const pangaMat = new THREE.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.55 });
  const pangaTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e6c88, roughness: 0.5 });
  for (const [bx, bz] of [
    [-212, 8.5],
    [-218, 28.5],
  ]) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 2.1), pangaMat);
    hull.position.y = 0.45;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.2, 2.15), pangaTrimMat);
    stripe.position.y = 0.72;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.5), pangaTrimMat);
    cabin.position.set(-0.8, 1.2, 0);
    boat.add(hull, stripe, cabin);
    boat.position.set(bx, 0.05, bz);
    boat.rotation.y = 0.12;
    group.add(boat);
  }

  // 4. Red de carreteras y avenidas asfaltadas (offset Y >= 0.05 para evitar Z-fighting)
  const addRoad = (x: number, z: number, width: number, length: number, alongX: boolean) => {
    const tex = textures.asphaltRoad.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, Math.round(length / 18)));
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.86,
      metalness: 0.05,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    road.rotation.x = -Math.PI / 2;
    if (alongX) road.rotation.z = Math.PI / 2;
    road.position.set(x, 0.06, z);
    road.receiveShadow = true;
    group.add(road);
  };

  // Carretera 100 principal Este-Oeste (Kino -> Hermosillo -> CDMX)
  addRoad(70, 0, 16, 485, true);
  // Malecón Norte-Sur de Bahía de Kino
  addRoad(-158, 0, 14, 220, false);
  // Avenidas de Hermosillo (Norte-Sur y paralela)
  addRoad(35, 0, 14, 240, false);
  addRoad(100, 0, 14, 240, false);
  addRoad(68, -75, 13, 150, true);
  addRoad(68, 75, 13, 150, true);
  // Avenidas densas de CDMX (Este)
  addRoad(225, 0, 16, 280, false);
  addRoad(290, 0, 16, 280, false);
  addRoad(258, -88, 14, 165, true);
  addRoad(258, 88, 14, 165, true);

  // 5. Banquetas para peatones
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.9,
  });
  const addSidewalk = (x: number, z: number, w: number, l: number) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, l), sidewalkMat);
    sw.position.set(x, 0.11, z);
    sw.receiveShadow = true;
    group.add(sw);
  };

  // Banquetas Kino
  addSidewalk(-149, 0, 4.2, 200);
  addSidewalk(-167, 0, 4.2, 200);
  // Banquetas Hermosillo
  addSidewalk(26, 0, 4.2, 220);
  addSidewalk(44, 0, 4.2, 220);
  addSidewalk(91, 0, 4.2, 220);
  addSidewalk(109, 0, 4.2, 220);
  // Banquetas CDMX
  addSidewalk(215, 0, 4.8, 250);
  addSidewalk(235, 0, 4.8, 250);
  addSidewalk(280, 0, 4.8, 250);
  addSidewalk(300, 0, 4.8, 250);

  // Función auxiliar para registrar edificio + caja de colisión
  const placeBuilding = (
    mesh: THREE.Object3D,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rotY = 0,
    label?: string,
  ) => {
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    const halfW = rotY === Math.PI / 2 || rotY === -Math.PI / 2 ? d / 2 : w / 2;
    const halfD = rotY === Math.PI / 2 || rotY === -Math.PI / 2 ? w / 2 : d / 2;
    colliders.push({
      minX: x - halfW - 0.35,
      maxX: x + halfW + 0.35,
      minZ: z - halfD - 0.35,
      maxZ: z + halfD + 0.35,
      height: h,
      label,
    });
  };

  // 6. BAHÍA DE KINO — Casas de adobe de 1 y 2 plantas frente al Mar de Cortés
  const kinoHouses: [number, number, number, number, 1 | 2, number, number][] = [
    [-136, -68, 12, 10, 1, 0, -Math.PI / 2],
    [-136, -44, 13, 10, 2, 1, -Math.PI / 2],
    [-136, -22, 12, 10, 1, 2, -Math.PI / 2],
    [-136, 26, 13, 11, 2, 3, -Math.PI / 2],
    [-136, 52, 12, 10, 1, 0, -Math.PI / 2],
    [-136, 76, 14, 11, 2, 1, -Math.PI / 2],
    [-112, -55, 12, 10, 1, 2, Math.PI],
    [-112, -26, 13, 10, 1, 3, 0],
    [-112, 30, 14, 10, 2, 0, Math.PI],
    [-112, 62, 12, 10, 1, 1, 0],
    [-176, -54, 10, 9, 1, 2, Math.PI / 2],
    [-176, -22, 11, 10, 1, 3, Math.PI / 2], // Mariscos El Cardón
    [-176, 48, 11, 10, 1, 0, Math.PI / 2],
  ];
  kinoHouses.forEach(([x, z, w, d, floors, variant, rot]) => {
    const house = createAdobeHouse(textures, w, d, floors, variant);
    placeBuilding(house, x, z, w, d, floors === 1 ? 4.8 : 8.4, rot, 'Bahía de Kino');
  });

  // 7. HERMOSILLO — Edificios coloniales, comercio 1958, Cine Sonora y Comandancia
  const hermosilloBlocks: [number, number, number, number, number, number][] = [
    [12, -52, 16, 14, 11, 0xf2e4cc],
    [12, -26, 15, 12, 9, 0xe8d0aa],
    [12, 28, 16, 14, 10, 0xf4ead6],
    [12, 56, 16, 13, 13, 0xdfb98a],
    [68, -46, 20, 15, 14, 0xebd7b7], // Plaza norte
    [68, -22, 18, 12, 10, 0xf5ece0],
    [68, 34, 22, 15, 16, 0xe5b887], // Cine Sonora 58
    [68, 56, 18, 13, 11, 0xded2bd],
    [124, -50, 16, 14, 13, 0xe6d5bc],
    [124, -24, 15, 12, 11, 0xf0e1c6],
    [124, 26, 17, 14, 15, 0xd8c3a5], // Comandancia
    [124, 54, 16, 13, 12, 0xe9cfa4],
  ];
  hermosilloBlocks.forEach(([x, z, w, d, h, tint]) => {
    const b = createCityBuilding(textures, w, d, h, 'hermosillo', tint);
    placeBuilding(b, x, z, w, d, h + 1.5, 0, 'Hermosillo');
  });

  // Gasolinera La Posta en el Corredor Carretero 100
  const gasStation = createAdobeHouse(textures, 14, 9, 1, 2);
  placeBuilding(gasStation, -48, -24, 14, 9, 4.8, 0, 'Gasolinera La Posta');
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(15, 0.45, 7),
    new THREE.MeshStandardMaterial({ color: 0xc23a2b, roughness: 0.45 }),
  );
  canopy.position.set(-48, 4.2, -15);
  canopy.castShadow = true;
  group.add(canopy);
  for (const px of [-54, -42]) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4ead6, roughness: 0.6 }),
    );
    col.position.set(px, 2.1, -15);
    group.add(col);
  }

  // 8. CDMX — Distrito Metropolitano más denso con edificios altos y glorieta monumental
  const cdmxTowers: [number, number, number, number, number, number][] = [
    [200, -56, 18, 18, 34, 0xdce3e6],
    [200, -26, 16, 16, 26, 0xe8e2d5],
    [200, 28, 18, 18, 30, 0xd5dce0],
    [200, 58, 17, 16, 24, 0xede4d3],
    [258, -56, 20, 18, 46, 0xcfdbe0], // Torre Latino-inspirada original
    [258, -26, 18, 15, 29, 0xe5dfd0],
    [258, 28, 19, 16, 38, 0xd8e0e4],
    [258, 58, 18, 17, 32, 0xeae0cf],
    [320, -64, 20, 20, 42, 0xdbe2e5],
    [320, -28, 18, 16, 35, 0xe7dfd1],
    [320, 28, 20, 18, 48, 0xcad6dc],
    [320, 62, 18, 18, 30, 0xebe3d5],
    [258, -118, 22, 18, 28, 0xddd7cb],
    [258, 118, 22, 18, 33, 0xd4dde2],
  ];
  cdmxTowers.forEach(([x, z, w, d, h, tint]) => {
    const tower = createCityBuilding(textures, w, d, h, 'cdmx', tint);
    placeBuilding(tower, x, z, w, d, h + 2, 0, 'CDMX');
  });

  // Columna monumental en la glorieta de entrada a CDMX (x=176, z=0) -> al lado sur (z=-26) para dejar libre la carretera
  const monumentBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 6.2, 2.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.72 }),
  );
  monumentBase.position.set(174, 1.1, -34);
  const monumentCol = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.4, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.55 }),
  );
  monumentCol.position.set(174, 12, -34);
  const monumentTop = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.9, 0),
    new THREE.MeshStandardMaterial({ color: 0xd9a432, roughness: 0.22, metalness: 0.88 }),
  );
  monumentTop.position.set(174, 23.4, -34);
  group.add(monumentBase, monumentCol, monumentTop);

  // 9. Vegetación: Palmeras en el malecón de Bahía de Kino y Cardones en el desierto
  for (let z = -95; z <= 95; z += 18) {
    if (Math.abs(z - 18) < 12) continue; // Dejar libre entrada al muelle
    const palm = createPalmTree(0.92 + ((Math.abs(z) * 13) % 10) * 0.03);
    palm.position.set(-171, 0, z);
    palm.rotation.y = (z * 0.7) % (Math.PI * 2);
    group.add(palm);
  }

  // Cardones sonorenses a lo largo del Corredor Carretero y periferia del desierto
  const seeded = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < 64; i++) {
    const cx = -120 + seeded(i * 3) * 460;
    const cz = -210 + seeded(i * 3 + 1) * 420;
    // Evitar carreteras principales y zonas densas de edificios
    if (Math.abs(cz) < 20) continue;
    if (cx > -10 && cx < 142 && Math.abs(cz) < 92) continue;
    if (cx > 180 && cx < 345 && Math.abs(cz) < 135) continue;
    if (cx < -100 && Math.abs(cz) < 95) continue;

    const cactus = createCardonCactus(textures, 0.85 + seeded(i * 3 + 2) * 0.55);
    cactus.position.set(cx, 0, cz);
    cactus.rotation.y = seeded(i * 7) * Math.PI * 2;
    group.add(cactus);
  }

  // 10. Perímetro natural: Sierras y mesas rojizas de Sonora rodeando el horizonte
  const mesaMat = new THREE.MeshStandardMaterial({
    color: 0xa4623e,
    roughness: 0.94,
    metalness: 0.02,
  });
  for (let i = 0; i < 28; i++) {
    const angle = -Math.PI * 0.45 + (i / 27) * Math.PI * 1.15; // Arco norte-este-sur (dejando el mar al oeste)
    const dist = 460 + seeded(i * 11) * 120;
    const mx = 70 + Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    const mHeight = 42 + seeded(i * 17) * 68;
    const mRad = 48 + seeded(i * 23) * 45;
    const mesa = new THREE.Mesh(
      new THREE.CylinderGeometry(mRad * 0.58, mRad, mHeight, 7),
      mesaMat,
    );
    mesa.position.set(mx, mHeight * 0.48, mz);
    mesa.rotation.y = seeded(i * 5) * Math.PI;
    group.add(mesa);
  }

  // 11. Plataforma de Lanzamiento / Portal al DLC "Ciudad Orbital" en el borde norte de Kino
  const orbitalPortalPos = new THREE.Vector3(-82, 0, -56);
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 9.8, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x2c3342, roughness: 0.45, metalness: 0.72 }),
  );
  padBase.position.set(orbitalPortalPos.x, 0.4, orbitalPortalPos.z);
  const padRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.8, 0.32, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(orbitalPortalPos.x, 0.9, orbitalPortalPos.z);

  const portalBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.1, 0),
    new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 1.1,
      roughness: 0.18,
      metalness: 0.65,
    }),
  );
  portalBeacon.position.set(orbitalPortalPos.x, 4.4, orbitalPortalPos.z);
  group.add(padBase, padRing, portalBeacon);

  // Marcadores visuales de negocios comprables
  for (const item of SHOP_ITEMS) {
    if (item.type === 'business' && item.worldPos) {
      const marker = new THREE.Mesh(
        new THREE.TorusGeometry(1.8, 0.18, 8, 20),
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 0.9,
        }),
      );
      marker.rotation.x = Math.PI / 2;
      marker.position.set(item.worldPos.x, 0.35, item.worldPos.z);
      group.add(marker);
    }
  }

  // Carriles de tráfico para autos IA
  const roadLanes = [
    { axis: 'x' as const, coord: 3.8, min: -148, max: 300, dir: 1 },
    { axis: 'x' as const, coord: -3.8, min: -148, max: 300, dir: -1 },
    { axis: 'z' as const, coord: -154.6, min: -92, max: 92, dir: 1 },
    { axis: 'z' as const, coord: 38.6, min: -102, max: 102, dir: 1 },
    { axis: 'z' as const, coord: 96.4, min: -102, max: 102, dir: -1 },
    { axis: 'z' as const, coord: 229.0, min: -118, max: 118, dir: 1 },
    { axis: 'z' as const, coord: 286.0, min: -118, max: 118, dir: -1 },
  ];

  // Banquetas para peatones IA
  const sidewalks = [
    { axis: 'z' as const, coord: -149, min: -84, max: 84 },
    { axis: 'z' as const, coord: -167, min: -84, max: 84 },
    { axis: 'z' as const, coord: 26, min: -90, max: 90 },
    { axis: 'z' as const, coord: 44, min: -90, max: 90 },
    { axis: 'z' as const, coord: 91, min: -90, max: 90 },
    { axis: 'z' as const, coord: 215, min: -105, max: 105 },
    { axis: 'z' as const, coord: 235, min: -105, max: 105 },
    { axis: 'z' as const, coord: 280, min: -105, max: 105 },
  ];

  return {
    group,
    colliders,
    oceanMesh,
    orbitalPortalPos,
    portalBeacon,
    roadLanes,
    sidewalks,
  };
}
