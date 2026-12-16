import {
  B1_BUILD_COST,
  EXPAND_8_COST,
  EXPAND_10_COST,
  FLOOR_BUILD_COST,
  ROOM_CATALOG,
  getStarUnlockRank,
} from '@core/catalog';
import type { EngineSnapshot, RoomCategory, RoomInstance, RoomType } from '@core/types';
import { formatFloorLabel, formatYen, localize, onLangChange, t } from './i18n';

export interface BuildDockCallbacks {
  onSelectRoomTool: (roomType: RoomType | null) => void;
  onBuildFloor: (floorIndex: number) => void;
  onExpandPlot: (newWidth: 8 | 10) => void;
  onOpenRoomModal: (roomId: string) => void;
  onUpgradeRoom: (roomId: string) => void;
  onRepairRoom: (roomId: string) => void;
  onDemolishRoom: (roomId: string) => void;
  onClearRoomSelection: () => void;
}

const ROOM_ICONS: Record<RoomType, string> = {
  lobby: '🏛️',
  elevator: '🛗',
  cafe: '☕',
  apartment: '🛏️',
  office: '💻',
  minimarket: '🏪',
  escalator: '🪜',
  arcade: '🕹️',
  utility_b1: '⚡',
  crew_room: '👷',
  express_elevator: '🚀',
  restaurant: '🍽️',
  penthouse: '👑',
  rooftop_solar: '☀️',
  rooftop_garden: '🌸',
  rooftop_sign: '✨',
};

const ROOM_ORDER: RoomType[] = [
  'lobby',
  'elevator',
  'cafe',
  'apartment',
  'office',
  'minimarket',
  'escalator',
  'utility_b1',
  'crew_room',
  'arcade',
  'express_elevator',
  'restaurant',
  'penthouse',
  'rooftop_solar',
  'rooftop_garden',
  'rooftop_sign',
];

type CategoryFilter = 'all' | RoomCategory;

export class BuildDock {
  readonly element: HTMLDivElement;
  private callbacks: BuildDockCallbacks;
  private snapshot: EngineSnapshot | null = null;
  private activeCategory: CategoryFilter = 'all';
  private activeTool: RoomType | null = null;
  private selectedRoomId: string | null = null;
  private lastRenderSignature = '';
  private unsubscribeLang: () => void;

  private elContextBanner!: HTMLDivElement;
  private elFloorStrip!: HTMLDivElement;
  private elCategoryStrip!: HTMLDivElement;
  private elRoomStrip!: HTMLDivElement;

  constructor(callbacks: BuildDockCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-1.5 kt-safe-bottom';
    this.element.setAttribute('data-testid', 'build-dock');

    this.element.innerHTML = `
      <div data-ref="context-banner" class="pointer-events-auto hidden max-w-2xl w-full kt-panel rounded-2xl px-3 py-1.5 flex flex-wrap items-center justify-between gap-2"></div>

      <div class="pointer-events-auto w-full max-w-4xl kt-panel rounded-2xl p-1.5 flex flex-col gap-1">
        <div class="flex items-center justify-between gap-1.5">
          <div data-ref="category-strip" class="kt-scroll-x flex items-center gap-1 flex-1"></div>
          <div data-ref="floor-strip" class="flex items-center gap-1 shrink-0"></div>
        </div>
        <div data-ref="room-strip" class="kt-scroll-x flex items-stretch gap-1 pb-0.5"></div>
      </div>
    `;

    this.elContextBanner = this.element.querySelector('[data-ref="context-banner"]')!;
    this.elFloorStrip = this.element.querySelector('[data-ref="floor-strip"]')!;
    this.elCategoryStrip = this.element.querySelector('[data-ref="category-strip"]')!;
    this.elRoomStrip = this.element.querySelector('[data-ref="room-strip"]')!;

    this.unsubscribeLang = onLangChange(() => {
      this.lastRenderSignature = '';
      this.renderAll();
    });

    this.renderAll();
  }

  show(): void {
    this.element.classList.remove('hidden');
  }

  hide(): void {
    this.element.classList.add('hidden');
  }

  setActiveTool(tool: RoomType | null): void {
    this.activeTool = tool;
    if (tool) {
      this.selectedRoomId = null;
    }
    this.renderContextBanner();
    this.renderRoomStrip();
  }

  getActiveTool(): RoomType | null {
    return this.activeTool;
  }

  setSelectedRoom(roomId: string | null): void {
    this.selectedRoomId = roomId;
    if (roomId) {
      this.activeTool = null;
    }
    this.renderContextBanner();
    this.renderRoomStrip();
  }

  update(snapshot: EngineSnapshot): void {
    this.snapshot = snapshot;
    const rank = getStarUnlockRank(snapshot.starRating);
    const hasB1 = snapshot.floors.some((f) => f.floorIndex === -1 && f.built);
    const maxFloor = snapshot.floors.reduce(
      (acc, f) => (f.built && f.floorIndex > acc ? f.floorIndex : acc),
      0,
    );
    const selectedRoom = this.selectedRoomId
      ? snapshot.rooms.find((r) => r.id === this.selectedRoomId)
      : undefined;

    const sig = [
      rank,
      Math.floor(snapshot.money),
      snapshot.powerUsed,
      snapshot.powerCapacity,
      snapshot.plotWidth,
      hasB1 ? 1 : 0,
      maxFloor,
      this.activeCategory,
      this.activeTool ?? '',
      selectedRoom ? `${selectedRoom.id}:${selectedRoom.level}:${selectedRoom.tenantId ?? ''}:${selectedRoom.incidentActive ? 1 : 0}` : '',
    ].join('|');

    if (sig === this.lastRenderSignature) return;
    this.lastRenderSignature = sig;
    this.renderAll();
  }

  destroy(): void {
    this.unsubscribeLang();
    this.element.remove();
  }

  private renderAll(): void {
    this.renderContextBanner();
    this.renderFloorStrip();
    this.renderCategoryStrip();
    this.renderRoomStrip();
  }

  private renderContextBanner(): void {
    const snap = this.snapshot;
    if (this.activeTool) {
      const def = ROOM_CATALOG[this.activeTool];
      this.elContextBanner.classList.remove('hidden');
      this.elContextBanner.innerHTML = `
        <div class="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-amber-950">
          <span>${ROOM_ICONS[this.activeTool]}</span>
          <span>${t('dock.placing', { name: localize(def.name) })}</span>
        </div>
        <button type="button" data-action="cancel-place" data-testid="btn-cancel-place" class="kt-btn kt-btn-cream text-xs px-3 py-1">
          ${t('dock.cancelPlace')}
        </button>
      `;
      this.elContextBanner.querySelector('[data-action="cancel-place"]')?.addEventListener('click', () => {
        this.setActiveTool(null);
        this.callbacks.onSelectRoomTool(null);
      });
      return;
    }

    if (this.selectedRoomId && snap) {
      const room: RoomInstance | undefined = snap.rooms.find((r) => r.id === this.selectedRoomId);
      if (room) {
        const def = ROOM_CATALOG[room.type];
        const nextLevel = room.level < 5 ? def.levels[room.level as 1 | 2 | 3 | 4] : null;
        const needsUtilityB1 =
          Boolean(
            nextLevel &&
              nextLevel.level >= 4 &&
              def.category !== 'utility' &&
              def.category !== 'infrastructure' &&
              def.category !== 'rooftop' &&
              room.type !== 'lobby' &&
              !snap.rooms.some((r) => r.type === 'utility_b1'),
          );
        const canAffordUpgrade = nextLevel ? snap.money >= nextLevel.upgradeCost && !needsUtilityB1 : false;
        const refund = Math.floor(def.buildCost * 0.5);

        this.elContextBanner.classList.remove('hidden');
        this.elContextBanner.innerHTML = `
          <div class="flex items-center gap-2 text-xs sm:text-sm font-black text-slate-900">
            <span>${ROOM_ICONS[room.type]}</span>
            <span>${t('dock.selectedRoom', {
              name: localize(def.name),
              floor: formatFloorLabel(room.floor),
              level: room.level,
            })}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${
              def.requiresTenant && !room.tenantId
                ? `<button type="button" data-action="open-room" data-testid="btn-selected-rent" class="kt-btn kt-btn-amber text-xs px-3">${t('dock.action.rent')}</button>`
                : `<button type="button" data-action="open-room" data-testid="btn-selected-inspect" class="kt-btn kt-btn-sky text-xs px-3">${t('dock.action.inspect')}</button>`
            }
            ${
              room.incidentActive
                ? `<button type="button" data-action="repair-room" data-testid="btn-selected-repair" class="kt-btn kt-btn-mint text-xs px-3">🔧 ${t('dock.action.repair')}</button>`
                : ''
            }
            ${
              nextLevel
                ? `<button type="button" data-action="upgrade-room" data-testid="btn-selected-upgrade" ${
                    canAffordUpgrade ? '' : 'disabled'
                  } title="${needsUtilityB1 ? t('tenant.needUtilityB1') : ''}" class="kt-btn kt-btn-cream text-xs px-3">${
                    needsUtilityB1 ? '🔒' : '⬆'
                  } ${t('dock.action.upgrade', {
                    cost: formatYen(nextLevel.upgradeCost),
                  })}</button>`
                : `<span class="px-2 py-1 rounded-xl bg-amber-100 text-amber-900 text-[11px] font-black">${t('dock.maxLevel')}</span>`
            }
            <button type="button" data-action="demolish-room" data-testid="btn-selected-demolish" class="kt-btn kt-btn-danger text-xs px-3">
              🗑️ ${t('dock.action.demolish', { refund: formatYen(refund) })}
            </button>
            <button type="button" data-action="clear-selection" class="kt-btn kt-btn-cream text-xs px-2.5" aria-label="${t('common.close')}">✕</button>
          </div>
        `;

        this.elContextBanner.querySelector('[data-action="open-room"]')?.addEventListener('click', () => {
          this.callbacks.onOpenRoomModal(room.id);
        });
        this.elContextBanner.querySelector('[data-action="repair-room"]')?.addEventListener('click', () => {
          this.callbacks.onRepairRoom(room.id);
        });
        this.elContextBanner.querySelector('[data-action="upgrade-room"]')?.addEventListener('click', () => {
          this.callbacks.onUpgradeRoom(room.id);
        });
        this.elContextBanner.querySelector('[data-action="demolish-room"]')?.addEventListener('click', () => {
          this.callbacks.onDemolishRoom(room.id);
        });
        this.elContextBanner.querySelector('[data-action="clear-selection"]')?.addEventListener('click', () => {
          this.selectedRoomId = null;
          this.renderContextBanner();
          this.callbacks.onClearRoomSelection();
        });
        return;
      }
    }

    this.elContextBanner.classList.add('hidden');
    this.elContextBanner.innerHTML = '';
  }

  private renderFloorStrip(): void {
    const snap = this.snapshot;
    const rank = snap ? getStarUnlockRank(snap.starRating) : 1;
    const money = snap?.money ?? 0;
    const hasB1 = snap?.floors.some((f) => f.floorIndex === -1 && f.built) ?? false;
    const maxFloor = snap
      ? snap.floors.reduce((acc, f) => (f.built && f.floorIndex > acc ? f.floorIndex : acc), 0)
      : 0;
    const nextFloor = maxFloor + 1;

    const canBuildNextFloor = money >= FLOOR_BUILD_COST;
    const showB1Btn = !hasB1;
    const canBuildB1 = rank >= 2 && money >= B1_BUILD_COST;

    const plotWidth = snap?.plotWidth ?? 6;
    const showExpand8 = plotWidth < 8;
    const showExpand10 = plotWidth === 8;

    let html = `
      <button
        type="button"
        data-action="build-floor"
        data-floor="${nextFloor}"
        data-testid="btn-build-floor"
        ${canBuildNextFloor ? '' : 'disabled'}
        class="kt-btn kt-btn-amber px-2.5 sm:px-3 text-[11px] sm:text-xs whitespace-nowrap"
      >
        <span>🏗️</span>
        <span>${t('dock.floorUp', { cost: formatYen(FLOOR_BUILD_COST) })}</span>
      </button>
    `;

    if (showB1Btn) {
      html += `
        <button
          type="button"
          data-action="build-b1"
          data-testid="btn-build-b1"
          ${canBuildB1 ? '' : 'disabled'}
          title="${rank < 2 ? t('dock.needStar', { star: 2 }) : ''}"
          class="kt-btn kt-btn-cream px-2.5 text-[11px] whitespace-nowrap"
        >
          <span>${rank < 2 ? '🔒' : '⬇️'}</span>
          <span>${t('dock.floorB1', { cost: formatYen(B1_BUILD_COST) })}</span>
        </button>
      `;
    }

    if (showExpand8) {
      const canExpand8 = rank >= 3 && money >= EXPAND_8_COST;
      html += `
        <button
          type="button"
          data-action="expand-plot"
          data-width="8"
          data-testid="btn-expand-8"
          ${canExpand8 ? '' : 'disabled'}
          class="kt-btn kt-btn-cream px-2.5 text-[11px] whitespace-nowrap hidden sm:inline-flex"
        >
          <span>${rank < 3 ? '🔒' : '↔️'}</span>
          <span>${t('dock.expand8', { cost: formatYen(EXPAND_8_COST) })}</span>
        </button>
      `;
    } else if (showExpand10) {
      const canExpand10 = rank >= 4 && money >= EXPAND_10_COST;
      html += `
        <button
          type="button"
          data-action="expand-plot"
          data-width="10"
          data-testid="btn-expand-10"
          ${canExpand10 ? '' : 'disabled'}
          class="kt-btn kt-btn-cream px-2.5 text-[11px] whitespace-nowrap hidden sm:inline-flex"
        >
          <span>${rank < 4 ? '🔒' : '↔️'}</span>
          <span>${t('dock.expand10', { cost: formatYen(EXPAND_10_COST) })}</span>
        </button>
      `;
    }

    this.elFloorStrip.innerHTML = html;

    this.elFloorStrip.querySelector('[data-action="build-floor"]')?.addEventListener('click', (ev) => {
      const floor = Number((ev.currentTarget as HTMLElement).dataset.floor ?? '1');
      this.callbacks.onBuildFloor(floor);
    });
    this.elFloorStrip.querySelector('[data-action="build-b1"]')?.addEventListener('click', () => {
      this.callbacks.onBuildFloor(-1);
    });
    this.elFloorStrip.querySelector('[data-action="expand-plot"]')?.addEventListener('click', (ev) => {
      const w = Number((ev.currentTarget as HTMLElement).dataset.width ?? '8') as 8 | 10;
      this.callbacks.onExpandPlot(w);
    });
  }

  private renderCategoryStrip(): void {
    const cats: CategoryFilter[] = [
      'all',
      'infrastructure',
      'commercial',
      'residential',
      'office',
      'utility',
      'rooftop',
    ];

    this.elCategoryStrip.innerHTML = cats
      .map((cat) => {
        const active = this.activeCategory === cat;
        const key = `dock.cat.${cat}` as const;
        return `
          <button
            type="button"
            data-cat="${cat}"
            class="kt-touch px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap border transition cursor-pointer ${
              active
                ? 'bg-sky-500 text-white border-sky-700 shadow-sm'
                : 'bg-white/80 text-slate-700 border-amber-200 hover:bg-amber-50'
            }"
          >${t(key)}</button>
        `;
      })
      .join('');

    this.elCategoryStrip.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeCategory = btn.dataset.cat as CategoryFilter;
        this.renderCategoryStrip();
        this.renderRoomStrip();
      });
    });
  }

  private renderRoomStrip(): void {
    const snap = this.snapshot;
    const rank = snap ? getStarUnlockRank(snap.starRating) : 1;
    const money = snap?.money ?? 0;
    const powerAvail = snap ? snap.powerCapacity - snap.powerUsed : 10;

    const filtered = ROOM_ORDER.filter((type) => {
      if (this.activeCategory === 'all') return true;
      return ROOM_CATALOG[type].category === this.activeCategory;
    });

    this.elRoomStrip.innerHTML = filtered
      .map((type) => {
        const def = ROOM_CATALOG[type];
        const unlocked = rank >= def.unlockStar;
        const hasPower = def.powerProvided > 0 || def.powerCost <= powerAvail;
        const canAfford = money >= def.buildCost;
        const isSelected = this.activeTool === type;
        const disabled = !unlocked || !canAfford || !hasPower;

        const powerTag =
          def.powerProvided > 0
            ? `<span class="text-emerald-700">${t('dock.powerGain', { n: def.powerProvided })}</span>`
            : `<span class="${hasPower ? 'text-amber-700' : 'text-red-600'}">${t('dock.powerCost', {
                n: def.powerCost,
              })}</span>`;

        return `
          <button
            type="button"
            data-room-type="${type}"
            data-testid="dock-room-${type}"
            ${disabled ? 'disabled' : ''}
            class="kt-touch shrink-0 min-w-[104px] max-w-[132px] px-2.5 py-1.5 rounded-2xl border-2 text-left transition flex flex-col justify-between gap-0.5 cursor-pointer ${
              isSelected
                ? 'bg-amber-300 border-amber-700 ring-2 ring-sky-500'
                : unlocked
                  ? 'bg-white hover:bg-amber-50 border-amber-300/80'
                  : 'bg-slate-100/90 border-slate-300 opacity-70'
            }"
          >
            <div class="flex items-center justify-between gap-1 w-full">
              <span class="text-base leading-none">${ROOM_ICONS[type]}</span>
              ${
                unlocked
                  ? `<span class="text-[10px] font-extrabold text-slate-500">${t('dock.slots', { n: def.widthSlots })}</span>`
                  : `<span class="text-[10px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">🔒 ★${def.unlockStar}</span>`
              }
            </div>
            <div class="text-[11px] font-black text-slate-900 truncate w-full">${localize(def.name)}</div>
            <div class="flex items-center justify-between gap-1 text-[10px] font-extrabold w-full">
              <span class="${canAfford ? 'text-emerald-800' : 'text-red-600'}">${formatYen(def.buildCost)}</span>
              ${powerTag}
            </div>
          </button>
        `;
      })
      .join('');

    this.elRoomStrip.querySelectorAll<HTMLButtonElement>('[data-room-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.roomType as RoomType;
        const nextTool = this.activeTool === type ? null : type;
        this.setActiveTool(nextTool);
        this.callbacks.onSelectRoomTool(nextTool);
      });
    });
  }
}
