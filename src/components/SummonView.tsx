import React, { useState } from 'react';
import { Clock, Gem, Sparkles, Star, X } from 'lucide-react';
import { RARITY_META, UNIT_MAP, UNITS_BY_RARITY } from '../game/roster';
import {
  PITY_MYTHIC_THRESHOLD,
  SUMMON_COST_X1,
  SUMMON_COST_X10,
  formatCountdownMs,
} from '../game/rules';
import { BannerState, Rarity, SummonResult } from '../game/types';
import { PixelAvatar } from './PixelAvatar';
import { useLanguage } from '../i18n';

const RATE_ORDER: Rarity[] = ['secret', 'mythic', 'legendary', 'epic', 'rare', 'common'];

function formatRatePct(rate: number): string {
  const pct = rate * 100;
  if (pct < 0.1) return `${pct.toFixed(2)}%`;
  if (pct < 1) return `${pct.toFixed(2)}%`;
  if (Number.isInteger(Number(pct.toFixed(1)))) return `${Math.round(pct)}%`;
  return `${pct.toFixed(1)}%`;
}

interface SummonViewProps {
  banner: BannerState;
  remainingMs: number;
  gems: number;
  pityCount: number;
  ownedUnitIds: Set<string>;
  isSummoning: boolean;
  onSummon: (count: 1 | 10) => Promise<SummonResult[] | null>;
}

export const SummonView: React.FC<SummonViewProps> = ({
  banner,
  remainingMs,
  gems,
  pityCount,
  ownedUnitIds,
  isSummoning,
  onSummon,
}) => {
  const { t } = useLanguage();
  const [results, setResults] = useState<SummonResult[] | null>(null);

  const featuredUnits = [
    banner.featuredSecretId,
    ...banner.featuredMythicIds,
    ...banner.featuredLegendaryIds,
    ...banner.featuredEpicIds,
  ]
    .map((id) => UNIT_MAP[id])
    .filter(Boolean);

  const commonPool = UNITS_BY_RARITY.common;

  const handleRoll = async (count: 1 | 10) => {
    const pulled = await onSummon(count);
    if (pulled && pulled.length > 0) {
      setResults(pulled);
    }
  };

  const pityPct = Math.min(100, (pityCount / PITY_MYTHIC_THRESHOLD) * 100);

  return (
    <div className="space-y-4">
      {/* Main Summon Altar Stage */}
      <div className="relative overflow-hidden border-2 border-[#f5b935]/80 bg-[#0d1428] min-h-[340px]">
        <img
          src="/src/assets/images/summon_pixel_altar_1797855520513.jpg"
          alt={t('مذبح الاستدعاء بنمط بيكسل')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pixelated opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090e1c] via-[#090e1c]/60 to-[#090e1c]/75" />

        <div className="relative z-10 p-4 sm:p-5 flex flex-col gap-4">
          {/* Header with Live 5-Minute Countdown */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#fde68a]">
                <span>{t('منطقة Summon Unit')}</span>
                <span aria-hidden="true">·</span>
                <span>{t('يتغير البانر كل 5 دقائق')}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white mt-0.5">{banner.bannerNameAr}</h2>
            </div>

            <div className="bg-[#090e1c]/92 border-2 border-[#f5b935] px-4 py-1.5 text-center self-start sm:self-auto">
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#fde68a]">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('التغيير القادم خلال')}</span>
              </div>
              <div className="font-pixel text-xl sm:text-2xl text-white tabular-nums tracking-wider mt-0.5" dir="ltr">
                {formatCountdownMs(remainingMs)}
              </div>
            </div>
          </div>

          {/* ALWAYS-VISIBLE Drop-Rate Table for ALL 6 Rarities */}
          <div className="bg-[#070c18]/92 border border-[#38bdf8]/45 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-bold text-slate-300">
              <span>{t('نسب الحصول في البانر (الندرات العالية صعبة الحصول)')}</span>
              <span className="text-[#fde68a]">{t('ضمان ميثيك/سيكرت كل')} {PITY_MYTHIC_THRESHOLD} {t('سحبة')}</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              {RATE_ORDER.map((r) => {
                const meta = RARITY_META[r];
                return (
                  <div
                    key={r}
                    className="py-1.5 px-1 border"
                    style={{ backgroundColor: `${meta.bg}ee`, borderColor: meta.border }}
                  >
                    <div className="text-[11px] font-black leading-none" style={{ color: meta.color }}>
                      {t(meta.labelAr)}
                    </div>
                    <div className="font-mono tabular-nums text-white font-black text-xs sm:text-sm mt-1" dir="ltr">
                      {formatRatePct(meta.rate)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Featured Rotating Units Showcase */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {featuredUnits.map((unit) => {
              const meta = RARITY_META[unit.rarity];
              const isOwned = ownedUnitIds.has(unit.id);
              return (
                <div
                  key={unit.id}
                  className="p-2 flex flex-col items-center text-center border-2"
                  style={{ backgroundColor: `${meta.bg}e8`, borderColor: meta.border }}
                >
                  <div className="text-[10px] font-black truncate w-full" style={{ color: meta.color }}>
                    {t(meta.labelAr)} · <span dir="ltr">{formatRatePct(meta.rate)}</span>
                  </div>
                  <div className="my-1">
                    <PixelAvatar unitId={unit.id} size={52} animate={unit.rarity === 'secret' || unit.rarity === 'mythic'} />
                  </div>
                  <div className="text-xs font-extrabold text-white leading-tight line-clamp-1">
                    {t(unit.nameAr)}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate w-full mt-0.5">
                    {t(unit.arcNameAr)}
                  </div>
                  <div className="text-[10px] mt-0.5 font-bold text-slate-300">
                    {isOwned ? t('مملوكة') : unit.isTransformedForm ? t('تحول مستقل') : t('أساسية')}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Common Units Pool Strip */}
          <div className="bg-[#090e1c]/88 border border-[#64748b]/60 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-[11px] font-bold text-slate-300 shrink-0">
              <span className="text-[#94a3b8] font-black">{t('شخصيات عادية')} ({commonPool.length})</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{t('نسبة الظهور')} <span dir="ltr" className="font-mono text-white">{formatRatePct(RARITY_META.common.rate)}</span></span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {commonPool.map((unit) => (
                <div
                  key={unit.id}
                  className="flex items-center gap-1.5 bg-[#161f2e] border border-[#475569] px-2 py-1 shrink-0"
                  title={`${t(unit.nameAr)} — ${t(unit.seriesNameAr)}`}
                >
                  <PixelAvatar unitId={unit.id} size={24} />
                  <span className="text-[10px] font-bold text-slate-200 whitespace-nowrap">{t(unit.nameAr)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Pity Bar + Roll Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-white/15">
            <div className="flex-1 max-w-md space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-200 inline-flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-[#f5b935]" />
                  {t('ضمان الميثيك / السيكرت (Hard Pity)')}
                </span>
                <span className="font-mono tabular-nums text-[#f5b935]" dir="ltr">
                  {pityCount}/{PITY_MYTHIC_THRESHOLD}
                </span>
              </div>
              <div className="h-2.5 bg-[#090e1c] border border-[#2c3b62] overflow-hidden">
                <div
                  className="h-full bg-[#f5b935] transition-transform duration-300 origin-right"
                  style={{ width: `${pityPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-300 flex items-center gap-2">
                <span>{t('رصيد الجواهر:')}</span>
                <span className="font-mono tabular-nums text-[#38bdf8] font-bold">{gems}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isSummoning || gems < SUMMON_COST_X1}
                onClick={() => handleRoll(1)}
                className="anime-btn flex items-center gap-2 bg-[#1a2749] border-2 border-[#38bdf8] text-white font-black px-6 py-3 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-[#38bdf8]" />
                <span>{t('استدعاء ×1')}</span>
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#38bdf8]">
                  <Gem className="w-3.5 h-3.5" />
                  {SUMMON_COST_X1}
                </span>
              </button>

              <button
                type="button"
                disabled={isSummoning || gems < SUMMON_COST_X10}
                onClick={() => handleRoll(10)}
                className="anime-btn flex items-center gap-2 bg-[#f5b935] border-2 border-[#fef08a] text-[#090d1a] font-black px-7 py-3 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t('استدعاء ×10')}</span>
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums">
                  <Gem className="w-3.5 h-3.5" />
                  {SUMMON_COST_X10}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summon Results Modal */}
      {results && (
        <div className="fixed inset-0 z-50 bg-[#050812]/88 flex items-center justify-center p-4">
          <div className="anime-frame-gold max-w-4xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black text-white">{t('نتائج الاستدعاء')} ({results.length})</h3>
                <p className="text-xs text-slate-300">{t('كل تحول يُحسب شخصية مستقلة وتُضاف فوراً إلى مخزونك')}</p>
              </div>
              <button
                type="button"
                onClick={() => setResults(null)}
                className="anime-btn p-2 bg-[#1a2440] border border-[#2c3b62] text-white cursor-pointer"
                aria-label={t('إغلاق النتائج')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`grid gap-3 ${results.length === 1 ? 'grid-cols-1 max-w-xs mx-auto' : 'grid-cols-2 sm:grid-cols-5'}`}>
              {results.map((r, idx) => {
                const unit = UNIT_MAP[r.unitId];
                const meta = RARITY_META[r.rarity];
                if (!unit) return null;
                return (
                  <div
                    key={`${r.unitId}_${idx}`}
                    className="animate-summon p-3 border-2 flex flex-col items-center text-center"
                    style={{
                      backgroundColor: meta.bg,
                      borderColor: meta.border,
                      animationDelay: `${idx * 45}ms`,
                    }}
                  >
                    <div className="text-[11px] font-black" style={{ color: meta.color }}>
                      {t(meta.labelAr)}
                      {r.wasPity ? ` · ${t('ضمان')}` : ''}
                    </div>
                    <div className="my-2">
                      <PixelAvatar unitId={unit.id} size={results.length === 1 ? 92 : 62} animate />
                    </div>
                    <div className="text-xs font-black text-white">{t(unit.nameAr)}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">{t(unit.arcNameAr)}</div>
                    <div className="text-[11px] font-bold mt-1 text-[#fde68a]">
                      {t(r.isNew ? 'شخصية جديدة!' : 'نسخة إضافية (+1)')}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={isSummoning || gems < SUMMON_COST_X10}
                onClick={() => handleRoll(10)}
                className="anime-btn bg-[#f5b935] text-[#090d1a] font-black px-6 py-2.5 border-2 border-[#fef08a] cursor-pointer disabled:opacity-40"
              >
                {t('استدعاء ×10 مجدداً')}
              </button>
              <button
                type="button"
                onClick={() => setResults(null)}
                className="anime-btn bg-[#1e2947] text-white font-bold px-6 py-2.5 border-2 border-[#3b4f82] cursor-pointer"
              >
                {t('إغلاق')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
