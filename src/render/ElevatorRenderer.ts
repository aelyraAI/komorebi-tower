import * as THREE from 'three';
import type { EngineSnapshot, QueueStatus } from '@core/types';
import {
  DEPTH_3D,
  FLOOR_3D,
  ThreeToonKit,
  drawBadgeCanvas,
  floorTo3dBottomY,
  floorTo3dCenterY,
  slotTo3dX,
} from './ThreeToonKit';

function smoothFloorFloatToBottomY(floorFloat: number): number {
  if (floorFloat >= 1) {
    return (floorFloat - 1) * FLOOR_3D;
  }
  // Linear bridge between floor -1 (-FLOOR_3D - 0.16) and floor 1 (0)
  return (floorFloat - 1) * (FLOOR_3D * 0.5 + 0.08);
}

function queueStatusColor(maxWaitSec: number): number {
  const status: QueueStatus =
    maxWaitSec <= 4 ? 'green' : maxWaitSec <= 10 ? 'yellow' : 'red';
  if (status === 'green') return 0x22c55e;
  if (status === 'yellow') return 0xeab308;
  return 0xef4444;
}

interface ShaftVisual {
  cab: THREE.Group;
  doorGlow: THREE.Mesh;
  countSprite: THREE.Sprite;
  countTex: THREE.CanvasTexture;
  lastCountText: string;
}

export class ElevatorRenderer {
  public readonly group = new THREE.Group();

  private readonly kit: ThreeToonKit;
  private shaftVisuals = new Map<string, ShaftVisual>();
  private queueDotsGroup = new THREE.Group();
  private escalatorGroup = new THREE.Group();
  private sharedDotGeo = new THREE.SphereGeometry(0.14, 10, 10);
  private dotMats: Record<number, THREE.MeshBasicMaterial> = {};
  private escStepGeo = new THREE.BoxGeometry(1.1, 0.07, 0.45);
  private escStepMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

  constructor(kit: ThreeToonKit) {
    this.kit = kit;
    this.group.name = 'ElevatorRenderer';
    this.group.add(this.queueDotsGroup);
    this.group.add(this.escalatorGroup);
  }

  private getDotMaterial(hex: number): THREE.MeshBasicMaterial {
    if (!this.dotMats[hex]) {
      this.dotMats[hex] = new THREE.MeshBasicMaterial({ color: hex });
    }
    return this.dotMats[hex];
  }

  public update(snap: EngineSnapshot, dtSec: number): void {
    const activeIds = new Set(snap.elevators.map((e) => e.id));

    for (const [id, vis] of this.shaftVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(vis.cab);
        vis.countTex.dispose();
        (vis.countSprite.material as THREE.SpriteMaterial).dispose();
        vis.doorGlow.geometry.dispose();
        (vis.doorGlow.material as THREE.Material).dispose();
        this.shaftVisuals.delete(id);
      }
    }

    while (this.queueDotsGroup.children.length > 0) {
      this.queueDotsGroup.remove(this.queueDotsGroup.children[0]);
    }

    for (const shaft of snap.elevators) {
      let vis = this.shaftVisuals.get(shaft.id);
      if (!vis) {
        const prefabName = shaft.isExpress ? 'Prefab_express_cab' : 'Prefab_elevator_cab';
        const cab = this.kit.clonePrefab(prefabName) ?? new THREE.Group();
        cab.position.z = 0.08;

        const doorGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 1.55),
          new THREE.MeshBasicMaterial({
            color: shaft.isExpress ? 0xa5f3fc : 0xfef08a,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
          }),
        );
        doorGlow.position.set(0, 1.0, DEPTH_3D * 0.42);
        cab.add(doorGlow);

        const canvas = document.createElement('canvas');
        drawBadgeCanvas(canvas, {
          text: `0/${shaft.capacity}`,
          bgColor: '#0f172a',
          textColor: '#f8fafc',
          borderColor: shaft.isExpress ? '#38bdf8' : '#f59e0b',
          fontSize: 28,
          width: 144,
          height: 56,
        });
        const countTex = new THREE.CanvasTexture(canvas);
        countTex.colorSpace = THREE.SRGBColorSpace;
        const countSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: countTex, transparent: true }),
        );
        countSprite.scale.set(1.05, 0.42, 1);
        countSprite.position.set(0, 2.08, 1.0);
        cab.add(countSprite);

        this.group.add(cab);
        vis = {
          cab,
          doorGlow,
          countSprite,
          countTex,
          lastCountText: `0/${shaft.capacity}`,
        };
        this.shaftVisuals.set(shaft.id, vis);
      }

      const targetX = slotTo3dX(shaft.startSlot + 0.5, snap.plotWidth);
      const targetY = smoothFloorFloatToBottomY(shaft.currentFloorFloat);
      const blend = Math.min(1, dtSec * 16);
      vis.cab.position.x = targetX;
      vis.cab.position.y += (targetY - vis.cab.position.y) * blend;
      if (Math.abs(targetY - vis.cab.position.y) > 4.0) {
        vis.cab.position.y = targetY;
      }

      // Door open flash
      const doorMat = vis.doorGlow.material as THREE.MeshBasicMaterial;
      if (shaft.doorTimerSec > 0) {
        doorMat.opacity = 0.52;
        vis.doorGlow.scale.x = 1.05;
      } else {
        doorMat.opacity = 0.14;
        vis.doorGlow.scale.x = 0.35;
      }

      const countStr = `${shaft.passengers.length}/${shaft.capacity}`;
      if (countStr !== vis.lastCountText) {
        vis.lastCountText = countStr;
        const canvas = vis.countTex.image as HTMLCanvasElement;
        drawBadgeCanvas(canvas, {
          text: countStr,
          bgColor: shaft.passengers.length >= shaft.capacity ? '#991b1b' : '#0f172a',
          textColor: '#f8fafc',
          borderColor: shaft.isExpress ? '#38bdf8' : '#f59e0b',
          fontSize: 28,
          width: 144,
          height: 56,
        });
        vis.countTex.needsUpdate = true;
      }

      // Queue LED indicator spheres next to shaft on floors with waiting riders
      for (const [floorKey, entries] of Object.entries(shaft.queueByFloor)) {
        if (!entries || entries.length === 0) continue;
        let maxWait = 0;
        for (const e of entries) {
          if (e.waitedSec > maxWait) maxWait = e.waitedSec;
        }
        const fl = Number(floorKey);
        const led = new THREE.Mesh(this.sharedDotGeo, this.getDotMaterial(queueStatusColor(maxWait)));
        led.position.set(targetX - 0.92, floorTo3dCenterY(fl) + 0.45, 1.05);
        this.queueDotsGroup.add(led);
      }
    }

    // Animated escalator glowing steps
    while (this.escalatorGroup.children.length > 0) {
      this.escalatorGroup.remove(this.escalatorGroup.children[0]);
    }
    const phase = (performance.now() * 0.0014) % 1;
    for (const r of snap.rooms) {
      if (r.type !== 'escalator') continue;
      const cx = slotTo3dX(r.startSlot + r.widthSlots * 0.5, snap.plotWidth);
      const yBot = floorTo3dBottomY(r.floor);
      for (let i = 0; i < 4; i++) {
        const u = (i / 4 + phase) % 1;
        const step = new THREE.Mesh(this.escStepGeo, this.escStepMat);
        step.position.set(
          cx - 0.9 + u * 1.8,
          yBot + 0.25 + u * (FLOOR_3D - 0.4),
          0.55,
        );
        this.escalatorGroup.add(step);
      }
    }
  }

  public dispose(): void {
    for (const vis of this.shaftVisuals.values()) {
      vis.countTex.dispose();
      (vis.countSprite.material as THREE.SpriteMaterial).dispose();
      vis.doorGlow.geometry.dispose();
      (vis.doorGlow.material as THREE.Material).dispose();
    }
    this.shaftVisuals.clear();
    this.sharedDotGeo.dispose();
    this.escStepGeo.dispose();
    this.escStepMat.dispose();
    for (const m of Object.values(this.dotMats)) m.dispose();
  }
}
