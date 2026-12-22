import { ENEMIES } from './modes';
import { UNIT_MAP } from './roster';
import { EnemyArchetype, UnitDef } from './types';

const spriteCache = new Map<string, HTMLCanvasElement>();

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function drawOutlined(ctx: CanvasRenderingContext2D, w: number, h: number, outlineColor = '#090d1a') {
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;
  d.set(s);

  const r = parseInt(outlineColor.slice(1, 3), 16);
  const g = parseInt(outlineColor.slice(3, 5), 16);
  const b = parseInt(outlineColor.slice(5, 7), 16);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (s[i + 3] > 0) continue;
      const n1 = s[((y - 1) * w + x) * 4 + 3];
      const n2 = s[((y + 1) * w + x) * 4 + 3];
      const n3 = s[(y * w + (x - 1)) * 4 + 3];
      const n4 = s[(y * w + (x + 1)) * 4 + 3];
      if (n1 > 100 || n2 > 100 || n3 > 100 || n4 > 100) {
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
        d[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(dst, 0, 0);
}

function renderUnitFrame(unit: UnitDef, frame: 0 | 1): HTMLCanvasElement {
  const W = 28;
  const H = 28;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const p = unit.palette;
  const bob = frame === 1 ? -1 : 0;

  // Aura background pixels (drawn behind body)
  if (p.aura) {
    ctx.globalAlpha = frame === 1 ? 0.45 : 0.3;
    px(ctx, 7, 4 + bob, 14, 19, p.aura);
    px(ctx, 5, 8 + bob, 18, 12, p.aura);
    px(ctx, 9, 2 + bob, 2, 3, p.aura);
    px(ctx, 17, 2 + bob, 2, 3, p.aura);
    ctx.globalAlpha = 1;
  }

  // Halo behind head (Six Paths / Gear 5)
  if (p.halo) {
    px(ctx, 7, 2 + bob, 14, 1, p.energy);
    px(ctx, 6, 3 + bob, 1, 7, p.energy);
    px(ctx, 21, 3 + bob, 1, 7, p.energy);
    px(ctx, 8, 1 + bob, 12, 1, '#ffffff');
    // Truth-seeker orbs
    px(ctx, 4, 7 + bob, 2, 2, '#0f172a');
    px(ctx, 22, 7 + bob, 2, 2, '#0f172a');
  }

  // Cape
  if (p.cape) {
    px(ctx, 6, 13 + bob, 16, 10, p.cape);
    px(ctx, 5, 16 + bob, 18, 7 + (frame === 1 ? 1 : 0), p.cape);
  }

  // Long SSJ3 / Mugetsu hair
  if (p.longHair) {
    px(ctx, 6, 8 + bob, 16, 14, p.hair);
    px(ctx, 5, 12 + bob, 18, 9, p.hair);
    px(ctx, 8, 9 + bob, 2, 11, p.hairHighlight);
    px(ctx, 18, 9 + bob, 2, 10, p.hairHighlight);
  }

  // Legs / Boots
  px(ctx, 9, 21, 4, 4, p.outfitAccent);
  px(ctx, 15, 21, 4, 4, p.outfitAccent);
  px(ctx, 8, 24, 5, 2, '#1e293b');
  px(ctx, 15, 24, 5, 2, '#1e293b');

  // Torso
  px(ctx, 8, 14 + bob, 12, 7, p.outfit);
  px(ctx, 10, 14 + bob, 8, 4, p.outfitAccent);
  // Belt / sash
  px(ctx, 8, 19 + bob, 12, 2, p.belt);

  // Arms
  px(ctx, 5, 14 + bob, 3, 6, p.outfit);
  px(ctx, 20, 14 + bob, 3, 6, p.outfit);
  // Hands
  px(ctx, 5, 19 + bob, 3, 2, p.skin);
  px(ctx, 20, 19 + bob, 3, 2, p.skin);

  // Energy orb in off-hand on frame 1 or sorcerers
  if (unit.archetype === 'sorcerer' || unit.archetype === 'saiyan' || frame === 1) {
    px(ctx, 20, 18 + bob, 3, 3, p.energy);
    px(ctx, 21, 19 + bob, 1, 1, '#ffffff');
  }

  // Weapon (sword / katana)
  if (p.weapon) {
    px(ctx, 22, 7 + bob, 2, 12, p.weapon);
    px(ctx, 23, 6 + bob, 1, 12, '#ffffff');
    px(ctx, 20, 17 + bob, 5, 1, '#f5b935');
    px(ctx, 21, 18 + bob, 2, 3, '#1e293b');
  }

  // Head
  px(ctx, 9, 6 + bob, 10, 8, p.skin);
  // Hair base
  px(ctx, 8, 5 + bob, 12, 3, p.hair);
  px(ctx, 8, 7 + bob, 2, 3, p.hair);
  px(ctx, 18, 7 + bob, 2, 3, p.hair);

  // Hair spikes
  if (p.spikyHair) {
    px(ctx, 6, 3 + bob, 4, 3, p.hair);
    px(ctx, 10, 1 + bob, 4, 4, p.hair);
    px(ctx, 14, 2 + bob, 4, 3, p.hair);
    px(ctx, 18, 3 + bob, 4, 3, p.hair);
    px(ctx, 5, 5 + bob, 3, 2, p.hair);
    px(ctx, 20, 5 + bob, 3, 2, p.hair);
    // highlights
    px(ctx, 11, 2 + bob, 2, 2, p.hairHighlight);
    px(ctx, 16, 3 + bob, 2, 2, p.hairHighlight);
  } else {
    px(ctx, 9, 3 + bob, 10, 3, p.hair);
    px(ctx, 11, 4 + bob, 4, 1, p.hairHighlight);
  }

  // Hats & Headgear
  if (p.hat === 'straw') {
    px(ctx, 5, 5 + bob, 18, 2, '#eab308');
    px(ctx, 8, 3 + bob, 12, 2, '#facc15');
    px(ctx, 8, 5 + bob, 12, 1, '#dc2626');
  } else if (p.hat === 'headband') {
    px(ctx, 8, 7 + bob, 12, 2, '#1e3a8a');
    px(ctx, 11, 7 + bob, 6, 2, '#cbd5e1');
  } else if (p.hat === 'horns') {
    px(ctx, 7, 2 + bob, 2, 4, '#f8fafc');
    px(ctx, 19, 2 + bob, 2, 4, '#f8fafc');
    px(ctx, 6, 1 + bob, 2, 2, '#ef4444');
    px(ctx, 20, 1 + bob, 2, 2, '#ef4444');
  } else if (p.hat === 'mask') {
    px(ctx, 14, 7 + bob, 5, 7, '#f8fafc');
    px(ctx, 15, 9 + bob, 3, 2, '#ef4444');
  }

  // Eyes / Blindfold
  if (p.hat === 'blindfold') {
    px(ctx, 9, 9 + bob, 10, 2, '#090d1a');
    px(ctx, 11, 9 + bob, 2, 1, p.eyes);
    px(ctx, 15, 9 + bob, 2, 1, p.eyes);
  } else {
    px(ctx, 11, 10 + bob, 2, 2, p.eyes);
    px(ctx, 15, 10 + bob, 2, 2, p.eyes);
    px(ctx, 11, 10 + bob, 1, 1, '#ffffff');
    px(ctx, 15, 10 + bob, 1, 1, '#ffffff');
  }

  // Subtle smile/mouth
  px(ctx, 13, 13 + bob, 2, 1, '#7c2d12');

  drawOutlined(ctx, W, H, '#080c17');
  return canvas;
}

function renderEnemyFrame(enemy: EnemyArchetype, frame: 0 | 1): HTMLCanvasElement {
  const isBoss = !!enemy.isBoss;
  const W = isBoss ? 36 : 24;
  const H = isBoss ? 36 : 24;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const bob = frame === 1 ? -1 : 0;

  if (isBoss) {
    // Imposing Boss silhouette with horns/crown/cape
    px(ctx, 7, 13 + bob, 22, 16, enemy.secondaryColor);
    px(ctx, 5, 17 + bob, 26, 13, enemy.secondaryColor);
    // Armor shoulders
    px(ctx, 5, 12 + bob, 7, 6, enemy.accentColor);
    px(ctx, 24, 12 + bob, 7, 6, enemy.accentColor);
    // Chest
    px(ctx, 10, 14 + bob, 16, 12, enemy.primaryColor);
    px(ctx, 14, 16 + bob, 8, 5, enemy.accentColor);
    // Legs
    px(ctx, 11, 26, 5, 6, enemy.secondaryColor);
    px(ctx, 20, 26, 5, 6, enemy.secondaryColor);
    // Head
    px(ctx, 11, 5 + bob, 14, 10, enemy.primaryColor);
    // Horns or crown
    px(ctx, 8, 2 + bob, 3, 5, enemy.accentColor);
    px(ctx, 25, 2 + bob, 3, 5, enemy.accentColor);
    px(ctx, 15, 2 + bob, 6, 3, enemy.accentColor);
    // Glowing eyes
    px(ctx, 13, 9 + bob, 3, 2, enemy.eyeColor);
    px(ctx, 20, 9 + bob, 3, 2, enemy.eyeColor);
    px(ctx, 14, 9 + bob, 1, 1, '#ffffff');
    px(ctx, 21, 9 + bob, 1, 1, '#ffffff');
    // Energy aura sparks
    if (frame === 1) {
      px(ctx, 4, 8, 2, 2, enemy.accentColor);
      px(ctx, 30, 10, 2, 2, enemy.accentColor);
      px(ctx, 17, 1, 2, 2, enemy.eyeColor);
    }
  } else {
    // Compact enemy sprite
    px(ctx, 7, 12 + bob, 10, 7, enemy.primaryColor);
    px(ctx, 8, 13 + bob, 8, 4, enemy.secondaryColor);
    px(ctx, 7, 19, 3, 3, enemy.secondaryColor);
    px(ctx, 14, 19, 3, 3, enemy.secondaryColor);
    px(ctx, 7, 5 + bob, 10, 7, enemy.primaryColor);
    if (enemy.style === 'armored') {
      px(ctx, 5, 11 + bob, 14, 3, enemy.accentColor);
    }
    if (enemy.style === 'cursed') {
      px(ctx, 6, 3 + bob, 3, 3, enemy.accentColor);
      px(ctx, 15, 3 + bob, 3, 3, enemy.accentColor);
    }
    if (enemy.style === 'runner') {
      px(ctx, 4, 8 + bob, 4, 3, enemy.accentColor);
    }
    px(ctx, 9, 8 + bob, 2, 2, enemy.eyeColor);
    px(ctx, 13, 8 + bob, 2, 2, enemy.eyeColor);
  }

  drawOutlined(ctx, W, H, '#060912');
  return canvas;
}

export function getUnitSprite(unitId: string, frame: 0 | 1 = 0): HTMLCanvasElement | null {
  const key = `u:${unitId}:${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const unit = UNIT_MAP[unitId];
  if (!unit) return null;
  const canvas = renderUnitFrame(unit, frame);
  spriteCache.set(key, canvas);
  return canvas;
}

export function getEnemySprite(enemyId: string, frame: 0 | 1 = 0): HTMLCanvasElement | null {
  const key = `e:${enemyId}:${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const enemy = ENEMIES[enemyId];
  if (!enemy) return null;
  const canvas = renderEnemyFrame(enemy, frame);
  spriteCache.set(key, canvas);
  return canvas;
}
