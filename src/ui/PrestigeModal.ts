import type { EngineSnapshot } from '@core/types';
import { t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface PrestigeModalCallbacks {
  onStartPrestige: (districtId: string) => void;
}

export class PrestigeModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: PrestigeModalCallbacks;

  constructor(modalStack: ModalStack, callbacks: PrestigeModalCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/45 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'prestige-modal-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('prestige');
      }
    });
  }

  open(snapshot: EngineSnapshot): void {
    this.modalStack.openExclusive('prestige', () => {
      this.element.classList.add('hidden');
    });
    this.element.classList.remove('hidden');
    this.render(snapshot);
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-modal-close"]')?.focus();
  }

  private render(snapshot: EngineSnapshot): void {
    const unlocked = snapshot.starRating >= 5;
    const districts = [
      { id: 'seaside_bay', nameKey: 'prestige.district.seaside' as const, descKey: 'prestige.district.seasideDesc' as const, icon: '🌊' },
      { id: 'sakura_campus', nameKey: 'prestige.district.campus' as const, descKey: 'prestige.district.campusDesc' as const, icon: '🎓' },
    ];

    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" class="kt-modal kt-panel w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base sm:text-lg font-black text-slate-900">🏙️ ${t('prestige.title')}</h2>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm">✕</button>
        </div>

        <p class="text-xs font-semibold text-slate-700">
          ${unlocked ? t('prestige.unlockedDesc') : t('prestige.lockedDesc')}
        </p>

        <div class="space-y-2">
          ${districts
            .map(
              (d) => `
            <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 flex items-center justify-between gap-2">
              <div>
                <div class="text-xs sm:text-sm font-black text-slate-900">${d.icon} ${t(d.nameKey)}</div>
                <div class="text-[11px] text-slate-600">${t(d.descKey)}</div>
              </div>
              <button type="button" data-district="${d.id}" ${unlocked ? '' : 'disabled'} class="kt-btn kt-btn-amber text-xs shrink-0">
                ${t('prestige.startBtn')}
              </button>
            </div>`,
            )
            .join('')}
        </div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('prestige');
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-district]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.district;
        if (id) {
          this.callbacks.onStartPrestige(id);
          this.modalStack.pop('prestige');
        }
      });
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
