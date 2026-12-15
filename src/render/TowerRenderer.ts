import * as THREE from 'three';
import { FACADE_SKINS, FLOOR_BUILD_COST, ROOM_CATALOG } from '@core/catalog';
import type { EngineSnapshot, RoomInstance, RoomType } from '@core/types';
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

  private activeTool: RoomType | null = null;
  private selectedRoomId: string | null = null;
  private showcaseOnly = false;
  private lastStructureHash = '';
  private craneGroup: THREE.Group | null = null;
  private scaffoldMeshes: THREE.Mesh[] = [];
  private slotHighlightMeshes: THREE.Mesh[] = [];

  constructor(kit: ThreeToonKit, callbacks: TowerRendererCallbacks = {}) {
    this.kit = kit;
    this.callbacks = callbacks;
    this.group.name = 'TowerRenderer';

    this.group.add(this.structureGroup);
    this.group.add(this.roomsGroup);
    this.group.add(this.overlaysGroup);
  }

  public setShowcaseOnly(enabled: boolean): void {
    if (this.showcaseOnly !== enabled) {
      this.showcaseOnly = enabled;
      this.lastStructureHash = '';
      this.roomSignatures.clear();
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
    this.animateDynamicDetails(dtSec);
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

        // Concrete floor slab & ceiling rim
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(totalW + 0.5, 0.14, DEPTH_3D + 0.2),
          isB1 ? earthCutMat : slabMat,
        );
        slab.position.set(0, yBot - 0.05, 0);
        slab.castShadow = true;
        slab.receiveShadow = true;
        this.structureGroup.add(slab);

        // Left & right structural columns
        const colL = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, FLOOR_3D, DEPTH_3D + 0.2),
          isB1 ? earthCutMat : frameMat,
        );
        colL.position.set(-totalW * 0.5 - 0.14, yCenter, 0);
        colL.castShadow = true;
        this.structureGroup.add(colL);

        const colR = colL.clone();
        colR.position.x = totalW * 0.5 + 0.14;
        this.structureGroup.add(colR);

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
        new THREE.BoxGeometry(totalW + 0.65, 0.16, DEPTH_3D + 0.28),
        slabMat,
      );
      roofCap.position.set(0, topY - 0.06, 0);
      roofCap.castShadow = true;
      roofCap.receiveShadow = true;
      this.structureGroup.add(roofCap);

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
          crane.position.set(slotTo3dX(snap.plotWidth * 0.78, snap.plotWidth), topY + 1.55, 0.25);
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

  private syncRooms(snap: EngineSnapshot): void {
    const activeIds = new Set(snap.rooms.map((r) => r.id));

    for (const [id, group] of this.roomObjects.entries()) {
      if (!activeIds.has(id)) {
        this.roomsGroup.remove(group);
        this.roomObjects.delete(id);
        this.roomSignatures.delete(id);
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

    for (const room of snap.rooms) {
      const sig = this.roomSignature(room, snap.plotWidth);
      const prevSig = this.roomSignatures.get(room.id);
      const cx = slotTo3dX(room.startSlot + room.widthSlots * 0.5, snap.plotWidth);
      const yBot = floorTo3dBottomY(room.floor);

      if (sig !== prevSig) {
        this.roomSignatures.set(room.id, sig);

        const old = this.roomObjects.get(room.id);
        if (old) {
          this.roomsGroup.remove(old);
        }

        const roomPrefab = this.kit.clonePrefab(`Room_${room.type}`) ?? new THREE.Group();
        roomPrefab.position.set(cx, yBot, 0);

        // Scaffolding poles if still constructing
        if ((room.scaffoldTimerSec ?? 0) > 0) {
          const w = room.widthSlots * SLOT_3D;
          const scafMat = new THREE.MeshToonMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.7,
            gradientMap: this.kit.gradientMap,
          });
          const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.1, 0.1), scafMat);
          bar.position.set(0, FLOOR_3D * 0.5, DEPTH_3D * 0.52);
          roomPrefab.add(bar);
          this.scaffoldMeshes.push(bar);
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
      } else {
        const obj = this.roomObjects.get(room.id);
        if (obj) {
          obj.children.forEach((c) => {
            if (c instanceof THREE.Mesh && c.geometry instanceof THREE.BoxGeometry && c.material instanceof THREE.MeshToonMaterial && c.material.transparent) {
              this.scaffoldMeshes.push(c);
            }
          });
        }
      }
    }
  }

  private animateDynamicDetails(_dtSec: number): void {
    const t = performance.now() * 0.001;
    if (this.craneGroup) {
      this.craneGroup.rotation.z = Math.sin(t * 1.4) * 0.05;
      this.craneGroup.position.y += Math.sin(t * 2.1) * 0.002;
    }
    for (const s of this.slotHighlightMeshes) {
      const m = s.material as THREE.MeshBasicMaterial;
      m.opacity = 0.2 + Math.sin(t * 4.5) * 0.08;
    }
    for (const sb of this.scaffoldMeshes) {
      sb.position.y = FLOOR_3D * 0.45 + Math.sin(t * 3.2) * 0.25;
    }
  }

  public dispose(): void {
    for (const badge of this.roomBadges.values()) {
      badge.texture.dispose();
      badge.material.dispose();
    }
    this.roomBadges.clear();
    this.roomObjects.clear();
  }
}
