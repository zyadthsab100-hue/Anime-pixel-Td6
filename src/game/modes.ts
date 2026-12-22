import { EnemyArchetype, GameModeDef, GameModeId, WaveDef } from './types';

export const GRID_COLS = 16;
export const GRID_ROWS = 9;

export const ENEMIES: Record<string, EnemyArchetype> = {
  // Regular Enemies
  bandit_ninja: {
    id: 'bandit_ninja', nameAr: 'نينجا متسلل', hp: 58, speed: 1.55, reward: 20, damageToBase: 1, armor: 0, size: 1,
    primaryColor: '#334155', secondaryColor: '#64748b', accentColor: '#ef4444', eyeColor: '#f8fafc', style: 'grunt',
  },
  swift_hollow: {
    id: 'swift_hollow', nameAr: 'هولو سريع', hp: 46, speed: 2.35, reward: 24, damageToBase: 1, armor: 0, size: 0.95,
    primaryColor: '#f1f5f9', secondaryColor: '#1e293b', accentColor: '#38bdf8', eyeColor: '#facc15', style: 'runner',
  },
  cursed_spirit: {
    id: 'cursed_spirit', nameAr: 'روح ملعونة', hp: 115, speed: 1.25, reward: 30, damageToBase: 2, armor: 4, size: 1.08,
    primaryColor: '#3b0764', secondaryColor: '#6d28d9', accentColor: '#f43f5e', eyeColor: '#fef08a', style: 'cursed',
  },
  iron_golem: {
    id: 'iron_golem', nameAr: 'مدرّع السايان', hp: 230, speed: 0.92, reward: 42, damageToBase: 3, armor: 10, size: 1.2,
    primaryColor: '#475569', secondaryColor: '#94a3b8', accentColor: '#f5b935', eyeColor: '#38bdf8', style: 'armored',
  },
  regen_demon: {
    id: 'regen_demon', nameAr: 'شيطان متجدد', hp: 190, speed: 1.38, reward: 46, damageToBase: 3, armor: 5, regenPerSec: 12, size: 1.12,
    primaryColor: '#7f1d1d', secondaryColor: '#1e1b4b', accentColor: '#fb7185', eyeColor: '#fde047', style: 'cursed',
  },

  // Mode 1: Story Arcs Bosses
  boss_frieza: {
    id: 'boss_frieza', nameAr: 'فريزا الذهبي', hp: 1350, speed: 0.72, reward: 260, damageToBase: 10, armor: 8, isBoss: true, size: 1.55,
    primaryColor: '#facc15', secondaryColor: '#7e22ce', accentColor: '#fef08a', eyeColor: '#ef4444', style: 'boss_emperor',
  },
  boss_kaido: {
    id: 'boss_kaido', nameAr: 'الإمبراطور كايدو', hp: 3400, speed: 0.58, reward: 520, damageToBase: 20, armor: 16, isBoss: true, size: 1.85,
    primaryColor: '#1e3a8a', secondaryColor: '#0f172a', accentColor: '#f59e0b', eyeColor: '#ef4444', style: 'boss_demon',
  },

  // Mode 2: Boss Raid Bosses
  boss_madara: {
    id: 'boss_madara', nameAr: 'مادارا الحكيم', hp: 2800, speed: 0.75, reward: 400, damageToBase: 15, armor: 12, isBoss: true, size: 1.7,
    primaryColor: '#b91c1c', secondaryColor: '#0f172a', accentColor: '#e2e8f0', eyeColor: '#c084fc', style: 'boss_sage',
  },
  boss_sukuna_raid: {
    id: 'boss_sukuna_raid', nameAr: 'سوكونا الغاضب', hp: 4600, speed: 0.72, reward: 650, damageToBase: 18, armor: 15, regenPerSec: 25, isBoss: true, size: 1.8,
    primaryColor: '#be123c', secondaryColor: '#1c1917', accentColor: '#fda4af', eyeColor: '#facc15', style: 'boss_demon',
  },
  boss_aizen: {
    id: 'boss_aizen', nameAr: 'آيزن الهوغيو', hp: 7200, speed: 0.64, reward: 950, damageToBase: 25, armor: 22, isBoss: true, size: 1.9,
    primaryColor: '#f8fafc', secondaryColor: '#4c1d95', accentColor: '#38bdf8', eyeColor: '#f43f5e', style: 'boss_sage',
  },

  // Mode 3: Infinite Mode Rotating Bosses
  boss_pain: {
    id: 'boss_pain', nameAr: 'بين (الرينيجان)', hp: 2400, speed: 0.76, reward: 360, damageToBase: 14, armor: 10, isBoss: true, size: 1.65,
    primaryColor: '#f97316', secondaryColor: '#09090b', accentColor: '#ef4444', eyeColor: '#c084fc', style: 'boss_sage',
  },
  boss_broly: {
    id: 'boss_broly', nameAr: 'برولي الأسطوري', hp: 4800, speed: 0.82, reward: 600, damageToBase: 20, armor: 16, isBoss: true, size: 1.92,
    primaryColor: '#16a34a', secondaryColor: '#4c1d95', accentColor: '#bbf7d0', eyeColor: '#fef08a', style: 'boss_emperor',
  },
  boss_akaza: {
    id: 'boss_akaza', nameAr: 'أكازا القمر الثالث', hp: 6200, speed: 0.92, reward: 750, damageToBase: 22, armor: 14, regenPerSec: 40, isBoss: true, size: 1.75,
    primaryColor: '#ec4899', secondaryColor: '#1e293b', accentColor: '#38bdf8', eyeColor: '#facc15', style: 'boss_shadow',
  },

  // Mode 4: Nightmare Bosses
  boss_muzan: {
    id: 'boss_muzan', nameAr: 'موزان القمر الأحمر', hp: 6800, speed: 0.8, reward: 880, damageToBase: 25, armor: 22, regenPerSec: 55, isBoss: true, size: 1.85,
    primaryColor: '#991b1b', secondaryColor: '#09090b', accentColor: '#f43f5e', eyeColor: '#fef08a', style: 'boss_shadow',
  },
  boss_zeno_dark: {
    id: 'boss_zeno_dark', nameAr: 'ملك الكابوس المظلم', hp: 13500, speed: 0.62, reward: 1600, damageToBase: 40, armor: 30, regenPerSec: 80, isBoss: true, size: 2.05,
    primaryColor: '#1e1b4b', secondaryColor: '#38bdf8', accentColor: '#f5b935', eyeColor: '#f43f5e', style: 'boss_emperor',
  },
};

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'story',
    nameAr: 'أرك القصة',
    subtitleAr: 'معركة المعبد الأخضر — طريق البداية وصعود الأساطير',
    difficultyAr: 'متوسط',
    difficultyRank: 1,
    accentColor: '#10b981',
    startingCash: 420,
    startingLives: 100,
    totalWaves: 10,
    rewardGems: 220,
    rewardCoins: 650,
    rewardShards: 4,
    biome: 'emerald_dojo',
    bossIds: ['boss_frieza', 'boss_kaido'],
    hpScale: 1.0,
    speedScale: 1.0,
    path: [
      { x: 0, y: 2 }, { x: 4, y: 2 }, { x: 4, y: 6 },
      { x: 9, y: 6 }, { x: 9, y: 2 }, { x: 13, y: 2 },
      { x: 13, y: 7 }, { x: 15, y: 7 },
    ],
  },
  {
    id: 'raid',
    nameAr: 'غارة البوسات',
    subtitleAr: 'بوابة شيبويا القرمزية — ثلاث زعماء أسطوريين متتاليين',
    difficultyAr: 'صعب',
    difficultyRank: 2,
    accentColor: '#ef4444',
    startingCash: 620,
    startingLives: 80,
    totalWaves: 8,
    rewardGems: 420,
    rewardCoins: 1150,
    rewardShards: 9,
    biome: 'crimson_shibuya',
    bossIds: ['boss_madara', 'boss_sukuna_raid', 'boss_aizen'],
    hpScale: 1.35,
    speedScale: 1.08,
    path: [
      { x: 0, y: 7 }, { x: 3, y: 7 }, { x: 3, y: 2 },
      { x: 7, y: 2 }, { x: 7, y: 6 }, { x: 11, y: 6 },
      { x: 11, y: 3 }, { x: 15, y: 3 },
    ],
  },
  {
    id: 'infinite',
    nameAr: 'الوضع اللانهائي',
    subtitleAr: 'سهول الأرواح النجمية — موجات لا تنتهي وزعيم كل 5 موجات',
    difficultyAr: 'متصاعد',
    difficultyRank: 3,
    accentColor: '#38bdf8',
    startingCash: 550,
    startingLives: 90,
    totalWaves: 0,
    rewardGems: 180,
    rewardCoins: 500,
    rewardShards: 5,
    biome: 'astral_plains',
    bossIds: ['boss_pain', 'boss_broly', 'boss_akaza'],
    hpScale: 1.15,
    speedScale: 1.05,
    path: [
      { x: 0, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 1 },
      { x: 8, y: 1 }, { x: 8, y: 7 }, { x: 12, y: 7 },
      { x: 12, y: 4 }, { x: 15, y: 4 },
    ],
  },
  {
    id: 'nightmare',
    nameAr: 'وضع الكابوس',
    subtitleAr: 'بوابة العالم السفلي البركاني — للتشكيلات المتطورة فقط',
    difficultyAr: 'مستحيل',
    difficultyRank: 4,
    accentColor: '#f5b935',
    startingCash: 780,
    startingLives: 60,
    totalWaves: 12,
    rewardGems: 750,
    rewardCoins: 2200,
    rewardShards: 18,
    biome: 'volcanic_gate',
    bossIds: ['boss_muzan', 'boss_zeno_dark'],
    hpScale: 1.85,
    speedScale: 1.16,
    path: [
      { x: 0, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 4 },
      { x: 2, y: 4 }, { x: 2, y: 7 }, { x: 10, y: 7 },
      { x: 10, y: 2 }, { x: 14, y: 2 }, { x: 14, y: 6 },
      { x: 15, y: 6 },
    ],
  },
];

export const MODE_MAP: Record<GameModeId, GameModeDef> = Object.fromEntries(
  GAME_MODES.map((m) => [m.id, m])
) as Record<GameModeId, GameModeDef>;

export function buildWaveForMode(modeId: GameModeId, waveNumber: number): WaveDef {
  const mode = MODE_MAP[modeId];
  const entries = [];
  let titleAr: string | undefined;

  if (modeId === 'story') {
    if (waveNumber === 5) {
      titleAr = 'زعيم منتصف الأرك: فريزا الذهبي';
      entries.push({ enemyId: 'iron_golem', count: 4, interval: 1.4, delay: 0 });
      entries.push({ enemyId: 'boss_frieza', count: 1, interval: 2, delay: 4.5 });
    } else if (waveNumber === 10) {
      titleAr = 'الزعيم النهائي: الإمبراطور كايدو';
      entries.push({ enemyId: 'regen_demon', count: 5, interval: 1.1, delay: 0 });
      entries.push({ enemyId: 'boss_kaido', count: 1, interval: 2, delay: 5 });
    } else {
      entries.push({ enemyId: 'bandit_ninja', count: 5 + waveNumber * 2, interval: Math.max(0.42, 0.95 - waveNumber * 0.04), delay: 0 });
      if (waveNumber >= 2) {
        entries.push({ enemyId: 'swift_hollow', count: 2 + waveNumber, interval: 0.72, delay: 2.2 });
      }
      if (waveNumber >= 4) {
        entries.push({ enemyId: 'cursed_spirit', count: 2 + Math.floor(waveNumber * 0.7), interval: 1.05, delay: 3.5 });
      }
      if (waveNumber >= 7) {
        entries.push({ enemyId: 'iron_golem', count: 2 + Math.floor((waveNumber - 5) * 0.8), interval: 1.5, delay: 4.0 });
      }
    }
  } else if (modeId === 'raid') {
    if (waveNumber === 3) {
      titleAr = 'غارة 1: مادارا الحكيم';
      entries.push({ enemyId: 'cursed_spirit', count: 5, interval: 0.9, delay: 0 });
      entries.push({ enemyId: 'boss_madara', count: 1, interval: 2, delay: 3.5 });
    } else if (waveNumber === 6) {
      titleAr = 'غارة 2: سوكونا الغاضب';
      entries.push({ enemyId: 'regen_demon', count: 6, interval: 0.85, delay: 0 });
      entries.push({ enemyId: 'boss_sukuna_raid', count: 1, interval: 2, delay: 4 });
    } else if (waveNumber === 8) {
      titleAr = 'غارة أخيرة: آيزن الهوغيو';
      entries.push({ enemyId: 'iron_golem', count: 6, interval: 1.1, delay: 0 });
      entries.push({ enemyId: 'boss_aizen', count: 1, interval: 2, delay: 5 });
    } else {
      entries.push({ enemyId: 'cursed_spirit', count: 4 + waveNumber * 2, interval: 0.72, delay: 0 });
      entries.push({ enemyId: 'swift_hollow', count: 4 + waveNumber, interval: 0.55, delay: 1.8 });
      if (waveNumber >= 4) {
        entries.push({ enemyId: 'iron_golem', count: 3 + Math.floor(waveNumber * 0.6), interval: 1.2, delay: 2.5 });
      }
    }
  } else if (modeId === 'nightmare') {
    if (waveNumber === 6) {
      titleAr = 'كابوس 1: موزان القمر الأحمر';
      entries.push({ enemyId: 'regen_demon', count: 8, interval: 0.75, delay: 0 });
      entries.push({ enemyId: 'boss_muzan', count: 1, interval: 2, delay: 4 });
    } else if (waveNumber === 12) {
      titleAr = 'الكابوس الأعلى: ملك الكابوس المظلم';
      entries.push({ enemyId: 'iron_golem', count: 8, interval: 0.9, delay: 0 });
      entries.push({ enemyId: 'boss_zeno_dark', count: 1, interval: 2, delay: 5 });
    } else {
      entries.push({ enemyId: 'swift_hollow', count: 5 + waveNumber, interval: 0.48, delay: 0 });
      entries.push({ enemyId: 'cursed_spirit', count: 4 + Math.floor(waveNumber * 0.9), interval: 0.78, delay: 1.5 });
      if (waveNumber >= 3) {
        entries.push({ enemyId: 'regen_demon', count: 2 + Math.floor(waveNumber * 0.6), interval: 1.15, delay: 2.8 });
      }
      if (waveNumber >= 5) {
        entries.push({ enemyId: 'iron_golem', count: 3 + Math.floor(waveNumber * 0.5), interval: 1.2, delay: 3.4 });
      }
    }
  } else {
    // Infinite mode
    entries.push({ enemyId: 'bandit_ninja', count: 5 + Math.floor(waveNumber * 1.6), interval: Math.max(0.32, 0.85 - waveNumber * 0.02), delay: 0 });
    if (waveNumber >= 2) {
      entries.push({ enemyId: 'swift_hollow', count: 3 + Math.floor(waveNumber * 1.1), interval: 0.55, delay: 1.5 });
    }
    if (waveNumber >= 3) {
      entries.push({ enemyId: 'cursed_spirit', count: 2 + Math.floor(waveNumber * 0.8), interval: 0.88, delay: 2.5 });
    }
    if (waveNumber >= 5 && waveNumber % 5 === 0) {
      const idx = Math.floor((waveNumber / 5 - 1)) % mode.bossIds.length;
      const bossId = mode.bossIds[idx];
      titleAr = `زعيم الموجة ${waveNumber}: ${ENEMIES[bossId].nameAr}`;
      entries.push({ enemyId: bossId, count: 1, interval: 2, delay: 3.5 });
    }
  }

  return {
    waveNumber,
    titleAr,
    entries,
    clearBonus: Math.round((55 + waveNumber * 22) * (1 + mode.difficultyRank * 0.18)),
  };
}

export function buildPathTileSet(path: { x: number; y: number }[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    let x = a.x;
    let y = a.y;
    set.add(`${x},${y}`);
    while (x !== b.x || y !== b.y) {
      x += dx;
      y += dy;
      set.add(`${x},${y}`);
    }
  }
  return set;
}
