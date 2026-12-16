import * as THREE from 'three';
import type { ChibiAgent, EngineSnapshot, RoomInstance, RoomType } from '@core/types';
import {
  ThreeToonKit,
  chibiPrefabForAgent,
  drawBadgeCanvas,
  floorTo3dBottomY,
  slotTo3dX,
} from './ThreeToonKit';
import {
  createSpring,
  dampAngle,
  dampValue,
  sampleWindField,
  stepSpring,
  type SpringState,
} from './SpringPhysics';

const BASE_CHIBI_SCALE = 0.84;
const PASSING_GREET_DISTANCE = 0.85;
const WAVE_DURATION_SEC = 1.15;
const WAVE_COOLDOWN_SEC = 6.5;

const UMBRELLA_PALETTE = [
  0xfda4af, // sakura pink
  0x93c5fd, // sky pastel blue
  0xfde68a, // soft butter yellow
  0xc4b5fd, // lavender
  0x86efac, // mint green
];

interface ChibiParts {
  root: THREE.Group;
  legL?: THREE.Object3D;
  legR?: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  body?: THREE.Object3D;
  head?: THREE.Object3D;
  hairTail?: THREE.Object3D;
  ahoge?: THREE.Object3D;
  faceMat?: THREE.MeshBasicMaterial;
  faceUvOffset?: THREE.Vector2;
  umbrellaGroup: THREE.Group;
  hammerGroup: THREE.Group;
  wrenchGroup: THREE.Group;
  bubble?: THREE.Sprite;
  bubbleTex?: THREE.CanvasTexture;
  lastBubbleText: string | null;
  posXSpring: SpringState;
  posYSpring: SpringState;
  headLagZ: SpringState;
  headLagX: SpringState;
  hairLagZ: SpringState;
  hairLagX: SpringState;
  torsoLeanSpring: SpringState;
  squashSpring: SpringState;
  umbrellaSpring: SpringState;
  facing: number;
  walkPhase: number;
  idlePhase: number;
  prevFloor: number;
  prevState: ChibiAgent['state'];
  wasMoving: boolean;
  waveTimer: number;
  waveCooldown: number;
  moodSmileTimer: number;
  waitTimer: number;
  blinkTimer: number;
  blinkCooldown: number;
  seed: number;
  armLX: number;
  armLZ: number;
  armRX: number;
  armRZ: number;
  legLX: number;
  legRX: number;
}

function hashAgentSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function asymmetricStride(phase: number): number {
  // Snappier forward swing with slightly steadier stance push-off
  return (Math.sin(phase) + 0.18 * Math.sin(2 * phase - 0.35)) * 0.56;
}

export class ChibiRenderer {
  public readonly group = new THREE.Group();
  public readonly hitTargets: THREE.Object3D[] = [];

  private readonly kit: ThreeToonKit;
  private chibis = new Map<string, ChibiParts>();
  private elapsedSec = 0;

  private readonly hitBoxGeo = new THREE.BoxGeometry(0.76, 1.42, 0.78);
  private readonly hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });

  private readonly umbrellaShaftGeo: THREE.CylinderGeometry;
  private readonly umbrellaCanopyGeo: THREE.ConeGeometry;
  private readonly umbrellaCapGeo: THREE.ConeGeometry;
  private readonly umbrellaShaftMat: THREE.MeshToonMaterial;
  private readonly umbrellaCapMat: THREE.MeshToonMaterial;
  private readonly umbrellaCanopyMats: THREE.MeshToonMaterial[];

  private readonly toolHandleGeo: THREE.CylinderGeometry;
  private readonly hammerHeadGeo: THREE.BoxGeometry;
  private readonly wrenchJawGeo: THREE.TorusGeometry;
  private readonly toolHandleMat: THREE.MeshToonMaterial;
  private readonly toolSteelMat: THREE.MeshToonMaterial;

  constructor(kit: ThreeToonKit) {
    this.kit = kit;
    this.group.name = 'ChibiRenderer';

    this.umbrellaShaftGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.96, 6);
    this.umbrellaCanopyGeo = new THREE.ConeGeometry(0.56, 0.24, 12, 1, true);
    this.umbrellaCapGeo = new THREE.ConeGeometry(0.09, 0.06, 8);

    this.umbrellaShaftMat = new THREE.MeshToonMaterial({
      color: 0xfffbeb,
      gradientMap: this.kit.gradientMap,
    });
    this.umbrellaCapMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.kit.gradientMap,
    });
    this.umbrellaCanopyMats = UMBRELLA_PALETTE.map(
      (hex) =>
        new THREE.MeshToonMaterial({
          color: hex,
          gradientMap: this.kit.gradientMap,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        }),
    );

    this.toolHandleGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.34, 6);
    this.hammerHeadGeo = new THREE.BoxGeometry(0.18, 0.085, 0.085);
    this.wrenchJawGeo = new THREE.TorusGeometry(0.068, 0.024, 6, 10, Math.PI * 1.45);
    this.toolHandleMat = new THREE.MeshToonMaterial({
      color: 0xd97706,
      gradientMap: this.kit.gradientMap,
    });
    this.toolSteelMat = new THREE.MeshToonMaterial({
      color: 0xe2e8f0,
      gradientMap: this.kit.gradientMap,
    });
  }

  private buildWorkToolGroup(kind: 'hammer' | 'wrench'): THREE.Group {
    const g = new THREE.Group();
    g.name = kind === 'hammer' ? 'ChibiHammer' : 'ChibiWrench';

    const handle = new THREE.Mesh(
      this.toolHandleGeo,
      kind === 'hammer' ? this.toolHandleMat : this.toolSteelMat,
    );
    handle.position.set(0, 0.14, 0.08);
    handle.rotation.x = Math.PI * 0.42;
    g.add(handle);

    if (kind === 'hammer') {
      const head = new THREE.Mesh(this.hammerHeadGeo, this.toolSteelMat);
      head.position.set(0, 0.22, 0.25);
      g.add(head);
    } else {
      const jaw = new THREE.Mesh(this.wrenchJawGeo, this.toolSteelMat);
      jaw.position.set(0, 0.22, 0.24);
      jaw.rotation.y = Math.PI * 0.5;
      g.add(jaw);
    }

    g.position.set(0, -0.22, 0.05);
    g.visible = false;
    return g;
  }

  private buildUmbrellaGroup(seed: number): THREE.Group {
    const umbrellaGroup = new THREE.Group();
    umbrellaGroup.name = 'ChibiUmbrella';

    const shaft = new THREE.Mesh(this.umbrellaShaftGeo, this.umbrellaShaftMat);
    shaft.position.set(0, 0.48, 0);
    shaft.castShadow = false;
    umbrellaGroup.add(shaft);

    const matIndex = Math.floor(seed * this.umbrellaCanopyMats.length) % this.umbrellaCanopyMats.length;
    const canopy = new THREE.Mesh(this.umbrellaCanopyGeo, this.umbrellaCanopyMats[matIndex]);
    canopy.position.set(0, 0.9, 0);
    canopy.castShadow = false;
    umbrellaGroup.add(canopy);

    const cap = new THREE.Mesh(this.umbrellaCapGeo, this.umbrellaCapMat);
    cap.position.set(0, 1.03, 0);
    cap.castShadow = false;
    umbrellaGroup.add(cap);

    umbrellaGroup.position.set(0, -0.24, 0.04);
    umbrellaGroup.scale.setScalar(0.001);
    umbrellaGroup.visible = false;
    return umbrellaGroup;
  }

  private createChibiVisual(agent: ChibiAgent, plotWidth: number): ChibiParts {
    const prefabName = chibiPrefabForAgent(agent);
    const root =
      this.kit.clonePrefab(prefabName) ??
      this.kit.clonePrefab('Chibi_resident') ??
      new THREE.Group();
    root.scale.setScalar(BASE_CHIBI_SCALE);

    let legL: THREE.Object3D | undefined;
    let legR: THREE.Object3D | undefined;
    let armL: THREE.Object3D | undefined;
    let armR: THREE.Object3D | undefined;
    let body: THREE.Object3D | undefined;
    let head: THREE.Object3D | undefined;
    let hairTail: THREE.Object3D | undefined;
    let ahoge: THREE.Object3D | undefined;
    let faceMat: THREE.MeshBasicMaterial | undefined;
    let faceUvOffset: THREE.Vector2 | undefined;

    root.traverse((c) => {
      if (c.name.startsWith('LegL')) legL = c;
      else if (c.name.startsWith('LegR')) legR = c;
      else if (c.name.startsWith('ArmL')) armL = c;
      else if (c.name.startsWith('ArmR')) armR = c;
      else if (c.name.startsWith('Body')) body = c;
      else if (c.name.startsWith('Head')) head = c;
      else if (c.name.startsWith('HairTail')) hairTail = c;
      else if (c.name.startsWith('Ahoge')) ahoge = c;
      else if (
        c instanceof THREE.Mesh &&
        c.name.endsWith('_faceplate') &&
        c.material instanceof THREE.MeshBasicMaterial &&
        c.material.map
      ) {
        faceMat = this.kit.createFaceAtlasMaterial(c.material);
        c.material = faceMat;
        faceUvOffset = (faceMat.userData.uFaceUvOffset as { value: THREE.Vector2 }).value;
      }
    });

    const seed = hashAgentSeed(agent.id);
    const umbrellaGroup = this.buildUmbrellaGroup(seed);
    if (armL) {
      armL.add(umbrellaGroup);
    } else {
      umbrellaGroup.position.set(-0.18, 0.36, 0.08);
      root.add(umbrellaGroup);
    }

    const hammerGroup = this.buildWorkToolGroup('hammer');
    const wrenchGroup = this.buildWorkToolGroup('wrench');
    if (armR) {
      armR.add(hammerGroup);
      armR.add(wrenchGroup);
    } else {
      hammerGroup.position.set(0.18, 0.36, 0.08);
      wrenchGroup.position.set(0.18, 0.36, 0.08);
      root.add(hammerGroup, wrenchGroup);
    }

    const startX = slotTo3dX(agent.slotX, plotWidth);
    const startY = floorTo3dBottomY(agent.floor) + 0.04;
    root.position.set(startX, startY, 0.32);

    const collider = new THREE.Mesh(this.hitBoxGeo, this.hitBoxMat);
    collider.name = `ChibiHit_${agent.id}`;
    collider.position.set(0, 0.66, 0.12);
    collider.userData.hitChibiId = agent.id;
    root.add(collider);
    this.hitTargets.push(collider);

    this.group.add(root);

    return {
      root,
      legL,
      legR,
      armL,
      armR,
      body,
      head,
      hairTail,
      ahoge,
      faceMat,
      faceUvOffset,
      umbrellaGroup,
      hammerGroup,
      wrenchGroup,
      lastBubbleText: null,
      posXSpring: createSpring(startX),
      posYSpring: createSpring(startY),
      headLagZ: createSpring(0),
      headLagX: createSpring(0),
      hairLagZ: createSpring(0),
      hairLagX: createSpring(0),
      torsoLeanSpring: createSpring(0),
      squashSpring: createSpring(1),
      umbrellaSpring: createSpring(0),
      facing: 0.25,
      walkPhase: seed * Math.PI * 2,
      idlePhase: seed * Math.PI * 2,
      prevFloor: agent.floor,
      prevState: agent.state,
      wasMoving: false,
      waveTimer: 0,
      waveCooldown: seed * 1.5,
      moodSmileTimer: 0,
      waitTimer: 0,
      blinkTimer: 0,
      blinkCooldown: 1.5 + seed * 3.8,
      seed,
      armLX: 0,
      armLZ: 0,
      armRX: 0,
      armRZ: 0,
      legLX: 0,
      legRX: 0,
    };
  }

  private updateBubble(parts: ChibiParts, text: string | null): void {
    if (text === parts.lastBubbleText) return;
    parts.lastBubbleText = text;

    if (!text) {
      if (parts.bubble) parts.bubble.visible = false;
      return;
    }

    if (!parts.bubble) {
      const canvas = document.createElement('canvas');
      drawBadgeCanvas(canvas, {
        text,
        bgColor: '#e2e8f0',
        textColor: '#0f172a',
        borderColor: '#d97706',
        fontSize: 24,
        width: 220,
        height: 54,
      });
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true }),
      );
      sprite.scale.set(1.75, 0.44, 1);
      sprite.position.set(0, 1.55, 0.4);
      parts.root.add(sprite);
      parts.bubble = sprite;
      parts.bubbleTex = tex;
    } else if (parts.bubbleTex) {
      const canvas = parts.bubbleTex.image as HTMLCanvasElement;
      drawBadgeCanvas(canvas, {
        text,
        bgColor: '#e2e8f0',
        textColor: '#0f172a',
        borderColor: '#d97706',
        fontSize: 24,
        width: 220,
        height: 54,
      });
      parts.bubbleTex.needsUpdate = true;
      parts.bubble.visible = true;
    }
  }

  private isExposedToRain(
    agent: ChibiAgent,
    snap: EngineSnapshot,
    roomsByFloor: Map<number, RoomInstance[]>,
  ): boolean {
    if (snap.weather !== 'rainy' || agent.state === 'riding_elevator') {
      return false;
    }

    const floorRooms = roomsByFloor.get(agent.floor) ?? [];
    for (const room of floorRooms) {
      if (
        room.type === 'rooftop_garden' &&
        ((agent.slotX >= room.startSlot - 0.15 &&
          agent.slotX <= room.startSlot + room.widthSlots + 0.15) ||
          agent.targetRoomId === room.id)
      ) {
        return true;
      }
    }

    if (agent.floor === 1) {
      const insideAnyRoomOrLobby = floorRooms.some(
        (room) =>
          agent.slotX >= room.startSlot &&
          agent.slotX <= room.startSlot + room.widthSlots,
      );
      return !insideAnyRoomOrLobby;
    }

    return false;
  }

  private triggerPassingGreets(chibis: ChibiAgent[]): void {
    const visible = chibis.filter((a) => a.state !== 'riding_elevator');
    for (let i = 0; i < visible.length; i++) {
      const a = visible[i];
      const partsA = this.chibis.get(a.id);
      if (!partsA) continue;

      for (let j = i + 1; j < visible.length; j++) {
        const b = visible[j];
        if (a.floor !== b.floor) continue;
        const partsB = this.chibis.get(b.id);
        if (!partsB) continue;

        const dist = Math.abs(partsA.posXSpring.value - partsB.posXSpring.value);
        if (dist < PASSING_GREET_DISTANCE) {
          if (partsA.waveCooldown <= 0 && partsA.waveTimer <= 0) {
            partsA.waveTimer = WAVE_DURATION_SEC;
            partsA.waveCooldown = WAVE_COOLDOWN_SEC;
            partsA.moodSmileTimer = Math.max(partsA.moodSmileTimer, 1.4);
          }
          if (partsB.waveCooldown <= 0 && partsB.waveTimer <= 0) {
            partsB.waveTimer = WAVE_DURATION_SEC;
            partsB.waveCooldown = WAVE_COOLDOWN_SEC;
            partsB.moodSmileTimer = Math.max(partsB.moodSmileTimer, 1.4);
          }
        }
      }
    }
  }

  public update(snap: EngineSnapshot, dtSec: number): void {
    const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? Math.min(dtSec, 0.1) : 0;
    this.elapsedSec += safeDt;

    const activeIds = new Set(snap.chibis.map((c) => c.id));
    for (const [id, parts] of this.chibis.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(parts.root);
        parts.faceMat?.dispose();
        if (parts.bubbleTex) parts.bubbleTex.dispose();
        if (parts.bubble) (parts.bubble.material as THREE.SpriteMaterial).dispose();
        this.chibis.delete(id);
      }
    }
    for (let i = this.hitTargets.length - 1; i >= 0; i--) {
      const cid = this.hitTargets[i].userData?.hitChibiId as string | undefined;
      if (!cid || !activeIds.has(cid)) {
        this.hitTargets.splice(i, 1);
      }
    }

    const roomById = new Map<string, RoomInstance>();
    const roomsByFloor = new Map<number, RoomInstance[]>();
    for (const room of snap.rooms) {
      roomById.set(room.id, room);
      const list = roomsByFloor.get(room.floor);
      if (list) list.push(room);
      else roomsByFloor.set(room.floor, [room]);
    }

    // Ensure visuals exist before social proximity check
    for (const agent of snap.chibis) {
      if (!this.chibis.has(agent.id)) {
        this.chibis.set(agent.id, this.createChibiVisual(agent, snap.plotWidth));
      }
    }

    this.triggerPassingGreets(snap.chibis);

    for (const agent of snap.chibis) {
      const parts = this.chibis.get(agent.id);
      if (!parts) continue;

      if (parts.waveTimer > 0) parts.waveTimer = Math.max(0, parts.waveTimer - safeDt);
      if (parts.waveCooldown > 0) parts.waveCooldown = Math.max(0, parts.waveCooldown - safeDt);
      if (parts.moodSmileTimer > 0) parts.moodSmileTimer = Math.max(0, parts.moodSmileTimer - safeDt);
      if (agent.state === 'waiting_elevator') {
        parts.waitTimer += safeDt;
      } else {
        parts.waitTimer = 0;
      }

      // Organic eye blink timer
      if (parts.blinkTimer > 0) {
        parts.blinkTimer = Math.max(0, parts.blinkTimer - safeDt);
      } else {
        parts.blinkCooldown -= safeDt;
        if (parts.blinkCooldown <= 0) {
          parts.blinkTimer = 0.13;
          parts.blinkCooldown = 3.0 + ((parts.seed * 7.3 + this.elapsedSec * 0.37) % 2.8);
        }
      }

      if (agent.state === 'riding_elevator') {
        parts.root.visible = false;
        parts.prevFloor = agent.floor;
        parts.prevState = agent.state;
        parts.wasMoving = false;
        continue;
      }
      parts.root.visible = true;

      const targetX = slotTo3dX(agent.slotX, snap.plotWidth);
      const targetY = floorTo3dBottomY(agent.floor) + 0.04;

      const floorChanged = parts.prevFloor !== agent.floor;
      const exitedElevator = parts.prevState === 'riding_elevator';

      if (
        Math.abs(targetX - parts.posXSpring.value) > 4.0 ||
        Math.abs(targetY - parts.posYSpring.value) > 4.0 ||
        exitedElevator
      ) {
        parts.posXSpring.value = targetX;
        parts.posXSpring.velocity = 0;
        parts.posYSpring.value = targetY;
        parts.posYSpring.velocity = 0;
      }

      const prevVx = parts.posXSpring.velocity;
      const posX = safeDt > 0 ? stepSpring(parts.posXSpring, targetX, 165, 24, safeDt) : parts.posXSpring.value;
      const posY = safeDt > 0 ? stepSpring(parts.posYSpring, targetY, 190, 25, safeDt) : parts.posYSpring.value;
      const vx = parts.posXSpring.velocity;
      const accelX = safeDt > 0 ? (vx - prevVx) / safeDt : 0;
      const dx = targetX - posX;

      const isMoving =
        agent.state === 'walking' ||
        agent.state === 'leaving' ||
        agent.state === 'using_escalator' ||
        Math.abs(dx) > 0.04 ||
        Math.abs(vx) > 0.25;

      // Landing & arrival squash-and-stretch impulses
      if (floorChanged || exitedElevator) {
        parts.squashSpring.velocity -= 4.8;
        parts.moodSmileTimer = Math.max(parts.moodSmileTimer, 0.65);
      } else if (parts.wasMoving && !isMoving) {
        parts.squashSpring.velocity -= 2.8;
      } else if (!parts.wasMoving && isMoving) {
        parts.squashSpring.velocity += 1.6;
      }

      const squashRaw = safeDt > 0
        ? stepSpring(parts.squashSpring, 1.0, 220, 15, safeDt)
        : parts.squashSpring.value;
      const squashY = THREE.MathUtils.clamp(squashRaw, 0.72, 1.28);
      const squashXZ = 1 / Math.sqrt(squashY);
      parts.root.scale.set(
        BASE_CHIBI_SCALE * squashXZ,
        BASE_CHIBI_SCALE * squashY,
        BASE_CHIBI_SCALE * squashXZ,
      );

      // Facing yaw
      const dirSignal = Math.abs(dx) > 0.02 ? dx : vx;
      if (agent.state === 'working_construction') {
        const workDir = agent.targetSlotX - agent.slotX;
        const wantWorkFace = Math.abs(workDir) > 0.05 ? (workDir > 0 ? 0.58 : -0.58) : (parts.seed >= 0.5 ? 0.5 : -0.5);
        parts.facing = safeDt > 0 ? dampAngle(parts.facing, wantWorkFace, 10, safeDt) : wantWorkFace;
      } else if (isMoving && Math.abs(dirSignal) > 0.02) {
        const wantFace = dirSignal > 0 ? 0.42 : -0.42;
        parts.facing = safeDt > 0 ? dampAngle(parts.facing, wantFace, 10, safeDt) : wantFace;
      } else {
        const restFace = parts.facing >= 0 ? 0.14 : -0.14;
        parts.facing = safeDt > 0 ? dampAngle(parts.facing, restFace, 6, safeDt) : restFace;
      }

      const workingHere = agent.state === 'working_construction';
      parts.hammerGroup.visible = workingHere && agent.workTool !== 'wrench';
      parts.wrenchGroup.visible = workingHere && agent.workTool === 'wrench';

      // Wind & umbrella state
      const exposedToRain = this.isExposedToRain(agent, snap, roomsByFloor);
      const wind = sampleWindField(this.elapsedSec, snap.weather, parts.seed * 6.28);
      const umbrellaScale = safeDt > 0
        ? stepSpring(parts.umbrellaSpring, exposedToRain ? 1 : 0, 180, 18, safeDt)
        : parts.umbrellaSpring.value;
      const holdingUmbrella = umbrellaScale > 0.02;

      if (holdingUmbrella) {
        parts.umbrellaGroup.visible = true;
        const clampedScale = THREE.MathUtils.clamp(umbrellaScale, 0.02, 1.15);
        parts.umbrellaGroup.scale.setScalar(clampedScale);
        parts.umbrellaGroup.rotation.x = 0.56 + wind.slantRad * 0.45;
        parts.umbrellaGroup.rotation.z = wind.swayPrimary * 0.18;
      } else {
        parts.umbrellaGroup.visible = false;
      }

      // Target limb & torso transforms
      const cadence = 0.94 + parts.seed * 0.12;
      let targetBodyRotZ = 0;
      let targetBodyRotY = 0;
      let targetBodyScaleY = 1;
      let targetBodyScaleXZ = 1;
      let targetTorsoLean = 0;
      let targetHeadRotY = 0;
      let targetHeadTargetX = 0;
      let targetHeadTargetZ = 0;
      let targetLegLX = 0;
      let targetLegRX = 0;
      let targetArmLX = 0;
      let targetArmLZ = 0;
      let targetArmRX = 0;
      let targetArmRZ = 0;
      let extraPosX = 0;
      let extraPosY = 0;
      let posZ = 0.28;

      if (isMoving) {
        const speedNorm = THREE.MathUtils.clamp(
          Math.max(Math.abs(vx), Math.abs(dx) * 4) / 5.2,
          0.38,
          1.4,
        );
        parts.walkPhase += safeDt * 10.6 * cadence * (0.65 + 0.45 * speedNorm);
        const p = parts.walkPhase;

        const strideL = asymmetricStride(p) * Math.min(1.15, 0.72 + speedNorm * 0.32);
        const strideR = asymmetricStride(p + Math.PI) * Math.min(1.15, 0.72 + speedNorm * 0.32);
        targetLegLX = strideL;
        targetLegRX = strideR;

        // Counter-rotating arms with natural outward anime chibi flare
        targetArmLX = -strideL * 0.88;
        targetArmRX = -strideR * 0.88;
        targetArmLZ = -0.24;
        targetArmRZ = 0.24;

        // Double-frequency weight bounce & pelvis hip sway
        extraPosY = (0.5 - 0.5 * Math.cos(2 * p)) * 0.058 * speedNorm;
        targetBodyRotZ = Math.cos(p) * 0.058 * speedNorm;
        targetBodyRotY = Math.sin(p) * 0.07 * speedNorm;
        targetTorsoLean = THREE.MathUtils.clamp(Math.abs(vx) * 0.03, 0, 0.18);

        // Secondary head lag from stride bounce + lateral inertia
        targetHeadTargetX = -targetTorsoLean * 0.42 + (0.5 - 0.5 * Math.cos(2 * p)) * 0.075;
        targetHeadTargetZ = -targetBodyRotZ * 0.85 + THREE.MathUtils.clamp(accelX * 0.008, -0.1, 0.1);
        targetHeadRotY = Math.sin(p * 0.5) * 0.06;
        posZ = 0.34;
      } else {
        parts.idlePhase += safeDt * (2.1 + parts.seed * 0.35);
        const idle = parts.idlePhase;

        // Gentle breathing baseline
        const breath = Math.sin(idle * 2.1);
        targetBodyScaleY = 1 + breath * 0.022;
        targetBodyScaleXZ = 1 - breath * 0.01;
        extraPosY = breath * 0.008;

        if (agent.state === 'working_construction') {
          // Energetic construction hammering / wrenching swing with clear outward arm arc
          const strikeCycle = (idle * 9.5) % (Math.PI * 2);
          const strike = Math.pow(Math.max(0, Math.sin(strikeCycle)), 2);
          targetArmRX = -2.2 + strike * 1.75;
          targetArmRZ = 0.28;
          targetArmLX = -0.45 + Math.sin(idle * 4.5) * 0.08;
          targetArmLZ = -0.24;
          targetTorsoLean = 0.06 + strike * 0.24;
          targetBodyScaleY = 1 - strike * 0.055;
          targetBodyScaleXZ = 1 + strike * 0.028;
          targetHeadTargetX = 0.06 + strike * 0.11;
          targetHeadRotY = Math.sin(idle * 1.4) * 0.12;
          targetLegLX = 0.08;
          targetLegRX = -0.08;
          posZ = 0.42;
        } else if (agent.state === 'waiting_elevator') {
          // Impatient weight shift leg-to-leg, glance left/right, subtle foot tap
          const shift = Math.sin(idle * 1.45);
          targetBodyRotZ = shift * 0.078;
          extraPosX = shift * 0.024;
          targetHeadRotY = Math.sin(idle * 1.85) * 0.28 + Math.sin(idle * 0.65) * 0.12;
          targetHeadTargetX = Math.sin(idle * 2.4) * 0.04;
          targetHeadTargetZ = -shift * 0.05;

          const tapGate = Math.sin(idle * 1.15) > 0.15 ? 1 : 0;
          targetLegRX = tapGate * -Math.max(0, Math.sin(idle * 9.5)) * 0.17;
          targetLegLX = 0.03;

          targetArmLX = -0.26 + Math.sin(idle * 2.2) * 0.04;
          targetArmRX = -0.26 + Math.sin(idle * 2.8 + 0.6) * 0.07;
          targetArmLZ = -0.22;
          targetArmRZ = 0.22;
          posZ = 0.26;
        } else if (agent.state === 'in_room') {
          const room = agent.targetRoomId ? roomById.get(agent.targetRoomId) : undefined;
          const rType: RoomType | undefined = room?.type;

          if (rType === 'cafe' || rType === 'restaurant') {
            // Seated cozy sip pose!
            extraPosY = -0.11 + breath * 0.006;
            targetLegLX = -0.92;
            targetLegRX = -0.84;
            targetHeadTargetX = Math.sin(idle * 2.6) * 0.075;
            targetHeadRotY = Math.sin(idle * 0.95) * 0.22;
            targetBodyRotZ = Math.sin(idle * 1.1) * 0.035;
            targetArmRX = -0.48 - Math.max(0, Math.sin(idle * 0.85)) * 0.45;
            targetArmLX = -0.24;
            targetArmLZ = -0.24;
            targetArmRZ = 0.24;
          } else if (rType === 'office') {
            // Seated focused desk typing pose!
            extraPosY = -0.11 + breath * 0.005;
            targetLegLX = -0.88;
            targetLegRX = -0.88;
            targetTorsoLean = 0.10;
            targetHeadTargetX = 0.04 + Math.sin(idle * 3.1) * 0.048;
            targetHeadRotY = Math.sin(idle * 0.75) * 0.12;
            targetArmLX = -0.62 + Math.sin(idle * 14.0) * 0.06;
            targetArmRX = -0.62 - Math.sin(idle * 14.0) * 0.06;
            targetArmLZ = -0.18;
            targetArmRZ = 0.18;
          } else if (rType === 'arcade') {
            // Excited arcade sway & button-mashing
            targetBodyRotZ = Math.sin(idle * 3.4) * 0.062;
            targetHeadTargetX = Math.sin(idle * 6.8) * 0.06;
            targetHeadRotY = Math.sin(idle * 1.9) * 0.14;
            targetArmLX = -0.60 + Math.sin(idle * 13.0) * 0.10;
            targetArmRX = -0.60 - Math.sin(idle * 13.0) * 0.10;
            targetArmLZ = -0.20;
            targetArmRZ = 0.20;
          } else if (rType === 'apartment' || rType === 'penthouse') {
            // Relaxed seated living/lounge posture
            extraPosY = -0.08 + breath * 0.007;
            targetLegLX = -0.74;
            targetLegRX = -0.66;
            targetHeadRotY = Math.sin(idle * 0.95) * 0.18;
            targetHeadTargetX = Math.sin(idle * 1.9) * 0.042;
            targetBodyRotZ = Math.sin(idle * 1.0) * 0.028;
            targetArmLX = -0.14 + Math.sin(idle * 1.3) * 0.04;
            targetArmRX = -0.14 - Math.sin(idle * 1.3) * 0.04;
            targetArmLZ = -0.26;
            targetArmRZ = 0.26;
          } else {
            // Relaxed standing / browsing / rooftop breathing & head sway
            targetHeadRotY = Math.sin(idle * 0.95) * 0.18;
            targetHeadTargetX = Math.sin(idle * 1.9) * 0.042;
            targetBodyRotZ = Math.sin(idle * 1.0) * 0.028;
            targetArmLX = -0.10 + Math.sin(idle * 1.3) * 0.04;
            targetArmRX = -0.10 - Math.sin(idle * 1.3) * 0.04;
            targetArmLZ = -0.26;
            targetArmRZ = 0.26;
          }
          posZ = 0.22;
        } else {
          // Brief pause while walking/leaving
          targetHeadRotY = Math.sin(idle * 1.1) * 0.14;
          targetHeadTargetX = Math.sin(idle * 2.0) * 0.03;
          targetArmLZ = -0.25;
          targetArmRZ = 0.25;
          posZ = 0.28;
        }
      }

      // Rain umbrella arm pose overrides ArmL gently
      if (holdingUmbrella) {
        targetArmLX = -0.64 + (isMoving ? Math.sin(parts.walkPhase) * 0.04 : 0);
        targetArmLZ = -0.22;
      }

      // Passing greet friendly wave overrides ArmR + adds cheerful head tilt
      if (parts.waveTimer > 0) {
        const waveEnv = Math.min(1, parts.waveTimer * 3.2);
        targetArmRX = -2.15 * waveEnv + targetArmRX * (1 - waveEnv);
        targetArmRZ = (0.48 + Math.sin(this.elapsedSec * 16 + parts.idlePhase) * 0.28) * waveEnv;
        targetHeadTargetZ += 0.12 * waveEnv;
      }

      // Cheerful mood smile bounce
      if (parts.moodSmileTimer > 0) {
        extraPosY += Math.abs(Math.sin(this.elapsedSec * 9.5 + parts.idlePhase)) * 0.022;
        targetHeadTargetZ += Math.sin(this.elapsedSec * 7.0 + parts.idlePhase) * 0.04;
      }

      // Step secondary springs (torso lean + head lag + trailing hair/ahoge inertia)
      const torsoLean = safeDt > 0
        ? stepSpring(parts.torsoLeanSpring, targetTorsoLean, 130, 14, safeDt)
        : parts.torsoLeanSpring.value;
      const headPitch = safeDt > 0
        ? stepSpring(parts.headLagX, targetHeadTargetX, 110, 11, safeDt)
        : parts.headLagX.value;
      const headRoll = safeDt > 0
        ? stepSpring(parts.headLagZ, targetHeadTargetZ + (exposedToRain ? wind.swaySecondary * 0.04 : 0), 95, 10, safeDt)
        : parts.headLagZ.value;

      const targetHairX = (isMoving ? -0.18 - Math.abs(Math.sin(parts.walkPhase)) * 0.12 : -0.04) + (exposedToRain ? wind.swayPrimary * 0.14 : 0);
      const targetHairZ = THREE.MathUtils.clamp(-vx * 0.055 + wind.swaySecondary * 0.06, -0.28, 0.28);
      const hairPitch = safeDt > 0 ? stepSpring(parts.hairLagX, targetHairX, 85, 8.5, safeDt) : parts.hairLagX.value;
      const hairRoll = safeDt > 0 ? stepSpring(parts.hairLagZ, targetHairZ, 80, 8.0, safeDt) : parts.hairLagZ.value;

      // Update dynamic 2x2 face atlas expression (GLTF V=0 is top: Normal=(0,0), Blink=(0.5,0), Happy=(0,0.5), Tired=(0.5,0.5))
      if (parts.faceUvOffset) {
        const room = agent.targetRoomId ? roomById.get(agent.targetRoomId) : undefined;
        const inFunRoom =
          agent.state === 'in_room' &&
          (room?.type === 'cafe' || room?.type === 'restaurant' || room?.type === 'arcade' || room?.type === 'rooftop_garden');
        if (parts.blinkTimer > 0) {
          parts.faceUvOffset.set(0.5, 0.0);
        } else if (parts.moodSmileTimer > 0 || parts.waveTimer > 0 || inFunRoom) {
          parts.faceUvOffset.set(0.0, 0.5);
        } else if (parts.waitTimer > 4.5 || snap.minuteOfDay >= 21 * 60) {
          parts.faceUvOffset.set(0.5, 0.5);
        } else {
          parts.faceUvOffset.set(0.0, 0.0);
        }
      }

      // Smoothly damp limbs
      const limbLambda = safeDt > 0 ? 18 : 0;
      if (safeDt > 0) {
        parts.legLX = dampValue(parts.legLX, targetLegLX, limbLambda, safeDt);
        parts.legRX = dampValue(parts.legRX, targetLegRX, limbLambda, safeDt);
        parts.armLX = dampValue(parts.armLX, targetArmLX, limbLambda, safeDt);
        parts.armLZ = dampValue(parts.armLZ, targetArmLZ, limbLambda, safeDt);
        parts.armRX = dampValue(parts.armRX, targetArmRX, limbLambda, safeDt);
        parts.armRZ = dampValue(parts.armRZ, targetArmRZ, limbLambda, safeDt);
      }

      parts.root.position.set(posX + extraPosX, posY + extraPosY, posZ);
      parts.root.rotation.y = parts.facing;

      if (parts.legL) parts.legL.rotation.x = parts.legLX;
      if (parts.legR) parts.legR.rotation.x = parts.legRX;

      if (parts.armL) {
        parts.armL.rotation.x = parts.armLX;
        parts.armL.rotation.z = parts.armLZ;
      }
      if (parts.armR) {
        parts.armR.rotation.x = parts.armRX;
        parts.armR.rotation.z = parts.armRZ;
      }

      if (parts.body) {
        parts.body.rotation.x = torsoLean;
        parts.body.rotation.y = safeDt > 0
          ? dampValue(parts.body.rotation.y, targetBodyRotY, 12, safeDt)
          : targetBodyRotY;
        parts.body.rotation.z = safeDt > 0
          ? dampValue(parts.body.rotation.z, targetBodyRotZ, 14, safeDt)
          : targetBodyRotZ;
        parts.body.scale.set(targetBodyScaleXZ, targetBodyScaleY, targetBodyScaleXZ);
      }

      if (parts.head) {
        parts.head.rotation.x = headPitch;
        parts.head.rotation.y = safeDt > 0
          ? dampValue(parts.head.rotation.y, targetHeadRotY, 10, safeDt)
          : targetHeadRotY;
        parts.head.rotation.z = headRoll;
      }

      if (parts.hairTail) {
        parts.hairTail.rotation.x = hairPitch;
        parts.hairTail.rotation.z = hairRoll;
      }
      if (parts.ahoge) {
        parts.ahoge.rotation.x = hairPitch * 0.85;
        parts.ahoge.rotation.z = hairRoll * 1.15;
      }

      let displayBubble = agent.bubbleText;
      if (!displayBubble) {
        const room = agent.targetRoomId ? roomById.get(agent.targetRoomId) : undefined;
        const pulseSlot = Math.floor(this.elapsedSec * 0.25 + parts.seed * 12) % 4 === 0;
        if (parts.waitTimer > 5.0) {
          displayBubble = '💧';
        } else if (snap.minuteOfDay >= 21 * 60 + 30 && pulseSlot) {
          displayBubble = '💤';
        } else if (agent.state === 'in_room' && room && pulseSlot) {
          if (room.type === 'cafe' || room.type === 'restaurant') displayBubble = '☕';
          else if (room.type === 'arcade') displayBubble = '🎮';
          else if (room.type === 'office') displayBubble = '💻';
          else if (room.type === 'rooftop_garden') displayBubble = '🌸';
          else if (parts.moodSmileTimer > 0) displayBubble = '♥';
        }
      }
      this.updateBubble(parts, displayBubble);

      parts.prevFloor = agent.floor;
      parts.prevState = agent.state;
      parts.wasMoving = isMoving;
    }
  }

  public dispose(): void {
    for (const parts of this.chibis.values()) {
      this.group.remove(parts.root);
      parts.faceMat?.dispose();
      if (parts.bubbleTex) parts.bubbleTex.dispose();
      if (parts.bubble) (parts.bubble.material as THREE.SpriteMaterial).dispose();
    }
    this.chibis.clear();
    this.hitTargets.length = 0;

    this.hitBoxGeo.dispose();
    this.hitBoxMat.dispose();
    this.umbrellaShaftGeo.dispose();
    this.umbrellaCanopyGeo.dispose();
    this.umbrellaCapGeo.dispose();
    this.umbrellaShaftMat.dispose();
    this.umbrellaCapMat.dispose();
    for (const mat of this.umbrellaCanopyMats) {
      mat.dispose();
    }
    this.toolHandleGeo.dispose();
    this.hammerHeadGeo.dispose();
    this.wrenchJawGeo.dispose();
    this.toolHandleMat.dispose();
    this.toolSteelMat.dispose();
  }
}
