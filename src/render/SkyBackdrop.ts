import { Container, FillGradient, Graphics, Sprite } from 'pixi.js';
import type { GamePhase, WeatherType } from '@core/types';
import { getHouseArtTexture, getTreeArtTexture } from './AnimeArtAtlas';
import { getArtTexture } from './SpriteAssets';

interface CloudItem {
  graphic: Graphics;
  xNorm: number;
  yFrac: number;
  speed: number;
  scale: number;
}

interface StarItem {
  graphic: Graphics;
  xNorm: number;
  yFrac: number;
  phaseOffset: number;
}

interface RainDrop {
  graphic: Graphics;
  x: number;
  y: number;
  speed: number;
}

interface SakuraPetal {
  graphic: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayPhase: number;
  spinSpeed: number;
}

interface SkyPalette {
  top: number;
  mid: number;
  horizon: number;
  cloudTint: number;
  cloudAlpha: number;
  cityFar: number;
  cityNear: number;
  windowAlpha: number;
  starAlpha: number;
  ambientLampAlpha: number;
}

const PHASE_PALETTES: Record<GamePhase, SkyPalette> = {
  morning: {
    top: 0x3f9ae2,
    mid: 0x73c2f6,
    horizon: 0xd4f0ff,
    cloudTint: 0xffffff,
    cloudAlpha: 0.94,
    cityFar: 0x8fb5d4,
    cityNear: 0x6f96b8,
    windowAlpha: 0.08,
    starAlpha: 0,
    ambientLampAlpha: 0,
  },
  afternoon: {
    top: 0x2d87dc,
    mid: 0x67b8f7,
    horizon: 0xe3f5ff,
    cloudTint: 0xfffef8,
    cloudAlpha: 0.96,
    cityFar: 0x87add0,
    cityNear: 0x688db0,
    windowAlpha: 0.05,
    starAlpha: 0,
    ambientLampAlpha: 0,
  },
  evening: {
    top: 0x4b3f72,
    mid: 0xd96b63,
    horizon: 0xffc682,
    cloudTint: 0xffd2b3,
    cloudAlpha: 0.88,
    cityFar: 0x5c4f78,
    cityNear: 0x413859,
    windowAlpha: 0.65,
    starAlpha: 0.35,
    ambientLampAlpha: 0.65,
  },
  night: {
    top: 0x0b1224,
    mid: 0x162240,
    horizon: 0x2b3b5e,
    cloudTint: 0x475569,
    cloudAlpha: 0.42,
    cityFar: 0x18233a,
    cityNear: 0x101829,
    windowAlpha: 0.92,
    starAlpha: 0.95,
    ambientLampAlpha: 0.95,
  },
};

function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(c1: number, c2: number, t: number): number {
  const r1 = (c1 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff;
  const b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff;
  const g2 = (c2 >> 8) & 0xff;
  const b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}

export class SkyBackdrop {
  public readonly skyContainer = new Container();
  public readonly groundContainer = new Container();
  public readonly weatherContainer = new Container();

  private screenW = 1280;
  private screenH = 720;
  private currentPhase: GamePhase = 'morning';
  private currentWeather: WeatherType = 'sunny';
  private currentMinute = 360;
  private currentPlotWidth = 6;
  private timeAccum = 0;

  private skyBg = new Graphics();
  private celestialOrb = new Graphics();
  private starLayer = new Container();
  private cloudLayer = new Container();
  private cityFarLayer = new Container();
  private cityNearLayer = new Container();
  private cityLitWindows: Graphics[] = [];

  private clouds: CloudItem[] = [];
  private stars: StarItem[] = [];
  private rainDrops: RainDrop[] = [];
  private sakuraPetals: SakuraPetal[] = [];

  private groundGraphics = new Graphics();
  private lampGlowGraphics = new Graphics();
  private treeContainer = new Container();

  private lastPaletteKey = '';

  constructor() {
    this.skyContainer.label = 'SkyBackdrop';
    this.groundContainer.label = 'GroundAndStreet';
    this.weatherContainer.label = 'WeatherParticles';

    this.skyContainer.addChild(
      this.skyBg,
      this.starLayer,
      this.celestialOrb,
      this.cloudLayer,
      this.cityFarLayer,
      this.cityNearLayer,
    );

    this.groundContainer.addChild(this.groundGraphics, this.treeContainer, this.lampGlowGraphics);

    this.initStars();
    this.initClouds();
    this.initCitySilhouettes();
    this.initWeatherPools();
    this.rebuildGround();
  }

  public refreshArt(): void {
    this.rebuildGround();
  }

  private initStars(): void {
    for (let i = 0; i < 48; i++) {
      const radius = i % 4 === 0 ? 2.1 : 1.3;
      const g = new Graphics().circle(0, 0, radius).fill(0xfef9c3);
      this.starLayer.addChild(g);
      this.stars.push({
        graphic: g,
        xNorm: ((i * 73 + 17) % 100) / 100,
        yFrac: 0.04 + ((i * 41 + 9) % 52) / 100,
        phaseOffset: i * 0.7,
      });
    }
  }

  private initClouds(): void {
    for (let i = 0; i < 7; i++) {
      const g = new Graphics();
      // Puffy anime cloud silhouette with soft shadow base
      g.roundRect(-54, -8, 108, 28, 14).fill(0xdbeafe);
      g.circle(-28, -10, 20).fill(0xffffff);
      g.circle(0, -18, 26).fill(0xffffff);
      g.circle(28, -8, 18).fill(0xffffff);
      g.roundRect(-52, -10, 104, 24, 12).fill(0xffffff);
      this.cloudLayer.addChild(g);
      this.clouds.push({
        graphic: g,
        xNorm: i / 7,
        yFrac: 0.1 + (i % 3) * 0.09,
        speed: 0.008 + (i % 4) * 0.0035,
        scale: 0.75 + (i % 3) * 0.25,
      });
    }
  }

  private initCitySilhouettes(): void {
    // Far skyline strip (-1400 .. +1400)
    const farG = new Graphics();
    const nearG = new Graphics();
    const farWin = new Graphics();
    const nearWin = new Graphics();

    const farWidths = [90, 64, 110, 74, 130, 82, 95, 70, 115, 88, 92, 68, 118, 84, 96, 72];
    const farHeights = [160, 115, 220, 140, 260, 180, 135, 205, 175, 240, 150, 195, 250, 130, 190, 145];
    let xCursor = -1200;
    for (let i = 0; i < 30; i++) {
      const w = farWidths[i % farWidths.length];
      const h = farHeights[i % farHeights.length];
      farG.rect(xCursor, -h, w - 4, h).fill(0xffffff);
      // Warm window dots
      for (let wy = 16; wy < h - 18; wy += 18) {
        for (let wx = 10; wx < w - 16; wx += 16) {
          if ((wx + wy + i * 7) % 3 !== 0) {
            farWin.rect(xCursor + wx, -h + wy, 7, 9).fill(0xfef08a);
          }
        }
      }
      xCursor += w;
    }

    const nearWidths = [105, 82, 96, 120, 76, 110, 88, 102];
    const nearHeights = [105, 145, 92, 165, 120, 138, 96, 152];
    xCursor = -1200;
    for (let i = 0; i < 28; i++) {
      const w = nearWidths[i % nearWidths.length];
      const h = nearHeights[i % nearHeights.length];
      nearG.rect(xCursor, -h, w - 6, h).fill(0xffffff);
      for (let wy = 14; wy < h - 14; wy += 20) {
        for (let wx = 12; wx < w - 18; wx += 18) {
          if ((wx * 3 + wy + i) % 2 === 0) {
            nearWin.rect(xCursor + wx, -h + wy, 9, 10).fill(0xfde68a);
          }
        }
      }
      xCursor += w;
    }

    this.cityFarLayer.addChild(farG, farWin);
    this.cityNearLayer.addChild(nearG, nearWin);
    this.cityLitWindows = [farWin, nearWin];
  }

  private initWeatherPools(): void {
    for (let i = 0; i < 110; i++) {
      const g = new Graphics()
        .moveTo(0, 0)
        .lineTo(-5, 20)
        .stroke({ width: 1.6, color: 0xbae6fd, alpha: 0.65 });
      g.visible = false;
      this.weatherContainer.addChild(g);
      this.rainDrops.push({
        graphic: g,
        x: Math.random() * 1400,
        y: Math.random() * 900,
        speed: 620 + Math.random() * 260,
      });
    }

    for (let i = 0; i < 55; i++) {
      const g = new Graphics()
        .ellipse(0, 0, 5.5, 3)
        .fill(i % 2 === 0 ? 0xfbcfe8 : 0xf9a8d4);
      g.visible = false;
      this.weatherContainer.addChild(g);
      this.sakuraPetals.push({
        graphic: g,
        x: Math.random() * 1400,
        y: Math.random() * 900,
        vx: -28 - Math.random() * 22,
        vy: 38 + Math.random() * 26,
        swayPhase: Math.random() * Math.PI * 2,
        spinSpeed: 1.4 + Math.random() * 2.2,
      });
    }
  }

  public resize(width: number, height: number): void {
    this.screenW = Math.max(1, width);
    this.screenH = Math.max(1, height);
    this.lastPaletteKey = '';
    this.layoutScreenElements();
  }

  public setState(
    phase: GamePhase,
    weather: WeatherType,
    minuteOfDay: number,
    plotWidth: number,
  ): void {
    const weatherChanged = this.currentWeather !== weather;
    const plotChanged = this.currentPlotWidth !== plotWidth;

    this.currentPhase = phase;
    this.currentWeather = weather;
    this.currentMinute = minuteOfDay;
    this.currentPlotWidth = plotWidth;

    if (weatherChanged) {
      for (const drop of this.rainDrops) {
        drop.graphic.visible = weather === 'rainy';
      }
      for (const petal of this.sakuraPetals) {
        petal.graphic.visible = weather === 'sakura';
      }
      this.rebuildTrees();
    }

    if (plotChanged) {
      this.rebuildGround();
    }
  }

  private getBlendedPalette(): SkyPalette {
    // Blend smoothly based on minuteOfDay (360=06:00, 600=10:00, 960=16:00, 1200=20:00, 1440=24:00)
    const m = Math.max(360, Math.min(1440, this.currentMinute));
    let from: SkyPalette = PHASE_PALETTES[this.currentPhase];
    let to: SkyPalette = from;
    let t = 0;

    if (m < 600) {
      from = PHASE_PALETTES.morning;
      to = PHASE_PALETTES.afternoon;
      t = Math.max(0, (m - 510) / 90);
    } else if (m < 960) {
      from = PHASE_PALETTES.afternoon;
      to = PHASE_PALETTES.evening;
      t = Math.max(0, (m - 880) / 80);
    } else if (m < 1200) {
      from = PHASE_PALETTES.evening;
      to = PHASE_PALETTES.night;
      t = Math.max(0, (m - 1090) / 110);
    } else {
      from = PHASE_PALETTES.night;
      to = PHASE_PALETTES.night;
      t = 0;
    }

    const rainyDamp = this.currentWeather === 'rainy' ? 0.25 : 0;

    let top = lerpColor(from.top, to.top, t);
    let mid = lerpColor(from.mid, to.mid, t);
    let horizon = lerpColor(from.horizon, to.horizon, t);

    if (rainyDamp > 0) {
      top = lerpColor(top, 0x475569, rainyDamp);
      mid = lerpColor(mid, 0x64748b, rainyDamp);
      horizon = lerpColor(horizon, 0x94a3b8, rainyDamp);
    }

    return {
      top,
      mid,
      horizon,
      cloudTint: lerpColor(from.cloudTint, to.cloudTint, t),
      cloudAlpha: lerpNumber(from.cloudAlpha, to.cloudAlpha, t),
      cityFar: lerpColor(from.cityFar, to.cityFar, t),
      cityNear: lerpColor(from.cityNear, to.cityNear, t),
      windowAlpha: lerpNumber(from.windowAlpha, to.windowAlpha, t),
      starAlpha: lerpNumber(from.starAlpha, to.starAlpha, t),
      ambientLampAlpha: lerpNumber(from.ambientLampAlpha, to.ambientLampAlpha, t),
    };
  }

  private layoutScreenElements(): void {
    const pal = this.getBlendedPalette();
    const key = `${pal.top}_${pal.mid}_${pal.horizon}_${this.screenW}_${this.screenH}`;

    if (key !== this.lastPaletteKey) {
      this.lastPaletteKey = key;
      const grad = new FillGradient({
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        colorStops: [
          { offset: 0, color: pal.top },
          { offset: 0.58, color: pal.mid },
          { offset: 1, color: pal.horizon },
        ],
      });
      this.skyBg.clear().rect(0, 0, this.screenW, this.screenH).fill(grad);
    }

    // Celestial orb (Sun by day, Moon by night)
    const dayNorm = Math.max(0, Math.min(1, (this.currentMinute - 360) / 1080));
    const isNight = this.currentMinute >= 1170;
    const arcX = this.screenW * (0.12 + dayNorm * 0.76);
    const arcY = this.screenH * (0.28 - Math.sin(dayNorm * Math.PI) * 0.18);

    this.celestialOrb.clear();
    if (this.currentWeather !== 'rainy') {
      if (isNight) {
        this.celestialOrb.circle(0, 0, 34).fill({ color: 0xfef9c3, alpha: 0.16 });
        this.celestialOrb.circle(0, 0, 20).fill(0xfef08a);
        this.celestialOrb.circle(7, -4, 16).fill(pal.top);
      } else {
        const sunColor = this.currentPhase === 'evening' ? 0xfdba74 : 0xfef08a;
        this.celestialOrb.circle(0, 0, 44).fill({ color: sunColor, alpha: 0.22 });
        this.celestialOrb.circle(0, 0, 24).fill(sunColor);
      }
    }
    this.celestialOrb.position.set(arcX, arcY);

    // Stars
    this.starLayer.alpha = this.currentWeather === 'rainy' ? 0 : pal.starAlpha;
    for (const s of this.stars) {
      s.graphic.position.set(s.xNorm * this.screenW, s.yFrac * this.screenH);
    }

    // City tint & windows
    if (this.cityFarLayer.children[0]) {
      this.cityFarLayer.children[0].tint = pal.cityFar;
    }
    if (this.cityNearLayer.children[0]) {
      this.cityNearLayer.children[0].tint = pal.cityNear;
    }
    for (const w of this.cityLitWindows) {
      w.alpha = pal.windowAlpha;
    }

    this.lampGlowGraphics.alpha = pal.ambientLampAlpha;
  }

  private rebuildGround(): void {
    const plotPx = this.currentPlotWidth * 128;
    const halfPlot = plotPx / 2;
    const totalHalfSpan = Math.max(1600, halfPlot + 900);

    const g = this.groundGraphics;
    g.clear();

    // Underground earth cross-section (frames B1 cleanly)
    g.rect(-totalHalfSpan, 14, totalHalfSpan * 2, 420).fill(0x4a3525);
    g.rect(-totalHalfSpan, 14, totalHalfSpan * 2, 22).fill(0x5c4330);
    // Subtle pebble/strata bands in soil
    for (let sx = -totalHalfSpan + 40; sx < totalHalfSpan; sx += 95) {
      g.roundRect(sx, 54 + (Math.abs(sx) % 3) * 18, 28, 7, 3).fill(0x3a281c);
      g.roundRect(sx + 38, 96 + (Math.abs(sx) % 4) * 12, 18, 6, 3).fill(0x5a4230);
    }

    // Sidewalk & asphalt foreground street (matching 03_gameplay_sideview.jpg)
    g.rect(-totalHalfSpan, 0, totalHalfSpan * 2, 14).fill(0xd6d3d1);
    g.rect(-totalHalfSpan, 0, totalHalfSpan * 2, 3).fill(0xf5f5f4);
    g.rect(-totalHalfSpan, 12, totalHalfSpan * 2, 3).fill(0x78716c);

    for (let x = -totalHalfSpan; x < totalHalfSpan; x += 64) {
      g.moveTo(x, 0).lineTo(x, 14).stroke({ width: 1, color: 0xa8a29e });
    }

    const leftEdge = -halfPlot;
    const rightEdge = halfPlot;
    g.rect(-totalHalfSpan, -6, totalHalfSpan - halfPlot, 6).fill(0x65a30d);
    g.rect(rightEdge, -6, totalHalfSpan - halfPlot, 6).fill(0x65a30d);

    const lampPositions = [leftEdge - 66, rightEdge + 66, leftEdge - 260, rightEdge + 260];
    this.lampGlowGraphics.clear();
    for (const lx of lampPositions) {
      g.rect(lx - 3, -92, 6, 92).fill(0x334155);
      g.roundRect(lx - 11, -98, 22, 8, 4).fill(0x475569);
      g.circle(lx, -90, 5).fill(0xfef08a);

      this.lampGlowGraphics
        .moveTo(lx - 6, -88)
        .lineTo(lx - 38, 0)
        .lineTo(lx + 38, 0)
        .lineTo(lx + 6, -88)
        .closePath()
        .fill({ color: 0xfde047, alpha: 0.2 });
    }

    this.rebuildTrees();
  }

  private rebuildTrees(): void {
    const plotPx = this.currentPlotWidth * 128;
    const halfPlot = plotPx / 2;
    const isSakura = this.currentWeather === 'sakura';
    const isNight = this.currentPhase === 'night' || this.currentPhase === 'evening';

    const old = this.treeContainer.removeChildren();
    for (const child of old) child.destroy({ children: true });

    // Illustrated side streetscape wings from 03_gameplay_sideview.jpg
    const leftWingTex = getArtTexture('scene_side_left');
    const rightWingTex = getArtTexture('scene_side_right');
    if (leftWingTex && rightWingTex) {
      const wingL = new Sprite(leftWingTex);
      wingL.anchor.set(1, 0.905);
      wingL.position.set(-halfPlot - 8, 14);
      wingL.width = 185;
      wingL.height = 290;
      wingL.tint = isNight ? 0x64748b : 0xffffff;

      const wingR = new Sprite(rightWingTex);
      wingR.anchor.set(0, 0.905);
      wingR.position.set(halfPlot + 8, 14);
      wingR.width = 185;
      wingR.height = 290;
      wingR.tint = isNight ? 0x64748b : 0xffffff;

      this.treeContainer.addChild(wingL, wingR);
    }

    // Cel-shaded anime houses & extra trees farther out beyond the side wings
    const houseConfigs: Array<{ x: number; v: 0 | 1 }> = [
      { x: -halfPlot - 360, v: 0 },
      { x: -halfPlot - 520, v: 1 },
      { x: halfPlot + 235, v: 1 },
      { x: halfPlot + 395, v: 0 },
    ];
    for (const hc of houseConfigs) {
      const hTex = getHouseArtTexture(hc.v, isNight);
      const hSp = new Sprite(hTex);
      hSp.anchor.set(0, 1);
      hSp.position.set(hc.x, 4);
      hSp.width = 138;
      hSp.height = 120;
      this.treeContainer.addChild(hSp);
    }

    const treePositions = [
      { x: -halfPlot - 320, s: 0.95, v: 0 as const },
      { x: -halfPlot - 480, s: 0.88, v: 1 as const },
      { x: halfPlot + 320, s: 0.95, v: 1 as const },
      { x: halfPlot + 470, s: 0.88, v: 0 as const },
    ];
    for (const tp of treePositions) {
      const tTex = getTreeArtTexture(tp.v);
      const tSp = new Sprite(tTex);
      tSp.anchor.set(0.5, 1);
      tSp.position.set(tp.x, 2);
      tSp.scale.set(tp.s);
      if (isSakura) tSp.tint = 0xfbcfe8;
      else if (isNight) tSp.tint = 0x64748b;
      this.treeContainer.addChild(tSp);
    }
  }

  public update(dtSec: number, cameraX: number, cameraY: number, cameraZoom: number): void {
    this.timeAccum += dtSec;
    this.layoutScreenElements();

    // Twinkle stars
    if (this.starLayer.alpha > 0.01) {
      for (const s of this.stars) {
        s.graphic.alpha = 0.55 + 0.45 * Math.sin(this.timeAccum * 2.4 + s.phaseOffset);
      }
    }

    // Drift clouds
    for (const c of this.clouds) {
      c.xNorm = (c.xNorm + c.speed * dtSec) % 1.2;
      const cx = (c.xNorm - 0.1) * this.screenW;
      const cy = c.yFrac * this.screenH;
      c.graphic.position.set(cx, cy);
      c.graphic.scale.set(c.scale);
      c.graphic.tint = PHASE_PALETTES[this.currentPhase].cloudTint;
      c.graphic.alpha = PHASE_PALETTES[this.currentPhase].cloudAlpha;
    }

    // Parallax city skyline anchored near horizon/ground
    const worldGroundScreenY = cameraY; // world y=0 in screen space
    const skylineY = Math.min(this.screenH * 0.92, Math.max(this.screenH * 0.56, worldGroundScreenY));
    const offsetX = cameraX - this.screenW * 0.5;
    this.cityFarLayer.position.set(this.screenW * 0.5 + offsetX * 0.14, skylineY);
    this.cityFarLayer.scale.set(Math.max(0.75, Math.min(1.15, cameraZoom * 0.95)));
    this.cityNearLayer.position.set(this.screenW * 0.5 + offsetX * 0.26, skylineY + 8);
    this.cityNearLayer.scale.set(Math.max(0.8, Math.min(1.2, cameraZoom)));

    // Weather particles
    if (this.currentWeather === 'rainy') {
      for (const drop of this.rainDrops) {
        drop.x -= drop.speed * 0.25 * dtSec;
        drop.y += drop.speed * dtSec;
        if (drop.y > this.screenH + 30) {
          drop.y = -20;
          drop.x = Math.random() * (this.screenW + 250);
        }
        if (drop.x < -30) {
          drop.x = this.screenW + 20;
        }
        drop.graphic.position.set(drop.x, drop.y);
      }
    } else if (this.currentWeather === 'sakura') {
      for (const petal of this.sakuraPetals) {
        petal.swayPhase += dtSec * 2.5;
        petal.x += (petal.vx + Math.sin(petal.swayPhase) * 20) * dtSec;
        petal.y += petal.vy * dtSec;
        petal.graphic.rotation += petal.spinSpeed * dtSec;
        if (petal.y > this.screenH + 20) {
          petal.y = -15;
          petal.x = Math.random() * (this.screenW + 200);
        }
        if (petal.x < -20) {
          petal.x = this.screenW + 20;
        }
        petal.graphic.position.set(petal.x, petal.y);
      }
    }
  }

  public destroy(): void {
    this.skyContainer.destroy({ children: true });
    this.groundContainer.destroy({ children: true });
    this.weatherContainer.destroy({ children: true });
    this.clouds.length = 0;
    this.stars.length = 0;
    this.rainDrops.length = 0;
    this.sakuraPetals.length = 0;
    this.cityLitWindows.length = 0;
  }
}
