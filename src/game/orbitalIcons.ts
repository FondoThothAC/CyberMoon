// Íconos SVG 64x64 originales para los 8 sectores oficiales de Ciudad Orbital (Cyber707) + Núcleo y Sonora

export const SECTOR_ICONS_SVG: Record<string, string> = {
  neon: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#2b2733"/>
    <path d="M12 52V20h10v32M27 52V10h10v42M42 52V24h10v28" fill="#4a4258" stroke="#00f0ff" stroke-width="2"/>
    <path d="M10 34h44" stroke="#ff2e93" stroke-width="3"/>
    <rect x="30" y="15" width="4" height="4" fill="#ffd86b"/>
    <rect x="30" y="23" width="4" height="4" fill="#7cfcff"/>
    <rect x="15" y="25" width="4" height="4" fill="#ffd86b"/>
    <rect x="45" y="39" width="4" height="4" fill="#7cfcff"/>
  </svg>`,

  hydroponic_jungle: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#1f4d2a"/>
    <path d="M10 48a22 22 0 0 1 44 0Z" fill="#3d6b3f" stroke="#7cffb2" stroke-width="2.5"/>
    <path d="M32 48V22M32 36c-7-2-10-8-10-8M32 32c7-2 10-8 10-8" stroke="#8bc34a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="32" cy="20" r="4" fill="#7cffb2"/>
  </svg>`,

  water: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#1b4a63"/>
    <circle cx="32" cy="32" r="20" fill="none" stroke="#4fc3f7" stroke-width="3"/>
    <path d="M12 34c5-4 10 4 15 0s10 4 15 0 8 4 10 1" stroke="#40e0ff" stroke-width="3" fill="none"/>
    <path d="M16 44c5-4 10 4 16 0s10 4 16 0" stroke="#7cfcff" stroke-width="2.5" fill="none"/>
    <rect x="26" y="16" width="12" height="10" fill="#3d7089" stroke="#40e0ff" stroke-width="1.5"/>
  </svg>`,

  gardens: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#35502e"/>
    <rect x="12" y="42" width="40" height="8" fill="#5f7a52" stroke="#c5e1a4" stroke-width="2"/>
    <rect x="20" y="32" width="24" height="10" fill="#5f7a52" stroke="#c5e1a4" stroke-width="2"/>
    <circle cx="32" cy="22" r="10" fill="#a8ff8f" fill-opacity="0.85"/>
    <path d="M32 32V22" stroke="#35502e" stroke-width="2.5"/>
  </svg>`,

  spaceport: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#3b3a38"/>
    <path d="M32 10l12 24-12-5-12 5Z" fill="#6b665e" stroke="#ffd54f" stroke-width="2"/>
    <path d="M14 48h36M20 42h24" stroke="#ffb300" stroke-width="3" stroke-linecap="round"/>
    <circle cx="32" cy="36" r="3" fill="#ffd54f"/>
  </svg>`,

  droid_desert: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#8a6a3f"/>
    <path d="M8 48l16-14 14 8 18-16v22Z" fill="#a88453"/>
    <rect x="22" y="16" width="20" height="14" rx="3" fill="#3b3124" stroke="#ffe082" stroke-width="2"/>
    <circle cx="28" cy="23" r="2.5" fill="#ffe082"/>
    <circle cx="36" cy="23" r="2.5" fill="#e0b96b"/>
  </svg>`,

  frozen: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#9fb6c6"/>
    <path d="M32 10v44M13 21l38 22M51 21L13 43" stroke="#9ffcff" stroke-width="3" stroke-linecap="round"/>
    <polygon points="32,18 42,32 32,46 22,32" fill="#c4d4e0" stroke="#82e9ff" stroke-width="2"/>
  </svg>`,

  undercity: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#211d24"/>
    <path d="M12 18h40M12 32h40M12 46h40" stroke="#3a3140" stroke-width="6"/>
    <path d="M16 14v36M48 14v36" stroke="#b388ff" stroke-width="3"/>
    <rect x="24" y="25" width="16" height="14" fill="#211d24" stroke="#ff8a65" stroke-width="2.5"/>
    <circle cx="32" cy="32" r="3" fill="#ff8a65"/>
  </svg>`,

  core: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#101526"/>
    <circle cx="32" cy="32" r="20" fill="none" stroke="#00f0ff" stroke-width="2" stroke-dasharray="6 4"/>
    <circle cx="32" cy="32" r="11" fill="#ff2e93" fill-opacity="0.35" stroke="#ff2e93" stroke-width="2.5"/>
    <circle cx="32" cy="32" r="4" fill="#ffd86b"/>
  </svg>`,

  sonora: `<svg viewBox="0 0 64 64" width="64" height="64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="6" fill="#d4a66a"/>
    <circle cx="46" cy="18" r="7" fill="#f3ebd6"/>
    <path d="M26 52V20M26 36h-8v-8M26 30h8v-9" stroke="#2d522c" stroke-width="5" stroke-linecap="round" fill="none"/>
  </svg>`,
};

export function getSectorIconSvg(sectorId: string): string {
  return SECTOR_ICONS_SVG[sectorId] ?? SECTOR_ICONS_SVG.neon;
}
