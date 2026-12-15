import * as THREE from 'three';
import type { FxEvent } from '@core/types';
import { drawBadgeCanvas } from './ThreeToonKit';

interface FloatingTextSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  startX: number;
  startY: number;
  vy: number;
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
}

interface ParticleSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  gravity: number;
  mesh: THREE.Mesh;
}

const MAX_TEXT_POOL = 32;
const MAX_PARTICLE_POOL = 72;
const MAX_SEEN_EVENTS = 250;

export class FxPool {
  public readonly group = new THREE.Group();

  private textPool: FloatingTextSlot[] = [];
  private particlePool: ParticleSlot[] = [];
  private seenEventIds = new Set<string>();
  private seenQueue: string[] = [];
  private sharedGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private sharedGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true });
  private sharedDustMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true });
  private sharedAlertMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true });

  constructor() {
    this.group.name = 'FxPool';
    this.warmPools();
  }

  private warmPools(): void {
    for (let i = 0; i < MAX_TEXT_POOL; i++) {
      const canvas = document.createElement('canvas');
      drawBadgeCanvas(canvas, {
        text: '+¥100',
        bgColor: 'rgba(15, 23, 42, 0.85)',
        textColor: '#fef08a',
        borderColor: '#f59e0b',
        fontSize: 30,
        width: 192,
        height: 56,
      });
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
      );
      sprite.scale.set(1.85, 0.54, 1);
      sprite.visible = false;
      this.group.add(sprite);
      this.textPool.push({
        active: false,
        elapsed: 0,
        duration: 1.15,
        startX: 0,
        startY: 0,
        vy: 1.65,
        sprite,
        texture,
      });
    }

    for (let i = 0; i < MAX_PARTICLE_POOL; i++) {
      const mesh = new THREE.Mesh(this.sharedGeo, this.sharedGoldMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particlePool.push({
        active: false,
        elapsed: 0,
        duration: 0.7,
        x: 0,
        y: 0,
        z: 1.1,
        vx: 0,
        vy: 0,
        gravity: 0,
        mesh,
      });
    }
  }

  public processEvents(
    events: FxEvent[],
    slotToX: (slotX: number) => number,
    floorToCenterY: (floor: number) => number,
  ): void {
    for (const ev of events) {
      if (this.seenEventIds.has(ev.id)) continue;
      this.seenEventIds.add(ev.id);
      this.seenQueue.push(ev.id);
      if (this.seenQueue.length > MAX_SEEN_EVENTS) {
        const old = this.seenQueue.shift();
        if (old) this.seenEventIds.delete(old);
      }

      const wx = slotToX(ev.slotX);
      const wy = floorToCenterY(ev.floor);

      if (ev.type === 'coin') {
        this.spawnText(wx, wy + 0.4, `+¥${ev.value ?? 100}`, '#14532d', '#fef08a', '#fbbf24');
        this.spawnBurst(wx, wy + 0.3, 6, this.sharedGoldMat);
      } else if (ev.type === 'star') {
        this.spawnText(wx, wy + 0.6, ev.text ?? '★ RANK UP!', '#7c2d12', '#fef08a', '#f97316');
        this.spawnBurst(wx, wy + 0.4, 10, this.sharedGoldMat);
      } else if (ev.type === 'scaffolding') {
        this.spawnBurst(wx, wy, 7, this.sharedDustMat);
      } else if (ev.type === 'alert') {
        this.spawnText(wx, wy + 0.5, ev.text ?? '⚠', '#7f1d1d', '#fecaca', '#ef4444');
        this.spawnBurst(wx, wy + 0.4, 5, this.sharedAlertMat);
      }
    }
  }

  private spawnText(
    x: number,
    y: number,
    text: string,
    bgColor: string,
    textColor: string,
    borderColor: string,
  ): void {
    const slot = this.textPool.find((s) => !s.active) ?? this.textPool[0];
    if (!slot) return;
    const canvas = slot.texture.image as HTMLCanvasElement;
    drawBadgeCanvas(canvas, {
      text,
      bgColor,
      textColor,
      borderColor,
      fontSize: 30,
      width: 220,
      height: 58,
    });
    slot.texture.needsUpdate = true;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 1.2;
    slot.startX = x;
    slot.startY = y;
    slot.vy = 1.65;
    slot.sprite.position.set(x, y, 1.35);
    slot.sprite.visible = true;
    (slot.sprite.material as THREE.SpriteMaterial).opacity = 1;
  }

  private spawnBurst(x: number, y: number, count: number, mat: THREE.MeshBasicMaterial): void {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.active) continue;
      const angle = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.6 + Math.random() * 1.8;
      p.active = true;
      p.elapsed = 0;
      p.duration = 0.55 + Math.random() * 0.25;
      p.x = x;
      p.y = y;
      p.z = 1.1 + Math.random() * 0.3;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd + 1.2;
      p.gravity = -4.8;
      p.mesh.material = mat;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public update(dtSec: number): void {
    for (const t of this.textPool) {
      if (!t.active) continue;
      t.elapsed += dtSec;
      const ratio = t.elapsed / t.duration;
      if (ratio >= 1) {
        t.active = false;
        t.sprite.visible = false;
        continue;
      }
      t.sprite.position.y = t.startY + t.vy * t.elapsed;
      (t.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - ratio * ratio);
    }

    for (const p of this.particlePool) {
      if (!p.active) continue;
      p.elapsed += dtSec;
      const ratio = p.elapsed / p.duration;
      if (ratio >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.scale.setScalar(Math.max(0.05, 1 - ratio));
    }
  }

  public dispose(): void {
    for (const t of this.textPool) {
      t.texture.dispose();
      (t.sprite.material as THREE.SpriteMaterial).dispose();
    }
    this.sharedGeo.dispose();
    this.sharedGoldMat.dispose();
    this.sharedDustMat.dispose();
    this.sharedAlertMat.dispose();
  }
}
