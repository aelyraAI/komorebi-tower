import { ROOM_CATALOG, getCharacterProfileById } from '@core/catalog';
import type { ChibiAgent, EngineSnapshot } from '@core/types';
import { renderChibiPortraitSvg } from './chibiSvg';
import { formatFloorLabel, localize, t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface ChibiInspectorCallbacks {
  onFocusFloor: (floor: number) => void;
}

export class ChibiInspectorModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: ChibiInspectorCallbacks;
  private activeAgentId: string | null = null;

  constructor(modalStack: ModalStack, callbacks: ChibiInspectorCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/45 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'chibi-inspector-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('chibi_inspector');
      }
    });
  }

  open(agentId: string, snapshot: EngineSnapshot): void {
    this.activeAgentId = agentId;
    this.modalStack.openExclusive('chibi_inspector', () => this.hideInternal());
    this.element.classList.remove('hidden');
    this.render(snapshot);
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-modal-close"]')?.focus();
  }

  update(snapshot: EngineSnapshot): void {
    if (!this.element.classList.contains('hidden') && this.activeAgentId) {
      this.render(snapshot);
    }
  }

  private hideInternal(): void {
    this.activeAgentId = null;
    this.element.classList.add('hidden');
  }

  private render(snapshot: EngineSnapshot): void {
    const agent: ChibiAgent | undefined = snapshot.chibis.find((c) => c.id === this.activeAgentId);
    if (!agent) {
      this.modalStack.pop('chibi_inspector');
      return;
    }

    const profile = getCharacterProfileById(agent.profileId);
    const cat = agent.isWorker ? 'worker' : profile?.category ?? (agent.isResident ? 'tenant' : 'visitor');
    const catLabel = t(`chibi.cat.${cat}`);
    const floorStr = formatFloorLabel(agent.targetFloor || agent.floor);
    const targetRoom = agent.targetRoomId
      ? snapshot.rooms.find((r) => r.id === agent.targetRoomId)
      : undefined;
    const roomName = targetRoom ? localize(ROOM_CATALOG[targetRoom.type].name) : null;
    const stateText = t(`chibi.state.${agent.state}`, { floor: floorStr });

    const mood = Math.max(0, Math.min(100, Math.round(agent.mood)));
    const moodColor = mood >= 75 ? 'bg-emerald-500' : mood >= 45 ? 'bg-amber-400' : 'bg-rose-500';
    const moodIcon = mood >= 75 ? '😊' : mood >= 45 ? '😌' : '💧';

    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" data-testid="chibi-inspector-dialog" class="kt-modal kt-panel w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-3 min-w-0">
            ${renderChibiPortraitSvg({
              hairColor: agent.hairColor,
              outfitColor: agent.outfitColor,
              isVip: Boolean(profile?.isVip),
              size: 56,
            })}
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">${catLabel}</span>
                ${profile?.isVip ? `<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black">${t('chibi.vipBadge')}</span>` : ''}
              </div>
              <h2 class="text-base sm:text-lg font-black text-slate-900 truncate mt-0.5">${agent.name}</h2>
              <p class="text-xs font-bold text-sky-700 truncate">${agent.role}</p>
            </div>
          </div>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm shrink-0">✕</button>
        </div>

        <div class="p-3 rounded-2xl bg-white/90 border border-amber-200 space-y-2">
          <div class="flex items-center justify-between text-xs font-black text-slate-800">
            <span>${moodIcon} ${t('chibi.moodLabel')}</span>
            <span>${mood}%</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <div class="h-full ${moodColor} transition-all" style="width:${mood}%"></div>
          </div>
          <div class="text-xs font-bold text-slate-700 pt-0.5">
            📍 ${stateText}${roomName ? ` · <span class="text-amber-800">${roomName}</span>` : ''}
          </div>
          ${agent.bubbleText ? `<div class="text-xs italic text-slate-600 bg-amber-50 rounded-xl px-2.5 py-1.5 border border-amber-100">"${agent.bubbleText}"</div>` : ''}
        </div>

        ${
          profile
            ? `
          <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 space-y-1.5 text-xs">
            <p class="text-slate-700 font-semibold">${localize(profile.bio)}</p>
            <div class="grid grid-cols-1 gap-1 pt-1 border-t border-amber-100 text-[11px]">
              <div><span class="font-black text-slate-800">${t('chibi.trait')}:</span> <span class="text-slate-600">${localize(profile.signatureTrait)}</span></div>
              <div><span class="font-black text-slate-800">${t('chibi.likes')}:</span> <span class="text-slate-600">${localize(profile.likes)}</span></div>
              <div class="flex items-center gap-1.5">
                <span class="font-black text-slate-800">${t('chibi.outfit')}:</span>
                <span class="inline-block w-2.5 h-2.5 rounded-full border border-slate-300" style="background:${profile.skinTone}"></span>
                <span class="text-slate-600">${localize(profile.outfitName)} (${localize(profile.expression)})</span>
              </div>
              <div><span class="font-black text-slate-800">${t('chibi.wealth')}:</span> <span class="text-emerald-700 font-bold">${localize(profile.wealthTier)}</span></div>
            </div>
          </div>`
            : agent.isWorker
              ? `
          <div class="p-3 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-1 text-xs">
            <p class="text-slate-700 font-semibold">${t('chibi.workerBio')}</p>
          </div>`
              : ''
        }

        <div class="flex justify-end">
          <button type="button" data-action="focus-floor" class="kt-btn kt-btn-sky text-xs">
            🎯 ${t('chibi.focusFloor', { floor: formatFloorLabel(agent.floor) })}
          </button>
        </div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('chibi_inspector');
    });
    this.element.querySelector('[data-action="focus-floor"]')?.addEventListener('click', () => {
      const f = agent.floor;
      this.modalStack.pop('chibi_inspector');
      this.callbacks.onFocusFloor(f);
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
