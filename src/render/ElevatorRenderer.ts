import * as THREE from 'three';
import type { EngineSnapshot, QueueStatus } from '@core/types';
import {
  createSpring,
  dampValue,
  stepSpring,
  type SpringState,
} from './SpringPhysics';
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface ShaftVisual {
  cab: THREE.Group;
  mechGroup: THREE.Group;
  cableLeft: THREE.Mesh;
  cableRight: THREE.Mesh;
  cwCable: THREE.Mesh;
  counterweight: THREE.Group;
  sheaveWheel: THREE.Mesh;
  doorGlow: THREE.Mesh;
  doorLeft: THREE.Group;
  doorRight: THREE.Group;
  countSprite: THREE.Sprite;
  countTex: THREE.CanvasTexture;
  lastCountText: string;
  ySpring: SpringState;
  bounceVel: number;
  doorOpen: number;
  prevDirection: -1 | 0 | 1;
  prevDoorTimer: number;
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

  private sharedCableGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
  private sharedCableMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  private sharedCwBodyGeo = new THREE.BoxGeometry(0.34, 0.72, 0.18);
  private sharedCwStripeGeo = new THREE.BoxGeometry(0.36, 0.14, 0.2);
  private sharedCwMat = new THREE.MeshToonMaterial({ color: 0x334155 });
  private sharedCwStripeMat = new THREE.MeshToonMaterial({ color: 0xf59e0b });
  private sharedSheaveGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
  private sharedSheaveMat = new THREE.MeshToonMaterial({ color: 0x475569 });

  private sharedDoorPaneGeo = new THREE.BoxGeometry(0.54, 1.56, 0.045);
  private sharedDoorFrameGeo = new THREE.BoxGeometry(0.045, 1.56, 0.06);
  private sharedDoorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeafe,
    transparent: true,
    opacity: 0.46,
    roughness: 0.08,
    metalness: 0.08,
    depthWrite: false,
  });
  private sharedDoorTrimMat = new THREE.MeshBasicMaterial({ color: 0x334155 });

  constructor(kit: ThreeToonKit) {
    this.kit = kit;
    this.group.name = 'ElevatorRenderer';
    this.sharedCwMat.gradientMap = kit.gradientMap;
    this.sharedCwStripeMat.gradientMap = kit.gradientMap;
    this.sharedSheaveMat.gradientMap = kit.gradientMap;
    this.sharedSheaveGeo.rotateX(Math.PI * 0.5);
    this.group.add(this.queueDotsGroup);
    this.group.add(this.escalatorGroup);
  }

  private getDotMaterial(hex: number): THREE.MeshBasicMaterial {
    if (!this.dotMats[hex]) {
      this.dotMats[hex] = new THREE.MeshBasicMaterial({ color: hex });
    }
    return this.dotMats[hex];
  }

  private createDoorPanel(isLeft: boolean): THREE.Group {
    const panel = new THREE.Group();
    const glass = new THREE.Mesh(this.sharedDoorPaneGeo, this.sharedDoorGlassMat);
    panel.add(glass);

    const innerEdge = new THREE.Mesh(this.sharedDoorFrameGeo, this.sharedDoorTrimMat);
    innerEdge.position.x = isLeft ? 0.25 : -0.25;
    panel.add(innerEdge);

    return panel;
  }

  private createCounterweight(): THREE.Group {
    const cw = new THREE.Group();
    const body = new THREE.Mesh(this.sharedCwBodyGeo, this.sharedCwMat);
    const stripe = new THREE.Mesh(this.sharedCwStripeGeo, this.sharedCwStripeMat);
    stripe.position.y = 0.14;
    cw.add(body);
    cw.add(stripe);
    return cw;
  }

  public update(snap: EngineSnapshot, dtSec: number): void {
    const activeIds = new Set(snap.elevators.map((e) => e.id));
    const safeDt = Math.max(0, Math.min(0.05, dtSec));
    const t = performance.now() * 0.001;

    let minBuiltFloor = 1;
    let maxBuiltFloor = 1;
    for (const fl of snap.floors) {
      if (!fl.built) continue;
      if (fl.floorIndex < minBuiltFloor) minBuiltFloor = fl.floorIndex;
      if (fl.floorIndex > maxBuiltFloor) maxBuiltFloor = fl.floorIndex;
    }
    const shaftMinY = floorTo3dBottomY(minBuiltFloor) + 0.1;
    const shaftMaxY = floorTo3dBottomY(maxBuiltFloor) + FLOOR_3D - 0.12;

    for (const [id, vis] of this.shaftVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(vis.cab);
        this.group.remove(vis.mechGroup);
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
      const targetX = slotTo3dX(shaft.startSlot + 0.5, snap.plotWidth);
      const targetY = smoothFloorFloatToBottomY(shaft.currentFloorFloat);

      let vis = this.shaftVisuals.get(shaft.id);
      if (!vis) {
        const prefabName = shaft.isExpress ? 'Prefab_express_cab' : 'Prefab_elevator_cab';
        const cab = this.kit.clonePrefab(prefabName) ?? new THREE.Group();
        cab.position.set(targetX, targetY, 0.08);

        const doorGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.12, 1.56),
          new THREE.MeshBasicMaterial({
            color: shaft.isExpress ? 0xa5f3fc : 0xfef08a,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
          }),
        );
        doorGlow.position.set(0, 0.98, DEPTH_3D * 0.41);
        cab.add(doorGlow);

        const doorLeft = this.createDoorPanel(true);
        doorLeft.position.set(-0.28, 0.98, DEPTH_3D * 0.44);
        cab.add(doorLeft);

        const doorRight = this.createDoorPanel(false);
        doorRight.position.set(0.28, 0.98, DEPTH_3D * 0.44);
        cab.add(doorRight);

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

        const mechGroup = new THREE.Group();
        const cableLeft = new THREE.Mesh(this.sharedCableGeo, this.sharedCableMat);
        const cableRight = new THREE.Mesh(this.sharedCableGeo, this.sharedCableMat);
        const cwCable = new THREE.Mesh(this.sharedCableGeo, this.sharedCableMat);
        const counterweight = this.createCounterweight();
        const sheaveWheel = new THREE.Mesh(this.sharedSheaveGeo, this.sharedSheaveMat);
        mechGroup.add(cableLeft, cableRight, cwCable, counterweight, sheaveWheel);

        this.group.add(mechGroup);
        this.group.add(cab);

        vis = {
          cab,
          mechGroup,
          cableLeft,
          cableRight,
          cwCable,
          counterweight,
          sheaveWheel,
          doorGlow,
          doorLeft,
          doorRight,
          countSprite,
          countTex,
          lastCountText: `0/${shaft.capacity}`,
          ySpring: createSpring(targetY),
          bounceVel: 0,
          doorOpen: shaft.doorTimerSec > 0 ? 1 : 0,
          prevDirection: shaft.direction,
          prevDoorTimer: shaft.doorTimerSec,
        };
        this.shaftVisuals.set(shaft.id, vis);
      }

      // Arrival suspension impulse when cab stops at a floor or doors trigger open
      const justArrived =
        (vis.prevDirection !== 0 && shaft.direction === 0) ||
        (vis.prevDoorTimer <= 0 && shaft.doorTimerSec > 0);
      if (justArrived) {
        const impulseDir = vis.prevDirection !== 0 ? Math.sign(vis.prevDirection) : -1;
        vis.ySpring.velocity += impulseDir * 0.65;
      }
      vis.prevDirection = shaft.direction;
      vis.prevDoorTimer = shaft.doorTimerSec;

      if (Math.abs(targetY - vis.ySpring.value) > 4.0) {
        vis.ySpring.value = targetY;
        vis.ySpring.velocity = 0;
      } else if (safeDt > 0) {
        stepSpring(vis.ySpring, targetY, 220, 17, safeDt);
      }
      vis.bounceVel = vis.ySpring.velocity;

      const cabY = vis.ySpring.value;
      vis.cab.position.x = targetX;
      vis.cab.position.y = cabY;

      // Subtle suspension cable sway
      const swayTarget =
        Math.sin(t * 2.6 + targetX) * 0.008 +
        clamp((vis.bounceVel - (shaft.direction * 3.0)) * 0.0028, -0.022, 0.022);
      vis.cab.rotation.z = safeDt > 0 ? dampValue(vis.cab.rotation.z, swayTarget, 9, safeDt) : swayTarget;

      // Sliding double glass doors + warm interior door glow
      const doorTarget = shaft.doorTimerSec > 0 ? 1 : 0;
      vis.doorOpen = safeDt > 0 ? dampValue(vis.doorOpen, doorTarget, 12, safeDt) : doorTarget;
      const slideOffset = vis.doorOpen * 0.44;
      vis.doorLeft.position.x = -0.28 - slideOffset;
      vis.doorRight.position.x = 0.28 + slideOffset;

      const doorMat = vis.doorGlow.material as THREE.MeshBasicMaterial;
      doorMat.opacity = 0.14 + vis.doorOpen * 0.42;
      vis.doorGlow.scale.x = 0.5 + vis.doorOpen * 0.55;

      // Taut hoist cables from cab roof to top pulley sheave + opposite counterweight block
      const cabRoofY = cabY + FLOOR_3D * 0.86;
      const topPulleyY = Math.max(shaftMaxY, cabRoofY + 0.18);
      const hoistSpan = Math.max(0.05, topPulleyY - cabRoofY);
      const hoistMidY = (topPulleyY + cabRoofY) * 0.5;
      const cabTiltOffsetX = -Math.sin(vis.cab.rotation.z) * (FLOOR_3D * 0.45);

      vis.cableLeft.scale.set(1, hoistSpan, 1);
      vis.cableLeft.position.set(targetX - 0.24 + cabTiltOffsetX * 0.5, hoistMidY, 0.04);
      vis.cableLeft.rotation.z = vis.cab.rotation.z * 0.25;

      vis.cableRight.scale.set(1, hoistSpan, 1);
      vis.cableRight.position.set(targetX + 0.24 + cabTiltOffsetX * 0.5, hoistMidY, 0.04);
      vis.cableRight.rotation.z = vis.cab.rotation.z * 0.25;

      vis.sheaveWheel.position.set(targetX, topPulleyY, 0.04);
      vis.sheaveWheel.rotation.z = -cabY * 1.9;

      const cwMinY = shaftMinY + 0.36;
      const cwMaxY = Math.max(cwMinY + 0.2, topPulleyY - 0.52);
      const cwTargetY = clamp(shaftMinY + (shaftMaxY - cabY), cwMinY, cwMaxY);
      vis.counterweight.position.set(targetX + 0.54, cwTargetY, -0.34);

      const cwTopY = cwTargetY + 0.34;
      const cwSpan = Math.max(0.05, topPulleyY - cwTopY);
      vis.cwCable.scale.set(0.75, cwSpan, 0.75);
      vis.cwCable.position.set(targetX + 0.54, (topPulleyY + cwTopY) * 0.5, -0.34);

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
    const phase = (t * 1.4) % 1;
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
    this.sharedCableGeo.dispose();
    this.sharedCableMat.dispose();
    this.sharedCwBodyGeo.dispose();
    this.sharedCwStripeGeo.dispose();
    this.sharedCwMat.dispose();
    this.sharedCwStripeMat.dispose();
    this.sharedSheaveGeo.dispose();
    this.sharedSheaveMat.dispose();
    this.sharedDoorPaneGeo.dispose();
    this.sharedDoorFrameGeo.dispose();
    this.sharedDoorGlassMat.dispose();
    this.sharedDoorTrimMat.dispose();
    for (const m of Object.values(this.dotMats)) m.dispose();
  }
}
