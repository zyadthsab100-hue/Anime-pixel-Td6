import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpCircle,
  FastForward,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  ShieldAlert,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PixelTDEngine } from '../game/engine';
import { MODE_MAP } from '../game/modes';
import { RARITY_META, UNIT_MAP } from '../game/roster';
import { getUnitEffectiveStats } from '../game/rules';
import { sound } from '../game/sound';
import { BattleSnapshot, GameModeId, PlayerSave, TargetPriority } from '../game/types';
import { PixelAvatar } from './PixelAvatar';

interface BattleViewProps {
  modeId: GameModeId;
  save: PlayerSave;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onSave: () => void;
  onExit: () => void;
  onFinishRun: (
    victory: boolean,
    modeId: GameModeId,
    waveReached: number,
    rewards: { gems: number; coins: number; shards: number; rerolls: number },
    stats: { kills: number; durationSec: number }
  ) => void;
}

export const BattleView: React.FC<BattleViewProps> = ({
  modeId,
  save,
  isFullscreen = false,
  onToggleFullscreen,
  onSave,
  onExit,
  onFinishRun,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PixelTDEngine | null>(null);
  const onFinishRef = useRef(onFinishRun);
  onFinishRef.current = onFinishRun;

  const [snapshot, setSnapshot] = useState<BattleSnapshot | null>(null);
  const [muted, setMuted] = useState(sound.isMuted());
  const [restartKey, setRestartKey] = useState(0);

  const mode = MODE_MAP[modeId];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    document.body.dataset.state = 'playing';

    const engine = new PixelTDEngine(canvas, modeId, save.ownedUnits, {
      onSnapshot: (snap) => setSnapshot(snap),
      onFinish: (victory, mId, wave, rewards, stats) => onFinishRef.current(victory, mId, wave, rewards, stats),
    });
    engineRef.current = engine;
    engine.start();

    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(canvas);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (engineRef.current) engineRef.current.togglePause();
      } else if (e.key === 'm' || e.key === 'M') {
        setMuted(sound.toggleMute());
      } else if (e.key === 'r' || e.key === 'R') {
        setRestartKey((k) => k + 1);
      } else if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const unitId = save.teamUnitIds[idx];
        if (unitId) engine.selectDeckUnit(unitId);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally mount engine once per match/restart
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeId, restartKey]);

  useEffect(() => {
    engineRef.current?.setOwnedUnits(save.ownedUnits);
  }, [save.ownedUnits]);

  const selectedPlacedUnit = snapshot?.selectedPlaced
    ? UNIT_MAP[snapshot.selectedPlaced.unitId]
    : null;

  return (
    <div className="relative w-full h-screen flex flex-col bg-[#090e1c] overflow-hidden select-none">
      {/* Top Compact Battle HUD Strip */}
      <div className="battle-hud z-20 bg-[#10182d] border-b-2 border-[#2c3b62] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onExit();
            }}
            className="anime-btn bg-[#1c2848] border border-[#3a4f80] text-slate-200 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
          <div>
            <div className="text-sm font-black text-white leading-none">{mode.nameAr}</div>
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              الموجة {snapshot?.wave ?? 1}
              {mode.totalWaves > 0 ? `/${mode.totalWaves}` : ' (لانهائي)'}
              {' · '}الأعداء {snapshot?.enemiesRemaining ?? 0}
            </div>
          </div>
        </div>

        {/* Central numeric readouts */}
        <div className="flex items-center gap-5 tabular-nums">
          <div className="flex items-center gap-1.5 text-sm font-black text-[#f5b935]">
            <span className="text-xs text-slate-400 font-bold">ين</span>
            <span className="font-pixel text-base" dir="ltr">¥{snapshot?.cash ?? mode.startingCash}</span>
          </div>
          <div className="flex items-center gap-1.5 text-sm font-black text-[#ef4444]">
            <Heart className="w-4 h-4 fill-current" />
            <span className="font-pixel text-base">{snapshot?.lives ?? mode.startingLives}</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <span>الوحدات</span>
            <span className="font-mono text-[#38bdf8]">
              {snapshot?.placedCount ?? 0}/{snapshot?.maxPlaced ?? 18}
            </span>
          </div>
        </div>

        {/* Right utility controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSave();
            }}
            className="anime-btn bg-[#f5b935] text-[#090d1a] font-black text-xs px-2.5 py-1.5 border border-[#fef08a] cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
            title="حفظ التقدم على هذا الجهاز"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ</span>
          </button>
          {snapshot && !snapshot.waveActive && snapshot.phase === 'playing' && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.startNextWaveNow();
              }}
              className="anime-btn bg-[#10b981] text-[#052e16] font-black text-xs px-3 py-1.5 border border-[#6ee7b7] cursor-pointer whitespace-nowrap"
            >
              ابدأ الموجة ({snapshot.waveCooldown.toFixed(0)}s)
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.toggleSpeed();
            }}
            className={`anime-btn px-2.5 py-1.5 text-xs font-pixel border cursor-pointer inline-flex items-center gap-1 ${
              snapshot?.speed === 2
                ? 'bg-[#f5b935] text-[#090d1a] border-[#fef08a]'
                : 'bg-[#1a2542] text-white border-[#344875]'
            }`}
            aria-label="تبديل سرعة اللعب"
          >
            <FastForward className="w-3.5 h-3.5" />
            {snapshot?.speed ?? 1}x
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setMuted(sound.toggleMute());
            }}
            className="anime-btn p-1.5 bg-[#1a2542] border border-[#344875] text-white cursor-pointer"
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.togglePause();
            }}
            className="anime-btn p-1.5 bg-[#1a2542] border border-[#344875] text-white cursor-pointer"
            aria-label="إيقاف مؤقت"
          >
            <Pause className="w-4 h-4" />
          </button>
          {onToggleFullscreen && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="anime-btn p-1.5 bg-[#1a2542] border border-[#38bdf8]/70 text-[#38bdf8] cursor-pointer"
              aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'تفعيل ملء الشاشة الأفقي'}
              title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة الأفقي'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setRestartKey((k) => k + 1);
            }}
            className="anime-btn p-1.5 bg-[#1a2542] border border-[#344875] text-white cursor-pointer"
            aria-label="إعادة المباراة"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Battle Canvas Surface */}
      <div className="relative flex-1 min-h-0">
        <canvas
          ref={canvasRef}
          data-testid="battle-canvas"
          onMouseMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
          onClick={(e) => engineRef.current?.handlePointerClick(e.clientX, e.clientY)}
          className="w-full h-full block pixelated cursor-crosshair"
        />

        {/* Active Boss HP Bar Overlay */}
        {snapshot?.boss && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 w-[90%] max-w-md bg-[#0b1020]/90 border-2 border-[#ef4444] p-2">
            <div className="flex items-center justify-between text-xs font-black mb-1">
              <span className="inline-flex items-center gap-1.5 text-[#fca5a5]">
                <ShieldAlert className="w-3.5 h-3.5 text-[#ef4444]" />
                {snapshot.boss.nameAr}
              </span>
              <span className="font-mono tabular-nums text-white">
                {snapshot.boss.hp} / {snapshot.boss.maxHp}
              </span>
            </div>
            <div className="h-3 bg-[#1e1b29] overflow-hidden">
              <div
                className="h-full bg-[#ef4444] transition-all duration-150"
                style={{ width: `${Math.max(0, (snapshot.boss.hp / snapshot.boss.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Placed Unit In-Match Upgrade Inspector */}
        {snapshot?.selectedPlaced && selectedPlacedUnit && (
          <aside className="absolute top-3 left-3 w-64 bg-[#10182d]/96 border-2 border-[#f5b935] p-3.5 space-y-3 shadow-[0_4px_0_#070b17]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PixelAvatar unitId={selectedPlacedUnit.id} size={42} />
                <div className="min-w-0">
                  <div className="text-sm font-black text-white truncate">{selectedPlacedUnit.nameAr}</div>
                  <div className="text-[11px] text-[#f5b935] font-bold">
                    المستوى {snapshot.selectedPlaced.upgradeLevel}/5
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.selectDeckUnit(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق لوحة الوحدة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] bg-[#0a0f1f] border border-[#243254] p-2 tabular-nums">
              <div>
                <div className="text-slate-400">ضرر</div>
                <div className="font-mono font-bold text-white">{snapshot.selectedPlaced.damage}</div>
              </div>
              <div>
                <div className="text-slate-400">مدى</div>
                <div className="font-mono font-bold text-white">{snapshot.selectedPlaced.range}</div>
              </div>
              <div>
                <div className="text-slate-400">قتل</div>
                <div className="font-mono font-bold text-[#38bdf8]">{snapshot.selectedPlaced.kills}</div>
              </div>
            </div>

            {/* Target Priority */}
            <div className="grid grid-cols-3 gap-1">
              {([
                { id: 'first', label: 'الأول' },
                { id: 'strong', label: 'الأقوى' },
                { id: 'close', label: 'الأقرب' },
              ] as { id: TargetPriority; label: string }[]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => engineRef.current?.setPlacedPriority(opt.id)}
                  className={`py-1 text-[11px] font-bold border cursor-pointer ${
                    snapshot.selectedPlaced?.priority === opt.id
                      ? 'bg-[#38bdf8] text-[#090d1a] border-[#bae6fd]'
                      : 'bg-[#17213b] text-slate-300 border-[#2f416e]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={
                snapshot.selectedPlaced.nextUpgradeCost === null ||
                snapshot.cash < snapshot.selectedPlaced.nextUpgradeCost
              }
              onClick={() => engineRef.current?.upgradeSelectedUnit()}
              className="anime-btn w-full bg-[#f5b935] text-[#090d1a] font-black text-xs py-2 px-3 border-2 border-[#fef08a] cursor-pointer disabled:opacity-40 flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-1">
                <ArrowUpCircle className="w-3.5 h-3.5" />
                {snapshot.selectedPlaced.nextUpgradeNameAr ?? 'أقصى تطوير'}
              </span>
              {snapshot.selectedPlaced.nextUpgradeCost !== null && (
                <span className="font-mono tabular-nums" dir="ltr">¥{snapshot.selectedPlaced.nextUpgradeCost}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.sellSelectedUnit()}
              className="anime-btn w-full bg-[#2a1520] text-[#fca5a5] font-bold text-xs py-1.5 px-3 border border-[#ef4444]/60 cursor-pointer flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5" />
                بيع الوحدة
              </span>
              <span className="font-mono tabular-nums" dir="ltr">+¥{snapshot.selectedPlaced.sellValue}</span>
            </button>
          </aside>
        )}

        {/* Pause / Victory / Defeat Modal */}
        {snapshot && snapshot.phase !== 'playing' && (
          <div className="absolute inset-0 z-30 bg-[#050812]/80 flex items-center justify-center p-4">
            <div className="anime-frame-gold max-w-md w-full p-6 text-center space-y-5">
              <h3 className="text-3xl font-black text-white">
                {snapshot.phase === 'paused'
                  ? 'إيقاف مؤقت'
                  : snapshot.phase === 'victory'
                    ? 'انتصار أسطوري!'
                    : 'سقطت القاعدة'}
              </h3>

              <div className="grid grid-cols-3 gap-2.5 bg-[#0b1020] border border-[#2c3b62] p-3 tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-400">الموجة</div>
                  <div className="font-pixel text-lg text-[#38bdf8]">{snapshot.wave}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">القتلى</div>
                  <div className="font-pixel text-lg text-[#f5b935]">{snapshot.kills}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">الزمن</div>
                  <div className="font-pixel text-lg text-white">{snapshot.elapsedSec}s</div>
                </div>
              </div>

              {snapshot.rewardSummary && (
                <div className="text-sm font-bold text-[#fde68a] space-y-1">
                  <div>
                    المكافآت: +{snapshot.rewardSummary.gems} جوهرة · +{snapshot.rewardSummary.coins} عملة · +{snapshot.rewardSummary.shards} شظية
                  </div>
                  {snapshot.rewardSummary.rerolls > 0 && (
                    <div className="text-[#c084fc]">+{snapshot.rewardSummary.rerolls} تدوير سمة</div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                {snapshot.phase === 'paused' ? (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="anime-btn bg-[#f5b935] text-[#090d1a] font-black px-6 py-2.5 border-2 border-[#fef08a] cursor-pointer inline-flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    متابعة
                  </button>
                ) : (
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => setRestartKey((k) => k + 1)}
                    className="anime-btn bg-[#f5b935] text-[#090d1a] font-black px-6 py-2.5 border-2 border-[#fef08a] cursor-pointer inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    العب مجدداً
                  </button>
                )}

                <button
                  type="button"
                  onClick={onExit}
                  className="anime-btn bg-[#1e2947] text-white font-bold px-6 py-2.5 border-2 border-[#3b4f82] cursor-pointer"
                >
                  العودة للقائمة
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Unified Bottom Perimeter Unit Deployment Dock */}
      <div className="z-20 bg-[#10182d] border-t-2 border-[#2c3b62] px-4 py-2.5 flex items-center justify-center gap-2.5 overflow-x-auto">
        {save.teamUnitIds.map((unitId, idx) => {
          const def = UNIT_MAP[unitId];
          if (!def) return null;
          const stats = getUnitEffectiveStats(def, save.ownedUnits[unitId]);
          const isSelected = snapshot?.selectedDeckUnitId === unitId;
          const canAfford = (snapshot?.cash ?? mode.startingCash) >= stats.placeCost;
          const meta = RARITY_META[def.rarity];

          return (
            <button
              key={unitId}
              type="button"
              onClick={() =>
                engineRef.current?.selectDeckUnit(isSelected ? null : unitId)
              }
              className={`relative px-3 py-1.5 border-2 flex items-center gap-2.5 shrink-0 cursor-pointer transition-transform ${
                isSelected ? 'ring-2 ring-[#38bdf8] -translate-y-0.5' : ''
              } ${!canAfford ? 'opacity-55' : ''}`}
              style={{
                backgroundColor: meta.bg,
                borderColor: isSelected ? '#38bdf8' : meta.border,
              }}
            >
              <span className="absolute top-0.5 right-1 font-pixel text-[9px] text-slate-300">
                [{idx + 1}]
              </span>
              <PixelAvatar unitId={unitId} size={42} />
              <div className="text-right min-w-[76px]">
                <div className="text-xs font-black text-white truncate max-w-[100px]">
                  {def.nameAr}
                </div>
                <div className="text-[11px] font-mono font-bold tabular-nums text-[#f5b935]" dir="ltr">
                  ¥{stats.placeCost}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Mobile Portrait Rotate-to-Landscape Overlay */}
      <div className="landscape-rotate-overlay fixed inset-0 z-50 bg-[#070b17]/95 flex-col items-center justify-center p-6 text-center gap-4">
        <RotateCw className="w-12 h-12 text-[#f5b935]" />
        <h3 className="text-xl font-black text-white">أدر الهاتف للوضع الأفقي</h3>
        <p className="text-sm text-slate-300 max-w-xs">
          لأفضل تجربة قتال ورؤية واضحة للساحة والشخصيات، يُفضّل اللعب بالوضع الأفقي وملء الشاشة
        </p>
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="anime-btn bg-[#f5b935] text-[#090d1a] font-black px-6 py-2.5 border-2 border-[#fef08a] cursor-pointer inline-flex items-center gap-2"
          >
            <Maximize2 className="w-4 h-4" />
            <span>تفعيل ملء الشاشة الأفقي</span>
          </button>
        )}
      </div>
    </div>
  );
};
