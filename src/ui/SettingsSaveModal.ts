import type { LanguageCode } from '@core/types';
import { getLang, setLang, t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface SettingsSaveModalCallbacks {
  getVolumes: () => { bgm: number; sfx: number };
  onVolumeChange: (bgm: number, sfx: number) => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => Promise<{ ok: boolean }>;
  onReturnToTitle: () => void;
  onConfirmExitAndroid?: () => void;
}

export class SettingsSaveModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: SettingsSaveModalCallbacks;
  private statusMsg = '';
  private statusOk = true;
  private showExitPrompt = false;

  constructor(modalStack: ModalStack, callbacks: SettingsSaveModalCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/45 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'settings-modal-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('settings');
      }
    });
  }

  open(withExitPrompt = false): void {
    this.statusMsg = '';
    this.showExitPrompt = withExitPrompt;
    this.modalStack.openExclusive('settings', () => {
      this.element.classList.add('hidden');
    });
    this.element.classList.remove('hidden');
    this.render();
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-modal-close"]')?.focus();
  }

  private render(): void {
    const vols = this.callbacks.getVolumes();
    const lang = getLang();

    const langBtn = (code: LanguageCode, label: string) =>
      `<button type="button" data-lang="${code}" class="kt-btn text-xs px-3 ${
        lang === code ? 'kt-btn-amber' : 'kt-btn-cream'
      }">${label}</button>`;

    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" class="kt-modal kt-panel w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base sm:text-lg font-black text-slate-900">⚙️ ${t('settings.title')}</h2>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm">✕</button>
        </div>

        ${
          this.showExitPrompt
            ? `<div class="p-3 rounded-2xl bg-rose-50 border border-rose-300 space-y-2">
                <div class="text-xs sm:text-sm font-black text-rose-900">${t('settings.exitTitle')}</div>
                <p class="text-xs text-rose-800">${t('settings.exitDesc')}</p>
                <div class="flex gap-2">
                  <button type="button" data-action="exit-confirm" class="kt-btn kt-btn-danger text-xs">${t('settings.exitConfirm')}</button>
                  <button type="button" data-action="exit-cancel" class="kt-btn kt-btn-cream text-xs">${t('common.cancel')}</button>
                </div>
              </div>`
            : ''
        }

        <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 space-y-2">
          <div class="text-xs font-black text-slate-900">${t('settings.audio')}</div>
          <label class="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
            <span>${t('settings.bgm')}</span>
            <input type="range" data-ref="bgm" min="0" max="100" value="${Math.round(vols.bgm * 100)}" class="w-40 accent-amber-500" />
          </label>
          <label class="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
            <span>${t('settings.sfx')}</span>
            <input type="range" data-ref="sfx" min="0" max="100" value="${Math.round(vols.sfx * 100)}" class="w-40 accent-amber-500" />
          </label>
        </div>

        <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 flex items-center justify-between gap-2">
          <span class="text-xs font-black text-slate-900">${t('settings.language')}</span>
          <div class="flex gap-1.5">
            ${langBtn('id', 'ID')}
            ${langBtn('en', 'EN')}
          </div>
        </div>

        <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 space-y-2">
          <div class="text-xs font-black text-slate-900">${t('settings.saveSection')}</div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-action="export-copy" class="kt-btn kt-btn-cream text-xs">${t('settings.exportCopy')}</button>
            <button type="button" data-action="export-download" class="kt-btn kt-btn-sky text-xs">${t('settings.exportDownload')}</button>
          </div>
          <label class="block text-[11px] font-bold text-slate-700">
            <span class="sr-only">${t('settings.importBtn')}</span>
            <textarea data-ref="import-text" aria-label="${t('settings.importBtn')}" rows="2" placeholder="${t('settings.importPlaceholder')}" class="w-full rounded-xl border border-amber-200 p-2 text-xs font-mono bg-white text-slate-800"></textarea>
          </label>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button type="button" data-action="import-json" class="kt-btn kt-btn-amber text-xs">${t('settings.importBtn')}</button>
            <button type="button" data-action="to-title" class="kt-btn kt-btn-cream text-xs">${t('settings.toTitle')}</button>
          </div>
          ${
            this.statusMsg
              ? `<div class="text-xs font-bold ${this.statusOk ? 'text-emerald-700' : 'text-rose-600'}">${this.statusMsg}</div>`
              : ''
          }
        </div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('settings');
    });
    this.element.querySelector('[data-action="exit-confirm"]')?.addEventListener('click', () => {
      this.callbacks.onConfirmExitAndroid?.();
    });
    this.element.querySelector('[data-action="exit-cancel"]')?.addEventListener('click', () => {
      this.showExitPrompt = false;
      this.render();
    });

    const bgmInput = this.element.querySelector<HTMLInputElement>('[data-ref="bgm"]');
    const sfxInput = this.element.querySelector<HTMLInputElement>('[data-ref="sfx"]');
    const syncVol = () => {
      this.callbacks.onVolumeChange(Number(bgmInput?.value ?? 60) / 100, Number(sfxInput?.value ?? 80) / 100);
    };
    bgmInput?.addEventListener('input', syncVol);
    sfxInput?.addEventListener('input', syncVol);

    this.element.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLang(btn.dataset.lang as LanguageCode);
        this.render();
      });
    });

    this.element.querySelector('[data-action="export-copy"]')?.addEventListener('click', async () => {
      const json = this.callbacks.onExportJson();
      await navigator.clipboard?.writeText(json).catch(() => {});
      this.statusOk = true;
      this.statusMsg = t('settings.copyOk');
      this.render();
    });

    this.element.querySelector('[data-action="export-download"]')?.addEventListener('click', () => {
      const json = this.callbacks.onExportJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'komorebi-tower-save.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    this.element.querySelector('[data-action="import-json"]')?.addEventListener('click', async () => {
      const raw = this.element.querySelector<HTMLTextAreaElement>('[data-ref="import-text"]')?.value ?? '';
      const res = await this.callbacks.onImportJson(raw);
      this.statusOk = res.ok;
      this.statusMsg = res.ok ? t('settings.importOk') : t('settings.importErr');
      this.render();
    });

    this.element.querySelector('[data-action="to-title"]')?.addEventListener('click', () => {
      this.modalStack.pop('settings');
      this.callbacks.onReturnToTitle();
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
