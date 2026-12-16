import { ROOM_CATALOG } from '@core/catalog';
import type { EngineSnapshot, GamePhase, MiniEvent, MissionItem, WeatherType } from '@core/types';
import { formatClock, formatYen, localize, onLangChange, t } from './i18n';

export interface HudBarCallbacks {
  onSetSpeed: (speed: 0 | 1 | 2) => void;
  onCameraFloor: (target: '1f' | 'top') => void;
  onToggleChatter: () => void;
  onOpenMyRooms: () => void;
  onClaimMission: (missionId: string) => void;
  onOpenAlmanac: () => void;
  onOpenPostcard: () => void;
  onOpenSettings: () => void;
  onOpenPrestige: () => void;
  onResolveMiniEvent: (eventId: string) => void;
}

const PHASE_ICON: Record<GamePhase, string> = {
  morning: '🌅',
  afternoon: '☀️',
  evening: '🌇',
  night: '🌙',
};

const WEATHER_ICON: Record<WeatherType, string> = {
  sunny: '☀️',
  rainy: '🌧️',
  sakura: '🌸',
};

export class HudBar {
  readonly element: HTMLDivElement;
  private callbacks: HudBarCallbacks;
  private lastSnapshot: EngineSnapshot | null = null;
  private chatterUnread = 0;
  private lastChatterCount = 0;
  private unsubscribeLang: () => void;

  // Cached DOM references to avoid replacing buttons during live ticks
  private elDayText!: HTMLElement;
  private elPhaseWeather!: HTMLElement;
  private elStarText!: HTMLElement;
  private elPopText!: HTMLElement;
  private elPowerPill!: HTMLElement;
  private elPowerText!: HTMLElement;
  private elMoneyText!: HTMLElement;
  private btnSpeed1!: HTMLButtonElement;
  private btnSpeed2!: HTMLButtonElement;
  private btnSpeedPause!: HTMLButtonElement;
  private btnCam1F!: HTMLButtonElement;
  private btnCamTop!: HTMLButtonElement;
  private btnChatter!: HTMLButtonElement;
  private elChatterBadge!: HTMLElement;
  private btnRooms!: HTMLButtonElement;
  private elRoomsBadge!: HTMLElement;
  private elMissionStrip!: HTMLDivElement;
  private lastMissionsKey = '';
  private btnAlmanac!: HTMLButtonElement;
  private btnPostcard!: HTMLButtonElement;
  private btnSettings!: HTMLButtonElement;
  private btnPrestige!: HTMLButtonElement;
  private elMiniEventWrap!: HTMLElement;
  private btnMiniEvent!: HTMLButtonElement;
  private elMiniEventTitle!: HTMLElement;

  constructor(callbacks: HudBarCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className =
      'pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1.5 kt-safe-top';
    this.element.setAttribute('data-testid', 'hud-bar');

    this.buildDom();
    this.bindEvents();
    this.applyLabels();

    this.unsubscribeLang = onLangChange(() => {
      this.applyLabels();
      if (this.lastSnapshot) {
        this.update(this.lastSnapshot);
      }
    });
  }

  show(): void {
    this.element.classList.remove('hidden');
  }

  hide(): void {
    this.element.classList.add('hidden');
  }

  clearChatterUnread(): void {
    this.chatterUnread = 0;
    this.elChatterBadge.classList.add('hidden');
  }

  update(snapshot: EngineSnapshot): void {
    this.lastSnapshot = snapshot;

    // Day & Clock
    const clock = formatClock(snapshot.minuteOfDay);
    this.elDayText.textContent = `${t('hud.day', { day: String(snapshot.day).padStart(2, '0') })} · ${clock}`;

    const phaseLabel = t(`hud.phase.${snapshot.phase}`);
    const weatherLabel = t(`hud.weather.${snapshot.weather}`);
    this.elPhaseWeather.textContent = `${PHASE_ICON[snapshot.phase]} ${phaseLabel} · ${WEATHER_ICON[snapshot.weather]} ${weatherLabel}`;

    // Star, Pop, Power, Money
    this.elStarText.textContent = `★ ${snapshot.starRating.toFixed(1)}`;
    this.elPopText.textContent = `👥 ${snapshot.population}`;
    this.elPowerText.textContent = `⚡ ${snapshot.powerUsed}/${snapshot.powerCapacity}`;

    const powerFull = snapshot.powerUsed >= snapshot.powerCapacity;
    this.elPowerPill.classList.toggle('border-red-400', powerFull);
    this.elPowerPill.classList.toggle('bg-red-50', powerFull);
    this.elPowerPill.classList.toggle('text-red-800', powerFull);

    this.elMoneyText.textContent = formatYen(snapshot.money);
    this.elMoneyText.classList.toggle('text-red-700', snapshot.money < 0);

    // Speed buttons state
    this.setActiveSpeedBtn(this.btnSpeed1, snapshot.speed === 1);
    this.setActiveSpeedBtn(this.btnSpeed2, snapshot.speed === 2);
    this.setActiveSpeedBtn(this.btnSpeedPause, snapshot.speed === 0);

    // Chatter unread counter
    if (snapshot.chatterFeed.length > this.lastChatterCount) {
      this.chatterUnread += snapshot.chatterFeed.length - this.lastChatterCount;
      this.lastChatterCount = snapshot.chatterFeed.length;
    } else if (snapshot.chatterFeed.length < this.lastChatterCount) {
      this.lastChatterCount = snapshot.chatterFeed.length;
      this.chatterUnread = 0;
    }
    if (this.chatterUnread > 0) {
      this.elChatterBadge.textContent = this.chatterUnread > 9 ? '9+' : String(this.chatterUnread);
      this.elChatterBadge.classList.remove('hidden');
    } else {
      this.elChatterBadge.classList.add('hidden');
    }

    // Prestige visibility (highlight at ★5, accessible via badge)
    if (snapshot.starRating >= 5) {
      this.btnPrestige.classList.remove('hidden');
    } else {
      this.btnPrestige.classList.add('hidden');
    }

    // Active mini-event pill & Rooms alert count + Missions strip
    this.renderMiniEvent(snapshot.activeMiniEvent);

    let roomAlerts = 0;
    for (const r of snapshot.rooms) {
      if (r.incidentActive || (ROOM_CATALOG[r.type].requiresTenant && !r.tenantId)) {
        roomAlerts++;
      }
    }
    if (roomAlerts > 0) {
      this.elRoomsBadge.textContent = roomAlerts > 9 ? '9+' : String(roomAlerts);
      this.elRoomsBadge.classList.remove('hidden');
    } else {
      this.elRoomsBadge.classList.add('hidden');
    }
    this.renderMissions(snapshot.missions);
  }

  destroy(): void {
    this.unsubscribeLang();
    this.element.remove();
  }

  private renderMiniEvent(event: MiniEvent | null): void {
    if (!event || event.resolved) {
      this.elMiniEventWrap.classList.add('hidden');
      this.btnMiniEvent.dataset.eventId = '';
      return;
    }
    this.elMiniEventWrap.classList.remove('hidden');
    this.btnMiniEvent.dataset.eventId = event.id;
    this.elMiniEventTitle.textContent = localize(event.title);
  }

  private renderMissions(missions: MissionItem[]): void {
    const key = missions.map((m) => `${m.id}:${m.progress}:${m.completed ? 1 : 0}`).join('|');
    if (key === this.lastMissionsKey) return;
    this.lastMissionsKey = key;

    if (missions.length === 0) {
      this.elMissionStrip.classList.add('hidden');
      this.elMissionStrip.innerHTML = '';
      return;
    }

    this.elMissionStrip.classList.remove('hidden');
    this.elMissionStrip.innerHTML = missions
      .map((m) => {
        if (m.completed) {
          return `
            <button type="button" data-mission-id="${m.id}" data-testid="btn-claim-${m.id}" class="kt-pill rounded-xl px-2.5 py-1 min-h-[30px] border-emerald-500 bg-emerald-50 text-emerald-900 flex items-center gap-1.5 text-[11px] font-black shrink-0 cursor-pointer animate-pulse">
              <span>✓</span>
              <span class="truncate max-w-[140px]">${localize(m.title)}</span>
              <span class="px-1.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px]">${t('missions.claim', {
                reward: formatYen(m.rewardMoney),
              })}</span>
            </button>
          `;
        }
        return `
          <div class="kt-pill rounded-xl px-2.5 py-1 min-h-[30px] flex items-center gap-1.5 text-[11px] font-bold text-slate-800 shrink-0">
            <span class="text-amber-600">🎯</span>
            <span class="truncate max-w-[130px]">${localize(m.title)}</span>
            <span class="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-black">${m.progress}/${m.target}</span>
          </div>
        `;
      })
      .join('');

    this.elMissionStrip.querySelectorAll<HTMLButtonElement>('[data-mission-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.missionId;
        if (id) this.callbacks.onClaimMission(id);
      });
    });
  }

  private setActiveSpeedBtn(btn: HTMLButtonElement, active: boolean): void {
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (active) {
      btn.classList.add('bg-amber-400', 'text-amber-950', 'border-amber-700');
      btn.classList.remove('bg-white/90', 'text-slate-700', 'border-amber-200');
    } else {
      btn.classList.remove('bg-amber-400', 'text-amber-950', 'border-amber-700');
      btn.classList.add('bg-white/90', 'text-slate-700', 'border-amber-200');
    }
  }

  private buildDom(): void {
    this.element.innerHTML = `
      <!-- Landscape-First Top Bar matching 03_gameplay_sideview.jpg -->
      <div class="flex flex-wrap items-start justify-between gap-1.5 w-full">
        <!-- Top-Left Cluster: Day/Clock + Weather + Star/Pop/Power -->
        <div class="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div class="kt-pill rounded-2xl px-3 py-1.5 flex items-center gap-2 min-h-[44px]" data-testid="hud-day">
            <div class="leading-tight">
              <div data-ref="day-text" class="text-xs sm:text-sm font-black text-slate-900 whitespace-nowrap">DAY 01 · 06:00</div>
              <div data-ref="phase-weather" class="text-[10px] sm:text-[11px] font-bold text-slate-600 whitespace-nowrap">🌅 Pagi · ☀️ Cerah</div>
            </div>
          </div>

          <div class="kt-pill rounded-2xl px-2.5 py-1.5 min-h-[44px] flex items-center gap-2 text-xs sm:text-sm font-black whitespace-nowrap">
            <span data-testid="hud-star" data-ref="star-text" class="text-amber-800">★ 1.0</span>
            <span class="text-slate-300">|</span>
            <span data-ref="pop-text" class="text-slate-800 font-extrabold">👥 0</span>
            <span class="text-slate-300">|</span>
            <span data-ref="power-pill" class="px-1.5 py-0.5 rounded-lg border border-transparent text-slate-800 font-extrabold">
              <span data-ref="power-text">⚡ 0/10</span>
            </span>
          </div>

          <button
            type="button"
            data-ref="btn-chatter"
            data-testid="btn-toggle-chatter"
            class="relative kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl"
          >
            <span>💬</span>
            <span class="hidden lg:inline" data-label="chatter">Chatter</span>
            <span data-ref="chatter-badge" class="hidden -top-1 -right-1 absolute min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">0</span>
          </button>

          <div data-ref="mini-event-wrap" class="hidden">
            <button
              type="button"
              data-ref="btn-mini-event"
              data-testid="btn-mini-event"
              class="kt-btn kt-btn-amber px-2.5 text-xs rounded-2xl animate-pulse"
            >
              <span>✨</span>
              <span data-ref="mini-event-title" class="max-w-[120px] sm:max-w-[180px] truncate">Event</span>
            </button>
          </div>
        </div>

        <!-- Top-Right Cluster: Money + Speed + Camera + Utility Icons -->
        <div class="pointer-events-auto flex flex-wrap items-center gap-1 sm:gap-1.5 justify-end">
          <div class="kt-pill rounded-2xl px-3 py-1.5 min-h-[44px] flex items-center text-xs sm:text-sm font-black text-emerald-800 whitespace-nowrap" data-testid="hud-money">
            <span data-ref="money-text">¥ 25,000</span>
          </div>

          <div class="kt-pill rounded-2xl p-0.5 flex items-center gap-0.5" role="group" aria-label="Simulation speed">
            <button type="button" data-ref="speed-1" data-testid="btn-speed-1x" class="kt-touch px-2.5 rounded-xl border text-xs font-black transition cursor-pointer">1x</button>
            <button type="button" data-ref="speed-2" data-testid="btn-speed-2x" class="kt-touch px-2.5 rounded-xl border text-xs font-black transition cursor-pointer">2x</button>
            <button type="button" data-ref="speed-0" data-testid="btn-speed-pause" class="kt-touch px-2.5 rounded-xl border text-xs font-black transition cursor-pointer">⏸</button>
          </div>

          <button type="button" data-ref="btn-cam-1f" data-testid="btn-cam-1f" class="kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl">1F</button>
          <button type="button" data-ref="btn-cam-top" data-testid="btn-cam-top" class="kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl">⬆</button>
          <button type="button" data-ref="btn-rooms" data-testid="btn-open-rooms" class="relative kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl">
            <span>🚪</span>
            <span class="hidden xl:inline" data-label="rooms">Ruangan</span>
            <span data-ref="rooms-badge" class="hidden -top-1 -right-1 absolute min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">0</span>
          </button>
          <button type="button" data-ref="btn-prestige" data-testid="btn-open-prestige" class="hidden kt-btn kt-btn-amber px-2.5 text-xs rounded-2xl">🏙️</button>
          <button type="button" data-ref="btn-almanac" data-testid="btn-open-almanac" class="kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl">
            <span>📖</span>
            <span class="hidden xl:inline" data-label="almanac">Almanac</span>
          </button>
          <button type="button" data-ref="btn-postcard" data-testid="btn-open-postcard" class="kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl">
            <span>📷</span>
            <span class="hidden xl:inline" data-label="postcard">Postcard</span>
          </button>
          <button type="button" data-ref="btn-settings" data-testid="btn-open-settings" class="kt-btn kt-btn-cream px-2.5 text-xs rounded-2xl">
            <span>⚙️</span>
            <span class="hidden xl:inline" data-label="settings">Menu</span>
          </button>
        </div>
      </div>
      <div data-ref="mission-strip" data-testid="mission-strip" class="pointer-events-auto kt-scroll-x hidden flex items-center gap-1.5 w-full pb-0.5"></div>
    `;

    this.elDayText = this.element.querySelector('[data-ref="day-text"]')!;
    this.elPhaseWeather = this.element.querySelector('[data-ref="phase-weather"]')!;
    this.elStarText = this.element.querySelector('[data-ref="star-text"]')!;
    this.elPopText = this.element.querySelector('[data-ref="pop-text"]')!;
    this.elPowerPill = this.element.querySelector('[data-ref="power-pill"]')!;
    this.elPowerText = this.element.querySelector('[data-ref="power-text"]')!;
    this.elMoneyText = this.element.querySelector('[data-ref="money-text"]')!;

    this.btnSpeed1 = this.element.querySelector('[data-ref="speed-1"]')!;
    this.btnSpeed2 = this.element.querySelector('[data-ref="speed-2"]')!;
    this.btnSpeedPause = this.element.querySelector('[data-ref="speed-0"]')!;

    this.btnCam1F = this.element.querySelector('[data-ref="btn-cam-1f"]')!;
    this.btnCamTop = this.element.querySelector('[data-ref="btn-cam-top"]')!;
    this.btnChatter = this.element.querySelector('[data-ref="btn-chatter"]')!;
    this.elChatterBadge = this.element.querySelector('[data-ref="chatter-badge"]')!;
    this.btnRooms = this.element.querySelector('[data-ref="btn-rooms"]')!;
    this.elRoomsBadge = this.element.querySelector('[data-ref="rooms-badge"]')!;
    this.elMissionStrip = this.element.querySelector('[data-ref="mission-strip"]')!;
    this.btnAlmanac = this.element.querySelector('[data-ref="btn-almanac"]')!;
    this.btnPostcard = this.element.querySelector('[data-ref="btn-postcard"]')!;
    this.btnSettings = this.element.querySelector('[data-ref="btn-settings"]')!;
    this.btnPrestige = this.element.querySelector('[data-ref="btn-prestige"]')!;
    this.elMiniEventWrap = this.element.querySelector('[data-ref="mini-event-wrap"]')!;
    this.btnMiniEvent = this.element.querySelector('[data-ref="btn-mini-event"]')!;
    this.elMiniEventTitle = this.element.querySelector('[data-ref="mini-event-title"]')!;
  }

  private bindEvents(): void {
    this.btnSpeed1.addEventListener('click', () => this.callbacks.onSetSpeed(1));
    this.btnSpeed2.addEventListener('click', () => this.callbacks.onSetSpeed(2));
    this.btnSpeedPause.addEventListener('click', () => this.callbacks.onSetSpeed(0));
    this.btnCam1F.addEventListener('click', () => this.callbacks.onCameraFloor('1f'));
    this.btnCamTop.addEventListener('click', () => this.callbacks.onCameraFloor('top'));
    this.btnChatter.addEventListener('click', () => {
      this.clearChatterUnread();
      this.callbacks.onToggleChatter();
    });
    this.btnRooms.addEventListener('click', () => this.callbacks.onOpenMyRooms());
    this.btnAlmanac.addEventListener('click', () => this.callbacks.onOpenAlmanac());
    this.btnPostcard.addEventListener('click', () => this.callbacks.onOpenPostcard());
    this.btnSettings.addEventListener('click', () => this.callbacks.onOpenSettings());
    this.btnPrestige.addEventListener('click', () => this.callbacks.onOpenPrestige());
    this.btnMiniEvent.addEventListener('click', () => {
      const id = this.btnMiniEvent.dataset.eventId;
      if (id) this.callbacks.onResolveMiniEvent(id);
    });
  }

  private applyLabels(): void {
    this.btnCam1F.textContent = t('hud.cam.1f');
    this.btnCamTop.textContent = `⬆ ${t('hud.cam.top')}`;
    this.btnSpeed1.textContent = t('hud.speed.1x');
    this.btnSpeed2.textContent = t('hud.speed.2x');
    this.btnSpeedPause.setAttribute('aria-label', t('hud.speed.pause'));
    this.btnSpeedPause.title = t('hud.speed.pause');

    const chatterLbl = this.btnChatter.querySelector('[data-label="chatter"]');
    if (chatterLbl) chatterLbl.textContent = t('hud.chatter');
    this.btnChatter.title = t('hud.chatter');

    const roomsLbl = this.btnRooms.querySelector('[data-label="rooms"]');
    if (roomsLbl) roomsLbl.textContent = t('hud.rooms');
    this.btnRooms.title = t('hud.rooms');
    this.lastMissionsKey = '';

    const almanacLbl = this.btnAlmanac.querySelector('[data-label="almanac"]');
    if (almanacLbl) almanacLbl.textContent = t('hud.almanac');
    this.btnAlmanac.title = t('hud.almanac');

    const postcardLbl = this.btnPostcard.querySelector('[data-label="postcard"]');
    if (postcardLbl) postcardLbl.textContent = t('hud.postcard');
    this.btnPostcard.title = t('hud.postcard');

    const settingsLbl = this.btnSettings.querySelector('[data-label="settings"]');
    if (settingsLbl) settingsLbl.textContent = t('hud.settings');
    this.btnSettings.title = t('hud.settings');
  }
}
