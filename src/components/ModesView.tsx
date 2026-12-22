import React from 'react';
import { Flame, Gem, Play, ShieldAlert, Swords, Trophy } from 'lucide-react';
import { ENEMIES, GAME_MODES } from '../game/modes';
import { GameModeId } from '../game/types';
import { PixelAvatar } from './PixelAvatar';
import { useLanguage } from '../i18n';

interface ModesViewProps {
  onSelectMode: (modeId: GameModeId) => void;
  bestWave: number;
  totalWins: number;
  teamUnitIds: string[];
}

export const ModesView: React.FC<ModesViewProps> = ({
  onSelectMode,
  bestWave,
  totalWins,
  teamUnitIds,
}) => {
  const { t } = useLanguage();

  return (
    <div className="space-y-6">
      {/* Banner header with generated pixel village skyline */}
      <div className="relative overflow-hidden border-2 border-[#2c3b62] bg-[#131b31] min-h-[150px] flex items-end">
        <img
          src="/src/assets/images/hub_pixel_skyline_1797855518865.jpg"
          alt={t('مدينة الأنمي بنمط بيكسل')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pixelated opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b1020] via-[#0b1020]/60 to-transparent" />
        <div className="relative z-10 w-full p-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">{t('اختر مود القتال والبوسات')}</h2>
            <p className="text-sm text-slate-300 mt-1">
              {t('كل مود يمتلك خريطة بيكسل خاصة، صعوبة متدرجة، وزعماء مختلفين تماماً.')}
            </p>
          </div>
          <div className="flex items-center gap-6 text-sm font-bold tabular-nums">
            <div>
              <span className="text-slate-400 text-xs block">{t('أعلى موجة')}</span>
              <span className="text-[#38bdf8] font-pixel text-lg">{bestWave}</span>
            </div>
            <div>
              <span className="text-slate-400 text-xs block">{t('الانتصارات')}</span>
              <span className="text-[#f5b935] font-pixel text-lg">{totalWins}</span>
            </div>
            <div>
              <span className="text-slate-400 text-xs block">{t('الفريق')}</span>
              <span className="text-[#10b981] font-pixel text-lg">{teamUnitIds.length}/6</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Modes Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {GAME_MODES.map((mode) => {
          const bossList = mode.bossIds.map((id) => ENEMIES[id]).filter(Boolean);
          return (
            <section
              key={mode.id}
              className="anime-frame p-5 flex flex-col justify-between gap-4 transition-colors hover:border-[#4b649c]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                      <span style={{ color: mode.accentColor }}>{t(mode.difficultyAr)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {mode.totalWaves === 0
                          ? t('موجات لا نهائية')
                          : mode.totalWaves >= 11
                            ? `${mode.totalWaves} موجة`
                            : `${mode.totalWaves} موجات`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{t('حياة القاعدة')} {mode.startingLives}</span>
                    </div>
                    <h3 className="text-2xl font-black text-white mt-1">{t(mode.nameAr)}</h3>
                    <p className="text-sm text-slate-300 mt-0.5">{t(mode.subtitleAr)}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" aria-label={`${t('الصعوبة')} ${mode.difficultyRank} / 4`}>
                    {[1, 2, 3, 4].map((lvl) => (
                      <Flame
                        key={lvl}
                        className="w-4 h-4"
                        style={{
                          color: lvl <= mode.difficultyRank ? mode.accentColor : '#2c3b62',
                          fill: lvl <= mode.difficultyRank ? mode.accentColor : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Boss Showcase */}
                <div className="bg-[#0e1528] border border-[#243254] p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-300 mb-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#ef4444]" />
                    <span>{t('زعماء هذا المود')} ({bossList.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {bossList.map((boss) => (
                      <div key={boss.id} className="flex items-center gap-2.5 min-w-[140px]">
                        <div className="bg-[#161f38] border border-[#2f416e] p-1">
                          <PixelAvatar enemyId={boss.id} size={46} animate />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{t(boss.nameAr)}</div>
                          <div className="text-xs text-slate-400 font-mono tabular-nums">
                            HP {Math.round(boss.hp * mode.hpScale)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer Rewards + Action */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#243254]">
                <div className="flex items-center gap-4 text-xs font-bold tabular-nums text-slate-200">
                  <span className="inline-flex items-center gap-1 text-[#38bdf8]">
                    <Gem className="w-3.5 h-3.5" />
                    +{mode.rewardGems}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#f5b935]">
                    <Trophy className="w-3.5 h-3.5" />
                    +{mode.rewardCoins} {t('عملة')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#c084fc]">
                    <Swords className="w-3.5 h-3.5" />
                    +{mode.rewardShards} {t('شظية')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectMode(mode.id)}
                  className="anime-btn flex items-center gap-2 px-5 py-2.5 font-black text-sm text-[#090d1a] cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: mode.accentColor, border: '2px solid rgba(255,255,255,0.45)' }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t('العب')} {t(mode.nameAr)}</span>
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
