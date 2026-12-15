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
      v.root.alpha = agent.state === 'in_room' ? 0.72 : 1;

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
    body.ellipse(0, 1, 8, 3).fill({ color: 0x0f172a, alpha: 0.2 });
    // Tiny legs
    body.rect(-4.5, -6, 3.5, 6).fill(0x334155);
    body.rect(1, -6, 3.5, 6).fill(0x334155);
    // Outfit torso (2-head chibi proportion)
    body.roundRect(-7, -18, 14, 13, 4).fill(outfitCol).stroke({ width: 1.4, color: 0x1e293b });
    // Back hair (behind face)
    body.circle(0, -28.5, 10.6).fill(hairCol);
    // Warm anime face (in front of back hair)
    body.circle(0, -26, 8.8).fill(0xffe4cc).stroke({ width: 1.4, color: 0x1e293b });
    // Bangs (top crown only, never covering eyes/cheeks)
    body.ellipse(0, -32.2, 8.6, 4.2).fill(hairCol);
    body.circle(-5.5, -29.5, 3.2).fill(hairCol);
    body.circle(5.5, -29.5, 3.2).fill(hairCol);
    // Blush cheeks
    body.ellipse(-5.2, -23.6, 1.8, 1.0).fill({ color: 0xfda4af, alpha: 0.85 });
    body.ellipse(5.2, -23.6, 1.8, 1.0).fill({ color: 0xfda4af, alpha: 0.85 });
    // Expressive anime eyes + sparkle
    body.ellipse(-3.3, -25.6, 1.5, 2.0).fill(0x0f172a);
    body.ellipse(3.3, -25.6, 1.5, 2.0).fill(0x0f172a);
    body.circle(-3.8, -26.3, 0.65).fill(0xffffff);
    body.circle(2.8, -26.3, 0.65).fill(0xffffff);
    // Tiny smile
    body.moveTo(-1.6, -22.2).quadraticCurveTo(0, -20.8, 1.6, -22.2).stroke({ width: 1.2, color: 0x9a3412 });

    const bubbleBg = new Graphics()
      .roundRect(-14, -56, 28, 16, 6)
      .fill(0xffffff)
      .stroke({ width: 1.4, color: 0x0284c7 });
    bubbleBg.visible = false;

    const bubbleTxt = new Text({
      text: '',
      style: { fontFamily: 'Nunito, sans-serif', fontSize: 10, fontWeight: '900', fill: 0x0f172a },
    });
    bubbleTxt.anchor.set(0.5);
    bubbleTxt.position.set(0, -48);
    bubbleTxt.visible = false;

    root.addChild(body, bubbleBg, bubbleTxt);
    return { root, body, bubbleBg, bubbleTxt, walkPhase: 0, lastBubble: '' };
  }

  public destroy(): void {
    this.visuals.clear();
    this.container.destroy({ children: true });
  }
}
