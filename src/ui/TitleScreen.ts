import type { SavePayloadV1 } from '@core/types';
import { renderChibiPortraitSvg } from './chibiSvg';
import { formatYen, getLang, onLangChange, setLang, t } from './i18n';

export interface TitleScreenCallbacks {
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onToggleMute?: () => boolean;
}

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
      'fixed inset-0 z-40 flex flex-col justify-between overflow-y-auto kt-safe-top kt-safe-bottom bg-gradient-to-b from-sky-400 via-sky-200 to-emerald-100';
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

  private render(): void {
    const lang = getLang();
    const hasSave = Boolean(this.existingSave);
    const saveSubtitle = this.existingSave
      ? t('title.saveInfo', {
          day: this.existingSave.day,
          star: this.existingSave.starRating.toFixed(1),
          money: formatYen(this.existingSave.money),
        })
      : t('title.noSave');

    this.element.innerHTML = `
      <!-- Decorative Sun & Clouds -->
      <div class="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div class="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-amber-200/70 blur-2xl"></div>
        <div class="absolute top-8 left-8 w-28 h-10 rounded-full bg-white/75 blur-[1px]"></div>
        <div class="absolute top-16 right-1/4 w-36 h-12 rounded-full bg-white/65 blur-[1px]"></div>
        <div class="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-emerald-500/35 to-transparent"></div>
      </div>

      <!-- Top Bar: Offline badge + Language & Audio -->
      <header class="relative z-10 flex items-center justify-between gap-2 px-2 sm:px-6 pt-1">
        <span class="kt-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold text-emerald-900">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
          ${t('title.offlineBadge')}
        </span>

        <div class="flex items-center gap-2">
          <button
            type="button"
            data-action="toggle-mute"
            data-testid="btn-title-mute"
            class="kt-btn kt-btn-cream text-xs sm:text-sm px-3"
            aria-label="${this.muted ? t('title.soundOff') : t('title.soundOn')}"
          >
            <span>${this.muted ? '🔇' : '🔊'}</span>
            <span class="hidden sm:inline">${this.muted ? t('title.soundOff') : t('title.soundOn')}</span>
          </button>

          <div class="kt-pill inline-flex items-center rounded-2xl p-1 gap-1" role="group" aria-label="Language">
            <button
              type="button"
              data-action="lang-id"
              data-testid="btn-lang-id"
              class="kt-touch px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                lang === 'id' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-700 hover:bg-amber-100/70'
              }"
            >ID</button>
            <button
              type="button"
              data-action="lang-en"
              data-testid="btn-lang-en"
              class="kt-touch px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                lang === 'en' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-700 hover:bg-amber-100/70'
              }"
            >EN</button>
          </div>
        </div>
      </header>

      <!-- Main Stage: Title Crest + Mascots + Action Buttons -->
      <main class="relative z-10 flex-1 flex flex-col items-center justify-center px-3 py-2 gap-3 sm:gap-5 max-w-4xl w-full mx-auto">
        <!-- Crest -->
        <div class="text-center">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100/90 border border-amber-300 text-amber-900 text-xs font-extrabold mb-1.5 shadow-sm">
            <span>☀️ DAY 1</span>
            <span>·</span>
            <span>Anime Tower Tycoon</span>
          </div>
          <h1 class="kt-title-stroke text-3xl sm:text-5xl md:text-6xl font-black tracking-wide text-amber-300 leading-none">
            KOMOREBI <span class="text-sky-200">TOWER</span>
          </h1>
          <p class="mt-1.5 text-xs sm:text-sm font-bold text-slate-800 bg-white/75 backdrop-blur-sm inline-block px-3 py-1 rounded-full border border-amber-200">
            ${t('app.subtitle')}
          </p>
        </div>

        <!-- Visual Showcase + Buttons Grid (responsive landscape/portrait) -->
        <div class="w-full flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8">
          <!-- Left: Chibi Mascot Trio + Mini Starter Tower Preview -->
          <div class="kt-panel rounded-3xl p-3 sm:p-4 flex items-center gap-3 max-w-sm w-full justify-between">
            <div class="flex items-end -space-x-2 kt-float">
              <div>${renderChibiPortraitSvg({ hairColor: '#6d4c3d', outfitColor: '#f97316', hardHat: true, size: 52 })}</div>
              <div>${renderChibiPortraitSvg({ hairColor: '#3b2b4a', outfitColor: '#92400e', size: 52 })}</div>
              <div>${renderChibiPortraitSvg({ hairColor: '#1e293b', outfitColor: '#334155', size: 52 })}</div>
            </div>
            <div class="text-right">
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">Chibi Crew</div>
              <div class="text-xs font-bold text-slate-700">Hana · Mei · Ren</div>
              <div class="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-full">
                <span>🏢 1F → ★5</span>
              </div>
            </div>
          </div>

          <!-- Right: Primary Action Stack -->
          <div class="flex flex-col gap-2.5 w-full max-w-xs">
            <button
              type="button"
              data-action="new-game"
              data-testid="btn-new-game"
              class="kt-btn kt-btn-amber w-full min-h-[48px] text-base"
            >
              <span>🏗️</span>
              <span>${t('title.newTower')}</span>
            </button>

            <button
              type="button"
              data-action="continue"
              data-testid="btn-continue"
              ${hasSave ? '' : 'disabled'}
              class="kt-btn kt-btn-sky w-full min-h-[48px] text-base flex-col gap-0.5 py-2"
            >
              <span class="inline-flex items-center gap-1.5">
                <span>▶</span>
                <span>${t('title.continue')}</span>
              </span>
              <span class="text-[11px] font-bold opacity-90">${saveSubtitle}</span>
            </button>

            <button
              type="button"
              data-action="open-settings"
              data-testid="btn-title-settings"
              class="kt-btn kt-btn-cream w-full min-h-[46px] text-sm"
            >
              <span>⚙️</span>
              <span>${t('title.settings')}</span>
            </button>
          </div>
        </div>
      </main>

      <!-- Footer -->
      <footer class="relative z-10 text-center text-[11px] font-bold text-slate-700/80 pb-1">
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
