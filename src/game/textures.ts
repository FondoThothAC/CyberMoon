// Generador de texturas procedurales + pipeline PBR 4K con activos Nano Banana (Sonora 1958 + Cyber707)
import * as THREE from 'three';
import biomesJson from '../data/biomas.json';
import type { BiomesData, DecalId } from './types';

// Activos 4K PBR generados con IA (empaquetados localmente por Vite, cero 404)
import scifiMetalUrl from '../assets/images/cyber707_scifi_metal_1797669402400.jpg';
import neonSignsUrl from '../assets/images/cyber707_neon_signs_1797669403979.jpg';
import alleyStorefrontUrl from '../assets/images/cyber707_alley_storefront_1797669406822.jpg';
import skyboxHorizonUrl from '../assets/images/cyber707_skybox_horizon_1797669405589.jpg';
// Nuevos activos PBR 4K de alta definición (casco carbono, holográfico, calcomanías, fachadas y asfalto mojado)
import cyberCarbonHullUrl from '../assets/images/cyber_carbon_hull_1797712994992.jpg';
import holoPrismWrapUrl from '../assets/images/holo_prism_wrap_1797712995136.jpg';
import decalDragon707Url from '../assets/images/decal_dragon_707_1797712995017.jpg';
import decalVanguardUrl from '../assets/images/decal_orbital_vanguard_1797712996683.jpg';
import cyberTowerFacadeUrl from '../assets/images/cyber_tower_facade_1797712996084.jpg';
import cyberWetRoadUrl from '../assets/images/cyber_wet_road_1797712998291.jpg';

export const DECAL_PREVIEW_URLS: Partial<Record<DecalId, string>> = {
  dragon_707: decalDragon707Url,
  vanguard: decalVanguardUrl,
};

const BIOMES = biomesJson as BiomesData;

export interface SectorTexturePack {
  facadeMap: THREE.CanvasTexture;
  facadeEmissiveMap: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
}

export interface PbrTexturePack {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface TextureLibrary {
  desertSand: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  adobeWarm: THREE.CanvasTexture;
  adobeOchre: THREE.CanvasTexture;
  adobeCream: THREE.CanvasTexture;
  adobeTerracotta: THREE.CanvasTexture;
  cityFacade: THREE.CanvasTexture;
  cdmxSkyscraper: THREE.CanvasTexture;
  oceanWater: THREE.CanvasTexture;
  woodPier: THREE.CanvasTexture;
  cactusSkin: THREE.CanvasTexture;
  orbitalGrid: THREE.CanvasTexture;
  orbitalFacade: THREE.CanvasTexture;
  orbitalSectors: Record<string, SectorTexturePack>;
  // Paquetes PBR 4K de Ciudad Orbital y vehículos esculpidos
  cyberFacade: PbrTexturePack;
  cyberMetal: PbrTexturePack;
  cyberWetStreet: PbrTexturePack;
  cyberAlleyStorefront: PbrTexturePack;
  cyberCarbonHull: PbrTexturePack;
  holoPrismWrap: PbrTexturePack;
  decals: Record<DecalId, THREE.CanvasTexture | null>;
  cyberBillboards: THREE.CanvasTexture[];
  cyberSkybox: THREE.Texture;
  animeFaceMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Carga una imagen Nano Banana y deriva automáticamente mapas PBR (albedo, bump, roughness y máscara emisiva)
function createNanoBananaPbrPack(
  imageUrl: string,
  options: {
    size: number;
    repeatX?: number;
    repeatY?: number;
    emissiveThreshold: number;
    emissiveBoost: number;
    wetMode?: boolean;
    maxAniso: number;
    fallbackBg: string;
    fallbackAccent: string;
    cropBottomHalf?: boolean;
  },
): PbrTexturePack {
  const { size, maxAniso } = options;
  const rx = options.repeatX ?? 1;
  const ry = options.repeatY ?? 1;

  const makeBlank = (fill: string, cs: THREE.ColorSpace) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = cs;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = maxAniso;
    return { canvas: c, ctx, tex: t };
  };

  // Inicialización inmediata con patrón limpio mientras decodifica el JPG local
  const albedo = makeBlank(options.fallbackBg, THREE.SRGBColorSpace);
  albedo.ctx.strokeStyle = options.fallbackAccent;
  albedo.ctx.lineWidth = 4;
  albedo.ctx.strokeRect(8, 8, size - 16, size - 16);
  albedo.tex.needsUpdate = true;

  const bump = makeBlank('#808080', THREE.NoColorSpace);
  const rough = makeBlank(options.wetMode ? '#3a3a3a' : '#888888', THREE.NoColorSpace);
  const emissive = makeBlank('#000000', THREE.SRGBColorSpace);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    // 1. Pintar albedo nítido
    if (options.cropBottomHalf) {
      albedo.ctx.drawImage(img, 0, img.height * 0.5, img.width, img.height * 0.5, 0, 0, size, size);
    } else {
      albedo.ctx.drawImage(img, 0, 0, size, size);
    }
    albedo.tex.needsUpdate = true;

    // 2. Analizar píxeles para derivar Bump, Roughness y Emissive real
    const src = albedo.ctx.getImageData(0, 0, size, size);
    const data = src.data;

    const bumpImg = bump.ctx.createImageData(size, size);
    const roughImg = rough.ctx.createImageData(size, size);
    const emisImg = emissive.ctx.createImageData(size, size);

    const bData = bumpImg.data;
    const rData = roughImg.data;
    const eData = emisImg.data;

    const thresh = options.emissiveThreshold;
    const boost = options.emissiveBoost;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Luminancia perceptual
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      // Relieve (bump): realce de contraste sobre juntas y paneles
      const bVal = Math.max(0, Math.min(255, Math.round((lum - 70) * 1.85 + 128)));
      bData[i] = bVal;
      bData[i + 1] = bVal;
      bData[i + 2] = bVal;
      bData[i + 3] = 255;

      // Rugosidad: zonas oscuras mojadas o cristal muy lisas (reflejo especular), acero mate más rugoso
      let roughVal: number;
      if (options.wetMode) {
        // Charcos oscuros -> roughness bajo (~35); asfalto rugoso -> ~175
        roughVal = lum < 44 ? 32 : Math.min(210, Math.round(72 + lum * 0.95));
      } else {
        roughVal = Math.max(48, Math.min(230, Math.round(215 - lum * 0.65)));
      }
      rData[i] = roughVal;
      rData[i + 1] = roughVal;
      rData[i + 2] = roughVal;
      rData[i + 3] = 255;

      // Máscara emisiva selectiva: solo ventanas encendidas, neones saturados y circuitos luminosos
      const glowMetric = lum * 0.72 + sat * maxC * 0.65;
      if (glowMetric > thresh) {
        const factor = Math.min(1, ((glowMetric - thresh) / (255 - thresh + 1)) * boost);
        eData[i] = Math.min(255, Math.round(r * factor));
        eData[i + 1] = Math.min(255, Math.round(g * factor));
        eData[i + 2] = Math.min(255, Math.round(b * factor));
        eData[i + 3] = 255;
      } else {
        eData[i] = 0;
        eData[i + 1] = 0;
        eData[i + 2] = 0;
        eData[i + 3] = 255;
      }
    }

    bump.ctx.putImageData(bumpImg, 0, 0);
    rough.ctx.putImageData(roughImg, 0, 0);
    emissive.ctx.putImageData(emisImg, 0, 0);
    bump.tex.needsUpdate = true;
    rough.tex.needsUpdate = true;
    emissive.tex.needsUpdate = true;
  };
  img.src = imageUrl;

  return {
    map: albedo.tex,
    bumpMap: bump.tex,
    roughnessMap: rough.tex,
    emissiveMap: emissive.tex,
  };
}

// Divide el atlas 2x2 de letreros holográficos Nano Banana en 4 texturas independientes
function createBillboardAtlasTextures(imageUrl: string, maxAniso: number): THREE.CanvasTexture[] {
  const quads: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture }[] = [];
  const fallbacks = ['#00f0ff', '#ff2e93', '#ffd86b', '#7cffb2'];

  for (let i = 0; i < 4; i++) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#07060d';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = fallbacks[i];
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, 480, 480);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    quads.push({ canvas: c, ctx, tex });
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const hw = img.width / 2;
    const hh = img.height / 2;
    const coords = [
      [0, 0],
      [hw, 0],
      [0, hh],
      [hw, hh],
    ];
    coords.forEach(([sx, sy], idx) => {
      const q = quads[idx];
      q.ctx.drawImage(img, sx, sy, hw, hh, 0, 0, 512, 512);
      q.tex.needsUpdate = true;
    });
  };
  img.src = imageUrl;

  return quads.map((q) => q.tex);
}

// Convierte una calcomanía sobre fondo negro puro en textura con canal alfa limpio (sin recuadro oscuro)
function createAlphaKeyedDecalTexture(imageUrl: string, maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const frame = ctx.getImageData(0, 0, size, size);
    const d = frame.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const maxC = Math.max(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const energy = Math.max(lum, maxC * 0.85);
      if (energy < 22) {
        d[i + 3] = 0;
      } else if (energy < 58) {
        d[i + 3] = Math.round(((energy - 22) / 36) * 255);
      } else {
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = imageUrl;
  return tex;
}

// Calcomanías procedurales vectoriales de alta definición (estilo Jet Set Radio / Cyber707)
function createProceduralDecalTexture(
  kind: 'jsr_graffiti' | 'cyber_stripes' | 'bio_circuit',
  maxAniso: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  if (kind === 'jsr_graffiti') {
    // Salpicaduras street art + etiqueta angular "KINO 707"
    const spots = [
      [120, 140, 42, '#ff2e93'],
      [390, 160, 56, '#00f0ff'],
      [256, 360, 62, '#ffe14d'],
      [150, 340, 32, '#7cffb2'],
      [370, 330, 34, '#ff2e93'],
    ] as const;
    for (const [x, y, r, col] of spots) {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#090b14';
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-210, -70);
    ctx.lineTo(190, -108);
    ctx.lineTo(222, 62);
    ctx.lineTo(-185, 96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 132px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#ff2e93';
    ctx.strokeText('707', 0, 6);
    const grad = ctx.createLinearGradient(-150, -60, 150, 60);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(0.5, '#00f0ff');
    grad.addColorStop(1, '#ff59b8');
    ctx.fillStyle = grad;
    ctx.fillText('707', 0, 6);

    ctx.font = '800 34px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ORBITAL STREET', 0, 74);
    ctx.restore();
  } else if (kind === 'cyber_stripes') {
    // Franjas de competición gemelas con chevrones neón y códigos tácticos
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#00f0ff');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(1, '#ff2e93');
    ctx.fillStyle = grad;
    ctx.fillRect(156, 18, 62, 476);
    ctx.fillRect(294, 18, 62, 476);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(232, 34, 16, 444);
    ctx.fillRect(264, 34, 16, 444);
    ctx.fillStyle = '#070911';
    for (let y = 70; y < 440; y += 84) {
      ctx.beginPath();
      ctx.moveTo(140, y);
      ctx.lineTo(256, y - 34);
      ctx.lineTo(372, y);
      ctx.lineTo(372, y + 18);
      ctx.lineTo(256, y - 16);
      ctx.lineTo(140, y + 18);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Bio-circuito hidropónico dorado y esmeralda
    ctx.strokeStyle = '#7cffb2';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = 76 + i * 72;
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(170 + (i % 2) * 44, y);
      ctx.lineTo(220 + (i % 2) * 44, y - 24);
      ctx.lineTo(448, y - 24);
      ctx.stroke();

      ctx.fillStyle = i % 2 === 0 ? '#00f0ff' : '#ffd86b';
      ctx.beginPath();
      ctx.arc(64, y, 12, 0, Math.PI * 2);
      ctx.arc(448, y - 24, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(256, 256, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 256, 56, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

// Textura estilizada de rostro anime para la protagonista Cyber707
function createAnimeFaceTexture(maxAniso: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      // Piel porcelana cálida
      ctx.fillStyle = '#fce4d6';
      ctx.fillRect(0, 0, w, h);

      // Rubor sutil en mejillas
      const blushL = ctx.createRadialGradient(84, 152, 4, 84, 152, 24);
      blushL.addColorStop(0, 'rgba(255, 130, 150, 0.36)');
      blushL.addColorStop(1, 'rgba(255, 130, 150, 0)');
      ctx.fillStyle = blushL;
      ctx.fillRect(54, 126, 60, 52);

      const blushR = ctx.createRadialGradient(172, 152, 4, 172, 152, 24);
      blushR.addColorStop(0, 'rgba(255, 130, 150, 0.36)');
      blushR.addColorStop(1, 'rgba(255, 130, 150, 0)');
      ctx.fillStyle = blushR;
      ctx.fillRect(142, 126, 60, 52);

      // Ojos estilo anime con iris cian-violeta luminoso
      const drawEye = (cx: number, flip: number) => {
        // Esclerótica
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, 128, 22, 19, 0, 0, Math.PI * 2);
        ctx.fill();

        // Iris degradado violeta -> cian neón
        const irisGrad = ctx.createLinearGradient(cx, 112, cx, 146);
        irisGrad.addColorStop(0, '#1e1948');
        irisGrad.addColorStop(0.55, '#3b73d8');
        irisGrad.addColorStop(1, '#00f0ff');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(cx, 129, 14, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pupila oscura
        ctx.fillStyle = '#140f2d';
        ctx.beginPath();
        ctx.ellipse(cx, 130, 6.5, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Brillos especulares anime
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 5 * flip, 121, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + 5 * flip, 137, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Pestaña superior gruesa expresiva
        ctx.strokeStyle = '#1b1428';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, 131, 22, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        // Ceja estilizada
        ctx.strokeStyle = '#4a3d66';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 18, 98);
        ctx.quadraticCurveTo(cx, 92, cx + 18, 99);
        ctx.stroke();
      };

      drawEye(92, 1);
      drawEye(164, -1);

      // Nariz mínima y sonrisa sutil
      ctx.fillStyle = 'rgba(180, 120, 105, 0.45)';
      ctx.fillRect(126, 152, 4, 5);

      ctx.strokeStyle = '#c46a72';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(128, 166, 10, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    },
    1,
    1,
    maxAniso,
  );
}

function drawAdobeWall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  darkHex: string,
  lightHex: string,
): void {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 1 + Math.random() * 3;
    ctx.fillStyle = Math.random() > 0.5 ? darkHex : lightHex;
    ctx.globalAlpha = 0.08 + Math.random() * 0.1;
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = darkHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 2;
  for (let r = 0; r < 8; r++) {
    const y = (r / 8) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  grad.addColorStop(0, 'rgba(55,34,18,0)');
  grad.addColorStop(1, 'rgba(55,34,18,0.38)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  const drawWindow = (xRatio: number) => {
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(w * xRatio, h * 0.28, w * 0.22, h * 0.3);
    ctx.fillStyle = '#1f2a33';
    ctx.fillRect(w * (xRatio + 0.02), h * 0.31, w * 0.18, h * 0.24);
    ctx.strokeStyle = '#6c4930';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * (xRatio + 0.11), h * 0.31);
    ctx.lineTo(w * (xRatio + 0.11), h * 0.55);
    ctx.moveTo(w * (xRatio + 0.02), h * 0.43);
    ctx.lineTo(w * (xRatio + 0.2), h * 0.43);
    ctx.stroke();
  };
  drawWindow(0.2);
  drawWindow(0.58);
}

// Genera fachada 128x128 + mapa emisivo y suelo 256x256 por sector
function createSectorTexturePack(
  buildingHex: string,
  groundHex: string,
  accentHex: string,
  neonHex: string,
  seed: number,
  maxAniso: number,
): SectorTexturePack {
  const facadeCanvas = document.createElement('canvas');
  facadeCanvas.width = 128;
  facadeCanvas.height = 128;
  const fCtx = facadeCanvas.getContext('2d')!;

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = 128;
  emisCanvas.height = 128;
  const eCtx = emisCanvas.getContext('2d')!;

  fCtx.fillStyle = buildingHex;
  fCtx.fillRect(0, 0, 128, 128);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 128, 128);

  fCtx.strokeStyle = 'rgba(0,0,0,0.38)';
  fCtx.lineWidth = 2;
  for (let y = 0; y < 128; y += 16) {
    fCtx.beginPath();
    fCtx.moveTo(0, y);
    fCtx.lineTo(128, y);
    fCtx.stroke();
  }
  for (let x = 0; x < 128; x += 32) {
    fCtx.beginPath();
    fCtx.moveTo(x, 0);
    fCtx.lineTo(x, 128);
    fCtx.stroke();
  }

  for (let row = 0; row < 7; row++) {
    const wy = 6 + row * 17;
    for (let col = 0; col < 6; col++) {
      const wx = 7 + col * 20;
      const hash = (row * 17 + col * 31 + seed * 13) % 19;
      if (hash < 6) {
        fCtx.fillStyle = 'rgba(10,12,20,0.75)';
        fCtx.fillRect(wx, wy, 12, 9);
      } else {
        const winColor = hash % 2 === 0 ? '#ffd86b' : '#7cfcff';
        fCtx.fillStyle = winColor;
        fCtx.fillRect(wx, wy, 12, 9);
        eCtx.fillStyle = winColor;
        eCtx.fillRect(wx, wy, 12, 9);
      }
    }
  }

  fCtx.fillStyle = neonHex;
  fCtx.fillRect(0, 58, 128, 4);
  eCtx.fillStyle = neonHex;
  eCtx.fillRect(0, 58, 128, 4);

  fCtx.fillStyle = accentHex;
  fCtx.fillRect(0, 121, 128, 4);
  eCtx.fillStyle = accentHex;
  eCtx.fillRect(0, 121, 128, 4);

  const facadeMap = new THREE.CanvasTexture(facadeCanvas);
  facadeMap.colorSpace = THREE.SRGBColorSpace;
  facadeMap.wrapS = THREE.RepeatWrapping;
  facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.anisotropy = maxAniso;

  const facadeEmissiveMap = new THREE.CanvasTexture(emisCanvas);
  facadeEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  facadeEmissiveMap.wrapS = THREE.RepeatWrapping;
  facadeEmissiveMap.wrapT = THREE.RepeatWrapping;
  facadeEmissiveMap.anisotropy = maxAniso;

  const groundMap = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = groundHex;
      ctx.fillRect(0, 0, w, h);
      for (let gx = 0; gx < 4; gx++) {
        for (let gy = 0; gy < 4; gy++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
          ctx.fillRect(gx * 64 + 2, gy * 64 + 2, 60, 60);
        }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.36)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= w; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(32, 96);
      ctx.lineTo(160, 96);
      ctx.lineTo(160, 256);
      ctx.stroke();

      ctx.strokeStyle = neonHex;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(0, 192);
      ctx.lineTo(224, 192);
      ctx.lineTo(224, 64);
      ctx.stroke();
      ctx.globalAlpha = 1;
    },
    1,
    1,
    maxAniso,
  );

  return { facadeMap, facadeEmissiveMap, groundMap };
}

export function createTextureLibrary(renderer: THREE.WebGLRenderer): TextureLibrary {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const texLoader = new THREE.TextureLoader();

  // 1. Paquetes PBR 4K generados con IA para Ciudad Orbital y vehículos esculpidos
  const cyberFacade = createNanoBananaPbrPack(cyberTowerFacadeUrl, {
    size: 512,
    repeatX: 1,
    repeatY: 2,
    emissiveThreshold: 122,
    emissiveBoost: 1.95,
    maxAniso,
    fallbackBg: '#232030',
    fallbackAccent: '#00f0ff',
  });

  const cyberMetal = createNanoBananaPbrPack(scifiMetalUrl, {
    size: 512,
    repeatX: 2,
    repeatY: 2,
    emissiveThreshold: 215,
    emissiveBoost: 0.7,
    maxAniso,
    fallbackBg: '#2b2d34',
    fallbackAccent: '#ffb300',
  });

  const cyberWetStreet = createNanoBananaPbrPack(cyberWetRoadUrl, {
    size: 512,
    repeatX: 3,
    repeatY: 3,
    emissiveThreshold: 112,
    emissiveBoost: 1.85,
    wetMode: true,
    maxAniso,
    fallbackBg: '#161922',
    fallbackAccent: '#00f0ff',
  });

  const cyberAlleyStorefront = createNanoBananaPbrPack(alleyStorefrontUrl, {
    size: 512,
    repeatX: 1,
    repeatY: 1,
    emissiveThreshold: 112,
    emissiveBoost: 2.1,
    maxAniso,
    fallbackBg: '#221e2b',
    fallbackAccent: '#ff2e93',
    cropBottomHalf: true,
  });

  const cyberCarbonHull = createNanoBananaPbrPack(cyberCarbonHullUrl, {
    size: 512,
    repeatX: 2,
    repeatY: 2,
    emissiveThreshold: 230,
    emissiveBoost: 0.45,
    maxAniso,
    fallbackBg: '#232836',
    fallbackAccent: '#00f0ff',
  });

  const holoPrismWrap = createNanoBananaPbrPack(holoPrismWrapUrl, {
    size: 512,
    repeatX: 2,
    repeatY: 2,
    emissiveThreshold: 150,
    emissiveBoost: 1.15,
    maxAniso,
    fallbackBg: '#2d2852',
    fallbackAccent: '#ff2e93',
  });

  const decals: Record<DecalId, THREE.CanvasTexture | null> = {
    none: null,
    dragon_707: createAlphaKeyedDecalTexture(decalDragon707Url, maxAniso),
    vanguard: createAlphaKeyedDecalTexture(decalVanguardUrl, maxAniso),
    jsr_graffiti: createProceduralDecalTexture('jsr_graffiti', maxAniso),
    cyber_stripes: createProceduralDecalTexture('cyber_stripes', maxAniso),
    bio_circuit: createProceduralDecalTexture('bio_circuit', maxAniso),
  };

  const cyberBillboards = createBillboardAtlasTextures(neonSignsUrl, maxAniso);

  const cyberSkybox = texLoader.load(skyboxHorizonUrl);
  cyberSkybox.colorSpace = THREE.SRGBColorSpace;
  cyberSkybox.wrapS = THREE.MirroredRepeatWrapping;
  cyberSkybox.wrapT = THREE.ClampToEdgeWrapping;

  const animeFaceMap = createAnimeFaceTexture(maxAniso);

  // 2. Texturas procedurales de Sonora 1958 (preservadas intactas)
  const desertSand = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#d4a66a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        ctx.strokeStyle = 'rgba(164, 108, 52, 0.16)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 32) {
          const offset = Math.sin((x / w) * Math.PI * 2 + y * 0.05) * 4;
          if (x === 0) ctx.moveTo(x, y + offset);
          else ctx.lineTo(x, y + offset);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 2800; i++) {
        const size = 1 + Math.random() * 2.5;
        ctx.fillStyle =
          Math.random() > 0.6 ? 'rgba(120, 74, 34, 0.25)' : 'rgba(244, 219, 174, 0.28)';
        ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
      }
    },
    34,
    34,
    maxAniso,
  );

  const asphaltRoad = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#333438';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) {
        const v = 36 + Math.floor(Math.random() * 44);
        ctx.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      ctx.fillStyle = 'rgba(235, 229, 210, 0.72)';
      ctx.fillRect(10, 0, 5, h);
      ctx.fillRect(w - 15, 0, 5, h);
      ctx.fillStyle = '#e5b53b';
      ctx.fillRect(w / 2 - 4, 16, 8, 96);
      ctx.fillRect(w / 2 - 4, 148, 8, 92);
    },
    1,
    18,
    maxAniso,
  );

  const sidewalk = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#c9beaa';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(90,82,70,0.12)' : 'rgba(255,250,240,0.16)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      ctx.strokeStyle = 'rgba(85, 76, 66, 0.4)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
    },
    1,
    1,
    maxAniso,
  );

  const adobeWarm = makeCanvasTexture(256, 256, (ctx, w, h) => {
    drawAdobeWall(ctx, w, h, '#d79e6f', '#8c5330', '#f0caa6');
  }, 1, 1, maxAniso);

  const adobeOchre = makeCanvasTexture(256, 256, (ctx, w, h) => {
    drawAdobeWall(ctx, w, h, '#d8b26a', '#916e32', '#f4ddb0');
  }, 1, 1, maxAniso);

  const adobeCream = makeCanvasTexture(256, 256, (ctx, w, h) => {
    drawAdobeWall(ctx, w, h, '#e8dcc4', '#a49478', '#fbf6ea');
  }, 1, 1, maxAniso);

  const adobeTerracotta = makeCanvasTexture(256, 256, (ctx, w, h) => {
    drawAdobeWall(ctx, w, h, '#c77252', '#7a3721', '#e8a287');
  }, 1, 1, maxAniso);

  const cityFacade = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d9ccb2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#b49f7d';
      ctx.fillRect(0, 0, w, 18);
      ctx.fillRect(0, h * 0.48, w, 10);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          const x = 18 + col * 58;
          const y = 34 + row * 116;
          ctx.fillStyle = '#4f3a29';
          ctx.fillRect(x - 3, y - 3, 42, 70);
          ctx.fillStyle = row === 0 && col % 2 === 0 ? '#5c7e8c' : '#263a47';
          ctx.fillRect(x, y, 36, 64);
          ctx.fillStyle = 'rgba(245, 232, 198, 0.35)';
          ctx.fillRect(x, y, 36, 18);
        }
      }
    },
    1,
    1,
    maxAniso,
  );

  const cdmxSkyscraper = makeCanvasTexture(
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#8e9699';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#c8c4b8';
      for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 12, h);
      const fh = h / 10;
      for (let f = 0; f < 10; f++) {
        const y = f * fh;
        ctx.fillStyle = '#b9b4a5';
        ctx.fillRect(0, y, w, 12);
        for (let c = 0; c < 4; c++) {
          const wx = 14 + c * 64;
          ctx.fillStyle = (f * 7 + c * 13) % 5 === 0 ? '#e9d69b' : '#2b4754';
          ctx.fillRect(wx, y + 14, 46, fh - 18);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(wx + 4, y + 16, 12, fh - 24);
        }
      }
    },
    1,
    1,
    maxAniso,
  );

  const oceanWater = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#106c85');
      grad.addColorStop(0.5, '#19899e');
      grad.addColorStop(1, '#0e5c78');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle =
          Math.random() > 0.35 ? 'rgba(182, 240, 245, 0.16)' : 'rgba(8, 56, 76, 0.22)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 16 + Math.random() * 40, 3);
      }
    },
    10,
    18,
    maxAniso,
  );

  const woodPier = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#7e5a3b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 22) {
        ctx.fillStyle = y % 44 === 0 ? '#6e4d32' : '#8a6443';
        ctx.fillRect(0, y, w, 20);
        ctx.fillStyle = '#3e2918';
        ctx.fillRect(0, y + 20, w, 2);
      }
    },
    2,
    6,
    maxAniso,
  );

  const cactusSkin = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#3f6b3c';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = '#2d522c';
        ctx.fillRect(x, 0, 5, h);
        ctx.fillStyle = '#629156';
        ctx.fillRect(x + 6, 0, 3, h);
      }
    },
    2,
    2,
    maxAniso,
  );

  const orbitalGrid = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#c8d0de';
      ctx.fillRect(0, 0, w, h);
      for (let gx = 0; gx < 4; gx++) {
        for (let gy = 0; gy < 4; gy++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? '#d8e0ec' : '#aeb7c6';
          ctx.fillRect(gx * 64 + 3, gy * 64 + 3, 58, 58);
        }
      }
      ctx.strokeStyle = '#384154';
      ctx.lineWidth = 3;
      for (let i = 0; i <= w; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    56,
    32,
    maxAniso,
  );

  const orbitalSectors: Record<string, SectorTexturePack> = {};
  BIOMES.biomes.forEach((b, idx) => {
    orbitalSectors[b.id] = createSectorTexturePack(
      b.building,
      b.ground,
      b.accent,
      b.neon,
      idx + 1,
      maxAniso,
    );
  });

  const orbitalFacade = cyberFacade.map;

  const contactShadow = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(12, 8, 18, 0.65)');
      grad.addColorStop(0.65, 'rgba(12, 8, 18, 0.28)');
      grad.addColorStop(1, 'rgba(12, 8, 18, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1,
    1,
  );

  return {
    desertSand,
    asphaltRoad,
    sidewalk,
    adobeWarm,
    adobeOchre,
    adobeCream,
    adobeTerracotta,
    cityFacade,
    cdmxSkyscraper,
    oceanWater,
    woodPier,
    cactusSkin,
    orbitalGrid,
    orbitalFacade,
    orbitalSectors,
    cyberFacade,
    cyberMetal,
    cyberWetStreet,
    cyberAlleyStorefront,
    cyberCarbonHull,
    holoPrismWrap,
    decals,
    cyberBillboards,
    cyberSkybox,
    animeFaceMap,
    contactShadow,
  };
}
