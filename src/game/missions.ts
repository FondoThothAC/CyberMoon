// Misiones, Pirateo, Entregas Express, Contratos Cyber707 y Carreras de KINO VICE (Ciudad Orbital + Sonora 1958)
import * as THREE from 'three';
import type { MissionDef } from './types';
import { BIOMES_DATA, latLonToNormal } from './worldOrbital';

export interface HackNodeSpec {
  nodeName: string;
  sectorName: string;
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

export const MISSIONS: MissionDef[] = [
  // === NUEVOS CONTRATOS DE PIRATEO (HACKING EN ZONA + DEFENSA + SECUENCIA [1-4]) ===
  {
    id: 'hack_neon_water',
    title: 'Pirateo 1: Red Acuópolis & Neón',
    category: 'Pirateo',
    world: 'orbital',
    reward: 2650,
    timeLimit: 210,
    description:
      'Infiltra 2 nodos de datos (Centro de Neón y Acuópolis). Mantente dentro del domo holográfico, repele drones y teclea la secuencia [1-4] para detonar un pulso EMP (+30% carga).',
  },
  {
    id: 'hack_polar_port',
    title: 'Pirateo 2: Bóveda Polar & Puerto Espacial',
    category: 'Pirateo',
    world: 'orbital',
    reward: 3250,
    timeLimit: 235,
    description:
      'Desencripta los servidores del Sector Congelado Norte y del Puerto Espacial bajo defensa intensa de drones interceptores.',
  },
  {
    id: 'hack_all_sectors',
    title: 'Pirateo 3: Apagón Total Orbital',
    category: 'Pirateo',
    world: 'orbital',
    reward: 4600,
    timeLimit: 320,
    description:
      'Operación maestra en 4 sectores: Desierto de Droides, Jardines Elevados, Selva Hidropónica y Sub-ciudad Sur. Secuencias [1-4] aceleran la extracción y tumban drones.',
  },

  // === NUEVAS ENTREGAS EXPRESS A ALTA VELOCIDAD (CALLEJONES EN AERODESLIZADOR + AROS AÉREOS EN CAZA) ===
  {
    id: 'express_alley_neon',
    title: 'Entrega Express 1: Callejones Neón → Acuópolis',
    category: 'Entrega Express',
    world: 'orbital',
    reward: 2200,
    timeLimit: 115,
    description:
      'Mensajería clandestina en Aerodeslizador 707 por callejones neón. Cruza a alta velocidad para sumar multiplicador (hasta x3.0) y +6s de bonificación en cada punto.',
  },
  {
    id: 'express_alley_equator',
    title: 'Entrega Express 2: Contrabando Ecuatorial',
    category: 'Entrega Express',
    world: 'orbital',
    reward: 2950,
    timeLimit: 140,
    description:
      'Ruta callejera a fondo en Aerodeslizador 707 desde el Desierto de Droides hasta Jardines Elevados y la Selva Hidropónica.',
  },
  {
    id: 'express_aerial_polar',
    title: 'Entrega Aérea 1: Mensajería Supersónica Polar',
    category: 'Entrega Express',
    world: 'orbital',
    reward: 3100,
    timeLimit: 135,
    description:
      'Despega en tu Caza Orbital 707 y atraviesa aros turbo aéreos sobre Sector Congelado Norte, Puerto Espacial y Sub-ciudad Sur.',
  },
  {
    id: 'express_aerial_8sectors',
    title: 'Entrega Aérea 2: Circuito Supremo de 8 Sectores',
    category: 'Entrega Express',
    world: 'orbital',
    reward: 4400,
    timeLimit: 185,
    description:
      'Entrega supersónica sin escalas cruzando los 8 sectores de Ciudad Orbital en Caza Orbital 707. Cada aro da impulso turbo y sube el bono de créditos.',
  },

  // === CONTRATOS CYBER EXISTENTES ===
  {
    id: 'orbital_rogue_drones',
    title: 'Contrato 1: Cacería de Drones Rebeldes',
    category: 'Contrato Cyber',
    world: 'orbital',
    reward: 2400,
    timeLimit: 190,
    description:
      '5 Drones de Seguridad hackeados patrullan sobre el Callejón Neón y el Desierto de Droides. Destrúyelos con tus armas Cyber [1-3] o el Caza Orbital.',
  },
  {
    id: 'orbital_convoy_heist',
    title: 'Contrato 2: Asalto al Convoy Orbital',
    category: 'Contrato Cyber',
    world: 'orbital',
    reward: 3000,
    timeLimit: 200,
    description:
      'Un Blindado del Sindicato transporta créditos corporativos alrededor del ecuador. Alcánzalo y destrúyelo a disparos o embestidas.',
  },
  {
    id: 'orbital_smuggle_cryo',
    title: 'Contrato 3: Contrabando Criogénico',
    category: 'Contrato Cyber',
    world: 'orbital',
    reward: 2800,
    timeLimit: 240,
    description:
      'Roba la cápsula de datos en el Sector Congelado (Norte), activa una alerta policial de drones y entrégala en el Mercado Negro de la Sub-ciudad.',
  },
  {
    id: 'orbital_ghost_signal',
    title: 'Contrato 4: Señal Fantasma al Núcleo',
    category: 'Contrato Cyber',
    world: 'orbital',
    reward: 3600,
    timeLimit: 250,
    description:
      'Hackea 3 repetidores corporativos (Hidroponía, Jardines y Neón) bajo persecución de drones y escapa directo al Núcleo en Gravedad Cero.',
  },
  {
    id: 'orbital_race_surface',
    title: 'Fase 1: Circuito Ecuatorial (Autos)',
    category: 'Carrera Fase 1',
    world: 'orbital',
    reward: 1800,
    timeLimit: 220,
    description:
      'Carrera de superficie en Aerodeslizador 707 cruzando los 6 gajos ecuatoriales (Neón, Agua, Puerto Espacial, Droides, Jardines e Hidroponía). Usa Shift para Turbo.',
  },
  {
    id: 'orbital_race_exterior',
    title: 'Fase 2: Órbita de 8 Sectores (Naves)',
    category: 'Carrera Fase 2',
    world: 'orbital',
    reward: 2600,
    timeLimit: 205,
    description:
      'Aborda el Caza Orbital 707 y atraviesa 8 aros aéreos a gran altitud alrededor de los dos casquetes polares y los gajos ecuatoriales.',
  },
  {
    id: 'orbital_race_core',
    title: 'Fase 3: Descenso al Núcleo 0-G (Naves)',
    category: 'Carrera Fase 3',
    world: 'orbital',
    reward: 3500,
    timeLimit: 165,
    description:
      'Despega desde la superficie, entra en picada por el Pozo de Campo de Fuerza, cruza la Sub-ciudad y alcanza la Plaza Central en gravedad cero.',
  },
  {
    id: 'orbital_beacons',
    title: 'Reconocimiento de los 8 Sectores',
    category: 'Orbital',
    world: 'orbital',
    reward: 2200,
    timeLimit: 240,
    description:
      'Activa 4 balizas clave en Centro de Neón, Puerto Espacial, Sector Congelado (Norte) y Sub-ciudad (Sur).',
  },
  {
    id: 'delivery_kino',
    title: 'Hielo para el Malecón',
    category: 'Entrega',
    world: 'sonora',
    reward: 850,
    timeLimit: 110,
    description:
      'Recoge la caja de pescado fresco en el muelle de Bahía de Kino y entrégala en Cine Sonora (Hermosillo) antes de que se derrita el hielo.',
  },
  {
    id: 'pursuit_corridor',
    title: 'El Contrabandista de la 100',
    category: 'Persecución',
    world: 'sonora',
    reward: 1400,
    timeLimit: 130,
    description:
      'Un deportivo fugitivo huye rumbo a CDMX por la Carretera 100. Alcánzalo y golpéalo o dispárale hasta detenerlo.',
  },
  {
    id: 'race_desert58',
    title: 'Circuito del Desierto 58',
    category: 'Carrera',
    world: 'sonora',
    reward: 2000,
    timeLimit: 125,
    description:
      'Carrera clandestina de 6 puntos de control entre Hermosillo, la Carretera 100 y Bahía de Kino.',
  },
];

export const DELIVERY_WAYPOINTS: THREE.Vector3[] = [
  new THREE.Vector3(-184, 0, 18),
  new THREE.Vector3(68, 0, 14),
];

export const RACE_WAYPOINTS: THREE.Vector3[] = [
  new THREE.Vector3(35, 0, 0),
  new THREE.Vector3(-48, 0, 0),
  new THREE.Vector3(-158, 0, -68),
  new THREE.Vector3(-158, 0, 68),
  new THREE.Vector3(35, 0, 75),
  new THREE.Vector3(100, 0, 0),
];

function makeHackNodes(specs: [string, string, number, number][]): HackNodeSpec[] {
  const R = BIOMES_DATA.planetRadius + 1.2;
  return specs.map(([nodeName, sectorName, lat, lon]) => {
    const normal = latLonToNormal(lat, lon);
    return {
      nodeName,
      sectorName,
      normal,
      position: normal.clone().multiplyScalar(R),
    };
  });
}

// Pirateo 1: Centro de Neón + Acuópolis
export function getHackNeonWaterNodes(): HackNodeSpec[] {
  return makeHackNodes([
    ['Servidor Central Neón-01', 'Centro de Neón', 0.4, 30],
    ['Compuerta Hidro-Datos', 'Acuópolis', 0.5, 90],
  ]);
}

// Pirateo 2: Sector Congelado Norte + Puerto Espacial
export function getHackPolarPortNodes(): HackNodeSpec[] {
  return makeHackNodes([
    ['Bóveda Criogénica Norte', 'Sector Congelado Norte', 36, 90],
    ['Torre de Control Espacial', 'Puerto Espacial', 0.5, 150],
  ]);
}

// Pirateo 3: Apagón Total en 4 sectores clave
export function getHackAllSectorsNodes(): HackNodeSpec[] {
  return makeHackNodes([
    ['Matriz de Droides Alpha', 'Desierto de Droides', 0.5, 210],
    ['Invernadero de Enlaces', 'Jardines Elevados', 0.5, 270],
    ['Núcleo Bio-Hidropónico', 'Selva Hidropónica', 0.5, 330],
    ['Relé Subterráneo Sur', 'Sub-ciudad Sur', -36, 30],
  ]);
}

// Entrega Express 1: Callejones Neón -> Acuópolis (en Aerodeslizador sobre la red vial)
export function getExpressAlleyNeonWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 1.2;
  const coords: [number, number][] = [
    [0, 38],
    [0, 56],
    [0, 76],
    [0, 90],
    [14, 90],
    [34, 90],
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}

// Entrega Express 2: Contrabando Ecuatorial (Desierto de Droides -> Jardines -> Hidroponía -> Neón)
export function getExpressAlleyEquatorWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 1.2;
  const coords: [number, number][] = [
    [0, 210],
    [0, 240],
    [0, 270],
    [0, 300],
    [0, 330],
    [0, 355],
    [0, 26],
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}

// Entrega Aérea 1: Mensajería Supersónica Polar (Aros Aéreos en Caza Orbital)
export function getExpressAerialPolarWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 58;
  const coords: [number, number][] = [
    [22, 35],
    [56, 75],
    [45, 130],
    [10, 152],
    [-26, 175],
    [-56, 210],
    [-16, 30],
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}

// Entrega Aérea 2: Circuito Supremo de 8 Sectores (Aros Aéreos en Caza Orbital)
export function getExpressAerial8SectorsWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 64;
  const coords: [number, number][] = [
    [12, 32],   // Centro de Neón
    [12, 92],   // Acuópolis
    [54, 120],  // Sector Congelado Norte
    [10, 152],  // Puerto Espacial
    [8, 212],   // Desierto de Droides
    [10, 272],  // Jardines Elevados
    [12, 330],  // Selva Hidropónica
    [-54, 30],  // Sub-ciudad Sur
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}

// Contrato 3: Contrabando Criogénico (Sector Congelado -> Pozo Neón -> Mercado Negro Sub-ciudad)
export function getOrbitalSmuggleCryoWaypoints(): THREE.Vector3[] {
  const R = BIOMES_DATA.planetRadius + 1.5;
  const Rsub = BIOMES_DATA.sublevelRadius + 1.5;
  return [
    latLonToNormal(62, 32).multiplyScalar(R),
    latLonToNormal(4.5, 30).multiplyScalar(R),
    latLonToNormal(-6, 34).multiplyScalar(Rsub),
  ];
}

// Contrato 4: Señal Fantasma al Núcleo (Hidroponía -> Jardines -> Neón -> Núcleo 0-G)
export function getOrbitalGhostSignalWaypoints(): THREE.Vector3[] {
  const R = BIOMES_DATA.planetRadius + 1.5;
  return [
    latLonToNormal(12, 330).multiplyScalar(R),
    latLonToNormal(8, 275).multiplyScalar(R),
    latLonToNormal(6, 30).multiplyScalar(R),
    new THREE.Vector3(0, -10, 20),
  ];
}

// Fase 1: 6 checkpoints de superficie recorriendo los 6 gajos ecuatoriales
export function getOrbitalSurfaceRaceWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 1.2;
  const coords: [number, number][] = [
    [0, 52],
    [0, 108],
    [0, 168],
    [0, 228],
    [0, 288],
    [0, 348],
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}

// Fase 2: 8 aros aéreos en el exterior para el Caza Orbital 707 (por encima de los rascacielos)
export function getOrbitalExteriorShipWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 62;
  const coords: [number, number][] = [
    [15, 40],
    [55, 80],
    [15, 130],
    [-15, 180],
    [-55, 220],
    [-10, 270],
    [15, 320],
    [10, 25],
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}

// Fase 3: Descenso por trinchera y pozo de campo de fuerza hasta el Núcleo 0-G
export function getOrbitalCoreRaceWaypoints(): THREE.Vector3[] {
  const shaftDir = latLonToNormal(4.5, 30);
  return [
    shaftDir.clone().multiplyScalar(BIOMES_DATA.planetRadius + 28),
    shaftDir.clone().multiplyScalar(BIOMES_DATA.sublevelRadius + 12),
    shaftDir.clone().multiplyScalar(BIOMES_DATA.coreRadius + 10),
    new THREE.Vector3(0, -12, 22),
  ];
}

// Reconocimiento general de los 4 polos/gajos principales
export function getOrbitalBeaconWaypoints(): THREE.Vector3[] {
  const r = BIOMES_DATA.planetRadius + 1.2;
  const coords: [number, number][] = [
    [8, 36],
    [6, 150],
    [58, 30],
    [-58, 25],
  ];
  return coords.map(([lat, lon]) => latLonToNormal(lat, lon).multiplyScalar(r));
}
