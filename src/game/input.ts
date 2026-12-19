// Gestión unificada de teclado, ratón y mando estándar W3C + gatillos analógicos RT/LT y calibrador NSW wired
import type { AxisCalibration, GamepadMapping } from './types';

const STORAGE_KEY = 'kino_vice_gamepad_map_v1';

export function getDefaultGamepadMapping(): GamepadMapping {
  return {
    moveX: { axisIndex: 0, sign: 1 },
    moveY: { axisIndex: 1, sign: -1 }, // Arriba en W3C suele ser -1 -> +1 hacia adelante
    camX: { axisIndex: 2, sign: 1 },
    camY: { axisIndex: 3, sign: -1 }, // Arriba en W3C suele ser -1 -> +1 mirar arriba
    restValues: [0, 0, 0, 0, 0, 0, 0, 0],
    deadzone: 0.16,
    buttons: {
      jump: 0, // A
      sprint: 2, // X
      interact: 1, // B (o reasignable a botón F)
      camera: 3, // Y
      fire: 7, // RT / ZR (a pie; en vehículo RT acelera y RB/X dispara)
      radio: 15, // D-Pad Derecha
    },
  };
}

export interface InputFrame {
  moveX: number; // -1 izq, +1 der
  moveY: number; // +1 adelante, -1 atrás (y arriba/abajo en altitud vehicular)
  throttle: number; // 0..1 gatillo derecho RT o W en vehículo
  brake: number; // 0..1 gatillo izquierdo LT o S en vehículo
  steerX: number; // -1..+1 dirección izquierda/derecha en vehículo
  altitudeY: number; // -1..+1 subir/bajar altura hover o cabeceo en vehículo
  camX: number; // yaw delta
  camY: number; // pitch delta
  jumpHeld: boolean;
  jumpPressed: boolean;
  descendHeld: boolean;
  sprintHeld: boolean;
  interactPressed: boolean;
  cameraTogglePressed: boolean;
  radioPressed: boolean;
  fireHeld: boolean;
  firePressed: boolean;
  vehicleFireHeld: boolean;
  vehicleFirePressed: boolean;
  dashPressed: boolean;
  waveTogglePressed: boolean;
  weaponSelect: number | null; // 1, 2, 3
  hackDigit: number | null; // 1, 2, 3, 4 para secuencias de pirateo
  pausePressed: boolean;
  gamepadConnected: boolean;
  gamepadName: string;
}

export class InputManager {
  private keys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private mouseDown = false;
  private mouseJustPressed = false;
  private rightMouseJustPressed = false;
  private wheelWeaponDelta = 0;

  private mapping: GamepadMapping;
  private prevPadButtons: boolean[] = [];
  private canvas: HTMLCanvasElement;
  public pointerLocked = false;
  public uiBlocksInput = false;

  // Preferencias en vivo desde el menú de Ajustes
  public cameraSensitivity = 1.0;
  public invertCamY = false;
  public invertFlightY = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.mapping = this.loadMapping();
    this.bindEvents();
  }

  public getMapping(): GamepadMapping {
    return JSON.parse(JSON.stringify(this.mapping)) as GamepadMapping;
  }

  public saveMapping(next: GamepadMapping): void {
    this.mapping = JSON.parse(JSON.stringify(next)) as GamepadMapping;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.mapping));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  public setDeadzone(dz: number): void {
    this.mapping.deadzone = Math.max(0.05, Math.min(0.4, dz));
    this.saveMapping(this.mapping);
  }

  public resetMapping(): GamepadMapping {
    const def = getDefaultGamepadMapping();
    this.saveMapping(def);
    return def;
  }

  private loadMapping(): GamepadMapping {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GamepadMapping>;
        const def = getDefaultGamepadMapping();
        return {
          ...def,
          ...parsed,
          buttons: { ...def.buttons, ...(parsed.buttons ?? {}) },
          restValues: Array.isArray(parsed.restValues) ? parsed.restValues : def.restValues,
        };
      }
    } catch {
      // Usar valores por defecto
    }
    return getDefaultGamepadMapping();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (!this.keys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.keys.add(code);
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) &&
      !this.uiBlocksInput
    ) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.pointerLocked && !this.uiBlocksInput) {
      this.mouseDeltaX += e.movementX;
      this.mouseDeltaY += e.movementY;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.uiBlocksInput) return;
    if (e.target === this.canvas) {
      if (!this.pointerLocked && this.canvas.requestPointerLock) {
        try {
          this.canvas.requestPointerLock();
        } catch {
          // Algunos iframes bloquean pointer lock sin afectar juego
        }
      }
      if (e.button === 0) {
        this.mouseDown = true;
        this.mouseJustPressed = true;
      } else if (e.button === 2) {
        this.rightMouseJustPressed = true;
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.uiBlocksInput) return;
    if (Math.abs(e.deltaY) > 4) {
      this.wheelWeaponDelta = e.deltaY > 0 ? 1 : -1;
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  public getActiveGamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (p && p.connected) return p;
    }
    return null;
  }

  public readCalibratedAxis(pad: Gamepad, cal: AxisCalibration): number {
    const raw = pad.axes[cal.axisIndex] ?? 0;
    const rest = this.mapping.restValues[cal.axisIndex] ?? 0;
    const delta = raw - rest;
    const dz = this.mapping.deadzone;
    if (Math.abs(delta) < dz) return 0;

    const maxSpan = Math.max(0.25, 1 - Math.abs(rest) * 0.5);
    const mag = Math.min(1, (Math.abs(delta) - dz) / Math.max(0.15, maxSpan - dz));
    return Math.sign(delta) * mag * cal.sign;
  }

  public getRawGamepadSnapshot(): {
    connected: boolean;
    name: string;
    axes: number[];
    buttons: boolean[];
    calibrated: { moveX: number; moveY: number; camX: number; camY: number };
  } {
    const pad = this.getActiveGamepad();
    if (!pad) {
      return {
        connected: false,
        name: 'Ningún mando detectado',
        axes: [],
        buttons: [],
        calibrated: { moveX: 0, moveY: 0, camX: 0, camY: 0 },
      };
    }
    const axes = Array.from(pad.axes);
    const buttons = pad.buttons.map((b) => b.pressed || b.value > 0.5);
    return {
      connected: true,
      name: pad.id,
      axes,
      buttons,
      calibrated: {
        moveX: this.readCalibratedAxis(pad, this.mapping.moveX),
        moveY: this.readCalibratedAxis(pad, this.mapping.moveY),
        camX: this.readCalibratedAxis(pad, this.mapping.camX),
        camY: this.readCalibratedAxis(pad, this.mapping.camY),
      },
    };
  }

  public poll(dt: number): InputFrame {
    const pausePressed = this.justPressedKeys.has('Escape');

    if (this.uiBlocksInput) {
      this.justPressedKeys.clear();
      this.mouseDeltaX = 0;
      this.mouseDeltaY = 0;
      this.mouseJustPressed = false;
      this.rightMouseJustPressed = false;
      this.wheelWeaponDelta = 0;
      const pad = this.getActiveGamepad();
      return {
        moveX: 0,
        moveY: 0,
        throttle: 0,
        brake: 0,
        steerX: 0,
        altitudeY: 0,
        camX: 0,
        camY: 0,
        jumpHeld: false,
        jumpPressed: false,
        descendHeld: false,
        sprintHeld: false,
        interactPressed: false,
        cameraTogglePressed: false,
        radioPressed: false,
        fireHeld: false,
        firePressed: false,
        vehicleFireHeld: false,
        vehicleFirePressed: false,
        dashPressed: false,
        waveTogglePressed: false,
        weaponSelect: null,
        hackDigit: null,
        pausePressed,
        gamepadConnected: Boolean(pad),
        gamepadName: pad?.id ?? '',
      };
    }

    const camSens = this.cameraSensitivity;
    const camYSign = this.invertCamY ? -1 : 1;
    const flightYSign = this.invertFlightY ? -1 : 1;

    // 1. Movimiento teclado (WASD) y controles vehiculares
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('KeyW')) moveY += 1;
    if (this.keys.has('KeyS')) moveY -= 1;

    let throttle = this.keys.has('KeyW') ? 1 : 0;
    let brake = this.keys.has('KeyS') ? 1 : 0;
    let steerX = moveX;
    let altitudeY = 0;
    if (this.keys.has('Space')) altitudeY += 1;
    if (this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyQ')) {
      altitudeY -= 1;
    }

    // 2. Cámara teclado (Flechas) + ratón
    let camX = this.mouseDeltaX * 0.0026 * camSens;
    let camY = -this.mouseDeltaY * 0.0022 * camSens * camYSign;
    const arrowSpeed = 2.1 * camSens * dt;
    if (this.keys.has('ArrowRight')) camX += arrowSpeed;
    if (this.keys.has('ArrowLeft')) camX -= arrowSpeed;
    if (this.keys.has('ArrowUp')) camY += arrowSpeed * 0.85 * camYSign;
    if (this.keys.has('ArrowDown')) camY -= arrowSpeed * 0.85 * camYSign;

    let jumpHeld = this.keys.has('Space');
    let jumpPressed = this.justPressedKeys.has('Space');
    let descendHeld =
      this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyQ');
    let sprintHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    let interactPressed = this.justPressedKeys.has('KeyF');
    let cameraTogglePressed = this.justPressedKeys.has('KeyC');
    let radioPressed = this.justPressedKeys.has('KeyR');
    let fireHeld = this.mouseDown || this.keys.has('KeyE');
    let firePressed = this.mouseJustPressed || this.justPressedKeys.has('KeyE');
    let vehicleFireHeld = this.mouseDown || this.keys.has('KeyE');
    let vehicleFirePressed = this.mouseJustPressed || this.justPressedKeys.has('KeyE');
    let dashPressed = this.justPressedKeys.has('KeyV') || this.rightMouseJustPressed;
    const waveTogglePressed = this.justPressedKeys.has('KeyG');

    let weaponSelect: number | null = null;
    if (this.justPressedKeys.has('Digit1')) weaponSelect = 1;
    else if (this.justPressedKeys.has('Digit2')) weaponSelect = 2;
    else if (this.justPressedKeys.has('Digit3')) weaponSelect = 3;
    else if (this.wheelWeaponDelta !== 0) weaponSelect = this.wheelWeaponDelta > 0 ? 99 : -99;

    let hackDigit: number | null = null;
    if (this.justPressedKeys.has('Digit1')) hackDigit = 1;
    else if (this.justPressedKeys.has('Digit2')) hackDigit = 2;
    else if (this.justPressedKeys.has('Digit3')) hackDigit = 3;
    else if (this.justPressedKeys.has('Digit4')) hackDigit = 4;

    // 3. Mando estándar W3C + calibración guardada + gatillos analógicos RT (acelerar) / LT (frenar)
    const pad = this.getActiveGamepad();
    if (pad) {
      const gx = this.readCalibratedAxis(pad, this.mapping.moveX);
      const gy = this.readCalibratedAxis(pad, this.mapping.moveY);
      const cx = this.readCalibratedAxis(pad, this.mapping.camX);
      const cy = this.readCalibratedAxis(pad, this.mapping.camY);

      if (Math.abs(gx) > 0.01 || Math.abs(gy) > 0.01) {
        moveX = gx;
        moveY = gy;
        steerX = gx;
        // Palanca izquierda arriba/abajo regula la altura de vuelo / hover
        altitudeY = gy * flightYSign;
      }
      if (Math.abs(cx) > 0.01) camX += cx * 2.5 * camSens * dt;
      if (Math.abs(cy) > 0.01) camY += cy * 2.0 * camSens * camYSign * dt;

      const rtVal = pad.buttons[7]?.value ?? (pad.buttons[7]?.pressed ? 1 : 0);
      const ltVal = pad.buttons[6]?.value ?? (pad.buttons[6]?.pressed ? 1 : 0);
      if (rtVal > 0.06) throttle = Math.max(throttle, rtVal);
      if (ltVal > 0.06) brake = Math.max(brake, ltVal);

      const curButtons = pad.buttons.map((b) => b.pressed || b.value > 0.5);
      const btnHeld = (idx: number) => Boolean(curButtons[idx]);
      const btnJust = (idx: number) => Boolean(curButtons[idx]) && !Boolean(this.prevPadButtons[idx]);

      const b = this.mapping.buttons;
      if (btnHeld(b.jump)) jumpHeld = true;
      if (btnJust(b.jump)) jumpPressed = true;
      if (btnHeld(4)) descendHeld = true; // LB para descender / freno aéreo
      if (btnJust(5)) dashPressed = true; // RB para Dash Aéreo Cibernético
      if (btnHeld(b.sprint)) sprintHeld = true;
      if (btnJust(b.interact)) interactPressed = true;
      if (btnJust(b.camera)) cameraTogglePressed = true;
      if (btnJust(b.radio)) radioPressed = true;
      if (btnHeld(b.fire)) fireHeld = true;
      if (btnJust(b.fire)) firePressed = true;

      // En vehículo: RB (5) o X (2) disparan cañones sin estorbar al gatillo RT de aceleración
      if (btnHeld(5)) vehicleFireHeld = true;
      if (btnJust(5)) vehicleFirePressed = true;

      this.prevPadButtons = curButtons;
    }

    this.justPressedKeys.clear();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.mouseJustPressed = false;
    this.rightMouseJustPressed = false;
    this.wheelWeaponDelta = 0;

    return {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveY: Math.max(-1, Math.min(1, moveY)),
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      steerX: Math.max(-1, Math.min(1, steerX)),
      altitudeY: Math.max(-1, Math.min(1, altitudeY)),
      camX,
      camY,
      jumpHeld,
      jumpPressed,
      descendHeld,
      sprintHeld,
      interactPressed,
      cameraTogglePressed,
      radioPressed,
      fireHeld,
      firePressed,
      vehicleFireHeld,
      vehicleFirePressed,
      dashPressed,
      waveTogglePressed,
      weaponSelect,
      hackDigit,
      pausePressed,
      gamepadConnected: Boolean(pad),
      gamepadName: pad?.id ?? '',
    };
  }
}
