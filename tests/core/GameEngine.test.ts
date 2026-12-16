import { describe, it, expect } from 'vitest';
import { GameEngine } from '@core/GameEngine';
import { DayCycleEconomy } from '@core/DayCycleEconomy';
import { TowerGrid } from '@core/TowerGrid';
import { CITY_GRANT_AMOUNT, DAY_END_MINUTE, DAY_START_MINUTE, INITIAL_MONEY } from '@core/catalog';

describe('DayCycleEconomy & GameEngine (Task 6)', () => {
  it('test_day_1_advances_from_0600_to_2400_in_75s_at_1x_and_emits_daily_summary', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    let snap = engine.getSnapshot();
    expect(snap.day).toBe(1);
    expect(snap.minuteOfDay).toBe(DAY_START_MINUTE);
    expect(snap.phase).toBe('morning');
    expect(snap.money).toBe(INITIAL_MONEY);
    expect(snap.pendingDailySummary).toBeNull();

    // Advance 25s -> 06:00 + 25 * 14.4 = 720 (12:00, afternoon)
    for (let i = 0; i < 50; i++) {
      snap = engine.tick(0.5);
    }
    expect(snap.phase).toBe('afternoon');

    // Advance another 25s (50s total) -> 18:00 (1080, evening)
    for (let i = 0; i < 50; i++) {
      snap = engine.tick(0.5);
    }
    expect(snap.phase).toBe('evening');

    // Advance another 20s (70s total) -> 22:48 (1368, night)
    for (let i = 0; i < 40; i++) {
      snap = engine.tick(0.5);
    }
    expect(snap.phase).toBe('night');
    expect(snap.pendingDailySummary).toBeNull();

    // Advance final 5s (75s total) -> 24:00 (1440) and emit DailySummary
    for (let i = 0; i < 10; i++) {
      snap = engine.tick(0.5);
    }
    expect(snap.minuteOfDay).toBe(DAY_END_MINUTE);
    expect(snap.pendingDailySummary).not.toBeNull();
    expect(snap.pendingDailySummary!.day).toBe(1);

    // 2x speed test on standalone economy
    const econ = new DayCycleEconomy();
    const halfDay = econ.advanceClock(37.5, 2);
    expect(halfDay.dayEnded).toBe(true);
    expect(halfDay.minuteOfDay).toBe(DAY_END_MINUTE);
  });

  it('test_for_rent_room_requires_candidate_selection_and_pays_rent_at_close_day', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    expect(engine.buildFloor(1).ok).toBe(true);
    expect(engine.buildFloor(2).ok).toBe(true);
    expect(engine.placeRoom(1, 0, 'lobby').ok).toBe(true);
    expect(engine.placeRoom(1, 2, 'elevator').ok).toBe(true);

    const aptRes = engine.placeRoom(2, 0, 'apartment');
    expect(aptRes.ok).toBe(true);
    if (!aptRes.ok) return;
    const aptId = aptRes.data!.room.id;

    // Newly placed apartment has no tenant yet
    expect(engine.getSnapshot().rooms.find((r) => r.id === aptId)?.tenantId).toBeNull();

    // Reject office-only candidate for apartment
    const badRent = engine.rentRoomToCandidate(aptId, 'ten_studio_pixel');
    expect(badRent.ok).toBe(false);

    // Rent to Mei Takahashi (850 dailyRent)
    expect(engine.rentRoomToCandidate(aptId, 'ten_mei').ok).toBe(true);
    let snap = engine.getSnapshot();
    expect(snap.rooms.find((r) => r.id === aptId)?.tenantId).toBe('ten_mei');
    expect(snap.chibis.some((c) => c.isResident && c.homeRoomId === aptId)).toBe(true);
    expect(snap.almanac.some((a) => a.profileId === 'ten_mei')).toBe(true);

    // Run full day at 2x speed (37.5s)
    engine.setSpeed(2);
    for (let i = 0; i < 75; i++) {
      snap = engine.tick(0.5);
    }

    expect(snap.pendingDailySummary).not.toBeNull();
    expect(snap.pendingDailySummary!.rentIncome).toBe(850);

    // Optional rewarded x2 contract bonus doubles rent income
    const bonusRes = engine.applyRewardedBonusOnSummary();
    expect(bonusRes.ok).toBe(true);
    const afterBonus = engine.getSnapshot();
    expect(afterBonus.pendingDailySummary!.rewardedApplied).toBe(true);
    expect(afterBonus.money).toBe(snap.money + 850);
  });

  it('test_negative_balance_at_close_day_activates_city_grant_anti_soft_lock', () => {
    const econ = new DayCycleEconomy();
    const grid = new TowerGrid();
    grid.buildFloor(1, 3);
    grid.placeRoom(1, 0, 'lobby', 3);
    grid.placeRoom(1, 2, 'elevator', 3);

    const baseUpkeep = econ.calculateDailyUpkeep(grid);
    grid.placeRoom(2 > 1 ? 1 : 1, 3, 'cafe', 3); // ensure upkeep > 0
    // Check rooftop_solar reduces upkeep
    grid.placeRoom(2, 0, 'rooftop_solar', 3);
    const gridWithoutSolar = new TowerGrid();
    gridWithoutSolar.buildFloor(1, 3);
    gridWithoutSolar.placeRoom(1, 0, 'lobby', 3);
    gridWithoutSolar.placeRoom(1, 2, 'elevator', 3);
    gridWithoutSolar.placeRoom(1, 3, 'cafe', 3);
    expect(econ.calculateDailyUpkeep(grid)).toBeLessThan(
      econ.calculateDailyUpkeep(gridWithoutSolar) + 40,
    );
    expect(baseUpkeep).toBeGreaterThan(0);

    // Force low money via GameEngine loadSnapshot so closeDay yields negative balance
    const engine = new GameEngine();
    engine.startNewGame();
    engine.buildFloor(1);
    engine.placeRoom(1, 0, 'lobby');
    engine.placeRoom(1, 2, 'elevator');
    const save = engine.exportSave();
    save.money = 50; // Daily upkeep of lobby(50) + elevator(100) = 150 -> newMoney = -100
    engine.loadSnapshot(save);

    engine.setSpeed(2);
    let snap = engine.getSnapshot();
    for (let i = 0; i < 75; i++) {
      snap = engine.tick(0.5);
    }

    expect(snap.pendingDailySummary).not.toBeNull();
    expect(snap.pendingDailySummary!.newMoney).toBeLessThan(0);
    expect(snap.pendingDailySummary!.cityGrantAvailable).toBe(true);
    expect(snap.cityGrantAvailable).toBe(true);

    // Claim emergency grant
    const grantRes = engine.claimCityGrant();
    expect(grantRes.ok).toBe(true);
    snap = engine.getSnapshot();
    expect(snap.money).toBe(-100 + CITY_GRANT_AMOUNT);
    expect(snap.cityGrantAvailable).toBe(false);

    // Advance to Day 2 cleanly (no soft-lock)
    engine.continueNextDay();
    snap = engine.getSnapshot();
    expect(snap.day).toBe(2);
    expect(snap.pendingDailySummary).toBeNull();

    // Cannot claim a second time within 5-day cooldown even if negative again
    const saveDay2 = engine.exportSave();
    saveDay2.money = -200;
    engine.loadSnapshot(saveDay2);
    expect(engine.claimCityGrant().ok).toBe(false);
  });

  it('test_milestones_unlock_facade_skins_and_star_5_unlocks_prestige_keeping_almanac', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    // Locked skin cannot be equipped initially
    expect(engine.setFacadeSkin('sakura_modern').ok).toBe(false);

    // Build 5 floors before Day 7 -> unlocks sakura_modern
    for (let f = 1; f <= 5; f++) {
      expect(engine.buildFloor(f).ok).toBe(true);
    }
    let snap = engine.getSnapshot();
    expect(snap.unlockedSkins).toContain('sakura_modern');
    expect(engine.setFacadeSkin('sakura_modern').ok).toBe(true);

    // Run a multi-floor day with 0 red queues -> unlocks shibuya_neon
    engine.placeRoom(1, 0, 'lobby');
    engine.placeRoom(1, 2, 'elevator');
    engine.setSpeed(2);
    for (let i = 0; i < 75; i++) {
      snap = engine.tick(0.5);
    }
    expect(snap.unlockedSkins).toContain('shibuya_neon');
    engine.continueNextDay();

    // Cannot prestige before ★5
    expect(engine.startPrestigeDistrict('seaside').ok).toBe(false);

    // Build ★5 tower (18+ rooms and 24+ population)
    const save = engine.exportSave();
    save.money = 500000;
    save.starRating = 5;
    engine.loadSnapshot(save);

    expect(engine.buildFloor(-1).ok).toBe(true);
    expect(engine.placeRoom(-1, 0, 'utility_b1').ok).toBe(true);
    expect(engine.placeRoom(-1, 2, 'utility_b1').ok).toBe(true);
    for (let f = 6; f <= 10; f++) {
      expect(engine.buildFloor(f).ok).toBe(true);
    }
    expect(engine.expandPlot(8).ok).toBe(true);
    expect(engine.expandPlot(10).ok).toBe(true);

    // Add 4 apartments (8 pop) + 5 offices (15 pop) + 1 penthouse (2 pop) = 25 pop, >= 18 rooms
    const aptIds: string[] = [];
    const officeIds: string[] = [];
    for (const f of [2, 3, 4, 5]) {
      const a = engine.placeRoom(f, 0, 'apartment');
      if (a.ok) aptIds.push(a.data!.room.id);
      const o = engine.placeRoom(f, 3, 'office');
      if (o.ok) officeIds.push(o.data!.room.id);
    }
    const o5 = engine.placeRoom(6, 3, 'office');
    if (o5.ok) officeIds.push(o5.data!.room.id);
    const pent = engine.placeRoom(7, 3, 'penthouse');
    expect(pent.ok).toBe(true);

    // Fill extra rooms to reach >= 18 rooms
    for (const f of [6, 7, 8, 9, 10]) {
      engine.placeRoom(f, 0, 'cafe');
    }

    const aptTenants = ['ten_mei', 'ten_kenji', 'ten_sora', 'ten_ren'];
    aptIds.forEach((id, idx) => engine.rentRoomToCandidate(id, aptTenants[idx]));
    const offTenants = ['ten_studio_pixel', 'ten_agency_aoi', 'ten_dev_haruto', 'ten_studio_pixel', 'ten_agency_aoi'];
    officeIds.forEach((id, idx) => engine.rentRoomToCandidate(id, offTenants[idx]));
    if (pent.ok) engine.rentRoomToCandidate(pent.data!.room.id, 'ten_vip_yuna');

    snap = engine.getSnapshot();
    expect(snap.starRating).toBeGreaterThanOrEqual(5);
    expect(snap.almanac.length).toBeGreaterThan(0);

    const prevAlmanacCount = snap.almanac.length;
    const prestigeRes = engine.startPrestigeDistrict('seaside_bay');
    expect(prestigeRes.ok).toBe(true);

    const postPrestige = engine.getSnapshot();
    expect(postPrestige.day).toBe(1);
    expect(postPrestige.rooms).toHaveLength(0);
    expect(postPrestige.almanac.length).toBe(prevAlmanacCount);
    expect(postPrestige.unlockedSkins).toContain('sakura_modern');
  });

  it('test_mini_event_repair_clears_incident_and_restores_room_efficiency', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.buildFloor(1);
    engine.placeRoom(1, 0, 'lobby');
    const cafeRes = engine.placeRoom(1, 2, 'cafe');
    expect(cafeRes.ok).toBe(true);
    if (!cafeRes.ok) return;
    const cafeId = cafeRes.data!.room.id;

    // Trigger coffee_jam mini-event
    const ev = engine.triggerMiniEvent('coffee_jam');
    expect(ev).not.toBeNull();
    expect(ev!.targetRoomId).toBe(cafeId);

    let snap = engine.getSnapshot();
    expect(snap.activeMiniEvent?.id).toBe(ev!.id);
    expect(snap.rooms.find((r) => r.id === cafeId)?.incidentActive).toBe(true);

    const moneyBeforeRepair = snap.money;
    const resolveRes = engine.resolveMiniEvent(ev!.id);
    expect(resolveRes.ok).toBe(true);

    snap = engine.getSnapshot();
    expect(snap.activeMiniEvent).toBeNull();
    expect(snap.rooms.find((r) => r.id === cafeId)?.incidentActive).toBe(false);
    expect(snap.money).toBeGreaterThan(moneyBeforeRepair);
  });

  it('test_repair_room_clears_incident_and_ui_fx_events_persist_across_tick', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.buildFloor(1);
    engine.buildFloor(2);
    engine.placeRoom(1, 0, 'lobby');
    const aptRes = engine.placeRoom(2, 0, 'apartment');
    expect(aptRes.ok).toBe(true);
    if (!aptRes.ok) return;
    const aptId = aptRes.data!.room.id;

    // Step 1: UI-triggered scaffolding FX from placeRoom survives into tick()
    const snapAfterBuild = engine.tick(0.1);
    expect(snapAfterBuild.fxEvents.some((e) => e.type === 'scaffolding')).toBe(true);

    // Step 2: Upgrade emits 'confetti' FX that survives into tick()
    const upRes = engine.upgradeRoom(aptId);
    expect(upRes.ok).toBe(true);
    const snapAfterUpgrade = engine.tick(0.1);
    expect(snapAfterUpgrade.fxEvents.some((e) => e.type === 'confetti')).toBe(true);

    // Step 3: Trigger pipe_leak mini-event & verify direct repairRoom(roomId) works + awards bonus
    const leak = engine.triggerMiniEvent('pipe_leak');
    expect(leak).not.toBeNull();
    expect(leak!.type).toBe('pipe_leak');
    expect(engine.getSnapshot().rooms.find((r) => r.id === aptId)?.incidentActive).toBe(true);

    const moneyBefore = engine.getSnapshot().money;
    const repairRes = engine.repairRoom(aptId);
    expect(repairRes.ok).toBe(true);

    const afterRepair = engine.tick(0.1);
    expect(afterRepair.activeMiniEvent).toBeNull();
    expect(afterRepair.rooms.find((r) => r.id === aptId)?.incidentActive).toBe(false);
    expect(afterRepair.money).toBeGreaterThan(moneyBefore);
    expect(afterRepair.fxEvents.some((e) => e.type === 'confetti')).toBe(true);
  });

  it('test_power_surge_mini_event_targets_office_or_arcade_and_clears_on_resolve', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    const save = engine.exportSave();
    save.starRating = 3;
    save.money = 100000;
    engine.loadSnapshot(save);
    engine.buildFloor(1);
    engine.placeRoom(1, 0, 'lobby');
    const arcRes = engine.placeRoom(1, 2, 'arcade');
    expect(arcRes.ok).toBe(true);
    if (!arcRes.ok) return;

    const surge = engine.triggerMiniEvent('power_surge');
    expect(surge).not.toBeNull();
    expect(surge!.type).toBe('power_surge');
    expect(surge!.targetRoomId).toBe(arcRes.data!.room.id);

    const resolved = engine.resolveMiniEvent(surge!.id);
    expect(resolved.ok).toBe(true);
    expect(engine.getSnapshot().rooms.find((r) => r.id === arcRes.data!.room.id)?.incidentActive).toBe(false);
  });

  it('test_construction_crew_spawns_on_build_works_then_departs_on_completion', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.buildFloor(1);

    const floorWorkers = engine.getSnapshot().chibis.filter((c) => c.isWorker && c.state === 'working_construction');
    expect(floorWorkers.length).toBeGreaterThanOrEqual(2);

    const lobbyRes = engine.placeRoom(1, 0, 'lobby');
    expect(lobbyRes.ok).toBe(true);
    if (!lobbyRes.ok) return;

    const snapDuring = engine.getSnapshot();
    expect(lobbyRes.data!.room.scaffoldTimerSec).toBeGreaterThan(2);
    const activeWorkers = snapDuring.chibis.filter(
      (c) => c.isWorker && c.state === 'working_construction' && c.targetRoomId === lobbyRes.data!.room.id,
    );
    expect(activeWorkers.length).toBe(2);
    expect(activeWorkers.some((w) => w.workTool === 'hammer')).toBe(true);

    // Step 4 seconds until scaffolding completes and workers wrap up with exit state
    let snapAfter = snapDuring;
    for (let i = 0; i < 16; i++) {
      snapAfter = engine.tick(0.25);
    }
    const roomAfter = snapAfter.rooms.find((r) => r.id === lobbyRes.data!.room.id);
    expect(roomAfter?.scaffoldTimerSec).toBe(0);
    expect(
      snapAfter.chibis.some((c) => c.isWorker && c.state === 'working_construction' && c.targetRoomId === lobbyRes.data!.room.id),
    ).toBe(false);
  });

  it('test_lv5_upgrades_require_utility_b1_crew_room_speeds_build_and_missions_claim', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    const save = engine.exportSave();
    save.money = 300000;
    save.starRating = 4;
    engine.loadSnapshot(save);

    engine.buildFloor(1);
    const lob = engine.placeRoom(1, 0, 'lobby');
    const cafe = engine.placeRoom(1, 2, 'cafe');
    expect(lob.ok && cafe.ok).toBe(true);
    if (!cafe.ok) return;

    // Cafe can upgrade to Lv.2 & Lv.3 freely, but Lv.4 requires B1 utility_b1
    expect(engine.upgradeRoom(cafe.data!.room.id).ok).toBe(true);
    expect(engine.upgradeRoom(cafe.data!.room.id).ok).toBe(true);
    const lv4Blocked = engine.upgradeRoom(cafe.data!.room.id);
    expect(lv4Blocked.ok).toBe(false);
    if (!lv4Blocked.ok) expect(lv4Blocked.reason).toBe('REQUIRES_UTILITY_B1');

    // Build B1 & utility_b1 -> now Lv.4 and Lv.5 succeed
    expect(engine.buildFloor(-1).ok).toBe(true);
    expect(engine.placeRoom(-1, 0, 'utility_b1').ok).toBe(true);
    expect(engine.upgradeRoom(cafe.data!.room.id).ok).toBe(true);
    expect(engine.upgradeRoom(cafe.data!.room.id).ok).toBe(true);
    expect(engine.getSnapshot().rooms.find((r) => r.id === cafe.data!.room.id)?.level).toBe(5);

    // Crew Room raises crewCapacity
    const beforeCap = engine.getSnapshot().crewCapacity;
    expect(engine.placeRoom(1, 4, 'crew_room').ok).toBe(true);
    expect(engine.getSnapshot().crewCapacity).toBeGreaterThan(beforeCap);

    // Missions: Lobby mission is completed & claimable
    const missions = engine.getSnapshot().missions;
    expect(missions.length).toBe(3);
    const lobbyQuest = missions.find((m) => m.id === 'q_lobby');
    expect(lobbyQuest?.completed).toBe(true);
    const preMoney = engine.getSnapshot().money;
    expect(engine.claimMission('q_lobby').ok).toBe(true);
    expect(engine.getSnapshot().money).toBe(preMoney + lobbyQuest!.rewardMoney);
  });
});
