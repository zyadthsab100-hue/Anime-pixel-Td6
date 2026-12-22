export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'secret';

export type GameModeId = 'story' | 'raid' | 'infinite' | 'nightmare';

export type AnimeSeriesId = 'dragon' | 'ninja' | 'pirate' | 'cursed' | 'soul' | 'demon';

export type VfxType =
  | 'beam'
  | 'spirit_bomb'
  | 'galick_wave'
  | 'rasen_shuriken'
  | 'lightning_slash'
  | 'giant_fist'
  | 'king_slash'
  | 'hollow_purple'
  | 'malevolent_slash'
  | 'getsuga'
  | 'water_wheel'
  | 'sun_slash'
  | 'black_flash'
  | 'dragon_aura';

export type SpriteArchetype = 'saiyan' | 'ninja' | 'pirate' | 'swordsman' | 'sorcerer' | 'demon_slayer';

export type TargetPriority = 'first' | 'strong' | 'close';

export interface PixelPalette {
  hair: string;
  hairHighlight: string;
  skin: string;
  outfit: string;
  outfitAccent: string;
  belt: string;
  energy: string;
  aura?: string;
  cape?: string;
  eyes: string;
  weapon?: string;
  spikyHair?: boolean;
  longHair?: boolean;
  hat?: 'straw' | 'headband' | 'blindfold' | 'mask' | 'horns';
  halo?: boolean;
}

export interface InMatchUpgradeTier {
  level: number;
  nameAr: string;
  cost: number;
  damageAdd: number;
  rangeAdd: number;
  fireRateMul: number;
  aoeRadiusAdd: number;
}

export interface UnitDef {
  id: string;
  nameAr: string;
  nameEn: string;
  formTitleAr: string;
  baseGroupId: string;
  series: AnimeSeriesId;
  seriesNameAr: string;
  arcNameAr: string;
  rarity: Rarity;
  archetype: SpriteArchetype;
  vfxType: VfxType;
  vfxLabelAr: string;
  placeCost: number;
  baseDamage: number;
  baseRange: number;
  baseFireRate: number; // shots per second
  aoeRadius: number;
  slowFactor?: number;
  burnDps?: number;
  palette: PixelPalette;
  transformFrom?: string;
  transformInto?: string;
  transformCost?: { coins: number; shards: number };
  isTransformedForm: boolean;
  upgradeTiers: InMatchUpgradeTier[];
}

export interface TraitDef {
  id: string;
  nameAr: string;
  rarity: 'common' | 'rare' | 'legendary' | 'mythic';
  color: string;
  damageMul: number;
  rangeMul: number;
  fireRateMul: number;
  costMul: number;
  cashBonusMul: number;
  descAr: string;
}

export interface OwnedUnit {
  unitId: string;
  level: number;
  stars: number; // 1..5 ascension
  traitId: string | null;
  copies: number;
  obtainedAt: number;
}

export interface EnemyArchetype {
  id: string;
  nameAr: string;
  hp: number;
  speed: number; // tiles per second
  reward: number;
  damageToBase: number;
  armor: number; // flat reduction or fraction
  isBoss?: boolean;
  regenPerSec?: number;
  size: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  eyeColor: string;
  style: 'grunt' | 'runner' | 'armored' | 'cursed' | 'boss_emperor' | 'boss_demon' | 'boss_sage' | 'boss_shadow';
}

export interface WaveEntry {
  enemyId: string;
  count: number;
  interval: number;
  delay: number;
}

export interface WaveDef {
  waveNumber: number;
  titleAr?: string;
  entries: WaveEntry[];
  clearBonus: number;
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface GameModeDef {
  id: GameModeId;
  nameAr: string;
  subtitleAr: string;
  difficultyAr: string;
  difficultyRank: number; // 1..4
  accentColor: string;
  startingCash: number;
  startingLives: number;
  totalWaves: number; // 0 = infinite
  rewardGems: number;
  rewardCoins: number;
  rewardShards: number;
  biome: 'emerald_dojo' | 'crimson_shibuya' | 'astral_plains' | 'volcanic_gate';
  path: GridPoint[];
  bossIds: string[];
  hpScale: number;
  speedScale: number;
}

export interface BannerState {
  windowId: number;
  startedAt: number;
  endsAt: number;
  remainingMs: number;
  featuredSecretId: string;
  featuredMythicIds: string[];
  featuredLegendaryIds: string[];
  featuredEpicIds: string[];
  bannerNameAr: string;
}

export interface SummonResult {
  unitId: string;
  rarity: Rarity;
  isNew: boolean;
  wasPity: boolean;
  wasFeatured: boolean;
}

export interface ServerChannel {
  id: string;
  nameAr: string;
  regionAr: string;
  flag: string;
  capacity: number;
  onlineCount: number;
  pingMs: number;
}

export interface ChatMessage {
  id: string;
  serverId: string;
  sender: string;
  text: string;
  kind: 'chat' | 'summon' | 'system';
  rarity?: Rarity;
  unitName?: string;
  timestamp: number;
}

export interface LeaderboardRecord {
  uid: string;
  displayName: string;
  serverId: string;
  modeId: GameModeId;
  bestWave: number;
  totalWins: number;
  totalRounds?: number;
  ownedCount?: number;
  powerScore: number;
  leadUnitId: string;
  updatedAt?: number;
}

export interface RoundRecord {
  id: string;
  uid: string;
  modeId: GameModeId;
  waveReached: number;
  victory: boolean;
  gemsEarned: number;
  coinsEarned: number;
  shardsEarned: number;
  rerollsEarned: number;
  kills: number;
  durationSec: number;
  playedAt: number;
}

export interface PlayerSave {
  uid: string;
  displayName: string;
  displayNameChangedAt?: number;
  serverId: string;
  gems: number;
  coins: number;
  rerolls: number;
  soulShards: number;
  pityCount: number;
  totalSummons: number;
  totalWins: number;
  totalRounds?: number;
  bestWave: number;
  teamUnitIds: string[];
  ownedUnits: Record<string, OwnedUnit>;
  createdAt: number;
  updatedAt: number;
}

export interface PlacedUnitSnapshot {
  id: string;
  unitId: string;
  tileX: number;
  tileY: number;
  upgradeLevel: number;
  damage: number;
  range: number;
  fireRate: number;
  kills: number;
  priority: TargetPriority;
  sellValue: number;
  nextUpgradeCost: number | null;
  nextUpgradeNameAr: string | null;
}

export interface ActiveBossSnapshot {
  nameAr: string;
  hp: number;
  maxHp: number;
  enemyId: string;
}

export interface BattleSnapshot {
  phase: 'playing' | 'paused' | 'victory' | 'defeat';
  modeId: GameModeId;
  wave: number;
  totalWaves: number;
  cash: number;
  lives: number;
  maxLives: number;
  enemiesRemaining: number;
  kills: number;
  speed: 1 | 2;
  autoWave: boolean;
  waveCooldown: number;
  waveActive: boolean;
  selectedDeckUnitId: string | null;
  selectedPlaced: PlacedUnitSnapshot | null;
  placedCount: number;
  maxPlaced: number;
  boss: ActiveBossSnapshot | null;
  elapsedSec: number;
  damageTaken: number;
  rewardSummary?: {
    gems: number;
    coins: number;
    shards: number;
    rerolls: number;
  };
}

export type AppScreen = 'title' | 'modes' | 'summon' | 'units' | 'index' | 'servers' | 'settings' | 'battle';
