import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { ChibiAgent, EngineSnapshot } from '@core/types';
import { getChibiArtTexture } from './AnimeArtAtlas';
import { getArtTexture, type ArtAssetKey } from './SpriteAssets';
import { floorToBottomY, slotToWorldX } from './TowerRenderer';

interface ChibiVisual {
  root: Container;
  sprite: Sprite;
  baseScale: number;
  bubbleBg: Graphics;
  bubbleTxt: Text;
  walkPhase: number;
  lastBubble: string;
  lastWorldX: number;
  facingDir: 1 | -1;
}

const ROLE_TEX_KEY: Record<ChibiAgent['role'], ArtAssetKey> = {
  worker: 'chibi_worker',
  barista: 'chibi_barista',
  office: 'chibi_office',
  resident: 'chibi_resident',
  gamer: 'chibi_gamer',
  vip: 'chibi_vip',
};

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
        v = this.createVisual(agent, snapshot.plotWidth);
        this.visuals.set(agent.id, v);
        this.container.addChild(v.root);
      }

      const wx = slotToWorldX(agent.slotX, snapshot.plotWidth);
      const wy = floorToBottomY(agent.floor) - 5;

      const dx = wx - v.lastWorldX;
      if (Math.abs(dx) > 0.25) {
        v.facingDir = dx < 0 ? -1 : 1;
      }
      v.lastWorldX = wx;

      if (agent.state === 'walking' || agent.state === 'leaving') {
        v.walkPhase += dtSec * 12;
      } else {
        v.walkPhase = 0;
      }

      const bobY = agent.state === 'walking' || agent.state === 'leaving' ? Math.abs(Math.sin(v.walkPhase)) * -3 : 0;
      const tilt = agent.state === 'walking' || agent.state === 'leaving' ? Math.sin(v.walkPhase) * 0.045 : 0;
      v.root.position.set(wx, wy + bobY);
      v.sprite.scale.set(v.baseScale * v.facingDir, v.baseScale);
      v.sprite.rotation = tilt;
      v.root.visible = agent.state !== 'in_room' || agent.isResident;
      v.root.alpha = agent.state === 'in_room' ? 0.92 : 1;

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

  private createVisual(agent: ChibiAgent, plotWidth: number): ChibiVisual {
    const root = new Container();
    const tex = getArtTexture(ROLE_TEX_KEY[agent.role] ?? 'chibi_resident') ?? getChibiArtTexture(agent.role, agent.id.length);
    const sprite = new Sprite(tex);
    sprite.anchor.set(0.5, 1);

    const targetHeight = agent.role === 'vip' ? 54 : 50;
    const baseScale = tex.height > 1 ? targetHeight / tex.height : 1;
    sprite.scale.set(baseScale);

    // Speech bubble matching 03_gameplay_sideview.jpg ("1F", "3F", etc.)
    const bubbleBg = new Graphics()
      .roundRect(-16, -targetHeight - 22, 32, 17, 7)
      .fill(0xffffff)
      .stroke({ width: 1.5, color: 0x334155 })
      .poly([-3, -targetHeight - 5, 3, -targetHeight - 5, 0, -targetHeight])
      .fill(0xffffff);
    const bubbleTxt = new Text({
      text: '',
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 9,
        fontWeight: '900',
        fill: 0x0f172a,
      },
    });
    bubbleTxt.anchor.set(0.5);
    bubbleTxt.position.set(0, -targetHeight - 13.5);
    bubbleBg.visible = false;
    bubbleTxt.visible = false;

    root.addChild(sprite, bubbleBg, bubbleTxt);

    return {
      root,
      sprite,
      baseScale,
      bubbleBg,
      bubbleTxt,
      walkPhase: Math.random() * Math.PI * 2,
      lastBubble: '',
      lastWorldX: slotToWorldX(agent.slotX, plotWidth),
      facingDir: 1,
    };
  }

  public destroy(): void {
    this.visuals.clear();
    this.container.destroy({ children: true });
  }
}
