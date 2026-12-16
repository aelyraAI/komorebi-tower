import {
  ROOM_CATALOG,
  STREET_VISITOR_PROFILES,
  getCharacterProfileById,
  getFloorLocationBonus,
} from './catalog';
export { STREET_VISITOR_PROFILES };
import { EscalatorSystem } from './EscalatorSystem';
import type { ElevatorSystem } from './ElevatorSystem';
import type { TowerGrid } from './TowerGrid';
import type {
  ChatterEntry,
  ChibiAgent,
  ChibiProfile,
  FxEvent,
  GamePhase,
  RoomInstance,
  RoomType,
  WeatherType,
} from './types';

const WALK_SPEED_SLOTS_PER_SEC = 2.2;
const ESCALATOR_SPEED_FLOORS_PER_SEC = 1.4;
const BASE_VISITOR_MOOD = 80;
const MAX_ACTIVE_WORKERS = 6;
const COMMERCIAL_ROOM_TYPES: RoomType[] = ['cafe', 'minimarket', 'restaurant', 'arcade'];
const AMBIENT_GREET_BUBBLES = ['♪', '✨', '☺', '👋'] as const;
const WORKER_ROSTER = [
  { name: 'Bima "Mandor" Sato', tool: 'hammer' as const },
  { name: 'Riku Takahashi', tool: 'wrench' as const },
  { name: 'Tetsu Kobayashi', tool: 'hammer' as const },
] as const;

export function getChibiProfileById(profileId: string): ChibiProfile | undefined {
  return getCharacterProfileById(profileId);
}

interface AgentMeta {
  escalatorProgress: number;
  purchasedRooms: Set<string>;
  complainedThisWait: boolean;
  lastWaitRoomId: string | null;
  speedMultiplier: number;
  ambientGreetCooldownSec: number;
  ambientBubbleTimerSec: number;
}

export interface ChibiStepResult {
  instantIncome: number;
  chatter: ChatterEntry[];
  almanacMet: string[];
  fxEvents: FxEvent[];
}

export class ChibiAgentSystem {
  private agents: ChibiAgent[] = [];
  private meta: Map<string, AgentMeta> = new Map();
  private nextAgentSeq = 1;
  private nextChatterSeq = 1;
  private nextFxSeq = 1;
  private rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  getAgents(): ChibiAgent[] {
    return this.agents.map((a) => ({
      ...a,
      escalatorPath: [...a.escalatorPath],
    }));
  }

  reset(): void {
    this.agents = [];
    this.meta.clear();
    this.nextAgentSeq = 1;
    this.nextChatterSeq = 1;
    this.nextFxSeq = 1;
  }

  getCommercialVisitProbability(
    roomType: RoomType,
    phase: GamePhase,
    weather: WeatherType,
  ): number {
    let base = 0.2;
    switch (roomType) {
      case 'cafe':
        base = phase === 'morning' ? 0.65 : phase === 'afternoon' ? 0.5 : 0.25;
        break;
      case 'minimarket':
        base = phase === 'evening' ? 0.55 : 0.45;
        break;
      case 'restaurant':
        base = phase === 'evening' || phase === 'afternoon' ? 0.55 : 0.2;
        break;
      case 'arcade':
        base = phase === 'night' || phase === 'evening' ? 0.6 : 0.2;
        break;
      default:
        base = 0.15;
        break;
    }

    if (weather === 'rainy' && (roomType === 'cafe' || roomType === 'minimarket')) {
      return base * 1.3;
    }
    return base;
  }

  spawnStreetVisitor(
    grid: TowerGrid,
    phase: GamePhase,
    weather: WeatherType,
    preferredRoomId?: string,
  ): ChibiAgent | null {
    if (!grid.hasFloor(1)) {
      return null;
    }

    const rooms = grid.getRooms();
    const lobby = rooms.find((r) => r.type === 'lobby' && r.floor === 1);
    const spawnSlotX = lobby ? lobby.startSlot + 0.5 : 0.5;

    let targetRoom: RoomInstance | undefined;
    if (preferredRoomId) {
      targetRoom = rooms.find((r) => r.id === preferredRoomId);
    } else {
      const commercial = rooms.filter((r) => COMMERCIAL_ROOM_TYPES.includes(r.type));
      const pool = commercial.length > 0 ? commercial : lobby ? [lobby] : [];
      if (pool.length === 0) {
        return null;
      }
      targetRoom = this.pickWeightedRoom(pool, phase, weather);
    }

    if (!targetRoom) {
      return null;
    }

    const profileIndex = Math.floor(this.rng() * STREET_VISITOR_PROFILES.length) % STREET_VISITOR_PROFILES.length;
    const profile = STREET_VISITOR_PROFILES[profileIndex];
    const startMood = weather === 'sakura'
      ? Math.min(100, Math.round(BASE_VISITOR_MOOD * 1.1))
      : BASE_VISITOR_MOOD;

    const agent: ChibiAgent = {
      id: `chibi_${this.nextAgentSeq++}`,
      profileId: profile.id,
      name: profile.name,
      role: profile.role,
      isResident: false,
      homeRoomId: null,
      state: 'walking',
      floor: 1,
      slotX: spawnSlotX,
      targetFloor: targetRoom.floor,
      targetSlotX: targetRoom.startSlot + targetRoom.widthSlots * 0.5,
      targetRoomId: targetRoom.id,
      mood: startMood,
      bubbleText: targetRoom.floor !== 1 ? `${targetRoom.floor}F` : null,
      elevatorShaftId: null,
      escalatorPath: [],
      hairColor: profile.hairColor,
      outfitColor: profile.outfitColor,
      hairStyle: profile.hairStyle,
      skinTone: profile.skinTone,
      modelPrefab: profile.modelPrefab,
      stayTimerSec: 0,
    };

    this.agents.push(agent);
    this.meta.set(agent.id, {
      escalatorProgress: 0,
      purchasedRooms: new Set(),
      complainedThisWait: false,
      lastWaitRoomId: null,
      speedMultiplier: 0.92 + this.rng() * 0.2,
      ambientGreetCooldownSec: 0,
      ambientBubbleTimerSec: 0,
    });

    return { ...agent, escalatorPath: [...agent.escalatorPath] };
  }

  dispatchConstructionCrew(params: {
    floor: number;
    startSlot: number;
    widthSlots: number;
    roomId: string | null;
    durationSec: number;
    kind: 'build_room' | 'build_floor' | 'repair';
    maxWorkers?: number;
  }): ChibiAgent[] {
    const center = params.startSlot + params.widthSlots * 0.5;
    const maxCap = Math.max(2, params.maxWorkers ?? MAX_ACTIVE_WORKERS);
    const offsets =
      params.kind === 'repair'
        ? [0]
        : maxCap >= 8 && params.widthSlots >= 3
          ? [-params.widthSlots * 0.3, 0, params.widthSlots * 0.3]
          : params.widthSlots >= 2
            ? [-params.widthSlots * 0.28, params.widthSlots * 0.28]
            : [-0.35, 0.35];

    // Cap simultaneous active workers to crew capacity to avoid crowding
    const existingWorkers = this.agents.filter((a) => a.isWorker);
    let excess = existingWorkers.length + offsets.length - maxCap;
    if (excess > 0) {
      const dropIds = new Set<string>();
      for (const w of existingWorkers) {
        if (excess <= 0) break;
        dropIds.add(w.id);
        this.meta.delete(w.id);
        excess--;
      }
      this.agents = this.agents.filter((a) => !dropIds.has(a.id));
    }

    const hanaBusy = this.agents.some((a) => a.isWorker && a.profileId === 'vis_hana');
    const hanaProfile = getCharacterProfileById('vis_hana');
    const spawned: ChibiAgent[] = [];

    offsets.forEach((offset, idx) => {
      const useHana = params.kind !== 'repair' && idx === 0 && !hanaBusy && Boolean(hanaProfile);
      const crewPick = WORKER_ROSTER[(this.nextAgentSeq + idx) % WORKER_ROSTER.length];
      const workSlotX = Math.max(0.25, center + offset);

      const agent: ChibiAgent = {
        id: `chibi_${this.nextAgentSeq++}`,
        profileId: useHana ? 'vis_hana' : 'worker_crew',
        name: useHana && hanaProfile ? hanaProfile.name : crewPick.name,
        role:
          params.kind === 'repair'
            ? 'Teknisi Perbaikan Menara'
            : useHana
              ? 'Arsitek & Mandor Proyek'
              : 'Pekerja Pembangunan Komorebi',
        isResident: false,
        isWorker: true,
        workTool: params.kind === 'repair' ? 'wrench' : useHana ? 'hammer' : crewPick.tool,
        homeRoomId: null,
        state: 'working_construction',
        floor: params.floor,
        slotX: workSlotX,
        targetFloor: params.floor,
        targetSlotX: center,
        targetRoomId: params.roomId,
        mood: 92,
        bubbleText: params.kind === 'repair' ? '🔧' : idx === 0 ? '🔨' : '📐',
        elevatorShaftId: null,
        escalatorPath: [],
        hairColor: useHana && hanaProfile ? hanaProfile.hairColor : '#78350f',
        outfitColor: useHana && hanaProfile ? hanaProfile.outfitColor : '#f59e0b',
        hairStyle: useHana && hanaProfile ? hanaProfile.hairStyle : 'short',
        skinTone: useHana && hanaProfile ? hanaProfile.skinTone : '#F3D4BA',
        modelPrefab: useHana ? 'Chibi_hana' : 'Chibi_worker',
        stayTimerSec: params.durationSec,
      };

      this.agents.push(agent);
      this.meta.set(agent.id, {
        escalatorProgress: 0,
        purchasedRooms: new Set(),
        complainedThisWait: false,
        lastWaitRoomId: null,
        speedMultiplier: 1.15,
        ambientGreetCooldownSec: 0,
        ambientBubbleTimerSec: 0,
      });
      spawned.push({ ...agent, escalatorPath: [] });
    });

    return spawned;
  }

  syncTenants(grid: TowerGrid): void {
    const rooms = grid.getRooms();
    const rentedRooms = rooms.filter(
      (r) => ROOM_CATALOG[r.type].requiresTenant && r.tenantId !== null,
    );
    const rentedRoomIds = new Set(rentedRooms.map((r) => r.id));

    // Remove resident agents whose rooms were demolished or evicted
    this.agents = this.agents.filter((a) => {
      if (!a.isResident) return true;
      const keep = a.homeRoomId !== null && rentedRoomIds.has(a.homeRoomId);
      if (!keep) {
        this.meta.delete(a.id);
      }
      return keep;
    });

    // Ensure at least one resident chibi exists for each rented room
    for (const room of rentedRooms) {
      const existing = this.agents.find((a) => a.isResident && a.homeRoomId === room.id);
      if (existing) continue;

      const profile = getChibiProfileById(room.tenantId!);
      if (!profile) continue;

      const lobby = rooms.find((r) => r.type === 'lobby' && r.floor === 1);
      const startFloor = grid.hasFloor(1) ? 1 : room.floor;
      const startSlotX = lobby && startFloor === 1 ? lobby.startSlot + 0.5 : room.startSlot + 0.5;

      const agent: ChibiAgent = {
        id: `chibi_${this.nextAgentSeq++}`,
        profileId: profile.id,
        name: profile.name,
        role: profile.role,
        isResident: true,
        homeRoomId: room.id,
        state: 'walking',
        floor: startFloor,
        slotX: startSlotX,
        targetFloor: room.floor,
        targetSlotX: room.startSlot + room.widthSlots * 0.5,
        targetRoomId: room.id,
        mood: BASE_VISITOR_MOOD,
        bubbleText: startFloor !== room.floor ? `${room.floor}F` : null,
        elevatorShaftId: null,
        escalatorPath: [],
        hairColor: profile.hairColor,
        outfitColor: profile.outfitColor,
        hairStyle: profile.hairStyle,
        skinTone: profile.skinTone,
        modelPrefab: profile.modelPrefab,
        stayTimerSec: 0,
      };

      this.agents.push(agent);
      this.meta.set(agent.id, {
        escalatorProgress: 0,
        purchasedRooms: new Set(),
        complainedThisWait: false,
        lastWaitRoomId: null,
        speedMultiplier: 0.92 + this.rng() * 0.2,
        ambientGreetCooldownSec: 0,
        ambientBubbleTimerSec: 0,
      });
    }
  }

  step(
    dtSec: number,
    grid: TowerGrid,
    elevator: ElevatorSystem,
    phase: GamePhase,
    weather: WeatherType,
    day = 1,
    minuteOfDay = 360,
  ): ChibiStepResult {
    const result: ChibiStepResult = {
      instantIncome: 0,
      chatter: [],
      almanacMet: [],
      fxEvents: [],
    };

    if (dtSec <= 0) {
      return result;
    }

    const elevEvents = elevator.step(dtSec, grid);
    const boardedIds = new Set(elevEvents.boarded.map((b) => b.chibiId));
    const alightedMap = new Map(elevEvents.alighted.map((a) => [a.chibiId, a]));
    const shafts = elevator.getShafts();
    const shaftById = new Map(shafts.map((s) => [s.id, s]));
    const synergy = grid.computeSynergyBonus();
    const socialRooms = grid
      .getRooms()
      .filter((r) => r.type === 'cafe' || r.type === 'lobby');

    const toRemove = new Set<string>();

    for (const agent of this.agents) {
      const m = this.meta.get(agent.id) ?? {
        escalatorProgress: 0,
        purchasedRooms: new Set<string>(),
        complainedThisWait: false,
        lastWaitRoomId: null,
        speedMultiplier: 1.0,
        ambientGreetCooldownSec: 0,
        ambientBubbleTimerSec: 0,
      };
      this.meta.set(agent.id, m);

      if (m.ambientGreetCooldownSec > 0) {
        m.ambientGreetCooldownSec = Math.max(0, m.ambientGreetCooldownSec - dtSec);
      }
      if (m.ambientBubbleTimerSec > 0) {
        m.ambientBubbleTimerSec = Math.max(0, m.ambientBubbleTimerSec - dtSec);
        if (
          m.ambientBubbleTimerSec <= 0 &&
          agent.bubbleText !== null &&
          ((AMBIENT_GREET_BUBBLES as readonly string[]).includes(agent.bubbleText) ||
            agent.bubbleText === '👍')
        ) {
          agent.bubbleText = null;
        }
      }

      if (weather === 'sakura' && agent.state === 'in_room') {
        agent.mood = Math.min(100, agent.mood + dtSec * 1.2);
      }

      if (agent.state === 'waiting_elevator') {
        if (boardedIds.has(agent.id)) {
          agent.state = 'riding_elevator';
          agent.bubbleText = `${agent.targetFloor}F`;
          m.complainedThisWait = false;
          continue;
        }

        const shaft = agent.elevatorShaftId ? shaftById.get(agent.elevatorShaftId) : undefined;
        if (shaft && shaft.passengers.includes(agent.id)) {
          agent.state = 'riding_elevator';
          agent.bubbleText = `${agent.targetFloor}F`;
          m.complainedThisWait = false;
          continue;
        }

        if (agent.elevatorShaftId) {
          const status = elevator.getQueueStatusForFloor(agent.elevatorShaftId, agent.floor);
          if (status === 'red') {
            agent.mood = Math.max(0, agent.mood - 8 * dtSec);
            agent.bubbleText = '💢';
            if (!m.complainedThisWait) {
              m.complainedThisWait = true;
              result.chatter.push(
                this.makeChatter(
                  day,
                  minuteOfDay,
                  agent,
                  2,
                  'negative',
                  `Antrean lift di ${agent.floor}F terlalu lama!`,
                  `Elevator wait at ${agent.floor}F is way too long!`,
                ),
              );
              result.fxEvents.push({
                id: `fx_${this.nextFxSeq++}`,
                type: 'alert',
                floor: agent.floor,
                slotX: agent.slotX,
                text: '💢',
              });
            }
          } else if (status === 'green') {
            agent.mood = Math.min(100, agent.mood + 0.5 * dtSec);
          }
        }
        continue;
      }

      if (agent.state === 'riding_elevator') {
        const alighted = alightedMap.get(agent.id);
        const shaft = agent.elevatorShaftId ? shaftById.get(agent.elevatorShaftId) : undefined;
        if (shaft) {
          agent.floor = Math.round(shaft.currentFloorFloat);
          agent.slotX = shaft.startSlot + 0.5;
        }
        if (alighted) {
          agent.floor = alighted.floor;
          agent.elevatorShaftId = null;
          agent.state = agent.targetRoomId === null && agent.targetFloor === 1 ? 'leaving' : 'walking';
          agent.bubbleText = agent.mood < 45 ? '💢' : null;
        } else if (shaft && !shaft.passengers.includes(agent.id) && Math.round(shaft.currentFloorFloat) === agent.targetFloor) {
          agent.floor = agent.targetFloor;
          agent.elevatorShaftId = null;
          agent.state = agent.targetRoomId === null && agent.targetFloor === 1 ? 'leaving' : 'walking';
          agent.bubbleText = null;
        }
        continue;
      }

      if (agent.state === 'using_escalator') {
        m.escalatorProgress += ESCALATOR_SPEED_FLOORS_PER_SEC * dtSec;
        const idx = Math.floor(m.escalatorProgress);
        if (idx >= agent.escalatorPath.length - 1) {
          agent.floor = agent.targetFloor;
          agent.escalatorPath = [];
          m.escalatorProgress = 0;
          agent.state = agent.targetRoomId === null && agent.targetFloor === 1 ? 'leaving' : 'walking';
          agent.bubbleText = null;
        } else {
          agent.floor = agent.escalatorPath[idx];
        }
        continue;
      }

      if (agent.state === 'working_construction') {
        const room = agent.targetRoomId ? grid.getRoomById(agent.targetRoomId) : undefined;
        if (room && (room.scaffoldTimerSec ?? 0) > 0) {
          agent.stayTimerSec = Math.max(agent.stayTimerSec, room.scaffoldTimerSec!);
        }
        agent.stayTimerSec -= dtSec;
        if (agent.stayTimerSec <= 0) {
          agent.bubbleText = '👍';
          m.ambientBubbleTimerSec = 1.6;
          if (agent.floor === 1) {
            agent.state = 'leaving';
            agent.targetFloor = 1;
            agent.targetSlotX = 0.25;
            agent.targetRoomId = null;
          } else {
            agent.state = 'walking';
            agent.targetFloor = 1;
            agent.targetSlotX = 0.25;
            agent.targetRoomId = null;
          }
        }
        continue;
      }

      if (agent.state === 'in_room') {
        agent.stayTimerSec -= dtSec;
        if (agent.stayTimerSec <= 0) {
          this.assignNextRoutine(agent, grid, phase, weather, m);
        }
        continue;
      }

      // 'walking' or 'leaving'
      if (agent.floor !== agent.targetFloor) {
        this.routeVertically(agent, grid, elevator, dtSec, m);
        continue;
      }

      const moved = this.walkToward(agent, agent.targetSlotX, dtSec, m.speedMultiplier);
      if (moved) {
        if (agent.state === 'leaving') {
          toRemove.add(agent.id);
          continue;
        }

        const room = agent.targetRoomId ? grid.getRoomById(agent.targetRoomId) : undefined;
        agent.state = 'in_room';
        agent.stayTimerSec = agent.isResident ? 5.0 : 3.5;

        if (room) {
          if (room.type === 'apartment' && synergy.noisePenaltyCount > 0) {
            agent.mood = Math.max(0, agent.mood - 15 * 0.25);
            agent.bubbleText = '💢';
          }

          if (
            COMMERCIAL_ROOM_TYPES.includes(room.type) &&
            !room.incidentActive &&
            !m.purchasedRooms.has(room.id)
          ) {
            m.purchasedRooms.add(room.id);
            const def = ROOM_CATALOG[room.type];
            const levelMult = def.levels[room.level - 1].incomeMultiplier;
            const floorMult = getFloorLocationBonus(room.type, room.floor).multiplier;
            const morningBoost =
              room.type === 'cafe' && phase === 'morning' ? synergy.cafeMorningMultiplier : 1;
            const income = Math.round(def.baseInstantIncome * levelMult * floorMult * morningBoost);

            if (income > 0) {
              result.instantIncome += income;
              result.almanacMet.push(agent.profileId);
              agent.bubbleText = room.type === 'cafe' ? '☕' : '★';
              result.fxEvents.push({
                id: `fx_${this.nextFxSeq++}`,
                type: 'coin',
                floor: room.floor,
                slotX: agent.slotX,
                value: income,
                text: `+¥${income}`,
              });
              result.chatter.push(
                this.buildPositiveReview(day, minuteOfDay, agent, room.type),
              );
            }
          } else if (room.type === 'lobby' && !m.purchasedRooms.has(room.id)) {
            m.purchasedRooms.add(room.id);
            result.almanacMet.push(agent.profileId);
          }
        }
      }
    }

    if (toRemove.size > 0) {
      this.agents = this.agents.filter((a) => !toRemove.has(a.id));
      for (const id of toRemove) {
        this.meta.delete(id);
      }
    }

    // Cheerful ambient bubble reactions when chibis cross paths in Cafe or Lobby
    if (socialRooms.length > 0 && this.agents.length >= 2) {
      for (const agent of this.agents) {
        if (
          (agent.state !== 'walking' && agent.state !== 'in_room') ||
          agent.bubbleText !== null ||
          agent.mood < 65
        ) {
          continue;
        }
        const m = this.meta.get(agent.id);
        if (!m || m.ambientGreetCooldownSec > 0) continue;

        const inSocialRoom = socialRooms.some(
          (r) =>
            r.floor === agent.floor &&
            agent.slotX >= r.startSlot &&
            agent.slotX <= r.startSlot + r.widthSlots,
        );
        if (!inSocialRoom) continue;

        const hasNeighbor = this.agents.some(
          (other) =>
            other.id !== agent.id &&
            other.floor === agent.floor &&
            (other.state === 'walking' || other.state === 'in_room') &&
            Math.abs(other.slotX - agent.slotX) < 0.75,
        );
        if (!hasNeighbor) continue;

        m.ambientGreetCooldownSec = 9.0;
        if (this.rng() < 0.35) {
          const idx = Math.floor(this.rng() * AMBIENT_GREET_BUBBLES.length) % AMBIENT_GREET_BUBBLES.length;
          agent.bubbleText = AMBIENT_GREET_BUBBLES[idx];
          m.ambientBubbleTimerSec = 1.8;
        }
      }
    }

    return result;
  }

  private routeVertically(
    agent: ChibiAgent,
    grid: TowerGrid,
    elevator: ElevatorSystem,
    dtSec: number,
    m: AgentMeta,
  ): void {
    const escPath = EscalatorSystem.findEscalatorPath(grid, agent.floor, agent.targetFloor);
    if (escPath && escPath.length >= 2) {
      const escRoom = grid.getRoomsOnFloor(agent.floor).find((r) => r.type === 'escalator');
      if (escRoom) {
        const escSlot = escRoom.startSlot + 0.5;
        if (this.walkToward(agent, escSlot, dtSec, m.speedMultiplier)) {
          agent.state = 'using_escalator';
          agent.escalatorPath = escPath;
          m.escalatorProgress = 0;
          agent.bubbleText = `${agent.targetFloor}F`;
        }
        return;
      }
    }

    const shafts = elevator.getShafts();
    const compatible = shafts.filter(
      (s) =>
        elevator.canServeFloor(s, agent.floor) && elevator.canServeFloor(s, agent.targetFloor),
    );

    if (compatible.length === 0) {
      // No vertical shaft reaches target; stay on current floor or leave cleanly
      agent.targetFloor = agent.floor;
      agent.state = 'in_room';
      agent.stayTimerSec = 1.5;
      return;
    }

    compatible.sort(
      (a, b) =>
        Math.abs(a.startSlot + 0.5 - agent.slotX) - Math.abs(b.startSlot + 0.5 - agent.slotX),
    );
    const chosen = compatible[0];
    const shaftSlot = chosen.startSlot + 0.5;

    if (this.walkToward(agent, shaftSlot, dtSec, m.speedMultiplier)) {
      const requestedShaftId = elevator.requestRide(
        agent.id,
        agent.floor,
        agent.targetFloor,
        chosen.id,
      );
      if (requestedShaftId) {
        agent.state = 'waiting_elevator';
        agent.elevatorShaftId = requestedShaftId;
        agent.bubbleText = `${agent.targetFloor}F`;
        m.complainedThisWait = false;
      }
    }
  }

  private walkToward(
    agent: ChibiAgent,
    targetX: number,
    dtSec: number,
    speedMultiplier = 1,
  ): boolean {
    const diff = targetX - agent.slotX;
    const maxStep = WALK_SPEED_SLOTS_PER_SEC * speedMultiplier * dtSec;
    if (Math.abs(diff) <= maxStep) {
      agent.slotX = targetX;
      return true;
    }
    agent.slotX += Math.sign(diff) * maxStep;
    return false;
  }

  private assignNextRoutine(
    agent: ChibiAgent,
    grid: TowerGrid,
    phase: GamePhase,
    weather: WeatherType,
    m: AgentMeta,
  ): void {
    const rooms = grid.getRooms();
    const lobby = rooms.find((r) => r.type === 'lobby' && r.floor === 1);

    if (!agent.isResident) {
      agent.state = 'leaving';
      agent.targetFloor = 1;
      agent.targetSlotX = lobby ? lobby.startSlot + 0.5 : 0.5;
      agent.targetRoomId = null;
      agent.bubbleText = null;
      return;
    }

    // Resident routine: visit commercial room or return home
    m.purchasedRooms.clear();
    const commercial = rooms.filter((r) => COMMERCIAL_ROOM_TYPES.includes(r.type));
    const homeRoom = agent.homeRoomId ? grid.getRoomById(agent.homeRoomId) : undefined;

    if (phase === 'night' && homeRoom && agent.targetRoomId !== homeRoom.id) {
      agent.state = 'walking';
      agent.targetFloor = homeRoom.floor;
      agent.targetSlotX = homeRoom.startSlot + homeRoom.widthSlots * 0.5;
      agent.targetRoomId = homeRoom.id;
      agent.bubbleText = homeRoom.floor !== agent.floor ? `${homeRoom.floor}F` : null;
      return;
    }

    if (commercial.length > 0 && this.rng() < 0.65) {
      const target = this.pickWeightedRoom(commercial, phase, weather);
      agent.state = 'walking';
      agent.targetFloor = target.floor;
      agent.targetSlotX = target.startSlot + target.widthSlots * 0.5;
      agent.targetRoomId = target.id;
      agent.bubbleText = target.floor !== agent.floor ? `${target.floor}F` : null;
      return;
    }

    if (homeRoom) {
      agent.state = 'walking';
      agent.targetFloor = homeRoom.floor;
      agent.targetSlotX = homeRoom.startSlot + homeRoom.widthSlots * 0.5;
      agent.targetRoomId = homeRoom.id;
      agent.bubbleText = homeRoom.floor !== agent.floor ? `${homeRoom.floor}F` : null;
    } else {
      agent.stayTimerSec = 3;
    }
  }

  private pickWeightedRoom(
    rooms: RoomInstance[],
    phase: GamePhase,
    weather: WeatherType,
  ): RoomInstance {
    const weights = rooms.map((r) => this.getCommercialVisitProbability(r.type, phase, weather));
    const total = weights.reduce((sum, w) => sum + w, 0);
    if (total <= 0) {
      return rooms[0];
    }
    let roll = this.rng() * total;
    for (let i = 0; i < rooms.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        return rooms[i];
      }
    }
    return rooms[rooms.length - 1];
  }

  private buildPositiveReview(
    day: number,
    minuteOfDay: number,
    agent: ChibiAgent,
    roomType: RoomType,
  ): ChatterEntry {
    const rating = agent.mood >= 85 ? 5 : 4;
    if (roomType === 'cafe') {
      return this.makeChatter(
        day,
        minuteOfDay,
        agent,
        rating,
        'positive',
        '★★★★☆ Kopi matcha & roti kafenya hangat banget!',
        '★★★★☆ Warm matcha latte & fresh bakery pastries!',
      );
    }
    if (roomType === 'minimarket') {
      return this.makeChatter(
        day,
        minuteOfDay,
        agent,
        rating,
        'positive',
        '★★★★☆ Konbini lengkap dan praktis di dalam gedung!',
        '★★★★☆ Super convenient konbini right inside the tower!',
      );
    }
    if (roomType === 'restaurant') {
      return this.makeChatter(
        day,
        minuteOfDay,
        agent,
        5,
        'positive',
        '★★★★★ Makan malam dengan pemandangan kota yang memukau!',
        '★★★★★ Amazing dinner with a sparkling skyline view!',
      );
    }
    return this.makeChatter(
      day,
      minuteOfDay,
      agent,
      rating,
      'positive',
      '★★★★☆ Arcade-nya seru buat melepas penat!',
      '★★★★☆ Super fun arcade to unwind after work!',
    );
  }

  private makeChatter(
    day: number,
    minuteOfDay: number,
    agent: ChibiAgent,
    rating: number,
    sentiment: 'positive' | 'neutral' | 'negative',
    idText: string,
    enText: string,
  ): ChatterEntry {
    return {
      id: `chat_${this.nextChatterSeq++}`,
      day,
      minuteOfDay,
      chibiName: agent.name,
      role: agent.role,
      rating,
      sentiment,
      text: { id: idText, en: enText },
    };
  }
}
