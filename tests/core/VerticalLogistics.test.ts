import { describe, it, expect } from 'vitest';
import { TowerGrid } from '@core/TowerGrid';
import { EscalatorSystem } from '@core/EscalatorSystem';
import { ElevatorSystem } from '@core/ElevatorSystem';

describe('VerticalLogistics (Task 4)', () => {
  it('test_escalator_connects_1f_to_3f_and_skips_elevator', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 2);
    grid.buildFloor(2, 2);
    grid.buildFloor(3, 2);

    grid.placeRoom(1, 0, 'lobby', 2);
    grid.placeRoom(1, 2, 'elevator', 2);
    grid.placeRoom(1, 5, 'escalator', 2);
    grid.placeRoom(2, 5, 'escalator', 2);
    grid.placeRoom(3, 5, 'escalator', 2);

    expect(EscalatorSystem.findEscalatorPath(grid, 1, 3)).toEqual([1, 2, 3]);
    expect(EscalatorSystem.findEscalatorPath(grid, 3, 1)).toEqual([3, 2, 1]);
    expect(EscalatorSystem.findEscalatorPath(grid, 1, 2)).toEqual([1, 2]);
    // 4F cannot be reached via escalator
    expect(EscalatorSystem.findEscalatorPath(grid, 1, 4)).toBeNull();

    // If 2F has no escalator, 1F -> 3F chain is broken
    const gridBroken = new TowerGrid();
    gridBroken.buildFloor(1, 2);
    gridBroken.buildFloor(2, 2);
    gridBroken.buildFloor(3, 2);
    gridBroken.placeRoom(1, 5, 'escalator', 2);
    gridBroken.placeRoom(3, 5, 'escalator', 2);
    expect(EscalatorSystem.findEscalatorPath(gridBroken, 1, 3)).toBeNull();
  });

  it('test_elevator_scan_serves_12_waiting_chibis_across_5_floors_without_deadlock', () => {
    const grid = new TowerGrid();
    for (let f = 1; f <= 5; f++) {
      grid.buildFloor(f, 3);
    }
    grid.placeRoom(1, 0, 'lobby', 3);
    grid.placeRoom(1, 2, 'elevator', 3);

    const elev = new ElevatorSystem(grid);
    const shafts = elev.getShafts();
    expect(shafts).toHaveLength(1);
    const shaftId = shafts[0].id;

    // Enqueue 12 chibis across 1F..5F going both UP and DOWN
    const requests: Array<[string, number, number]> = [
      ['c1', 1, 5],
      ['c2', 1, 4],
      ['c3', 1, 3],
      ['c4', 1, 5],
      ['c5', 1, 2],
      ['c6', 2, 5],
      ['c7', 3, 1],
      ['c8', 4, 1],
      ['c9', 5, 1],
      ['c10', 5, 2],
      ['c11', 4, 2],
      ['c12', 2, 1],
    ];

    for (const [id, from, to] of requests) {
      expect(elev.requestRide(id, from, to, shaftId)).toBe(shaftId);
    }

    const alightedIds = new Set<string>();
    let maxPassengersObserved = 0;

    // Simulate up to 60 seconds in 0.1s steps
    for (let stepIdx = 0; stepIdx < 600; stepIdx++) {
      const events = elev.step(0.1, grid);
      for (const a of events.alighted) {
        alightedIds.add(a.chibiId);
      }
      const currentShaft = elev.getShafts()[0];
      maxPassengersObserved = Math.max(maxPassengersObserved, currentShaft.passengers.length);
      expect(currentShaft.passengers.length).toBeLessThanOrEqual(currentShaft.capacity);
    }

    expect(alightedIds.size).toBe(12);
    expect(maxPassengersObserved).toBeLessThanOrEqual(4);
    const finalShaft = elev.getShafts()[0];
    expect(finalShaft.passengers).toHaveLength(0);
    for (const f of [1, 2, 3, 4, 5]) {
      expect(finalShaft.queueByFloor[f] ?? []).toHaveLength(0);
    }
  });

  it('test_elevator_respects_cab_capacity_and_express_stops', () => {
    const grid = new TowerGrid();
    grid.buildFloor(-1, 3);
    grid.placeRoom(-1, 0, 'utility_b1', 3); // +12 power
    for (let f = 1; f <= 5; f++) {
      grid.buildFloor(f, 3);
    }
    grid.placeRoom(1, 0, 'lobby', 3);
    const stdElev = grid.placeRoom(1, 2, 'elevator', 3);
    const expElev = grid.placeRoom(1, 5, 'express_elevator', 3);
    expect(stdElev.ok && expElev.ok).toBe(true);
    if (!stdElev.ok || !expElev.ok) return;

    // Upgrade standard elevator to Lv.2 -> capacity 6
    expect(grid.upgradeRoom(stdElev.data!.room.id).ok).toBe(true);

    const elev = new ElevatorSystem(grid);
    const stdShaft = elev.getShafts().find((s) => !s.isExpress)!;
    const expShaft = elev.getShafts().find((s) => s.isExpress)!;

    expect(stdShaft.capacity).toBe(6);
    expect(expShaft.capacity).toBe(6);

    // Express elevator rejects intermediate 2F/3F stops
    expect(elev.requestRide('x1', 1, 2, expShaft.id)).toBeNull();
    expect(elev.requestRide('x2', 2, 5, expShaft.id)).toBeNull();
    // Express elevator accepts 1F <-> 4F+
    expect(elev.requestRide('x3', 1, 5, expShaft.id)).toBe(expShaft.id);

    // Queue 8 chibis on 1F for standard elevator (cap 6): first sweep boards max 6
    for (let i = 1; i <= 8; i++) {
      elev.requestRide(`s${i}`, 1, 4, stdShaft.id);
    }
    elev.step(0.05, grid);
    const afterFirstBoard = elev.getShafts().find((s) => s.id === stdShaft.id)!;
    expect(afterFirstBoard.passengers.length).toBe(6);
    expect(afterFirstBoard.queueByFloor[1]?.length).toBe(2);
  });

  it('test_queue_wait_over_12s_triggers_red_status', () => {
    const grid = new TowerGrid();
    for (let f = 1; f <= 5; f++) {
      grid.buildFloor(f, 2);
    }
    grid.placeRoom(1, 0, 'lobby', 2);
    grid.placeRoom(1, 2, 'elevator', 2);

    const elev = new ElevatorSystem(grid);
    const shaftId = elev.getShafts()[0].id;

    // Fill cab to capacity (4) going 1F -> 5F, and queue a 5th chibi at 1F
    for (let i = 1; i <= 5; i++) {
      elev.requestRide(`c${i}`, 1, 5, shaftId);
    }

    // Also place a chibi at 2F waiting while cab serves 1F -> 5F, or keep cab stalled?
    // Actually if 5 chibis wait at 1F and we also keep re-requesting or check 3F wait while cab travels:
    // Let's queue 4 riders on 1F -> 5F and 1 rider on 3F -> 5F, wait until 1F->5F riders board,
    // wait: Lv1 cab takes ~0.8s door + 4/1.5 = 2.67s, so it reaches 3F in < 3s!
    // To force >12s wait naturally, fill cab with 4 riders going 1F -> 5F and 4 riders going 5F -> 1F,
    // while another chibi waits at 1F (capacity full -> cannot board for >12s? Let's test!).
    // Even simpler: queue 16 chibis at 1F going to 5F (4 full round trips!).
    for (let i = 6; i <= 20; i++) {
      elev.requestRide(`c${i}`, 1, 5, shaftId);
    }

    // Initially green (<5s)
    expect(elev.getQueueStatusForFloor(shaftId, 1)).toBe('green');

    // Step 6s -> remaining queue at 1F should be yellow (5..12s)
    for (let i = 0; i < 60; i++) {
      elev.step(0.1, grid);
    }
    const midStatus = elev.getQueueStatusForFloor(shaftId, 1);
    expect(['yellow', 'red']).toContain(midStatus);

    // Step another 7s (total 13s) -> remaining chibis at 1F waited >12s -> red!
    let sawRed = false;
    for (let i = 0; i < 80; i++) {
      const ev = elev.step(0.1, grid);
      if (elev.getQueueStatusForFloor(shaftId, 1) === 'red' || ev.redQueueAlerts.length > 0) {
        sawRed = true;
      }
    }
    expect(sawRed).toBe(true);
  });

  it('never stalls when a request starts on the cab currentFloor (targetFloor === currentFloor)', () => {
    const grid = new TowerGrid();
    for (let f = 1; f <= 4; f++) {
      grid.buildFloor(f, 2);
    }
    grid.placeRoom(1, 0, 'lobby', 2);
    grid.placeRoom(1, 2, 'elevator', 2);

    const elev = new ElevatorSystem(grid);
    const shaftId = elev.getShafts()[0].id;

    // Move cab to 3F first and let it go idle
    elev.requestRide('init1', 1, 3, shaftId);
    for (let i = 0; i < 60; i++) {
      elev.step(0.1, grid);
    }
    const idleAt3 = elev.getShafts()[0];
    expect(idleAt3.currentFloorFloat).toBe(3);
    expect(idleAt3.targetFloor).toBe(3);
    expect(idleAt3.direction).toBe(0);

    // Request a ride starting right on 3F (where targetFloor === currentFloor)
    elev.requestRide('local3', 3, 1, shaftId);
    const alighted: string[] = [];
    for (let i = 0; i < 60; i++) {
      const ev = elev.step(0.1, grid);
      alighted.push(...ev.alighted.map((a) => a.chibiId));
    }
    expect(alighted).toContain('local3');
    expect(elev.getShafts()[0].currentFloorFloat).toBe(1);
  });
});
