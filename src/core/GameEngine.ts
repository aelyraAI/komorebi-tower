import {
  B1_BUILD_COST,
  CITY_GRANT_AMOUNT,
  CITY_GRANT_COOLDOWN_DAYS,
  DAY_START_MINUTE,
  EXPAND_10_COST,
  EXPAND_8_COST,
  FLOOR_BUILD_COST,
  INITIAL_MILESTONES,
  INITIAL_MONEY,
  MISSIONS_CATALOG,
  ROOM_CATALOG,
  TENANT_CANDIDATES,
} from './catalog';
import { ChibiAgentSystem, getChibiProfileById } from './ChibiAgentSystem';
import { DayCycleEconomy } from './DayCycleEconomy';
import { ElevatorSystem } from './ElevatorSystem';
import { TowerGrid } from './TowerGrid';
import type {
  ActionResult,
  AlmanacEntry,
  ChatterEntry,
  DailySummary,
  EngineSnapshot,
  FacadeSkinId,
  FxEvent,
  GamePhase,
  MilestoneState,
  MiniEvent,
  MissionItem,
  RoomInstance,
  RoomType,
  SavePayloadV1,
  WeatherType,
} from './types';

export class GameEngine {
  private grid = new TowerGrid();
  private elevator = new ElevatorSystem();
  private chibis = new ChibiAgentSystem();
  private economy = new DayCycleEconomy();

  private districtId = 'komorebi_main';
  private day = 1;
  private minuteOfDay = DAY_START_MINUTE;
  private phase: GamePhase = 'morning';
  private weather: WeatherType = 'sunny';
  private speed: 0 | 1 | 2 = 1;
  private money = INITIAL_MONEY;
  private starRating = 1.0;

  private activeFacadeSkin: FacadeSkinId = 'cozy_brick';
  private unlockedSkins: FacadeSkinId[] = ['cozy_brick'];
  private autoRentEnabled = false;
  private cityGrantLastDay = -999;

  private almanac: Map<string, AlmanacEntry> = new Map();
  private milestones: MilestoneState[] = INITIAL_MILESTONES.map((m) => ({
    ...m,
    title: { ...m.title },
  }));
  private claimedMissions = new Set<string>();
  private chatterFeed: ChatterEntry[] = [];
  private activeMiniEvent: MiniEvent | null = null;
  private pendingDailySummary: DailySummary | null = null;
  private fxEvents: FxEvent[] = [];
  private pendingUiFx: FxEvent[] = [];

  private instantSalesToday = 0;
  private redQueueCountToday = 0;
  private visitorSpawnTimerSec = 0;
  private miniEventSeq = 1;
  private fxSeq = 1;

  constructor() {
    this.startNewGame();
  }

  startNewGame(districtId = 'komorebi_main'): void {
    this.grid = new TowerGrid();
    this.elevator = new ElevatorSystem(this.grid);
    this.chibis = new ChibiAgentSystem();
    this.districtId = districtId;
    this.day = 1;
    this.minuteOfDay = DAY_START_MINUTE;
    this.phase = 'morning';
    this.weather = 'sunny';
    this.speed = 1;
    this.money = INITIAL_MONEY;
    this.starRating = 1.0;
    this.activeFacadeSkin = 'cozy_brick';
    this.unlockedSkins = ['cozy_brick'];
    this.autoRentEnabled = false;
    this.cityGrantLastDay = -999;
    this.almanac.clear();
    this.milestones = INITIAL_MILESTONES.map((m) => ({
      ...m,
      title: { ...m.title },
    }));
    this.claimedMissions.clear();
    this.chatterFeed = [];
    this.activeMiniEvent = null;
    this.pendingDailySummary = null;
    this.fxEvents = [];
    this.pendingUiFx = [];
    this.instantSalesToday = 0;
    this.redQueueCountToday = 0;
    this.visitorSpawnTimerSec = 0;
  }

  loadSnapshot(save: SavePayloadV1): void {
    this.districtId = save.districtId || 'komorebi_main';
    this.day = save.day;
    this.minuteOfDay = save.minuteOfDay;
    this.phase = this.economy.getPhaseForMinute(this.minuteOfDay);
    this.weather = save.weather;
    this.money = save.money;
    this.starRating = save.starRating;
    this.activeFacadeSkin = save.activeFacadeSkin;
    this.unlockedSkins = [...save.unlockedSkins];
    this.autoRentEnabled = save.autoRentEnabled;
    this.cityGrantLastDay = save.cityGrantLastDay;

    this.grid = new TowerGrid();
    this.grid.restoreState(save.plotWidth, save.floors, save.rooms);
    this.elevator = new ElevatorSystem(this.grid);
    this.chibis.reset();
    this.chibis.syncTenants(this.grid);

    this.almanac.clear();
    for (const entry of save.almanac) {
      this.almanac.set(entry.profileId, { ...entry, bio: { ...entry.bio } });
    }
    this.milestones = save.milestones.map((m) => ({ ...m, title: { ...m.title } }));
    this.claimedMissions = new Set(save.claimedMissions ?? []);
    this.pendingDailySummary = null;
    this.activeMiniEvent = null;
    this.fxEvents = [];
    this.pendingUiFx = [];
    this.instantSalesToday = 0;
    this.redQueueCountToday = 0;
  }

  exportSave(): SavePayloadV1 {
    return {
      schemaVersion: 1,
      districtId: this.districtId,
      day: this.day,
      minuteOfDay: this.minuteOfDay,
      money: this.money,
      starRating: this.starRating,
      weather: this.weather,
      activeFacadeSkin: this.activeFacadeSkin,
      unlockedSkins: [...this.unlockedSkins],
      autoRentEnabled: this.autoRentEnabled,
      cityGrantLastDay: this.cityGrantLastDay,
      plotWidth: this.grid.getPlotWidth(),
      floors: this.grid.getFloors(),
      rooms: this.grid.getRooms(),
      elevators: this.elevator.getShafts(),
      almanac: Array.from(this.almanac.values()).map((a) => ({ ...a, bio: { ...a.bio } })),
      milestones: this.milestones.map((m) => ({ ...m, title: { ...m.title } })),
      claimedMissions: Array.from(this.claimedMissions),
    };
  }

  setSpeed(speed: 0 | 1 | 2): void {
    this.speed = speed;
  }

  setAutoRent(enabled: boolean): void {
    this.autoRentEnabled = enabled;
  }

  buildFloor(floorIndex: number): ActionResult {
    const cost = floorIndex === -1 ? B1_BUILD_COST : FLOOR_BUILD_COST;
    if (this.money < cost) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
    }
    const res = this.grid.buildFloor(floorIndex, this.starRating);
    if (!res.ok) return res;

    const crewStats = this.grid.getCrewStats();
    this.money -= cost;
    this.chibis.dispatchConstructionCrew({
      floor: floorIndex,
      startSlot: 0,
      widthSlots: this.grid.getPlotWidth(),
      roomId: null,
      durationSec: Math.min(2.8, crewStats.buildDurationSec),
      kind: 'build_floor',
      maxWorkers: crewStats.maxWorkers,
    });
    this.pendingUiFx.push({
      id: `fx_${this.fxSeq++}`,
      type: 'scaffolding',
      floor: floorIndex,
      slotX: this.grid.getPlotWidth() * 0.5,
      text: floorIndex === -1 ? 'B1' : `${floorIndex}F`,
    });
    this.checkMilestones();
    return { ok: true };
  }

  expandPlot(newWidth: 8 | 10): ActionResult {
    const cost = newWidth === 8 ? EXPAND_8_COST : EXPAND_10_COST;
    if (this.money < cost) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
    }
    const res = this.grid.expandPlot(newWidth, this.starRating);
    if (!res.ok) return res;
    this.money -= cost;
    return { ok: true };
  }

  placeRoom(
    floorIndex: number,
    startSlot: number,
    type: RoomType,
  ): ActionResult<{ room: RoomInstance }> {
    const def = ROOM_CATALOG[type];
    if (this.money < def.buildCost) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
    }
    const res = this.grid.placeRoom(floorIndex, startSlot, type, this.starRating);
    if (!res.ok || !res.data) return res;

    this.money -= def.buildCost;
    const room = res.data.room;
    this.elevator.syncFromGrid(this.grid);

    if (this.autoRentEnabled && def.requiresTenant) {
      const candidate = TENANT_CANDIDATES.find((c) => c.roomTypes.includes(type));
      if (candidate) {
        this.rentRoomToCandidate(room.id, candidate.id);
      }
    }

    const crewStats = this.grid.getCrewStats();
    this.chibis.dispatchConstructionCrew({
      floor: floorIndex,
      startSlot,
      widthSlots: def.widthSlots,
      roomId: room.id,
      durationSec: room.scaffoldTimerSec ?? crewStats.buildDurationSec,
      kind: 'build_room',
      maxWorkers: crewStats.maxWorkers,
    });

    this.pendingUiFx.push({
      id: `fx_${this.fxSeq++}`,
      type: 'scaffolding',
      floor: floorIndex,
      slotX: startSlot + def.widthSlots * 0.5,
    });
    this.refreshStarRating();
    this.checkMilestones();
    return { ok: true, data: { room: this.grid.getRoomById(room.id) ?? room } };
  }

  upgradeRoom(roomId: string): ActionResult<{ room: RoomInstance }> {
    const existing = this.grid.getRoomById(roomId);
    if (!existing) return { ok: false, reason: 'ROOM_NOT_FOUND' };
    if (existing.level >= 5) return { ok: false, reason: 'MAX_LEVEL' };

    const nextLevel = ROOM_CATALOG[existing.type].levels[existing.level as 1 | 2 | 3 | 4];
    const nextCost = nextLevel.upgradeCost;
    if (this.money < nextCost) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
    }

    const res = this.grid.upgradeRoom(roomId);
    if (!res.ok) return res;

    this.money -= nextCost;
    this.elevator.syncFromGrid(this.grid);
    const updatedRoom = this.grid.getRoomById(roomId);
    if (updatedRoom) {
      this.pendingUiFx.push({
        id: `fx_${this.fxSeq++}`,
        type: 'confetti',
        floor: updatedRoom.floor,
        slotX: updatedRoom.startSlot + updatedRoom.widthSlots * 0.5,
        text: `Lv.${updatedRoom.level} ★`,
      });
    }
    this.refreshStarRating();
    return res;
  }

  repairRoom(roomId: string): ActionResult<{ reward: number }> {
    const room = this.grid.getRoomById(roomId);
    if (!room) return { ok: false, reason: 'ROOM_NOT_FOUND' };
    if (this.activeMiniEvent && this.activeMiniEvent.targetRoomId === roomId) {
      const reward = this.activeMiniEvent.rewardMoney;
      const res = this.resolveMiniEvent(this.activeMiniEvent.id);
      if (!res.ok) return res;
      return { ok: true, data: { reward } };
    }
    if (!room.incidentActive) {
      return { ok: false, reason: 'NO_INCIDENT' };
    }
    this.grid.setIncident(roomId, false);
    const reward = 250;
    this.money += reward;
    this.chibis.dispatchConstructionCrew({
      floor: room.floor,
      startSlot: room.startSlot,
      widthSlots: room.widthSlots,
      roomId: room.id,
      durationSec: 2.2,
      kind: 'repair',
    });
    this.pendingUiFx.push({
      id: `fx_${this.fxSeq++}`,
      type: 'confetti',
      floor: room.floor,
      slotX: room.startSlot + room.widthSlots * 0.5,
      value: reward,
      text: `🔧 +¥${reward}`,
    });
    this.refreshStarRating();
    return { ok: true, data: { reward } };
  }

  demolishRoom(roomId: string): ActionResult<{ refund: number }> {
    const res = this.grid.demolishRoom(roomId);
    if (!res.ok || !res.data) return res;
    this.money += res.data.refund;
    this.elevator.syncFromGrid(this.grid);
    this.chibis.syncTenants(this.grid);
    this.refreshStarRating();
    return res;
  }

  rentRoomToCandidate(roomId: string, candidateId: string): ActionResult {
    const room = this.grid.getRoomById(roomId);
    if (!room) return { ok: false, reason: 'ROOM_NOT_FOUND' };
    const def = ROOM_CATALOG[room.type];
    if (!def.requiresTenant) return { ok: false, reason: 'ROOM_NOT_RENTABLE' };

    const candidate = TENANT_CANDIDATES.find((c) => c.id === candidateId);
    if (!candidate) return { ok: false, reason: 'CANDIDATE_NOT_FOUND' };
    if (!candidate.roomTypes.includes(room.type)) {
      return { ok: false, reason: 'INCOMPATIBLE_TENANT' };
    }

    this.grid.setTenant(roomId, candidateId);
    this.chibis.syncTenants(this.grid);
    this.recordAlmanacVisit(candidateId);
    this.unlockMilestone('ms_first_tenant');
    this.refreshStarRating();
    return { ok: true };
  }

  triggerMiniEvent(type: MiniEvent['type']): MiniEvent | null {
    const rooms = this.grid.getRooms();
    let targetRoom: RoomInstance | undefined;
    if (type === 'coffee_jam') {
      targetRoom = rooms.find((r) => r.type === 'cafe' || r.type === 'minimarket');
    } else if (type === 'elevator_service') {
      targetRoom = rooms.find((r) => r.type === 'elevator' || r.type === 'express_elevator');
    } else if (type === 'pipe_leak') {
      targetRoom = rooms.find((r) => r.type === 'apartment' || r.type === 'penthouse' || r.type === 'office' || r.type === 'utility_b1');
    } else if (type === 'power_surge') {
      targetRoom = rooms.find((r) => r.type === 'utility_b1' || r.type === 'arcade' || r.type === 'rooftop_solar' || r.type === 'office');
    } else {
      targetRoom = rooms.find((r) => r.type === 'cafe' || r.type === 'restaurant' || r.type === 'lobby');
    }
    if (!targetRoom) return null;

    if (type === 'coffee_jam' || type === 'elevator_service' || type === 'pipe_leak' || type === 'power_surge') {
      this.grid.setIncident(targetRoom.id, true);
    }

    const COPY: Record<MiniEvent['type'], { title: { id: string; en: string }; desc: { id: string; en: string }; reward: number }> = {
      coffee_jam: {
        title: { id: 'Mesin Kopi Macet!', en: 'Espresso Machine Jam!' },
        desc: { id: 'Ketuk ruangan untuk memperbaiki mesin dan dapat tip.', en: 'Tap room to repair and earn a service tip.' },
        reward: 350,
      },
      elevator_service: {
        title: { id: 'Servis Cepat Lift!', en: 'Quick Elevator Tune-up!' },
        desc: { id: 'Ketuk poros lift untuk servis kilat.', en: 'Tap elevator shaft for a quick tune-up.' },
        reward: 350,
      },
      pipe_leak: {
        title: { id: 'Kebocoran Pipa!', en: 'Burst Pipe Leak!' },
        desc: { id: 'Segera ketuk ruangan bocor agar sewa tetap 100%!', en: 'Tap leaking room to restore full rent & claim bonus!' },
        reward: 420,
      },
      power_surge: {
        title: { id: 'Lonjakan Listrik!', en: 'Power Grid Surge!' },
        desc: { id: 'Stabilkan panel daya ruangan untuk bonus efisiensi.', en: 'Stabilize the room breaker for a grid bonus.' },
        reward: 460,
      },
      vip_vlogger: {
        title: { id: 'Kunjungan Food Vlogger VIP!', en: 'VIP Food Vlogger Visit!' },
        desc: { id: 'Jaga layanan lancar untuk bonus popularitas!', en: 'Keep service smooth for a fame bonus!' },
        reward: 800,
      },
    };

    const spec = COPY[type];
    const ev: MiniEvent = {
      id: `ev_${this.miniEventSeq++}`,
      type,
      title: spec.title,
      description: spec.desc,
      targetRoomId: targetRoom.id,
      rewardMoney: spec.reward,
      rewardStar: 0.1,
      expiresMinuteOfDay: Math.min(1440, this.minuteOfDay + 240),
      resolved: false,
    };

    this.activeMiniEvent = ev;
    return { ...ev, title: { ...ev.title }, description: { ...ev.description } };
  }

  resolveMiniEvent(eventId: string): ActionResult {
    if (!this.activeMiniEvent || this.activeMiniEvent.id !== eventId) {
      return { ok: false, reason: 'EVENT_NOT_FOUND' };
    }
    const targetRoom = this.activeMiniEvent.targetRoomId
      ? this.grid.getRoomById(this.activeMiniEvent.targetRoomId)
      : undefined;
    if (this.activeMiniEvent.targetRoomId) {
      this.grid.setIncident(this.activeMiniEvent.targetRoomId, false);
    }
    if (targetRoom) {
      this.chibis.dispatchConstructionCrew({
        floor: targetRoom.floor,
        startSlot: targetRoom.startSlot,
        widthSlots: targetRoom.widthSlots,
        roomId: targetRoom.id,
        durationSec: 2.2,
        kind: 'repair',
      });
    }
    this.money += this.activeMiniEvent.rewardMoney;
    this.starRating = Math.min(5, Math.round((this.starRating + this.activeMiniEvent.rewardStar) * 10) / 10);
    this.pendingUiFx.push({
      id: `fx_${this.fxSeq++}`,
      type: 'confetti',
      floor: targetRoom?.floor ?? 1,
      slotX: targetRoom ? targetRoom.startSlot + targetRoom.widthSlots * 0.5 : 2,
      value: this.activeMiniEvent.rewardMoney,
      text: `+¥${this.activeMiniEvent.rewardMoney}`,
    });
    this.activeMiniEvent = null;
    this.checkMilestones();
    return { ok: true };
  }

  applyRewardedBonusOnSummary(): ActionResult {
    if (!this.pendingDailySummary) {
      return { ok: false, reason: 'NO_PENDING_SUMMARY' };
    }
    if (this.pendingDailySummary.rewardedApplied) {
      return { ok: false, reason: 'ALREADY_APPLIED' };
    }
    const bonus = Math.max(250, this.pendingDailySummary.rentIncome);
    this.money += bonus;
    this.pendingDailySummary = {
      ...this.pendingDailySummary,
      newMoney: this.money,
      rewardedApplied: true,
    };
    return { ok: true };
  }

  claimCityGrant(): ActionResult {
    const canCooldown =
      this.cityGrantLastDay <= 0 || this.day - this.cityGrantLastDay >= CITY_GRANT_COOLDOWN_DAYS;
    if (this.money >= 0 || !canCooldown) {
      return { ok: false, reason: 'GRANT_UNAVAILABLE' };
    }
    this.money += CITY_GRANT_AMOUNT;
    this.cityGrantLastDay = this.day;
    if (this.pendingDailySummary) {
      this.pendingDailySummary = {
        ...this.pendingDailySummary,
        newMoney: this.money,
        cityGrantAvailable: false,
      };
    }
    return { ok: true };
  }

  continueNextDay(): void {
    this.pendingDailySummary = null;
    this.day += 1;
    this.minuteOfDay = DAY_START_MINUTE;
    this.phase = 'morning';
    this.weather = this.economy.rollWeather(this.day);
    this.instantSalesToday = 0;
    this.redQueueCountToday = 0;

    if (this.day >= 2 && !this.activeMiniEvent) {
      const pool: MiniEvent['type'][] = ['coffee_jam', 'pipe_leak', 'vip_vlogger', 'power_surge', 'elevator_service'];
      const chosen = pool[(this.day - 2) % pool.length];
      this.triggerMiniEvent(chosen);
    }
  }

  setFacadeSkin(skinId: FacadeSkinId): ActionResult {
    if (!this.unlockedSkins.includes(skinId)) {
      return { ok: false, reason: 'SKIN_LOCKED' };
    }
    this.activeFacadeSkin = skinId;
    return { ok: true };
  }

  startPrestigeDistrict(districtId: string): ActionResult {
    if (this.starRating < 5) {
      return { ok: false, reason: 'REQUIRES_STAR_5' };
    }
    const preservedAlmanac = new Map(this.almanac);
    const preservedSkins = [...this.unlockedSkins];
    const preservedSkin = this.activeFacadeSkin;
    const preservedMilestones = this.milestones.map((m) => ({
      ...m,
      title: { ...m.title },
    }));

    this.startNewGame(districtId);
    this.money = INITIAL_MONEY + 15000; // Prestige founder bonus
    this.almanac = preservedAlmanac;
    this.unlockedSkins = preservedSkins;
    this.activeFacadeSkin = preservedSkin;
    this.milestones = preservedMilestones;
    return { ok: true };
  }

  tick(dtSec: number): EngineSnapshot {
    this.fxEvents = this.pendingUiFx.splice(0, this.pendingUiFx.length);
    if (dtSec <= 0 || this.speed === 0 || this.pendingDailySummary !== null) {
      return this.getSnapshot();
    }

    const simDt = dtSec * this.speed;
    this.grid.clearScaffolding(simDt);
    const clock = this.economy.advanceClock(dtSec, this.speed, this.minuteOfDay);
    this.minuteOfDay = clock.minuteOfDay;
    this.phase = clock.phase;

    // Periodic street visitor spawning
    this.visitorSpawnTimerSec += simDt;
    if (this.visitorSpawnTimerSec >= 2.2) {
      this.visitorSpawnTimerSec = 0;
      const spawned = this.chibis.spawnStreetVisitor(this.grid, this.phase, this.weather);
      if (spawned) {
        this.recordAlmanacVisit(spawned.profileId);
      }
    }

    const stepRes = this.chibis.step(
      simDt,
      this.grid,
      this.elevator,
      this.phase,
      this.weather,
      this.day,
      this.minuteOfDay,
    );

    if (stepRes.instantIncome > 0) {
      this.money += stepRes.instantIncome;
      this.instantSalesToday += stepRes.instantIncome;
    }
    for (const profileId of stepRes.almanacMet) {
      this.recordAlmanacVisit(profileId);
    }
    if (stepRes.chatter.length > 0) {
      this.chatterFeed = [...stepRes.chatter, ...this.chatterFeed].slice(0, 20);
    }
    if (stepRes.fxEvents.length > 0) {
      this.fxEvents.push(...stepRes.fxEvents);
    }

    // Track red queues across all elevator shafts
    for (const shaft of this.elevator.getShafts()) {
      for (const floorKey of Object.keys(shaft.queueByFloor)) {
        const floor = Number(floorKey);
        if (this.elevator.getQueueStatusForFloor(shaft.id, floor) === 'red') {
          this.redQueueCountToday++;
        }
      }
    }

    if (this.activeMiniEvent && this.minuteOfDay >= this.activeMiniEvent.expiresMinuteOfDay) {
      if (this.activeMiniEvent.targetRoomId) {
        this.grid.setIncident(this.activeMiniEvent.targetRoomId, false);
      }
      this.activeMiniEvent = null;
    }

    if (clock.dayEnded) {
      if (this.grid.getMaxTowerFloor() >= 2 && this.redQueueCountToday === 0) {
        this.unlockMilestone('ms_zero_red_queue');
      }
      const agents = this.chibis.getAgents();
      const avgMood =
        agents.length > 0
          ? agents.reduce((sum, a) => sum + a.mood, 0) / agents.length
          : 80;

      const summary = this.economy.closeDay({
        day: this.day,
        currentMoney: this.money,
        grid: this.grid,
        instantSalesIncome: this.instantSalesToday,
        avgMood,
        redQueueCount: this.redQueueCountToday,
        cityGrantLastDay: this.cityGrantLastDay,
        population: this.getPopulation(),
        currentStarRating: this.starRating,
      });

      this.money = summary.newMoney;
      this.starRating = summary.starRating;
      this.pendingDailySummary = summary;
      this.checkMilestones();
    }

    return this.getSnapshot();
  }

  claimMission(missionId: string): ActionResult<{ reward: number }> {
    if (this.claimedMissions.has(missionId)) {
      return { ok: false, reason: 'ALREADY_CLAIMED' };
    }
    const items = this.computeMissions();
    const target = items.find((m) => m.id === missionId);
    if (!target || !target.completed) {
      return { ok: false, reason: 'MISSION_NOT_READY' };
    }
    this.claimedMissions.add(missionId);
    this.money += target.rewardMoney;
    this.pendingUiFx.push({
      id: `fx_${this.fxSeq++}`,
      type: 'confetti',
      floor: Math.max(1, this.grid.getMaxTowerFloor()),
      slotX: this.grid.getPlotWidth() * 0.5,
      value: target.rewardMoney,
      text: `+¥${target.rewardMoney}`,
    });
    return { ok: true, data: { reward: target.rewardMoney } };
  }

  private computeMissions(): MissionItem[] {
    const rooms = this.grid.getRooms();
    const maxFloor = this.grid.getMaxTowerFloor();

    const progressMap: Record<string, number> = {
      q_lobby: rooms.some((r) => r.type === 'lobby') ? 1 : 0,
      q_elevator: rooms.some((r) => r.type === 'elevator' || r.type === 'express_elevator') ? 1 : 0,
      q_cafe: rooms.some((r) => r.type === 'cafe') ? 1 : 0,
      q_crew_room: rooms.some((r) => r.type === 'crew_room') ? 1 : 0,
      q_rent_1: rooms.some((r) => ROOM_CATALOG[r.type].requiresTenant && r.tenantId !== null) ? 1 : 0,
      q_floor_3: Math.min(3, maxFloor),
      q_utility_b1: rooms.some((r) => r.type === 'utility_b1') ? 1 : 0,
      q_upgrade_2: rooms.some((r) => r.level >= 2) ? 1 : 0,
      q_rooftop: rooms.some((r) => ROOM_CATALOG[r.type].category === 'rooftop') ? 1 : 0,
      q_upgrade_4: rooms.some((r) => r.level >= 4) ? 1 : 0,
      q_star_5: Math.floor(this.starRating),
    };

    const pending: MissionItem[] = [];
    for (const def of MISSIONS_CATALOG) {
      if (this.claimedMissions.has(def.id)) continue;
      const progress = progressMap[def.id] ?? 0;
      pending.push({
        id: def.id,
        title: { ...def.title },
        progress: Math.min(def.target, progress),
        target: def.target,
        rewardMoney: def.rewardMoney,
        completed: progress >= def.target,
        claimed: false,
      });
      if (pending.length >= 3) break;
    }
    return pending;
  }

  getSnapshot(): EngineSnapshot {
    const power = this.grid.getPowerStats();
    const crewStats = this.grid.getCrewStats();
    const canCooldown =
      this.cityGrantLastDay <= 0 || this.day - this.cityGrantLastDay >= CITY_GRANT_COOLDOWN_DAYS;

    return {
      day: this.day,
      minuteOfDay: this.minuteOfDay,
      phase: this.phase,
      weather: this.weather,
      speed: this.speed,
      money: this.money,
      starRating: this.starRating,
      population: this.getPopulation(),
      crewCapacity: crewStats.maxWorkers,
      powerUsed: power.used,
      powerCapacity: power.capacity,
      plotWidth: this.grid.getPlotWidth(),
      floors: this.grid.getFloors(),
      rooms: this.grid.getRooms(),
      elevators: this.elevator.getShafts(),
      chibis: this.chibis.getAgents(),
      chatterFeed: this.chatterFeed.map((c) => ({ ...c, text: { ...c.text } })),
      activeMiniEvent: this.activeMiniEvent
        ? {
            ...this.activeMiniEvent,
            title: { ...this.activeMiniEvent.title },
            description: { ...this.activeMiniEvent.description },
          }
        : null,
      pendingDailySummary: this.pendingDailySummary ? { ...this.pendingDailySummary } : null,
      unlockedSkins: [...this.unlockedSkins],
      activeFacadeSkin: this.activeFacadeSkin,
      almanac: Array.from(this.almanac.values()).map((a) => ({ ...a, bio: { ...a.bio } })),
      milestones: this.milestones.map((m) => ({ ...m, title: { ...m.title } })),
      missions: this.computeMissions(),
      cityGrantAvailable: this.money < 0 && canCooldown,
      synergy: this.grid.computeSynergyBonus(),
      fxEvents: this.fxEvents.map((f) => ({ ...f })),
    };
  }

  private getPopulation(): number {
    let pop = 0;
    for (const room of this.grid.getRooms()) {
      const def = ROOM_CATALOG[room.type];
      if (def.requiresTenant && room.tenantId) {
        pop += def.levels[room.level - 1].capacity;
      }
    }
    return pop;
  }

  private refreshStarRating(): void {
    const agents = this.chibis.getAgents();
    const avgMood =
      agents.length > 0 ? agents.reduce((s, a) => s + a.mood, 0) / agents.length : 80;
    const synergy = this.grid.computeSynergyBonus();
    this.starRating = this.economy.computeStarRating(
      this.grid,
      this.getPopulation(),
      avgMood,
      synergy.starBonus,
      this.starRating,
    );
  }

  private checkMilestones(): void {
    if (this.day <= 7 && this.grid.getMaxTowerFloor() >= 5) {
      this.unlockMilestone('ms_5_floors_day_7');
    }
    if (this.starRating >= 5) {
      this.unlockMilestone('ms_star_5');
    }
  }

  private unlockMilestone(id: string): void {
    const ms = this.milestones.find((m) => m.id === id);
    if (!ms || ms.unlocked) return;
    ms.unlocked = true;
    ms.unlockedAtDay = this.day;
    if (ms.rewardSkinId && !this.unlockedSkins.includes(ms.rewardSkinId)) {
      this.unlockedSkins.push(ms.rewardSkinId);
    }
  }

  private recordAlmanacVisit(profileId: string): void {
    const profile = getChibiProfileById(profileId);
    if (!profile) return;
    const existing = this.almanac.get(profileId);
    if (existing) {
      existing.visits += 1;
      existing.familiarity =
        existing.visits >= 6 ? 'bestie' : existing.visits >= 3 ? 'regular' : 'new';
      return;
    }
    this.almanac.set(profileId, {
      profileId: profile.id,
      name: profile.name,
      role: profile.role,
      isVip: Boolean(profile.isVip),
      visits: 1,
      familiarity: 'new',
      unlockedAtDay: this.day,
      bio: { ...profile.bio },
      hairColor: profile.hairColor,
      outfitColor: profile.outfitColor,
    });
  }
}
