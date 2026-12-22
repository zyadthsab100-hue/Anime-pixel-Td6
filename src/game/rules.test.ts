import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANNER_WINDOW_MS,
  NAME_CHANGE_COOLDOWN_MS,
  PITY_MYTHIC_THRESHOLD,
  calculateDamageAfterArmor,
  computeBannerForTimestamp,
  createInitialPlayerSave,
  formatCountdownMs,
  getNameChangeCooldownRemaining,
  getTransformationChain,
  getUnitEffectiveStats,
  rollSingleSummon,
} from './rules';
import { RARITY_META, UNIT_MAP, UNITS, UNITS_BY_RARITY } from './roster';
import { GAME_MODES, buildWaveForMode, buildPathTileSet } from './modes';

test('banner rotation stays identical within the same 5-minute window and rotates after 5 minutes', () => {
  const t0 = 1_700_000_000_000;
  const windowStart = Math.floor(t0 / BANNER_WINDOW_MS) * BANNER_WINDOW_MS;
  const b1 = computeBannerForTimestamp(windowStart + 5_000);
  const b2 = computeBannerForTimestamp(windowStart + 240_000);
  const bNext = computeBannerForTimestamp(windowStart + BANNER_WINDOW_MS + 1_000);

  assert.equal(b1.windowId, b2.windowId);
  assert.equal(b1.featuredSecretId, b2.featuredSecretId);
  assert.deepEqual(b1.featuredMythicIds, b2.featuredMythicIds);
  assert.equal(bNext.windowId, b1.windowId + 1);
  assert.ok(b2.remainingMs < b1.remainingMs);
  assert.equal(formatCountdownMs(65_000), '01:05');
});

test('every transformation is registered as its own standalone unit with valid links', () => {
  const ids = new Set(UNITS.map((u) => u.id));
  assert.equal(ids.size, UNITS.length, 'Unit IDs must be unique');
  assert.ok(UNITS.length >= 50, `Roster must be expanded to 50+ characters, got ${UNITS.length}`);
  const transformed = UNITS.filter((u) => u.isTransformedForm);
  assert.ok(transformed.length >= 18, 'Roster must contain many separate transformed units');

  for (const unit of UNITS) {
    if (unit.transformInto) {
      assert.ok(UNIT_MAP[unit.transformInto], `Missing transformInto target ${unit.transformInto}`);
    }
    if (unit.transformFrom) {
      assert.ok(UNIT_MAP[unit.transformFrom], `Missing transformFrom source ${unit.transformFrom}`);
    }
  }

  const gokuChain = getTransformationChain('goku_ssj');
  assert.deepEqual(gokuChain.map((u) => u.id), ['goku_base', 'goku_ssj', 'goku_ssj3', 'goku_ui']);
  const gohanChain = getTransformationChain('gohan_ssj2');
  assert.deepEqual(gohanChain.map((u) => u.id), ['gohan_base', 'gohan_ssj2', 'gohan_beast']);
  const zenitsuChain = getTransformationChain('zenitsu_godspeed');
  assert.deepEqual(zenitsuChain.map((u) => u.id), ['zenitsu_thunder', 'zenitsu_godspeed']);
});

test('summon pool includes common units with harder high-rarity drop rates summing to 100%', () => {
  assert.ok(UNITS_BY_RARITY.common.length >= 6, 'At least 6 Common units must exist');
  const sum = Object.values(RARITY_META).reduce((acc, m) => acc + m.rate, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-6, `Rates must sum to 1.0, got ${sum}`);
  assert.ok(RARITY_META.common.rate >= 0.6, 'Common rate should be majority');
  assert.ok(RARITY_META.secret.rate <= 0.001, 'Secret rate should be hard to obtain');
  assert.equal(PITY_MYTHIC_THRESHOLD, 100);

  const banner = computeBannerForTimestamp(1_700_000_000_000);
  const owned = new Set<string>(['goku_base']);
  // High roll (0.95) must drop a common unit
  const commonOut = rollSingleSummon(banner, 0, owned, () => 0.95);
  assert.equal(commonOut.result.rarity, 'common');
  assert.equal(commonOut.nextPity, 1);
});

test('summon pity guarantees mythic or secret and resets pity counter', () => {
  const banner = computeBannerForTimestamp(1_700_000_000_000);
  const owned = new Set<string>(['goku_base']);
  const { result, nextPity } = rollSingleSummon(banner, PITY_MYTHIC_THRESHOLD - 1, owned, () => 0.5);
  assert.ok(result.rarity === 'mythic' || result.rarity === 'secret');
  assert.equal(result.wasPity, true);
  assert.equal(nextPity, 0);
});

test('each game mode has distinct bosses and valid path tiles', () => {
  const bossSets = GAME_MODES.map((m) => m.bossIds.join(','));
  assert.equal(new Set(bossSets).size, GAME_MODES.length, 'Every mode must have distinct bosses');

  for (const mode of GAME_MODES) {
    const tiles = buildPathTileSet(mode.path);
    assert.ok(tiles.size >= 15, `Mode ${mode.id} path should have enough tiles`);
    const w5 = buildWaveForMode(mode.id, 5);
    assert.ok(w5.entries.length > 0);
  }
  const storyW10 = buildWaveForMode('story', 10);
  assert.ok(storyW10.entries.some((e) => e.enemyId === 'boss_kaido'));
  const raidW8 = buildWaveForMode('raid', 8);
  assert.ok(raidW8.entries.some((e) => e.enemyId === 'boss_aizen'));
});

test('upgrade levels, stars, and traits scale effective stats properly', () => {
  const unit = UNIT_MAP.goku_ssj;
  const base = getUnitEffectiveStats(unit, null);
  const boosted = getUnitEffectiveStats(unit, {
    unitId: unit.id,
    level: 10,
    stars: 3,
    traitId: 'monarch',
    copies: 1,
    obtainedAt: 0,
  });
  assert.ok(boosted.damage > base.damage * 3);
  assert.ok(boosted.range > base.range);
  assert.ok(boosted.fireRate > base.fireRate);
  assert.ok(boosted.placeCost < base.placeCost);
});

test('armor reduces damage safely without going below minimum floor', () => {
  assert.equal(calculateDamageAfterArmor(100, 20), 80);
  assert.equal(calculateDamageAfterArmor(10, 50), 5);
  const save = createInitialPlayerSave('u1', 'PlayerOne', 'me');
  assert.equal(save.teamUnitIds.length, 3);
  assert.ok(save.gems >= 1000);
  assert.equal(save.displayNameChangedAt, 0);
});

test('player name changes have a seven-day cooldown with an inclusive expiry boundary', () => {
  const changedAt = 1_700_000_000_000;

  assert.equal(getNameChangeCooldownRemaining(0, changedAt), 0);
  assert.equal(getNameChangeCooldownRemaining(changedAt, changedAt), NAME_CHANGE_COOLDOWN_MS);
  assert.equal(
    getNameChangeCooldownRemaining(changedAt, changedAt + NAME_CHANGE_COOLDOWN_MS - 1),
    1
  );
  assert.equal(getNameChangeCooldownRemaining(changedAt, changedAt + NAME_CHANGE_COOLDOWN_MS), 0);
  assert.equal(getNameChangeCooldownRemaining(Number.NaN, changedAt), 0);
});
