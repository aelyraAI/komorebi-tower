import * as THREE from 'three';
import type { ChibiAgent, EngineSnapshot } from '@core/types';
import {
  ThreeToonKit,
  chibiPrefabForAgent,
  drawBadgeCanvas,
  floorTo3dBottomY,
  slotTo3dX,
} from './ThreeToonKit';

interface ChibiParts {
  root: THREE.Group;
  legL?: THREE.Object3D;
  legR?: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  body?: THREE.Object3D;
  head?: THREE.Object3D;
  bubble?: THREE.Sprite;
  bubbleTex?: THREE.CanvasTexture;
  lastBubbleText: string | null;
  posX: number;
  posY: number;
  facing: number;
  walkPhase: number;
}

export class ChibiRenderer {
  public readonly group = new THREE.Group();

  private readonly kit: ThreeToonKit;
  private chibis = new Map<string, ChibiParts>();

  constructor(kit: ThreeToonKit) {
    this.kit = kit;
    this.group.name = 'ChibiRenderer';
  }

  private createChibiVisual(agent: ChibiAgent, plotWidth: number): ChibiParts {
    const prefabName = chibiPrefabForAgent(agent);
    const root =
      this.kit.clonePrefab(prefabName) ??
      this.kit.clonePrefab('Chibi_resident') ??
      new THREE.Group();
    root.scale.setScalar(0.84);

    let legL: THREE.Object3D | undefined;
    let legR: THREE.Object3D | undefined;
    let armL: THREE.Object3D | undefined;
    let armR: THREE.Object3D | undefined;
    let body: THREE.Object3D | undefined;
    let head: THREE.Object3D | undefined;

    root.traverse((c) => {
      if (c.name.startsWith('LegL')) legL = c;
      else if (c.name.startsWith('LegR')) legR = c;
      else if (c.name.startsWith('ArmL')) armL = c;
      else if (c.name.startsWith('ArmR')) armR = c;
      else if (c.name.startsWith('Body')) body = c;
      else if (c.name.startsWith('Head')) head = c;
    });

    const startX = slotTo3dX(agent.slotX, plotWidth);
    const startY = floorTo3dBottomY(agent.floor) + 0.04;
    root.position.set(startX, startY, 0.32);

    this.group.add(root);

    return {
      root,
      legL,
      legR,
      armL,
      armR,
      body,
      head,
      lastBubbleText: null,
      posX: startX,
      posY: startY,
      facing: 0.25,
      walkPhase: Math.random() * Math.PI * 2,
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
        bgColor: '#fffbeb',
        textColor: '#1e293b',
        borderColor: '#f59e0b',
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
        bgColor: '#fffbeb',
        textColor: '#1e293b',
        borderColor: '#f59e0b',
        fontSize: 24,
        width: 220,
        height: 54,
      });
      parts.bubbleTex.needsUpdate = true;
      parts.bubble.visible = true;
    }
  }

  public update(snap: EngineSnapshot, dtSec: number): void {
    const activeIds = new Set(snap.chibis.map((c) => c.id));

    for (const [id, parts] of this.chibis.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(parts.root);
        if (parts.bubbleTex) parts.bubbleTex.dispose();
        if (parts.bubble) (parts.bubble.material as THREE.SpriteMaterial).dispose();
        this.chibis.delete(id);
      }
    }

    for (const agent of snap.chibis) {
      let parts = this.chibis.get(agent.id);
      if (!parts) {
        parts = this.createChibiVisual(agent, snap.plotWidth);
        this.chibis.set(agent.id, parts);
      }

      if (agent.state === 'riding_elevator') {
        parts.root.visible = false;
        continue;
      }
      parts.root.visible = true;

      const targetX = slotTo3dX(agent.slotX, snap.plotWidth);
      const targetY = floorTo3dBottomY(agent.floor) + 0.04;
      const dx = targetX - parts.posX;

      const blend = Math.min(1, dtSec * 14);
      parts.posX += dx * blend;
      parts.posY += (targetY - parts.posY) * blend;
      if (Math.abs(dx) > 4.0 || Math.abs(targetY - parts.posY) > 4.0) {
        parts.posX = targetX;
        parts.posY = targetY;
      }

      const isMoving =
        agent.state === 'walking' ||
        agent.state === 'leaving' ||
        agent.state === 'using_escalator' ||
        Math.abs(dx) > 0.04;

      if (Math.abs(dx) > 0.015) {
        const wantFace = dx > 0 ? 0.34 : -0.34;
        parts.facing += (wantFace - parts.facing) * Math.min(1, dtSec * 10);
      }

      if (isMoving) {
        parts.walkPhase += dtSec * 11;
        const swing = Math.sin(parts.walkPhase) * 0.55;
        const bounce = Math.abs(Math.sin(parts.walkPhase)) * 0.06;
        parts.root.position.set(parts.posX, parts.posY + bounce, 0.34);
        parts.root.rotation.y = parts.facing;
        if (parts.legL) parts.legL.rotation.x = swing;
        if (parts.legR) parts.legR.rotation.x = -swing;
        if (parts.armL) parts.armL.rotation.x = -swing * 0.7;
        if (parts.armR) parts.armR.rotation.x = swing * 0.7;
        if (parts.head) parts.head.rotation.z = Math.sin(parts.walkPhase * 0.5) * 0.04;
      } else {
        parts.walkPhase += dtSec * 2.4;
        const idleBob = Math.sin(parts.walkPhase) * 0.015;
        parts.root.position.set(parts.posX, parts.posY + idleBob, 0.24);
        parts.root.rotation.y = parts.facing * 0.4;
        if (parts.legL) parts.legL.rotation.x *= 0.85;
        if (parts.legR) parts.legR.rotation.x *= 0.85;
        if (parts.armL) parts.armL.rotation.x *= 0.85;
        if (parts.armR) parts.armR.rotation.x *= 0.85;
        if (parts.head) parts.head.rotation.y = Math.sin(parts.walkPhase * 0.6) * 0.14;
      }

      this.updateBubble(parts, agent.bubbleText);
    }
  }

  public dispose(): void {
    for (const parts of this.chibis.values()) {
      if (parts.bubbleTex) parts.bubbleTex.dispose();
      if (parts.bubble) (parts.bubble.material as THREE.SpriteMaterial).dispose();
    }
    this.chibis.clear();
  }
}
