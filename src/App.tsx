import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  Gem,
  Maximize2,
  Minimize2,
  Save,
  Server,
  Sparkles,
  Swords,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { BattleView } from './components/BattleView';
import { ModesView } from './components/ModesView';
import { ServersView } from './components/ServersView';
import { SummonView } from './components/SummonView';
import { TitleScreen } from './components/TitleScreen';
import { UnitsView } from './components/UnitsView';
import { usePWAStatus } from './hooks/usePWAStatus';
import { fetchCloudLeaderboard } from './firebase';
import { UNIT_MAP, UNITS } from './game/roster';
import {
  MAX_TEAM_SIZE,
  MAX_UNIT_LEVEL,
  MAX_UNIT_STARS,
  SUMMON_COST_X1,
  SUMMON_COST_X10,
  calculatePowerScore,
  computeBannerForTimestamp,
  createInitialPlayerSave,
  formatCountdownMs,
  getLevelUpCost,
  getStarAscensionCost,
  rollSingleSummon,
  rollTrait,
} from './game/rules';
import { sound } from './game/sound';
import {
  AppScreen,
  BannerState,
  ChatMessage,
  GameModeId,
  LeaderboardRecord,
  PlayerSave,
  RoundRecord,
  ServerChannel,
  SummonResult,
} from './game/types';

const STORAGE_KEY = 'anime_pixel_td_save_v1';
const STORAGE_BACKUP_KEY = 'anime_pixel_td_save_backup_v1';
const ROUNDS_STORAGE_KEY = 'anime_pixel_td_rounds_v1';

function parseLocalSave(raw: string | null): PlayerSave | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PlayerSave;
    if (parsed && parsed.ownedUnits && Array.isArray(parsed.teamUnitIds)) {
      return {
        ...parsed,
        totalRounds: typeof parsed.totalRounds === 'number' ? parsed.totalRounds : 0,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function loadLocalSave(): PlayerSave {
  try {
    const parsed = parseLocalSave(localStorage.getItem(STORAGE_KEY));
    if (parsed) return parsed;
    const backup = parseLocalSave(localStorage.getItem(STORAGE_BACKUP_KEY));
    if (backup) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(backup));
      return backup;
    }
  } catch {
    // Ignore corrupt local save
  }
  const guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
  return createInitialPlayerSave(guestId, 'مستدعٍ جديد', 'me');
}

function persistLocalSave(save: PlayerSave): void {
  const serialized = JSON.stringify(save);
  localStorage.setItem(STORAGE_KEY, serialized);
  try {
    localStorage.setItem(STORAGE_BACKUP_KEY, serialized);
  } catch (error) {
    console.warn('Unable to update the local save backup:', error);
  }
}

function loadLocalRounds(): RoundRecord[] {
  try {
    const raw = localStorage.getItem(ROUNDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RoundRecord[];
      if (Array.isArray(parsed)) {
        return parsed
          .filter((r) => r && typeof r.id === 'string' && typeof r.waveReached === 'number')
          .sort((a, b) => (b.playedAt || 0) - (a.playedAt || 0))
          .slice(0, 100);
      }
    }
  } catch {
    // Ignore corrupt local history
  }
  return [];
}

function persistLocalRounds(rounds: RoundRecord[]): void {
  localStorage.setItem(ROUNDS_STORAGE_KEY, JSON.stringify(rounds.slice(0, 100)));
}

function mergeRoundLists(a: RoundRecord[], b: RoundRecord[]): RoundRecord[] {
  const byId = new Map<string, RoundRecord>();
  for (const r of [...a, ...b]) {
    if (!r?.id) continue;
    const prev = byId.get(r.id);
    if (!prev || r.playedAt >= prev.playedAt) {
      byId.set(r.id, r);
    }
  }
  return [...byId.values()].sort((x, y) => y.playedAt - x.playedAt).slice(0, 100);
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'modes';
    }
    return 'title';
  });
  const [activeMode, setActiveMode] = useState<GameModeId>('story');
  const [save, setSave] = useState<PlayerSave>(loadLocalSave);
  const [rounds, setRounds] = useState<RoundRecord[]>(loadLocalRounds);
  const [banner, setBanner] = useState<BannerState>(() => computeBannerForTimestamp(Date.now()));
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [remainingMs, setRemainingMs] = useState(banner.remainingMs);
  const [isSummoning, setIsSummoning] = useState(false);

  const [servers, setServers] = useState<ServerChannel[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const pwa = usePWAStatus();

  const wsRef = useRef<WebSocket | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveRef = useRef<PlayerSave>(save);
  saveRef.current = save;
  const roundsRef = useRef<RoundRecord[]>(rounds);
  roundsRef.current = rounds;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const handleSaveOnDevice = useCallback(() => {
    try {
      persistLocalSave(saveRef.current);
      persistLocalRounds(roundsRef.current);
      showToast('تم حفظ تقدمك على هذا الجهاز');
    } catch (error) {
      console.error('Unable to save local player progress:', error);
      showToast('تعذّر حفظ التقدم على الجهاز. تأكد من توفر مساحة تخزين.');
    }
  }, [showToast]);

  // Sync body state attribute for accessibility & testability
  useEffect(() => {
    if (screen === 'title') document.body.dataset.state = 'title';
    else if (screen === 'battle') document.body.dataset.state = 'playing';
    else document.body.dataset.state = 'lobby';
  }, [screen]);

  // Persist save locally on every update
  useEffect(() => {
    try {
      persistLocalSave(save);
    } catch (error) {
      console.error('Unable to persist the local player save:', error);
      showToast('تعذّر حفظ التقدم على الجهاز. تأكد من توفر مساحة تخزين.');
    }
  }, [save, showToast]);

  useEffect(() => {
    if (!navigator.storage?.persist) return;
    navigator.storage.persist().then((persisted) => {
      if (!persisted) console.warn('Persistent browser storage was not granted.');
    }).catch((error: unknown) => {
      console.warn('Unable to request persistent browser storage:', error);
    });
  }, []);

  // Persist match history locally on every update
  useEffect(() => {
    try {
      persistLocalRounds(rounds);
    } catch (error) {
      console.warn('Unable to persist local match history:', error);
    }
  }, [rounds]);

  // Fetch authoritative banner from server on boot
  const refreshBanner = useCallback(async () => {
    try {
      const res = await fetch('/api/banner');
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.serverTime === 'number') {
        setClockOffsetMs(data.serverTime - Date.now());
      }
      setBanner(data);
      setRemainingMs(Math.max(0, data.endsAt - (data.serverTime ?? Date.now())));
    } catch {
      setBanner(computeBannerForTimestamp(Date.now()));
    }
  }, []);

  useEffect(() => {
    refreshBanner();
  }, [refreshBanner]);

  // Live 1-second countdown synced to server 5-minute rotation
  useEffect(() => {
    const id = window.setInterval(() => {
      const syncedNow = Date.now() + clockOffsetMs;
      if (syncedNow >= banner.endsAt) {
        const next = computeBannerForTimestamp(syncedNow);
        setBanner(next);
        setRemainingMs(next.remainingMs);
        refreshBanner();
      } else {
        setRemainingMs(Math.max(0, banner.endsAt - syncedNow));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [banner.endsAt, clockOffsetMs, refreshBanner]);

  // Fetch public leaderboard entries and include this device's current player locally.
  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    const merged = new Map<string, LeaderboardRecord>();
    try {
      const cloudRows = await fetchCloudLeaderboard();
      for (const row of cloudRows) {
        merged.set(row.uid, row);
      }
    } catch {
      // Non-fatal; server leaderboard fallback below remains active
    }

    try {
      const res = await fetch('/api/leaderboard');
      if (res.ok) {
        const data = await res.json();
        for (const row of (data.entries || []) as LeaderboardRecord[]) {
          const prev = merged.get(row.uid);
          if (!prev || row.powerScore > prev.powerScore) {
            merged.set(row.uid, row);
          }
        }
      }
    } catch {
      // ignore
    }

    // Ensure the current player sees their own live stats in the ranking
    const curr = saveRef.current;
    const selfScore = calculatePowerScore(curr);
    const selfRow: LeaderboardRecord = {
      uid: curr.uid,
      displayName: curr.displayName,
      serverId: curr.serverId,
      modeId: activeMode,
      bestWave: curr.bestWave,
      totalWins: curr.totalWins,
      totalRounds: curr.totalRounds ?? roundsRef.current.length,
      ownedCount: Object.keys(curr.ownedUnits || {}).length,
      powerScore: selfScore,
      leadUnitId: curr.teamUnitIds[0] || 'goku_base',
      updatedAt: curr.updatedAt,
    };
    const existingSelf = merged.get(curr.uid);
    if (!existingSelf || selfRow.powerScore >= existingSelf.powerScore) {
      merged.set(curr.uid, selfRow);
    }

    setLeaderboard([...merged.values()].sort((a, b) => b.powerScore - a.powerScore).slice(0, 60));
    setLeaderboardLoading(false);
  }, [activeMode]);

  useEffect(() => {
    if (screen === 'servers') refreshLeaderboard();
  }, [screen, refreshLeaderboard]);

  // Real-time WebSocket Server Connection
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closedByUnmount) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        ws.send(
          JSON.stringify({
            type: 'server:join',
            serverId: saveRef.current.serverId,
            displayName: saveRef.current.displayName,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.type === 'server:init') {
            if (Array.isArray(payload.servers)) setServers(payload.servers);
            if (payload.banner) setBanner(payload.banner);
            if (Array.isArray(payload.messages)) setMessages(payload.messages);
          } else if (payload.type === 'servers:update') {
            if (Array.isArray(payload.servers)) setServers(payload.servers);
          } else if (payload.type === 'chat:message' && payload.message) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === payload.message.id)) return prev;
              return [...prev.slice(-59), payload.message];
            });
          } else if (payload.type === 'banner:rotated' && payload.banner) {
            setBanner(payload.banner);
            setRemainingMs(payload.banner.remainingMs);
            showToast(`تجدد البانر! متاح الآن: ${payload.banner.bannerNameAr}`);
          }
        } catch {
          // ignore invalid packets
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        wsRef.current = null;
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closedByUnmount = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
    // Keep socket open for app lifetime; server switches send server:join
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ownedUnitIds = useMemo(() => new Set(Object.keys(save.ownedUnits)), [save.ownedUnits]);
  const onlineTotal = useMemo(
    () => Math.max(1, servers.reduce((acc, s) => acc + s.onlineCount, 0)),
    [servers]
  );

  // Actions
  const handleSummon = async (count: 1 | 10): Promise<SummonResult[] | null> => {
    const cost = count === 10 ? SUMMON_COST_X10 : SUMMON_COST_X1;
    if (save.gems < cost || isSummoning) return null;
    setIsSummoning(true);

    try {
      let pulled: SummonResult[] = [];
      let nextPity = save.pityCount;

      try {
        const res = await fetch('/api/summon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count,
            pityCount: save.pityCount,
            ownedUnitIds: [...ownedUnitIds],
            serverId: save.serverId,
            displayName: save.displayName,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          pulled = data.results;
          nextPity = data.nextPity;
          if (data.banner) setBanner(data.banner);
        }
      } catch {
        // Fallback if server API temporarily unreachable
      }

      if (pulled.length === 0) {
        const tempOwned = new Set(ownedUnitIds);
        for (let i = 0; i < count; i++) {
          const out = rollSingleSummon(banner, nextPity, tempOwned);
          pulled.push(out.result);
          nextPity = out.nextPity;
          tempOwned.add(out.result.unitId);
        }
      }

      const bestRarity = pulled.some((r) => r.rarity === 'secret')
        ? 'secret'
        : pulled.some((r) => r.rarity === 'mythic')
          ? 'mythic'
          : pulled.some((r) => r.rarity === 'legendary')
            ? 'legendary'
            : 'rare';
      sound.playSummon(bestRarity);

      setSave((prev) => {
        const nextOwned = { ...prev.ownedUnits };
        for (const r of pulled) {
          const curr = nextOwned[r.unitId];
          if (curr) {
            nextOwned[r.unitId] = { ...curr, copies: curr.copies + 1 };
          } else {
            nextOwned[r.unitId] = {
              unitId: r.unitId,
              level: 1,
              stars: 1,
              traitId: null,
              copies: 1,
              obtainedAt: Date.now(),
            };
          }
        }
        const next: PlayerSave = {
          ...prev,
          gems: prev.gems - cost,
          pityCount: nextPity,
          totalSummons: prev.totalSummons + count,
          ownedUnits: nextOwned,
          updatedAt: Date.now(),
        };
        return next;
      });

      return pulled;
    } finally {
      setIsSummoning(false);
    }
  };

  const handleToggleEquip = (unitId: string) => {
    setSave((prev) => {
      if (!prev.ownedUnits[unitId]) return prev;
      const exists = prev.teamUnitIds.includes(unitId);
      let nextTeam: string[];
      if (exists) {
        if (prev.teamUnitIds.length <= 1) {
          showToast('يجب إبقاء بطل واحد على الأقل في الفريق');
          return prev;
        }
        nextTeam = prev.teamUnitIds.filter((id) => id !== unitId);
      } else {
        if (prev.teamUnitIds.length >= MAX_TEAM_SIZE) {
          showToast(`الحد الأقصى للفريق هو ${MAX_TEAM_SIZE} شخصيات`);
          return prev;
        }
        nextTeam = [...prev.teamUnitIds, unitId];
      }
      const next = { ...prev, teamUnitIds: nextTeam, updatedAt: Date.now() };
      return next;
    });
  };

  const handleLevelUp = (unitId: string) => {
    setSave((prev) => {
      const owned = prev.ownedUnits[unitId];
      const def = UNIT_MAP[unitId];
      if (!owned || !def || owned.level >= MAX_UNIT_LEVEL) return prev;
      const cost = getLevelUpCost(owned.level, def.rarity);
      if (prev.coins < cost) return prev;
      sound.playUpgrade();
      const next: PlayerSave = {
        ...prev,
        coins: prev.coins - cost,
        ownedUnits: {
          ...prev.ownedUnits,
          [unitId]: { ...owned, level: owned.level + 1 },
        },
        updatedAt: Date.now(),
      };
      return next;
    });
  };

  const handleAscendStar = (unitId: string) => {
    setSave((prev) => {
      const owned = prev.ownedUnits[unitId];
      if (!owned || owned.stars >= MAX_UNIT_STARS) return prev;
      const cost = getStarAscensionCost(owned.stars);
      if (owned.copies < cost.copies + 1 || prev.soulShards < cost.shards || prev.coins < cost.coins) {
        return prev;
      }
      sound.playUpgrade();
      const next: PlayerSave = {
        ...prev,
        coins: prev.coins - cost.coins,
        soulShards: prev.soulShards - cost.shards,
        ownedUnits: {
          ...prev.ownedUnits,
          [unitId]: {
            ...owned,
            stars: owned.stars + 1,
            copies: owned.copies - cost.copies,
          },
        },
        updatedAt: Date.now(),
      };
      showToast(`تم رفع نجوم ${UNIT_MAP[unitId]?.nameAr || ''} إلى ★${owned.stars + 1}!`);
      return next;
    });
  };

  const handleRerollTrait = (unitId: string) => {
    setSave((prev) => {
      const owned = prev.ownedUnits[unitId];
      if (!owned || prev.rerolls < 1) return prev;
      const newTrait = rollTrait();
      sound.playSummon(newTrait.rarity === 'mythic' ? 'mythic' : newTrait.rarity === 'legendary' ? 'legendary' : 'rare');
      showToast(`حصلت على سمة: ${newTrait.nameAr} (${newTrait.descAr})`);
      const next: PlayerSave = {
        ...prev,
        rerolls: prev.rerolls - 1,
        ownedUnits: {
          ...prev.ownedUnits,
          [unitId]: { ...owned, traitId: newTrait.id },
        },
        updatedAt: Date.now(),
      };
      return next;
    });
  };

  const handleTransformUnit = (unitId: string) => {
    setSave((prev) => {
      const def = UNIT_MAP[unitId];
      if (!def || !def.transformInto || !def.transformCost) return prev;
      const targetId = def.transformInto;
      if (prev.ownedUnits[targetId]) return prev;
      if (prev.coins < def.transformCost.coins || prev.soulShards < def.transformCost.shards) return prev;

      const targetDef = UNIT_MAP[targetId];
      sound.playSummon(targetDef.rarity);
      showToast(`تم فتح التحول كشخصية مستقلة: ${targetDef.nameAr}!`);
      const next: PlayerSave = {
        ...prev,
        coins: prev.coins - def.transformCost.coins,
        soulShards: prev.soulShards - def.transformCost.shards,
        ownedUnits: {
          ...prev.ownedUnits,
          [targetId]: {
            unitId: targetId,
            level: 1,
            stars: 1,
            traitId: null,
            copies: 1,
            obtainedAt: Date.now(),
          },
        },
        updatedAt: Date.now(),
      };
      return next;
    });
  };

  const handleJoinServer = (serverId: string) => {
    setSave((prev) => {
      const next = { ...prev, serverId, updatedAt: Date.now() };
      return next;
    });
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'server:join',
          serverId,
          displayName: saveRef.current.displayName,
        })
      );
    }
    showToast('تم الانتقال إلى السيرفر بنجاح');
  };

  const handleChangeDisplayName = (name: string) => {
    setSave((prev) => {
      const next = { ...prev, displayName: name, updatedAt: Date.now() };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'server:join', serverId: next.serverId, displayName: name })
        );
      }
      return next;
    });
    showToast(`تم تحديث الاسم إلى ${name}`);
  };

  const handleSendMessage = (text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:send',
          displayName: saveRef.current.displayName,
          text,
        })
      );
    }
  };

  const handleFinishRun = (
    victory: boolean,
    modeId: GameModeId,
    waveReached: number,
    rewards: { gems: number; coins: number; shards: number; rerolls: number },
    stats: { kills: number; durationSec: number }
  ) => {
    const now = Date.now();
    const currentSave = saveRef.current;
    const roundRecord: RoundRecord = {
      id: `r_${now}_${Math.random().toString(36).slice(2, 7)}`,
      uid: currentSave.uid,
      modeId,
      waveReached,
      victory,
      gemsEarned: rewards.gems,
      coinsEarned: rewards.coins,
      shardsEarned: rewards.shards,
      rerollsEarned: rewards.rerolls,
      kills: stats.kills,
      durationSec: stats.durationSec,
      playedAt: now,
    };

    setRounds((prev) => mergeRoundLists([roundRecord], prev));

    setSave((prev) => {
      const next: PlayerSave = {
        ...prev,
        gems: prev.gems + rewards.gems,
        coins: prev.coins + rewards.coins,
        soulShards: prev.soulShards + rewards.shards,
        rerolls: prev.rerolls + rewards.rerolls,
        totalWins: prev.totalWins + (victory ? 1 : 0),
        totalRounds: (prev.totalRounds ?? roundsRef.current.length) + 1,
        bestWave: Math.max(prev.bestWave, waveReached),
        updatedAt: now,
      };
      return next;
    });
  };

  if (screen === 'title') {
    return (
      <TitleScreen
        onStart={() => setScreen('modes')}
        onOpenSummon={() => setScreen('summon')}
        onSave={handleSaveOnDevice}
        isFullscreen={pwa.isFullscreen}
        onToggleFullscreen={pwa.toggleFullscreen}
        onlineTotal={onlineTotal}
        ownedCount={ownedUnitIds.size}
        totalUnits={UNITS.length}
      />
    );
  }

  if (screen === 'battle') {
    return (
      <BattleView
        modeId={activeMode}
        save={save}
        onSave={handleSaveOnDevice}
        isFullscreen={pwa.isFullscreen}
        onToggleFullscreen={pwa.toggleFullscreen}
        onExit={() => setScreen('modes')}
        onFinishRun={handleFinishRun}
      />
    );
  }

  const navItems: { id: AppScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'modes', label: 'المودات', icon: <Swords className="w-4 h-4" /> },
    { id: 'summon', label: 'Summon', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'units', label: 'الترقيات', icon: <Zap className="w-4 h-4" /> },
    { id: 'index', label: 'الدليل', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'servers', label: 'السيرفرات', icon: <Server className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0b1020] text-[#f1f5f9] flex flex-col">
      {/* Clean Single-Row Top Bar */}
      <header className="sticky top-0 z-30 bg-[#10182d] border-b-2 border-[#2c3b62]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setScreen('title')}
            className="text-base sm:text-lg font-black text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            أنمي بيكسل <span className="text-[#f5b935]">TD</span>
          </button>

          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
            {navItems.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScreen(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-[#f5b935] border-b-2 border-[#f5b935]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 text-xs font-bold tabular-nums">
            <span className="hidden lg:inline-flex items-center gap-1 text-[#38bdf8]">
              <Gem className="w-3.5 h-3.5" />
              {save.gems.toLocaleString('en-US')}
            </span>
            <span className="hidden lg:inline-flex items-center gap-1 text-[#f5b935]">
              <Coins className="w-3.5 h-3.5" />
              {save.coins.toLocaleString('en-US')}
            </span>
            <button
              type="button"
              onClick={() => setScreen('summon')}
              className="hidden md:inline text-slate-300 hover:text-white font-mono whitespace-nowrap cursor-pointer"
              title="وقت تجدد بانر الاستدعاء"
              dir="ltr"
            >
              {formatCountdownMs(remainingMs)}
            </button>
            <button
              type="button"
              onClick={pwa.toggleFullscreen}
              className="anime-btn bg-[#16213e] border border-[#38bdf8]/70 text-[#38bdf8] p-1.5 cursor-pointer"
              title={pwa.isFullscreen ? 'إنهاء ملء الشاشة' : 'وضع ملء الشاشة الأفقي'}
              aria-label={pwa.isFullscreen ? 'إنهاء ملء الشاشة' : 'تفعيل ملء الشاشة الأفقي'}
            >
              {pwa.isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleSaveOnDevice}
              className="anime-btn bg-[#f5b935] text-[#090d1a] px-2.5 py-1.5 font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="حفظ التقدم على هذا الجهاز"
            >
              <Save className="w-3.5 h-3.5" />
              <span>حفظ</span>
            </button>
          </div>
        </div>
      </header>

      {!pwa.isOnline && (
        <div className="bg-[#450a0a] border-b border-[#ef4444]/60 px-4 py-1.5 text-center text-xs font-bold text-[#fecaca] flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          <span>لا يوجد اتصال بالإنترنت — تقدمك محفوظ على هذا الجهاز</span>
        </div>
      )}

      {/* Mobile Currency Bar */}
      <div className="md:hidden bg-[#0e1528] border-b border-[#243254] px-4 py-2 flex items-center justify-between text-xs font-bold tabular-nums">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1 text-[#38bdf8]">
            <Gem className="w-3.5 h-3.5" />
            {save.gems}
          </span>
          <span className="inline-flex items-center gap-1 text-[#f5b935]">
            <Coins className="w-3.5 h-3.5" />
            {save.coins}
          </span>
          <span className="inline-flex items-center gap-1 text-[#c084fc]">
            <Users className="w-3.5 h-3.5" />
            {onlineTotal}
          </span>
        </div>
        <span className="font-mono text-[#fde68a]">{formatCountdownMs(remainingMs)}</span>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {screen === 'modes' && (
          <ModesView
            onSelectMode={(modeId) => {
              setActiveMode(modeId);
              setScreen('battle');
            }}
            bestWave={save.bestWave}
            totalWins={save.totalWins}
            teamUnitIds={save.teamUnitIds}
          />
        )}

        {screen === 'summon' && (
          <SummonView
            banner={banner}
            remainingMs={remainingMs}
            gems={save.gems}
            pityCount={save.pityCount}
            ownedUnitIds={ownedUnitIds}
            isSummoning={isSummoning}
            onSummon={handleSummon}
          />
        )}

        {screen === 'units' && (
          <UnitsView
            save={save}
            onToggleEquip={handleToggleEquip}
            onLevelUp={handleLevelUp}
            onAscendStar={handleAscendStar}
            onRerollTrait={handleRerollTrait}
            onTransformUnit={handleTransformUnit}
          />
        )}

        {screen === 'index' && (
          <UnitsView
            save={save}
            indexMode
            onToggleEquip={handleToggleEquip}
            onLevelUp={handleLevelUp}
            onAscendStar={handleAscendStar}
            onRerollTrait={handleRerollTrait}
            onTransformUnit={handleTransformUnit}
          />
        )}

        {screen === 'servers' && (
          <ServersView
            servers={servers}
            activeServerId={save.serverId}
            wsConnected={wsConnected}
            displayName={save.displayName}
            currentUid={save.uid}
            onChangeDisplayName={handleChangeDisplayName}
            onJoinServer={handleJoinServer}
            messages={messages}
            onSendMessage={handleSendMessage}
            leaderboard={leaderboard}
            leaderboardLoading={leaderboardLoading}
            onRefreshLeaderboard={refreshLeaderboard}
            rounds={rounds}
          />
        )}
      </main>

      {/* Subtle toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#16213e] border-2 border-[#f5b935] text-white text-sm font-bold px-5 py-2.5 shadow-[0_4px_0_#070b17]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
