import { FACADE_SKINS, getCharacterProfileById } from '@core/catalog';
import type { EngineSnapshot, FacadeSkinId } from '@core/types';
import { renderChibiPortraitSvg } from './chibiSvg';
import { localize, t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface AlmanacModalCallbacks {
  onSelectSkin: (skinId: FacadeSkinId) => void;
}

export class AlmanacModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: AlmanacModalCallbacks;
  private activeTab: 'chibis' | 'milestones' | 'skins' = 'chibis';
  private snapshot: EngineSnapshot | null = null;

  constructor(modalStack: ModalStack, callbacks: AlmanacModalCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/45 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'almanac-modal-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('almanac');
      }
    });
  }

  open(snapshot: EngineSnapshot): void {
    this.snapshot = snapshot;
    this.modalStack.openExclusive('almanac', () => {
      this.element.classList.add('hidden');
    });
    this.element.classList.remove('hidden');
    this.render();
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-modal-close"]')?.focus();
  }

  private render(): void {
    const snap = this.snapshot;
    if (!snap) return;

    const tabBtn = (id: 'chibis' | 'milestones' | 'skins', label: string) => {
      const active = this.activeTab === id;
      return `<button type="button" data-tab="${id}" class="kt-btn text-xs px-3 ${
        active ? 'kt-btn-amber' : 'kt-btn-cream'
      }">${label}</button>`;
    };

    let bodyHtml = '';
    if (this.activeTab === 'chibis') {
      bodyHtml =
        snap.almanac.length === 0
          ? `<div class="text-xs font-semibold text-slate-600 text-center py-6">${t('almanac.empty')}</div>`
          : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${snap.almanac
                .map((a) => {
                  const prof = getCharacterProfileById(a.profileId);
                  return `
                <div class="p-2.5 rounded-2xl bg-white/85 border border-amber-200 flex items-start gap-2.5">
                  ${renderChibiPortraitSvg({
                    hairColor: a.hairColor,
                    outfitColor: a.outfitColor,
                    isVip: a.isVip,
                    size: 42,
                  })}
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-xs font-black text-slate-900">${a.name}</span>
                      ${a.isVip ? `<span class="px-1.5 py-0.5 rounded bg-amber-300 text-[10px] font-black">${t('almanac.vip')}</span>` : ''}
                      <span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-bold">${t(`almanac.fam.${a.familiarity}`)}</span>
                    </div>
                    <div class="text-[11px] font-bold text-slate-600">${a.role}</div>
                    <div class="text-[11px] text-slate-600 mt-0.5">${localize(a.bio)}</div>
                    ${
                      prof
                        ? `<div class="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-slate-600">
                            <span class="inline-block w-2.5 h-2.5 rounded-full border border-slate-300" style="background:${prof.skinTone}" title="Skin Tone"></span>
                            <span>${localize(prof.outfitName)}</span>
                            <span>· ${localize(prof.wealthTier)}</span>
                          </div>`
                        : ''
                    }
                    <div class="text-[10px] font-bold text-amber-800 mt-1">${t('almanac.visits', {
                      n: a.visits,
                      day: a.unlockedAtDay,
                    })}</div>
                  </div>
                </div>`;
                })
                .join('')}
            </div>`;
    } else if (this.activeTab === 'milestones') {
      bodyHtml = `<div class="space-y-2">
        ${snap.milestones
          .map(
            (m) => `
          <div class="p-3 rounded-2xl bg-white/85 border ${m.unlocked ? 'border-emerald-300' : 'border-amber-200'} flex items-center justify-between gap-2">
            <div>
              <div class="text-xs sm:text-sm font-black text-slate-900">${m.unlocked ? '🏆' : '🔒'} ${localize(m.title)}</div>
              <div class="text-[11px] font-bold ${m.unlocked ? 'text-emerald-700' : 'text-slate-500'}">
                ${m.unlocked ? t('almanac.ms.done', { day: m.unlockedAtDay ?? 1 }) : t('almanac.ms.pending')}
              </div>
            </div>
          </div>`,
          )
          .join('')}
      </div>`;
    } else {
      bodyHtml = `<div class="space-y-2">
        ${FACADE_SKINS.map((sk) => {
          const unlocked = snap.unlockedSkins.includes(sk.id);
          const active = snap.activeFacadeSkin === sk.id;
          return `
            <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <span class="w-8 h-8 rounded-xl border-2 border-slate-700 inline-block" style="background:#${sk.primaryHex.toString(16).padStart(6, '0')}"></span>
                <div>
                  <div class="text-xs sm:text-sm font-black text-slate-900">${localize(sk.name)}</div>
                  <div class="text-[11px] font-semibold text-slate-600">${
                    unlocked ? t('common.unlocked') : t('almanac.skin.locked')
                  }</div>
                </div>
              </div>
              <button type="button" data-skin="${sk.id}" ${unlocked && !active ? '' : 'disabled'} class="kt-btn ${
                active ? 'kt-btn-mint' : 'kt-btn-amber'
              } text-xs">
                ${active ? t('common.active') : t('common.apply')}
              </button>
            </div>`;
        }).join('')}
      </div>`;
    }

    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" class="kt-modal kt-panel w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base sm:text-lg font-black text-slate-900">📖 ${t('almanac.title')}</h2>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm">✕</button>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${tabBtn('chibis', t('almanac.tab.chibis'))}
          ${tabBtn('milestones', t('almanac.tab.milestones'))}
          ${tabBtn('skins', t('almanac.tab.skins'))}
        </div>
        <div>${bodyHtml}</div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('almanac');
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as 'chibis' | 'milestones' | 'skins';
        this.render();
      });
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.skin as FacadeSkinId;
        this.callbacks.onSelectSkin(sid);
        if (this.snapshot) {
          this.snapshot = { ...this.snapshot, activeFacadeSkin: sid };
        }
        this.render();
      });
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
