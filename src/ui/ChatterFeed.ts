import type { ChatterEntry } from '@core/types';
import { formatClock, localize, onLangChange, t } from './i18n';

export class ChatterFeed {
  readonly element: HTMLDivElement;
  private entries: ChatterEntry[] = [];
  private isOpen = false;
  private unsubscribeLang: () => void;

  constructor() {
    this.element = document.createElement('div');
    this.element.className =
      'pointer-events-none fixed left-2 right-2 sm:left-4 sm:right-auto top-44 sm:top-24 md:top-16 z-25 flex justify-start hidden';
    this.element.setAttribute('data-testid', 'chatter-feed');

    this.unsubscribeLang = onLangChange(() => {
      if (this.isOpen) {
        this.render();
      }
    });
  }

  toggle(force?: boolean): boolean {
    this.isOpen = force ?? !this.isOpen;
    if (this.isOpen) {
      this.element.classList.remove('hidden');
      this.render();
    } else {
      this.element.classList.add('hidden');
    }
    return this.isOpen;
  }

  open(): void {
    this.toggle(true);
  }

  close(): void {
    this.toggle(false);
  }

  update(entries: ChatterEntry[]): void {
    this.entries = entries;
    if (this.isOpen) {
      this.render();
    }
  }

  destroy(): void {
    this.unsubscribeLang();
    this.element.remove();
  }

  private render(): void {
    const recent = [...this.entries].slice(-8).reverse();

    const listHtml =
      recent.length === 0
        ? `<div class="text-xs font-semibold text-slate-600 py-4 text-center">${t('chatter.empty')}</div>`
        : recent
            .map((item) => {
              const badgeColor =
                item.sentiment === 'positive'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : item.sentiment === 'negative'
                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                    : 'bg-amber-50 text-amber-900 border-amber-200';
              const emoji =
                item.sentiment === 'positive' ? '😊' : item.sentiment === 'negative' ? '💢' : '💬';
              const stars = '★'.repeat(Math.max(1, Math.min(5, Math.round(item.rating))));

              return `
                <div class="rounded-2xl border p-2.5 ${badgeColor}">
                  <div class="flex items-center justify-between gap-2 text-[11px] font-black">
                    <span>${emoji} ${item.chibiName} <span class="font-bold opacity-75">· ${item.role}</span></span>
                    <span class="whitespace-nowrap opacity-80">D${item.day} ${formatClock(item.minuteOfDay)}</span>
                  </div>
                  <p class="text-xs font-bold mt-1 leading-snug">${localize(item.text)}</p>
                  <div class="text-[10px] font-black text-amber-600 mt-1">${stars}</div>
                </div>
              `;
            })
            .join('');

    this.element.innerHTML = `
      <aside class="pointer-events-auto kt-panel kt-pop-in rounded-3xl p-3 w-full max-w-xs sm:max-w-sm flex flex-col gap-2 max-h-[55dvh]">
        <div class="flex items-center justify-between gap-2 pb-1 border-b border-amber-200">
          <div class="flex items-center gap-1.5 font-black text-sm text-slate-900">
            <span>💬</span>
            <span>${t('chatter.title')}</span>
          </div>
          <button
            type="button"
            data-action="close-chatter"
            data-testid="btn-close-chatter"
            class="kt-btn kt-btn-cream text-xs px-2.5"
            aria-label="${t('common.close')}"
          >✕</button>
        </div>
        <div class="kt-scroll-y flex flex-col gap-2 pr-0.5">${listHtml}</div>
      </aside>
    `;

    this.element.querySelector('[data-action="close-chatter"]')?.addEventListener('click', () => {
      this.close();
    });
  }
}
