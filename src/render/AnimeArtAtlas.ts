import * as PIXI from 'pixi.js';
import type { ChibiAgent, RoomType } from '../core/types';

const INK = '#2e221d';
const INK_SOFT = '#47362e';

const textureCache = new Map<string, PIXI.Texture>();

function makeHiDpiCanvas(w: number, h: number, scale = 2): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

function getOrCreateTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  scale = 2,
): PIXI.Texture {
  const existing = textureCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return PIXI.Texture.EMPTY;

  const { canvas, ctx } = makeHiDpiCanvas(w, h, scale);
  draw(ctx, w, h);
  const tex = PIXI.Texture.from(canvas);
  textureCache.set(key, tex);
  return tex;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function fillStrokeRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
  stroke = INK,
  lineWidth = 1.4,
  r = 0,
): void {
  if (r > 0) {
    roundRectPath(ctx, x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function drawAnimeWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isNight: boolean,
  hasBlinds = false,
): void {
  const skyGrad = ctx.createLinearGradient(x, y, x, y + h);
  if (isNight) {
    skyGrad.addColorStop(0, '#182b4d');
    skyGrad.addColorStop(1, '#284574');
  } else {
    skyGrad.addColorStop(0, '#9bd6fa');
    skyGrad.addColorStop(0.65, '#d6f0ff');
    skyGrad.addColorStop(1, '#eaf8e6');
  }
  fillStrokeRect(ctx, x, y, w, h, skyGrad, '#5d6b7a', 2, 3);

  // Subtle outside tree/city hint inside window
  ctx.save();
  roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 2);
  ctx.clip();
  if (!isNight) {
    ctx.fillStyle = 'rgba(130, 196, 132, 0.55)';
    ctx.beginPath();
    ctx.arc(x + w * 0.25, y + h * 0.85, w * 0.26, 0, Math.PI * 2);
    ctx.arc(x + w * 0.78, y + h * 0.88, w * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  // Diagonal glossy glass shine
  ctx.fillStyle = isNight ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.14, y);
  ctx.lineTo(x + w * 0.34, y);
  ctx.lineTo(x + w * 0.08, y + h);
  ctx.lineTo(x - w * 0.08, y + h);
  ctx.closePath();
  ctx.fill();

  if (hasBlinds) {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
    ctx.fillRect(x + 1, y + 1, w - 2, h * 0.26);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 0.9;
    for (let by = y + 5; by < y + h * 0.26; by += 5) {
      ctx.beginPath();
      ctx.moveTo(x + 2, by);
      ctx.lineTo(x + w - 2, by);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Mullions
  ctx.strokeStyle = '#6c7a89';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y);
  ctx.lineTo(x + w * 0.5, y + h);
  ctx.moveTo(x, y + h * 0.54);
  ctx.lineTo(x + w, y + h * 0.54);
  ctx.stroke();
}

function drawPottedPlant(
  ctx: CanvasRenderingContext2D,
  cx: number,
  floorY: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(cx, floorY);
  ctx.scale(scale, scale);

  // Terracotta pot with rim
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(8, -14);
  ctx.lineTo(6, 0);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fillStyle = '#c8724b';
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  fillStrokeRect(ctx, -9.5, -17, 19, 4, '#de865b', INK, 1.2, 1.5);

  // Lush layered anime leaves
  const leafClusters: Array<[number, number, number, string]> = [
    [-5, -24, 6.5, '#3b8c47'],
    [5, -25, 6.5, '#3b8c47'],
    [0, -31, 7.5, '#4fa958'],
    [-3, -29, 4.5, '#7ad076'],
    [4, -22, 4.5, '#66bf67'],
  ];
  for (const [lx, ly, lr, col] of leafClusters) {
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK_SOFT;
    ctx.stroke();
  }
  ctx.restore();
}

function drawPendantLight(
  ctx: CanvasRenderingContext2D,
  x: number,
  ceilY: number,
  dropLen: number,
  glowRadius: number,
  isNight: boolean,
): void {
  // Light cone
  const coneGrad = ctx.createRadialGradient(x, ceilY + dropLen + 4, 2, x, ceilY + dropLen + 26, glowRadius);
  coneGrad.addColorStop(0, isNight ? 'rgba(254, 240, 138, 0.52)' : 'rgba(254, 243, 199, 0.36)');
  coneGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(x - 5, ceilY + dropLen + 2);
  ctx.lineTo(x + 5, ceilY + dropLen + 2);
  ctx.lineTo(x + glowRadius * 0.9, ceilY + dropLen + 56);
  ctx.lineTo(x - glowRadius * 0.9, ceilY + dropLen + 56);
  ctx.closePath();
  ctx.fill();

  // Cord + shade
  ctx.strokeStyle = INK_SOFT;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, ceilY);
  ctx.lineTo(x, ceilY + dropLen);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, ceilY + dropLen + 4, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#fef08a';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x - 7, ceilY + dropLen + 3);
  ctx.quadraticCurveTo(x, ceilY + dropLen - 4, x + 7, ceilY + dropLen + 3);
  ctx.closePath();
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawRoomShell(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  wallTop: string,
  wallBottom: string,
  floorCol: string,
  isNight: boolean,
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h - 14);
  bg.addColorStop(0, wallTop);
  bg.addColorStop(1, wallBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h - 14);

  // Ceiling ambient shadow & warm recessed light bars
  const ceilShade = ctx.createLinearGradient(0, 0, 0, 18);
  ceilShade.addColorStop(0, 'rgba(30, 41, 59, 0.16)');
  ceilShade.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = ceilShade;
  ctx.fillRect(0, 0, w, 18);

  // Subtle left/right corner depth occlusion
  const sideL = ctx.createLinearGradient(0, 0, 14, 0);
  sideL.addColorStop(0, 'rgba(30, 41, 59, 0.1)');
  sideL.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = sideL;
  ctx.fillRect(0, 0, 14, h - 14);

  // Floor plank & baseboard
  ctx.fillStyle = floorCol;
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, h - 14, w, 2);
  ctx.fillStyle = 'rgba(46,34,29,0.28)';
  ctx.fillRect(0, h - 17, w, 3);

  // Floor plank joints
  ctx.strokeStyle = 'rgba(46,34,29,0.16)';
  ctx.lineWidth = 1;
  for (let px = 22; px < w; px += 28) {
    ctx.beginPath();
    ctx.moveTo(px, h - 14);
    ctx.lineTo(px - 6, h);
    ctx.stroke();
  }

  if (isNight) {
    ctx.fillStyle = 'rgba(18, 28, 52, 0.24)';
    ctx.fillRect(0, 0, w, h);
  }
}

export function getRoomArtTexture(
  type: RoomType,
  level: 1 | 2 | 3,
  w: number,
  h: number,
  isNight: boolean,
): PIXI.Texture {
  const key = `room:${type}:lv${level}:${w}x${h}:${isNight ? 'n' : 'd'}`;
  return getOrCreateTexture(key, w, h, (ctx) => {
    const floorY = h - 14;

    if (type === 'lobby') {
      drawRoomShell(ctx, w, h, isNight ? '#313d56' : '#f4eee3', isNight ? '#3c4966' : '#fbf8f1', '#b69c7f', isNight);
      // Recessed warm LEDs
      for (const lx of [w * 0.28, w * 0.72]) {
        fillStrokeRect(ctx, lx - 14, 2, 28, 4, isNight ? '#fef08a' : '#fffbeb', '#cbd5e1', 0.8, 2);
        const cg = ctx.createRadialGradient(lx, 6, 2, lx, 44, 62);
        cg.addColorStop(0, 'rgba(254, 243, 199, 0.34)');
        cg.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = cg;
        ctx.fillRect(lx - 60, 4, 120, 74);
      }

      // Grand aluminum glass entrance doors (left-center)
      drawAnimeWindow(ctx, w * 0.16, 24, w * 0.36, floorY - 24, isNight, false);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.16 + w * 0.18, 24, 0.1, floorY - 24);
      // Doormat
      fillStrokeRect(ctx, w * 0.24, floorY - 4, w * 0.2, 4, '#475569', INK, 1, 1);

      // Blue lounge sofa (far left)
      fillStrokeRect(ctx, 12, floorY - 24, 34, 16, '#87a8c9', INK, 1.3, 4);
      fillStrokeRect(ctx, 10, floorY - 14, 38, 10, '#698db2', INK, 1.3, 3);
      ctx.fillStyle = INK;
      ctx.fillRect(14, floorY - 4, 3, 4);
      ctx.fillRect(41, floorY - 4, 3, 4);

      // Oak reception desk (right)
      fillStrokeRect(ctx, w * 0.64, floorY - 26, w * 0.28, 26, '#c89b6e', INK, 1.4, 3);
      fillStrokeRect(ctx, w * 0.62, floorY - 28, w * 0.32, 5, '#e2be96', INK, 1.2, 2);
      // Monitor on desk
      fillStrokeRect(ctx, w * 0.78, floorY - 42, 18, 12, '#38bdf8', INK, 1.2, 2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(w * 0.78 + 7, floorY - 30, 4, 4);

      drawPottedPlant(ctx, w * 0.57, floorY, 1.05);
      if (level >= 2) {
        fillStrokeRect(ctx, w * 0.7, 30, 32, 20, '#fde68a', '#92400e', 1.4, 2);
        drawPottedPlant(ctx, w - 16, floorY, 0.9);
      }
      return;
    }

    if (type === 'cafe') {
      drawRoomShell(ctx, w, h, isNight ? '#3b2d26' : '#f7ead6', isNight ? '#4a382e' : '#fff6e8', '#b87d4b', isNight);
      // Brick/oak lower wainscot band
      ctx.fillStyle = isNight ? '#5b3f2e' : '#d5a173';
      ctx.fillRect(0, floorY - 28, w, 28);
      ctx.strokeStyle = 'rgba(46,34,29,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, floorY - 28);
      ctx.lineTo(w, floorY - 28);
      ctx.stroke();

      // Large cafe window on right
      drawAnimeWindow(ctx, w * 0.72, 22, w * 0.23, floorY - 32, isNight, false);

      // Chalkboard menu on back wall
      fillStrokeRect(ctx, w * 0.31, 14, w * 0.26, 28, '#26342c', '#7c4e29', 2, 2);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 7px sans-serif';
      ctx.fillText('CAFE & BAKERY', w * 0.33, 25);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(w * 0.34, 30, 26, 1.5);
      ctx.fillRect(w * 0.34, 34, 20, 1.5);

      // Pastry glass display cabinet (left)
      fillStrokeRect(ctx, 10, floorY - 34, 52, 34, '#b67d4f', INK, 1.4, 2);
      fillStrokeRect(ctx, 13, floorY - 32, 46, 18, '#e0f7fa', INK, 1.2, 2);
      // Tiny pastries inside showcase
      for (const [px, py, col] of [[21, floorY - 24, '#f59e0b'], [31, floorY - 24, '#fb7185'], [42, floorY - 24, '#fde047'], [23, floorY - 17, '#d97706'], [37, floorY - 17, '#f472b6']] as const) {
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      }

      // Barista counter + Espresso machine
      fillStrokeRect(ctx, 64, floorY - 28, 66, 28, '#8d5b3a', INK, 1.4, 2);
      fillStrokeRect(ctx, 62, floorY - 31, 70, 4, '#d9a476', INK, 1.2, 1);
      fillStrokeRect(ctx, 72, floorY - 46, 20, 15, '#94a3b8', INK, 1.2, 2);
      fillStrokeRect(ctx, 98, floorY - 41, 12, 10, '#334155', INK, 1.1, 1);

      // Cafe bistro tables & chairs (right)
      for (const tx of [w * 0.62, w * 0.8]) {
        fillStrokeRect(ctx, tx - 10, floorY - 21, 20, 3.5, '#b47b4e', INK, 1.2, 1);
        ctx.fillStyle = INK_SOFT;
        ctx.fillRect(tx - 1.5, floorY - 18, 3, 18);
        ctx.fillRect(tx - 6, floorY - 2, 12, 2);
        // tiny chairs
        fillStrokeRect(ctx, tx - 16, floorY - 13, 6, 13, '#8d5b3a', INK, 1, 1);
        fillStrokeRect(ctx, tx + 10, floorY - 13, 6, 13, '#8d5b3a', INK, 1, 1);
        // coffee cups
        fillStrokeRect(ctx, tx - 4, floorY - 25, 4, 4, '#ffffff', INK, 0.9, 1);
      }

      // Pendant lamps
      for (const lx of [w * 0.25, w * 0.56, w * 0.78]) {
        drawPendantLight(ctx, lx, 0, 18, 42, isNight);
      }

      // Lv.3 hanging ivy vines & flower plants (matching 05_ui_modals_and_chibi_sheet.jpg!)
      if (level >= 2) {
        drawPottedPlant(ctx, w - 15, floorY, 0.95);
      }
      if (level >= 3) {
        ctx.fillStyle = '#3b9b49';
        for (let vx = 18; vx < w - 18; vx += 14) {
          ctx.beginPath();
          ctx.arc(vx, 6 + (vx % 3), 5.5, 0, Math.PI * 2);
          ctx.fill();
          if (vx % 28 === 4) {
            ctx.beginPath();
            ctx.arc(vx + 2, 14, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      return;
    }

    if (type === 'apartment') {
      drawRoomShell(ctx, w, h, isNight ? '#352f44' : '#f8ece2', isNight ? '#443b57' : '#fff7f0', '#cfa376', isNight);
      drawAnimeWindow(ctx, w * 0.08, 20, w * 0.2, floorY - 30, isNight, false);
      // Warm pink curtains
      fillStrokeRect(ctx, w * 0.06, 18, 8, floorY - 28, '#f4a4b8', INK_SOFT, 1, 2);
      fillStrokeRect(ctx, w * 0.25, 18, 8, floorY - 28, '#f4a4b8', INK_SOFT, 1, 2);

      // Partition wall dividing study & bedroom
      fillStrokeRect(ctx, w * 0.44, 6, 6, floorY - 6, '#e2d3c1', INK_SOFT, 1.2);

      // Study desk + PC + bookshelf (left half)
      fillStrokeRect(ctx, w * 0.11, floorY - 22, 42, 4, '#b88358', INK, 1.2, 1);
      ctx.fillStyle = INK_SOFT;
      ctx.fillRect(w * 0.13, floorY - 18, 3, 18);
      ctx.fillRect(w * 0.11 + 36, floorY - 18, 3, 18);
      fillStrokeRect(ctx, w * 0.16, floorY - 38, 22, 14, '#7dd3fc', INK, 1.3, 2);
      // Bookshelf
      fillStrokeRect(ctx, w * 0.32, floorY - 54, 24, 54, '#a47047', INK, 1.3, 2);
      const bookCols = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc'];
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = floorY - 46 + shelf * 16;
        ctx.fillStyle = '#784c2a';
        ctx.fillRect(w * 0.32 + 2, sy + 9, 20, 2);
        for (let b = 0; b < 4; b++) {
          ctx.fillStyle = bookCols[(shelf + b) % bookCols.length];
          ctx.fillRect(w * 0.32 + 3 + b * 4.5, sy, 3.8, 9);
        }
      }

      // Cozy bed + bedside lamp + AC + Kitchenette (right half)
      drawAnimeWindow(ctx, w * 0.66, 20, w * 0.18, floorY - 38, isNight, false);
      // Wall AC unit
      fillStrokeRect(ctx, w * 0.72, 10, 34, 10, '#f1f5f9', INK_SOFT, 1.1, 3);
      // Bed
      fillStrokeRect(ctx, w * 0.49, floorY - 22, 54, 16, '#fbcfe8', INK, 1.3, 4);
      fillStrokeRect(ctx, w * 0.49, floorY - 26, 8, 22, '#9c6844', INK, 1.2, 2);
      fillStrokeRect(ctx, w * 0.52, floorY - 26, 13, 7, '#ffffff', INK_SOFT, 1, 2);
      // Kitchenette fridge & sink (far right)
      fillStrokeRect(ctx, w - 34, floorY - 50, 22, 50, '#e2e8f0', INK, 1.3, 3);
      ctx.strokeStyle = INK_SOFT;
      ctx.beginPath();
      ctx.moveTo(w - 34, floorY - 24);
      ctx.lineTo(w - 12, floorY - 24);
      ctx.stroke();

      drawPendantLight(ctx, w * 0.24, 0, 15, 36, isNight);
      drawPendantLight(ctx, w * 0.74, 0, 15, 38, isNight);
      drawPottedPlant(ctx, w * 0.48, floorY, 0.85);
      if (level >= 2) {
        fillStrokeRect(ctx, w * 0.56, 30, 16, 12, '#fde68a', '#7c2d12', 1.1, 1);
      }
      return;
    }

    if (type === 'office') {
      drawRoomShell(ctx, w, h, isNight ? '#243147' : '#eef4fa', isNight ? '#2c3d57' : '#f8fbff', '#cbd5e1', isNight);
      drawAnimeWindow(ctx, w * 0.05, 18, w * 0.17, floorY - 30, isNight, true);
      drawAnimeWindow(ctx, w * 0.8, 18, w * 0.15, floorY - 30, isNight, true);

      // Dual-monitor dev desks
      for (const dx of [w * 0.24, w * 0.62]) {
        fillStrokeRect(ctx, dx, floorY - 22, 54, 4, '#a67b5b', INK, 1.2, 1);
        ctx.fillStyle = '#475569';
        ctx.fillRect(dx + 4, floorY - 18, 3, 18);
        ctx.fillRect(dx + 47, floorY - 18, 3, 18);
        fillStrokeRect(ctx, dx + 6, floorY - 38, 19, 13, '#38bdf8', INK, 1.2, 2);
        fillStrokeRect(ctx, dx + 28, floorY - 38, 19, 13, '#6366f1', INK, 1.2, 2);
        // Ergonomic chair
        fillStrokeRect(ctx, dx + 20, floorY - 28, 14, 14, '#334155', INK, 1.2, 3);
      }

      // Rolling whiteboard with sticky notes (center)
      fillStrokeRect(ctx, w * 0.44, 22, 38, 34, '#ffffff', '#64748b', 1.6, 2);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(w * 0.44 + 4, 56, 2, 12);
      ctx.fillRect(w * 0.44 + 32, 56, 2, 12);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(w * 0.44 + 6, 28, 7, 7);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(w * 0.44 + 16, 28, 7, 7);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(w * 0.44 + 6, 38, 18, 4);

      // Beanbags & Water cooler (matching 03_gameplay_sideview.jpg)
      ctx.beginPath();
      ctx.arc(w * 0.56, floorY - 8, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w - 16, floorY - 8, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = '#a855f7';
      ctx.fill();
      ctx.stroke();

      fillStrokeRect(ctx, w * 0.51, floorY - 26, 11, 26, '#e2e8f0', INK_SOFT, 1.1, 2);
      fillStrokeRect(ctx, w * 0.52, floorY - 38, 9, 12, '#60a5fa', INK_SOFT, 1.1, 3);

      drawPottedPlant(ctx, 18, floorY, 0.9);
      return;
    }

    if (type === 'minimarket') {
      drawRoomShell(ctx, w, h, isNight ? '#283649' : '#f1f7f5', isNight ? '#314259' : '#ffffff', '#e2e8f0', isNight);
      // Konbini signature green/orange accent stripe
      ctx.fillStyle = '#10b981';
      ctx.fillRect(0, 12, w, 5);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(0, 17, w, 3);

      // Glowing refrigerated drink coolers (left)
      fillStrokeRect(ctx, 12, floorY - 62, 54, 62, '#e0f2fe', '#0284c7', 1.6, 3);
      for (let cx = 20; cx <= 52; cx += 16) {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, floorY - 58);
        ctx.lineTo(cx, floorY - 6);
        ctx.stroke();
      }
      for (let ry = floorY - 50; ry < floorY - 12; ry += 12) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(15, ry, 46, 3);
      }

      // Stocked snack gondola shelves (center)
      fillStrokeRect(ctx, w * 0.36, floorY - 46, 66, 46, '#f8fafc', INK, 1.4, 2);
      const itemCols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ec4899'];
      for (let sy = floorY - 38; sy <= floorY - 14; sy += 12) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(w * 0.36 + 3, sy + 6, 60, 2);
        for (let ix = 0; ix < 7; ix++) {
          ctx.fillStyle = itemCols[(sy + ix) % itemCols.length];
          ctx.fillRect(w * 0.36 + 6 + ix * 8, sy, 5.5, 6);
        }
      }

      // Checkout counter (right)
      fillStrokeRect(ctx, w * 0.72, floorY - 26, 52, 26, '#cbd5e1', INK, 1.4, 2);
      fillStrokeRect(ctx, w * 0.76, floorY - 40, 16, 12, '#38bdf8', INK, 1.2, 2);
      drawAnimeWindow(ctx, w * 0.72, 24, 52, 34, isNight, false);
      return;
    }

    if (type === 'elevator') {
      // Metallic brushed shaft wall behind doors
      const steel = ctx.createLinearGradient(0, 0, w, 0);
      steel.addColorStop(0, '#5a6675');
      steel.addColorStop(0.5, '#7c8b9c');
      steel.addColorStop(1, '#5a6675');
      ctx.fillStyle = steel;
      ctx.fillRect(0, 0, w, h);

      // Warm golden LED strips along shaft sides (03_gameplay_sideview.jpg!)
      ctx.fillStyle = isNight ? 'rgba(253, 224, 71, 0.75)' : 'rgba(254, 240, 138, 0.6)';
      ctx.fillRect(5, 0, 3, h);
      ctx.fillRect(w - 8, 0, 3, h);

      // Double brushed-steel elevator doors
      const dw = w * 0.44;
      const dx = (w - dw) * 0.5;
      const dy = 24;
      const dh = h - 30;
      const doorGrad = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
      doorGrad.addColorStop(0, '#9aa8b8');
      doorGrad.addColorStop(0.5, '#c7d2de');
      doorGrad.addColorStop(1, '#8c99a8');
      fillStrokeRect(ctx, dx, dy, dw, dh, doorGrad, '#334155', 1.8, 2);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dx + dw * 0.5, dy);
      ctx.lineTo(dx + dw * 0.5, dy + dh);
      ctx.stroke();

      // Call button box + lit floor display
      fillStrokeRect(ctx, dx + dw + 6, h * 0.48, 10, 18, '#e2e8f0', '#334155', 1.1, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(dx + dw + 11, h * 0.48 + 5, 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (type === 'utility_b1') {
      drawRoomShell(ctx, w, h, '#384152', '#2b3342', '#475569', true);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(w, 14);
      ctx.moveTo(0, 21);
      ctx.lineTo(w, 21);
      ctx.stroke();

      fillStrokeRect(ctx, 18, floorY - 52, 62, 52, '#475569', INK, 1.5, 6);
      const coreGlow = ctx.createRadialGradient(49, floorY - 26, 3, 49, floorY - 26, 24);
      coreGlow.addColorStop(0, '#67e8f9');
      coreGlow.addColorStop(0.6, '#0ea5e9');
      coreGlow.addColorStop(1, 'rgba(14,165,233,0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(49, floorY - 26, 24, 0, Math.PI * 2);
      ctx.fill();
      fillStrokeRect(ctx, 36, floorY - 38, 26, 24, '#38bdf8', INK, 1.3, 4);
      fillStrokeRect(ctx, 94, floorY - 58, 38, 58, '#334155', INK, 1.4, 2);
      fillStrokeRect(ctx, 142, floorY - 46, 56, 46, '#64748b', INK, 1.4, 3);
      return;
    }

    if (type === 'rooftop_garden' || type === 'rooftop_solar') {
      // Transparent sky top, wooden/concrete rooftop deck along bottom
      fillStrokeRect(ctx, 0, h - 18, w, 18, '#94a3b8', INK, 1.4, 0);
      // Glass safety balustrade
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.fillRect(0, h - 46, w, 28);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h - 46);
      ctx.lineTo(w, h - 46);
      ctx.stroke();

      if (type === 'rooftop_solar') {
        for (let px = 16; px < w - 50; px += 62) {
          ctx.beginPath();
          ctx.moveTo(px, h - 22);
          ctx.lineTo(px + 14, h - 62);
          ctx.lineTo(px + 60, h - 62);
          ctx.lineTo(px + 46, h - 22);
          ctx.closePath();
          ctx.fillStyle = '#1d4ed8';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#e2e8f0';
          ctx.stroke();
        }
      } else {
        drawPottedPlant(ctx, 28, h - 18, 1.35);
        drawPottedPlant(ctx, 64, h - 18, 1.15);
        drawPottedPlant(ctx, w - 34, h - 18, 1.3);
        fillStrokeRect(ctx, w * 0.44, h - 34, 34, 4, '#c89b6e', INK, 1.2, 1);
        ctx.fillStyle = INK;
        ctx.fillRect(w * 0.44 + 15, h - 30, 4, 12);
        // Festoon fairy lights string
        ctx.strokeStyle = INK_SOFT;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(8, 22);
        ctx.quadraticCurveTo(w * 0.5, 44, w - 8, 22);
        ctx.stroke();
        for (let bx = 22; bx < w - 18; bx += 22) {
          const t = bx / w;
          const by = 22 + Math.sin(t * Math.PI) * 12;
          ctx.beginPath();
          ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047';
          ctx.fill();
        }
      }
      return;
    }

    // Fallback escalator/other clean interior
    drawRoomShell(ctx, w, h, '#eef2f6', '#ffffff', '#b88358', isNight);
  });
}

export function getChibiArtTexture(role: ChibiAgent['role'], seed = 0): PIXI.Texture {
  const palette: Record<ChibiAgent['role'], {
    hair: string;
    hairShade: string;
    eye: string;
    outfit: string;
    accent: string;
    hat?: string;
    apron?: string;
    item?: 'blueprint' | 'coffee' | 'clipboard' | 'phone';
  }> = {
    worker: {
      hair: '#6b4730',
      hairShade: '#4a2f1e',
      eye: '#593622',
      outfit: '#f97316',
      accent: '#ffffff',
      hat: '#facc15',
      item: 'blueprint',
    },
    barista: {
      hair: '#6e4736',
      hairShade: '#4c3024',
      eye: '#593622',
      outfit: '#fffbeb',
      accent: '#784c31',
      apron: '#784c31',
      item: 'coffee',
    },
    office: {
      hair: '#2b2d3c',
      hairShade: '#191a26',
      eye: '#374151',
      outfit: '#334e7b',
      accent: '#e2e8f0',
      item: 'clipboard',
    },
    resident: {
      hair: '#a86552',
      hairShade: '#7d4637',
      eye: '#6d3b2e',
      outfit: '#fb923c',
      accent: '#fef3c7',
      item: 'phone',
    },
    gamer: {
      hair: '#d17b98',
      hairShade: '#9e536d',
      eye: '#8b3a62',
      outfit: '#f9a8d4',
      accent: '#38bdf8',
      item: 'phone',
    },
    vip: {
      hair: '#b98862',
      hairShade: '#8a5f3e',
      eye: '#713f12',
      outfit: '#fda4af',
      accent: '#fef08a',
      item: 'phone',
    },
  };

  const p = palette[role] ?? palette.resident;
  const variant = Math.abs(seed) % 2;
  const key = `chibi:${role}:v${variant}`;

  return getOrCreateTexture(
    key,
    46,
    62,
    (ctx) => {
      const cx = 23;

      // Ground drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, 58, 10, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs & boots
      fillStrokeRect(ctx, cx - 6, 46, 5, 9, '#334155', INK, 1.3, 2);
      fillStrokeRect(ctx, cx + 1, 46, 5, 9, '#334155', INK, 1.3, 2);
      fillStrokeRect(ctx, cx - 7, 54, 6, 4, '#6b4226', INK, 1.2, 2);
      fillStrokeRect(ctx, cx + 1, 54, 6, 4, '#6b4226', INK, 1.2, 2);

      // Torso & collar
      fillStrokeRect(ctx, cx - 8, 32, 16, 15, p.outfit, INK, 1.4, 4);
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(cx - 4, 32);
      ctx.lineTo(cx, 37);
      ctx.lineTo(cx + 4, 32);
      ctx.closePath();
      ctx.fill();

      if (p.apron) {
        fillStrokeRect(ctx, cx - 6, 35, 12, 12, p.apron, INK, 1.2, 2);
      }

      // Arms
      fillStrokeRect(ctx, cx - 11, 33, 4, 11, p.outfit, INK, 1.2, 2);
      fillStrokeRect(ctx, cx + 7, 33, 4, 11, p.outfit, INK, 1.2, 2);
      // Tiny hands
      ctx.beginPath();
      ctx.arc(cx - 9, 44, 2.3, 0, Math.PI * 2);
      ctx.arc(cx + 9, 44, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = '#fde2cc';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Held prop
      if (p.item === 'blueprint') {
        fillStrokeRect(ctx, cx - 14, 38, 12, 4.5, '#e0f2fe', INK, 1, 2);
      } else if (p.item === 'coffee') {
        fillStrokeRect(ctx, cx - 12, 39, 5, 6, '#ffffff', INK, 1, 1);
      } else if (p.item === 'clipboard') {
        fillStrokeRect(ctx, cx + 6, 37, 7, 9, '#94a3b8', INK, 1, 1.5);
      }

      // Back hair silhouette
      ctx.beginPath();
      ctx.ellipse(cx, 19, 13.5, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = p.hairShade;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Anime rounded face
      ctx.beginPath();
      ctx.ellipse(cx, 21.5, 11, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe5cf';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Soft cheek blush
      ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 6.5, 24.5, 2.6, 1.4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 6.5, 24.5, 2.6, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive anime eyes (iris + dark lash + dual highlight sparkles!)
      for (const ex of [cx - 4.6, cx + 4.6]) {
        ctx.beginPath();
        ctx.ellipse(ex, 22, 2.3, 2.8, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.eye;
        ctx.fill();
        // Top dark lash arc
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ex, 21.8, 2.6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        // Dual sparkle catchlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.8, 20.9, 0.95, 0, Math.PI * 2);
        ctx.arc(ex + 0.7, 23, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cute cheerful mouth
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, 25.5, 2, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // Front sculpted bangs + hair highlight
      ctx.beginPath();
      ctx.moveTo(cx - 12, 19);
      ctx.quadraticCurveTo(cx - 12, 7.5, cx, 7.5);
      ctx.quadraticCurveTo(cx + 12, 7.5, cx + 12, 19);
      ctx.lineTo(cx + 7.5, 15.5);
      ctx.lineTo(cx + 4, 19);
      ctx.lineTo(cx, 14.5);
      ctx.lineTo(cx - 4.5, 19);
      ctx.lineTo(cx - 8, 15.5);
      ctx.closePath();
      ctx.fillStyle = p.hair;
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Hair shine highlight arc
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, 13.5, 6.5, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();

      // Hard hat for worker
      if (p.hat) {
        ctx.beginPath();
        ctx.arc(cx, 12.5, 12.2, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = p.hat;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        fillStrokeRect(ctx, cx - 13.5, 11.2, 27, 3, '#eab308', INK, 1.2, 1.5);
      }
    },
    3,
  );
}

export function getTreeArtTexture(variant: 0 | 1): PIXI.Texture {
  return getOrCreateTexture(`tree:${variant}`, 96, 132, (ctx) => {
    // Trunk + roots
    fillStrokeRect(ctx, 41, 76, 14, 52, '#7c5338', INK, 1.6, 4);
    ctx.strokeStyle = INK_SOFT;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(45, 92);
    ctx.lineTo(45, 118);
    ctx.stroke();

    // Rich shaded canopy clusters (no flat 3 circles!)
    const puffs: Array<[number, number, number, string]> =
      variant === 0
        ? [
            [30, 62, 22, '#3b8c47'],
            [66, 62, 22, '#3b8c47'],
            [48, 42, 26, '#4da556'],
            [32, 48, 18, '#66bf67'],
            [62, 48, 17, '#66bf67'],
            [48, 30, 17, '#8ad97e'],
          ]
        : [
            [28, 66, 20, '#368443'],
            [68, 66, 20, '#368443'],
            [48, 48, 28, '#4ba054'],
            [36, 44, 17, '#6cc46b'],
            [58, 38, 16, '#88d67c'],
          ];

    for (const [px, py, pr, col] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK_SOFT;
      ctx.stroke();
    }
  });
}

export function getHouseArtTexture(variant: 0 | 1, isNight: boolean): PIXI.Texture {
  return getOrCreateTexture(`house:${variant}:${isNight ? 'n' : 'd'}`, 146, 128, (ctx) => {
    const wall = variant === 0 ? '#f6efe4' : '#e6ebe0';
    const roof = variant === 0 ? '#5c6b7c' : '#a95c4a';
    fillStrokeRect(ctx, 14, 46, 118, 82, isNight ? '#586274' : wall, INK, 1.5, 2);

    // Pitched tiled anime roof
    ctx.beginPath();
    ctx.moveTo(6, 48);
    ctx.lineTo(73, 14);
    ctx.lineTo(140, 48);
    ctx.closePath();
    ctx.fillStyle = roof;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Windows (warm lit at night, sky glass in day)
    for (const wx of [26, 60, 94]) {
      fillStrokeRect(ctx, wx, 58, 24, 22, isNight ? '#fde68a' : '#bfe3fa', INK_SOFT, 1.3, 2);
      fillStrokeRect(ctx, wx, 90, 24, 22, isNight ? '#fef08a' : '#bfe3fa', INK_SOFT, 1.3, 2);
    }
  });
}

export function getEmptyPlotArtTexture(plotWidth: number): PIXI.Texture {
  const totalW = plotWidth * 128;
  return getOrCreateTexture(`empty-plot:${plotWidth}`, totalW + 84, 152, (ctx) => {
    const ox = 42;
    // Perspective-angled lush grass plot matching 02_day1_empty_plot.jpg
    const grassGrad = ctx.createLinearGradient(0, 22, 0, 142);
    grassGrad.addColorStop(0, '#9bd362');
    grassGrad.addColorStop(0.6, '#84c54b');
    grassGrad.addColorStop(1, '#71b43b');

    ctx.beginPath();
    ctx.moveTo(ox + 20, 28);
    ctx.lineTo(ox + totalW - 20, 28);
    ctx.lineTo(ox + totalW + 18, 138);
    ctx.lineTo(ox - 18, 138);
    ctx.closePath();
    ctx.fillStyle = grassGrad;
    ctx.fill();

    // Full back & angled side white panel construction fence + hazard yellow/black rail
    fillStrokeRect(ctx, ox + 16, 12, totalW - 32, 24, '#f8fafc', '#94a3b8', 1.4, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox + 16, 28, totalW - 32, 6);
    ctx.fillStyle = '#1e293b';
    for (let hx = ox + 20; hx < ox + totalW - 22; hx += 18) {
      ctx.fillRect(hx, 28, 8, 6);
    }
    // Fence panel dividers
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let fx = ox + 16; fx <= ox + totalW - 16; fx += 54) {
      ctx.beginPath();
      ctx.moveTo(fx, 12);
      ctx.lineTo(fx, 36);
      ctx.stroke();
    }

    // 6 dashed numbered slot foundation zones (1..6)
    const slotW = totalW / plotWidth;
    for (let i = 0; i < plotWidth; i++) {
      const sx = ox + i * slotW + 8;
      const sw = slotW - 16;
      const isCenter = i === Math.floor(plotWidth / 2) - 1 || i === Math.floor(plotWidth / 2);

      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = isCenter ? 2.4 : 1.6;
      ctx.strokeStyle = isCenter ? '#0ea5e9' : 'rgba(51, 65, 85, 0.45)';
      ctx.fillStyle = isCenter ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.14)';
      roundRectPath(ctx, sx, 64, sw, 54, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Bold number painted on grass
      ctx.fillStyle = isCenter ? '#0369a1' : 'rgba(51, 65, 85, 0.55)';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), sx + sw * 0.5, 98);
    }

    // Spaced orange safety cones & foreground sawhorse barricades
    const drawCone = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx - 2, cy - 14);
      ctx.lineTo(cx + 2, cy - 14);
      ctx.lineTo(cx + 5, cy);
      ctx.closePath();
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 3, cy - 8, 6, 3);
    };

    for (let cx = ox + 40; cx < ox + totalW - 30; cx += 110) {
      drawCone(cx, 44);
    }
    for (const bx of [ox + 85, ox + totalW - 140]) {
      fillStrokeRect(ctx, bx, 120, 48, 8, '#facc15', INK, 1.2, 1);
      ctx.fillStyle = '#1e293b';
      for (let sx = 4; sx < 44; sx += 12) ctx.fillRect(bx + sx, 120, 5, 8);
      ctx.fillRect(bx + 6, 128, 3, 8);
      ctx.fillRect(bx + 39, 128, 3, 8);
      drawCone(bx - 12, 136);
    }
  });
}
