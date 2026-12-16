import { ROOM_CATALOG, TENANT_CANDIDATES, getFloorLocationBonus, getStarUnlockRank } from '@core/catalog';
import type { EngineSnapshot, RoomInstance } from '@core/types';
import { renderChibiPortraitSvg } from './chibiSvg';
import { formatFloorLabel, formatYen, localize, t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface TenantModalCallbacks {
  onRentCandidate: (roomId: string, candidateId: string) => void;
  onUpgradeRoom: (roomId: string) => void;
  onRepairRoom: (roomId: string) => void;
  onDemolishRoom: (roomId: string) => void;
  onToggleAutoRent: (enabled: boolean) => void;
}

export class TenantModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: TenantModalCallbacks;
  private activeRoomId: string | null = null;

  constructor(modalStack: ModalStack, callbacks: TenantModalCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/45 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'tenant-modal-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('tenant');
      }
    });
  }

  open(roomId: string, snapshot: EngineSnapshot, autoRentEnabled: boolean): void {
    this.activeRoomId = roomId;
    this.modalStack.openExclusive('tenant', () => this.hideInternal());
    this.element.classList.remove('hidden');
    this.render(snapshot, autoRentEnabled);
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-modal-close"]')?.focus();
  }

  update(snapshot: EngineSnapshot, autoRentEnabled: boolean): void {
    if (!this.element.classList.contains('hidden') && this.activeRoomId) {
      this.render(snapshot, autoRentEnabled);
    }
  }

  private hideInternal(): void {
    this.activeRoomId = null;
    this.element.classList.add('hidden');
  }

  private render(snapshot: EngineSnapshot, autoRentEnabled: boolean): void {
    const room: RoomInstance | undefined = snapshot.rooms.find((r) => r.id === this.activeRoomId);
    if (!room) {
      this.modalStack.pop('tenant');
      return;
    }

    const def = ROOM_CATALOG[room.type];
    const lvlDef = def.levels[room.level - 1];
    const nextLvlDef = room.level < 5 ? def.levels[room.level as 1 | 2 | 3 | 4] : null;
    const needsUtilityB1 = Boolean(
      nextLvlDef &&
        nextLvlDef.level >= 4 &&
        def.category !== 'utility' &&
        def.category !== 'infrastructure' &&
        def.category !== 'rooftop' &&
        room.type !== 'lobby' &&
        !snapshot.rooms.some((r) => r.type === 'utility_b1'),
    );
    const floorBonus = getFloorLocationBonus(room.type, room.floor);
    const rank = getStarUnlockRank(snapshot.starRating);
    const tenant = room.tenantId
      ? TENANT_CANDIDATES.find((c) => c.id === room.tenantId)
      : undefined;
    const matchingCandidates = TENANT_CANDIDATES.filter((c) => c.roomTypes.includes(room.type));
    const refund = Math.floor(def.buildCost * 0.5);
    const isCritical =
      (room.type === 'lobby' && room.floor === 1) ||
      (room.type === 'elevator' &&
        snapshot.rooms.filter((r) => r.type === 'elevator').length <= 1 &&
        snapshot.floors.some((f) => f.built && f.floorIndex >= 2));

    const candidatesHtml =
      def.requiresTenant && !room.tenantId
        ? `
        <div class="space-y-2 pt-2 border-t border-amber-200">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs sm:text-sm font-black text-amber-900">${t('tenant.chooseCandidate')}</h3>
            <label class="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" data-action="toggle-autorent" ${autoRentEnabled ? 'checked' : ''} ${
                rank >= 3 ? '' : 'disabled'
              } class="w-4 h-4 accent-amber-500" />
              <span>${rank >= 3 ? t('tenant.autoRent') : t('tenant.autoRentLock')}</span>
            </label>
          </div>
          <div class="grid grid-cols-1 gap-2">
            ${
              matchingCandidates.length === 0
                ? `<p class="text-xs text-slate-600">${t('tenant.noCandidates')}</p>`
                : matchingCandidates
                    .map(
                      (c) => `
                  <div class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white/85 border border-amber-200">
                    <div class="flex items-center gap-2.5 min-w-0">
                      ${renderChibiPortraitSvg({
                        hairColor: c.hairColor,
                        outfitColor: c.outfitColor,
                        isVip: c.isVip,
                        size: 42,
                      })}
                      <div class="min-w-0">
                        <div class="text-xs sm:text-sm font-black text-slate-900 truncate">${c.name} · ${c.role}</div>
                        <div class="text-[11px] font-bold text-emerald-700">${t('tenant.rentPerDay', {
                          amount: formatYen(Math.round(c.dailyRent * lvlDef.incomeMultiplier)),
                        })} · <span class="text-amber-700">${localize(c.wealthTier)}</span></div>
                        <div class="text-[11px] text-slate-600 truncate">${localize(c.bio)}</div>
                        <div class="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                          <span class="inline-block w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0" style="background:${c.skinTone}" title="Skin Tone"></span>
                          <span class="truncate">${localize(c.outfitName)} · ${localize(c.expression)}</span>
                        </div>
                      </div>
                    </div>
                    <button type="button" data-action="rent-candidate" data-candidate-id="${c.id}" data-testid="btn-rent-${c.id}" class="kt-btn kt-btn-amber text-xs shrink-0">
                      ${t('tenant.rentBtn')}
                    </button>
                  </div>`,
                    )
                    .join('')
            }
          </div>
        </div>`
        : '';

    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" class="kt-modal kt-panel w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h2 class="text-base sm:text-lg font-black text-slate-900">${t('tenant.title', {
              name: localize(def.name),
              floor: formatFloorLabel(room.floor),
            })}</h2>
            <p class="text-xs font-bold text-slate-600">
              ${t('tenant.level', { level: room.level })} · ${localize(lvlDef.label)}
            </p>
          </div>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm">✕</button>
        </div>

        <div class="p-3 rounded-2xl bg-white/85 border border-amber-200 flex items-center justify-between gap-2">
          <div class="text-xs space-y-0.5">
            <div class="font-black ${room.incidentActive ? 'text-rose-600' : tenant ? 'text-emerald-700' : 'text-amber-700'}">
              ${
                room.incidentActive
                  ? t('tenant.status.incident')
                  : def.requiresTenant
                    ? tenant
                      ? t('tenant.status.occupied', { name: tenant.name })
                      : t('tenant.status.vacant')
                    : t('tenant.status.operating')
              }
            </div>
            <div class="text-slate-600 font-semibold">${t('tenant.synergyHint', {
              power: def.powerCost,
              cap: lvlDef.capacity,
            })}</div>
            <div class="flex flex-wrap gap-1 pt-1">
              ${snapshot.synergy.cafeMorningMultiplier > 1 ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">${t('tenant.synergyMorning')}</span>` : ''}
              ${snapshot.synergy.rentBonus > 0 ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold text-[10px]">${t('tenant.synergyWorkLife')}</span>` : ''}
              ${snapshot.synergy.noisePenaltyCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">${t('tenant.synergyNoise')}</span>` : ''}
              ${
                floorBonus.tag === 'busy_street'
                  ? `<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px]">${t('tenant.bonusBusyStreet')}</span>`
                  : floorBonus.tag === 'sky_view'
                    ? `<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold text-[10px]">${t('tenant.bonusSkyView', {
                        pct: Math.round((floorBonus.multiplier - 1) * 100),
                      })}</span>`
                    : ''
              }
            </div>
          </div>
          ${
            room.incidentActive
              ? `<button type="button" data-action="repair-room" class="kt-btn kt-btn-mint text-xs">🔧 ${t('tenant.repairBtn')}</button>`
              : ''
          }
        </div>

        ${candidatesHtml}

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200">
          ${
            nextLvlDef
              ? `<div class="flex flex-col gap-1">
                  <button type="button" data-action="upgrade-room" ${
                    snapshot.money >= nextLvlDef.upgradeCost && !needsUtilityB1 ? '' : 'disabled'
                  } class="kt-btn kt-btn-sky text-xs">
                    ${needsUtilityB1 ? '🔒' : '⬆'} ${t('tenant.upgradeBtn', {
                      level: room.level + 1,
                      cost: formatYen(nextLvlDef.upgradeCost),
                    })}
                  </button>
                  ${needsUtilityB1 ? `<span class="text-[10px] font-bold text-rose-600">${t('tenant.needUtilityB1')}</span>` : ''}
                </div>`
              : `<span class="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">${t('dock.maxLevel')}</span>`
          }

          ${
            isCritical
              ? `<span class="text-[11px] font-bold text-slate-500 max-w-xs">${t('tenant.demolishCritical')}</span>`
              : `<button type="button" data-action="demolish-room" class="kt-btn kt-btn-danger text-xs">
                  🗑️ ${t('tenant.demolishBtn', { refund: formatYen(refund) })}
                </button>`
          }
        </div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('tenant');
    });
    this.element.querySelector('[data-action="repair-room"]')?.addEventListener('click', () => {
      this.callbacks.onRepairRoom(room.id);
    });
    this.element.querySelector('[data-action="upgrade-room"]')?.addEventListener('click', () => {
      this.callbacks.onUpgradeRoom(room.id);
    });
    this.element.querySelector('[data-action="demolish-room"]')?.addEventListener('click', () => {
      this.callbacks.onDemolishRoom(room.id);
      this.modalStack.pop('tenant');
    });
    this.element.querySelector('[data-action="toggle-autorent"]')?.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      this.callbacks.onToggleAutoRent(target.checked);
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-action="rent-candidate"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.candidateId;
        if (cid) {
          this.callbacks.onRentCandidate(room.id, cid);
        }
      });
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
