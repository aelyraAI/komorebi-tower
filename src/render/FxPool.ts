import { Container, Graphics, Text } from 'pixi.js';
import type { FxEvent } from '@core/types';

interface FloatingTextSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  startX: number;
  startY: number;
  vy: number;
  label: Text;
}

interface ParticleSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  baseScale: number;
  graphic: Graphics;
}

const MAX_TEXT_POOL = 36;
const MAX_PARTICLE_POOL = 84;
const MAX_SEEN_EVENTS = 250;

export class FxPool {
  public readonly container = new Container();

  private textPool: FloatingTextSlot[] = [];
  private particlePool: ParticleSlot[] = [];
  private seenEventIds = new Set<string>();
  private seenQueue: string[] = [];

  constructor() {
    this.container.label = 'FxPool';
    this.warmPools();
  }

  private warmPools(): void {
    for (let i = 0; i < MAX_TEXT_POOL; i++) {
      const label = new Text({
        text: '',
        style: {
          fontFamily: '"Nunito", "Segoe UI", sans-serif',
          fontSize: 16,
          fontWeight: '800',
          fill: 0xfef08a,
          stroke: { color: 0x1e293b, width: 3.5 },
        },
      });
      label.anchor.set(0.5);
      label.visible = false;
      this.container.addChild(label);
      this.textPool.push({
        active: false,
        elapsed: 0,
        duration: 1.15,
        startX: 0,
        startY: 0,
        vy: -38,
        label,
      });
    }

    for (let i = 0; i < MAX_PARTICLE_POOL; i++) {
      const graphic = new Graphics()
        .circle(0, 0, 4)
        .fill(0xfde047);
      graphic.visible = false;
      this.container.addChild(graphic);
      this.particlePool.push({
        active: false,
        elapsed: 0,
        duration: 0.7,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        baseScale: 1,
        graphic,
      });
    }
  }

  public processEvents(
    events: FxEvent[],
    slotToX: (slotX: number) => number,
    floorToCenterY: (floor: number) => number,
  ): void {
    for (const ev of events) {
      if (this.seenEventIds.has(ev.id)) {
        continue;
      }
      this.seenEventIds.add(ev.id);
      this.seenQueue.push(ev.id);
      if (this.seenQueue.length > MAX_SEEN_EVENTS) {
        const oldest = this.seenQueue.shift();
        if (oldest) {
          this.seenEventIds.delete(oldest);
        }
      }

      const wx = slotToX(ev.slotX);
      const wy = floorToCenterY(ev.floor);

      if (ev.type === 'coin') {
        const amount = ev.value ?? 0;
        const text = ev.text ?? (amount > 0 ? `+¥${amount.toLocaleString()}` : '+¥');
        this.spawnFloatingText(wx, wy - 16, text, 0xfde047);
        this.spawnBurst(wx, wy - 8, 5, 0xfacc15, 48, 30);
      } else if (ev.type === 'star') {
        const text = ev.text ?? '★ +Star!';
        this.spawnFloatingText(wx, wy - 20, text, 0xf9a8d4);
        this.spawnBurst(wx, wy - 12, 8, 0xf472b6, 64, 10);
      } else if (ev.type === 'scaffolding') {
        this.spawnDustBurst(wx, wy + 18, 10);
      } else if (ev.type === 'alert') {
        this.spawnFloatingText(wx, wy - 22, ev.text ?? '!', 0xfca5a5);
      }
    }
  }

  public spawnFloatingText(x: number, y: number, text: string, colorHex: number): void {
    const slot = this.textPool.find((s) => !s.active) ?? this.textPool[0];
    if (!slot) return;

    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 1.2;
    slot.startX = x;
    slot.startY = y;
    slot.vy = -42;

    slot.label.text = text;
    slot.label.style.fill = colorHex;
    slot.label.position.set(x, y);
    slot.label.alpha = 1;
    slot.label.scale.set(0.85);
    slot.label.visible = true;
  }

  public spawnBurst(
    x: number,
    y: number,
    count: number,
    colorHex: number,
    speed: number,
    gravity: number,
  ): void {
    let spawned = 0;
    for (const slot of this.particlePool) {
      if (slot.active) continue;
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const mag = speed * (0.55 + Math.random() * 0.65);

      slot.active = true;
      slot.elapsed = 0;
      slot.duration = 0.55 + Math.random() * 0.35;
      slot.x = x + (Math.random() - 0.5) * 14;
      slot.y = y + (Math.random() - 0.5) * 10;
      slot.vx = Math.cos(angle) * mag;
      slot.vy = Math.sin(angle) * mag;
      slot.gravity = gravity;
      slot.baseScale = 0.65 + Math.random() * 0.65;

      slot.graphic.tint = colorHex;
      slot.graphic.position.set(slot.x, slot.y);
      slot.graphic.scale.set(slot.baseScale);
      slot.graphic.alpha = 1;
      slot.graphic.visible = true;

      spawned++;
      if (spawned >= count) break;
    }
  }

  public spawnDustBurst(x: number, y: number, count: number): void {
    let spawned = 0;
    for (const slot of this.particlePool) {
      if (slot.active) continue;
      const dir = Math.random() < 0.5 ? -1 : 1;

      slot.active = true;
      slot.elapsed = 0;
      slot.duration = 0.65 + Math.random() * 0.35;
      slot.x = x + (Math.random() - 0.5) * 60;
      slot.y = y + (Math.random() - 0.5) * 16;
      slot.vx = dir * (18 + Math.random() * 34);
      slot.vy = -(14 + Math.random() * 24);
      slot.gravity = -8;
      slot.baseScale = 1.2 + Math.random() * 0.9;

      slot.graphic.tint = 0xe2e8f0;
      slot.graphic.position.set(slot.x, slot.y);
      slot.graphic.scale.set(slot.baseScale);
      slot.graphic.alpha = 0.85;
      slot.graphic.visible = true;

      spawned++;
      if (spawned >= count) break;
    }
  }

  public update(dtSec: number): void {
    for (const slot of this.textPool) {
      if (!slot.active) continue;
      slot.elapsed += dtSec;
      const t = slot.elapsed / slot.duration;
      if (t >= 1) {
        slot.active = false;
        slot.label.visible = false;
        continue;
      }

      const easeOut = 1 - (1 - t) * (1 - t);
      slot.label.position.set(slot.startX, slot.startY + slot.vy * easeOut);
      const popScale = t < 0.2 ? 0.85 + (t / 0.2) * 0.25 : 1.1 - (t - 0.2) * 0.12;
      slot.label.scale.set(popScale);
      slot.label.alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
    }

    for (const slot of this.particlePool) {
      if (!slot.active) continue;
      slot.elapsed += dtSec;
      const t = slot.elapsed / slot.duration;
      if (t >= 1) {
        slot.active = false;
        slot.graphic.visible = false;
        continue;
      }

      slot.vy += slot.gravity * dtSec;
      slot.x += slot.vx * dtSec;
      slot.y += slot.vy * dtSec;
      slot.graphic.position.set(slot.x, slot.y);
      slot.graphic.alpha = 1 - t;
      slot.graphic.scale.set(slot.baseScale * (1 - t * 0.45));
    }
  }

  public destroy(): void {
    this.seenEventIds.clear();
    this.seenQueue.length = 0;
    this.container.destroy({ children: true });
    this.textPool.length = 0;
    this.particlePool.length = 0;
  }
}
