import { ENEMIES, GRID_COLS, GRID_ROWS, MODE_MAP, buildPathTileSet, buildWaveForMode } from './modes';
import { getEnemySprite, getUnitSprite } from './pixelSprites';
import { UNIT_MAP } from './roster';
import { calculateDamageAfterArmor, getUnitEffectiveStats } from './rules';
import { sound } from './sound';
import {
  ActiveBossSnapshot,
  BattleSnapshot,
  GameModeDef,
  GameModeId,
  GridPoint,
  OwnedUnit,
  TargetPriority,
  VfxType,
} from './types';

interface LiveEnemy {
  id: number;
  enemyId: string;
  nameAr: string;
  x: number; // grid float coords
  y: number;
  segmentIndex: number;
  progressDist: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  damageToBase: number;
  armor: number;
  regenPerSec: number;
  isBoss: boolean;
  size: number;
  slowTimer: number;
  slowFactor: number;
  burnTimer: number;
  burnDps: number;
  hitFlash: number;
  koTimer: number; // >0 means playing dissolve KO animation
}

interface PlacedUnit {
  id: string;
  unitId: string;
  tileX: number;
  tileY: number;
  upgradeLevel: number; // 1..5
  damage: number;
  range: number; // pixels at base scale (tile=64)
  fireRate: number;
  aoeRadius: number;
  cashBonusMul: number;
  slowFactor?: number;
  burnDps?: number;
  cooldown: number;
  attackAnim: number;
  facingLeft: boolean;
  kills: number;
  spentCash: number;
  priority: TargetPriority;
}

interface VfxEntity {
  kind: VfxType;
  unitId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
  seed: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface SpawnTicket {
  enemyId: string;
  timeOffset: number;
}

const MAX_PARTICLES = 260;
const MAX_PLACED_UNITS = 18;

const BIOME_PALETTES = {
  emerald_dojo: {
    bg1: '#1c3a2b', bg2: '#224634', path: '#8b6f4e', pathEdge: '#5c462f', pathMid: '#a5845d',
    tree: '#2e6b43', treeDark: '#1b472b', accent: '#f472b6', gridLine: 'rgba(255,255,255,0.06)',
  },
  crimson_shibuya: {
    bg1: '#1e1c2b', bg2: '#262338', path: '#4a3f54', pathEdge: '#2e2436', pathMid: '#63536f',
    tree: '#881337', treeDark: '#4c0519', accent: '#fb7185', gridLine: 'rgba(255,255,255,0.07)',
  },
  astral_plains: {
    bg1: '#13213c', bg2: '#192b4c', path: '#334c75', pathEdge: '#1e304e', pathMid: '#456496',
    tree: '#0284c7', treeDark: '#075985', accent: '#38bdf8', gridLine: 'rgba(125,211,252,0.08)',
  },
  volcanic_gate: {
    bg1: '#261717', bg2: '#331e1d', path: '#5c3b2f', pathEdge: '#3b221a', pathMid: '#784836',
    tree: '#ea580c', treeDark: '#9a3412', accent: '#facc15', gridLine: 'rgba(251,146,60,0.08)',
  },
};

export interface BattleEngineCallbacks {
  onSnapshot: (snapshot: BattleSnapshot) => void;
  onFinish: (
    victory: boolean,
    modeId: GameModeId,
    waveReached: number,
    rewards: { gems: number; coins: number; shards: number; rerolls: number },
    stats: { kills: number; durationSec: number }
  ) => void;
}

export class PixelTDEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: BattleEngineCallbacks;
  private mode: GameModeDef;
  private pathSet: Set<string>;
  private ownedUnits: Record<string, OwnedUnit>;

  private rafId: number | null = null;
  private lastTs = 0;
  private simTime = 0;
  private snapshotTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private tileW = 64;
  private tileH = 64;
  private boardOffsetX = 0;
  private boardOffsetY = 0;
  private dpr = 1;
  private bgCanvas: HTMLCanvasElement | null = null;

  private phase: 'playing' | 'paused' | 'victory' | 'defeat' = 'playing';
  private wave = 1;
  private cash = 400;
  private lives = 100;
  private maxLives = 100;
  private kills = 0;
  private speed: 1 | 2 = 1;
  private autoWave = true;
  private waveCooldown = 3.0;
  private waveActive = false;
  private elapsedSec = 0;
  private damageTaken = 0;
  private waveBannerText = '';
  private waveBannerTimer = 0;
  private rewardSummary?: { gems: number; coins: number; shards: number; rerolls: number };

  private spawnQueue: SpawnTicket[] = [];
  private waveTimer = 0;
  private nextEnemyId = 1;
  private enemies: LiveEnemy[] = [];
  private placed: PlacedUnit[] = [];
  private vfxList: VfxEntity[] = [];
  private floatTexts: FloatingText[] = [];
  private particles: Particle[];
  private particleCursor = 0;
  private decorProps: { x: number; y: number; kind: number }[] = [];

  private selectedDeckUnitId: string | null = null;
  private selectedPlacedId: string | null = null;
  private hoverTile: GridPoint | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    modeId: GameModeId,
    ownedUnits: Record<string, OwnedUnit>,
    callbacks: BattleEngineCallbacks
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.callbacks = callbacks;
    this.mode = MODE_MAP[modeId];
    this.ownedUnits = ownedUnits;
    this.pathSet = buildPathTileSet(this.mode.path);
    this.cash = this.mode.startingCash;
    this.lives = this.mode.startingLives;
    this.maxLives = this.mode.startingLives;

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, size: 3, color: '#fff', life: 0, maxLife: 1,
    }));

    this.generateDecorProps();
    this.resize();
    this.emitSnapshot();
  }

  private generateDecorProps() {
    this.decorProps = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (this.pathSet.has(`${x},${y}`)) continue;
        // Deterministic cozy scenery strictly on edges so inner placement tiles stay spacious
        const hash = (x * 73 + y * 139 + this.mode.difficultyRank * 17) % 19;
        if ((x === 0 || x === GRID_COLS - 1 || y === 0 || y === GRID_ROWS - 1) && hash < 5) {
          this.decorProps.push({ x, y, kind: hash % 2 });
        }
      }
    }
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(240, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    const tile = Math.floor(Math.min(w / GRID_COLS, h / GRID_ROWS));
    this.tileW = Math.max(20, tile);
    this.tileH = Math.max(20, tile);
    this.boardOffsetX = Math.floor((w - this.tileW * GRID_COLS) / 2);
    this.boardOffsetY = Math.floor((h - this.tileH * GRID_ROWS) / 2);
    this.rebuildBackgroundCache(w, h);
  }

  private rebuildBackgroundCache(w: number, h: number) {
    const bg = document.createElement('canvas');
    bg.width = Math.max(1, Math.round(w));
    bg.height = Math.max(1, Math.round(h));
    const ctx = bg.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const pal = BIOME_PALETTES[this.mode.biome];

    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const pxX = this.boardOffsetX + x * this.tileW;
        const pxY = this.boardOffsetY + y * this.tileH;
        const isPath = this.pathSet.has(`${x},${y}`);
        if (isPath) {
          ctx.fillStyle = pal.pathEdge;
          ctx.fillRect(pxX, pxY, this.tileW, this.tileH);
          ctx.fillStyle = pal.path;
          ctx.fillRect(pxX + 3, pxY + 3, this.tileW - 6, this.tileH - 6);
          ctx.fillStyle = pal.pathMid;
          ctx.fillRect(pxX + 8, pxY + 8, Math.floor(this.tileW * 0.28), Math.floor(this.tileH * 0.22));
          ctx.fillRect(pxX + Math.floor(this.tileW * 0.55), pxY + Math.floor(this.tileH * 0.55), Math.floor(this.tileW * 0.28), Math.floor(this.tileH * 0.22));
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? pal.bg1 : pal.bg2;
          ctx.fillRect(pxX, pxY, this.tileW, this.tileH);
          if ((x * 13 + y * 29) % 5 === 0) {
            ctx.fillStyle = pal.treeDark;
            ctx.fillRect(pxX + 6, pxY + 10, 4, 4);
            ctx.fillRect(pxX + this.tileW - 14, pxY + this.tileH - 12, 4, 4);
          }
          ctx.strokeStyle = pal.gridLine;
          ctx.strokeRect(pxX + 0.5, pxY + 0.5, this.tileW - 1, this.tileH - 1);
        }
      }
    }

    // Perimeter pixel trees/lantern decor
    for (const d of this.decorProps) {
      const p = this.tileCenterToPx(d.x, d.y);
      const s = Math.max(4, Math.floor(this.tileW * 0.1));
      ctx.fillStyle = pal.treeDark;
      ctx.fillRect(p.x - s * 2, p.y - s, s * 4, s * 3);
      ctx.fillStyle = pal.tree;
      ctx.fillRect(p.x - s * 2, p.y - s * 2, s * 4, s * 2);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(p.x - s, p.y - s * 2, s, s);
    }

    // Direction chevrons
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < this.mode.path.length - 1; i++) {
      const a = this.tileCenterToPx(this.mode.path[i].x, this.mode.path[i].y);
      const b = this.tileCenterToPx(this.mode.path[i + 1].x, this.mode.path[i + 1].y);
      ctx.fillRect((a.x + b.x) / 2 - 3, (a.y + b.y) / 2 - 3, 6, 6);
    }
    this.bgCanvas = bg;
  }

  public setOwnedUnits(ownedUnits: Record<string, OwnedUnit>) {
    this.ownedUnits = ownedUnits;
  }

  public selectDeckUnit(unitId: string | null) {
    this.selectedDeckUnitId = unitId;
    if (unitId) this.selectedPlacedId = null;
    this.emitSnapshot();
  }

  public togglePause() {
    if (this.phase === 'victory' || this.phase === 'defeat') return;
    this.phase = this.phase === 'paused' ? 'playing' : 'paused';
    document.body.dataset.state = this.phase;
    this.emitSnapshot();
  }

  public toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : 1;
    this.emitSnapshot();
  }

  public toggleAutoWave() {
    this.autoWave = !this.autoWave;
    this.emitSnapshot();
  }

  public startNextWaveNow() {
    if (this.phase !== 'playing' || this.waveActive) return;
    this.launchWave(this.wave);
  }

  public setPlacedPriority(priority: TargetPriority) {
    const unit = this.placed.find((u) => u.id === this.selectedPlacedId);
    if (!unit) return;
    unit.priority = priority;
    this.emitSnapshot();
  }

  public upgradeSelectedUnit() {
    if (this.phase !== 'playing') return;
    const unit = this.placed.find((u) => u.id === this.selectedPlacedId);
    if (!unit) return;
    const def = UNIT_MAP[unit.unitId];
    const nextTier = def.upgradeTiers.find((t) => t.level === unit.upgradeLevel + 1);
    if (!nextTier || this.cash < nextTier.cost) return;

    this.cash -= nextTier.cost;
    unit.spentCash += nextTier.cost;
    unit.upgradeLevel = nextTier.level;
    unit.damage += nextTier.damageAdd;
    unit.range += nextTier.rangeAdd;
    unit.fireRate = Number((unit.fireRate * nextTier.fireRateMul).toFixed(2));
    unit.aoeRadius += nextTier.aoeRadiusAdd;

    const p = this.tileCenterToPx(unit.tileX, unit.tileY);
    this.spawnBurst(p.x, p.y, def.palette.energy, 14, 110);
    this.floatTexts.push({
      x: p.x, y: p.y - 16, vy: -36, text: `Lv.${unit.upgradeLevel}`, color: '#f5b935', life: 0.9, maxLife: 0.9, big: true,
    });
    sound.playUpgrade();
    this.emitSnapshot();
  }

  public sellSelectedUnit() {
    if (this.phase !== 'playing') return;
    const idx = this.placed.findIndex((u) => u.id === this.selectedPlacedId);
    if (idx === -1) return;
    const unit = this.placed[idx];
    const refund = Math.round(unit.spentCash * 0.7);
    this.cash += refund;
    const p = this.tileCenterToPx(unit.tileX, unit.tileY);
    this.spawnBurst(p.x, p.y, '#fbbf24', 10, 80);
    this.floatTexts.push({
      x: p.x, y: p.y - 10, vy: -32, text: `+¥${refund}`, color: '#fde047', life: 0.85, maxLife: 0.85,
    });
    this.placed.splice(idx, 1);
    this.selectedPlacedId = null;
    this.emitSnapshot();
  }

  public handlePointerMove(clientX: number, clientY: number) {
    this.hoverTile = this.clientToTile(clientX, clientY);
  }

  public handlePointerClick(clientX: number, clientY: number) {
    if (this.phase !== 'playing') return;
    const tile = this.clientToTile(clientX, clientY);
    if (!tile) {
      this.selectedPlacedId = null;
      this.emitSnapshot();
      return;
    }

    // Clicking an existing placed unit selects it for upgrades
    const existing = this.placed.find((u) => u.tileX === tile.x && u.tileY === tile.y);
    if (existing) {
      this.selectedPlacedId = existing.id;
      this.selectedDeckUnitId = null;
      this.emitSnapshot();
      return;
    }

    // Trying to place a unit from dock
    if (this.selectedDeckUnitId) {
      if (!this.canPlaceAt(tile.x, tile.y)) return;
      const def = UNIT_MAP[this.selectedDeckUnitId];
      if (!def) return;
      const stats = getUnitEffectiveStats(def, this.ownedUnits[def.id]);
      if (this.cash < stats.placeCost || this.placed.length >= MAX_PLACED_UNITS) return;

      this.cash -= stats.placeCost;
      const placedUnit: PlacedUnit = {
        id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        unitId: def.id,
        tileX: tile.x,
        tileY: tile.y,
        upgradeLevel: 1,
        damage: stats.damage,
        range: stats.range,
        fireRate: stats.fireRate,
        aoeRadius: def.aoeRadius,
        cashBonusMul: stats.cashBonusMul,
        slowFactor: def.slowFactor,
        burnDps: def.burnDps,
        cooldown: 0.15,
        attackAnim: 0,
        facingLeft: false,
        kills: 0,
        spentCash: stats.placeCost,
        priority: 'first',
      };
      this.placed.push(placedUnit);
      this.selectedPlacedId = placedUnit.id;
      const p = this.tileCenterToPx(tile.x, tile.y);
      this.spawnBurst(p.x, p.y, def.palette.energy, 16, 95);
      sound.playPlace();
      this.emitSnapshot();
      return;
    }

    this.selectedPlacedId = null;
    this.emitSnapshot();
  }

  private clientToTile(clientX: number, clientY: number): GridPoint | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left - this.boardOffsetX) / this.tileW);
    const y = Math.floor((clientY - rect.top - this.boardOffsetY) / this.tileH);
    if (x < 0 || x >= GRID_COLS || y < 0 || y >= GRID_ROWS) return null;
    return { x, y };
  }

  private canPlaceAt(x: number, y: number): boolean {
    if (this.pathSet.has(`${x},${y}`)) return false;
    if (this.placed.some((u) => u.tileX === x && u.tileY === y)) return false;
    return true;
  }

  private tileCenterToPx(tx: number, ty: number): { x: number; y: number } {
    return {
      x: this.boardOffsetX + (tx + 0.5) * this.tileW,
      y: this.boardOffsetY + (ty + 0.5) * this.tileH,
    };
  }

  private launchWave(waveNumber: number) {
    const waveDef = buildWaveForMode(this.mode.id, waveNumber);
    this.spawnQueue = [];
    for (const entry of waveDef.entries) {
      for (let i = 0; i < entry.count; i++) {
        this.spawnQueue.push({
          enemyId: entry.enemyId,
          timeOffset: entry.delay + i * entry.interval,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.timeOffset - b.timeOffset);
    this.waveTimer = 0;
    this.waveActive = true;

    if (waveDef.titleAr) {
      this.waveBannerText = waveDef.titleAr;
      this.waveBannerTimer = 3.2;
      sound.playBossSpawn();
    } else {
      this.waveBannerText = `الموجة ${waveNumber}`;
      this.waveBannerTimer = 1.8;
    }
    this.emitSnapshot();
  }

  private spawnEnemy(enemyId: string) {
    const arch = ENEMIES[enemyId];
    if (!arch) return;
    const waveScale = this.mode.id === 'infinite'
      ? Math.pow(1.18, Math.max(0, this.wave - 1))
      : 1 + (this.wave - 1) * 0.14;
    const hp = Math.round(arch.hp * this.mode.hpScale * waveScale);
    const start = this.mode.path[0];
    this.enemies.push({
      id: this.nextEnemyId++,
      enemyId: arch.id,
      nameAr: arch.nameAr,
      x: start.x,
      y: start.y,
      segmentIndex: 0,
      progressDist: 0,
      hp,
      maxHp: hp,
      speed: arch.speed * this.mode.speedScale,
      reward: Math.round(arch.reward * (1 + (this.wave - 1) * 0.04)),
      damageToBase: arch.damageToBase,
      armor: arch.armor,
      regenPerSec: arch.regenPerSec ?? 0,
      isBoss: !!arch.isBoss,
      size: arch.size,
      slowTimer: 0,
      slowFactor: 1,
      burnTimer: 0,
      burnDps: 0,
      hitFlash: 0,
      koTimer: 0,
    });
    if (arch.isBoss) {
      this.trauma = Math.min(1, this.trauma + 0.45);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.75) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag;
      p.size = 2 + Math.floor(Math.random() * 4);
      p.color = color;
      p.life = 0.25 + Math.random() * 0.3;
      p.maxLife = p.life;
    }
  }

  private update(dt: number) {
    if (this.phase !== 'playing') return;

    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    if (this.waveBannerTimer > 0) this.waveBannerTimer -= dt;

    // Update particles & floating texts in real dt even during brief hitstop
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const t = this.floatTexts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.floatTexts.splice(i, 1);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    const simDt = dt * this.speed;
    this.simTime += simDt;
    this.elapsedSec += simDt;

    // Wave flow
    if (!this.waveActive) {
      if (this.autoWave) {
        this.waveCooldown -= simDt;
        if (this.waveCooldown <= 0) {
          this.launchWave(this.wave);
        }
      }
    } else {
      this.waveTimer += simDt;
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].timeOffset <= this.waveTimer) {
        const ticket = this.spawnQueue.shift()!;
        this.spawnEnemy(ticket.enemyId);
      }
    }

    // Update VFX lifetimes
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      this.vfxList[i].life -= simDt;
      if (this.vfxList[i].life <= 0) this.vfxList.splice(i, 1);
    }

    // Update enemies
    const path = this.mode.path;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;

      if (e.koTimer > 0) {
        e.koTimer -= dt;
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.regenPerSec > 0 && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.regenPerSec * simDt);
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= simDt;
        e.hp -= e.burnDps * simDt;
        if (e.hp <= 0) {
          this.handleEnemyKill(e);
          continue;
        }
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= simDt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }

      let moveDist = e.speed * e.slowFactor * simDt;
      while (moveDist > 0 && e.segmentIndex < path.length - 1) {
        const target = path[e.segmentIndex + 1];
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= moveDist) {
          e.x = target.x;
          e.y = target.y;
          e.progressDist += dist;
          moveDist -= dist;
          e.segmentIndex++;
        } else {
          e.x += (dx / dist) * moveDist;
          e.y += (dy / dist) * moveDist;
          e.progressDist += moveDist;
          moveDist = 0;
        }
      }

      if (e.segmentIndex >= path.length - 1) {
        this.lives = Math.max(0, this.lives - e.damageToBase);
        this.damageTaken += e.damageToBase;
        this.trauma = Math.min(1, this.trauma + (e.isBoss ? 0.6 : 0.25));
        sound.playHitBase();
        this.enemies.splice(i, 1);
        if (this.lives <= 0) {
          this.finishBattle(false);
          return;
        }
      }
    }

    // Update placed anime units
    const rangeScale = this.tileW / 64;
    for (const u of this.placed) {
      if (u.attackAnim > 0) u.attackAnim = Math.max(0, u.attackAnim - dt * 3.5);
      u.cooldown -= simDt;
      if (u.cooldown > 0) continue;

      const unitPx = this.tileCenterToPx(u.tileX, u.tileY);
      const effectiveRangePx = u.range * rangeScale;
      const target = this.pickTarget(u, unitPx.x, unitPx.y, effectiveRangePx);
      if (!target) continue;

      u.cooldown = 1 / Math.max(0.25, u.fireRate);
      u.attackAnim = 1;
      const targetPx = this.tileCenterToPx(target.x, target.y);
      u.facingLeft = targetPx.x < unitPx.x;

      const def = UNIT_MAP[u.unitId];
      const aoePx = u.aoeRadius * rangeScale;
      const vfxDur =
        def.vfxType === 'hollow_purple' || def.vfxType === 'spirit_bomb' || def.vfxType === 'dragon_aura'
          ? 0.56
          : def.vfxType === 'malevolent_slash' || def.vfxType === 'giant_fist' || def.vfxType === 'getsuga'
            ? 0.46
            : def.vfxType === 'beam' || def.vfxType === 'galick_wave' || def.vfxType === 'rasen_shuriken'
              ? 0.42
              : 0.36;
      this.vfxList.push({
        kind: def.vfxType,
        unitId: def.id,
        x1: unitPx.x,
        y1: unitPx.y - 6,
        x2: targetPx.x,
        y2: targetPx.y - 4,
        color: def.palette.energy,
        radius: Math.max(22, aoePx),
        life: vfxDur,
        maxLife: vfxDur,
        seed: Math.random() * 1000,
      });

      sound.playAttack(def.vfxType);

      if (aoePx > 0) {
        let hitAny = false;
        for (const e of this.enemies) {
          if (e.koTimer > 0) continue;
          const ePx = this.tileCenterToPx(e.x, e.y);
          if (Math.hypot(ePx.x - targetPx.x, ePx.y - targetPx.y) <= aoePx + (e.isBoss ? 18 : 6)) {
            this.damageEnemy(e, u, def.palette.energy);
            hitAny = true;
          }
        }
        if (hitAny) this.spawnBurst(targetPx.x, targetPx.y, def.palette.energy, 10, 120);
      } else {
        this.damageEnemy(target, u, def.palette.energy);
        this.spawnBurst(targetPx.x, targetPx.y, def.palette.energy, 6, 85);
      }
    }

    // Check wave completion
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.every((e) => e.koTimer > 0)) {
      const waveDef = buildWaveForMode(this.mode.id, this.wave);
      this.cash += waveDef.clearBonus;
      this.waveActive = false;

      if (this.mode.totalWaves > 0 && this.wave >= this.mode.totalWaves) {
        this.finishBattle(true);
        return;
      }
      this.wave++;
      this.waveCooldown = 3.2;
      this.emitSnapshot();
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.14) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private pickTarget(unit: PlacedUnit, ux: number, uy: number, rangePx: number): LiveEnemy | null {
    let best: LiveEnemy | null = null;
    for (const e of this.enemies) {
      if (e.koTimer > 0) continue;
      const p = this.tileCenterToPx(e.x, e.y);
      const dist = Math.hypot(p.x - ux, p.y - uy);
      if (dist > rangePx + (e.isBoss ? 14 : 4)) continue;

      if (!best) {
        best = e;
        continue;
      }
      if (unit.priority === 'first') {
        if (e.progressDist > best.progressDist) best = e;
      } else if (unit.priority === 'strong') {
        if (e.hp > best.hp) best = e;
      } else {
        const bp = this.tileCenterToPx(best.x, best.y);
        if (dist < Math.hypot(bp.x - ux, bp.y - uy)) best = e;
      }
    }
    return best;
  }

  private damageEnemy(enemy: LiveEnemy, unit: PlacedUnit, color: string) {
    const dmg = calculateDamageAfterArmor(unit.damage, enemy.armor);
    enemy.hp -= dmg;
    enemy.hitFlash = 0.08;

    if (unit.slowFactor) {
      enemy.slowFactor = Math.min(enemy.slowFactor, unit.slowFactor);
      enemy.slowTimer = 1.6;
    }
    if (unit.burnDps) {
      enemy.burnDps = Math.max(enemy.burnDps, unit.burnDps);
      enemy.burnTimer = 2.4;
    }

    const p = this.tileCenterToPx(enemy.x, enemy.y);
    this.floatTexts.push({
      x: p.x + (Math.random() - 0.5) * 16,
      y: p.y - 14,
      vy: -34,
      text: `${dmg}`,
      color: enemy.isBoss ? '#fef08a' : color,
      life: 0.55,
      maxLife: 0.55,
      big: dmg >= 110,
    });

    if (enemy.hp <= 0) {
      unit.kills++;
      this.handleEnemyKill(enemy, unit.cashBonusMul);
    } else if (dmg >= 140) {
      this.trauma = Math.min(1, this.trauma + 0.08);
    }
  }

  private handleEnemyKill(enemy: LiveEnemy, cashMul = 1) {
    if (enemy.koTimer > 0) return;
    enemy.koTimer = 0.28;
    const gain = Math.round(enemy.reward * cashMul);
    this.cash += gain;
    this.kills++;
    const p = this.tileCenterToPx(enemy.x, enemy.y);
    this.spawnBurst(p.x, p.y, enemy.isBoss ? '#f5b935' : '#fb7185', enemy.isBoss ? 28 : 11, enemy.isBoss ? 175 : 95);
    if (enemy.isBoss) {
      this.hitstopTimer = 0.06;
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.floatTexts.push({
        x: p.x, y: p.y - 26, vy: -26, text: `BOSS KO! +¥${gain}`, color: '#facc15', life: 1.4, maxLife: 1.4, big: true,
      });
    }
  }

  private finishBattle(victory: boolean) {
    this.phase = victory ? 'victory' : 'defeat';
    document.body.dataset.state = 'gameover';

    const progressRatio = victory
      ? 1
      : this.mode.totalWaves > 0
        ? Math.max(0.2, (this.wave - 1) / this.mode.totalWaves)
        : Math.min(1.8, this.wave / 10);

    const rewards = {
      gems: Math.round(this.mode.rewardGems * (victory ? 1 : progressRatio * 0.45)),
      coins: Math.round(this.mode.rewardCoins * (victory ? 1 : progressRatio * 0.5)),
      shards: Math.round(this.mode.rewardShards * (victory ? 1 : progressRatio * 0.4)),
      rerolls: victory ? 2 : this.wave >= 5 ? 1 : 0,
    };
    this.rewardSummary = rewards;

    if (victory) sound.playVictory();
    else sound.playDefeat();

    this.emitSnapshot();
    this.callbacks.onFinish(victory, this.mode.id, this.wave, rewards, {
      kills: this.kills,
      durationSec: Math.max(1, Math.round(this.elapsedSec)),
    });
  }

  private emitSnapshot() {
    const selectedPlacedRaw = this.placed.find((u) => u.id === this.selectedPlacedId) || null;
    let selectedPlaced = null;
    if (selectedPlacedRaw) {
      const def = UNIT_MAP[selectedPlacedRaw.unitId];
      const nextTier = def.upgradeTiers.find((t) => t.level === selectedPlacedRaw.upgradeLevel + 1);
      selectedPlaced = {
        id: selectedPlacedRaw.id,
        unitId: selectedPlacedRaw.unitId,
        tileX: selectedPlacedRaw.tileX,
        tileY: selectedPlacedRaw.tileY,
        upgradeLevel: selectedPlacedRaw.upgradeLevel,
        damage: selectedPlacedRaw.damage,
        range: selectedPlacedRaw.range,
        fireRate: selectedPlacedRaw.fireRate,
        kills: selectedPlacedRaw.kills,
        priority: selectedPlacedRaw.priority,
        sellValue: Math.round(selectedPlacedRaw.spentCash * 0.7),
        nextUpgradeCost: nextTier?.cost ?? null,
        nextUpgradeNameAr: nextTier?.nameAr ?? null,
      };
    }

    const activeBossEnemy = this.enemies.find((e) => e.isBoss && e.koTimer <= 0) || null;
    const boss: ActiveBossSnapshot | null = activeBossEnemy
      ? {
          nameAr: activeBossEnemy.nameAr,
          hp: Math.max(0, Math.round(activeBossEnemy.hp)),
          maxHp: activeBossEnemy.maxHp,
          enemyId: activeBossEnemy.enemyId,
        }
      : null;

    this.callbacks.onSnapshot({
      phase: this.phase,
      modeId: this.mode.id,
      wave: this.wave,
      totalWaves: this.mode.totalWaves,
      cash: Math.round(this.cash),
      lives: Math.round(this.lives),
      maxLives: this.maxLives,
      enemiesRemaining: this.spawnQueue.length + this.enemies.filter((e) => e.koTimer <= 0).length,
      kills: this.kills,
      speed: this.speed,
      autoWave: this.autoWave,
      waveCooldown: Math.max(0, this.waveCooldown),
      waveActive: this.waveActive,
      selectedDeckUnitId: this.selectedDeckUnitId,
      selectedPlaced,
      placedCount: this.placed.length,
      maxPlaced: MAX_PLACED_UNITS,
      boss,
      elapsedSec: Math.round(this.elapsedSec),
      damageTaken: Math.round(this.damageTaken),
      rewardSummary: this.rewardSummary,
    });
  }

  private render() {
    const ctx = this.ctx;
    const w = this.canvas.width / this.dpr;
    const h = this.canvas.height / this.dpr;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, w, h);

    // Trauma screen shake
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma * 9;
      ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
    }

    // Draw cached pixel tilemap background in a single blit!
    if (this.bgCanvas) {
      ctx.drawImage(this.bgCanvas, 0, 0);
    }

    // Start Portal (Torii Spawn Gate)
    const startP = this.tileCenterToPx(this.mode.path[0].x, this.mode.path[0].y);
    const pulse = 0.75 + Math.sin(this.simTime * 5) * 0.25;
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(startP.x - this.tileW * 0.42, startP.y - this.tileH * 0.42, this.tileW * 0.84, 8);
    ctx.fillStyle = '#ef4444';
    ctx.globalAlpha = pulse;
    ctx.fillRect(startP.x - 10, startP.y - 10, 20, 20);
    ctx.globalAlpha = 1;

    // Castle Base Goal
    const endNode = this.mode.path[this.mode.path.length - 1];
    const endP = this.tileCenterToPx(endNode.x, endNode.y);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(endP.x - this.tileW * 0.4, endP.y - this.tileH * 0.42, this.tileW * 0.8, this.tileH * 0.8);
    ctx.fillStyle = '#f5b935';
    ctx.fillRect(endP.x - this.tileW * 0.28, endP.y - this.tileH * 0.25, this.tileW * 0.56, this.tileH * 0.42);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(endP.x - 8, endP.y - 10, 16, 16);

    // Placement ghost & range indicator
    const rangeScale = this.tileW / 64;
    if (this.hoverTile && this.selectedDeckUnitId && this.phase === 'playing') {
      const valid = this.canPlaceAt(this.hoverTile.x, this.hoverTile.y);
      const def = UNIT_MAP[this.selectedDeckUnitId];
      const stats = getUnitEffectiveStats(def, this.ownedUnits[def.id]);
      const p = this.tileCenterToPx(this.hoverTile.x, this.hoverTile.y);
      ctx.fillStyle = valid ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(this.boardOffsetX + this.hoverTile.x * this.tileW, this.boardOffsetY + this.hoverTile.y * this.tileH, this.tileW, this.tileH);
      ctx.beginPath();
      ctx.arc(p.x, p.y, stats.range * rangeScale, 0, Math.PI * 2);
      ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.12)' : 'rgba(239, 68, 68, 0.12)';
      ctx.fill();
      ctx.strokeStyle = valid ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 2;
      ctx.stroke();

      const spr = getUnitSprite(def.id, 0);
      if (spr) {
        ctx.globalAlpha = 0.72;
        const size = this.tileW * 0.92;
        ctx.drawImage(spr, p.x - size / 2, p.y - size / 2 - 4, size, size);
        ctx.globalAlpha = 1;
      }
    }

    // Selected placed unit range ring
    if (this.selectedPlacedId) {
      const u = this.placed.find((item) => item.id === this.selectedPlacedId);
      if (u) {
        const p = this.tileCenterToPx(u.tileX, u.tileY);
        ctx.beginPath();
        ctx.arc(p.x, p.y, u.range * rangeScale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 185, 53, 0.11)';
        ctx.fill();
        ctx.strokeStyle = '#f5b935';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    const animFrame: 0 | 1 = Math.floor(this.simTime * 3.5) % 2 === 0 ? 0 : 1;

    // Draw Placed Anime Pixel Units
    for (const u of this.placed) {
      const p = this.tileCenterToPx(u.tileX, u.tileY);
      const def = UNIT_MAP[u.unitId];
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(p.x - this.tileW * 0.28, p.y + this.tileH * 0.26, this.tileW * 0.56, 6);

      // Pedestal ring showing upgrade level
      if (u.upgradeLevel >= 3) {
        ctx.strokeStyle = def.palette.energy;
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - this.tileW * 0.36, p.y + this.tileH * 0.16, this.tileW * 0.72, 10);
      }

      // Attack charge aura ring directly around unit during lunge
      if (u.attackAnim > 0.25) {
        const auraR = this.tileW * (0.42 + (1 - u.attackAnim) * 0.26);
        ctx.save();
        ctx.globalAlpha = u.attackAnim * 0.65;
        ctx.strokeStyle = def.palette.aura || def.palette.energy;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 4, auraR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const spr = getUnitSprite(u.unitId, animFrame);
      if (spr) {
        const recoil = Math.sin(u.attackAnim * Math.PI);
        const sizeW = this.tileW * (0.94 + recoil * 0.14);
        const sizeH = this.tileW * (0.94 - recoil * 0.06);
        const lungeX = recoil * (u.facingLeft ? -6 : 6);
        const lungeY = -recoil * 3;
        ctx.save();
        ctx.translate(p.x + lungeX, p.y - 4 + lungeY);
        if (u.facingLeft) ctx.scale(-1, 1);
        ctx.drawImage(spr, -sizeW / 2, -sizeH / 2, sizeW, sizeH);
        ctx.restore();
      }

      // Tiny crisp level pip
      ctx.fillStyle = '#0b1020';
      ctx.fillRect(p.x - 10, p.y + this.tileH * 0.28, 20, 11);
      ctx.fillStyle = '#f5b935';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`L${u.upgradeLevel}`, p.x, p.y + this.tileH * 0.28 + 9);
    }

    // Draw Enemies & Bosses (sorted by y)
    const sortedEnemies = [...this.enemies].sort((a, b) => a.y - b.y);
    for (const e of sortedEnemies) {
      const p = this.tileCenterToPx(e.x, e.y);
      const spr = getEnemySprite(e.enemyId, animFrame);
      const drawSize = this.tileW * 0.78 * e.size;
      ctx.save();
      if (e.koTimer > 0) {
        ctx.globalAlpha = Math.max(0, e.koTimer / 0.28);
        ctx.translate(p.x, p.y - (0.28 - e.koTimer) * 40);
      } else {
        ctx.translate(p.x, p.y);
      }
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-drawSize * 0.34, drawSize * 0.32, drawSize * 0.68, 6);

      if (spr) {
        ctx.drawImage(spr, -drawSize / 2, -drawSize / 2 - 4, drawSize, drawSize);
      }
      if (e.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(-drawSize * 0.36, -drawSize * 0.36 - 4, drawSize * 0.72, drawSize * 0.72);
      }
      ctx.restore();

      // Enemy HP bar
      if (e.koTimer <= 0 && e.hp < e.maxHp) {
        const bw = e.isBoss ? this.tileW * 1.1 : this.tileW * 0.62;
        const bh = e.isBoss ? 7 : 5;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#090d1a';
        ctx.fillRect(p.x - bw / 2 - 1, p.y - drawSize * 0.62 - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.isBoss ? '#f5b935' : '#ef4444';
        ctx.fillRect(p.x - bw / 2, p.y - drawSize * 0.62, bw * ratio, bh);
      }
    }

    // Draw FAITHFUL MULTI-STAGE ANIME VFX per character!
    for (const v of this.vfxList) {
      const alpha = Math.max(0, v.life / v.maxLife);
      const t = 1 - alpha; // 0 -> 1 progress
      const fadeOut = alpha < 0.35 ? alpha / 0.35 : 1;
      const dx = v.x2 - v.x1;
      const dy = v.y2 - v.y1;
      const len = Math.max(12, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.globalAlpha = fadeOut;

      switch (v.kind) {
        case 'beam': {
          // Kamehameha / Usopp flame shot: hand charge sphere -> pulsing energy wave + crest rings -> starburst
          const beamReach = Math.min(1, t / 0.28);
          const beamW = (v.unitId === 'usopp_common' ? 8 : v.unitId === 'goku_ssj' ? 20 : 15) * (0.45 + Math.sin(t * Math.PI) * 0.85);
          ctx.save();
          ctx.translate(v.x1, v.y1);
          ctx.rotate(angle);

          // Caster hand charge orb
          const chargeR = Math.max(4, 14 * (1 - t * 0.6));
          ctx.fillStyle = v.color;
          ctx.beginPath();
          ctx.arc(8, 0, chargeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(8, 0, chargeR * 0.55, 0, Math.PI * 2);
          ctx.fill();

          // Main energy beam body
          ctx.fillStyle = v.color;
          ctx.fillRect(8, -beamW / 2, len * beamReach - 8, beamW);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(8, -beamW * 0.34, len * beamReach - 8, beamW * 0.68);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(8, -beamW * 0.16, len * beamReach - 8, beamW * 0.32);

          // Animated moving crest rings traveling down the beam
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          for (let rIdx = 0; rIdx < 3; rIdx++) {
            const rp = ((t * 2.6 + rIdx * 0.33) % 1) * len * beamReach;
            ctx.beginPath();
            ctx.ellipse(rp, 0, 4, beamW * 0.72, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();

          // Impact starburst
          if (t > 0.18) {
            const br = 12 + t * 24;
            ctx.fillStyle = v.color;
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, br * 0.52, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3 + v.seed;
              ctx.beginPath();
              ctx.moveTo(v.x2 + Math.cos(a) * br * 0.6, v.y2 + Math.sin(a) * br * 0.6);
              ctx.lineTo(v.x2 + Math.cos(a) * (br + 10), v.y2 + Math.sin(a) * (br + 10));
              ctx.stroke();
            }
          }
          break;
        }
        case 'galick_wave': {
          // Galick Gun / Final Flash: conical expanding beam wrapped in crackling lightning arcs
          const beamReach = Math.min(1, t / 0.25);
          const curLen = len * beamReach;
          const baseW = 7;
          const tipW = v.unitId === 'vegeta_ssb' ? 30 : 22;
          ctx.save();
          ctx.translate(v.x1, v.y1);
          ctx.rotate(angle);

          // Conical outer beam
          ctx.fillStyle = v.color;
          ctx.beginPath();
          ctx.moveTo(6, -baseW);
          ctx.lineTo(curLen, -tipW);
          ctx.lineTo(curLen, tipW);
          ctx.lineTo(6, baseW);
          ctx.closePath();
          ctx.fill();

          // Bright white core cone
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(6, -baseW * 0.45);
          ctx.lineTo(curLen, -tipW * 0.42);
          ctx.lineTo(curLen, tipW * 0.42);
          ctx.lineTo(6, baseW * 0.45);
          ctx.closePath();
          ctx.fill();

          // Double-helix lightning arcs wrapping beam
          ctx.strokeStyle = v.unitId === 'vegeta_ssb' ? '#fef08a' : '#f0abfc';
          ctx.lineWidth = 2.5;
          for (const sign of [-1, 1]) {
            ctx.beginPath();
            for (let s = 0; s <= 10; s++) {
              const frac = s / 10;
              const px = 6 + (curLen - 6) * frac;
              const amp = (baseW + (tipW - baseW) * frac) * 0.95;
              const py = Math.sin(frac * Math.PI * 4 - t * 18) * amp * sign;
              if (s === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
          ctx.restore();

          // Impact expanding ring
          ctx.strokeStyle = v.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(v.x2, v.y2, 10 + t * 28, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'dragon_aura': {
          // Ultra Instinct Dragon Fist: silver afterimage rings + undulating serpentine dragon wave + fierce burst
          const reach = Math.min(1, t / 0.42);
          ctx.strokeStyle = '#93c5fd';
          ctx.lineWidth = 2.5;
          for (let r = 0; r < 2; r++) {
            const rr = 14 + ((t + r * 0.35) % 1) * 28;
            ctx.beginPath();
            ctx.arc(v.x1, v.y1, rr, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.save();
          ctx.translate(v.x1, v.y1);
          ctx.rotate(angle);
          // Serpentine body
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 10 * (1 - t * 0.4);
          ctx.beginPath();
          const steps = 14;
          for (let i = 0; i <= steps; i++) {
            const f = (i / steps) * reach;
            const px = f * len;
            const py = Math.sin(f * Math.PI * 3.5 - t * 14) * 16;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.stroke();

          // Glowing dragon head triangle at front
          const hx = reach * len;
          const hy = Math.sin(reach * Math.PI * 3.5 - t * 14) * 16;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(hx + 16, hy);
          ctx.lineTo(hx - 10, hy - 12);
          ctx.lineTo(hx - 6, hy);
          ctx.lineTo(hx - 10, hy + 12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Impact radiant shockwaves
          if (t > 0.3) {
            const ir = (t - 0.3) * 90;
            ctx.strokeStyle = '#bae6fd';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, ir, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case 'spirit_bomb': {
          // Spirit Bomb / Hakai / Truth-Seeker Orbs
          const isHakai = v.unitId === 'vegeta_ego';
          const isSo6p = v.unitId === 'naruto_so6p';
          const dropY = t < 0.45 ? v.y2 - (1 - t / 0.45) * 46 : v.y2;
          const baseR = v.radius * (t < 0.45 ? 0.38 + t * 1.1 : 0.85 + (t - 0.45) * 0.7);

          // Outer aura ring
          ctx.strokeStyle = isHakai ? '#e879f9' : isSo6p ? '#fef08a' : '#7dd3fc';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(v.x2, dropY, baseR * 1.18, 0, Math.PI * 2);
          ctx.stroke();

          // Main energy sphere
          ctx.fillStyle = isHakai ? '#3b0764' : v.color;
          ctx.beginPath();
          ctx.arc(v.x2, dropY, baseR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isHakai ? '#c084fc' : isSo6p ? '#fef08a' : '#e0f2fe';
          ctx.beginPath();
          ctx.arc(v.x2, dropY, baseR * 0.56, 0, Math.PI * 2);
          ctx.fill();

          // Orbiting mini-orbs (Truth-Seeker Orbs or swirling ki rings)
          const orbCount = isSo6p ? 6 : 4;
          for (let k = 0; k < orbCount; k++) {
            const oa = t * 9 + (k * Math.PI * 2) / orbCount;
            const ox = v.x2 + Math.cos(oa) * baseR * 1.25;
            const oy = dropY + Math.sin(oa) * baseR * 0.55;
            ctx.fillStyle = isSo6p ? '#0f172a' : '#ffffff';
            ctx.beginPath();
            ctx.arc(ox, oy, isSo6p ? 5 : 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = isSo6p ? '#fb923c' : v.color;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // Expanding shockwave ring on impact
          if (t >= 0.45) {
            ctx.strokeStyle = v.color;
            ctx.lineWidth = 4 * fadeOut;
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, baseR * (1.1 + (t - 0.45) * 1.5), 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case 'hollow_purple': {
          // Gojo Hollow Purple: Red (Aka) + Blue (Ao) converge -> massive Hollow Purple void!
          if (t < 0.36) {
            const cp = t / 0.36;
            const perpX = -Math.sin(angle);
            const perpY = Math.cos(angle);
            const spread = (1 - cp) * 34;
            const midX = v.x1 + dx * 0.25 * cp;
            const midY = v.y1 + dy * 0.25 * cp;

            // Blue orb (Ao)
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(midX + perpX * spread, midY + perpY * spread, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(midX + perpX * spread, midY + perpY * spread, 4.5, 0, Math.PI * 2);
            ctx.fill();

            // Red orb (Aka)
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(midX - perpX * spread, midY - perpY * spread, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fecaca';
            ctx.beginPath();
            ctx.arc(midX - perpX * spread, midY - perpY * spread, 4.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const fly = (t - 0.36) / 0.64;
            const startX = v.x1 + dx * 0.25;
            const startY = v.y1 + dy * 0.25;
            const px = startX + (v.x2 - startX) * Math.min(1, fly * 1.15);
            const py = startY + (v.y2 - startY) * Math.min(1, fly * 1.15);
            const r = Math.max(18, v.radius * (0.55 + fly * 0.65));

            // Hollow void trail
            ctx.strokeStyle = '#9333ea';
            ctx.lineWidth = r * 0.85 * (1 - fly * 0.45);
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(px, py);
            ctx.stroke();

            // Void sphere
            ctx.fillStyle = '#581c87';
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#c084fc';
            ctx.beginPath();
            ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#faf5ff';
            ctx.beginPath();
            ctx.arc(px, py, r * 0.38, 0, Math.PI * 2);
            ctx.fill();

            // Void crackling bolts around sphere
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 2;
            for (let b = 0; b < 5; b++) {
              const ba = fly * 10 + b * 1.25;
              ctx.beginPath();
              ctx.moveTo(px + Math.cos(ba) * r * 0.8, py + Math.sin(ba) * r * 0.8);
              ctx.lineTo(px + Math.cos(ba + 0.3) * r * 1.35, py + Math.sin(ba + 0.3) * r * 1.35);
              ctx.stroke();
            }
          }
          break;
        }
        case 'malevolent_slash': {
          // Sukuna Malevolent Shrine: crimson floor ring + 6 staggered razor-thin Cleave/Dismantle cross-slashes
          const sr = Math.max(26, v.radius * 0.92);
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(v.x2, v.y2 + 6, sr, sr * 0.46, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Staggered razor slashes
          for (let k = 0; k < 6; k++) {
            const delay = k * 0.09;
            if (t < delay) continue;
            const localT = Math.min(1, (t - delay) / 0.25);
            const a = ((k * 1.07 + v.seed) % Math.PI);
            const halfLen = sr * (0.85 + (k % 2) * 0.35);
            const ox = Math.cos(a + 1.57) * ((k % 3) - 1) * 10;
            const oy = Math.sin(a + 1.57) * ((k % 3) - 1) * 8;
            ctx.save();
            ctx.globalAlpha = fadeOut * (1 - localT * 0.4);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 4.5 * (1 - localT * 0.55);
            ctx.beginPath();
            ctx.moveTo(v.x2 + ox - Math.cos(a) * halfLen, v.y2 + oy - Math.sin(a) * halfLen);
            ctx.lineTo(v.x2 + ox + Math.cos(a) * halfLen, v.y2 + oy + Math.sin(a) * halfLen);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
          }

          // Heian Sukuna Fuga fire ring accent
          if (v.unitId === 'sukuna_heian') {
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, sr * (0.5 + t * 0.7), 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case 'getsuga':
        case 'king_slash': {
          // Sweeping giant curved crescent wave (Getsuga Tensho / Zoro King of Hell / Inosuke Twin Fang)
          const travel = Math.min(1, t / 0.7);
          const px = v.x1 + dx * travel;
          const py = v.y1 + dy * travel;
          const isZoro = v.kind === 'king_slash';
          const arcR = v.unitId === 'ichigo_mugetsu' ? 38 : isZoro ? 30 : 26;
          const layers = isZoro ? 3 : 2;
          for (let l = 0; l < layers; l++) {
            const lag = l * 9;
            ctx.save();
            ctx.translate(px - Math.cos(angle) * lag, py - Math.sin(angle) * lag);
            ctx.rotate(angle);
            ctx.globalAlpha = fadeOut * (1 - l * 0.25);
            ctx.strokeStyle = l === 0 ? '#ffffff' : v.unitId === 'ichigo_bankai' ? '#09090b' : v.color;
            ctx.lineWidth = l === 0 ? 3.5 : 10 - l * 2;
            ctx.beginPath();
            ctx.arc(-arcR * 0.55, 0, arcR, -1.05, 1.05);
            ctx.stroke();
            if (l === 1) {
              ctx.strokeStyle = v.color;
              ctx.lineWidth = 5;
              ctx.stroke();
            }
            ctx.restore();
          }
          break;
        }
        case 'rasen_shuriken': {
          // Naruto Rasenshuriken (4 curved wind blades + vortex hit) or Krillin Destructo Disc (golden serrated disc)
          const isKrillin = v.unitId === 'krillin_common';
          const fly = Math.min(1, t / 0.62);
          const px = v.x1 + dx * fly;
          const py = v.y1 + dy * fly;

          // Slipstream wind trail
          ctx.strokeStyle = v.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(v.x1, v.y1);
          ctx.lineTo(px, py);
          ctx.stroke();

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 28 + v.seed);
          if (isKrillin) {
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(0, 0, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, 15, 0, Math.PI * 1.4);
            ctx.stroke();
          } else {
            ctx.fillStyle = v.color;
            for (let b = 0; b < 4; b++) {
              ctx.rotate(Math.PI / 2);
              ctx.beginPath();
              ctx.moveTo(0, -4);
              ctx.quadraticCurveTo(14, -12, 22, -2);
              ctx.quadraticCurveTo(12, 4, 0, 4);
              ctx.closePath();
              ctx.fill();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Vortex expansion ring on impact
          if (t >= 0.58) {
            const vr = 10 + (t - 0.58) * 90;
            ctx.strokeStyle = v.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, vr, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case 'lightning_slash': {
          // Chidori / Indra's Arrow: deterministic jagged lightning bolt with branch forks
          const bolt = (ox: number, oy: number, width: number, col: string, branches: boolean) => {
            ctx.strokeStyle = col;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(v.x1, v.y1);
            const segs = 6;
            const perpX = -Math.sin(angle);
            const perpY = Math.cos(angle);
            for (let s = 1; s < segs; s++) {
              const frac = s / segs;
              const jitter = Math.sin(s * 9.3 + v.seed + Math.floor(t * 14) * 3.1) * 18;
              const bx = v.x1 + dx * frac + perpX * jitter + ox;
              const by = v.y1 + dy * frac + perpY * jitter + oy;
              ctx.lineTo(bx, by);
              if (branches && s % 2 === 0) {
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + perpX * jitter * 1.4, by + perpY * jitter * 1.4);
                ctx.moveTo(bx, by);
              }
            }
            ctx.lineTo(v.x2, v.y2);
            ctx.stroke();
          };
          bolt(0, 0, 6, v.color, true);
          bolt(0, 0, 2.2, '#ffffff', false);

          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(v.x2, v.y2, 8 + t * 22, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'giant_fist': {
          // Luffy Gear 2/4/5 Bajrang Gun / Rock Lee / Chad: enlarging fist slam + steam lines + ground shockwave
          const isG5 = v.unitId === 'luffy_g5';
          const slam = Math.min(1, t / 0.35);
          const px = v.x1 + dx * slam;
          const py = v.y1 + dy * slam;
          const fistR = (isG5 ? 24 : 16) * (0.55 + slam * 0.65);

          // Speed/steam streak lines behind fist
          ctx.strokeStyle = isG5 ? '#ffffff' : 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2.5;
          const perpX = -Math.sin(angle);
          const perpY = Math.cos(angle);
          for (const s of [-1, 0, 1]) {
            ctx.beginPath();
            ctx.moveTo(v.x1 + perpX * s * 8, v.y1 + perpY * s * 8);
            ctx.lineTo(px + perpX * s * 10, py + perpY * s * 10);
            ctx.stroke();
          }

          // Pixelated giant fist
          ctx.fillStyle = v.unitId === 'luffy_g4' ? '#1e1b1e' : isG5 ? '#fef08a' : v.color;
          ctx.fillRect(px - fistR, py - fistR * 0.85, fistR * 2, fistR * 1.7);
          ctx.strokeStyle = '#090d1a';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(px - fistR, py - fistR * 0.85, fistR * 2, fistR * 1.7);
          // Knuckle highlights
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - fistR * 0.6, py - fistR * 0.55, fistR * 1.2, 5);

          // Concentric shockwave on slam impact
          if (t >= 0.32) {
            const sr = fistR + (t - 0.32) * 58;
            ctx.strokeStyle = isG5 ? '#facc15' : v.color;
            ctx.lineWidth = 4 * fadeOut;
            ctx.beginPath();
            ctx.arc(v.x2, v.y2, sr, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        case 'water_wheel': {
          // Tanjiro Water Wheel (Mizu Guruma): swirling cyan rotating water ring + foam droplets
          const wr = Math.max(20, v.radius * 0.85) * (0.65 + t * 0.5);
          ctx.save();
          ctx.translate(v.x2, v.y2);
          ctx.rotate(t * 14);
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.arc(0, 0, wr, 0, Math.PI * 1.6);
          ctx.stroke();
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, wr, 0.15, Math.PI * 1.5);
          ctx.stroke();
          // White foam dots along crest
          ctx.fillStyle = '#ffffff';
          for (let d = 0; d < 5; d++) {
            const da = d * 0.85;
            ctx.fillRect(Math.cos(da) * wr - 2.5, Math.sin(da) * wr - 2.5, 5, 5);
          }
          ctx.restore();
          break;
        }
        case 'sun_slash': {
          // Tanjiro Hinokami Kagura: swirling fiery golden-orange solar arc + ember squares
          const sr = Math.max(24, v.radius * 0.92) * (0.6 + t * 0.55);
          ctx.save();
          ctx.translate(v.x2, v.y2);
          ctx.rotate(angle + t * 11);
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(0, 0, sr, -0.8, Math.PI * 1.25);
          ctx.stroke();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, sr, -0.6, Math.PI * 1.15);
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          for (let e = 0; e < 6; e++) {
            const ea = e * 0.9;
            ctx.fillRect(Math.cos(ea) * (sr + 6) - 3, Math.sin(ea) * (sr + 6) - 3, 6, 6);
          }
          ctx.restore();
          break;
        }
        default: {
          // Black Flash (Yuji / Gojo): pitch-black core + jagged crimson lightning star!
          const br = 12 + t * 28;
          ctx.fillStyle = '#09090b';
          ctx.beginPath();
          ctx.arc(v.x2, v.y2, br * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 4;
          for (let s = 0; s < 6; s++) {
            const sa = (s * Math.PI) / 3 + v.seed;
            ctx.beginPath();
            ctx.moveTo(v.x2, v.y2);
            ctx.lineTo(v.x2 + Math.cos(sa + 0.15) * br * 0.8, v.y2 + Math.sin(sa + 0.15) * br * 0.8);
            ctx.lineTo(v.x2 + Math.cos(sa) * (br + 14), v.y2 + Math.sin(sa) * (br + 14));
            ctx.stroke();
          }
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(v.x2, v.y2, br * 0.72, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
      }
      ctx.restore();
    }

    // Pooled Pixel Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating Damage Numbers
    ctx.textAlign = 'center';
    for (const ft of this.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? 'bold 14px "Silkscreen", "Cairo", sans-serif' : 'bold 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#090d1a';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Brief Wave / Boss Banner directly inside top-center of arena
    if (this.waveBannerTimer > 0 && this.waveBannerText) {
      ctx.globalAlpha = Math.min(1, this.waveBannerTimer * 1.4);
      const bw = 340;
      ctx.fillStyle = 'rgba(11, 16, 32, 0.88)';
      ctx.fillRect(w / 2 - bw / 2, 18, bw, 36);
      ctx.strokeStyle = this.waveBannerText.includes('زعيم') || this.waveBannerText.includes('غارة') || this.waveBannerText.includes('كابوس')
        ? '#ef4444'
        : '#f5b935';
      ctx.lineWidth = 2;
      ctx.strokeRect(w / 2 - bw / 2, 18, bw, 36);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.waveBannerText, w / 2, 41);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}
