import { Container, Graphics, Text } from 'pixi.js';
import type { ChibiAgent, EngineSnapshot } from '@core/types';
import { floorToBottomY, slotToWorldX } from './TowerRenderer';

interface ChibiVisual {
  root: Container;
  body: Graphics;
  bubbleBg: Graphics;
  bubbleTxt: Text;
  walkPhase: number;
  lastBubble: string;
}

function parseHexColor(hex: string, fallback: number): number {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return Number.isFinite(n) ? n : fallback;
}

export class ChibiRenderer {
  public readonly container = new Container();
  private visuals = new Map<string, ChibiVisual>();

  constructor() {
    this.container.label = 'ChibiRenderer';
  }

  public update(snapshot: EngineSnapshot, dtSec: number): void {
    const activeIds = new Set(snapshot.chibis.map((c) => c.id));
    for (const [id, v] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        v.root.destroy({ children: true });
        this.visuals.delete(id);
      }
    }

    for (const agent of snapshot.chibis) {
      let v = this.visuals.get(agent.id);
      if (!v) {
        v = this.createVisual(agent);
        this.visuals.set(agent.id, v);
        this.container.addChild(v.root);
      }

      const wx = slotToWorldX(agent.slotX, snapshot.plotWidth);
      const wy = floorToBottomY(agent.floor) - 8;

      if (agent.state === 'walking' || agent.state === 'leaving') {
        v.walkPhase += dtSec * 12;
      } else {
        v.walkPhase = 0;
      }

      const bobY = agent.state === 'walking' || agent.state === 'leaving' ? Math.abs(Math.sin(v.walkPhase)) * -3.5 : 0;
      const stretchX = agent.state === 'walking' ? 1 + Math.sin(v.walkPhase * 2) * 0.04 : 1;
      v.root.position.set(wx, wy + bobY);
      v.body.scale.set(stretchX, 2 - stretchX);
      v.root.visible = agent.state !== 'in_room' || agent.isResident;
      v.root.alpha = agent.state === 'in_room' ? 0.78 : 1;

      const bubble = agent.bubbleText ?? '';
      if (bubble !== v.lastBubble) {
        v.lastBubble = bubble;
        if (bubble) {
          v.bubbleTxt.text = bubble;
          v.bubbleBg.visible = true;
          v.bubbleTxt.visible = true;
        } else {
          v.bubbleBg.visible = false;
          v.bubbleTxt.visible = false;
        }
      }
    }
  }

  private createVisual(agent: ChibiAgent): ChibiVisual {
    const root = new Container();
    const body = new Graphics();

    const hairCol = parseHexColor(agent.hairColor, 0x3b2b4a);
    const outfitCol = parseHexColor(agent.outfitColor, 0x0ea5e9);

    // Shadow
    body.ellipse(0, 1, 9, 3).fill({ color: 0x0f172a, alpha: 0.22 });
    // Cute shoes & legs
    body.roundRect(-5, -6, 4, 6, 1.5).fill(0x334155);
    body.roundRect(1, -6, 4, 6, 1.5).fill(0x334155);
    // Tiny arms
    body.roundRect(-10, -18, 3.5, 9, 1.5).fill(0xffe4cc).stroke({ width: 1, color: 0x1e293b });
    body.roundRect(6.5, -18, 3.5, 9, 1.5).fill(0xffe4cc).stroke({ width: 1, color: 0x1e293b });
    // Outfit torso (2-head chibi proportion)
    body.roundRect(-7.5, -19, 15, 14, 4.5).fill(outfitCol).stroke({ width: 1.4, color: 0x1e293b });
    // Crisp shirt collar detail
    body.poly([-3, -19, 0, -15, 3, -19]).fill(0xffffff);
    // Back hair (behind head)
    if (agent.hairStyle === 'long' || agent.hairStyle === 'bob') {
      body.roundRect(-11, -34, 22, agent.hairStyle === 'long' ? 20 : 14, 9).fill(hairCol);
    } else {
      body.circle(0, -29, 11).fill(hairCol);
    }
    // Warm anime face
    body.circle(0, -26.5, 9.2).fill(0xffe4cc).stroke({ width: 1.4, color: 0x1e293b });
    // Bangs & side locks
    body.ellipse(0, -33, 9, 4.4).fill(hairCol);
    body.circle(-6, -30, 3.2).fill(hairCol);
    body.circle(6, -30, 3.2).fill(hairCol);
    // Rosy anime cheeks
    body.ellipse(-5.4, -24, 1.9, 1.0).fill({ color: 0xfda4af, alpha: 0.85 });
    body.ellipse(5.4, -24, 1.9, 1.0).fill({ color: 0xfda4af, alpha: 0.85 });
    // Expressive anime eyes with white highlight
    body.ellipse(-3.4, -26.2, 1.6, 2.2).fill(0x0f172a);
    body.ellipse(3.4, -26.2, 1.6, 2.2).fill(0x0f172a);
    body.circle(-4.0, -27.0, 0.7).fill(0xffffff);
    body.circle(2.8, -27.0, 0.7).fill(0xffffff);
    // Tiny cheerful mouth
    body.moveTo(-1.5, -22.5).quadraticCurveTo(0, -21, 1.5, -22.5).stroke({ width: 1.2, color: 0x9a3412 });

    // Speech bubble with crisp tail (matching "3F" / "1F" bubbles in 03_gameplay_sideview.jpg)
    const bubbleBg = new Graphics()
      .roundRect(-15, -59, 30, 17, 7)
      .fill(0xffffff)
      .stroke({ width: 1.6, color: 0x334155 });
    bubbleBg.poly([-3, -42, 3, -42, 0, -37]).fill(0xffffff).stroke({ width: 1.2, color: 0x334155 });
    bubbleBg.visible = false;

    const bubbleTxt = new Text({
      text: '',
      style: { fontFamily: 'Nunito, sans-serif', fontSize: 10, fontWeight: '900', fill: 0x0f172a },
    });
    bubbleTxt.anchor.set(0.5);
    bubbleTxt.position.set(0, -50.5);
    bubbleTxt.visible = false;

    root.addChild(body, bubbleBg, bubbleTxt);
    return { root, body, bubbleBg, bubbleTxt, walkPhase: 0, lastBubble: '' };
  }

  public destroy(): void {
    this.visuals.clear();
    this.container.destroy({ children: true });
  }
}
