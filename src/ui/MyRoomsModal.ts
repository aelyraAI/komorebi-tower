import { ROOM_CATALOG, TENANT_CANDIDATES, getFloorLocationBonus } from '@core/catalog';
import type { EngineSnapshot, RoomCategory, RoomInstance } from '@core/types';
import { formatFloorLabel, formatYen, localize, t } from './i18n';
import type { ModalStack } from './ModalStack';

export interface MyRoomsCallbacks {
  onFocusRoom: (roomId: string, floor: number) => void;
  onRepairRoom: (roomId: string) => void;
  onUpgradeRoom: (roomId: string) => void;
}

type MyRoomsFilter = 'all' | 'alerts' | RoomCategory;

export class MyRoomsModal {
  readonly element: HTMLDivElement;
  private modalStack: ModalStack;
  private callbacks: MyRoomsCallbacks;
  private filter: MyRoomsFilter = 'all';
  private lastSnap: EngineSnapshot | null = null;
  private lastRenderKey = '';

  constructor(modalStack: ModalStack, callbacks: MyRoomsCallbacks) {
    this.modalStack = modalStack;
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'fixed inset-0 z-40 hidden flex items-center justify-center bg-slate-900/45 backdrop-blur-xs kt-safe-modal';
    this.element.setAttribute('data-testid', 'my-rooms-backdrop');
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.modalStack.pop('my_rooms');
      }
    });
  }

  open(snapshot: EngineSnapshot): void {
    this.lastSnap = snapshot;
    this.lastRenderKey = '';
    this.modalStack.openExclusive('my_rooms', () => this.hideInternal());
    this.element.classList.remove('hidden');
    this.render(snapshot);
    this.element.querySelector<HTMLButtonElement>('[data-testid="btn-modal-close"]')?.focus();
  }

  update(snapshot: EngineSnapshot): void {
    this.lastSnap = snapshot;
    if (!this.element.classList.contains('hidden')) {
      this.render(snapshot);
    }
  }

  private hideInternal(): void {
    this.lastRenderKey = '';
    this.element.classList.add('hidden');
  }

  private needsAttention(room: RoomInstance): boolean {
    const def = ROOM_CATALOG[room.type];
    return room.incidentActive || (def.requiresTenant && !room.tenantId);
  }

  private render(snapshot: EngineSnapshot): void {
    const key = [
      this.filter,
      snapshot.money,
      snapshot.crewCapacity,
      snapshot.rooms
        .map((r) => `${r.id}:${r.level}:${r.tenantId ?? '-'}:${r.incidentActive ? 1 : 0}:${(r.scaffoldTimerSec ?? 0) > 0 ? 1 : 0}`)
        .join('|'),
    ].join('#');
    if (key === this.lastRenderKey) return;
    this.lastRenderKey = key;

    const hasUtilityB1 = snapshot.rooms.some((r) => r.type === 'utility_b1');
    let alertCount = 0;
    let estDailyRent = 0;

    for (const r of snapshot.rooms) {
      if (this.needsAttention(r)) alertCount++;
      const def = ROOM_CATALOG[r.type];
      if (def.revenueModel === 'daily_rent' && r.tenantId) {
        const tenant = TENANT_CANDIDATES.find((c) => c.id === r.tenantId);
        if (tenant) {
          const mult = def.levels[r.level - 1].incomeMultiplier;
          const floorMult = getFloorLocationBonus(r.type, r.floor).multiplier;
          estDailyRent += Math.round(tenant.dailyRent * mult * floorMult * (r.incidentActive ? 0.5 : 1));
        }
      }
    }

    const filtered = snapshot.rooms
      .filter((r) => {
        if (this.filter === 'all') return true;
        if (this.filter === 'alerts') return this.needsAttention(r);
        if (this.filter === 'utility') {
          return ROOM_CATALOG[r.type].category === 'utility' || ROOM_CATALOG[r.type].category === 'rooftop';
        }
        return ROOM_CATALOG[r.type].category === this.filter;
      })
      .sort((a, b) => {
        const aNeed = this.needsAttention(a) ? 0 : 1;
        const bNeed = this.needsAttention(b) ? 0 : 1;
        if (aNeed !== bNeed) return aNeed - bNeed;
        return b.floor - a.floor || a.startSlot - b.startSlot;
      });

    const tabs: Array<{ id: MyRoomsFilter; label: string }> = [
      { id: 'all', label: t('myrooms.tab.all') },
      { id: 'alerts', label: `⚠️ ${t('myrooms.tab.alerts')} (${alertCount})` },
      { id: 'residential', label: t('dock.cat.residential') },
      { id: 'office', label: t('dock.cat.office') },
      { id: 'commercial', label: t('dock.cat.commercial') },
      { id: 'utility', label: t('dock.cat.utility') },
    ];

    this.element.innerHTML = `
      <div role="dialog" aria-modal="true" data-testid="my-rooms-dialog" class="kt-modal kt-panel w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-3xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-base sm:text-lg font-black text-slate-900">🏢 ${t('myrooms.title')}</h2>
            <p class="text-[11px] font-bold text-slate-500">${t('hud.crewCap', { cap: snapshot.crewCapacity })}</p>
          </div>
          <button type="button" data-testid="btn-modal-close" aria-label="${t('common.close')}" class="kt-btn kt-btn-cream px-3 text-sm">✕</button>
        </div>

        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="p-2 rounded-2xl bg-white/90 border border-amber-200">
            <div class="text-[10px] font-bold text-slate-500 uppercase">${t('myrooms.total')}</div>
            <div class="text-sm sm:text-base font-black text-slate-900">${snapshot.rooms.length}</div>
          </div>
          <div class="p-2 rounded-2xl bg-white/90 border border-amber-200">
            <div class="text-[10px] font-bold text-slate-500 uppercase">${t('myrooms.rent')}</div>
            <div class="text-sm sm:text-base font-black text-emerald-700">${formatYen(estDailyRent)}</div>
          </div>
          <div class="p-2 rounded-2xl ${alertCount > 0 ? 'bg-rose-50 border-rose-300' : 'bg-white/90 border-amber-200'} border">
            <div class="text-[10px] font-bold ${alertCount > 0 ? 'text-rose-700' : 'text-slate-500'} uppercase">${t('myrooms.help')}</div>
            <div class="text-sm sm:text-base font-black ${alertCount > 0 ? 'text-rose-600' : 'text-slate-800'}">${alertCount}</div>
          </div>
        </div>

        <div class="kt-scroll-x flex items-center gap-1 pb-0.5">
          ${tabs
            .map((tab) => {
              const active = this.filter === tab.id;
              return `<button type="button" data-filter="${tab.id}" class="px-2.5 py-1.5 rounded-xl border text-[11px] font-black whitespace-nowrap cursor-pointer ${
                active ? 'bg-sky-600 text-white border-sky-800' : 'bg-white/90 text-slate-700 border-amber-200'
              }">${tab.label}</button>`;
            })
            .join('')}
        </div>

        <div class="space-y-2 max-h-[46dvh] overflow-y-auto pr-0.5">
          ${
            filtered.length === 0
              ? `<p class="text-xs text-center text-slate-500 py-6 font-bold">${t('myrooms.empty')}</p>`
              : filtered
                  .map((r) => {
                    const def = ROOM_CATALOG[r.type];
                    const nextLvl = r.level < 5 ? def.levels[r.level as 1 | 2 | 3 | 4] : null;
                    const needsB1 =
                      nextLvl &&
                      nextLvl.level >= 4 &&
                      def.category !== 'utility' &&
                      def.category !== 'infrastructure' &&
                      def.category !== 'rooftop' &&
                      r.type !== 'lobby' &&
                      !hasUtilityB1;
                    const canUpgrade = Boolean(nextLvl && !needsB1 && snapshot.money >= nextLvl.upgradeCost);
                    const bonus = getFloorLocationBonus(r.type, r.floor);

                    let statusHtml = `<span class="text-emerald-700">${t('myrooms.status.ok')}</span>`;
                    if (r.incidentActive) {
                      statusHtml = `<span class="text-rose-600 font-black">⚠️ ${t('myrooms.status.incident')}</span>`;
                    } else if ((r.scaffoldTimerSec ?? 0) > 0) {
                      statusHtml = `<span class="text-amber-700">🔨 ${t('myrooms.status.building')}</span>`;
                    } else if (def.requiresTenant && !r.tenantId) {
                      statusHtml = `<span class="text-orange-600 font-black">🔑 ${t('myrooms.status.vacant')}</span>`;
                    }

                    return `
                      <div class="p-2.5 rounded-2xl border ${r.incidentActive ? 'bg-rose-50/90 border-rose-300' : 'bg-white/90 border-amber-200'} flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0 flex-1 space-y-0.5">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="px-1.5 py-0.5 rounded-md bg-slate-800 text-amber-200 text-[10px] font-black">${formatFloorLabel(r.floor)}</span>
                            <span class="text-xs sm:text-sm font-black text-slate-900 truncate">${localize(def.name)}</span>
                            <span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">Lv.${r.level} ★</span>
                          </div>
                          <div class="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                            ${statusHtml}
                            ${
                              bonus.tag === 'busy_street'
                                ? `<span class="text-sky-700">${t('tenant.bonusBusyStreet')}</span>`
                                : bonus.tag === 'sky_view'
                                  ? `<span class="text-purple-700">${t('tenant.bonusSkyView', {
                                      pct: Math.round((bonus.multiplier - 1) * 100),
                                    })}</span>`
                                  : ''
                            }
                          </div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          ${
                            r.incidentActive
                              ? `<button type="button" data-action="repair" data-room-id="${r.id}" class="kt-btn kt-btn-mint text-[11px] px-2.5">🔧 ${t('dock.action.repair')}</button>`
                              : ''
                          }
                          ${
                            nextLvl
                              ? `<button type="button" data-action="upgrade" data-room-id="${r.id}" ${
                                  canUpgrade ? '' : 'disabled'
                                } title="${needsB1 ? t('tenant.needUtilityB1') : ''}" class="kt-btn kt-btn-amber text-[11px] px-2.5">${
                                  needsB1 ? '🔒' : '⬆'
                                } ${formatYen(nextLvl.upgradeCost)}</button>`
                              : ''
                          }
                          <button type="button" data-action="focus" data-room-id="${r.id}" data-floor="${r.floor}" class="kt-btn kt-btn-sky text-[11px] px-2.5">${t('myrooms.focusBtn')}</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    this.element.querySelector('[data-testid="btn-modal-close"]')?.addEventListener('click', () => {
      this.modalStack.pop('my_rooms');
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filter = btn.dataset.filter as MyRoomsFilter;
        this.lastRenderKey = '';
        if (this.lastSnap) this.render(this.lastSnap);
      });
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-action="repair"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.roomId;
        if (rid) this.callbacks.onRepairRoom(rid);
      });
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-action="upgrade"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.roomId;
        if (rid) this.callbacks.onUpgradeRoom(rid);
      });
    });
    this.element.querySelectorAll<HTMLButtonElement>('[data-action="focus"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.roomId;
        const fl = Number(btn.dataset.floor ?? '1');
        if (rid) {
          this.modalStack.pop('my_rooms');
          this.callbacks.onFocusRoom(rid, fl);
        }
      });
    });
  }

  destroy(): void {
    this.element.remove();
  }
}
