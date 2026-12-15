import type { SavePayloadV1 } from '@core/types';
import { formatYen, getLang, onLangChange, setLang, t } from './i18n';

export interface TitleScreenCallbacks {
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onToggleMute?: () => boolean;
}

/**
 * Full 16:9 Landscape Anime Title Screen matching 01_title_screen.jpg:
 * sunlit sky + empty construction plot on left + 2-story cozy brick cafe on right +
 * 3 full-body chibi mascots + DAY 1 badge + KOMOREBI TOWER crest + primary action stack.
 */
export class TitleScreen {
  readonly element: HTMLDivElement;
  private callbacks: TitleScreenCallbacks;
  private existingSave: SavePayloadV1 | null = null;
  private muted = false;
  private unsubscribeLang: () => void;

  constructor(callbacks: TitleScreenCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 flex flex-col justify-between overflow-hidden kt-safe-top kt-safe-bottom bg-gradient-to-b from-sky-400 via-sky-200 to-amber-50';
    this.element.setAttribute('data-testid', 'title-screen');

    this.unsubscribeLang = onLangChange(() => {
      if (!this.element.classList.contains('hidden')) {
        this.render();
      }
    });

    this.render();
  }

  setSaveSummary(save: SavePayloadV1 | null): void {
    this.existingSave = save;
    this.render();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.render();
  }

  show(): void {
    this.element.classList.remove('hidden');
    this.render();
    const primaryBtn = this.element.querySelector<HTMLButtonElement>(
      this.existingSave ? '[data-testid="btn-continue"]' : '[data-testid="btn-new-game"]',
    );
    primaryBtn?.focus();
  }

  hide(): void {
    this.element.classList.add('hidden');
  }

  destroy(): void {
    this.unsubscribeLang();
    this.element.remove();
  }

  private renderScenerySvg(): string {
    return `
      <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice" class="pointer-events-none absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="tsSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3898e6"/>
            <stop offset="55%" stop-color="#87cefa"/>
            <stop offset="100%" stop-color="#e0f4ff"/>
          </linearGradient>
          <linearGradient id="tsSunbeam" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fffbeb" stop-opacity="0.48"/>
            <stop offset="100%" stop-color="#fffbeb" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="tsGrass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#86efac"/>
            <stop offset="100%" stop-color="#4ade80"/>
          </linearGradient>
        </defs>

        <!-- Sky & Sunbeams -->
        <rect width="1280" height="720" fill="url(#tsSky)"/>
        <polygon points="0,0 260,0 740,560 400,560" fill="url(#tsSunbeam)"/>
        <polygon points="120,0 320,0 920,560 660,560" fill="url(#tsSunbeam)"/>

        <!-- Anime Clouds -->
        <g fill="#ffffff" opacity="0.92">
          <circle cx="155" cy="145" r="46"/><circle cx="205" cy="130" r="56"/><circle cx="265" cy="148" r="42"/>
          <circle cx="1050" cy="135" r="42"/><circle cx="1105" cy="118" r="54"/><circle cx="1165" cy="138" r="38"/>
          <circle cx="520" cy="195" r="34"/><circle cx="565" cy="185" r="40"/><circle cx="615" cy="198" r="30"/>
        </g>

        <!-- Distant City Skyline & Construction Cranes (matching 01_title_screen.jpg) -->
        <g fill="#8db4d2" opacity="0.72">
          <rect x="40" y="340" width="90" height="190" rx="4"/>
          <rect x="170" y="370" width="75" height="160" rx="4"/>
          <rect x="330" y="395" width="85" height="135" rx="4"/>
          <rect x="650" y="370" width="95" height="160" rx="4"/>
          <rect x="760" y="345" width="110" height="185" rx="4"/>
        </g>
        <!-- Tower Cranes -->
        <g stroke="#6488a8" stroke-width="4" fill="none" opacity="0.75">
          <line x1="150" y1="220" x2="150" y2="480"/>
          <line x1="80" y1="240" x2="290" y2="240"/>
          <line x1="150" y1="220" x2="275" y2="240"/>
          <line x1="560" y1="285" x2="560" y2="490"/>
          <line x1="490" y1="305" x2="670" y2="305"/>
        </g>

        <!-- Background Foliage -->
        <g fill="#5cb85c">
          <circle cx="80" cy="485" r="55"/><circle cx="48" cy="500" r="40"/>
          <circle cx="845" cy="465" r="58"/><circle cx="805" cy="485" r="42"/>
        </g>

        <!-- Empty Green Construction Plot on Left/Center -->
        <polygon points="50,515 740,515 795,585 35,585" fill="url(#tsGrass)" stroke="#4d7c0f" stroke-width="2"/>
        <!-- White Perimeter Fence -->
        <rect x="35" y="486" width="710" height="28" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
        <!-- Striped Construction Barricades -->
        <g>
          <rect x="65" y="548" width="76" height="14" rx="2" fill="#facc15" stroke="#1e293b" stroke-width="2"/>
          <rect x="75" y="548" width="14" height="14" fill="#1e293b"/>
          <rect x="105" y="548" width="14" height="14" fill="#1e293b"/>
          <rect x="72" y="562" width="6" height="18" fill="#475569"/>
          <rect x="128" y="562" width="6" height="18" fill="#475569"/>
        </g>

        <!-- Cozy 2-Story Brick Starter Building on Right (01_title_screen.jpg) -->
        <g transform="translate(880, 268)">
          <!-- Rooftop solar & greenery -->
          <rect x="20" y="-16" width="290" height="16" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <polygon points="150,-16 175,-34 245,-34 220,-16" fill="#0284c7" stroke="#e0f2fe" stroke-width="2"/>
          <circle cx="70" cy="-22" r="14" fill="#4ade80"/><circle cx="96" cy="-20" r="12" fill="#22c55e"/>
          <!-- Main brick facade -->
          <rect x="0" y="0" width="330" height="316" rx="6" fill="#b96d51" stroke="#451a03" stroke-width="3"/>
          <!-- 2F Office Glass Windows -->
          <rect x="24" y="24" width="282" height="106" rx="5" fill="#bae6fd" stroke="#475569" stroke-width="3"/>
          <line x1="118" y1="24" x2="118" y2="130" stroke="#475569" stroke-width="3"/>
          <line x1="212" y1="24" x2="212" y2="130" stroke="#475569" stroke-width="3"/>
          <rect x="44" y="88" width="52" height="38" fill="#94a3b8" opacity="0.65"/>
          <rect x="150" y="76" width="46" height="48" fill="#334155" opacity="0.7"/>
          <!-- 1F Cozy Warm Cafe -->
          <rect x="24" y="176" width="282" height="132" rx="4" fill="#fef3c7" stroke="#78350f" stroke-width="3"/>
          <rect x="120" y="196" width="90" height="112" fill="#fde68a" stroke="#78350f" stroke-width="3"/>
          <!-- Striped Red-White Awning -->
          <polygon points="-10,168 342,168 352,202 -20,202" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
          <g fill="#ffffff">
            <rect x="15" y="168" width="24" height="34"/><rect x="65" y="168" width="24" height="34"/>
            <rect x="115" y="168" width="24" height="34"/><rect x="165" y="168" width="24" height="34"/>
            <rect x="215" y="168" width="24" height="34"/><rect x="265" y="168" width="24" height="34"/>
            <rect x="315" y="168" width="24" height="34"/>
          </g>
        </g>

        <!-- Streetlamp on right -->
        <rect x="1238" y="385" width="8" height="198" fill="#334155"/>
        <circle cx="1242" cy="378" r="14" fill="#fef08a" stroke="#334155" stroke-width="2"/>

        <!-- Sidewalk & Asphalt Road -->
        <rect x="0" y="582" width="1280" height="30" fill="#d6d3d1" stroke="#78716c" stroke-width="2"/>
        <rect x="0" y="612" width="1280" height="108" fill="#64748b"/>
        <g fill="#cbd5e1" opacity="0.75">
          <rect x="60" y="660" width="76" height="8" rx="3"/>
          <rect x="210" y="660" width="76" height="8" rx="3"/>
          <rect x="360" y="660" width="76" height="8" rx="3"/>
          <rect x="920" y="660" width="76" height="8" rx="3"/>
          <rect x="1080" y="660" width="76" height="8" rx="3"/>
        </g>

        <!-- 3 Full-Body Anime Chibi Mascots on Left Sidewalk (01_title_screen.jpg) -->
        <!-- 1. Architect Hana (yellow hard hat + blueprints) -->
        <g transform="translate(175, 535)">
          <ellipse cx="0" cy="112" rx="32" ry="8" fill="#0f172a" opacity="0.22"/>
          <rect x="-15" y="78" width="12" height="32" rx="4" fill="#3b82f6" stroke="#1e293b" stroke-width="2"/>
          <rect x="3" y="78" width="12" height="32" rx="4" fill="#3b82f6" stroke="#1e293b" stroke-width="2"/>
          <rect x="-24" y="28" width="48" height="54" rx="12" fill="#f97316" stroke="#1e293b" stroke-width="2.5"/>
          <rect x="-12" y="30" width="24" height="50" fill="#ffffff"/>
          <rect x="-32" y="42" width="46" height="14" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2" transform="rotate(-18 -10 48)"/>
          <circle cx="0" cy="-6" r="34" fill="#7c4a2d"/>
          <circle cx="0" cy="-2" r="29" fill="#ffe4cc" stroke="#1e293b" stroke-width="2.5"/>
          <ellipse cx="-11" cy="-2" rx="4" ry="6" fill="#1e293b"/><ellipse cx="11" cy="-2" rx="4" ry="6" fill="#1e293b"/>
          <circle cx="-13" cy="-5" r="1.8" fill="#ffffff"/><circle cx="9" cy="-5" r="1.8" fill="#ffffff"/>
          <ellipse cx="-17" cy="6" rx="5" ry="2.5" fill="#fda4af"/><ellipse cx="17" cy="6" rx="5" ry="2.5" fill="#fda4af"/>
          <path d="M-6,10 Q0,16 6,10" stroke="#9a3412" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <!-- Hard Hat -->
          <path d="M-32,-16 C-32,-48 32,-48 32,-16 Z" fill="#fbbf24" stroke="#92400e" stroke-width="2.5"/>
          <rect x="-38" y="-20" width="76" height="9" rx="4" fill="#f59e0b" stroke="#92400e" stroke-width="2"/>
        </g>

        <!-- 2. Barista Chibi (brown apron + coffee cup) -->
        <g transform="translate(300, 542)">
          <ellipse cx="0" cy="106" rx="30" ry="8" fill="#0f172a" opacity="0.22"/>
          <rect x="-14" y="72" width="11" height="32" rx="4" fill="#334155"/>
          <rect x="3" y="72" width="11" height="32" rx="4" fill="#334155"/>
          <rect x="-22" y="26" width="44" height="50" rx="10" fill="#fef3c7" stroke="#1e293b" stroke-width="2.5"/>
          <rect x="-16" y="34" width="32" height="42" rx="5" fill="#78350f"/>
          <rect x="-28" y="42" width="16" height="22" rx="3" fill="#ffffff" stroke="#78350f" stroke-width="2"/>
          <circle cx="0" cy="-6" r="32" fill="#5b3a29"/>
          <circle cx="0" cy="-2" r="28" fill="#ffe4cc" stroke="#1e293b" stroke-width="2.5"/>
          <ellipse cx="0" cy="-22" rx="28" ry="12" fill="#5b3a29"/>
          <path d="M-15,-2 Q-10,-8 -5,-2 M5,-2 Q10,-8 15,-2" stroke="#1e293b" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M-6,10 Q0,15 6,10" stroke="#9a3412" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        </g>

        <!-- 3. Office Worker Chibi (navy suit + clipboard) -->
        <g transform="translate(425, 542)">
          <ellipse cx="0" cy="106" rx="30" ry="8" fill="#0f172a" opacity="0.22"/>
          <rect x="-14" y="72" width="11" height="32" rx="4" fill="#1e293b"/>
          <rect x="3" y="72" width="11" height="32" rx="4" fill="#1e293b"/>
          <rect x="-22" y="26" width="44" height="50" rx="10" fill="#334155" stroke="#1e293b" stroke-width="2.5"/>
          <polygon points="-6,26 6,26 0,50" fill="#ffffff"/>
          <polygon points="-2,30 2,30 0,46" fill="#0ea5e9"/>
          <rect x="14" y="38" width="22" height="28" rx="3" fill="#e2e8f0" stroke="#475569" stroke-width="2"/>
          <circle cx="0" cy="-6" r="32" fill="#27272a"/>
          <circle cx="0" cy="-2" r="28" fill="#ffe4cc" stroke="#1e293b" stroke-width="2.5"/>
          <ellipse cx="0" cy="-22" rx="28" ry="12" fill="#27272a"/>
          <ellipse cx="-10" cy="-2" rx="4" ry="5.5" fill="#1e293b"/><ellipse cx="10" cy="-2" rx="4" ry="5.5" fill="#1e293b"/>
          <circle cx="-12" cy="-4.5" r="1.6" fill="#ffffff"/><circle cx="8" cy="-4.5" r="1.6" fill="#ffffff"/>
          <path d="M-5,10 Q0,14 5,10" stroke="#9a3412" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        </g>
      </svg>
    `;
  }

  private render(): void {
    const lang = getLang();
    const hasSave = Boolean(this.existingSave);
    const saveDay = this.existingSave?.day ?? 1;
    const saveSubtitle = this.existingSave
      ? t('title.saveInfo', {
          day: this.existingSave.day,
          star: this.existingSave.starRating.toFixed(1),
          money: formatYen(this.existingSave.money),
        })
      : t('title.noSave');

    this.element.innerHTML = `
      ${this.renderScenerySvg()}

      <!-- Top Bar: Offline badge + Controls + DAY 1 pill (matching 01_title_screen.jpg) -->
      <header class="relative z-10 flex items-center justify-between gap-2 px-3 sm:px-6 pt-1">
        <div class="flex items-center gap-2">
          <span class="kt-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold text-emerald-900">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span class="hidden sm:inline">${t('title.offlineBadge')}</span>
            <span class="sm:hidden">Offline OK</span>
          </span>
          <div class="kt-pill inline-flex items-center rounded-2xl p-0.5 gap-0.5" role="group" aria-label="Language">
            <button type="button" data-action="lang-id" data-testid="btn-lang-id" class="kt-touch px-2.5 py-1 rounded-xl text-xs font-extrabold ${
              lang === 'id' ? 'bg-sky-500 text-white' : 'text-slate-700'
            }">ID</button>
            <button type="button" data-action="lang-en" data-testid="btn-lang-en" class="kt-touch px-2.5 py-1 rounded-xl text-xs font-extrabold ${
              lang === 'en' ? 'bg-sky-500 text-white' : 'text-slate-700'
            }">EN</button>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            data-action="toggle-mute"
            data-testid="btn-title-mute"
            class="kt-btn kt-btn-cream text-xs px-3 rounded-full"
            aria-label="${this.muted ? t('title.soundOff') : t('title.soundOn')}"
          >
            <span>${this.muted ? '🔇' : '🔊'}</span>
          </button>
          <div class="kt-pill px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-black text-slate-800 flex items-center gap-1.5">
            <span>☀️</span>
            <span>DAY ${saveDay}</span>
          </div>
        </div>
      </header>

      <!-- Main Landscape Stage: Top-Center Logo Crest & Lower-Center Pill Stack -->
      <main class="relative z-10 flex-1 flex flex-col items-center justify-between py-2 sm:py-4 px-4 max-w-5xl w-full mx-auto">
        <div class="text-center mt-1 sm:mt-2">
          <h1 class="kt-title-stroke text-4xl sm:text-5xl md:text-6xl font-black tracking-wide text-sky-300 leading-none">
            KOMOREBI
            <span class="block text-amber-300 text-3xl sm:text-4xl md:text-5xl mt-0.5">TOWER</span>
          </h1>
          <p class="mt-2 text-[11px] sm:text-xs font-extrabold text-slate-800 bg-white/85 px-3 py-1 rounded-full border border-amber-200 inline-block shadow-sm">
            ${t('app.subtitle')}
          </p>
        </div>

        <!-- Lower-Center Action Buttons matching 01_title_screen.jpg -->
        <div class="w-full max-w-[260px] sm:max-w-[300px] sm:ml-28 flex flex-col gap-2 mb-2 sm:mb-4">
          <button
            type="button"
            data-action="new-game"
            data-testid="btn-new-game"
            class="kt-btn kt-btn-amber w-full min-h-[46px] text-sm sm:text-base rounded-full shadow-lg"
          >
            <span>🔨</span>
            <span>${t('title.newTower')}</span>
          </button>

          <button
            type="button"
            data-action="continue"
            data-testid="btn-continue"
            ${hasSave ? '' : 'disabled'}
            class="kt-btn kt-btn-sky w-full min-h-[46px] text-sm sm:text-base rounded-full shadow-lg flex-col gap-0 py-1.5 disabled:opacity-85 disabled:brightness-95"
          >
            <span class="inline-flex items-center gap-1.5">
              <span>▶</span>
              <span>${t('title.continue')}</span>
            </span>
            <span class="text-[10px] font-bold opacity-90">${saveSubtitle}</span>
          </button>

          <button
            type="button"
            data-action="open-settings"
            data-testid="btn-title-settings"
            class="kt-btn kt-btn-cream w-full min-h-[44px] text-xs sm:text-sm rounded-full shadow-md"
          >
            <span>⚙️</span>
            <span>${t('title.settings')}</span>
          </button>
        </div>
      </main>

      <footer class="relative z-10 text-left px-4 text-[11px] font-extrabold text-white/90 drop-shadow pb-1">
        v0.1.0 · Komorebi Tower
      </footer>
    `;

    this.element.querySelector('[data-action="new-game"]')?.addEventListener('click', () => {
      this.callbacks.onNewGame();
    });
    this.element.querySelector('[data-action="continue"]')?.addEventListener('click', () => {
      if (this.existingSave) {
        this.callbacks.onContinue();
      }
    });
    this.element.querySelector('[data-action="open-settings"]')?.addEventListener('click', () => {
      this.callbacks.onOpenSettings();
    });
    this.element.querySelector('[data-action="lang-id"]')?.addEventListener('click', () => {
      setLang('id');
    });
    this.element.querySelector('[data-action="lang-en"]')?.addEventListener('click', () => {
      setLang('en');
    });
    this.element.querySelector('[data-action="toggle-mute"]')?.addEventListener('click', () => {
      if (this.callbacks.onToggleMute) {
        this.muted = this.callbacks.onToggleMute();
        this.render();
      }
    });
  }
}
