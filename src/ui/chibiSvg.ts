/**
 * Inline SVG anime 2-head chibi portrait generator for UI cards (0 external assets).
 */
export function renderChibiPortraitSvg(opts: {
  hairColor?: string;
  outfitColor?: string;
  isVip?: boolean;
  hardHat?: boolean;
  size?: number;
}): string {
  const hair = opts.hairColor ?? '#3b2b4a';
  const outfit = opts.outfitColor ?? '#0ea5e9';
  const size = opts.size ?? 44;

  const hatSvg = opts.hardHat
    ? `<path d="M14 20 C14 9, 34 9, 34 20 Z" fill="#fbbf24" stroke="#92400e" stroke-width="1.8"/>
       <rect x="11" y="18" width="26" height="4" rx="2" fill="#f59e0b" stroke="#92400e" stroke-width="1.4"/>
       <circle cx="24" cy="14" r="2" fill="#fef3c7"/>`
    : '';

  const vipCrownSvg = opts.isVip
    ? `<polygon points="17,11 20,5 24,9 28,5 31,11" fill="#fbbf24" stroke="#b45309" stroke-width="1.4"/>`
    : '';

  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="24" cy="24" r="22" fill="#fff7ed" stroke="#e2c799" stroke-width="1.8"/>
    <!-- Body / Outfit -->
    <path d="M14 43 C14 34, 34 34, 34 43" fill="${outfit}" stroke="#2c1f16" stroke-width="1.8"/>
    <path d="M21 35 L24 39 L27 35" fill="#ffffff" opacity="0.85"/>
    <!-- Back Hair -->
    <circle cx="24" cy="22" r="11.5" fill="${hair}"/>
    <!-- Face -->
    <circle cx="24" cy="24" r="9.2" fill="#ffe5d0" stroke="#2c1f16" stroke-width="1.6"/>
    <!-- Bangs -->
    <path d="M14.5 21 C16 14, 32 14, 33.5 21 C30 18, 27 20, 24 18 C21 20, 18 18, 14.5 21 Z" fill="${hair}"/>
    <!-- Anime Eyes -->
    <ellipse cx="20.4" cy="24.5" rx="1.6" ry="2.1" fill="#1e293b"/>
    <ellipse cx="27.6" cy="24.5" rx="1.6" ry="2.1" fill="#1e293b"/>
    <circle cx="19.9" cy="23.8" r="0.65" fill="#ffffff"/>
    <circle cx="27.1" cy="23.8" r="0.65" fill="#ffffff"/>
    <!-- Blush & Smile -->
    <ellipse cx="17.8" cy="26.6" rx="1.6" ry="0.9" fill="#fda4af" opacity="0.8"/>
    <ellipse cx="30.2" cy="26.6" rx="1.6" ry="0.9" fill="#fda4af" opacity="0.8"/>
    <path d="M22 27.6 Q24 29.4 26 27.6" stroke="#9a3412" stroke-width="1.3" stroke-linecap="round" fill="none"/>
    ${hatSvg}
    ${vipCrownSvg}
  </svg>`;
}
