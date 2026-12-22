import React, { useMemo, useState } from 'react';
import {
  Cloud,
  Crown,
  Globe,
  History,
  RefreshCw,
  Send,
  Server,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { GAME_MODES, MODE_MAP } from '../game/modes';
import { RARITY_META } from '../game/roster';
import { ChatMessage, GameModeId, LeaderboardRecord, RoundRecord, ServerChannel } from '../game/types';
import { PixelAvatar } from './PixelAvatar';
import { useLanguage } from '../i18n';

interface ServersViewProps {
  servers: ServerChannel[];
  activeServerId: string;
  wsConnected: boolean;
  displayName: string;
  currentUid: string;
  onChangeDisplayName: (name: string) => void;
  onJoinServer: (serverId: string) => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  leaderboard: LeaderboardRecord[];
  leaderboardLoading?: boolean;
  onRefreshLeaderboard: () => void;
  rounds: RoundRecord[];
  isSignedIn: boolean;
  authEmail?: string | null;
  cloudSyncState?: 'idle' | 'saving' | 'saved';
  onSignIn: () => void;
}

type LeaderboardSort = 'powerScore' | 'bestWave' | 'totalWins';
type LeaderboardScope = 'global' | 'server';

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem}ث`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const ServersView: React.FC<ServersViewProps> = ({
  servers,
  activeServerId,
  wsConnected,
  displayName,
  currentUid,
  onChangeDisplayName,
  onJoinServer,
  messages,
  onSendMessage,
  leaderboard,
  leaderboardLoading = false,
  onRefreshLeaderboard,
  rounds,
  isSignedIn,
  authEmail,
  cloudSyncState = 'idle',
  onSignIn,
}) => {
  const { t } = useLanguage();
  const [chatInput, setChatInput] = useState('');
  const [nameDraft, setNameDraft] = useState(displayName);
  const [sortBy, setSortBy] = useState<LeaderboardSort>('powerScore');
  const [modeFilter, setModeFilter] = useState<GameModeId | 'all'>('all');
  const [scope, setScope] = useState<LeaderboardScope>('global');

  const serverFlags = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of servers) map[s.id] = s.flag;
    return map;
  }, [servers]);

  const filteredLeaderboard = useMemo(() => {
    let rows = [...leaderboard];
    if (scope === 'server') {
      rows = rows.filter((r) => r.serverId === activeServerId);
    }
    if (modeFilter !== 'all') {
      rows = rows.filter((r) => r.modeId === modeFilter);
    }
    rows.sort((a, b) => {
      if (sortBy === 'bestWave') {
        return b.bestWave - a.bestWave || b.powerScore - a.powerScore;
      }
      if (sortBy === 'totalWins') {
        return b.totalWins - a.totalWins || b.powerScore - a.powerScore;
      }
      return b.powerScore - a.powerScore || b.bestWave - a.bestWave;
    });
    return rows;
  }, [leaderboard, scope, activeServerId, modeFilter, sortBy]);

  const selfRank = useMemo(() => {
    const idx = filteredLeaderboard.findIndex((r) => r.uid === currentUid);
    return idx >= 0 ? idx + 1 : null;
  }, [filteredLeaderboard, currentUid]);

  const roundStats = useMemo(() => {
    const total = rounds.length;
    const wins = rounds.filter((r) => r.victory).length;
    const bestWave = rounds.reduce((acc, r) => Math.max(acc, r.waveReached), 0);
    const totalKills = rounds.reduce((acc, r) => acc + (r.kills || 0), 0);
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
    return { total, wins, bestWave, totalKills, winRate };
  }, [rounds]);

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setChatInput('');
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim().slice(0, 32);
    if (!trimmed) return;
    onChangeDisplayName(trimmed);
  };

  return (
    <div className="space-y-6">
      {/* Top Server Overview & Permanent Cloud Login Card */}
      <div className="anime-frame p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white">{t('سيرفرات اللاعبين ولوحة الصدارة')}</h2>
          <p className="text-sm text-slate-300 mt-1">
            {t('اتصال مباشر عبر WebSocket · لوحة صدارة عالمية شاملة · سجل جولات محفوظ في السحابة للأبد.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs font-bold text-slate-200 flex items-center gap-2 bg-[#0d1428] border border-[#243254] px-3 py-2">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: wsConnected ? '#10b981' : '#ef4444' }}
            />
            <span>{t(wsConnected ? 'متصل بالسيرفر المباشر' : 'جاري إعادة الاتصال...')}</span>
          </div>

          {isSignedIn ? (
            <div className="text-xs font-bold text-emerald-300 bg-[#0d2420] border border-emerald-500/60 px-3 py-2 inline-flex items-center gap-2">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                {t(cloudSyncState === 'saving' ? 'جاري المزامنة...' : 'حسابك محفوظ للأبد')}
                {authEmail ? ` · ${authEmail}` : ''}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="anime-btn bg-[#38bdf8] text-[#090d1a] font-black text-xs px-4 py-2 border-2 border-[#bae6fd] cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Cloud className="w-4 h-4" />
              <span>{t('سجّل مرة واحدة واحفظ للأبد')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Clear permanent login explanation when guest */}
      {!isSignedIn && (
        <div className="bg-[#101c33] border border-[#38bdf8]/50 px-4 py-3 text-xs sm:text-sm text-sky-100 flex flex-wrap items-center justify-between gap-3">
          <span>
            {t('سجّل دخولك مرة واحدة فقط بحساب Google — تبقى جلستك وأبطالك وكل جولاتك محفوظة للأبد تلقائياً بدون الحاجة لتسجيل الدخول مجدداً.')}
          </span>
          <button
            type="button"
            onClick={onSignIn}
            className="text-[#f5b935] font-black underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            {t('دخول بحساب Google')}
          </button>
        </div>
      )}

      {/* 5 Regional Server Channels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {servers.map((srv) => {
          const isActive = srv.id === activeServerId;
          return (
            <button
              key={srv.id}
              type="button"
              onClick={() => onJoinServer(srv.id)}
              className={`p-4 border-2 text-right flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#1a294d] border-[#f5b935]'
                  : 'bg-[#131b31] border-[#2c3b62] hover:border-[#38bdf8]'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-pixel text-xs text-[#38bdf8]">{srv.flag}</span>
                {isActive ? (
                  <span className="text-[11px] font-black text-[#f5b935]">{t('متصل الآن')}</span>
                ) : (
                  <Server className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <div>
                <div className="text-sm font-black text-white">{t(srv.nameAr)}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{t(srv.regionAr)}</div>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-200 pt-2 border-t border-white/10">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#10b981]" />
                  {srv.onlineCount}/{srv.capacity}
                </span>
                <span className="text-[#38bdf8]">{srv.pingMs}ms</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Upgraded Global Leaderboard & Live Chat Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Global Leaderboard — Primary spotlight */}
        <section className="lg:col-span-7 anime-frame p-5 flex flex-col min-h-[500px] max-h-[600px]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#243254]">
            <div>
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#f5b935]" />
                <span>{t('لوحة الصدارة العالمية')}</span>
              </h3>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {selfRank ? (
                  <span>
                    {t('ترتيبك الحالي:')}{' '}
                    <strong className="text-[#f5b935] font-mono">#{selfRank}</strong> من{' '}
                    {filteredLeaderboard.length} {t('لاعب')}
                  </span>
                ) : (
                  <span>{t('عرض')} {filteredLeaderboard.length} {t('لاعب مسجل')}</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onRefreshLeaderboard}
              disabled={leaderboardLoading}
              className="anime-btn bg-[#172341] border border-[#38bdf8]/70 text-[#38bdf8] text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
              <span>{t('تحديث')}</span>
            </button>
          </div>

          {/* Sort Tabs & Scope Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'powerScore', label: t('القوة') },
                  { id: 'bestWave', label: t('أعلى موجة') },
                  { id: 'totalWins', label: t('الانتصارات') },
                ] as { id: LeaderboardSort; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSortBy(tab.id)}
                  className={`px-3 py-1.5 text-xs font-bold border cursor-pointer transition-colors ${
                    sortBy === tab.id
                      ? 'bg-[#f5b935] text-[#090d1a] border-[#fef08a]'
                      : 'bg-[#0e1528] text-slate-300 border-[#2c3b62] hover:border-[#f5b935]/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setScope('global')}
                className={`px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                  scope === 'global'
                    ? 'bg-[#38bdf8] text-[#090d1a] border-[#bae6fd]'
                    : 'bg-[#0e1528] text-slate-300 border-[#2c3b62]'
                }`}
              >
                {t('عالمي')}
              </button>
              <button
                type="button"
                onClick={() => setScope('server')}
                className={`px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                  scope === 'server'
                    ? 'bg-[#38bdf8] text-[#090d1a] border-[#bae6fd]'
                    : 'bg-[#0e1528] text-slate-300 border-[#2c3b62]'
                }`}
              >
                {t('سيرفري')}
              </button>
            </div>
          </div>

          {/* Mode Filter Strip */}
          <div className="flex flex-wrap items-center gap-1.5 py-2.5 border-b border-[#243254]">
            <button
              type="button"
              onClick={() => setModeFilter('all')}
              className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer border ${
                modeFilter === 'all'
                  ? 'bg-[#1e2e56] text-white border-[#38bdf8]'
                  : 'bg-[#0b1020] text-slate-400 border-[#243254] hover:text-white'
              }`}
            >
              {t('كل المودات')}
            </button>
            {GAME_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModeFilter(m.id)}
                className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer border ${
                  modeFilter === m.id
                    ? 'bg-[#1e2e56] text-white border-[#38bdf8]'
                    : 'bg-[#0b1020] text-slate-400 border-[#243254] hover:text-white'
                }`}
              >
                {m.nameAr}
              </button>
            ))}
          </div>

          {/* Leaderboard Rows */}
          <div className="flex-1 overflow-y-auto py-3 space-y-2 pr-1">
            {filteredLeaderboard.length === 0 ? (
              <div className="text-center text-slate-400 text-xs py-16">
                {t('لا توجد نتائج مطابقة لهذا الفلتر بعد — العب جولة لتسجل أول رقم!')}
              </div>
            ) : (
              filteredLeaderboard.map((row, idx) => {
                const isSelf = row.uid === currentUid;
                const rankColor =
                  idx === 0 ? '#f5b935' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fb923c' : '#64748b';
                const metricValue =
                  sortBy === 'bestWave'
                    ? row.bestWave
                    : sortBy === 'totalWins'
                      ? row.totalWins
                      : row.powerScore;
                const metricLabel =
                  sortBy === 'bestWave' ? t('موجة') : sortBy === 'totalWins' ? t('فوز') : t('القوة');

                return (
                  <div
                    key={row.uid}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 border-2 transition-colors ${
                      isSelf
                        ? 'bg-[#1a294d] border-[#f5b935]'
                        : idx === 0
                          ? 'bg-[#1c1a2e] border-[#f5b935]/50'
                          : 'bg-[#0e1528] border-[#243254]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="font-pixel text-sm w-8 text-center shrink-0 tabular-nums"
                        style={{ color: rankColor }}
                      >
                        #{idx + 1}
                      </span>
                      <PixelAvatar unitId={row.leadUnitId} size={38} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white truncate">
                            {row.displayName}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-black text-[#090d1a] bg-[#f5b935] px-1.5 py-0.5 shrink-0">
                              {t('أنت')}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-[#38bdf8] shrink-0">
                            {serverFlags[row.serverId] || row.serverId.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{t(MODE_MAP[row.modeId]?.nameAr || 'أرك القصة')}</span>
                          <span>·</span>
                          <span>{t('الموجة')} {row.bestWave}</span>
                          <span>·</span>
                          <span>{t('انتصارات')} {row.totalWins}</span>
                          {typeof row.totalRounds === 'number' && row.totalRounds > 0 && (
                            <>
                              <span>·</span>
                              <span>{row.totalRounds} {t('جولة')}</span>
                            </>
                          )}
                          {typeof row.ownedCount === 'number' && row.ownedCount > 0 && (
                            <>
                              <span>·</span>
                              <span>{row.ownedCount} {t('بطل')}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div className="font-mono font-bold text-[#f5b935] text-sm tabular-nums">
                        {metricValue.toLocaleString('en-US')}
                      </div>
                      <div className="text-[10px] text-slate-400">{metricLabel}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Live Server Chat & Summon Feed */}
        <section className="lg:col-span-5 anime-frame p-5 flex flex-col min-h-[500px] max-h-[600px]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#243254]">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#38bdf8]" />
              <span>{t('دردشة السيرفر')}</span>
            </h3>
            <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label={t('اسم اللاعب')}
                value={nameDraft}
                maxLength={32}
                onChange={(e) => setNameDraft(e.target.value)}
                className="bg-[#0b1020] border border-[#2c3b62] text-white text-xs px-2.5 py-1.5 w-24 sm:w-28"
              />
              <button
                type="submit"
                className="bg-[#1e2c52] border border-[#38bdf8] text-[#38bdf8] text-xs font-bold px-2.5 py-1.5 cursor-pointer"
              >
                {t('حفظ')}
              </button>
            </form>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
            {messages.length === 0 ? (
              <div className="text-center text-slate-400 text-xs py-12">{t('لا توجد رسائل بعد.')}</div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`px-3 py-2 border text-xs leading-relaxed ${
                    m.kind === 'summon'
                      ? 'bg-[#2a1a28] border-[#f43f5e]/60'
                      : m.kind === 'system'
                        ? 'bg-[#101c33] border-[#38bdf8]/40 text-slate-300'
                        : 'bg-[#0e1528] border-[#243254]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span
                      className="font-black"
                      style={{
                        color:
                          m.kind === 'summon' && m.rarity
                            ? RARITY_META[m.rarity].color
                            : m.kind === 'system'
                              ? '#38bdf8'
                              : '#f5b935',
                      }}
                    >
                      {m.sender}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500">
                      {new Date(m.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="text-slate-100">{m.text}</div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmitChat} className="pt-3 border-t border-[#243254] flex items-center gap-2">
            <input
              type="text"
              aria-label={t('رسالة الدردشة')}
              placeholder={t('اكتب رسالة للاعبي السيرفر...')}
              value={chatInput}
              maxLength={180}
              onChange={(e) => setChatInput(e.target.value)}
              className="flex-1 bg-[#0b1020] border-2 border-[#2c3b62] text-white text-sm px-3 py-2 focus:outline-none focus:border-[#38bdf8]"
            />
            <button
              type="submit"
              className="anime-btn bg-[#38bdf8] text-[#090d1a] font-black px-4 py-2 border-2 border-[#bae6fd] cursor-pointer inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{t('إرسال')}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Permanent Played Rounds History Panel */}
      <section className="anime-frame p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#243254]">
          <div>
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <History className="w-5 h-5 text-[#38bdf8]" />
              <span>{t('سجل الجولات المحفوظة')}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isSignedIn
                ? t('كل جولة تلعبها محفوظة تلقائياً في حسابك على السحابة للأبد.')
                : t('الجولات محفوظة على هذا الجهاز — سجّل دخولك بحساب Google لحفظها للأبد على كل أجهزتك.')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
            <span className="inline-flex items-center gap-1.5 bg-[#0e1528] border border-[#243254] px-3 py-1.5 text-slate-200">
              <Swords className="w-3.5 h-3.5 text-[#38bdf8]" />
              {roundStats.total} {t('جولة')}
            </span>
            <span className="inline-flex items-center gap-1.5 bg-[#0e1528] border border-[#243254] px-3 py-1.5 text-emerald-300">
              <Trophy className="w-3.5 h-3.5" />
              {roundStats.wins} {t('انتصار')} ({roundStats.winRate}%)
            </span>
            <span className="inline-flex items-center gap-1.5 bg-[#0e1528] border border-[#243254] px-3 py-1.5 text-[#f5b935]">
              <Shield className="w-3.5 h-3.5" />
              {roundStats.totalKills.toLocaleString('en-US')} {t('عدو')}
            </span>
          </div>
        </div>

        {rounds.length === 0 ? (
          <div className="text-center text-slate-400 text-sm py-10">
            {t('لم تلعب أي جولة بعد — ابدأ معركة من قسم المودات وسيُحفظ سجل كل جولة ومكافآتها هنا للأبد!')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
            {rounds.map((r) => (
              <div
                key={r.id}
                className="bg-[#0e1528] border border-[#243254] px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 border ${
                        r.victory
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50'
                          : 'bg-rose-950 text-rose-300 border-rose-500/50'
                      }`}
                    >
                      {t(r.victory ? 'انتصار' : 'هزيمة')}
                    </span>
                    <span className="text-sm font-black text-white truncate">
                      {MODE_MAP[r.modeId]?.nameAr || r.modeId}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums flex flex-wrap items-center gap-x-2">
                    <span>{t('الموجة')} {r.waveReached}</span>
                    <span>·</span>
                    <span>{r.kills} {t('قتل')}</span>
                    <span>·</span>
                    <span>{formatDuration(r.durationSec)}</span>
                    <span>·</span>
                    <span>
                      {new Date(r.playedAt).toLocaleDateString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      {new Date(r.playedAt).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <div className="text-left text-[11px] font-mono tabular-nums shrink-0 space-y-0.5">
                  <div className="text-[#38bdf8]">+{r.gemsEarned} {t('جوهرة')}</div>
                  <div className="text-[#f5b935]">+{r.coinsEarned} {t('عملة')}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
