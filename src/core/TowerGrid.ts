import {
  INITIAL_PLOT_WIDTH,
  INITIAL_POWER_CAPACITY,
  ROOM_CATALOG,
  getStarUnlockRank,
} from './catalog';
import type {
  ActionResult,
  FloorData,
  RoomInstance,
  RoomType,
  SynergyStats,
} from './types';

function rangesOverlap(aStart: number, aWidth: number, bStart: number, bWidth: number): boolean {
  const aEnd = aStart + aWidth;
  const bEnd = bStart + bWidth;
  return aStart < bEnd && bStart < aEnd;
}

export class TowerGrid {
  private plotWidth: number = INITIAL_PLOT_WIDTH;
  private floors: Map<number, FloorData> = new Map();
  private rooms: RoomInstance[] = [];
  private nextRoomSeq = 1;

  getPlotWidth(): number {
    return this.plotWidth;
  }

  getFloors(): FloorData[] {
    return Array.from(this.floors.values())
      .map((f) => ({ ...f }))
      .sort((a, b) => a.floorIndex - b.floorIndex);
  }

  hasFloor(floorIndex: number): boolean {
    return this.floors.get(floorIndex)?.built === true;
  }

  getRooms(): RoomInstance[] {
    return this.rooms.map((r) => ({ ...r }));
  }

  getRoomById(roomId: string): RoomInstance | undefined {
    const room = this.rooms.find((r) => r.id === roomId);
    return room ? { ...room } : undefined;
  }

  getRoomsOnFloor(floorIndex: number): RoomInstance[] {
    return this.rooms.filter((r) => r.floor === floorIndex).map((r) => ({ ...r }));
  }

  getMaxTowerFloor(): number {
    let max = 0;
    for (const f of this.floors.values()) {
      if (f.built && f.floorIndex > max) {
        max = f.floorIndex;
      }
    }
    return max;
  }

  getRooftopFloor(): number {
    return this.getMaxTowerFloor() + 1;
  }

  expandPlot(newWidth: 8 | 10, starRating: number): ActionResult {
    const rank = getStarUnlockRank(starRating);
    if (newWidth === 8 && rank < 3) {
      return { ok: false, reason: 'STAR_RATING_TOO_LOW' };
    }
    if (newWidth === 10 && rank < 4) {
      return { ok: false, reason: 'STAR_RATING_TOO_LOW' };
    }
    if (newWidth <= this.plotWidth) {
      return { ok: false, reason: 'ALREADY_EXPANDED' };
    }
    this.plotWidth = newWidth;
    return { ok: true };
  }

  buildFloor(floorIndex: number, starRating: number): ActionResult {
    if (!Number.isInteger(floorIndex) || floorIndex === 0 || floorIndex < -1) {
      return { ok: false, reason: 'INVALID_FLOOR' };
    }
    if (this.hasFloor(floorIndex)) {
      return { ok: false, reason: 'FLOOR_ALREADY_BUILT' };
    }

    const rank = getStarUnlockRank(starRating);
    if (floorIndex === -1) {
      if (rank < 2) {
        return { ok: false, reason: 'STAR_RATING_TOO_LOW' };
      }
      this.floors.set(-1, { floorIndex: -1, built: true });
      return { ok: true };
    }

    if (floorIndex === 1) {
      this.floors.set(1, { floorIndex: 1, built: true });
      // Shift any rooftop rooms up if needed (none exist before 1F normally)
      return { ok: true };
    }

    if (!this.hasFloor(floorIndex - 1)) {
      return { ok: false, reason: 'PREVIOUS_FLOOR_MISSING' };
    }

    // Shift rooftop facilities sitting on floorIndex up to floorIndex + 1
    for (const room of this.rooms) {
      if (ROOM_CATALOG[room.type].floorConstraint === 'rooftop' && room.floor === floorIndex) {
        room.floor = floorIndex + 1;
      }
    }

    this.floors.set(floorIndex, { floorIndex, built: true });
    return { ok: true };
  }

  placeRoom(
    floorIndex: number,
    startSlot: number,
    type: RoomType,
    starRating: number,
  ): ActionResult<{ room: RoomInstance }> {
    const def = ROOM_CATALOG[type];
    if (!def) {
      return { ok: false, reason: 'UNKNOWN_ROOM_TYPE' };
    }

    const rank = getStarUnlockRank(starRating);
    if (rank < def.unlockStar) {
      return { ok: false, reason: 'STAR_RATING_TOO_LOW' };
    }

    const maxFloor = this.getMaxTowerFloor();
    const rooftopFloor = this.getRooftopFloor();

    switch (def.floorConstraint) {
      case 'ground':
        if (floorIndex !== 1) return { ok: false, reason: 'INVALID_FLOOR' };
        break;
      case 'b1':
        if (floorIndex !== -1) return { ok: false, reason: 'INVALID_FLOOR' };
        break;
      case 'rooftop':
        if (maxFloor < 1 || floorIndex !== rooftopFloor) {
          return { ok: false, reason: 'INVALID_FLOOR' };
        }
        break;
      case 'escalator_1_3':
        if (floorIndex < 1 || floorIndex > 3) {
          return { ok: false, reason: 'INVALID_FLOOR' };
        }
        break;
      case 'upper':
        if (floorIndex < 2) return { ok: false, reason: 'INVALID_FLOOR' };
        break;
      case 'any_tower':
        if (floorIndex < 1) return { ok: false, reason: 'INVALID_FLOOR' };
        break;
    }

    if (def.floorConstraint !== 'rooftop' && !this.hasFloor(floorIndex)) {
      return { ok: false, reason: 'FLOOR_NOT_BUILT' };
    }

    if (!Number.isInteger(startSlot) || startSlot < 0 || startSlot + def.widthSlots > this.plotWidth) {
      return { ok: false, reason: 'OUT_OF_BOUNDS' };
    }

    // Check overlap on target floor
    for (const existing of this.rooms) {
      if (existing.floor === floorIndex && rangesOverlap(startSlot, def.widthSlots, existing.startSlot, existing.widthSlots)) {
        return { ok: false, reason: 'SLOT_OCCUPIED' };
      }
    }

    // Elevator shafts occupy a continuous vertical column across tower floors (>= 1)
    const isShaft = type === 'elevator' || type === 'express_elevator';
    if (isShaft) {
      for (const existing of this.rooms) {
        if (
          existing.floor >= 1 &&
          ROOM_CATALOG[existing.type].floorConstraint !== 'rooftop' &&
          rangesOverlap(startSlot, def.widthSlots, existing.startSlot, existing.widthSlots)
        ) {
          return { ok: false, reason: 'SHAFT_COLUMN_BLOCKED' };
        }
      }
    } else if (floorIndex >= 1 && def.floorConstraint !== 'rooftop') {
      for (const existing of this.rooms) {
        if (
          (existing.type === 'elevator' || existing.type === 'express_elevator') &&
          rangesOverlap(startSlot, def.widthSlots, existing.startSlot, existing.widthSlots)
        ) {
          return { ok: false, reason: 'SHAFT_COLUMN_BLOCKED' };
        }
      }
    }

    // Power check
    if (def.revenueModel !== 'power' && def.powerCost > 0) {
      const { used, capacity } = this.getPowerStats();
      if (used + def.powerCost > capacity) {
        return { ok: false, reason: 'INSUFFICIENT_POWER' };
      }
    }

    const room: RoomInstance = {
      id: `room_${this.nextRoomSeq++}`,
      type,
      floor: floorIndex,
      startSlot,
      widthSlots: def.widthSlots,
      level: 1,
      tenantId: null,
      incidentActive: false,
      scaffoldTimerSec: this.getCrewStats().buildDurationSec,
    };
    this.rooms.push(room);
    return { ok: true, data: { room: { ...room } } };
  }

  getCrewStats(): { maxWorkers: number; buildDurationSec: number } {
    const crewRooms = this.rooms.filter((r) => r.type === 'crew_room');
    let levelSum = 0;
    for (const r of crewRooms) {
      levelSum += r.level;
    }
    const maxWorkers = Math.min(12, 4 + crewRooms.length * 2 + Math.max(0, levelSum - crewRooms.length));
    const buildDurationSec = Math.max(1.2, Math.round((3.2 - levelSum * 0.45) * 10) / 10);
    return { maxWorkers, buildDurationSec };
  }

  upgradeRoom(roomId: string): ActionResult<{ room: RoomInstance }> {
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) {
      return { ok: false, reason: 'ROOM_NOT_FOUND' };
    }
    if (room.level >= 5) {
      return { ok: false, reason: 'MAX_LEVEL' };
    }

    const def = ROOM_CATALOG[room.type];
    const nextLevel = (room.level + 1) as 2 | 3 | 4 | 5;
    const nextLevelDef = def.levels[nextLevel - 1];

    // Lv.4+ mastery for commercial / office / residential rooms requires B1 utility grid
    if (
      nextLevel >= 4 &&
      def.category !== 'utility' &&
      def.category !== 'infrastructure' &&
      def.category !== 'rooftop' &&
      room.type !== 'lobby' &&
      !this.rooms.some((r) => r.type === 'utility_b1')
    ) {
      return { ok: false, reason: 'REQUIRES_UTILITY_B1' };
    }

    if (def.revenueModel !== 'power' && nextLevelDef.powerDelta > 0) {
      const { used, capacity } = this.getPowerStats();
      if (used + nextLevelDef.powerDelta > capacity) {
        return { ok: false, reason: 'INSUFFICIENT_POWER' };
      }
    }

    room.level = nextLevel;
    return { ok: true, data: { room: { ...room } } };
  }

  demolishRoom(roomId: string): ActionResult<{ refund: number }> {
    const idx = this.rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) {
      return { ok: false, reason: 'ROOM_NOT_FOUND' };
    }

    const room = this.rooms[idx];
    if (room.type === 'lobby' && room.floor === 1) {
      return { ok: false, reason: 'CRITICAL_STRUCTURE' };
    }

    if (room.type === 'elevator') {
      const standardElevators = this.rooms.filter((r) => r.type === 'elevator');
      if (standardElevators.length <= 1 && this.getMaxTowerFloor() >= 2) {
        return { ok: false, reason: 'CRITICAL_STRUCTURE' };
      }
    }

    const def = ROOM_CATALOG[room.type];
    let invested = def.buildCost;
    for (let lvl = 2; lvl <= room.level; lvl++) {
      invested += def.levels[lvl - 1].upgradeCost;
    }

    this.rooms.splice(idx, 1);
    return { ok: true, data: { refund: Math.floor(invested * 0.5) } };
  }

  setTenant(roomId: string, tenantId: string | null): ActionResult {
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, reason: 'ROOM_NOT_FOUND' };
    room.tenantId = tenantId;
    return { ok: true };
  }

  setIncident(roomId: string, active: boolean): void {
    const room = this.rooms.find((r) => r.id === roomId);
    if (room) {
      room.incidentActive = active;
    }
  }

  clearScaffolding(dtSec: number): void {
    for (const room of this.rooms) {
      if (room.scaffoldTimerSec && room.scaffoldTimerSec > 0) {
        room.scaffoldTimerSec = Math.max(0, room.scaffoldTimerSec - dtSec);
      }
    }
  }

  getPowerStats(): { used: number; capacity: number } {
    let used = 0;
    let capacity = INITIAL_POWER_CAPACITY;

    for (const room of this.rooms) {
      const def = ROOM_CATALOG[room.type];
      if (def.revenueModel === 'power') {
        capacity += def.levels[room.level - 1].capacity;
      } else {
        let roomPower = def.powerCost;
        for (let lvl = 2; lvl <= room.level; lvl++) {
          roomPower += def.levels[lvl - 1].powerDelta;
        }
        used += Math.max(0, roomPower);
      }
    }

    return { used, capacity };
  }

  computeSynergyBonus(): SynergyStats {
    const apartments = this.rooms.filter((r) => r.type === 'apartment');
    const cafes = this.rooms.filter((r) => r.type === 'cafe');
    const offices = this.rooms.filter((r) => r.type === 'office');
    const minimarkets = this.rooms.filter((r) => r.type === 'minimarket');
    const gardens = this.rooms.filter((r) => r.type === 'rooftop_garden');
    const signs = this.rooms.filter((r) => r.type === 'rooftop_sign');
    const arcades = this.rooms.filter((r) => r.type === 'arcade');

    // Morning Fuel: apartment & cafe within 1 floor
    let hasMorningFuel = false;
    for (const apt of apartments) {
      if (cafes.some((c) => Math.abs(apt.floor - c.floor) <= 1)) {
        hasMorningFuel = true;
        break;
      }
    }

    // Work-Life Balance: office within 1 floor of minimarket or rooftop_garden
    let hasWorkLife = false;
    const amenities = [...minimarkets, ...gardens];
    for (const office of offices) {
      if (amenities.some((a) => Math.abs(office.floor - a.floor) <= 1)) {
        hasWorkLife = true;
        break;
      }
    }

    // Quiet Zone Penalty: apartment directly adjacent horizontally to arcade on same floor
    let noisePenaltyCount = 0;
    for (const apt of apartments) {
      const aptStart = apt.startSlot;
      const aptEnd = apt.startSlot + apt.widthSlots;
      const noisyNeighbor = arcades.some((arc) => {
        if (arc.floor !== apt.floor) return false;
        const arcStart = arc.startSlot;
        const arcEnd = arc.startSlot + arc.widthSlots;
        return aptEnd === arcStart || arcEnd === aptStart;
      });
      if (noisyNeighbor) {
        noisePenaltyCount++;
      }
    }

    let starBonus = 0;
    for (const g of gardens) {
      starBonus += 0.25 * g.level;
    }
    for (const s of signs) {
      starBonus += 0.2 * s.level;
    }

    return {
      rentBonus: hasWorkLife ? 0.2 : 0,
      cafeMorningMultiplier: hasMorningFuel ? 1.25 : 1.0,
      noisePenaltyCount,
      starBonus,
    };
  }

  restoreState(plotWidth: number, floors: FloorData[], rooms: RoomInstance[]): void {
    this.plotWidth = plotWidth;
    this.floors.clear();
    for (const f of floors) {
      this.floors.set(f.floorIndex, { ...f });
    }
    this.rooms = rooms.map((r) => ({ ...r }));
    let maxSeq = 0;
    for (const r of this.rooms) {
      const match = /^room_(\d+)$/.exec(r.id);
      if (match) {
        maxSeq = Math.max(maxSeq, Number(match[1]));
      }
    }
    this.nextRoomSeq = maxSeq + 1;
  }
}
