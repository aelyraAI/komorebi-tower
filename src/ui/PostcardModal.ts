import { t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface PostcardModalCallbacks {
  onCapturePostcard: () => Promise<string>;
}

export class PostcardModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: PostcardModalCallbacks;
  private imageDataUrl = '';
  private statusText = '';

  constructor(modalStack: ModalStack, callbacks: PostcardModalCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/50 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'postcard-modal-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('postcard');
      }
    });
  }

  async open(): Promise<void> {
    this.statusText = '';
    this.modalStack.openExclusive('postcard', () => {
      this.element.classList.add('hidden');
    });
    this.element.classList.remove('hidden');
    this.imageDataUrl = '';
    this.render();
    this.imageDataUrl = await this.callbacks.onCapturePostcard();
    if (!this.element.classList.contains('hidden')) {
      this.render();
    }
  }

  private render(): void {
    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" class="kt-modal kt-panel w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-base sm:text-lg font-black text-slate-900">📷 ${t('postcard.title')}</h2>
            <p class="text-xs font-semibold text-slate-600">${t('postcard.caption')}</p>
          </div>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm">✕</button>
        </div>

        <div class="rounded-2xl overflow-hidden border-2 border-amber-200 bg-sky-100 min-h-[180px] flex items-center justify-center">
          ${
            this.imageDataUrl
              ? `<img src="${this.imageDataUrl}" alt="Komorebi Tower Postcard" class="w-full max-h-[48dvh] object-contain" />`
              : `<div class="text-xs font-bold text-slate-600 py-10">${t('postcard.empty')}</div>`
          }
        </div>

        ${this.statusText ? `<div class="text-center text-xs font-bold text-emerald-700">${this.statusText}</div>` : ''}

        <div class="flex flex-wrap items-center justify-end gap-2">
          <button type="button" data-action="retake" class="kt-btn kt-btn-cream text-xs">${t('postcard.retake')}</button>
          <button type="button" data-action="download" ${this.imageDataUrl ? '' : 'disabled'} class="kt-btn kt-btn-amber text-xs">
            ⬇ ${t('postcard.download')}
          </button>
        </div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('postcard');
    });
    this.element.querySelector('[data-action="retake"]')?.addEventListener('click', async () => {
      this.imageDataUrl = await this.callbacks.onCapturePostcard();
      this.render();
    });
    this.element.querySelector('[data-action="download"]')?.addEventListener('click', () => {
      if (!this.imageDataUrl) return;
      const a = document.createElement('a');
      a.href = this.imageDataUrl;
      a.download = `komorebi-tower-postcard.png`;
      a.click();
      this.statusText = t('postcard.downloaded');
      this.render();
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
