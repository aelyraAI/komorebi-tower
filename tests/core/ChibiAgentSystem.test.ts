import { describe, it, expect } from 'vitest';
import { TowerGrid } from '@core/TowerGrid';
import { ElevatorSystem } from '@core/ElevatorSystem';
import { ChibiAgentSystem } from '@core/ChibiAgentSystem';

describe('ChibiAgentSystem (Task 5)', () => {
  it('test_chibi_chooses_escalator_for_1f_to_2f_and_elevator_for_1f_to_4f', () => {
    const grid = new TowerGrid();
    grid.buildFloor(-1, 3);
    grid.placeRoom(-1, 0, 'utility_b1', 3); // +12 power -> 22
    for (let f = 1; f <= 4; f++) {
      grid.buildFloor(f, 3);
    }
    grid.placeRoom(1, 0, 'lobby', 3);
    grid.placeRoom(1, 2, 'elevator', 3);
    grid.placeRoom(1, 5, 'escalator', 3);
    grid.placeRoom(2, 5, 'escalator', 3);
    const cafe2F = grid.placeRoom(2, 0, 'cafe', 3);
    const cafe4F = grid.placeRoom(4, 0, 'cafe', 3);
    expect(cafe2F.ok && cafe4F.ok).toBe(true);
    if (!cafe2F.ok || !cafe4F.ok) return;

    const elev = new ElevatorSystem(grid);
    const chibis = new ChibiAgentSystem(() => 0.1);

    // Chibi going 1F -> 2F should use escalator, never elevator
    const shortHop = chibis.spawnStreetVisitor(grid, 'morning', 'sunny', cafe2F.data!.room.id);
    expect(shortHop).not.toBeNull();

    let usedEscalator = false;
    let waitedElevator = false;
    for (let i = 0; i < 80; i++) {
      chibis.step(0.1, grid, elev, 'morning', 'sunny', 1, 480);
      const current = chibis.getAgents().find((a) => a.id === shortHop!.id);
      if (current?.state === 'using_escalator') usedEscalator = true;
      if (current?.state === 'waiting_elevator' || current?.state === 'riding_elevator') {
        waitedElevator = true;
      }
      if (current?.state === 'in_room' && current.floor === 2) {
        break;
      }
    }
    expect(usedEscalator).toBe(true);
    expect(waitedElevator).toBe(false);

    // Chibi going 1F -> 4F must use elevator
    const longHop = chibis.spawnStreetVisitor(grid, 'afternoon', 'sunny', cafe4F.data!.room.id);
    expect(longHop).not.toBeNull();

    let usedElevator = false;
    let reached4F = false;
    for (let i = 0; i < 150; i++) {
      chibis.step(0.1, grid, elev, 'afternoon', 'sunny', 1, 720);
      const current = chibis.getAgents().find((a) => a.id === longHop!.id);
      if (current?.state === 'waiting_elevator' || current?.state === 'riding_elevator') {
        usedElevator = true;
      }
      if (current?.state === 'in_room' && current.floor === 4) {
        reached4F = true;
        break;
      }
    }
    expect(usedElevator).toBe(true);
    expect(reached4F).toBe(true);
  });

  it('test_rainy_weather_boosts_cafe_visit_probability_by_30_percent', () => {
    const chibis = new ChibiAgentSystem();

    const sunnyCafe = chibis.getCommercialVisitProbability('cafe', 'afternoon', 'sunny');
    const rainyCafe = chibis.getCommercialVisitProbability('cafe', 'afternoon', 'rainy');
    expect(rainyCafe).toBeCloseTo(sunnyCafe * 1.3, 5);

    const sunnyMarket = chibis.getCommercialVisitProbability('minimarket', 'afternoon', 'sunny');
    const rainyMarket = chibis.getCommercialVisitProbability('minimarket', 'afternoon', 'rainy');
    expect(rainyMarket).toBeCloseTo(sunnyMarket * 1.3, 5);

    // Sakura boosts mood by +10%
    const grid = new TowerGrid();
    grid.buildFloor(1, 1);
    grid.placeRoom(1, 0, 'lobby', 1);
    grid.placeRoom(1, 2, 'cafe', 1);

    const sunnySystem = new ChibiAgentSystem(() => 0.25);
    const sakuraSystem = new ChibiAgentSystem(() => 0.25);
    const sunnyVisitor = sunnySystem.spawnStreetVisitor(grid, 'morning', 'sunny');
    const sakuraVisitor = sakuraSystem.spawnStreetVisitor(grid, 'morning', 'sakura');
    expect(sunnyVisitor).not.toBeNull();
    expect(sakuraVisitor).not.toBeNull();
    expect(sakuraVisitor!.mood).toBeCloseTo(Math.min(100, sunnyVisitor!.mood * 1.1), 1);
  });

  it('test_red_elevator_wait_reduces_mood_and_emits_complaint_chatter', () => {
    const grid = new TowerGrid();
    for (let f = 1; f <= 5; f++) {
      grid.buildFloor(f, 3);
    }
    grid.placeRoom(1, 0, 'lobby', 3);
    grid.placeRoom(1, 2, 'elevator', 3);
    const cafe5F = grid.placeRoom(5, 0, 'cafe', 3);
    expect(cafe5F.ok).toBe(true);
    if (!cafe5F.ok) return;

    const elev = new ElevatorSystem(grid);
    const chibis = new ChibiAgentSystem(() => 0.3);

    // Spawn 18 visitors at 1F all wanting 5F so later riders wait > 12s (red queue)
    const spawned: NonNullable<ReturnType<ChibiAgentSystem['spawnStreetVisitor']>>[] = [];
    for (let i = 0; i < 18; i++) {
      const a = chibis.spawnStreetVisitor(grid, 'afternoon', 'sunny', cafe5F.data!.room.id);
      if (a) spawned.push(a);
    }
    expect(spawned.length).toBe(18);
    const initialMood = spawned[17].mood;

    let sawComplaintChatter = false;
    let sawAngryBubble = false;

    for (let stepIdx = 0; stepIdx < 180; stepIdx++) {
      const res = chibis.step(0.1, grid, elev, 'afternoon', 'sunny', 2, 750);
      if (res.chatter.some((c) => c.sentiment === 'negative')) {
        sawComplaintChatter = true;
      }
      if (chibis.getAgents().some((a) => a.bubbleText === '💢')) {
        sawAngryBubble = true;
      }
    }

    const lastRider = chibis.getAgents().find((a) => a.id === spawned[17].id);
    expect(sawComplaintChatter).toBe(true);
    expect(sawAngryBubble).toBe(true);
    if (lastRider) {
      expect(lastRider.mood).toBeLessThan(initialMood);
    }
  });

  it('test_cafe_purchase_emits_instant_income_and_almanac_unlock', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 1);
    grid.placeRoom(1, 0, 'lobby', 1);
    const cafeRes = grid.placeRoom(1, 3, 'cafe', 1);
    expect(cafeRes.ok).toBe(true);
    if (!cafeRes.ok) return;

    const elev = new ElevatorSystem(grid);
    const chibis = new ChibiAgentSystem(() => 0.4);
    const visitor = chibis.spawnStreetVisitor(grid, 'morning', 'sunny', cafeRes.data!.room.id);
    expect(visitor).not.toBeNull();

    let totalIncome = 0;
    const met = new Set<string>();
    const positiveChatter: string[] = [];

    for (let i = 0; i < 50; i++) {
      const res = chibis.step(0.1, grid, elev, 'morning', 'sunny', 1, 500);
      totalIncome += res.instantIncome;
      for (const id of res.almanacMet) met.add(id);
      for (const c of res.chatter) {
        if (c.sentiment === 'positive') {
          positiveChatter.push(c.text.en);
        }
      }
    }

    expect(totalIncome).toBe(138); // 120 base * 1.15 Busy Street 1F bonus
    expect(met.has(visitor!.profileId)).toBe(true);
    expect(positiveChatter.length).toBeGreaterThan(0);
  });
});
