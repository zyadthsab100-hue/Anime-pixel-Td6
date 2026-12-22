import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CloudCheck,
  Coins,
  Gem,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Server,
  Settings,
  Smartphone,
  Sparkles,
  Swords,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { BattleView } from './components/BattleView';
import { InstallGate } from './components/InstallGate';
import { ModesView } from './components/ModesView';
import { PlayStoreModal } from './components/PlayStoreModal';
import { ServersView } from './components/ServersView';
import { SettingsView } from './components/SettingsView';
import { SummonView } from './components/SummonView';
import { TitleScreen } from './components/TitleScreen';
import { UnitsView } from './components/UnitsView';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  auth,
  fetchCloudLeaderboard,
  loadPlayerFromCloud,
  loadRoundsFromCloud,
  savePlayerToCloud,
  saveRoundToCloud,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
} from './firebase';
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
  getNameChangeCooldownRemaining,
  getStarAscensionCost,
  rollSingleSummon,
  rollTrait,
} from './game/rules';
import { sound } from './game/sound';
import { LanguageToggle, useLanguage } from './i18n';
import {
  AppScreen,
  BannerState,
  ChatMessage,
  GameModeId,
  LeaderboardRecord,
  OwnedUnit,
  PlayerSave,
  RoundRecord,
  ServerChannel,
  SummonResult,
} from './game/types';

const STORAGE_KEY = 'anime_pixel_td_save_v1';
const ROUNDS_STORAGE_KEY = 'anime_pixel_td_rounds_v1';

function loadLocalSave(): PlayerSave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerSave;
      if (parsed && parsed.ownedUnits && Array.isArray(parsed.teamUnitIds)) {
        return {
          ...parsed,
          displayNameChangedAt:
            Number.isFinite(parsed.displayNameChangedAt) ? parsed.displayNameChangedAt : 0,
          totalRounds: typeof parsed.totalRounds === 'number' ? parsed.totalRounds : 0,
        };
      }
    }
  } catch {
    // Ignore corrupt local save
  }
  const guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
  return createInitialPlayerSave(guestId, 'مستدعٍ جديد', 'me');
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

function mergeOwnedUnits(
  a: Record<string, OwnedUnit>,
  b: Record<string, OwnedUnit>
): Record<string, OwnedUnit> {
  const merged: Record<string, OwnedUnit> = { ...a };
  for (const [id, unit] of Object.entries(b)) {
    const prev = merged[id];
    if (!prev) {
      merged[id] = unit;
    } else {
      merged[id] = {
        ...prev,
        level: Math.max(prev.level, unit.level),
        stars: Math.max(prev.stars, unit.stars),
        copies: Math.max(prev.copies, unit.copies),
        traitId: unit.traitId || prev.traitId,
        obtainedAt: Math.min(prev.obtainedAt || Date.now(), unit.obtainedAt || Date.now()),
      };
    }
  }
  return merged;
}

function mergePlayerSaves(
  local: PlayerSave,
  cloud: PlayerSave,
  uid: string,
  fallbackName?: string | null
): { merged: PlayerSave; shouldPushCloud: boolean } {
  const isSameUser = local.uid === uid;
  const isGuestUpgrade = local.uid.startsWith('guest_');
  const localNewer = (local.updatedAt || 0) > (cloud.updatedAt || 0);
  const localNameNewer =
    (local.displayNameChangedAt ?? 0) > (cloud.displayNameChangedAt ?? 0);

  if (!isSameUser && !isGuestUpgrade) {
    return { merged: cloud, shouldPushCloud: false };
  }

  // Always preserve union of unlocked heroes and highest stats when merging guest or same-account offline play
  const mergedUnits = mergeOwnedUnits(cloud.ownedUnits, local.ownedUnits);
  const hadExtraLocalUnit = Object.keys(mergedUnits).length > Object.keys(cloud.ownedUnits).length;
  const hadHigherProgress =
    local.bestWave > cloud.bestWave ||
    local.totalWins > cloud.totalWins ||
    (local.totalRounds ?? 0) > (cloud.totalRounds ?? 0) ||
    local.totalSummons > cloud.totalSummons;

  if (!isSameUser && isGuestUpgrade && !hadExtraLocalUnit && !hadHigherProgress && local.totalSummons === 0 && (local.totalRounds ?? 0) === 0) {
    // Untouched default guest save — just load the player's permanent cloud save
    return { merged: cloud, shouldPushCloud: false };
  }

  const pickNewer = localNewer || hadHigherProgress;
  const mergedTeam = (pickNewer ? local.teamUnitIds : cloud.teamUnitIds).filter((id) => mergedUnits[id]);
  const finalTeam = mergedTeam.length > 0 ? mergedTeam.slice(0, MAX_TEAM_SIZE) : Object.keys(mergedUnits).slice(0, 3);

  const merged: PlayerSave = {
    uid,
    displayName:
      (localNameNewer ? local.displayName : cloud.displayName || fallbackName || local.displayName || 'لاعب').slice(0, 40),
    displayNameChangedAt: Math.max(local.displayNameChangedAt ?? 0, cloud.displayNameChangedAt ?? 0),
    serverId: pickNewer ? local.serverId : cloud.serverId,
    gems: pickNewer ? Math.max(local.gems, cloud.gems) : cloud.gems,
    coins: pickNewer ? Math.max(local.coins, cloud.coins) : cloud.coins,
    rerolls: pickNewer ? Math.max(local.rerolls, cloud.rerolls) : cloud.rerolls,
    soulShards: pickNewer ? Math.max(local.soulShards, cloud.soulShards) : cloud.soulShards,
    pityCount: pickNewer ? local.pityCount : cloud.pityCount,
    totalSummons: Math.max(local.totalSummons, cloud.totalSummons),
    totalWins: Math.max(local.totalWins, cloud.totalWins),
    totalRounds: Math.max(local.totalRounds ?? 0, cloud.totalRounds ?? 0),
    bestWave: Math.max(local.bestWave, cloud.bestWave),
    teamUnitIds: finalTeam,
    ownedUnits: mergedUnits,
    createdAt: Math.min(local.createdAt || Date.now(), cloud.createdAt || Date.now()),
    updatedAt: Math.max(local.updatedAt || 0, cloud.updatedAt || 0, Date.now()),
  };

  return {
    merged,
    shouldPushCloud: Boolean(localNewer || localNameNewer || hadExtraLocalUnit || hadHigherProgress),
  };
}

export default function App() {
  const { t } = useLanguage();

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
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [toast, setToast] = useState<string | null>(null);
  const [showPlayStore, setShowPlayStore] = useState(false);

  const pwa = usePWAInstall();

  const wsRef = useRef<WebSocket | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveRef = useRef<PlayerSave>(save);
  saveRef.current = save;
  const roundsRef = useRef<RoundRecord[]>(rounds);
  roundsRef.current = rounds;
  const cloudFlushTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  // Sync body state attribute for accessibility & testability
  useEffect(() => {
    if (screen === 'title') document.body.dataset.state = 'title';
    else if (screen === 'battle') document.body.dataset.state = 'playing';
    else document.body.dataset.state = 'lobby';
  }, [screen]);

  // Persist save locally on every update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }, [save]);

  // Persist match history locally on every update
  useEffect(() => {
    try {
      localStorage.setItem(ROUNDS_STORAGE_KEY, JSON.stringify(rounds.slice(0, 100)));
    } catch {
      // Ignore storage quota errors
    }
  }, [rounds]);

  // Immediate or debounced sync to Firestore + Server leaderboard
  const syncLeaderboard = useCallback(
    async (current: PlayerSave, modeId: GameModeId = 'story', immediate = false) => {
      const powerScore = calculatePowerScore(current);
      const leadUnitId = current.teamUnitIds[0] || 'goku_base';
      const ownedCount = Object.keys(current.ownedUnits || {}).length;
      const totalRounds = current.totalRounds ?? roundsRef.current.length;

      fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: current.uid,
          displayName: current.displayName,
          serverId: current.serverId,
          modeId,
          bestWave: current.bestWave,
          totalWins: current.totalWins,
          totalRounds,
          ownedCount,
          powerScore,
          leadUnitId,
        }),
      }).catch(() => {});

      const activeUser = auth.currentUser;
      if (!activeUser || !activeUser.emailVerified || activeUser.uid !== current.uid) {
        return;
      }

      const pushNow = () => {
        setCloudSyncState('saving');
        savePlayerToCloud({ ...current, totalRounds }, modeId)
          .then(() => setCloudSyncState('saved'))
          .catch(() => setCloudSyncState('idle'));
      };

      if (cloudFlushTimerRef.current) {
        window.clearTimeout(cloudFlushTimerRef.current);
        cloudFlushTimerRef.current = null;
      }

      if (immediate) {
        pushNow();
      } else {
        cloudFlushTimerRef.current = window.setTimeout(pushNow, 900);
      }
    },
    []
  );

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

  // Persistent Firebase Auth listener — restores forever without asking to sign in again
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      if (user) {
        setIsSignedIn(true);
        setAuthEmail(user.email || user.displayName || t('مستخدم'));
        try {
          const [cloudSave, cloudRounds] = await Promise.all([
            loadPlayerFromCloud(user.uid).catch(() => null),
            loadRoundsFromCloud(user.uid, 50).catch(() => [] as RoundRecord[]),
          ]);

          const localNow = saveRef.current;
          const localRounds = roundsRef.current;
          let finalSave: PlayerSave;
          let shouldPush = false;

          if (cloudSave) {
            const result = mergePlayerSaves(localNow, cloudSave, user.uid, user.displayName);
            finalSave = result.merged;
            shouldPush = result.shouldPushCloud;
          } else {
            finalSave = {
              ...localNow,
              uid: user.uid,
              displayName: (user.displayName || localNow.displayName || 'لاعب').slice(0, 40),
              totalRounds: Math.max(localNow.totalRounds ?? 0, localRounds.length),
              updatedAt: Date.now(),
            };
            shouldPush = true;
          }

          // Merge played rounds history permanently (preserving guest rounds played prior to login)
          const cloudRoundIds = new Set(cloudRounds.map((r) => r.id));
          const pendingUploadRounds = localRounds
            .filter((r) => !cloudRoundIds.has(r.id) && (r.uid === user.uid || r.uid.startsWith('guest_')))
            .slice(0, 15)
            .map((r) => ({ ...r, uid: user.uid }));

          const mergedRounds = mergeRoundLists(
            cloudRounds,
            localRounds.map((r) => (r.uid.startsWith('guest_') ? { ...r, uid: user.uid } : r))
          );

          finalSave = {
            ...finalSave,
            totalRounds: Math.max(finalSave.totalRounds ?? 0, mergedRounds.length),
          };

          setSave(finalSave);
          setRounds(mergedRounds);

          if (shouldPush || !cloudSave) {
            setCloudSyncState('saving');
            await savePlayerToCloud(finalSave, activeMode);
            setCloudSyncState('saved');
          } else {
            setCloudSyncState('saved');
            // Still ensure server leaderboard mirrors cloud profile
            syncLeaderboard(finalSave, activeMode, false);
          }

          if (pendingUploadRounds.length > 0) {
            Promise.allSettled(pendingUploadRounds.map((r) => saveRoundToCloud(user.uid, r))).catch(() => {});
          }

          showToast(
            mergedRounds.length > 0
              ? t(`تم استعادة حسابك و${mergedRounds.length} جولة محفوظة تلقائياً`)
              : t('تم تسجيل دخولك الدائم وحفظ بياناتك في السحابة')
          );
        } catch {
          // Non-fatal; local save stays active
          setCloudSyncState('idle');
        }
      } else {
        setIsSignedIn(false);
        setAuthEmail(null);
        setCloudSyncState('idle');
      }
      setAuthReady(true);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast]);

  // Fetch merged permanent leaderboard (Firestore + Server + live self row)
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
  }, [screen, refreshLeaderboard, isSignedIn]);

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
            showToast(t(`تجدد البانر! متاح الآن: ${payload.banner.bannerNameAr}`));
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
        syncLeaderboard(next, activeMode);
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
          showToast(t('يجب إبقاء بطل واحد على الأقل في الفريق'));
          return prev;
        }
        nextTeam = prev.teamUnitIds.filter((id) => id !== unitId);
      } else {
        if (prev.teamUnitIds.length >= MAX_TEAM_SIZE) {
          showToast(t(`الحد الأقصى للفريق هو ${MAX_TEAM_SIZE} شخصيات`));
          return prev;
        }
        nextTeam = [...prev.teamUnitIds, unitId];
      }
      const next = { ...prev, teamUnitIds: nextTeam, updatedAt: Date.now() };
      syncLeaderboard(next, activeMode);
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
      syncLeaderboard(next, activeMode);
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
      showToast(t(`تم رفع نجوم ${UNIT_MAP[unitId]?.nameAr || ''} إلى ★${owned.stars + 1}!`));
      syncLeaderboard(next, activeMode);
      return next;
    });
  };

  const handleRerollTrait = (unitId: string) => {
    setSave((prev) => {
      const owned = prev.ownedUnits[unitId];
      if (!owned || prev.rerolls < 1) return prev;
      const newTrait = rollTrait();
      sound.playSummon(newTrait.rarity === 'mythic' ? 'mythic' : newTrait.rarity === 'legendary' ? 'legendary' : 'rare');
      showToast(t(`حصلت على سمة: ${newTrait.nameAr} (${newTrait.descAr})`));
      const next: PlayerSave = {
        ...prev,
        rerolls: prev.rerolls - 1,
        ownedUnits: {
          ...prev.ownedUnits,
          [unitId]: { ...owned, traitId: newTrait.id },
        },
        updatedAt: Date.now(),
      };
      syncLeaderboard(next, activeMode);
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
      showToast(t(`تم فتح التحول كشخصية مستقلة: ${targetDef.nameAr}!`));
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
      syncLeaderboard(next, activeMode, true);
      return next;
    });
  };

  const handleJoinServer = (serverId: string) => {
    setSave((prev) => {
      const next = { ...prev, serverId, updatedAt: Date.now() };
      syncLeaderboard(next, activeMode);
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
    showToast(t('تم الانتقال إلى السيرفر بنجاح'));
  };

  const handleChangeDisplayName = (name: string) => {
    const trimmedName = name.trim().slice(0, 32);
    if (!trimmedName || trimmedName === save.displayName) return;
    if (getNameChangeCooldownRemaining(save.displayNameChangedAt ?? 0) > 0) {
      showToast(t('يمكنك تغيير اسمك مرة واحدة كل 7 أيام.'));
      return;
    }

    const changedAt = Date.now();
    setSave((prev) => {
      if (getNameChangeCooldownRemaining(prev.displayNameChangedAt ?? 0) > 0) return prev;
      const next = {
        ...prev,
        displayName: trimmedName,
        displayNameChangedAt: changedAt,
        updatedAt: changedAt,
      };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'server:join', serverId: next.serverId, displayName: trimmedName })
        );
      }
      syncLeaderboard(next, activeMode, true);
      return next;
    });
    showToast(t(`تم تحديث الاسم إلى ${trimmedName}`));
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
      // Flush profile + leaderboard immediately, then store immutable round record forever
      syncLeaderboard(next, modeId, true);
      if (auth.currentUser && auth.currentUser.emailVerified && auth.currentUser.uid === next.uid) {
        saveRoundToCloud(next.uid, roundRecord).catch(() => {});
      }
      return next;
    });
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      showToast(t('تعذّر إكمال تسجيل الدخول حالياً'));
    }
  };

  if (!pwa.isInstalled) {
    return (
      <InstallGate
        isInstallable={pwa.isInstallable}
        isIOS={pwa.isIOS}
        isAndroid={pwa.isAndroid}
        totalUnits={UNITS.length}
        onInstall={pwa.install}
      />
    );
  }

  if (screen === 'title') {
    return (
      <>
        <TitleScreen
          onStart={() => setScreen('modes')}
          onOpenSummon={() => setScreen('summon')}
          onOpenPlayStore={() => setShowPlayStore(true)}
          isFullscreen={pwa.isFullscreen}
          onToggleFullscreen={pwa.toggleFullscreen}
          onlineTotal={onlineTotal}
          ownedCount={ownedUnitIds.size}
          totalUnits={UNITS.length}
        />
        {showPlayStore && (
          <PlayStoreModal
            onClose={() => setShowPlayStore(false)}
            isInstallable={pwa.isInstallable}
            isInstalled={pwa.isInstalled}
            isIOS={pwa.isIOS}
            isFullscreen={pwa.isFullscreen}
            onInstall={pwa.install}
            onToggleFullscreen={pwa.toggleFullscreen}
          />
        )}
      </>
    );
  }

  if (screen === 'battle') {
    return (
      <BattleView
        modeId={activeMode}
        save={save}
        isFullscreen={pwa.isFullscreen}
        onToggleFullscreen={pwa.toggleFullscreen}
        onExit={() => setScreen('modes')}
        onFinishRun={handleFinishRun}
      />
    );
  }

  const navItems: { id: AppScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'modes', label: t('المودات'), icon: <Swords className="w-4 h-4" /> },
    { id: 'summon', label: t('الاستدعاء'), icon: <Sparkles className="w-4 h-4" /> },
    { id: 'units', label: t('الترقيات'), icon: <Zap className="w-4 h-4" /> },
    { id: 'index', label: t('الدليل'), icon: <BookOpen className="w-4 h-4" /> },
    { id: 'servers', label: t('السيرفرات'), icon: <Server className="w-4 h-4" /> },
    { id: 'settings', label: t('الإعدادات'), icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0b1020] text-[#f1f5f9] flex flex-col">
      {/* Clean Single-Row Top Bar */}
      <header className="sticky top-0 z-30 bg-[#10182d] border-b-2 border-[#2c3b62]">
        <div className="max-w-screen-2xl mx-auto w-full px-4 sm:px-6 min-h-16 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setScreen('title')}
            className="text-base sm:text-lg font-black text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('أنمي بيكسل')} <span className="text-[#f5b935]">TD</span>
          </button>

          <nav className="order-3 w-full xl:order-none xl:w-auto flex flex-wrap items-center justify-center xl:justify-start gap-1 sm:gap-2">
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
            <LanguageToggle />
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
              title={t('وقت تجدد بانر الاستدعاء')}
              dir="ltr"
            >
              {formatCountdownMs(remainingMs)}
            </button>
            <button
              type="button"
              onClick={() => setShowPlayStore(true)}
              className="anime-btn bg-[#16213e] border border-[#10b981]/70 text-[#6ee7b7] px-2.5 py-1.5 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title={t('تثبيت اللعبة على الهاتف')}
              aria-label={t('تثبيت اللعبة على الهاتف')}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('تثبيت')}</span>
            </button>
            <button
              type="button"
              onClick={pwa.toggleFullscreen}
              className="anime-btn bg-[#16213e] border border-[#38bdf8]/70 text-[#38bdf8] p-1.5 cursor-pointer"
              title={t(pwa.isFullscreen ? 'إنهاء ملء الشاشة' : 'وضع ملء الشاشة الأفقي')}
              aria-label={t(pwa.isFullscreen ? 'إنهاء ملء الشاشة' : 'تفعيل ملء الشاشة الأفقي')}
            >
              {pwa.isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => signOutGoogle()}
                className="hidden md:inline-flex items-center gap-1 text-emerald-300 hover:text-white cursor-pointer whitespace-nowrap"
                title={authEmail ? `Saved (${authEmail}) — ${t('خروج')}` : t('خروج')}
              >
                <CloudCheck className="w-4 h-4" />
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              authReady && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="hidden md:inline-flex anime-btn bg-[#38bdf8] text-[#090d1a] px-3 py-1.5 font-black items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t('دخول')}</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      {!pwa.isOnline && (
        <div className="bg-[#450a0a] border-b border-[#ef4444]/60 px-4 py-1.5 text-center text-xs font-bold text-[#fecaca] flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          <span>{t('لا يوجد اتصال بالإنترنت — اللعب مستمر محلياً وسيُحفظ تلقائياً عند العودة')}</span>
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
      <main className="flex-1 max-w-screen-2xl w-full mx-auto px-4 sm:px-6 py-6">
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
            currentUid={save.uid}
            onJoinServer={handleJoinServer}
            messages={messages}
            onSendMessage={handleSendMessage}
            leaderboard={leaderboard}
            leaderboardLoading={leaderboardLoading}
            onRefreshLeaderboard={refreshLeaderboard}
            rounds={rounds}
            isSignedIn={isSignedIn}
            authEmail={authEmail}
            cloudSyncState={cloudSyncState}
            onSignIn={handleSignIn}
          />
        )}

        {screen === 'settings' && (
          <SettingsView
            displayName={save.displayName}
            displayNameChangedAt={save.displayNameChangedAt ?? 0}
            onChangeDisplayName={handleChangeDisplayName}
          />
        )}
      </main>

      {/* Google Play / Fullscreen / Install Modal */}
      {showPlayStore && (
        <PlayStoreModal
          onClose={() => setShowPlayStore(false)}
          isInstallable={pwa.isInstallable}
          isInstalled={pwa.isInstalled}
          isIOS={pwa.isIOS}
          isFullscreen={pwa.isFullscreen}
          onInstall={pwa.install}
          onToggleFullscreen={pwa.toggleFullscreen}
        />
      )}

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
