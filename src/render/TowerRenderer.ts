import * as THREE from 'three';
import { FACADE_SKINS, FLOOR_BUILD_COST, ROOM_CATALOG } from '@core/catalog';
import type { EngineSnapshot, RoomInstance, RoomType } from '@core/types';
import {
  createSpring,
  dampValue,
  sampleWindField,
  stepSpring,
  type SpringState,
} from './SpringPhysics';
import {
  DEPTH_3D,
  FLOOR_3D,
  SLOT_3D,
  ThreeToonKit,
  drawBadgeCanvas,
  floorTo3dBottomY,
  floorTo3dCenterY,
  slotTo3dX,
} from './ThreeToonKit';

export interface TowerRendererCallbacks {
  onPlotClick?: (floorIndex: number, slotIndex: number) => void;
  onRoomClick?: (roomId: string) => void;
  onEmptySlotClick?: (floorIndex: number, slotIndex: number) => void;
  onBuildFloorClick?: (nextFloor: number) => void;
  onChibiClick?: (agentId: string) => void;
}

export type TowerHitAction =
  | { kind: 'plot'; floorIndex: number; slotIndex: number }
  | { kind: 'room'; roomId: string }
  | { kind: 'empty_slot'; floorIndex: number; slotIndex: number }
  | { kind: 'build_floor'; nextFloor: number };

interface CachedBadge {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
  lastKey: string;
}

interface WindowGlowAccent {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  phaseSeed: number;
}

const ROOM_DROP_START_Y = 1.4;
const FLOOR_DROP_START_Y = 1.4;

const OPEN_AIR_OR_TRANSIT_ROOMS = new Set<RoomType>([
  'elevator',
  'express_elevator',
  'escalator',
  'rooftop_solar',
  'rooftop_garden',
  'rooftop_sign',
]);

function hashRoomSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return (Math.abs(h) % 628) * 0.01;
}

export class TowerRenderer {
  public readonly group = new THREE.Group();
  public readonly hitTargets: THREE.Object3D[] = [];

  private readonly kit: ThreeToonKit;
  private readonly callbacks: TowerRendererCallbacks;

  private structureGroup = new THREE.Group();
  private roomsGroup = new THREE.Group();
  private overlaysGroup = new THREE.Group();

  private roomObjects = new Map<string, THREE.Group>();
  private roomSignatures = new Map<string, string>();
  private roomBadges = new Map<string, CachedBadge>();
  private roomDropSprings = new Map<string, SpringState>();
  private roomSquashSprings = new Map<string, SpringState>();
  private roomImpacted = new Set<string>();
  private roomBasePos = new Map<string, { x: number; yBot: number }>();
  private roomWindowGlows = new Map<string, WindowGlowAccent>();
  private knownRoomIds = new Set<string>();

  private floorGroups = new Map<number, THREE.Group>();
  private floorDropSprings = new Map<number, SpringState>();
  private knownBuiltFloors = new Set<number>();
  private hasInitializedScene = false;

  private activeTool: RoomType | null = null;
  private selectedRoomId: string | null = null;
  private showcaseOnly = false;
  private lastStructureHash = '';
  private craneGroup: THREE.Group | null = null;
  private craneBaseY = 0;
  private craneAngleSpring = createSpring(0);
  private scaffoldMeshes: THREE.Mesh[] = [];
  private incidentBeacons: THREE.Mesh[] = [];
  private slotHighlightMeshes: THREE.Mesh[] = [];
  private sharedGlowGeo = new THREE.PlaneGeometry(1, 1);
  private sharedPoleGeo = new THREE.BoxGeometry(0.08, FLOOR_3D * 0.9, 0.08);
  private sharedCrownGeo = new THREE.OctahedronGeometry(0.16, 0);
  private sharedBeaconGeo = new THREE.SphereGeometry(0.13, 10, 10);
  private sharedScafMat = new THREE.MeshToonMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.78,
  });
  private sharedScafPoleMat = new THREE.MeshToonMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.85,
  });
  private sharedLv2TrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0x92400e,
    emissiveIntensity: 0.45,
    metalness: 0.35,
    roughness: 0.35,
  });
  private sharedLv3TrimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    metalness: 0.45,
    roughness: 0.25,
  });
  private sharedLv4TrimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    metalness: 0.4,
    roughness: 0.25,
  });
  private sharedLv5TrimMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    metalness: 0.65,
    roughness: 0.2,
  });
  private sharedBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
  });

  constructor(kit: ThreeToonKit, callbacks: TowerRendererCallbacks = {}) {
    this.kit = kit;
    this.callbacks = callbacks;
    this.group.name = 'TowerRenderer';

    this.group.add(this.structureGroup);
    this.group.add(this.roomsGroup);
    this.group.add(this.overlaysGroup);
  }

  public hasActiveTool(): boolean {
    return this.activeTool !== null;
  }

  public setShowcaseOnly(enabled: boolean): void {
    if (this.showcaseOnly !== enabled) {
      this.showcaseOnly = enabled;
      this.lastStructureHash = '';
      this.roomSignatures.clear();
      if (enabled) {
        for (const sp of this.roomDropSprings.values()) {
          sp.value = 0;
          sp.velocity = 0;
        }
        for (const sq of this.roomSquashSprings.values()) {
          sq.value = 1;
          sq.velocity = 0;
        }
        for (const fs of this.floorDropSprings.values()) {
          fs.value = 0;
          fs.velocity = 0;
        }
      } else {
        this.hasInitializedScene = false;
        this.knownRoomIds.clear();
        this.knownBuiltFloors.clear();
      }
    }
  }

  public setInteractionState(activeTool: RoomType | null, selectedRoomId: string | null): void {
    if (this.activeTool !== activeTool || this.selectedRoomId !== selectedRoomId) {
      this.activeTool = activeTool;
      this.selectedRoomId = selectedRoomId;
      this.lastStructureHash = '';
    }
  }

  public handleHit(action: TowerHitAction): void {
    if (action.kind === 'plot') {
      this.callbacks.onPlotClick?.(action.floorIndex, action.slotIndex);
    } else if (action.kind === 'room') {
      this.callbacks.onRoomClick?.(action.roomId);
    } else if (action.kind === 'empty_slot') {
      this.callbacks.onEmptySlotClick?.(action.floorIndex, action.slotIndex);
    } else if (action.kind === 'build_floor') {
      this.callbacks.onBuildFloorClick?.(action.nextFloor);
    }
  }

  private getBuiltFloors(snap: EngineSnapshot): number[] {
    return snap.floors
      .filter((f) => f.built)
      .map((f) => f.floorIndex)
      .sort((a, b) => a - b);
  }

  private computeMaxTowerFloor(builtFloors: number[]): number {
    let maxF = 0;
    for (const f of builtFloors) {
      if (f > maxF) maxF = f;
    }
    return maxF;
  }

  public update(snap: EngineSnapshot, dtSec: number): void {
    const builtFloors = this.getBuiltFloors(snap);
    const maxFloor = this.computeMaxTowerFloor(builtFloors);
    const skin = FACADE_SKINS.find((s) => s.id === snap.activeFacadeSkin) ?? FACADE_SKINS[0];

    this.syncFloorDropSprings(builtFloors);

    const structureHash = [
      snap.plotWidth,
      builtFloors.join(','),
      snap.activeFacadeSkin,
      this.activeTool ?? 'none',
      this.selectedRoomId ?? 'none',
      snap.rooms.map((r) => `${r.id}:${r.floor}:${r.startSlot}:${r.widthSlots}`).join('|'),
    ].join('#');

    if (structureHash !== this.lastStructureHash) {
      this.lastStructureHash = structureHash;
      this.rebuildStructure(snap, builtFloors, maxFloor, skin.primaryHex, skin.accentHex);
    }

    this.syncRooms(snap);
    this.animateDynamicDetails(snap, dtSec);

    if (!this.showcaseOnly) {
      this.hasInitializedScene = true;
    }
  }

  private syncFloorDropSprings(builtFloors: number[]): void {
    const activeSet = new Set(builtFloors);
    for (const fl of Array.from(this.floorDropSprings.keys())) {
      if (!activeSet.has(fl)) {
        this.floorDropSprings.delete(fl);
        this.knownBuiltFloors.delete(fl);
      }
    }

    for (const fl of builtFloors) {
      if (!this.knownBuiltFloors.has(fl)) {
        this.knownBuiltFloors.add(fl);
        const shouldDrop = !this.showcaseOnly && this.hasInitializedScene;
        this.floorDropSprings.set(fl, createSpring(shouldDrop ? FLOOR_DROP_START_Y : 0));
      } else if (this.showcaseOnly) {
        const sp = this.floorDropSprings.get(fl);
        if (sp) {
          sp.value = 0;
          sp.velocity = 0;
        }
      }
    }
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  }

  private createBadge(
    key: string,
    text: string,
    bgColor: string,
    textColor: string,
    borderColor: string,
    scaleX: number,
    scaleY: number,
    fontSize = 26,
    width = 256,
    height = 64,
  ): CachedBadge {
    const canvas = document.createElement('canvas');
    drawBadgeCanvas(canvas, {
      text,
      bgColor,
      textColor,
      borderColor,
      fontSize,
      width,
      height,
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(scaleX, scaleY, 1);
    return { sprite, texture, material, lastKey: key };
  }

  private rebuildStructure(
    snap: EngineSnapshot,
    builtFloors: number[],
    maxFloor: number,
    primaryHex: number,
    accentHex: number,
  ): void {
    this.clearGroup(this.structureGroup);
    this.clearGroup(this.overlaysGroup);
    this.floorGroups.clear();
    this.hitTargets.length = 0;
    this.slotHighlightMeshes = [];
    this.craneGroup = null;

    const totalW = snap.plotWidth * SLOT_3D;
    const frameMat = new THREE.MeshToonMaterial({
      color: primaryHex,
      gradientMap: this.kit.gradientMap,
    });
    const slabMat = new THREE.MeshToonMaterial({
      color: accentHex,
      gradientMap: this.kit.gradientMap,
    });
    const earthCutMat = new THREE.MeshToonMaterial({
      color: 0x334155,
      gradientMap: this.kit.gradientMap,
    });

    if (maxFloor === 0) {
      // Day 1 Empty Plot
      for (let s = 0; s < snap.plotWidth; s++) {
        const cx = slotTo3dX(s + 0.5, snap.plotWidth);
        const unit = this.kit.clonePrefab('Prop_PlotUnit');
        if (unit) {
          unit.position.set(cx, 0.01, 0);
          this.structureGroup.add(unit);
        }

        const hitMesh = new THREE.Mesh(
          new THREE.BoxGeometry(SLOT_3D * 0.96, FLOOR_3D, DEPTH_3D),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitMesh.position.set(cx, FLOOR_3D * 0.5, 0);
        hitMesh.userData.hitAction = { kind: 'plot', floorIndex: 1, slotIndex: s } satisfies TowerHitAction;
        this.overlaysGroup.add(hitMesh);
        this.hitTargets.push(hitMesh);
      }

      // Holographic dashed/wireframe glow for Floor 1
      const holoGeo = new THREE.BoxGeometry(totalW, FLOOR_3D, DEPTH_3D);
      const edges = new THREE.EdgesGeometry(holoGeo);
      const wire = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
      );
      wire.position.set(0, FLOOR_3D * 0.5, 0);
      this.overlaysGroup.add(wire);

      const ctaBadge = this.createBadge(
        'day1_cta',
        '+ BANGUN LANTAI 1 (LOBBY)',
        '#0ea5e9',
        '#ffffff',
        '#fef3c7',
        5.8,
        1.2,
        28,
        420,
        88,
      );
      ctaBadge.sprite.position.set(0, FLOOR_3D * 0.72, 1.35);
      ctaBadge.sprite.userData.hitAction = { kind: 'plot', floorIndex: 1, slotIndex: 0 } satisfies TowerHitAction;
      this.overlaysGroup.add(ctaBadge.sprite);
      this.hitTargets.push(ctaBadge.sprite);
    } else {
      // Built floors structure + floor tags + empty slot click targets
      for (const floorIdx of builtFloors) {
        const yBot = floorTo3dBottomY(floorIdx);
        const yCenter = floorTo3dCenterY(floorIdx);
        const isB1 = floorIdx < 0;

        const flGroup = new THREE.Group();
        const dropSp = this.floorDropSprings.get(floorIdx);
        if (dropSp) {
          flGroup.position.y = Math.max(-0.06, dropSp.value);
        }

        // Concrete floor slab & sculpted architectural cornice rim
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(totalW + 0.56, 0.14, DEPTH_3D + 0.22),
          isB1 ? earthCutMat : slabMat,
        );
        slab.position.set(0, yBot - 0.05, 0);
        slab.castShadow = true;
        slab.receiveShadow = true;
        flGroup.add(slab);

        if (!isB1) {
          const cornice = new THREE.Mesh(
            new THREE.BoxGeometry(totalW + 0.66, 0.065, DEPTH_3D + 0.30),
            frameMat,
          );
          cornice.position.set(0, yBot - 0.11, 0);
          flGroup.add(cornice);
        }

        // Left & right structural columns with fluted pilasters & exterior utility risers
        const colL = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, FLOOR_3D, DEPTH_3D + 0.22),
          isB1 ? earthCutMat : frameMat,
        );
        colL.position.set(-totalW * 0.5 - 0.14, yCenter, 0);
        colL.castShadow = true;
        flGroup.add(colL);

        const colR = colL.clone();
        colR.position.x = totalW * 0.5 + 0.14;
        flGroup.add(colR);

        if (!isB1) {
          const pilasterL = new THREE.Mesh(
            new THREE.BoxGeometry(0.10, FLOOR_3D * 0.92, 0.18),
            slabMat,
          );
          pilasterL.position.set(-totalW * 0.5 - 0.25, yCenter, DEPTH_3D * 0.35);
          const pilasterR = pilasterL.clone();
          pilasterR.position.x = totalW * 0.5 + 0.25;
          flGroup.add(pilasterL, pilasterR);

          // Ground floor welcoming planter boxes flanking 1F columns
          if (floorIdx === 1) {
            const potMat = new THREE.MeshToonMaterial({ color: 0xc2410c, gradientMap: this.kit.gradientMap });
            const leafMat = new THREE.MeshToonMaterial({ color: 0x4ade80, gradientMap: this.kit.gradientMap });
            for (const sx of [-1, 1] as const) {
              const px = sx * (totalW * 0.5 + 0.58);
              const pot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.42), potMat);
              pot.position.set(px, yBot + 0.14, DEPTH_3D * 0.38);
              const bush = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), leafMat);
              bush.position.set(px, yBot + 0.36, DEPTH_3D * 0.38);
              flGroup.add(pot, bush);
            }
          }
        }

        this.structureGroup.add(flGroup);
        this.floorGroups.set(floorIdx, flGroup);

        // Floor pill indicator on left edge (hidden in Title showcase)
        if (!this.showcaseOnly) {
          const label = floorIdx < 0 ? `B${Math.abs(floorIdx)}` : `${floorIdx}F`;
          const tag = this.createBadge(
            `floor_${floorIdx}`,
            label,
            '#261a14',
            '#fef3c7',
            '#f59e0b',
            1.15,
            0.62,
            28,
            128,
            68,
          );
          tag.sprite.position.set(-totalW * 0.5 - 0.88, yCenter, 0.45);
          this.overlaysGroup.add(tag.sprite);
        }

        // Find occupied slots on this floor
        const occupied = new Set<number>();
        for (const room of snap.rooms) {
          if (room.floor !== floorIdx) continue;
          for (let s = room.startSlot; s < room.startSlot + room.widthSlots; s++) {
            occupied.add(s);
          }
        }

        // Empty slot interactive zones
        for (let s = 0; s < snap.plotWidth; s++) {
          if (occupied.has(s)) continue;
          const cx = slotTo3dX(s + 0.5, snap.plotWidth);
          const showOutline = this.activeTool !== null;
          const slotMat = new THREE.MeshBasicMaterial({
            color: showOutline ? 0x38bdf8 : 0xffffff,
            transparent: true,
            opacity: showOutline ? 0.24 : 0.04,
            depthWrite: false,
          });
          const slotMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(SLOT_3D * 0.9, FLOOR_3D * 0.86),
            slotMat,
          );
          slotMesh.position.set(cx, yCenter, 0.12);
          slotMesh.userData.hitAction = {
            kind: 'empty_slot',
            floorIndex: floorIdx,
            slotIndex: s,
          } satisfies TowerHitAction;
          this.overlaysGroup.add(slotMesh);
          this.hitTargets.push(slotMesh);
          if (showOutline) {
            this.slotHighlightMeshes.push(slotMesh);
          }
        }
      }

      // Top roof cap & + BANGUN XF crane bar
      const nextFloor = maxFloor + 1;
      const topY = floorTo3dBottomY(nextFloor);

      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(totalW + 0.68, 0.16, DEPTH_3D + 0.3),
        slabMat,
      );
      roofCap.position.set(0, topY - 0.06, 0);
      roofCap.castShadow = true;
      roofCap.receiveShadow = true;
      this.structureGroup.add(roofCap);

      // Sleek architectural roof parapet fence rails
      const parapetRail = new THREE.Mesh(
        new THREE.BoxGeometry(totalW + 0.64, 0.06, 0.08),
        frameMat,
      );
      parapetRail.position.set(0, topY + 0.26, DEPTH_3D * 0.5 + 0.08);
      this.structureGroup.add(parapetRail);
      const postCount = Math.max(4, snap.plotWidth + 1);
      for (let i = 0; i < postCount; i++) {
        const px = -totalW * 0.5 - 0.16 + (i / (postCount - 1)) * (totalW + 0.32);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), frameMat);
        post.position.set(px, topY + 0.12, DEPTH_3D * 0.5 + 0.08);
        this.structureGroup.add(post);
      }

      if (!this.showcaseOnly) {
        const buildZone = new THREE.Mesh(
          new THREE.BoxGeometry(totalW * 0.72, 1.0, DEPTH_3D),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        buildZone.position.set(0, topY + 0.75, 0);
        buildZone.userData.hitAction = { kind: 'build_floor', nextFloor } satisfies TowerHitAction;
        this.overlaysGroup.add(buildZone);
        this.hitTargets.push(buildZone);

        const buildBadge = this.createBadge(
          `build_${nextFloor}`,
          `+ BANGUN ${nextFloor}F (¥${FLOOR_BUILD_COST})`,
          '#0ea5e9',
          '#ffffff',
          '#fef3c7',
          4.6,
          0.95,
          26,
          380,
          80,
        );
        buildBadge.sprite.position.set(0, topY + 0.75, 1.2);
        buildBadge.sprite.userData.hitAction = { kind: 'build_floor', nextFloor } satisfies TowerHitAction;
        this.overlaysGroup.add(buildBadge.sprite);
        this.hitTargets.push(buildBadge.sprite);

        const crane = this.kit.clonePrefab('Prop_CraneHook');
        if (crane) {
          this.craneBaseY = topY + 1.55;
          crane.position.set(slotTo3dX(snap.plotWidth * 0.78, snap.plotWidth), this.craneBaseY, 0.25);
          this.structureGroup.add(crane);
          this.craneGroup = crane;
        }
      }
    }

    // Re-attach invisible room hitboxes matching current rooms
    for (const room of snap.rooms) {
      const w = room.widthSlots * SLOT_3D;
      const cx = slotTo3dX(room.startSlot + room.widthSlots * 0.5, snap.plotWidth);
      const cy = floorTo3dCenterY(room.floor);

      const collider = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.96, FLOOR_3D * 0.94, DEPTH_3D * 1.04),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      collider.position.set(cx, cy, 0);
      collider.userData.hitAction = { kind: 'room', roomId: room.id } satisfies TowerHitAction;
      this.overlaysGroup.add(collider);
      this.hitTargets.push(collider);

      if (this.selectedRoomId === room.id) {
        const ringGeo = new THREE.BoxGeometry(w * 0.98, FLOOR_3D * 0.96, DEPTH_3D * 1.06);
        const edges = new THREE.EdgesGeometry(ringGeo);
        const selRing = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({ color: 0xfacc15 }),
        );
        selRing.position.set(cx, cy, 0);
        this.overlaysGroup.add(selRing);
      }
    }
  }

  private roomSignature(r: RoomInstance, plotWidth: number): string {
    return `${r.type}|${r.floor}|${r.startSlot}|${r.widthSlots}|${r.level}|${r.tenantId ?? '-'}|${r.incidentActive}|${(r.scaffoldTimerSec ?? 0) > 0}|${plotWidth}|${this.selectedRoomId === r.id}`;
  }

  private disposeWindowGlow(roomId: string): void {
    const glow = this.roomWindowGlows.get(roomId);
    if (glow) {
      glow.material.dispose();
      this.roomWindowGlows.delete(roomId);
    }
  }

  private syncRooms(snap: EngineSnapshot): void {
    const activeIds = new Set(snap.rooms.map((r) => r.id));

    for (const [id, group] of this.roomObjects.entries()) {
      if (!activeIds.has(id)) {
        this.roomsGroup.remove(group);
        this.roomObjects.delete(id);
        this.roomSignatures.delete(id);
        this.roomDropSprings.delete(id);
        this.roomSquashSprings.delete(id);
        this.roomImpacted.delete(id);
        this.roomBasePos.delete(id);
        this.knownRoomIds.delete(id);
        this.disposeWindowGlow(id);
      }
    }
    for (const [id, badge] of this.roomBadges.entries()) {
      if (!activeIds.has(id)) {
        this.roomsGroup.remove(badge.sprite);
        badge.texture.dispose();
        badge.material.dispose();
        this.roomBadges.delete(id);
      }
    }

    this.scaffoldMeshes = [];
    this.incidentBeacons = [];

    for (const room of snap.rooms) {
      const sig = this.roomSignature(room, snap.plotWidth);
      const prevSig = this.roomSignatures.get(room.id);
      const cx = slotTo3dX(room.startSlot + room.widthSlots * 0.5, snap.plotWidth);
      const yBot = floorTo3dBottomY(room.floor);
      this.roomBasePos.set(room.id, { x: cx, yBot });

      const isBrandNewRoom = !this.knownRoomIds.has(room.id);
      if (isBrandNewRoom) {
        this.knownRoomIds.add(room.id);
        const shouldDrop =
          !this.showcaseOnly &&
          (this.hasInitializedScene || (room.scaffoldTimerSec ?? 0) > 0);
        this.roomDropSprings.set(room.id, createSpring(shouldDrop ? ROOM_DROP_START_Y : 0));
        this.roomSquashSprings.set(room.id, createSpring(1));
        if (!shouldDrop) {
          this.roomImpacted.add(room.id);
        }
      } else if (this.showcaseOnly) {
        const dropSp = this.roomDropSprings.get(room.id);
        if (dropSp) {
          dropSp.value = 0;
          dropSp.velocity = 0;
        }
        const sqSp = this.roomSquashSprings.get(room.id);
        if (sqSp) {
          sqSp.value = 1;
          sqSp.velocity = 0;
        }
      }

      if (sig !== prevSig) {
        this.roomSignatures.set(room.id, sig);

        const old = this.roomObjects.get(room.id);
        if (old) {
          this.roomsGroup.remove(old);
        }
        this.disposeWindowGlow(room.id);

        const roomPrefab = this.kit.clonePrefab(`Room_${room.type}`) ?? new THREE.Group();
        const dropOffset = this.roomDropSprings.get(room.id)?.value ?? 0;
        roomPrefab.position.set(cx, yBot + Math.max(-0.06, dropOffset), 0);

        // Warm interior window glow accent for occupied rooms at evening/night
        if (!OPEN_AIR_OR_TRANSIT_ROOMS.has(room.type)) {
          const w = room.widthSlots * SLOT_3D;
          const glowMat = new THREE.MeshBasicMaterial({
            color: 0xffcf70,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const glowMesh = new THREE.Mesh(this.sharedGlowGeo, glowMat);
          glowMesh.scale.set(w * 0.78, FLOOR_3D * 0.58, 1);
          glowMesh.position.set(0, FLOOR_3D * 0.5, DEPTH_3D * 0.43);
          glowMesh.visible = false;
          roomPrefab.add(glowMesh);
          this.roomWindowGlows.set(room.id, {
            mesh: glowMesh,
            material: glowMat,
            phaseSeed: hashRoomSeed(room.id),
          });
        }

        // Multi-pole construction scaffolding rig if still constructing
        if ((room.scaffoldTimerSec ?? 0) > 0) {
          const w = room.widthSlots * SLOT_3D;
          const scafZ = DEPTH_3D * 0.51;
          const poleLeft = new THREE.Mesh(this.sharedPoleGeo, this.sharedScafPoleMat);
          poleLeft.position.set(-w * 0.43, FLOOR_3D * 0.48, scafZ);
          const poleRight = new THREE.Mesh(this.sharedPoleGeo, this.sharedScafPoleMat);
          poleRight.position.set(w * 0.43, FLOOR_3D * 0.48, scafZ);
          const topHeader = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.94, 0.08, 0.09),
            this.sharedScafPoleMat,
          );
          topHeader.position.set(0, FLOOR_3D * 0.88, scafZ);

          const liftBar = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.9, 0.1, 0.11),
            this.sharedScafMat,
          );
          liftBar.position.set(0, FLOOR_3D * 0.48, scafZ + 0.03);
          liftBar.userData.scaffoldMover = true;

          roomPrefab.add(poleLeft, poleRight, topHeader, liftBar);
          this.scaffoldMeshes.push(liftBar);
        } else if (room.level >= 2 && !OPEN_AIR_OR_TRANSIT_ROOMS.has(room.type)) {
          // Architectural crown & sconce upgrades for Lv.2..Lv.5 rooms
          const w = room.widthSlots * SLOT_3D;
          const trimMat =
            room.level >= 5
              ? this.sharedLv5TrimMat
              : room.level === 4
                ? this.sharedLv4TrimMat
                : room.level === 3
                  ? this.sharedLv3TrimMat
                  : this.sharedLv2TrimMat;
          const trimZ = DEPTH_3D * 0.49;

          const crownLintel = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.94, 0.07, 0.07),
            trimMat,
          );
          crownLintel.position.set(0, FLOOR_3D - 0.08, trimZ);
          roomPrefab.add(crownLintel);

          for (const side of [-1, 1] as const) {
            const sconce = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.3, 0.14),
              trimMat,
            );
            sconce.position.set(side * (w * 0.48), FLOOR_3D * 0.60, DEPTH_3D * 0.34);
            roomPrefab.add(sconce);
          }

          if (room.level >= 3) {
            const crownStar = new THREE.Mesh(
              this.sharedCrownGeo,
              room.level >= 5 ? this.sharedLv5TrimMat : this.sharedLv3TrimMat,
            );
            crownStar.position.set(0, FLOOR_3D - 0.12, trimZ + 0.05);
            roomPrefab.add(crownStar);

            const skirtTrim = new THREE.Mesh(
              new THREE.BoxGeometry(w * 0.9, 0.06, 0.07),
              room.level >= 4 ? this.sharedLv4TrimMat : this.sharedLv2TrimMat,
            );
            skirtTrim.position.set(0, 0.16, trimZ);
            roomPrefab.add(skirtTrim);
          }

          if (room.level >= 4) {
            for (const side of [-1, 1] as const) {
              const sideStar = new THREE.Mesh(
                this.sharedCrownGeo,
                room.level >= 5 ? this.sharedLv5TrimMat : this.sharedLv4TrimMat,
              );
              sideStar.scale.setScalar(0.75);
              sideStar.position.set(side * w * 0.32, FLOOR_3D - 0.12, trimZ + 0.04);
              roomPrefab.add(sideStar);
            }
          }
        }

        // Pulsing red warning beacon when an incident / emergency is active
        if (room.incidentActive) {
          const w = room.widthSlots * SLOT_3D;
          const beacon = new THREE.Mesh(this.sharedBeaconGeo, this.sharedBeaconMat);
          beacon.position.set(w * 0.40, FLOOR_3D - 0.24, DEPTH_3D * 0.53);
          beacon.userData.incidentBeacon = true;
          roomPrefab.add(beacon);
          this.incidentBeacons.push(beacon);
        }

        this.roomsGroup.add(roomPrefab);
        this.roomObjects.set(room.id, roomPrefab);

        // Status / Level badge above room corner
        const def = ROOM_CATALOG[room.type];
        let badgeText = '';
        let badgeBg = '#1e293b';
        let badgeFg = '#f8fafc';
        let badgeBorder = '#f59e0b';

        if (this.showcaseOnly) {
          badgeText = '';
        } else if (room.incidentActive) {
          badgeText = 'FIX!';
          badgeBg = '#dc2626';
          badgeBorder = '#fef08a';
        } else if (def.requiresTenant && !room.tenantId) {
          badgeText = 'FOR RENT';
          badgeBg = '#ea580c';
          badgeBorder = '#fed7aa';
        } else if (room.level > 1 || this.selectedRoomId === room.id) {
          badgeText = `Lv.${room.level}`;
          badgeBg = '#1e293b';
          badgeBorder = '#38bdf8';
        }

        const existingBadge = this.roomBadges.get(room.id);
        if (badgeText) {
          if (existingBadge) {
            const canvas = existingBadge.texture.image as HTMLCanvasElement;
            drawBadgeCanvas(canvas, {
              text: badgeText,
              bgColor: badgeBg,
              textColor: badgeFg,
              borderColor: badgeBorder,
              fontSize: 28,
              width: 192,
              height: 56,
            });
            existingBadge.texture.needsUpdate = true;
            existingBadge.sprite.position.set(cx, yBot + FLOOR_3D - 0.18, 1.15);
            existingBadge.sprite.visible = true;
          } else {
            const badge = this.createBadge(
              badgeText,
              badgeText,
              badgeBg,
              badgeFg,
              badgeBorder,
              1.65,
              0.48,
              28,
              192,
              56,
            );
            badge.sprite.position.set(cx, yBot + FLOOR_3D - 0.18, 1.15);
            this.roomsGroup.add(badge.sprite);
            this.roomBadges.set(room.id, badge);
          }
        } else if (existingBadge) {
          existingBadge.sprite.visible = false;
        }
      } else if ((room.scaffoldTimerSec ?? 0) > 0 || room.incidentActive) {
        const obj = this.roomObjects.get(room.id);
        if (obj) {
          obj.children.forEach((c) => {
            if (c instanceof THREE.Mesh && c.userData.scaffoldMover) {
              this.scaffoldMeshes.push(c);
            } else if (c instanceof THREE.Mesh && c.userData.incidentBeacon) {
              this.incidentBeacons.push(c);
            }
          });
        }
      }
    }
  }

  private animateDynamicDetails(snap: EngineSnapshot, dtSec: number): void {
    const t = performance.now() * 0.001;
    const safeDt = Math.max(0, Math.min(0.05, dtSec));

    // Floor build drop-in springs
    for (const [floorIdx, flGroup] of this.floorGroups.entries()) {
      const sp = this.floorDropSprings.get(floorIdx);
      if (!sp) continue;
      if (!this.showcaseOnly && safeDt > 0 && (Math.abs(sp.value) > 0.001 || Math.abs(sp.velocity) > 0.001)) {
        stepSpring(sp, 0, 210, 17, safeDt);
      }
      flGroup.position.y = Math.max(-0.06, sp.value);
    }

    // Room drop-in & squash-stretch impact springs
    for (const [roomId, roomObj] of this.roomObjects.entries()) {
      const base = this.roomBasePos.get(roomId);
      const dropSp = this.roomDropSprings.get(roomId);
      const sqSp = this.roomSquashSprings.get(roomId);
      if (!base || !dropSp || !sqSp) continue;

      if (!this.showcaseOnly && safeDt > 0) {
        if (Math.abs(dropSp.value) > 0.001 || Math.abs(dropSp.velocity) > 0.001) {
          stepSpring(dropSp, 0, 220, 17, safeDt);
          if (!this.roomImpacted.has(roomId) && dropSp.value <= 0.04 && dropSp.velocity < -0.4) {
            this.roomImpacted.add(roomId);
            sqSp.velocity -= 3.8;
          }
        }
        if (Math.abs(sqSp.value - 1) > 0.001 || Math.abs(sqSp.velocity) > 0.001) {
          stepSpring(sqSp, 1, 260, 15, safeDt);
        }
      }

      const dropY = Math.max(-0.06, dropSp.value);
      roomObj.position.set(base.x, base.yBot + dropY, 0);

      const sy = Math.max(0.82, Math.min(1.16, sqSp.value));
      const sxz = 1 + (1 - sy) * 0.45;
      roomObj.scale.set(sxz, sy, sxz);

      const badge = this.roomBadges.get(roomId);
      if (badge && badge.sprite.visible) {
        badge.sprite.position.y = base.yBot + dropY + FLOOR_3D - 0.18;
      }
    }

    // Occupied room warm window accents during evening / night
    const isWarmLightPhase = snap.phase === 'evening' || snap.phase === 'night';
    const activeChibiRooms = new Set<string>();
    for (const c of snap.chibis) {
      if (c.state === 'in_room' && c.targetRoomId) {
        activeChibiRooms.add(c.targetRoomId);
      }
    }
    for (const room of snap.rooms) {
      const glow = this.roomWindowGlows.get(room.id);
      if (!glow) continue;
      const isOccupied =
        room.tenantId !== null ||
        activeChibiRooms.has(room.id) ||
        room.type === 'lobby';
      let targetOpacity = 0;
      if (isWarmLightPhase && isOccupied && (room.scaffoldTimerSec ?? 0) <= 0) {
        const base = snap.phase === 'night' ? 0.22 : 0.14;
        targetOpacity = base + Math.sin(t * 1.85 + glow.phaseSeed) * 0.04;
      }
      glow.material.opacity = safeDt > 0
        ? dampValue(glow.material.opacity, targetOpacity, 5, safeDt)
        : targetOpacity;
      glow.mesh.visible = glow.material.opacity > 0.005;
    }

    // Wind pendulum physics on Prop_CraneHook
    if (this.craneGroup) {
      const wind = sampleWindField(t, snap.weather, 1.37);
      const targetAngle = wind.slantRad * 0.85 + wind.swayPrimary * 0.09 + wind.swaySecondary * 0.04;
      const angle = safeDt > 0
        ? stepSpring(this.craneAngleSpring, targetAngle, 28, 3.2, safeDt)
        : targetAngle;
      this.craneGroup.rotation.z = angle;
      this.craneGroup.position.y = this.craneBaseY + Math.sin(t * 2.1) * 0.018 + Math.abs(angle) * 0.04;
    }

    for (const s of this.slotHighlightMeshes) {
      const m = s.material as THREE.MeshBasicMaterial;
      m.opacity = 0.2 + Math.sin(t * 4.5) * 0.08;
    }
    for (const sb of this.scaffoldMeshes) {
      sb.position.y = FLOOR_3D * 0.48 + Math.sin(t * 3.2) * 0.28;
    }
    for (let i = 0; i < this.incidentBeacons.length; i++) {
      const b = this.incidentBeacons[i];
      const pulse = 0.85 + Math.abs(Math.sin(t * 7.5 + i * 0.9)) * 0.48;
      b.scale.setScalar(pulse);
    }
  }

  public dispose(): void {
    for (const badge of this.roomBadges.values()) {
      badge.texture.dispose();
      badge.material.dispose();
    }
    for (const glow of this.roomWindowGlows.values()) {
      glow.material.dispose();
    }
    this.sharedGlowGeo.dispose();
    this.sharedPoleGeo.dispose();
    this.sharedCrownGeo.dispose();
    this.sharedBeaconGeo.dispose();
    this.sharedScafMat.dispose();
    this.sharedScafPoleMat.dispose();
    this.sharedLv2TrimMat.dispose();
    this.sharedLv3TrimMat.dispose();
    this.sharedLv4TrimMat.dispose();
    this.sharedLv5TrimMat.dispose();
    this.sharedBeaconMat.dispose();
    this.roomBadges.clear();
    this.roomWindowGlows.clear();
    this.roomObjects.clear();
    this.floorGroups.clear();
    this.roomDropSprings.clear();
    this.roomSquashSprings.clear();
    this.floorDropSprings.clear();
  }
}
