// Punto de entrada de KINO VICE — conecta el motor 3D con el HUD adaptable (Cyber707 / Sonora 1958), Archivo 707, taller, misiones y calibrador
import './style.css';
import { KinoViceEngine } from './game/engine';
import { MISSIONS } from './game/missions';
import { ORBITAL_SHOP_ITEMS } from './game/models';
import { getSectorIconSvg } from './game/orbitalIcons';
import { DECAL_PREVIEW_URLS } from './game/textures';
import { SHOP_ITEMS } from './game/worldSonora';
import type { LoreTerminal } from './game/worldOrbital';
import type {
  CustomCraftTarget,
  DecalId,
  GamepadMapping,
  GameSettings,
  GlbSlotId,
  HudSnapshot,
  LedMode,
  PaintFinishId,
  ShopItem,
  WeatherQuality,
} from './game/types';

const viewportEl = document.getElementById('game-viewport') as HTMLElement;
const minimapEl = document.getElementById('minimap-canvas') as HTMLCanvasElement;

// Elementos del HUD
const hudSectorIcon = document.getElementById('hud-sector-icon')!;
const hudSublevel = document.getElementById('hud-sublevel')!;
const hudZone = document.getElementById('hud-zone')!;
const hudWeather = document.getElementById('hud-weather')!;
const hudDrones = document.getElementById('hud-drones')!;
const hudMoney = document.getElementById('hud-money')!;
const hudHealthBar = document.getElementById('hud-health-bar')!;
const hudHealthText = document.getElementById('hud-health-text')!;
const hudStars = document.getElementById('hud-stars')!;
const hudMissionBox = document.getElementById('hud-mission-box')!;
const hudMissionTitle = document.getElementById('hud-mission-title')!;
const hudMissionTimer = document.getElementById('hud-mission-timer')!;
const hudMissionObjective = document.getElementById('hud-mission-objective')!;
const hudWaveBanner = document.getElementById('hud-wave-banner')!;
const hudWaveTitle = document.getElementById('hud-wave-title')!;
const hudWaveCount = document.getElementById('hud-wave-count')!;
const hudWaveSector = document.getElementById('hud-wave-sector')!;
const hudWaveStatus = document.getElementById('hud-wave-status')!;
const hudHackPanel = document.getElementById('hud-hack-panel')!;
const hudHackNode = document.getElementById('hud-hack-node')!;
const hudHackZoneState = document.getElementById('hud-hack-zone-state')!;
const hudHackBar = document.getElementById('hud-hack-bar')!;
const hudHackPct = document.getElementById('hud-hack-pct')!;
const hudHackSeq = document.getElementById('hud-hack-seq')!;
const hudCourierPanel = document.getElementById('hud-courier-panel')!;
const hudCourierMode = document.getElementById('hud-courier-mode')!;
const hudCourierMult = document.getElementById('hud-courier-mult')!;
const hudCourierCp = document.getElementById('hud-courier-cp')!;
const hudCourierBonus = document.getElementById('hud-courier-bonus')!;
const hudControlsHint = document.getElementById('hud-controls-hint')!;
const hudToast = document.getElementById('hud-toast')!;
const hudPrompt = document.getElementById('hud-prompt')!;
const hudVehicle = document.getElementById('hud-vehicle')!;
const hudCamera = document.getElementById('hud-camera')!;
const hudSpeed = document.getElementById('hud-speed')!;
const hudBoostRow = document.getElementById('hud-boost-row')!;
const hudBoostBar = document.getElementById('hud-boost-bar')!;
const hudBoostText = document.getElementById('hud-boost-text')!;
const hudJetpackRow = document.getElementById('hud-jetpack-row')!;
const hudJetpackBar = document.getElementById('hud-jetpack-bar')!;
const hudJetpackText = document.getElementById('hud-jetpack-text')!;
const hudDashStatus = document.getElementById('hud-dash-status')!;
const hudWeapon = document.getElementById('hud-weapon')!;
const hudRadioDial = document.getElementById('hud-radio-dial')!;
const hudRadioName = document.getElementById('hud-radio-name')!;
const hudGamepadLabel = document.getElementById('hud-gamepad-label')!;
const minimapLabel = document.getElementById('minimap-label')!;

const hudOverlay = document.getElementById('hud-overlay')!;
const btnWaves = document.getElementById('btn-waves')!;
const btnMissions = document.getElementById('btn-missions')!;
const btnLore = document.getElementById('btn-lore')!;
const btnShop = document.getElementById('btn-shop')!;
const btnWorld = document.getElementById('btn-world')!;
const btnSettings = document.getElementById('btn-settings')!;
const btnPause = document.getElementById('btn-pause')!;
const btnZen = document.getElementById('btn-zen')!;
const btnZenRestore = document.getElementById('btn-zen-restore')!;
const btnRadioNext = document.getElementById('btn-radio-next')!;
const btnRadioMute = document.getElementById('btn-radio-mute')!;
const btnSummonHover = document.getElementById('btn-summon-hover')!;
const btnSummonShip = document.getElementById('btn-summon-ship')!;

// Modales
const modalMissions = document.getElementById('modal-missions')!;
const modalShop = document.getElementById('modal-shop')!;
const modalLore = document.getElementById('modal-lore')!;
const modalCalibrate = document.getElementById('modal-calibrate')!;
const modalPause = document.getElementById('modal-pause')!;
const modalSettings = document.getElementById('modal-settings')!;
const allModals = [modalMissions, modalShop, modalLore, modalCalibrate, modalPause, modalSettings];

const missionsListEl = document.getElementById('missions-list')!;
const shopListEl = document.getElementById('shop-list')!;
const shopBalanceEl = document.getElementById('shop-balance')!;
const shopModalTitle = document.getElementById('shop-modal-title')!;
const shopGarageBanner = document.getElementById('shop-garage-banner')!;
const loreListEl = document.getElementById('lore-list')!;
const loreProgressEl = document.getElementById('lore-progress')!;

// Estado UI actual
let latestHud: HudSnapshot | null = null;
let openModalEl: HTMLElement | null = null;
let lastSectorId = '';
let activeMissionFilter = 'all';
let activeShopTab: 'studio' | 'glb' | 'store' = 'studio';
let activeStudioTarget: CustomCraftTarget = 'hover707';
let lastHackSeqSignature = '';

function openModal(el: HTMLElement, highlightLoreId?: string): void {
  allModals.forEach((m) => m.classList.add('hidden'));
  el.classList.remove('hidden');
  openModalEl = el;
  engine.setPaused(true);

  if (el === modalMissions) renderMissionsModal();
  if (el === modalShop) {
    const isOrbital = (latestHud?.world ?? 'orbital') === 'orbital';
    if (!isOrbital) activeShopTab = 'store';
    setShopTab(activeShopTab);
    renderShopModal();
    if (isOrbital && activeShopTab === 'studio') {
      engine.focusVehicleForStudio(activeStudioTarget);
    }
  }
  if (el === modalLore) renderLoreModal(highlightLoreId);
  if (el === modalCalibrate) startCalibratorMonitor();
  if (el === modalSettings) syncSettingsModal();
}

function closeAllModals(): void {
  allModals.forEach((m) => m.classList.add('hidden'));
  openModalEl = null;
  stopCalibratorMonitor();
  engine.setPaused(false);
}

// Instancia del motor 3D
const engine = new KinoViceEngine({
  container: viewportEl,
  minimapCanvas: minimapEl,
  onHudUpdate: (hud) => {
    latestHud = hud;
    renderHud(hud);
  },
  onPauseRequested: () => {
    if (openModalEl) {
      closeAllModals();
    } else {
      openModal(modalPause);
    }
  },
  onLoreScanned: (terminal: LoreTerminal) => {
    openModal(modalLore, terminal.id);
  },
  onOpenShopRequested: () => {
    openModal(modalShop);
  },
});

function renderHud(hud: HudSnapshot): void {
  const isOrbital = hud.world === 'orbital';
  document.body.classList.toggle('theme-orbital', isOrbital);
  document.body.classList.toggle('theme-sonora', !isOrbital);

  if (hud.sectorId !== lastSectorId) {
    lastSectorId = hud.sectorId;
    hudSectorIcon.innerHTML = getSectorIconSvg(hud.sectorId);
  }

  hudSublevel.textContent = hud.sublevelLabel;
  hudZone.textContent = hud.zoneName;
  hudWeather.textContent = hud.weatherLabel;
  hudMoney.textContent = `$${hud.money.toLocaleString('es-MX')} MXN`;

  if (hud.activeDrones > 0) {
    hudDrones.classList.remove('hidden');
    hudDrones.textContent = `DRONES: ${hud.activeDrones}`;
  } else {
    hudDrones.classList.add('hidden');
  }

  const hpPct = Math.max(0, Math.min(1, hud.health / hud.maxHealth));
  hudHealthBar.style.transform = `scaleX(${hpPct})`;
  hudHealthText.textContent = String(hud.health);

  const filled = '★'.repeat(hud.wantedStars);
  const empty = '☆'.repeat(5 - hud.wantedStars);
  hudStars.textContent = filled + empty;
  hudStars.style.opacity = hud.wantedEvading ? '0.55' : '1';

  if (hud.mission.activeTitle) {
    hudMissionBox.classList.remove('hidden');
    hudMissionTitle.textContent = `${hud.mission.activeTitle} (${hud.mission.progressLabel})`;
    hudMissionTimer.textContent = `${hud.mission.timeRemaining}s`;
    hudMissionObjective.textContent = hud.mission.objectiveText;
  } else {
    hudMissionBox.classList.add('hidden');
  }

  // Banner del Modo Oleadas en los 8 sectores
  if (isOrbital && hud.wave.active) {
    hudWaveBanner.classList.remove('hidden');
    hudWaveTitle.textContent =
      hud.wave.waveNumber > 0
        ? `OLEADA ${hud.wave.waveNumber}${hud.wave.bossAlive ? ' · JEFE' : ''}`
        : 'OLEADA EN CAMINO';
    hudWaveCount.textContent =
      hud.wave.intermissionSec > 0
        ? `Siguiente en ${hud.wave.intermissionSec}s`
        : `Drones: ${hud.wave.dronesRemaining}/${hud.wave.dronesTotal}`;
    hudWaveSector.textContent = `Sector: ${hud.wave.sectorName}`;
    hudWaveStatus.textContent =
      hud.wave.dodgeStreak > 0
        ? `Esquiva x${hud.wave.dodgeStreak}`
        : hud.wave.bestWave > 0
          ? `Récord: Ol. ${hud.wave.bestWave}`
          : '';
  } else {
    hudWaveBanner.classList.add('hidden');
  }

  btnWaves.classList.toggle('hidden', !isOrbital);
  btnWaves.classList.toggle('paper-btn-wave-active', isOrbital && hud.wave.active);
  btnWaves.textContent = hud.wave.active
    ? `Oleada ${Math.max(1, hud.wave.waveNumber)} [G]`
    : 'Oleadas [G]';

  // Panel de Pirateo (Domo 3D + secuencia interactiva [1-4] + pulso EMP)
  if (isOrbital && hud.hack.active) {
    hudHackPanel.classList.remove('hidden');
    hudHackNode.textContent = `PIRATEO ${hud.hack.nodeIndex}/${hud.hack.nodeTotal} · ${hud.hack.sectorName}`;
    hudHackZoneState.textContent =
      hud.hack.empFlashSec > 0
        ? 'PULSO EMP +30%'
        : hud.hack.inZone
          ? 'EN ZONA'
          : `ACÉRCATE · ${hud.hack.distanceM} m`;
    const hPct = Math.max(0, Math.min(1, hud.hack.progress / 100));
    hudHackBar.style.transform = `scaleX(${hPct})`;
    hudHackPct.textContent = `${hud.hack.progress}%`;

    const sig = `${hud.hack.sequence.join('-')}:${hud.hack.stepIndex}`;
    if (sig !== lastHackSeqSignature) {
      lastHackSeqSignature = sig;
      hudHackSeq.innerHTML = '';
      hud.hack.sequence.forEach((digit, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className =
          idx < hud.hack.stepIndex
            ? 'hack-seq-btn is-done'
            : idx === hud.hack.stepIndex
              ? 'hack-seq-btn is-current'
              : 'hack-seq-btn';
        b.textContent = String(digit);
        b.addEventListener('click', () => engine.submitHackKey(digit));
        hudHackSeq.appendChild(b);
      });
    }
  } else {
    hudHackPanel.classList.add('hidden');
    lastHackSeqSignature = '';
  }

  // Panel de Entrega Express a Alta Velocidad (Callejones / Aros Aéreos)
  if (isOrbital && hud.courier.active) {
    hudCourierPanel.classList.remove('hidden');
    hudCourierMode.textContent =
      hud.courier.mode === 'aerial' ? 'ENTREGA AÉREA (CAZA)' : 'ENTREGA CALLEJONES';
    hudCourierMult.textContent =
      hud.courier.timeBonusFlashSec > 0
        ? `+6s · x${hud.courier.multiplier.toFixed(1)}`
        : `x${hud.courier.multiplier.toFixed(1)}`;
    hudCourierCp.textContent = `Punto ${hud.courier.checkpointIndex}/${hud.courier.checkpointTotal}`;
    hudCourierBonus.textContent = `Bono vel: +$${hud.courier.bonusMoney.toLocaleString('es-MX')} MXN`;
  } else {
    hudCourierPanel.classList.add('hidden');
  }

  hudControlsHint.textContent = hud.controlsHint;

  if (hud.toastText) {
    hudToast.classList.remove('hidden');
    hudToast.textContent = hud.toastText;
  } else {
    hudToast.classList.add('hidden');
  }

  if (hud.interactPrompt) {
    hudPrompt.classList.remove('hidden');
    hudPrompt.textContent = hud.interactPrompt;
  } else {
    hudPrompt.classList.add('hidden');
  }

  hudVehicle.textContent = hud.inShip ? `${hud.vehicleName} · Vuelo 3D` : hud.vehicleName;
  hudCamera.textContent = hud.cameraMode === 'third' ? '3ra persona' : '1ra persona';
  hudSpeed.textContent = String(hud.speedKmh);

  if (hud.inVehicle) {
    hudBoostRow.classList.remove('hidden');
    const bPct = Math.max(0, Math.min(1, hud.boostPct / 100));
    hudBoostBar.style.transform = `scaleX(${bPct})`;
    hudBoostText.textContent = `${hud.boostPct}%`;
  } else {
    hudBoostRow.classList.add('hidden');
  }

  // Parkour futurista (Jetpack + Dash) visible a pie en Ciudad Orbital
  if (isOrbital && !hud.inVehicle) {
    hudJetpackRow.classList.remove('hidden');
    const jPct = Math.max(0, Math.min(1, hud.jetpackPct / 100));
    hudJetpackBar.style.transform = `scaleX(${jPct})`;
    hudJetpackText.textContent = `${hud.jetpackPct}%`;
    hudDashStatus.textContent = hud.dashReady ? 'LISTO' : 'RECARGANDO';
    hudDashStatus.className = hud.dashReady ? 'font-bold hud-text-teal' : 'font-bold hud-text-muted';
  } else {
    hudJetpackRow.classList.add('hidden');
  }

  hudWeapon.textContent = hud.weaponName;
  hudRadioDial.textContent = hud.radioStation.dial;
  hudRadioName.textContent = hud.radioStation.name;
  btnRadioMute.textContent = hud.radioMuted ? 'Silencio' : 'Audio';

  btnLore.textContent = `Archivo 707 (${hud.discoveredLoreIds.length}/10)`;
  btnShop.textContent = isOrbital ? 'Estudio / Taller' : 'Tienda / Negocios';
  btnWorld.textContent = isOrbital ? 'Mapa: Sonora 1958' : 'Mapa: Ciudad Orbital';
  minimapLabel.textContent = isOrbital ? 'RADAR ORBITAL' : 'MAPA SONORA';
  hudGamepadLabel.textContent = hud.gamepadConnected ? 'Mando OK' : 'Teclado';
}

// ==================== MODAL MISIONES (CON FILTROS DE CATEGORÍA) ====================
document.querySelectorAll<HTMLButtonElement>('[data-mission-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeMissionFilter = btn.dataset.missionFilter ?? 'all';
    document.querySelectorAll('[data-mission-filter]').forEach((b) => {
      b.classList.toggle('mission-filter-active', b === btn);
    });
    renderMissionsModal();
  });
});

function renderMissionsModal(): void {
  const completed = latestHud?.completedMissions ?? [];
  const activeTitle = latestHud?.mission.activeTitle ?? null;
  const currentWorld = latestHud?.world ?? 'orbital';

  const filtered = MISSIONS.filter((m) => {
    if (activeMissionFilter === 'all') return true;
    if (activeMissionFilter === 'Sonora') return m.world === 'sonora';
    if (activeMissionFilter === 'Carreras') return m.category.startsWith('Carrera');
    return m.category === activeMissionFilter;
  });

  const ordered = [...filtered].sort((a, b) => {
    const aMatch = a.world === currentWorld ? 0 : 1;
    const bMatch = b.world === currentWorld ? 0 : 1;
    if (aMatch !== bMatch) return aMatch - bMatch;
    return 0;
  });

  missionsListEl.innerHTML = '';
  ordered.forEach((m) => {
    const isDone = completed.includes(m.id);
    const isActive = activeTitle === m.title;

    const card = document.createElement('div');
    card.className = isActive
      ? 'p-4 hud-modal-card-highlight flex flex-col sm:flex-row sm:items-center justify-between gap-3'
      : 'p-4 hud-modal-card flex flex-col sm:flex-row sm:items-center justify-between gap-3';

    const info = document.createElement('div');
    info.innerHTML = `
      <div class="text-xs hud-text-muted">${m.category} · ${m.world === 'sonora' ? 'Sonora 1958' : 'DLC Ciudad Orbital'} · Recompensa <span class="hud-text-teal font-bold">$${m.reward.toLocaleString('es-MX')} MXN</span></div>
      <div class="font-display text-lg font-bold hud-text-primary mt-0.5">${m.title}${isDone ? ' — Completada' : ''}</div>
      <p class="text-xs hud-text-secondary mt-1 leading-relaxed">${m.description}</p>
    `;

    const action = document.createElement('button');
    action.type = 'button';
    action.className = isActive ? 'paper-btn shrink-0' : 'paper-btn paper-btn-accent shrink-0';
    action.textContent = isActive ? 'Cancelar misión' : 'Iniciar misión';
    action.addEventListener('click', () => {
      if (isActive) {
        engine.cancelMission();
      } else {
        engine.startMission(m.id);
      }
      closeAllModals();
    });

    card.append(info, action);
    missionsListEl.appendChild(card);
  });
}

// ==================== MODAL TIENDA / TALLER CYBER707 ====================
function formatHexColor(hex?: number): string {
  if (hex === undefined) return '#00f0ff';
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function getShopTypeLabel(type: ShopItem['type']): string {
  if (type === 'upgrade') return 'Mejora Cyber';
  if (type === 'livery') return 'Pintura Custom';
  if (type === 'business') return 'Negocio';
  return 'Vehículo';
}

function renderShopModal(): void {
  const money = latestHud?.money ?? 0;
  const owned = latestHud?.ownedItems ?? [];
  const activeLiveryId = latestHud?.activeLiveryId ?? '';
  const isOrbital = (latestHud?.world ?? 'orbital') === 'orbital';

  shopBalanceEl.textContent = `$${money.toLocaleString('es-MX')} MXN`;
  shopModalTitle.textContent = isOrbital
    ? 'Taller Cyber707, Mejoras y Negocios Orbitales'
    : 'Tienda y Negocios — Sonora 1958';
  shopGarageBanner.classList.toggle('hidden', !isOrbital);

  const catalog = isOrbital ? ORBITAL_SHOP_ITEMS : SHOP_ITEMS;
  shopListEl.innerHTML = '';

  catalog.forEach((item) => {
    const isOwned = owned.includes(item.id);
    const isEquippedLivery = item.type === 'livery' && activeLiveryId === item.id;
    const isPermanentOwned = (item.type === 'business' || item.type === 'upgrade') && isOwned;
    const canAfford = money >= item.price;

    const card = document.createElement('div');
    card.className = isEquippedLivery
      ? 'p-4 hud-modal-card-highlight flex flex-col justify-between gap-3'
      : 'p-4 hud-modal-card flex flex-col justify-between gap-3';

    const swatchHtml =
      item.type === 'livery'
        ? `<div class="flex items-center gap-1.5 mt-1.5">
            <span class="inline-block w-4 h-4 border hud-divider" style="background-color:${formatHexColor(item.liveryHex)}"></span>
            <span class="inline-block w-4 h-4 border hud-divider" style="background-color:${formatHexColor(item.accentHex)}"></span>
            <span class="text-[10px] hud-text-muted">${isEquippedLivery ? 'Pintura equipada' : isOwned ? 'En tu garaje' : 'Acabado metálico + neón'}</span>
          </div>`
        : '';

    card.innerHTML = `
      <div>
        <div class="text-[11px] hud-text-muted">${getShopTypeLabel(item.type)} · ${item.zone}</div>
        <div class="font-display text-base font-bold hud-text-primary mt-0.5">${item.name}</div>
        <p class="text-xs hud-text-secondary mt-1 leading-snug">${item.description}</p>
        ${swatchHtml}
      </div>
    `;

    const footer = document.createElement('div');
    footer.className = 'flex items-center justify-between gap-2 pt-2 border-t hud-divider';

    const price = document.createElement('span');
    price.className = 'text-xs font-bold tabular-nums hud-text-teal';
    price.textContent =
      item.type === 'livery' && isOwned ? 'En propiedad' : `$${item.price.toLocaleString('es-MX')} MXN`;

    const buyBtn = document.createElement('button');
    buyBtn.type = 'button';

    if (isPermanentOwned || isEquippedLivery) {
      buyBtn.className = 'paper-btn opacity-65 cursor-not-allowed';
      buyBtn.disabled = true;
      buyBtn.textContent = isEquippedLivery
        ? 'Equipada'
        : item.type === 'upgrade'
          ? 'Instalada'
          : 'Adquirido';
    } else if (item.type === 'livery' && isOwned) {
      buyBtn.className = 'paper-btn';
      buyBtn.textContent = 'Equipar';
    } else {
      buyBtn.className = 'paper-btn paper-btn-accent';
      buyBtn.textContent = canAfford ? 'Comprar' : 'Sin fondos';
    }

    buyBtn.addEventListener('click', () => {
      const res = engine.buyShopItem(item.id);
      if (res.ok) {
        renderShopModal();
      } else {
        engine.showToast(res.message, 2.5);
      }
    });

    footer.append(price, buyBtn);
    card.appendChild(footer);
    shopListEl.appendChild(card);
  });

  renderStudioPane();
  renderGlbSlotsPane();
}

// ==================== ESTUDIO VISUAL 3D + IMPORTADOR GLB ====================
const shopPaneStudio = document.getElementById('shop-pane-studio')!;
const shopPaneGlb = document.getElementById('shop-pane-glb')!;
const shopPaneStore = document.getElementById('shop-pane-store')!;
const studioTargetHover = document.getElementById('studio-target-hover')!;
const studioTargetShip = document.getElementById('studio-target-ship')!;
const studioBtnReset = document.getElementById('studio-btn-reset')!;
const studioFinishGrid = document.getElementById('studio-finish-grid')!;
const studioBaseColor = document.getElementById('studio-base-color') as HTMLInputElement;
const studioHoloIntensity = document.getElementById('studio-holo-intensity') as HTMLInputElement;
const studioHoloVal = document.getElementById('studio-holo-val')!;
const studioDecalGrid = document.getElementById('studio-decal-grid')!;
const studioDecalOpacity = document.getElementById('studio-decal-opacity') as HTMLInputElement;
const studioDecalOpacityVal = document.getElementById('studio-decal-opacity-val')!;
const studioLedUnderglow = document.getElementById('studio-led-underglow') as HTMLInputElement;
const studioLedTrim = document.getElementById('studio-led-trim') as HTMLInputElement;
const studioLedHeadlights = document.getElementById('studio-led-headlights') as HTMLInputElement;
const studioLedThrusters = document.getElementById('studio-led-thrusters') as HTMLInputElement;
const studioLedMode = document.getElementById('studio-led-mode') as HTMLSelectElement;
const studioLedIntensity = document.getElementById('studio-led-intensity') as HTMLInputElement;
const studioLedIntensityVal = document.getElementById('studio-led-intensity-val')!;
const glbSlotsList = document.getElementById('glb-slots-list')!;

const PAINT_FINISH_CARDS: { id: PaintFinishId; label: string; gradient: string }[] = [
  { id: 'holo_prism', label: 'Prisma Holo', gradient: 'linear-gradient(90deg,#00f0ff,#9c4dff,#ff2e93)' },
  { id: 'chrome_iridescent', label: 'Cromo Iridiscente', gradient: 'linear-gradient(90deg,#88d8ff,#ffffff,#ff9fe5)' },
  { id: 'carbon_titanium', label: 'Carbono Titanio', gradient: 'linear-gradient(90deg,#1a2130,#46546b,#222b3d)' },
  { id: 'cyber_gold', label: 'Oro Cyber', gradient: 'linear-gradient(90deg,#8a5a10,#ffd86b,#fff0a8)' },
  { id: 'vapor_mirage', label: 'Espejismo Vapor', gradient: 'linear-gradient(90deg,#ff2e93,#00f0ff,#7cffb2)' },
  { id: 'obsidian_matte', label: 'Obsidiana Mate', gradient: 'linear-gradient(90deg,#0c0f16,#232938,#111520)' },
];

const DECAL_CARDS: { id: DecalId; label: string; tag: string }[] = [
  { id: 'none', label: 'Sin Calco', tag: 'LIMPIO' },
  { id: 'dragon_707', label: 'Dragón 707', tag: 'IA 4K' },
  { id: 'vanguard', label: 'Vanguardia', tag: 'IA 4K' },
  { id: 'jsr_graffiti', label: 'Graffiti JSR', tag: 'STREET' },
  { id: 'cyber_stripes', label: 'Franjas Cyber', tag: 'RACING' },
  { id: 'bio_circuit', label: 'Bio-Circuito', tag: 'NEÓN' },
];

function setShopTab(tab: 'studio' | 'glb' | 'store'): void {
  activeShopTab = tab;
  shopPaneStudio.classList.toggle('hidden', tab !== 'studio');
  shopPaneGlb.classList.toggle('hidden', tab !== 'glb');
  shopPaneStore.classList.toggle('hidden', tab !== 'store');
  document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((b) => {
    b.classList.toggle('studio-tab-active', b.dataset.shopTab === tab);
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = (btn.dataset.shopTab as 'studio' | 'glb' | 'store') ?? 'studio';
    setShopTab(tab);
    if (tab === 'studio') {
      engine.focusVehicleForStudio(activeStudioTarget);
      renderStudioPane();
    } else if (tab === 'glb') {
      renderGlbSlotsPane();
    }
  });
});

function renderStudioPane(): void {
  const cfg = engine.getVehicleCustomization(activeStudioTarget);
  studioTargetHover.classList.toggle('studio-tab-active', activeStudioTarget === 'hover707');
  studioTargetShip.classList.toggle('studio-tab-active', activeStudioTarget === 'starship707');

  studioFinishGrid.innerHTML = '';
  PAINT_FINISH_CARDS.forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = cfg.finish === f.id ? 'studio-swatch is-selected' : 'studio-swatch';
    btn.innerHTML = `
      <span class="studio-swatch-bar" style="background:${f.gradient}"></span>
      <span class="text-[11px] font-bold leading-tight">${f.label}</span>
    `;
    btn.addEventListener('click', () => {
      engine.updateVehicleCustomization(activeStudioTarget, { finish: f.id });
      renderStudioPane();
    });
    studioFinishGrid.appendChild(btn);
  });

  studioBaseColor.value = cfg.baseColor;
  studioHoloIntensity.value = String(cfg.holoIntensity);
  studioHoloVal.textContent = `${Math.round(cfg.holoIntensity * 100)}%`;

  studioDecalGrid.innerHTML = '';
  DECAL_CARDS.forEach((d) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = cfg.decal === d.id ? 'studio-decal-card is-selected' : 'studio-decal-card';
    const previewUrl = DECAL_PREVIEW_URLS[d.id];
    btn.innerHTML = previewUrl
      ? `<img src="${previewUrl}" alt="${d.label}" class="studio-decal-thumb" />
         <span class="text-[10px] font-bold leading-tight">${d.label}</span>`
      : `<div class="studio-decal-thumb flex items-center justify-center text-[10px] font-bold hud-text-teal">${d.tag}</div>
         <span class="text-[10px] font-bold leading-tight">${d.label}</span>`;
    btn.addEventListener('click', () => {
      engine.updateVehicleCustomization(activeStudioTarget, { decal: d.id });
      renderStudioPane();
    });
    studioDecalGrid.appendChild(btn);
  });

  studioDecalOpacity.value = String(cfg.decalOpacity);
  studioDecalOpacityVal.textContent = `${Math.round(cfg.decalOpacity * 100)}%`;

  studioLedUnderglow.value = cfg.leds.underglow;
  studioLedTrim.value = cfg.leds.trim;
  studioLedHeadlights.value = cfg.leds.headlights;
  studioLedThrusters.value = cfg.leds.thrusters;
  studioLedMode.value = cfg.leds.mode;
  studioLedIntensity.value = String(cfg.leds.intensity);
  studioLedIntensityVal.textContent = `${Math.round(cfg.leds.intensity * 100)}%`;
}

studioTargetHover.addEventListener('click', () => {
  activeStudioTarget = 'hover707';
  engine.focusVehicleForStudio('hover707');
  renderStudioPane();
});
studioTargetShip.addEventListener('click', () => {
  activeStudioTarget = 'starship707';
  engine.focusVehicleForStudio('starship707');
  renderStudioPane();
});
studioBtnReset.addEventListener('click', () => {
  engine.resetVehicleCustomization(activeStudioTarget);
  renderStudioPane();
  engine.showToast('Acabado holográfico y LEDs restablecidos.', 2.2);
});
studioBaseColor.addEventListener('input', () => {
  engine.updateVehicleCustomization(activeStudioTarget, { baseColor: studioBaseColor.value });
});
studioHoloIntensity.addEventListener('input', () => {
  const v = Number(studioHoloIntensity.value);
  studioHoloVal.textContent = `${Math.round(v * 100)}%`;
  engine.updateVehicleCustomization(activeStudioTarget, { holoIntensity: v });
});
studioDecalOpacity.addEventListener('input', () => {
  const v = Number(studioDecalOpacity.value);
  studioDecalOpacityVal.textContent = `${Math.round(v * 100)}%`;
  engine.updateVehicleCustomization(activeStudioTarget, { decalOpacity: v });
});
studioLedUnderglow.addEventListener('input', () => {
  engine.updateVehicleCustomization(activeStudioTarget, { leds: { underglow: studioLedUnderglow.value } });
});
studioLedTrim.addEventListener('input', () => {
  engine.updateVehicleCustomization(activeStudioTarget, { leds: { trim: studioLedTrim.value } });
});
studioLedHeadlights.addEventListener('input', () => {
  engine.updateVehicleCustomization(activeStudioTarget, { leds: { headlights: studioLedHeadlights.value } });
});
studioLedThrusters.addEventListener('input', () => {
  engine.updateVehicleCustomization(activeStudioTarget, { leds: { thrusters: studioLedThrusters.value } });
});
studioLedMode.addEventListener('change', () => {
  engine.updateVehicleCustomization(activeStudioTarget, {
    leds: { mode: studioLedMode.value as LedMode },
  });
});
studioLedIntensity.addEventListener('input', () => {
  const v = Number(studioLedIntensity.value);
  studioLedIntensityVal.textContent = `${Math.round(v * 100)}%`;
  engine.updateVehicleCustomization(activeStudioTarget, { leds: { intensity: v } });
});

const GLB_SLOT_META: { slot: GlbSlotId; title: string; subtitle: string }[] = [
  { slot: 'hero', title: 'Protagonista', subtitle: 'Reemplaza el avatar a pie (altura auto-ajustada a 1.86 m)' },
  { slot: 'hover707', title: 'Aerodeslizador 707', subtitle: 'Reemplaza la carrocería del supercar hover (4.7 m)' },
  { slot: 'starship707', title: 'Caza Orbital 707', subtitle: 'Reemplaza la nave de vuelo 3D libre (5.8 m)' },
];

function renderGlbSlotsPane(): void {
  const statusMap = engine.getGlbSlotStatus();
  glbSlotsList.innerHTML = '';

  GLB_SLOT_META.forEach(({ slot, title, subtitle }) => {
    const st = statusMap[slot];
    const card = document.createElement('div');
    card.className = 'p-3 hud-modal-card space-y-2.5';

    const header = document.createElement('div');
    header.className = 'flex items-start justify-between gap-2';
    header.innerHTML = `
      <div>
        <div class="font-display text-sm font-bold hud-text-primary">${title}</div>
        <div class="text-[10px] hud-text-muted">${subtitle}</div>
      </div>
      <span class="text-[10px] font-bold ${st.loaded ? 'hud-text-teal' : 'hud-text-muted'} whitespace-nowrap">
        ${st.loaded ? (st.hasAnimations ? 'GLB Animado' : 'GLB Activo') : 'Nativo PBR'}
      </span>
    `;

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.glb,.gltf';
    fileInput.className = 'hidden';

    const dropzone = document.createElement('div');
    dropzone.className = 'glb-dropzone';
    dropzone.innerHTML = st.loaded
      ? `<div class="font-bold hud-text-teal truncate">${st.fileName}</div>
         <div class="text-[10px] hud-text-muted mt-0.5">Haz clic o arrastra otro .GLB/.GLTF para reemplazar</div>`
      : `<div class="font-bold hud-text-primary">Cargar archivo .GLB / .GLTF</div>
         <div class="text-[10px] hud-text-muted mt-0.5">Arrastra tu modelo de Blender aquí o haz clic para elegir</div>`;

    const handleFile = async (file: File | undefined) => {
      if (!file) return;
      dropzone.innerHTML = `<div class="font-bold hud-text-accent">Procesando ${file.name}...</div>`;
      try {
        await engine.importGlbForSlot(slot, file);
        renderGlbSlotsPane();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al leer el archivo GLB.';
        engine.showToast(msg, 3.6);
        renderGlbSlotsPane();
      }
    };

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      void handleFile(e.dataTransfer?.files?.[0]);
    });
    fileInput.addEventListener('change', () => {
      void handleFile(fileInput.files?.[0]);
    });

    card.append(header, fileInput, dropzone);

    if (st.loaded) {
      const controls = document.createElement('div');
      controls.className = 'grid grid-cols-2 gap-2.5 pt-1';

      const scaleBox = document.createElement('div');
      scaleBox.innerHTML = `
        <div class="flex justify-between text-[10px] mb-0.5">
          <span class="font-bold hud-text-primary">Escala</span>
          <span class="tabular-nums hud-text-teal font-bold">${st.scale.toFixed(2)}x</span>
        </div>
      `;
      const scaleInput = document.createElement('input');
      scaleInput.type = 'range';
      scaleInput.min = '0.25';
      scaleInput.max = '3.0';
      scaleInput.step = '0.05';
      scaleInput.value = String(st.scale);
      scaleInput.className = 'hud-range';
      scaleBox.appendChild(scaleInput);

      const yawBox = document.createElement('div');
      yawBox.innerHTML = `
        <div class="flex justify-between text-[10px] mb-0.5">
          <span class="font-bold hud-text-primary">Rotación Y</span>
          <span class="tabular-nums hud-text-teal font-bold">${Math.round(st.yawDeg)}°</span>
        </div>
      `;
      const yawInput = document.createElement('input');
      yawInput.type = 'range';
      yawInput.min = '-180';
      yawInput.max = '180';
      yawInput.step = '5';
      yawInput.value = String(st.yawDeg);
      yawInput.className = 'hud-range';
      yawBox.appendChild(yawInput);

      const syncTransform = () => {
        const s = Number(scaleInput.value);
        const y = Number(yawInput.value);
        scaleBox.querySelector('.hud-text-teal')!.textContent = `${s.toFixed(2)}x`;
        yawBox.querySelector('.hud-text-teal')!.textContent = `${Math.round(y)}°`;
        engine.updateGlbSlotTransform(slot, s, y);
      };
      scaleInput.addEventListener('input', syncTransform);
      yawInput.addEventListener('input', syncTransform);

      controls.append(scaleBox, yawBox);

      const resetRow = document.createElement('div');
      resetRow.className = 'flex justify-end pt-1';
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'paper-btn-sm';
      resetBtn.textContent = 'Restaurar nativo';
      resetBtn.addEventListener('click', () => {
        engine.clearGlbSlot(slot);
        renderGlbSlotsPane();
      });
      resetRow.appendChild(resetBtn);

      card.append(controls, resetRow);
    }

    glbSlotsList.appendChild(card);
  });
}

// ==================== MODAL ARCHIVO 707 (LORE OFICIAL) ====================
function renderLoreModal(highlightId?: string): void {
  const entries = engine.getLoreEntries();
  const discoveredCount = entries.filter((e) => e.discovered).length;
  loreProgressEl.textContent = `${discoveredCount} / ${entries.length}`;

  const layerLabels: Record<string, string> = {
    surface: 'Capa 1 · Superficie',
    subcity: 'Capa 2 · Sub-ciudad',
    core: 'Capa 3 · Núcleo 0-G',
  };

  loreListEl.innerHTML = '';
  entries.forEach((entry) => {
    const isHighlighted = highlightId === entry.id;
    const card = document.createElement('article');
    card.className = isHighlighted
      ? 'p-3.5 hud-modal-card-highlight flex gap-3 items-start'
      : 'p-3.5 hud-modal-card flex gap-3 items-start';

    const iconBox = document.createElement('div');
    iconBox.className =
      'w-12 h-12 shrink-0 border hud-divider bg-[#121626] overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:block';
    iconBox.innerHTML = getSectorIconSvg(entry.sectorId);

    const body = document.createElement('div');
    body.className = 'min-w-0 flex-1';

    const meta = document.createElement('div');
    meta.className = 'flex items-center justify-between gap-2 text-[10px] font-bold hud-text-muted';
    meta.textContent = `${layerLabels[entry.layer] ?? entry.layer} · ${entry.discovered ? 'Escaneada' : 'Por explorar'}`;

    const title = document.createElement('h3');
    title.className = 'font-display text-base font-bold hud-text-primary mt-0.5';
    title.textContent = entry.title;

    const desc = document.createElement('p');
    desc.className = 'text-xs hud-text-secondary mt-1 leading-relaxed';
    desc.textContent = entry.text;

    body.append(meta, title, desc);
    card.append(iconBox, body);
    loreListEl.appendChild(card);

    if (isHighlighted) {
      requestAnimationFrame(() => card.scrollIntoView({ block: 'nearest' }));
    }
  });
}

// ==================== ASISTENTE CALIBRADOR DE MANDO (NSW WIRED + W3C) ====================
const calPadName = document.getElementById('cal-pad-name')!;
const calStepTitle = document.getElementById('cal-step-title')!;
const calStepDesc = document.getElementById('cal-step-desc')!;
const calActionRow = document.getElementById('cal-action-row')!;
const btnCalStart = document.getElementById('btn-cal-start')!;
const btnCalConfirmRest = document.getElementById('btn-cal-confirm-rest')!;
const calDetectStatus = document.getElementById('cal-detect-status')!;
const calRawAxes = document.getElementById('cal-raw-axes')!;
const calOutputAxes = document.getElementById('cal-output-axes')!;
const calDeadzone = document.getElementById('cal-deadzone') as HTMLInputElement;
const calDeadzoneVal = document.getElementById('cal-deadzone-val')!;
const calButtonsGrid = document.getElementById('cal-buttons-grid')!;
const btnCalReset = document.getElementById('btn-cal-reset')!;
const btnCalSave = document.getElementById('btn-cal-save')!;

type CalStep = 'idle' | 'rest' | 'moveX' | 'moveY' | 'camX' | 'camY' | 'done';
let calStep: CalStep = 'idle';
let draftMapping: GamepadMapping = engine.input.getMapping();
let listeningButtonKey: keyof GamepadMapping['buttons'] | null = null;
let calIntervalId: number | null = null;
let gestureLockUntil = 0;

const BUTTON_LABELS: Record<keyof GamepadMapping['buttons'], string> = {
  jump: 'Saltar (A)',
  sprint: 'Correr (X)',
  interact: 'Interactuar [F]',
  camera: 'Cámara (Y)',
  fire: 'Disparar (RT)',
  radio: 'Radio',
};

function renderCalButtons(): void {
  calButtonsGrid.innerHTML = '';
  (Object.keys(BUTTON_LABELS) as (keyof GamepadMapping['buttons'])[]).forEach((key) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isListening = listeningButtonKey === key;
    btn.className = isListening ? 'paper-btn paper-btn-accent text-left' : 'paper-btn text-left';
    btn.textContent = isListening
      ? `${BUTTON_LABELS[key]}: Pulsa botón...`
      : `${BUTTON_LABELS[key]}: B${draftMapping.buttons[key]}`;
    btn.addEventListener('click', () => {
      listeningButtonKey = key;
      renderCalButtons();
    });
    calButtonsGrid.appendChild(btn);
  });
}

function setCalStep(step: CalStep): void {
  calStep = step;
  gestureLockUntil = performance.now() + 450;

  if (step === 'idle') {
    calStepTitle.textContent = 'Listo para calibrar';
    calStepDesc.textContent =
      'Si tu mando NSW wired descansa en ejes distintos de 0 o tiene algún stick invertido, inicia la calibración guiada.';
    calActionRow.classList.add('hidden');
  } else if (step === 'rest') {
    calStepTitle.textContent = 'Paso 1 de 5 — Capturar reposo (Neutral)';
    calStepDesc.textContent =
      'Suelta ambos sticks completamente y pulsa "Capturar reposo ahora". Esto guarda el valor base de cada eje (aunque no sea 0).';
    calActionRow.classList.remove('hidden');
    btnCalConfirmRest.classList.remove('hidden');
    calDetectStatus.textContent = 'Esperando captura de reposo...';
  } else if (step === 'moveX') {
    calStepTitle.textContent = 'Paso 2 de 5 — Stick Izquierdo hacia la DERECHA';
    calStepDesc.textContent = 'Empuja el Stick Izquierdo totalmente a la DERECHA y mantenlo un instante.';
    calActionRow.classList.remove('hidden');
    btnCalConfirmRest.classList.add('hidden');
    calDetectStatus.textContent = 'Detectando eje y signo...';
  } else if (step === 'moveY') {
    calStepTitle.textContent = 'Paso 3 de 5 — Stick Izquierdo hacia ADELANTE (Arriba)';
    calStepDesc.textContent = 'Empuja el Stick Izquierdo totalmente hacia ARRIBA / ADELANTE.';
    calDetectStatus.textContent = 'Detectando eje y signo...';
  } else if (step === 'camX') {
    calStepTitle.textContent = 'Paso 4 de 5 — Stick Derecho hacia la DERECHA';
    calStepDesc.textContent = 'Empuja el Stick Derecho (cámara) totalmente a la DERECHA.';
    calDetectStatus.textContent = 'Detectando eje y signo...';
  } else if (step === 'camY') {
    calStepTitle.textContent = 'Paso 5 de 5 — Stick Derecho hacia ARRIBA';
    calStepDesc.textContent = 'Empuja el Stick Derecho (cámara) totalmente hacia ARRIBA.';
    calDetectStatus.textContent = 'Detectando eje y signo...';
  } else if (step === 'done') {
    calStepTitle.textContent = 'Calibración completada';
    calStepDesc.textContent =
      'Ejes, signos y valores de reposo detectados correctamente. Verifica las barras abajo y pulsa "Guardar en localStorage".';
    calActionRow.classList.add('hidden');
  }
}

function startCalibratorMonitor(): void {
  draftMapping = engine.input.getMapping();
  calDeadzone.value = String(draftMapping.deadzone);
  calDeadzoneVal.textContent = draftMapping.deadzone.toFixed(2);
  listeningButtonKey = null;
  setCalStep('idle');
  renderCalButtons();

  stopCalibratorMonitor();
  calIntervalId = window.setInterval(() => {
    const snap = engine.input.getRawGamepadSnapshot();
    calPadName.textContent = snap.connected
      ? `Mando activo: ${snap.name}`
      : 'Ningún mando conectado — conecta un mando USB/Bluetooth y pulsa un botón.';

    if (!snap.connected) {
      calRawAxes.textContent = 'Sin datos de mando.';
      calOutputAxes.textContent = 'Conecta un mando para probar.';
      return;
    }

    // Mostrar ejes sin procesar
    calRawAxes.innerHTML = snap.axes
      .map((val, idx) => {
        const rest = draftMapping.restValues[idx] ?? 0;
        return `<div>Eje ${idx}: <strong class="hud-text-primary">${val.toFixed(2)}</strong> <span class="hud-text-muted">(reposo ${rest.toFixed(2)})</span></div>`;
      })
      .join('');

    // Calcular salida calibrada usando draftMapping
    const evalAxis = (axisIndex: number, sign: 1 | -1) => {
      const raw = snap.axes[axisIndex] ?? 0;
      const rest = draftMapping.restValues[axisIndex] ?? 0;
      const delta = raw - rest;
      if (Math.abs(delta) < draftMapping.deadzone) return 0;
      return Math.max(-1, Math.min(1, delta * sign));
    };

    const outItems = [
      ['Mover X', evalAxis(draftMapping.moveX.axisIndex, draftMapping.moveX.sign), draftMapping.moveX],
      ['Mover Y', evalAxis(draftMapping.moveY.axisIndex, draftMapping.moveY.sign), draftMapping.moveY],
      ['Cámara X', evalAxis(draftMapping.camX.axisIndex, draftMapping.camX.sign), draftMapping.camX],
      ['Cámara Y', evalAxis(draftMapping.camY.axisIndex, draftMapping.camY.sign), draftMapping.camY],
    ] as const;

    calOutputAxes.innerHTML = outItems
      .map(([label, val, cal]) => {
        const signStr = cal.sign > 0 ? '+' : '-';
        return `<div class="flex justify-between"><span>${label} (Eje ${cal.axisIndex} ${signStr})</span><strong class="hud-text-primary">${val.toFixed(2)}</strong></div>`;
      })
      .join('');

    // Reasignación de botón si está escuchando
    if (listeningButtonKey) {
      const pressedIdx = snap.buttons.findIndex((b) => b);
      if (pressedIdx >= 0) {
        draftMapping.buttons[listeningButtonKey] = pressedIdx;
        listeningButtonKey = null;
        renderCalButtons();
      }
    }

    // Detección automática de eje + signo durante pasos de gesto
    if (
      (calStep === 'moveX' || calStep === 'moveY' || calStep === 'camX' || calStep === 'camY') &&
      performance.now() > gestureLockUntil
    ) {
      let bestAxis = -1;
      let bestDelta = 0;
      snap.axes.forEach((raw, idx) => {
        const rest = draftMapping.restValues[idx] ?? 0;
        const delta = raw - rest;
        if (Math.abs(delta) > Math.abs(bestDelta)) {
          bestDelta = delta;
          bestAxis = idx;
        }
      });

      if (bestAxis >= 0 && Math.abs(bestDelta) > 0.48) {
        const sign: 1 | -1 = bestDelta > 0 ? 1 : -1;
        draftMapping[calStep] = { axisIndex: bestAxis, sign };
        if (calStep === 'moveX') setCalStep('moveY');
        else if (calStep === 'moveY') setCalStep('camX');
        else if (calStep === 'camX') setCalStep('camY');
        else if (calStep === 'camY') setCalStep('done');
      }
    }
  }, 60);
}

function stopCalibratorMonitor(): void {
  if (calIntervalId !== null) {
    window.clearInterval(calIntervalId);
    calIntervalId = null;
  }
}

btnCalStart.addEventListener('click', () => setCalStep('rest'));
btnCalConfirmRest.addEventListener('click', () => {
  const snap = engine.input.getRawGamepadSnapshot();
  if (!snap.connected) {
    calDetectStatus.textContent = 'Conecta un mando y pulsa un botón primero.';
    return;
  }
  draftMapping.restValues = snap.axes.map((v) => Number(v.toFixed(3)));
  setCalStep('moveX');
});

calDeadzone.addEventListener('input', () => {
  draftMapping.deadzone = Number(calDeadzone.value);
  calDeadzoneVal.textContent = draftMapping.deadzone.toFixed(2);
});

btnCalReset.addEventListener('click', () => {
  draftMapping = engine.input.resetMapping();
  calDeadzone.value = String(draftMapping.deadzone);
  calDeadzoneVal.textContent = draftMapping.deadzone.toFixed(2);
  renderCalButtons();
  setCalStep('idle');
  engine.showToast('Mapeo de mando restablecido a estándar W3C.', 2.5);
});

btnCalSave.addEventListener('click', () => {
  engine.input.saveMapping(draftMapping);
  engine.showToast('Calibración de mando guardada en localStorage.', 3);
  closeAllModals();
});

// ==================== MODAL AJUSTES EN VIVO (GRÁFICOS, VOLUMEN Y MANDO) ====================
const setExposure = document.getElementById('set-exposure') as HTMLInputElement;
const valExposure = document.getElementById('val-exposure')!;
const setContrast = document.getElementById('set-contrast') as HTMLInputElement;
const valContrast = document.getElementById('val-contrast')!;
const setBloom = document.getElementById('set-bloom') as HTMLInputElement;
const valBloom = document.getElementById('val-bloom')!;
const setFog = document.getElementById('set-fog') as HTMLInputElement;
const valFog = document.getElementById('val-fog')!;
const setFov = document.getElementById('set-fov') as HTMLInputElement;
const valFov = document.getElementById('val-fov')!;
const setWeather = document.getElementById('set-weather') as HTMLSelectElement;
const setOutlines = document.getElementById('set-outlines') as HTMLInputElement;

const setVolMaster = document.getElementById('set-vol-master') as HTMLInputElement;
const valVolMaster = document.getElementById('val-vol-master')!;
const setVolMusic = document.getElementById('set-vol-music') as HTMLInputElement;
const valVolMusic = document.getElementById('val-vol-music')!;
const setVolSfx = document.getElementById('set-vol-sfx') as HTMLInputElement;
const valVolSfx = document.getElementById('val-vol-sfx')!;
const setVolEngine = document.getElementById('set-vol-engine') as HTMLInputElement;
const valVolEngine = document.getElementById('val-vol-engine')!;

const setCamSens = document.getElementById('set-cam-sens') as HTMLInputElement;
const valCamSens = document.getElementById('val-cam-sens')!;
const setSteerSens = document.getElementById('set-steer-sens') as HTMLInputElement;
const valSteerSens = document.getElementById('val-steer-sens')!;
const setDeadzone = document.getElementById('set-deadzone') as HTMLInputElement;
const valDeadzone = document.getElementById('val-deadzone')!;
const setInvertCam = document.getElementById('set-invert-cam') as HTMLInputElement;
const setInvertFlight = document.getElementById('set-invert-flight') as HTMLInputElement;

const btnPresetBalanced = document.getElementById('btn-preset-balanced')!;
const btnPresetJsr = document.getElementById('btn-preset-jsr')!;
const btnPresetPerf = document.getElementById('btn-preset-perf')!;
const btnOpenCalibrator = document.getElementById('btn-open-calibrator')!;
const btnSettingsReset = document.getElementById('btn-settings-reset')!;

function applySettingsToDom(s: GameSettings): void {
  setExposure.value = String(s.exposure);
  valExposure.textContent = s.exposure.toFixed(2);
  setContrast.value = String(s.contrast);
  valContrast.textContent = s.contrast.toFixed(2);
  setBloom.value = String(s.bloomStrength);
  valBloom.textContent = s.bloomStrength.toFixed(2);
  setFog.value = String(s.fogScale);
  valFog.textContent = `${Math.round(s.fogScale * 100)}%`;
  setFov.value = String(s.fov);
  valFov.textContent = `${Math.round(s.fov)}°`;
  setWeather.value = s.weatherQuality;
  setOutlines.checked = s.celOutlines;

  setVolMaster.value = String(s.masterVolume);
  valVolMaster.textContent = `${Math.round(s.masterVolume * 100)}%`;
  setVolMusic.value = String(s.musicVolume);
  valVolMusic.textContent = `${Math.round(s.musicVolume * 100)}%`;
  setVolSfx.value = String(s.sfxVolume);
  valVolSfx.textContent = `${Math.round(s.sfxVolume * 100)}%`;
  setVolEngine.value = String(s.engineVolume);
  valVolEngine.textContent = `${Math.round(s.engineVolume * 100)}%`;

  setCamSens.value = String(s.cameraSensitivity);
  valCamSens.textContent = `${s.cameraSensitivity.toFixed(2)}x`;
  setSteerSens.value = String(s.steerSensitivity);
  valSteerSens.textContent = `${s.steerSensitivity.toFixed(2)}x`;
  const dz = engine.input.getMapping().deadzone;
  setDeadzone.value = String(dz);
  valDeadzone.textContent = dz.toFixed(2);
  setInvertCam.checked = s.invertCamY;
  setInvertFlight.checked = s.invertFlightY;
}

function syncSettingsModal(): void {
  applySettingsToDom(engine.getSettings());
}

setExposure.addEventListener('input', () => {
  const v = Number(setExposure.value);
  valExposure.textContent = v.toFixed(2);
  engine.updateSettings({ exposure: v });
});
setContrast.addEventListener('input', () => {
  const v = Number(setContrast.value);
  valContrast.textContent = v.toFixed(2);
  engine.updateSettings({ contrast: v });
});
setBloom.addEventListener('input', () => {
  const v = Number(setBloom.value);
  valBloom.textContent = v.toFixed(2);
  engine.updateSettings({ bloomStrength: v });
});
setFog.addEventListener('input', () => {
  const v = Number(setFog.value);
  valFog.textContent = `${Math.round(v * 100)}%`;
  engine.updateSettings({ fogScale: v });
});
setFov.addEventListener('input', () => {
  const v = Number(setFov.value);
  valFov.textContent = `${Math.round(v)}°`;
  engine.updateSettings({ fov: v });
});
setWeather.addEventListener('change', () => {
  engine.updateSettings({ weatherQuality: setWeather.value as WeatherQuality });
});
setOutlines.addEventListener('change', () => {
  engine.updateSettings({ celOutlines: setOutlines.checked });
});

setVolMaster.addEventListener('input', () => {
  const v = Number(setVolMaster.value);
  valVolMaster.textContent = `${Math.round(v * 100)}%`;
  engine.sound.unlock();
  engine.updateSettings({ masterVolume: v });
});
setVolMusic.addEventListener('input', () => {
  const v = Number(setVolMusic.value);
  valVolMusic.textContent = `${Math.round(v * 100)}%`;
  engine.sound.unlock();
  engine.updateSettings({ musicVolume: v });
});
setVolSfx.addEventListener('input', () => {
  const v = Number(setVolSfx.value);
  valVolSfx.textContent = `${Math.round(v * 100)}%`;
  engine.sound.unlock();
  engine.updateSettings({ sfxVolume: v });
});
setVolEngine.addEventListener('input', () => {
  const v = Number(setVolEngine.value);
  valVolEngine.textContent = `${Math.round(v * 100)}%`;
  engine.sound.unlock();
  engine.updateSettings({ engineVolume: v });
});

setCamSens.addEventListener('input', () => {
  const v = Number(setCamSens.value);
  valCamSens.textContent = `${v.toFixed(2)}x`;
  engine.updateSettings({ cameraSensitivity: v });
});
setSteerSens.addEventListener('input', () => {
  const v = Number(setSteerSens.value);
  valSteerSens.textContent = `${v.toFixed(2)}x`;
  engine.updateSettings({ steerSensitivity: v });
});
setDeadzone.addEventListener('input', () => {
  const v = Number(setDeadzone.value);
  valDeadzone.textContent = v.toFixed(2);
  engine.input.setDeadzone(v);
});
setInvertCam.addEventListener('change', () => {
  engine.updateSettings({ invertCamY: setInvertCam.checked });
});
setInvertFlight.addEventListener('change', () => {
  engine.updateSettings({ invertFlightY: setInvertFlight.checked });
});

btnPresetBalanced.addEventListener('click', () => {
  const updated = engine.updateSettings({
    exposure: 0.86,
    contrast: 1.0,
    bloomStrength: 0.22,
    fogScale: 1.0,
    celOutlines: true,
    weatherQuality: 'high',
  });
  applySettingsToDom(updated);
});

btnPresetJsr.addEventListener('click', () => {
  const updated = engine.updateSettings({
    exposure: 0.94,
    contrast: 1.12,
    bloomStrength: 0.34,
    fogScale: 0.82,
    celOutlines: true,
    weatherQuality: 'high',
  });
  applySettingsToDom(updated);
});

btnPresetPerf.addEventListener('click', () => {
  const updated = engine.updateSettings({
    exposure: 0.84,
    contrast: 1.0,
    bloomStrength: 0.0,
    fogScale: 0.7,
    celOutlines: false,
    weatherQuality: 'low',
  });
  applySettingsToDom(updated);
});

btnOpenCalibrator.addEventListener('click', () => openModal(modalCalibrate));
btnSettingsReset.addEventListener('click', () => {
  const reset = engine.resetSettings();
  applySettingsToDom(reset);
  engine.showToast('Ajustes gráficos, de audio y mando restablecidos.', 2.5);
});

// ==================== EVENTOS DE BOTONES PRINCIPALES ====================
btnWaves.addEventListener('click', () => engine.toggleWaveMode());
btnMissions.addEventListener('click', () => openModal(modalMissions));
btnLore.addEventListener('click', () => openModal(modalLore));
btnShop.addEventListener('click', () => openModal(modalShop));
btnSettings.addEventListener('click', () => openModal(modalSettings));
btnPause.addEventListener('click', () => openModal(modalPause));

let hudHidden = false;
function toggleCinemaMode(): void {
  hudHidden = !hudHidden;
  hudOverlay.classList.toggle('opacity-0', hudHidden);
  hudOverlay.classList.toggle('pointer-events-none', true);
  hudOverlay.style.visibility = hudHidden ? 'hidden' : 'visible';
  btnZenRestore.classList.toggle('hidden', !hudHidden);
}
btnZen.addEventListener('click', toggleCinemaMode);
btnZenRestore.addEventListener('click', toggleCinemaMode);
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyH' && !openModalEl) {
    toggleCinemaMode();
  }
});

btnSummonHover.addEventListener('click', () => {
  engine.summonOrbitalCraft('hover707');
  closeAllModals();
});

btnSummonShip.addEventListener('click', () => {
  engine.summonOrbitalCraft('starship707');
  closeAllModals();
});

btnWorld.addEventListener('click', () => {
  const next = latestHud?.world === 'sonora' ? 'orbital' : 'sonora';
  engine.switchWorld(next);
});

btnRadioNext.addEventListener('click', () => engine.cycleRadio());
btnRadioMute.addEventListener('click', () => {
  const muted = engine.sound.toggleMute();
  btnRadioMute.textContent = muted ? 'Silencio' : 'Audio';
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => closeAllModals());
});

// Desbloquear Web Audio en el primer clic del usuario
window.addEventListener(
  'pointerdown',
  () => {
    engine.sound.unlock();
  },
  { once: true },
);
