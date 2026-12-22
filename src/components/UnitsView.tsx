import React, { useMemo, useState } from 'react';
import { ArrowUpCircle, Check, Dices, Sparkles, Star, Zap } from 'lucide-react';
import { ANIME_SERIES_META, RARITY_META, TRAIT_MAP, UNIT_MAP, UNITS } from '../game/roster';
import {
  MAX_TEAM_SIZE,
  MAX_UNIT_LEVEL,
  MAX_UNIT_STARS,
  getLevelUpCost,
  getStarAscensionCost,
  getTransformationChain,
  getUnitEffectiveStats,
} from '../game/rules';
import { AnimeSeriesId, OwnedUnit, PlayerSave, Rarity } from '../game/types';
import { PixelAvatar } from './PixelAvatar';
import { useLanguage } from '../i18n';

interface UnitsViewProps {
  save: PlayerSave;
  indexMode?: boolean;
  onToggleEquip: (unitId: string) => void;
  onLevelUp: (unitId: string) => void;
  onAscendStar: (unitId: string) => void;
  onRerollTrait: (unitId: string) => void;
  onTransformUnit: (unitId: string) => void;
}

export const UnitsView: React.FC<UnitsViewProps> = ({
  save,
  indexMode = false,
  onToggleEquip,
  onLevelUp,
  onAscendStar,
  onRerollTrait,
  onTransformUnit,
}) => {
  const { t } = useLanguage();
  const [seriesFilter, setSeriesFilter] = useState<'all' | AnimeSeriesId>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [selectedId, setSelectedId] = useState<string>(save.teamUnitIds[0] || 'goku_base');

  const filteredUnits = useMemo(() => {
    return UNITS.filter((u) => {
      if (!indexMode && !save.ownedUnits[u.id]) return false;
      if (seriesFilter !== 'all' && u.series !== seriesFilter) return false;
      if (rarityFilter !== 'all' && u.rarity !== rarityFilter) return false;
      return true;
    });
  }, [indexMode, save.ownedUnits, seriesFilter, rarityFilter]);

  const activeUnit = UNIT_MAP[selectedId] || filteredUnits[0] || UNITS[0];
  const activeOwned: OwnedUnit | null = activeUnit ? save.ownedUnits[activeUnit.id] ?? null : null;
  const activeStats = activeUnit ? getUnitEffectiveStats(activeUnit, activeOwned) : null;
  const activeEquipped = activeUnit ? save.teamUnitIds.includes(activeUnit.id) : false;
  const activeChain = activeUnit ? getTransformationChain(activeUnit.id) : [];

  const levelCost = activeUnit && activeOwned ? getLevelUpCost(activeOwned.level, activeUnit.rarity) : 0;
  const starCost = activeOwned ? getStarAscensionCost(activeOwned.stars) : null;
  const nextTransformUnit = activeUnit?.transformInto ? UNIT_MAP[activeUnit.transformInto] : null;
  const canTransform =
    !!activeOwned &&
    !!activeUnit?.transformInto &&
    !!activeUnit.transformCost &&
    !save.ownedUnits[activeUnit.transformInto] &&
    save.coins >= activeUnit.transformCost.coins &&
    save.soulShards >= activeUnit.transformCost.shards;

  const ownedCount = Object.keys(save.ownedUnits).length;

  return (
    <div className="space-y-5">
      {/* Header + Filters */}
      <div className="anime-frame p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white">
            {t(indexMode ? 'دليل الأنمي والأركات والتحولات' : 'الشخصيات والترقيات المتقدمة')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {t(indexMode
              ? `مفتوح ${ownedCount} من أصل ${UNITS.length} شخصية — كل تحول محسوب كشخصية مستقلة بالكامل.`
              : `اختر حتى ${MAX_TEAM_SIZE} أبطال لفريقك · طوّر المستوى، النجوم، السمات، أو افتح التحول المستقل.`)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t('تصفية حسب الأنمي')}
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value as 'all' | AnimeSeriesId)}
            className="bg-[#0e1528] border-2 border-[#2c3b62] text-white text-xs font-bold px-3 py-2 cursor-pointer"
          >
            <option value="all">{t('كل الأنميات')}</option>
            {(Object.keys(ANIME_SERIES_META) as AnimeSeriesId[]).map((id) => (
              <option key={id} value={id}>
                {t(ANIME_SERIES_META[id].nameAr)}
              </option>
            ))}
          </select>

          <select
            aria-label={t('تصفية حسب الندرة')}
            value={rarityFilter}
            onChange={(e) => setRarityFilter(e.target.value as 'all' | Rarity)}
            className="bg-[#0e1528] border-2 border-[#2c3b62] text-white text-xs font-bold px-3 py-2 cursor-pointer"
          >
            <option value="all">{t('كل الندرات')}</option>
            {(['secret', 'mythic', 'legendary', 'epic', 'rare', 'common'] as Rarity[]).map((r) => (
              <option key={r} value={r}>
                {t(RARITY_META[r].labelAr)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Grid + Upgrade Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Units Grid */}
        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filteredUnits.length === 0 ? (
            <div className="col-span-full anime-frame p-10 text-center text-slate-300 font-bold">
              {t('لا توجد شخصيات مطابقة للتصفية الحالية. جرّب منطقة الاستدعاء للحصول على شخصيات جديدة!')}
            </div>
          ) : (
            filteredUnits.map((unit) => {
              const owned = save.ownedUnits[unit.id];
              const meta = RARITY_META[unit.rarity];
              const isSelected = activeUnit?.id === unit.id;
              const isEquipped = save.teamUnitIds.includes(unit.id);
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => setSelectedId(unit.id)}
                  className={`relative p-3 border-2 text-center flex flex-col items-center cursor-pointer transition-transform ${
                    isSelected ? 'ring-2 ring-[#38bdf8] scale-[1.02]' : 'hover:border-[#4c669e]'
                  } ${!owned && indexMode ? 'opacity-55 grayscale-[0.45]' : ''}`}
                  style={{ backgroundColor: meta.bg, borderColor: isSelected ? '#38bdf8' : meta.border }}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-bold">
                    <span style={{ color: meta.color }}>{t(meta.labelAr)}</span>
                    {isEquipped && <span className="text-[#10b981]">{t('مُجهَّز')}</span>}
                  </div>
                  <div className="my-1.5">
                    <PixelAvatar unitId={unit.id} size={56} animate={isSelected} />
                  </div>
                  <div className="text-xs font-black text-white leading-tight line-clamp-1">
                    {t(unit.nameAr)}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate w-full mt-0.5">
                    {t(unit.arcNameAr)}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[#fde68a] mt-1">
                    {owned ? `Lv.${owned.level} · ★${owned.stars}` : t('غير مملوكة')}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Unit Upgrade & Transformation Panel */}
        {activeUnit && activeStats && (
          <aside className="xl:col-span-5 anime-frame p-5 space-y-5 xl:sticky xl:top-20">
            <div className="flex items-start gap-4">
              <div
                className="p-2 border-2 shrink-0"
                style={{
                  backgroundColor: RARITY_META[activeUnit.rarity].bg,
                  borderColor: RARITY_META[activeUnit.rarity].border,
                }}
              >
                <PixelAvatar unitId={activeUnit.id} size={78} animate />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span style={{ color: RARITY_META[activeUnit.rarity].color }}>
                    {t(RARITY_META[activeUnit.rarity].labelAr)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: ANIME_SERIES_META[activeUnit.series].color }}>
                    {t(activeUnit.seriesNameAr)}
                  </span>
                </div>
                <h3 className="text-xl font-black text-white mt-0.5">{t(activeUnit.nameAr)}</h3>
                <div className="text-xs text-slate-300">{t(activeUnit.formTitleAr)} · {t(activeUnit.arcNameAr)}</div>
                <div className="text-xs text-[#38bdf8] font-bold mt-1">
                  {t('التأثير:')} {t(activeUnit.vfxLabelAr)}
                </div>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-4 gap-2 bg-[#0d1428] border border-[#243254] p-3 text-center tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">{t('الضرر')}</div>
                <div className="font-mono font-bold text-white text-sm">{activeStats.damage}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">{t('المدى')}</div>
                <div className="font-mono font-bold text-white text-sm">{activeStats.range}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">{t('السرعة')}</div>
                <div className="font-mono font-bold text-white text-sm" dir="ltr">{activeStats.fireRate}/s</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">{t('التكلفة')}</div>
                <div className="font-mono font-bold text-[#f5b935] text-sm" dir="ltr">¥{activeStats.placeCost}</div>
              </div>
            </div>

            {/* Active Trait */}
            {activeOwned && (
              <div className="flex items-center justify-between bg-[#0e1528] border border-[#243254] px-3 py-2.5 text-xs">
                <div>
                  <span className="text-slate-400">{t('السمة الحالية: ')}</span>
                  {activeOwned.traitId && TRAIT_MAP[activeOwned.traitId] ? (
                    <span className="font-black" style={{ color: TRAIT_MAP[activeOwned.traitId].color }}>
                      {t(TRAIT_MAP[activeOwned.traitId].nameAr)} ({t(TRAIT_MAP[activeOwned.traitId].descAr)})
                    </span>
                  ) : (
                    <span className="text-slate-300 font-bold">{t('بدون سمة')}</span>
                  )}
                </div>
                <span className="font-mono tabular-nums text-slate-300">{t('نسخ:')} {activeOwned.copies}</span>
              </div>
            )}

            {/* Transformation Chain (each transformation is a separate unit!) */}
            {activeChain.length > 1 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#f5b935]" />
                  <span>{t('سلسلة التحولات (كل تحول شخصية مستقلة)')}</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {activeChain.map((form, i) => {
                    const ownedForm = !!save.ownedUnits[form.id];
                    const isCurr = form.id === activeUnit.id;
                    return (
                      <React.Fragment key={form.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(form.id)}
                          className={`p-1.5 border shrink-0 flex flex-col items-center cursor-pointer min-w-[66px] ${
                            isCurr
                              ? 'border-[#38bdf8] bg-[#172848]'
                              : ownedForm
                                ? 'border-[#2f416e] bg-[#0f172b]'
                                : 'border-[#243254] bg-[#0a0f1f] opacity-55'
                          }`}
                        >
                          <PixelAvatar unitId={form.id} size={36} />
                          <span className="text-[9px] text-white font-bold truncate max-w-[62px] mt-0.5">
                            {t(form.arcNameAr.replace('أرك ', ''))}
                          </span>
                        </button>
                        {i < activeChain.length - 1 && (
                          <span className="text-[#f5b935] text-xs font-black shrink-0">←</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Upgrade Actions */}
            {activeOwned ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onToggleEquip(activeUnit.id)}
                  className={`anime-btn w-full py-2.5 font-black text-sm border-2 cursor-pointer flex items-center justify-center gap-2 ${
                    activeEquipped
                      ? 'bg-[#10b981] text-[#052e16] border-[#6ee7b7]'
                      : 'bg-[#1a2749] text-white border-[#38bdf8]'
                  }`}
                >
                  {activeEquipped ? <Check className="w-4 h-4" /> : null}
                  <span>{t(activeEquipped ? 'مُجهَّز في الفريق (إزالة)' : 'إضافة إلى فريق القتال')}</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={activeOwned.level >= MAX_UNIT_LEVEL || save.coins < levelCost}
                    onClick={() => onLevelUp(activeUnit.id)}
                    className="anime-btn bg-[#1f2c4f] border-2 border-[#f5b935] text-white py-2.5 px-3 text-xs font-black cursor-pointer disabled:opacity-40 flex flex-col items-center gap-0.5"
                  >
                    <span className="inline-flex items-center gap-1">
                      <ArrowUpCircle className="w-3.5 h-3.5 text-[#f5b935]" />
                      {t('ترقية مستوى')} ({activeOwned.level}→{Math.min(MAX_UNIT_LEVEL, activeOwned.level + 1)})
                    </span>
                    <span className="font-mono tabular-nums text-[#fde68a]">
                      {activeOwned.level >= MAX_UNIT_LEVEL ? t('أقصى مستوى') : `${levelCost} ${t('عملة')}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={save.rerolls < 1}
                    onClick={() => onRerollTrait(activeUnit.id)}
                    className="anime-btn bg-[#1f2c4f] border-2 border-[#c084fc] text-white py-2.5 px-3 text-xs font-black cursor-pointer disabled:opacity-40 flex flex-col items-center gap-0.5"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Dices className="w-3.5 h-3.5 text-[#c084fc]" />
                      {t('تدوير السمة (Reroll)')}
                    </span>
                    <span className="font-mono tabular-nums text-[#e9d5ff]">
                      {t('المتاح:')} {save.rerolls}
                    </span>
                  </button>
                </div>

                {starCost && (
                  <button
                    type="button"
                    disabled={
                      activeOwned.stars >= MAX_UNIT_STARS ||
                      activeOwned.copies < starCost.copies + 1 ||
                      save.soulShards < starCost.shards ||
                      save.coins < starCost.coins
                    }
                    onClick={() => onAscendStar(activeUnit.id)}
                    className="anime-btn w-full bg-[#1b2742] border-2 border-[#38bdf8] text-white py-2 px-3 text-xs font-bold cursor-pointer disabled:opacity-40 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-[#facc15]" />
                      {t('رفع النجوم')} (★{activeOwned.stars}→★{Math.min(MAX_UNIT_STARS, activeOwned.stars + 1)})
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {activeOwned.stars >= MAX_UNIT_STARS
                        ? t('مكتمل')
                        : `${starCost.coins} ${t('عملة')} · ${starCost.shards} ${t('شظية')} · ${starCost.copies} ${t('نسخة إضافية')}`}
                    </span>
                  </button>
                )}

                {nextTransformUnit && activeUnit.transformCost && (
                  <button
                    type="button"
                    disabled={!canTransform}
                    onClick={() => onTransformUnit(activeUnit.id)}
                    className="anime-btn w-full bg-[#f5b935] border-2 border-[#fef08a] text-[#090d1a] py-2.5 px-3 text-xs font-black cursor-pointer disabled:opacity-40 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      {t('فتح التحول كشخصية مستقلة:')} {t(nextTransformUnit.nameAr)}
                    </span>
                    <span className="font-mono tabular-nums">
                      {save.ownedUnits[nextTransformUnit.id]
                        ? t('مفتوح')
                        : `${activeUnit.transformCost.coins} ${t('عملة')} · ${activeUnit.transformCost.shards} ${t('شظية')}`}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-[#0e1528] border border-[#243254] p-4 text-center text-xs text-slate-300 font-bold">
                {t('هذه الشخصية غير مملوكة بعد — يمكنك الحصول عليها عبر منطقة الاستدعاء أو بفتح تحول الشخصية السابقة.')}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
