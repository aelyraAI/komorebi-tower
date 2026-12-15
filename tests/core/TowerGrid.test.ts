import { describe, it, expect } from 'vitest';
import { TowerGrid } from '@core/TowerGrid';
import { ROOM_CATALOG } from '@core/catalog';

describe('TowerGrid (Task 3)', () => {
  it('test_empty_plot_starts_with_width_6_and_10_power', () => {
    const grid = new TowerGrid();
    expect(grid.getPlotWidth()).toBe(6);
    expect(grid.getPowerStats()).toEqual({ used: 0, capacity: 10 });
    expect(grid.getFloors()).toEqual([]);
    expect(grid.getRooftopFloor()).toBe(1);
  });

  it('test_rejects_upper_floor_before_ground_floor_and_rejects_b1_before_star_2', () => {
    const grid = new TowerGrid();

    // Reject 2F before 1F exists
    const res2f = grid.buildFloor(2, 1);
    expect(res2f.ok).toBe(false);

    // Reject B1 before star 2
    const resB1Low = grid.buildFloor(-1, 1);
    expect(resB1Low.ok).toBe(false);

    // Build 1F succeeds at star 1
    expect(grid.buildFloor(1, 1).ok).toBe(true);
    expect(grid.getRooftopFloor()).toBe(2);

    // Build 2F now succeeds
    expect(grid.buildFloor(2, 1).ok).toBe(true);
    expect(grid.getRooftopFloor()).toBe(3);

    // Build B1 succeeds at star 2
    expect(grid.buildFloor(-1, 2).ok).toBe(true);
  });

  it('test_blocks_placement_when_power_exceeded', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 3);
    grid.buildFloor(2, 3);
    grid.buildFloor(3, 3);

    // Power capacity starts at 10
    expect(grid.placeRoom(1, 0, 'lobby', 3).ok).toBe(true); // +1 = 1
    expect(grid.placeRoom(1, 2, 'elevator', 3).ok).toBe(true); // +2 = 3
    expect(grid.placeRoom(1, 3, 'cafe', 3).ok).toBe(true); // +2 = 5
    expect(grid.placeRoom(2, 0, 'apartment', 3).ok).toBe(true); // +2 = 7
    expect(grid.placeRoom(2, 3, 'office', 3).ok).toBe(true); // +3 = 10

    expect(grid.getPowerStats()).toEqual({ used: 10, capacity: 10 });

    // Next power-consuming room (cafe = 2) must fail with INSUFFICIENT_POWER
    const blocked = grid.placeRoom(3, 0, 'cafe', 3);
    expect(blocked).toEqual({ ok: false, reason: 'INSUFFICIENT_POWER' });

    // Upgrading an existing room that adds powerDelta (+1) must also fail
    const rooms = grid.getRooms();
    const cafe = rooms.find((r) => r.type === 'cafe')!;
    const upgradeBlocked = grid.upgradeRoom(cafe.id);
    expect(upgradeBlocked).toEqual({ ok: false, reason: 'INSUFFICIENT_POWER' });

    // Installing B1 utility adds +12 power capacity, unblocking placement
    expect(grid.buildFloor(-1, 3).ok).toBe(true);
    expect(grid.placeRoom(-1, 0, 'utility_b1', 3).ok).toBe(true);
    expect(grid.getPowerStats()).toEqual({ used: 10, capacity: 22 });
    expect(grid.placeRoom(3, 0, 'cafe', 3).ok).toBe(true);
  });

  it('test_blocks_demolish_of_lobby_or_last_elevator_when_upper_floors_exist', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 2);
    grid.buildFloor(2, 2);

    const lobbyRes = grid.placeRoom(1, 0, 'lobby', 2);
    const elevRes = grid.placeRoom(1, 2, 'elevator', 2);
    const cafeRes = grid.placeRoom(1, 3, 'cafe', 2);
    expect(lobbyRes.ok && elevRes.ok && cafeRes.ok).toBe(true);
    if (!lobbyRes.ok || !elevRes.ok || !cafeRes.ok) return;

    // Cannot demolish 1F Lobby
    expect(grid.demolishRoom(lobbyRes.data!.room.id)).toEqual({
      ok: false,
      reason: 'CRITICAL_STRUCTURE',
    });

    // Cannot demolish sole elevator when 2F exists
    expect(grid.demolishRoom(elevRes.data!.room.id)).toEqual({
      ok: false,
      reason: 'CRITICAL_STRUCTURE',
    });

    // Can demolish non-critical room (cafe)
    expect(grid.demolishRoom(cafeRes.data!.room.id).ok).toBe(true);

    // If a second elevator is built, demolishing one elevator is allowed
    const elev2Res = grid.placeRoom(1, 5, 'elevator', 2);
    expect(elev2Res.ok).toBe(true);
    expect(grid.demolishRoom(elevRes.data!.room.id).ok).toBe(true);
  });

  it('test_calculates_morning_fuel_work_life_balance_and_arcade_noise_penalty', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 3);
    grid.buildFloor(2, 3);
    grid.buildFloor(3, 3);
    grid.buildFloor(-1, 3);
    grid.placeRoom(-1, 0, 'utility_b1', 3); // +12 power -> 22

    grid.placeRoom(1, 0, 'lobby', 3);
    grid.placeRoom(1, 2, 'elevator', 3);
    grid.placeRoom(1, 3, 'cafe', 3); // 1F cafe
    grid.placeRoom(2, 0, 'apartment', 3); // 2F apt (within 1 floor of 1F cafe -> Morning Fuel)
    grid.placeRoom(2, 3, 'arcade', 3); // adjacent? slot 0..1 vs slot 3..4 -> NOT directly adjacent yet
    expect(grid.computeSynergyBonus().noisePenaltyCount).toBe(0);

    // Place another apartment on 3F adjacent to an arcade on 3F (0..1 and 3..4? No, place at 0..1 and 2..3? Wait slot 2 is elevator)
    // Expand plot to 8 at star 3 so we can test direct adjacency cleanly
    expect(grid.expandPlot(8, 3).ok).toBe(true);
    grid.placeRoom(3, 3, 'office', 3); // slots 3,4,5
    grid.placeRoom(3, 6, 'minimarket', 3); // slots 6,7 -> Work-Life Balance!
    grid.placeRoom(2, 5, 'apartment', 3); // 2,5..6 directly adjacent to arcade at 2,3..4!

    const synergy = grid.computeSynergyBonus();
    expect(synergy.cafeMorningMultiplier).toBeCloseTo(1.25);
    expect(synergy.rentBonus).toBeCloseTo(0.2);
    expect(synergy.noisePenaltyCount).toBe(1);
  });

  it('test_demolish_returns_50_percent_refund', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 1);
    const cafeRes = grid.placeRoom(1, 0, 'cafe', 1);
    expect(cafeRes.ok).toBe(true);
    if (!cafeRes.ok) return;

    const demolishRes = grid.demolishRoom(cafeRes.data!.room.id);
    expect(demolishRes.ok).toBe(true);
    if (!demolishRes.ok) return;

    expect(demolishRes.data?.refund).toBe(Math.floor(ROOM_CATALOG.cafe.buildCost * 0.5));
    expect(grid.getRooms()).toHaveLength(0);
  });

  it('shifts rooftop facilities up when building a new upper floor and enforces plot expansion gates', () => {
    const grid = new TowerGrid();
    grid.buildFloor(1, 3);
    grid.placeRoom(1, 0, 'lobby', 3);
    expect(grid.getRooftopFloor()).toBe(2);

    const solar = grid.placeRoom(2, 0, 'rooftop_solar', 3);
    expect(solar.ok).toBe(true);
    expect(grid.getPowerStats().capacity).toBe(18);

    // Building 2F shifts rooftop_solar from floor 2 to floor 3
    expect(grid.buildFloor(2, 3).ok).toBe(true);
    expect(grid.getRooftopFloor()).toBe(3);
    expect(grid.getRooms().find((r) => r.type === 'rooftop_solar')?.floor).toBe(3);

    // Expansion gates
    expect(grid.expandPlot(10, 3).ok).toBe(false);
    expect(grid.expandPlot(8, 3).ok).toBe(true);
    expect(grid.expandPlot(10, 4).ok).toBe(true);
    expect(grid.getPlotWidth()).toBe(10);
  });
});
