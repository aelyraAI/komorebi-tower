import { ROOM_CATALOG } from './catalog';
import type { TowerGrid } from './TowerGrid';
import type { ElevatorQueueEntry, ElevatorShaft, QueueStatus } from './types';

const DOOR_DWELL_SEC = 0.8;
const BASE_STD_SPEED_FLOORS_PER_SEC = 1.5;
const BASE_EXP_SPEED_FLOORS_PER_SEC = 3.0;

export interface ElevatorStepEvents {
  alighted: Array<{ chibiId: string; shaftId: string; floor: number }>;
  boarded: Array<{ chibiId: string; shaftId: string; floor: number }>;
  arrivedFloors: Array<{ shaftId: string; floor: number }>;
  redQueueAlerts: Array<{ shaftId: string; floor: number; maxWaitSec: number }>;
}

export class ElevatorSystem {
  private shafts: Map<string, ElevatorShaft> = new Map();
  private passengerDestinations: Map<string, number> = new Map();

  constructor(grid?: TowerGrid) {
    if (grid) {
      this.syncFromGrid(grid);
    }
  }

  syncFromGrid(grid: TowerGrid): void {
    const rooms = grid
      .getRooms()
      .filter((r) => r.type === 'elevator' || r.type === 'express_elevator');
    const activeIds = new Set(rooms.map((r) => r.id));

    for (const existingId of this.shafts.keys()) {
      if (!activeIds.has(existingId)) {
        const removed = this.shafts.get(existingId);
        if (removed) {
          for (const pid of removed.passengers) {
            this.passengerDestinations.delete(pid);
          }
        }
        this.shafts.delete(existingId);
      }
    }

    for (const room of rooms) {
      const def = ROOM_CATALOG[room.type];
      const capacity = def.levels[room.level - 1].capacity;
      const existing = this.shafts.get(room.id);
      if (existing) {
        existing.level = room.level;
        existing.capacity = capacity;
        existing.startSlot = room.startSlot;
      } else {
        this.shafts.set(room.id, {
          id: room.id,
          startSlot: room.startSlot,
          isExpress: room.type === 'express_elevator',
          level: room.level,
          currentFloorFloat: 1,
          targetFloor: 1,
          direction: 0,
          doorTimerSec: 0,
          capacity,
          passengers: [],
          queueByFloor: {},
        });
      }
    }
  }

  getShafts(): ElevatorShaft[] {
    return Array.from(this.shafts.values()).map((s) => ({
      ...s,
      passengers: [...s.passengers],
      queueByFloor: Object.fromEntries(
        Object.entries(s.queueByFloor).map(([k, v]) => [k, v.map((q) => ({ ...q }))]),
      ),
    }));
  }

  canServeFloor(shaft: ElevatorShaft, floor: number): boolean {
    if (shaft.isExpress) {
      return floor === 1 || floor >= 4;
    }
    return floor >= 1;
  }

  requestRide(
    chibiId: string,
    fromFloor: number,
    toFloor: number,
    shaftId?: string,
  ): string | null {
    if (fromFloor === toFloor) {
      return null;
    }

    let chosen: ElevatorShaft | null = null;
    if (shaftId) {
      const candidate = this.shafts.get(shaftId);
      if (
        candidate &&
        this.canServeFloor(candidate, fromFloor) &&
        this.canServeFloor(candidate, toFloor)
      ) {
        chosen = candidate;
      }
    } else {
      let bestScore = Infinity;
      for (const shaft of this.shafts.values()) {
        if (!this.canServeFloor(shaft, fromFloor) || !this.canServeFloor(shaft, toFloor)) {
          continue;
        }
        const totalQueue = Object.values(shaft.queueByFloor).reduce(
          (sum, list) => sum + list.length,
          0,
        );
        const distance = Math.abs(shaft.currentFloorFloat - fromFloor);
        const score = totalQueue * 2 + shaft.passengers.length + distance * 0.25;
        if (score < bestScore) {
          bestScore = score;
          chosen = shaft;
        }
      }
    }

    if (!chosen) {
      return null;
    }

    if (chosen.passengers.includes(chibiId)) {
      return chosen.id;
    }

    const queue = (chosen.queueByFloor[fromFloor] ??= []);
    if (!queue.some((entry) => entry.chibiId === chibiId)) {
      queue.push({ chibiId, toFloor, waitedSec: 0 });
    }

    return chosen.id;
  }

  getQueueStatusForFloor(shaftId: string, floor: number): QueueStatus {
    const shaft = this.shafts.get(shaftId);
    if (!shaft) return 'green';
    const queue = shaft.queueByFloor[floor];
    if (!queue || queue.length === 0) return 'green';

    let maxWait = 0;
    for (const item of queue) {
      if (item.waitedSec > maxWait) {
        maxWait = item.waitedSec;
      }
    }

    if (maxWait > 12) return 'red';
    if (maxWait >= 5) return 'yellow';
    return 'green';
  }

  step(dtSec: number, grid: TowerGrid): ElevatorStepEvents {
    this.syncFromGrid(grid);

    const events: ElevatorStepEvents = {
      alighted: [],
      boarded: [],
      arrivedFloors: [],
      redQueueAlerts: [],
    };

    if (dtSec <= 0) {
      return events;
    }

    for (const shaft of this.shafts.values()) {
      this.advanceQueueTimers(shaft, dtSec, events);
      this.stepShaft(shaft, dtSec, events);
    }

    return events;
  }

  restoreShafts(shafts: ElevatorShaft[], destinations?: Record<string, number>): void {
    this.shafts.clear();
    this.passengerDestinations.clear();
    for (const s of shafts) {
      this.shafts.set(s.id, {
        ...s,
        passengers: [...s.passengers],
        queueByFloor: Object.fromEntries(
          Object.entries(s.queueByFloor).map(([k, v]) => [k, v.map((q) => ({ ...q }))]),
        ),
      });
    }
    if (destinations) {
      for (const [k, v] of Object.entries(destinations)) {
        this.passengerDestinations.set(k, v);
      }
    }
  }

  private advanceQueueTimers(
    shaft: ElevatorShaft,
    dtSec: number,
    events: ElevatorStepEvents,
  ): void {
    for (const [floorKey, queue] of Object.entries(shaft.queueByFloor)) {
      if (!queue || queue.length === 0) continue;
      let maxWait = 0;
      for (const entry of queue) {
        entry.waitedSec += dtSec;
        if (entry.waitedSec > maxWait) {
          maxWait = entry.waitedSec;
        }
      }
      if (maxWait > 12) {
        events.redQueueAlerts.push({
          shaftId: shaft.id,
          floor: Number(floorKey),
          maxWaitSec: maxWait,
        });
      }
    }
  }

  private getShaftSpeed(shaft: ElevatorShaft): number {
    const def = ROOM_CATALOG[shaft.isExpress ? 'express_elevator' : 'elevator'];
    const mult = def.levels[shaft.level - 1].incomeMultiplier;
    const base = shaft.isExpress
      ? BASE_EXP_SPEED_FLOORS_PER_SEC
      : BASE_STD_SPEED_FLOORS_PER_SEC;
    return base * mult;
  }

  private stepShaft(
    shaft: ElevatorShaft,
    dtSec: number,
    events: ElevatorStepEvents,
  ): void {
    if (shaft.doorTimerSec > 0) {
      shaft.doorTimerSec = Math.max(0, shaft.doorTimerSec - dtSec);
      if (shaft.doorTimerSec > 0) {
        return;
      }
    }

    const nearFloor = Math.round(shaft.currentFloorFloat);
    const isAtExactFloor = Math.abs(shaft.currentFloorFloat - nearFloor) < 1e-4;

    if (isAtExactFloor) {
      shaft.currentFloorFloat = nearFloor;
      this.serviceFloorIfNeeded(shaft, nearFloor, events);
      if (shaft.doorTimerSec > 0) {
        return;
      }
    }

    this.updateDirectionAndTarget(shaft);

    if (shaft.direction === 0 || shaft.targetFloor === shaft.currentFloorFloat) {
      return;
    }

    const maxMove = this.getShaftSpeed(shaft) * dtSec;
    const diff = shaft.targetFloor - shaft.currentFloorFloat;

    if (Math.abs(diff) <= maxMove) {
      const arrivedFloor = shaft.targetFloor;
      shaft.currentFloorFloat = arrivedFloor;
      events.arrivedFloors.push({ shaftId: shaft.id, floor: arrivedFloor });
      this.serviceFloorIfNeeded(shaft, arrivedFloor, events);
      this.updateDirectionAndTarget(shaft);
    } else {
      shaft.currentFloorFloat += Math.sign(diff) * maxMove;
    }
  }

  private serviceFloorIfNeeded(
    shaft: ElevatorShaft,
    floor: number,
    events: ElevatorStepEvents,
  ): void {
    let didActivity = false;

    // 1. Alight passengers whose destination is this floor
    if (shaft.passengers.length > 0) {
      const remaining: string[] = [];
      for (const chibiId of shaft.passengers) {
        const dest = this.passengerDestinations.get(chibiId);
        if (dest === floor) {
          this.passengerDestinations.delete(chibiId);
          events.alighted.push({ chibiId, shaftId: shaft.id, floor });
          didActivity = true;
        } else {
          remaining.push(chibiId);
        }
      }
      shaft.passengers = remaining;
    }

    // 2. Align direction before boarding if turnaround reached or cab is idle
    this.resolveTurnaroundDirectionAtFloor(shaft, floor);

    // 3. Board waiting riders at `floor`
    const queue = shaft.queueByFloor[floor];
    if (queue && queue.length > 0 && shaft.passengers.length < shaft.capacity) {
      const kept: ElevatorQueueEntry[] = [];
      for (const rider of queue) {
        if (shaft.passengers.length >= shaft.capacity) {
          kept.push(rider);
          continue;
        }

        const riderDir: -1 | 1 = rider.toFloor > floor ? 1 : -1;
        if (shaft.direction === 0) {
          shaft.direction = riderDir;
        }

        if (riderDir === shaft.direction) {
          shaft.passengers.push(rider.chibiId);
          this.passengerDestinations.set(rider.chibiId, rider.toFloor);
          events.boarded.push({ chibiId: rider.chibiId, shaftId: shaft.id, floor });
          didActivity = true;
        } else {
          kept.push(rider);
        }
      }

      if (kept.length > 0) {
        shaft.queueByFloor[floor] = kept;
      } else {
        delete shaft.queueByFloor[floor];
      }
    }

    if (didActivity) {
      shaft.doorTimerSec = DOOR_DWELL_SEC;
    }
  }

  private resolveTurnaroundDirectionAtFloor(shaft: ElevatorShaft, floor: number): void {
    const queueAtFloor = shaft.queueByFloor[floor] ?? [];

    if (shaft.direction === 1) {
      const hasHigherDest = shaft.passengers.some(
        (id) => (this.passengerDestinations.get(id) ?? floor) > floor,
      );
      const hasHigherQueue =
        shaft.passengers.length < shaft.capacity &&
        this.hasNonEmptyQueueInDirection(shaft, floor, 1);
      const hasUpAtFloor =
        shaft.passengers.length < shaft.capacity &&
        queueAtFloor.some((q) => q.toFloor > floor);

      if (!hasHigherDest && !hasHigherQueue && !hasUpAtFloor) {
        const hasLowerDest = shaft.passengers.some(
          (id) => (this.passengerDestinations.get(id) ?? floor) < floor,
        );
        const hasLowerQueue = this.hasNonEmptyQueueInDirection(shaft, floor, -1);
        const hasDownAtFloor = queueAtFloor.some((q) => q.toFloor < floor);
        shaft.direction = hasLowerDest || hasLowerQueue || hasDownAtFloor ? -1 : 0;
      }
    } else if (shaft.direction === -1) {
      const hasLowerDest = shaft.passengers.some(
        (id) => (this.passengerDestinations.get(id) ?? floor) < floor,
      );
      const hasLowerQueue =
        shaft.passengers.length < shaft.capacity &&
        this.hasNonEmptyQueueInDirection(shaft, floor, -1);
      const hasDownAtFloor =
        shaft.passengers.length < shaft.capacity &&
        queueAtFloor.some((q) => q.toFloor < floor);

      if (!hasLowerDest && !hasLowerQueue && !hasDownAtFloor) {
        const hasHigherDest = shaft.passengers.some(
          (id) => (this.passengerDestinations.get(id) ?? floor) > floor,
        );
        const hasHigherQueue = this.hasNonEmptyQueueInDirection(shaft, floor, 1);
        const hasUpAtFloor = queueAtFloor.some((q) => q.toFloor > floor);
        shaft.direction = hasHigherDest || hasHigherQueue || hasUpAtFloor ? 1 : 0;
      }
    }
  }

  private hasNonEmptyQueueInDirection(
    shaft: ElevatorShaft,
    fromFloat: number,
    dir: -1 | 1,
  ): boolean {
    for (const [k, list] of Object.entries(shaft.queueByFloor)) {
      if (!list || list.length === 0) continue;
      const f = Number(k);
      if (dir === 1 && f > fromFloat + 1e-4) return true;
      if (dir === -1 && f < fromFloat - 1e-4) return true;
    }
    return false;
  }

  private updateDirectionAndTarget(shaft: ElevatorShaft): void {
    const pos = shaft.currentFloorFloat;

    const passengerTargets = shaft.passengers
      .map((id) => this.passengerDestinations.get(id))
      .filter((f): f is number => f !== undefined);

    const queueFloors = Object.entries(shaft.queueByFloor)
      .filter(([, list]) => list && list.length > 0)
      .map(([k]) => Number(k));

    if (passengerTargets.length === 0 && queueFloors.length === 0) {
      shaft.direction = 0;
      shaft.targetFloor = Math.round(pos);
      return;
    }

    // If idle, pick nearest request
    if (shaft.direction === 0) {
      const all = [...passengerTargets, ...queueFloors];
      let nearest = all[0];
      let bestDist = Math.abs(nearest - pos);
      for (const f of all) {
        const d = Math.abs(f - pos);
        if (d < bestDist) {
          bestDist = d;
          nearest = f;
        }
      }
      if (Math.abs(nearest - pos) < 1e-4) {
        shaft.targetFloor = Math.round(pos);
        return;
      }
      shaft.direction = nearest > pos ? 1 : -1;
    }

    const canBoardMore = shaft.passengers.length < shaft.capacity;

    const tryFindTargetInDir = (dir: -1 | 1): number | null => {
      const aheadPassengers = passengerTargets.filter((f) =>
        dir === 1 ? f > pos + 1e-4 : f < pos - 1e-4,
      );
      const aheadQueues = canBoardMore
        ? queueFloors.filter((f) => (dir === 1 ? f > pos + 1e-4 : f < pos - 1e-4))
        : [];

      if (aheadPassengers.length === 0 && aheadQueues.length === 0) {
        return null;
      }

      // Stop at nearest passenger exit or nearest queue with same-direction rider or turnaround peak
      const stopCandidates: number[] = [...aheadPassengers];
      if (aheadQueues.length > 0) {
        // Nearest same-direction queue
        for (const f of aheadQueues) {
          const list = shaft.queueByFloor[f] ?? [];
          if (list.some((q) => (dir === 1 ? q.toFloor > f : q.toFloor < f))) {
            stopCandidates.push(f);
          }
        }
        // Always include the furthest queue floor so turnaround requests aren't starved
        const furthestQueue =
          dir === 1 ? Math.max(...aheadQueues) : Math.min(...aheadQueues);
        stopCandidates.push(furthestQueue);
      }

      return dir === 1
        ? Math.min(...stopCandidates)
        : Math.max(...stopCandidates);
    };

    const targetInDir = tryFindTargetInDir(shaft.direction);
    if (targetInDir !== null) {
      shaft.targetFloor = targetInDir;
      return;
    }

    // Reverse direction if requests exist behind
    const reverseDir: -1 | 1 = shaft.direction === 1 ? -1 : 1;
    const targetInReverse = tryFindTargetInDir(reverseDir);
    if (targetInReverse !== null) {
      shaft.direction = reverseDir;
      shaft.targetFloor = targetInReverse;
      return;
    }

    // Request is at current floor
    shaft.direction = 0;
    shaft.targetFloor = Math.round(pos);
  }
}
