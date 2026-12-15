import type { DailySummary } from '@core/types';
import { formatYen, t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface DailySummaryModalCallbacks {
  onContinueNextDay: () => void;
  onClaimRewardedBonus: () => void;
  onClaimCityGrant: () => void;
}

export class DailySummaryModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: DailySummaryModalCallbacks;
  private isAndroid = false;

  constructor(modalStack: ModalStack, callbacks: DailySummaryModalCallbacks, isAndroid: boolean) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.isAndroid = isAndroid;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/50 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'daily-summary-backdrop');
  }

  open(summary: DailySummary): void {
    this.modalStack.openExclusive('daily-summary', () => {
      this.element.classList.add('hidden');
    });
    this.element.classList.remove('hidden');
    this.render(summary);
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-next-day"]')?.focus();
  }

  update(summary: DailySummary): void {
    if (!this.element.classList.contains('hidden')) {
      this.render(summary);
    }
  }

  close(): void {
    this.modalStack.pop('daily-summary');
  }

  private render(s: DailySummary): void {
    const showRewarded = this.isAndroid && !s.rewardedApplied;
    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" class="kt-modal kt-panel w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="text-center space-y-0.5">
          <div class="inline-block px-3 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-xs font-black">🌙 24:00</div>
          <h2 class="text-lg font-black text-slate-900">${t('summary.title', { day: s.day })}</h2>
          <p class="text-xs font-semibold text-slate-600">${t('summary.subtitle')}</p>
        </div>

        <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 space-y-1.5 text-xs sm:text-sm">
          <div class="flex justify-between">
            <span class="text-slate-700 font-semibold">${t('summary.rent')}</span>
            <span class="font-black text-emerald-700">+${formatYen(s.rentIncome)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-700 font-semibold">${t('summary.sales')}</span>
            <span class="font-black text-emerald-700">+${formatYen(s.instantSalesIncome)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-700 font-semibold">${t('summary.synergy')}</span>
            <span class="font-black text-emerald-700">+${formatYen(s.synergyBonus)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-700 font-semibold">${t('summary.upkeep')}</span>
            <span class="font-black text-rose-600">-${formatYen(s.upkeepCost)}</span>
          </div>
          <div class="flex justify-between pt-2 border-t border-amber-200 text-sm sm:text-base">
            <span class="font-black text-slate-900">${t('summary.netProfit')}</span>
            <span class="font-black ${s.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}">
              ${s.netProfit >= 0 ? '+' : ''}${formatYen(s.netProfit)}
            </span>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2 text-center text-xs">
          <div class="p-2 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-slate-600 font-bold">${t('summary.star')}</div>
            <div class="font-black text-amber-800">★ ${s.starRating.toFixed(1)}</div>
          </div>
          <div class="p-2 rounded-xl bg-sky-50 border border-sky-200">
            <div class="text-slate-600 font-bold">${t('summary.mood')}</div>
            <div class="font-black text-sky-900">${s.avgMood}%</div>
          </div>
          <div class="p-2 rounded-xl bg-rose-50 border border-rose-200">
            <div class="text-slate-600 font-bold">${t('summary.redQueue')}</div>
            <div class="font-black text-rose-700">${s.redQueueCount}</div>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          ${
            s.cityGrantAvailable
              ? `<button type="button" data-action="city-grant" class="kt-btn kt-btn-mint w-full text-xs">
                  🏛️ ${t('summary.cityGrant')}
                </button>`
              : ''
          }
          ${
            showRewarded
              ? `<button type="button" data-action="reward-2x" class="kt-btn kt-btn-cream w-full text-xs">
                  🎬 ${t('summary.reward2x')}
                </button>`
              : s.rewardedApplied
                ? `<div class="text-center text-xs font-black text-emerald-700">${t('summary.rewardApplied')}</div>`
                : ''
          }
          <button type="button" data-testid="btn-next-day" data-action="next-day" class="kt-btn kt-btn-amber w-full text-sm">
            ${t('summary.continueDay', { nextDay: s.day + 1 })}
          </button>
        </div>
      </div>
    `;

    this.element.querySelector('[data-action="city-grant"]')?.addEventListener('click', () => {
      this.callbacks.onClaimCityGrant();
    });
    this.element.querySelector('[data-action="reward-2x"]')?.addEventListener('click', () => {
      this.callbacks.onClaimRewardedBonus();
    });
    this.element.querySelector('[data-action="next-day"]')?.addEventListener('click', () => {
      this.close();
      this.callbacks.onContinueNextDay();
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
