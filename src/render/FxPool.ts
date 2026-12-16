import * as THREE from 'three';
import type { ChibiAgent, FxEvent, RoomInstance } from '@core/types';
import { stepBallisticWithFloor, type BallisticBody } from './SpringPhysics';
import { FLOOR_3D, drawBadgeCanvas, floorTo3dBottomY, slotTo3dX } from './ThreeToonKit';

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
  kind: 'burst' | 'confetti' | 'steam';
  spinSpeed: number;
  swayPhase: number;
  mesh: THREE.Mesh;
}

interface CoinStarSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  z: number;
  floorY: number;
  spinSpeedY: number;
  spinSpeedZ: number;
  body: BallisticBody;
  mesh: THREE.Mesh;
}

const MAX_TEXT_POOL = 32;
const MAX_PARTICLE_POOL = 112;
const MAX_COIN_STAR_POOL = 36;
const MAX_SEEN_EVENTS = 250;

function createStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const outerR = 0.16;
  const innerR = 0.072;
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI * 0.5;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

export class FxPool {
  public readonly group = new THREE.Group();

  private textPool: FloatingTextSlot[] = [];
  private particlePool: ParticleSlot[] = [];
  private coinStarPool: CoinStarSlot[] = [];
  private seenEventIds = new Set<string>();
  private seenQueue: string[] = [];

  private sharedGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private sharedConfettiGeo = new THREE.PlaneGeometry(0.15, 0.085);
  private sharedSteamGeo = new THREE.SphereGeometry(0.14, 8, 8);
  private sharedCoinGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.042, 14);
  private sharedStarGeo = createStarGeometry();

  private sharedGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true });
  private sharedDustMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true });
  private sharedAlertMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true });
  private sharedSteamMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  private sharedConfettiMats = [
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide }),
  ];
  private steamTimers = new Map<string, number>();
  private sparkTimers = new Map<string, number>();
  private sharedCoinMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.55,
  });
  private sharedStarMat = new THREE.MeshToonMaterial({
    color: 0xfef08a,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
  });

  constructor() {
    this.group.name = 'FxPool';
    this.sharedCoinGeo.rotateX(Math.PI * 0.5);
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
        kind: 'burst',
        spinSpeed: 0,
        swayPhase: 0,
        mesh,
      });
    }

    for (let i = 0; i < MAX_COIN_STAR_POOL; i++) {
      const mesh = new THREE.Mesh(this.sharedCoinGeo, this.sharedCoinMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.coinStarPool.push({
        active: false,
        elapsed: 0,
        duration: 1.35,
        z: 1.2,
        floorY: 0.14,
        spinSpeedY: 9,
        spinSpeedZ: 2,
        body: {
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          restitution: 0.45,
          gravity: -13.5,
        },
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
      const roomFloorY = wy - FLOOR_3D * 0.5 + 0.14;

      if (ev.type === 'coin') {
        this.spawnText(wx, wy + 0.4, `+¥${ev.value ?? 100}`, '#14532d', '#fef08a', '#fbbf24');
        this.spawnBurst(wx, wy + 0.3, 5, this.sharedGoldMat);
        this.spawnBallisticPickups(wx, wy + 0.25, roomFloorY, 3, 'coin');
      } else if (ev.type === 'star') {
        this.spawnText(wx, wy + 0.6, ev.text ?? '★ RANK UP!', '#7c2d12', '#fef08a', '#f97316');
        this.spawnBurst(wx, wy + 0.4, 8, this.sharedGoldMat);
        this.spawnBallisticPickups(wx, wy + 0.35, roomFloorY, 5, 'star');
      } else if (ev.type === 'scaffolding') {
        this.spawnBurst(wx, wy, 7, this.sharedDustMat);
      } else if (ev.type === 'alert') {
        this.spawnText(wx, wy + 0.5, ev.text ?? '⚠', '#7f1d1d', '#fecaca', '#ef4444');
        this.spawnBurst(wx, wy + 0.4, 5, this.sharedAlertMat);
      } else if (ev.type === 'confetti') {
        this.spawnText(wx, wy + 0.6, ev.text ?? '★ UPGRADE!', '#78350f', '#fef08a', '#fbbf24');
        this.spawnConfetti(wx, wy + 0.4, 16);
        this.spawnBallisticPickups(wx, wy + 0.35, roomFloorY, 4, 'star');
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
      p.kind = 'burst';
      p.spinSpeed = 0;
      p.swayPhase = 0;
      p.mesh.geometry = this.sharedGeo;
      p.mesh.material = mat;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, 0, 0);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnConfetti(x: number, y: number, count: number): void {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.active) continue;
      const spread = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 1.9 + Math.random() * 2.1;
      p.active = true;
      p.elapsed = 0;
      p.duration = 1.15 + Math.random() * 0.45;
      p.x = x + (Math.random() - 0.5) * 0.5;
      p.y = y + (Math.random() - 0.5) * 0.2;
      p.z = 1.25 + Math.random() * 0.35;
      p.vx = Math.cos(spread) * spd;
      p.vy = Math.abs(Math.sin(spread)) * spd + 1.8;
      p.gravity = -2.6;
      p.kind = 'confetti';
      p.spinSpeed = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 7);
      p.swayPhase = Math.random() * Math.PI * 2;
      p.mesh.geometry = this.sharedConfettiGeo;
      p.mesh.material = this.sharedConfettiMats[spawned % this.sharedConfettiMats.length];
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnSteamPuff(x: number, y: number, z: number): void {
    const slot = this.particlePool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 1.35 + Math.random() * 0.45;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = (Math.random() - 0.5) * 0.14;
    slot.vy = 0.58 + Math.random() * 0.28;
    slot.gravity = 0.08;
    slot.kind = 'steam';
    slot.spinSpeed = 0;
    slot.swayPhase = Math.random() * Math.PI * 2;
    slot.mesh.geometry = this.sharedSteamGeo;
    slot.mesh.material = this.sharedSteamMat;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(0, 0, 0);
    slot.mesh.scale.setScalar(0.32);
    slot.mesh.visible = true;
  }

  public updateAmbientSteam(rooms: RoomInstance[], plotWidth: number, dtSec: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dtSec));
    if (safeDt <= 0) return;

    const activeFoodIds = new Set<string>();
    for (const room of rooms) {
      if (room.type !== 'cafe' && room.type !== 'restaurant') continue;
      if ((room.scaffoldTimerSec ?? 0) > 0 || room.incidentActive) continue;
      activeFoodIds.add(room.id);

      const nextTimer = (this.steamTimers.get(room.id) ?? Math.random() * 0.4) - safeDt;
      if (nextTimer <= 0) {
        this.steamTimers.set(room.id, 0.48 + Math.random() * 0.38);
        const cx = slotTo3dX(room.startSlot + room.widthSlots * 0.5, plotWidth);
        const floorY = floorTo3dBottomY(room.floor);
        const sx =
          room.type === 'cafe'
            ? cx - 0.25 + (Math.random() - 0.5) * 0.8
            : cx - 0.9 + (Math.random() - 0.5) * 0.7;
        this.spawnSteamPuff(sx, floorY + 0.98, 0.26);
      } else {
        this.steamTimers.set(room.id, nextTimer);
      }
    }

    for (const id of Array.from(this.steamTimers.keys())) {
      if (!activeFoodIds.has(id)) {
        this.steamTimers.delete(id);
      }
    }
  }

  public updateConstructionSparks(chibis: ChibiAgent[], plotWidth: number, dtSec: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dtSec));
    if (safeDt <= 0) return;

    const activeWorkerIds = new Set<string>();
    for (const agent of chibis) {
      if (agent.state !== 'working_construction') continue;
      activeWorkerIds.add(agent.id);

      const nextTimer = (this.sparkTimers.get(agent.id) ?? Math.random() * 0.25) - safeDt;
      if (nextTimer <= 0) {
        this.sparkTimers.set(agent.id, 0.34 + Math.random() * 0.28);
        const wx = slotTo3dX(agent.slotX, plotWidth);
        const wy = floorTo3dBottomY(agent.floor) + 0.68;
        this.spawnBurst(wx, wy, 3, agent.workTool === 'wrench' ? this.sharedDustMat : this.sharedGoldMat);
      } else {
        this.sparkTimers.set(agent.id, nextTimer);
      }
    }

    for (const id of Array.from(this.sparkTimers.keys())) {
      if (!activeWorkerIds.has(id)) {
        this.sparkTimers.delete(id);
      }
    }
  }

  private spawnBallisticPickups(
    x: number,
    y: number,
    floorY: number,
    count: number,
    kind: 'coin' | 'star',
  ): void {
    for (let i = 0; i < count; i++) {
      let slot = this.coinStarPool.find((s) => !s.active);
      if (!slot) {
        slot = this.coinStarPool.reduce((oldest, cur) =>
          cur.elapsed > oldest.elapsed ? cur : oldest,
        );
      }

      const spread = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
      const sideJitter = (Math.random() - 0.5) * 0.55;
      const sideSign = spread === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(spread);

      slot.active = true;
      slot.elapsed = 0;
      slot.duration = kind === 'star' ? 1.5 : 1.35;
      slot.z = 1.18 + Math.random() * 0.22;
      slot.floorY = floorY;
      slot.spinSpeedY = (8 + Math.random() * 6) * sideSign;
      slot.spinSpeedZ = (Math.random() - 0.5) * 3.5;

      slot.body.x = x + spread * 0.35 + sideJitter * 0.2;
      slot.body.y = y + Math.random() * 0.2;
      slot.body.vx = spread * 1.8 + sideSign * (0.65 + Math.random() * 0.65);
      slot.body.vy = (kind === 'star' ? 4.4 : 3.4) + Math.random() * 1.4;
      slot.body.gravity = -13.5;
      slot.body.restitution = 0.45;

      slot.mesh.geometry = kind === 'star' ? this.sharedStarGeo : this.sharedCoinGeo;
      slot.mesh.material = kind === 'star' ? this.sharedStarMat : this.sharedCoinMat;
      slot.mesh.position.set(slot.body.x, slot.body.y, slot.z);
      slot.mesh.rotation.set(0, Math.random() * Math.PI, 0);
      slot.mesh.scale.setScalar(1);
      slot.mesh.visible = true;
    }
  }

  public update(dtSec: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dtSec));

    for (const t of this.textPool) {
      if (!t.active) continue;
      t.elapsed += safeDt;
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
      p.elapsed += safeDt;
      const ratio = p.elapsed / p.duration;
      if (ratio >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * safeDt;
      p.x += p.vx * safeDt;
      if (p.kind === 'confetti') {
        p.x += Math.sin(p.elapsed * 8.5 + p.swayPhase) * 0.85 * safeDt;
        p.mesh.rotation.x += p.spinSpeed * safeDt;
        p.mesh.rotation.y += p.spinSpeed * 0.7 * safeDt;
        p.mesh.rotation.z += p.spinSpeed * 0.4 * safeDt;
      } else if (p.kind === 'steam') {
        p.x += Math.sin(p.elapsed * 3.8 + p.swayPhase) * 0.22 * safeDt;
      }
      p.y += p.vy * safeDt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === 'steam') {
        const steamScale = Math.sin(ratio * Math.PI) * 0.92;
        p.mesh.scale.setScalar(Math.max(0.04, steamScale));
      } else {
        p.mesh.scale.setScalar(Math.max(0.05, 1 - ratio));
      }
    }

    for (const c of this.coinStarPool) {
      if (!c.active) continue;
      c.elapsed += safeDt;
      const ratio = c.elapsed / c.duration;
      if (ratio >= 1) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }

      const bounced = stepBallisticWithFloor(c.body, c.floorY, safeDt);
      if (bounced) {
        c.body.vx *= 0.82;
        c.spinSpeedY *= 1.12;
      }

      c.mesh.position.set(c.body.x, c.body.y, c.z);
      c.mesh.rotation.y += c.spinSpeedY * safeDt;
      c.mesh.rotation.z += c.spinSpeedZ * safeDt;

      const fadeScale = ratio > 0.78 ? Math.max(0.02, 1 - (ratio - 0.78) / 0.22) : 1;
      c.mesh.scale.setScalar(fadeScale);
    }
  }

  public dispose(): void {
    for (const t of this.textPool) {
      t.texture.dispose();
      (t.sprite.material as THREE.SpriteMaterial).dispose();
    }
    this.sharedGeo.dispose();
    this.sharedConfettiGeo.dispose();
    this.sharedSteamGeo.dispose();
    this.sharedCoinGeo.dispose();
    this.sharedStarGeo.dispose();
    this.sharedGoldMat.dispose();
    this.sharedDustMat.dispose();
    this.sharedAlertMat.dispose();
    this.sharedSteamMat.dispose();
    for (const m of this.sharedConfettiMats) {
      m.dispose();
    }
    this.sharedCoinMat.dispose();
    this.sharedStarMat.dispose();
    this.steamTimers.clear();
    this.sparkTimers.clear();
  }
}
