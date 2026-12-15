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

  private renderBackdrop(): string {
    return `
      <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src="./assets/art/title_bg.jpg"
          alt=""
          class="w-full h-full object-cover object-bottom select-none"
          draggable="false"
        />
      </div>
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
      ${this.renderBackdrop()}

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
        <div class="relative text-center mt-0 sm:mt-1 px-6 py-2">
          <h1 class="kt-title-stroke text-4xl sm:text-5xl md:text-6xl font-black tracking-wide text-sky-300 leading-none drop-shadow-[0_4px_12px_rgba(255,255,255,0.85)]">
            KOMOREBI
            <span class="block text-amber-300 text-3xl sm:text-4xl md:text-5xl mt-0.5">TOWER</span>
          </h1>
          <p class="mt-1.5 text-[11px] sm:text-xs font-extrabold text-slate-800 bg-white/90 px-3 py-0.5 rounded-full border border-sky-200 inline-block shadow-sm">
            ${t('app.subtitle')}
          </p>
        </div>

        <!-- Lower-Center Action Buttons matching 01_title_screen.jpg -->
        <div class="w-full max-w-[260px] sm:max-w-[310px] sm:ml-40 flex flex-col gap-2 mb-2 sm:mb-4">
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
