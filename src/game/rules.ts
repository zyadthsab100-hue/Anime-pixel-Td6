import { RARITY_META, STARTER_UNIT_IDS, TRAITS, TRAIT_MAP, UNIT_MAP, UNITS_BY_RARITY, UNITS } from './roster';
import { BannerState, OwnedUnit, PlayerSave, Rarity, SummonResult, TraitDef, UnitDef } from './types';

export const BANNER_WINDOW_MS = 5 * 60 * 1000; // Exactly 5 minutes
export const SUMMON_COST_X1 = 100;
export const SUMMON_COST_X10 = 900;
export const PITY_MYTHIC_THRESHOLD = 100;
export const MAX_TEAM_SIZE = 6;
export const MAX_UNIT_LEVEL = 50;
export const MAX_UNIT_STARS = 5;
export const NAME_CHANGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export function getNameChangeCooldownRemaining(lastChangedAt: number, now = Date.now()): number {
  if (!Number.isFinite(lastChangedAt) || lastChangedAt <= 0) return 0;
  return Math.max(0, lastChangedAt + NAME_CHANGE_COOLDOWN_MS - now);
}

const BANNER_NAMES_AR = [
  'بانر صعود السايان',
  'بانر قتال شيبويا',
  'بانر حرب النينجا',
  'بانر تحالف وانو',
  'بانر الأرواح القاطعة',
  'بانر لهب الشمس',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickDistinct<T>(pool: T[], count: number, rng: () => number): T[] {
  const copy = [...pool];
  const out: T[] = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

/**
 * Deterministic 5-minute banner rotation shared across server and all players.
 */
export function computeBannerForTimestamp(nowMs: number): BannerState {
  const windowId = Math.floor(nowMs / BANNER_WINDOW_MS);
  const startedAt = windowId * BANNER_WINDOW_MS;
  const endsAt = startedAt + BANNER_WINDOW_MS;
  const remainingMs = Math.max(0, endsAt - nowMs);

  const rng = mulberry32(windowId * 2654435761 + 1013904223);
  const featuredSecret = pickDistinct(UNITS_BY_RARITY.secret, 1, rng)[0];
  const featuredMythics = pickDistinct(UNITS_BY_RARITY.mythic, 2, rng);
  const featuredLegendaries = pickDistinct(UNITS_BY_RARITY.legendary, 2, rng);
  const featuredEpics = pickDistinct(UNITS_BY_RARITY.epic, 2, rng);
  const bannerNameAr = BANNER_NAMES_AR[windowId % BANNER_NAMES_AR.length];

  return {
    windowId,
    startedAt,
    endsAt,
    remainingMs,
    featuredSecretId: featuredSecret.id,
    featuredMythicIds: featuredMythics.map((u) => u.id),
    featuredLegendaryIds: featuredLegendaries.map((u) => u.id),
    featuredEpicIds: featuredEpics.map((u) => u.id),
    bannerNameAr,
  };
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function rollSingleSummon(
  banner: BannerState,
  currentPity: number,
  ownedUnitIds: Set<string>,
  rng: () => number = Math.random
): { result: SummonResult; nextPity: number } {
  const willPity = currentPity + 1 >= PITY_MYTHIC_THRESHOLD;
  let rarity: Rarity;
  let wasPity = false;

  if (willPity) {
    rarity = rng() < 0.08 ? 'secret' : 'mythic';
    wasPity = true;
  } else {
    const roll = rng();
    const s = RARITY_META.secret.rate;
    const m = s + RARITY_META.mythic.rate;
    const l = m + RARITY_META.legendary.rate;
    const e = l + RARITY_META.epic.rate;
    const r = e + RARITY_META.rare.rate;
    if (roll < s) rarity = 'secret';
    else if (roll < m) rarity = 'mythic';
    else if (roll < l) rarity = 'legendary';
    else if (roll < e) rarity = 'epic';
    else if (roll < r) rarity = 'rare';
    else rarity = 'common';
  }

  let unitId: string;
  let wasFeatured = false;

  if (rarity === 'secret' && rng() < 0.55) {
    unitId = banner.featuredSecretId;
    wasFeatured = true;
  } else if (rarity === 'mythic' && rng() < 0.5 && banner.featuredMythicIds.length > 0) {
    unitId = banner.featuredMythicIds[Math.floor(rng() * banner.featuredMythicIds.length)];
    wasFeatured = true;
  } else if (rarity === 'legendary' && rng() < 0.45 && banner.featuredLegendaryIds.length > 0) {
    unitId = banner.featuredLegendaryIds[Math.floor(rng() * banner.featuredLegendaryIds.length)];
    wasFeatured = true;
  } else if (rarity === 'epic' && rng() < 0.4 && banner.featuredEpicIds.length > 0) {
    unitId = banner.featuredEpicIds[Math.floor(rng() * banner.featuredEpicIds.length)];
    wasFeatured = true;
  } else {
    const pool = UNITS_BY_RARITY[rarity];
    unitId = pool[Math.floor(rng() * pool.length)].id;
  }

  const nextPity = rarity === 'mythic' || rarity === 'secret' ? 0 : currentPity + 1;
  const isNew = !ownedUnitIds.has(unitId);

  return {
    result: { unitId, rarity, isNew, wasPity, wasFeatured },
    nextPity,
  };
}

export function getUnitEffectiveStats(
  unit: UnitDef,
  owned?: OwnedUnit | null
): {
  damage: number;
  range: number;
  fireRate: number;
  placeCost: number;
  cashBonusMul: number;
  levelMul: number;
  starMul: number;
  trait: TraitDef | null;
} {
  const level = owned?.level ?? 1;
  const stars = owned?.stars ?? 1;
  const trait = owned?.traitId ? TRAIT_MAP[owned.traitId] ?? null : null;

  const levelMul = 1 + (level - 1) * 0.085;
  const starMul = 1 + (stars - 1) * 0.22;

  const dmgMul = levelMul * starMul * (trait?.damageMul ?? 1);
  const rangeMul = (1 + (stars - 1) * 0.04) * (trait?.rangeMul ?? 1);
  const rateMul = (1 + Math.min(0.25, (level - 1) * 0.005)) * (trait?.fireRateMul ?? 1);
  const costMul = trait?.costMul ?? 1;

  return {
    damage: Math.round(unit.baseDamage * dmgMul),
    range: Math.round(unit.baseRange * rangeMul),
    fireRate: Number((unit.baseFireRate * rateMul).toFixed(2)),
    placeCost: Math.max(60, Math.round(unit.placeCost * costMul)),
    cashBonusMul: trait?.cashBonusMul ?? 1,
    levelMul,
    starMul,
    trait,
  };
}

export function getLevelUpCost(currentLevel: number, rarity: Rarity): number {
  const rarityMul: Record<Rarity, number> = {
    common: 0.75,
    rare: 1.0,
    epic: 1.25,
    legendary: 1.6,
    mythic: 2.0,
    secret: 2.5,
  };
  return Math.round((85 + currentLevel * 52) * rarityMul[rarity]);
}

export function getStarAscensionCost(currentStars: number): { copies: number; shards: number; coins: number } {
  return {
    copies: currentStars,
    shards: currentStars * 4,
    coins: currentStars * 450,
  };
}

export function rollTrait(rng: () => number = Math.random): TraitDef {
  const r = rng();
  let pool: TraitDef[];
  if (r < 0.025) pool = TRAITS.filter((t) => t.rarity === 'mythic');
  else if (r < 0.14) pool = TRAITS.filter((t) => t.rarity === 'legendary');
  else if (r < 0.44) pool = TRAITS.filter((t) => t.rarity === 'rare');
  else pool = TRAITS.filter((t) => t.rarity === 'common');
  return pool[Math.floor(rng() * pool.length)];
}

export function calculateDamageAfterArmor(rawDamage: number, armor: number): number {
  const reduction = Math.min(rawDamage * 0.55, Math.max(0, armor));
  return Math.max(4, Math.round(rawDamage - reduction));
}

export function calculatePowerScore(save: PlayerSave): number {
  let teamPower = 0;
  for (const id of save.teamUnitIds) {
    const def = UNIT_MAP[id];
    const owned = save.ownedUnits[id];
    if (!def || !owned) continue;
    const stats = getUnitEffectiveStats(def, owned);
    teamPower += Math.round(stats.damage * stats.fireRate * (1 + def.aoeRadius / 120));
  }
  const collectionBonus = Object.keys(save.ownedUnits).length * 45;
  return teamPower * 4 + save.bestWave * 120 + save.totalWins * 250 + collectionBonus;
}

export function createInitialPlayerSave(uid: string, displayName: string, serverId = 'me'): PlayerSave {
  const now = Date.now();
  const ownedUnits: Record<string, OwnedUnit> = {};
  for (const id of STARTER_UNIT_IDS) {
    ownedUnits[id] = {
      unitId: id,
      level: 1,
      stars: 1,
      traitId: null,
      copies: 1,
      obtainedAt: now,
    };
  }
  return {
    uid,
    displayName,
    displayNameChangedAt: 0,
    serverId,
    gems: 1600, // Generous start so players can immediately experience x10 + x1 summons!
    coins: 1200,
    rerolls: 6,
    soulShards: 12,
    pityCount: 0,
    totalSummons: 0,
    totalWins: 0,
    totalRounds: 0,
    bestWave: 0,
    teamUnitIds: [...STARTER_UNIT_IDS],
    ownedUnits,
    createdAt: now,
    updatedAt: now,
  };
}

export function getTransformationChain(unitId: string): UnitDef[] {
  let root = UNIT_MAP[unitId];
  if (!root) return [];
  while (root.transformFrom && UNIT_MAP[root.transformFrom]) {
    root = UNIT_MAP[root.transformFrom];
  }
  const chain: UnitDef[] = [root];
  let curr = root;
  while (curr.transformInto && UNIT_MAP[curr.transformInto]) {
    curr = UNIT_MAP[curr.transformInto];
    chain.push(curr);
  }
  return chain;
}

export function getRosterStats() {
  const total = UNITS.length;
  const transformedCount = UNITS.filter((u) => u.isTransformedForm).length;
  return { total, transformedCount, baseCount: total - transformedCount };
}
