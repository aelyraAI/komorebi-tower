import type { EngineSnapshot } from '@core/types';
import { renderChibiPortraitSvg } from './chibiSvg';
import { onLangChange, t } from './i18n';

export interface TutorialOverlayCallbacks {
  onSkip: () => void;
  onComplete: () => void;
}

export class TutorialOverlay {
  readonly element: HTMLDivElement;
  private callbacks: TutorialOverlayCallbacks;
  private step: 1 | 2 | 3 | 4 = 1;
  private dismissed = false;
  private unsubscribeLang: () => void;

  constructor(callbacks: TutorialOverlayCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'pointer-events-none fixed left-2 right-2 sm:left-4 sm:right-auto top-40 sm:top-28 md:top-24 z-20 flex justify-start hidden';
    this.element.setAttribute('data-testid', 'tutorial-overlay');

    this.unsubscribeLang = onLangChange(() => {
      if (!this.isHidden()) {
        this.render();
      }
    });
  }

  start(): void {
    this.step = 1;
    this.dismissed = false;
    this.element.classList.remove('hidden');
    this.render();
  }

  hide(): void {
    this.dismissed = true;
    this.element.classList.add('hidden');
  }

  isHidden(): boolean {
    return this.dismissed || this.element.classList.contains('hidden');
  }

  syncSnapshot(snapshot: EngineSnapshot): void {
    if (this.dismissed) return;

    const has1F = snapshot.floors.some((f) => f.floorIndex === 1 && f.built);
    const hasLobby = snapshot.rooms.some((r) => r.type === 'lobby');
    const hasElevator = snapshot.rooms.some((r) => r.type === 'elevator' || r.type === 'express_elevator');
    const hasStarterRoom = snapshot.rooms.some((r) => r.type === 'cafe' || r.type === 'apartment');
    const hasRented = snapshot.rooms.some((r) => r.tenantId !== null);
    const hasChibis = snapshot.chibis.length > 0;

    let computedStep: 1 | 2 | 3 | 4 = 1;
    if (has1F && hasLobby && hasElevator) {
      computedStep = 2;
    }
    if (computedStep >= 2 && hasStarterRoom) {
      computedStep = 3;
    }
    if (computedStep >= 3 && (hasRented || snapshot.rooms.some((r) => r.type === 'cafe'))) {
      if (hasRented && hasChibis) {
        computedStep = 4;
      } else if (hasRented) {
        computedStep = 4;
      }
    }

    if (computedStep > this.step) {
      this.step = computedStep;
      this.render();
    }
  }

  destroy(): void {
    this.unsubscribeLang();
    this.element.remove();
  }

  private render(): void {
    const titleKey = `tut.step${this.step}.title` as const;
    const bodyKey = `tut.step${this.step}.body` as const;

    this.element.innerHTML = `
      <aside class="pointer-events-auto kt-panel kt-pop-in rounded-3xl p-3 max-w-sm w-full flex items-start gap-2.5 border-amber-400">
        <div class="shrink-0">
          ${renderChibiPortraitSvg({ hairColor: '#6d4c3d', outfitColor: '#f97316', hardHat: true, size: 48 })}
        </div>

        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wide text-amber-800">
              ${t('tut.speaker')} · ${t('tut.stepLabel', { step: this.step })}
            </span>
            <button
              type="button"
              data-action="skip"
              data-testid="btn-tutorial-skip"
              class="kt-touch px-2.5 py-1 rounded-xl text-[11px] font-extrabold text-slate-600 hover:bg-amber-100 cursor-pointer"
            >${t('common.skip')}</button>
          </div>

          <h3 class="text-xs sm:text-sm font-black text-slate-900 mt-0.5">${t(titleKey)}</h3>
          <p class="text-[11px] sm:text-xs font-semibold text-slate-700 leading-snug mt-0.5">${t(bodyKey)}</p>

          <div class="flex items-center justify-between gap-2 mt-2">
            <div class="flex items-center gap-1" aria-hidden="true">
              ${[1, 2, 3, 4]
                .map(
                  (n) =>
                    `<span class="h-1.5 rounded-full transition-all ${
                      n === this.step ? 'w-5 bg-amber-500' : n < this.step ? 'w-2 bg-emerald-500' : 'w-2 bg-amber-200'
                    }"></span>`,
                )
                .join('')}
            </div>

            <button
              type="button"
              data-action="advance"
              data-testid="btn-tutorial-next"
              class="kt-btn kt-btn-amber text-xs px-3 py-1"
            >
              ${this.step < 4 ? t('common.next') : t('common.done')}
            </button>
          </div>
        </div>
      </aside>
    `;

    this.element.querySelector('[data-action="skip"]')?.addEventListener('click', () => {
      this.hide();
      this.callbacks.onSkip();
    });

    this.element.querySelector('[data-action="advance"]')?.addEventListener('click', () => {
      if (this.step < 4) {
        this.step = (this.step + 1) as 1 | 2 | 3 | 4;
        this.render();
      } else {
        this.hide();
        this.callbacks.onComplete();
      }
    });
  }
}
