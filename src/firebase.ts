import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { calculatePowerScore } from './game/rules';
import { GameModeId, LeaderboardRecord, PlayerSave, RoundRecord } from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Force durable local auth persistence so players stay signed in across reloads & PWA relaunches
const authPersistenceReady: Promise<void> = setPersistence(auth, browserLocalPersistence)
  .catch(() => setPersistence(auth, indexedDBLocalPersistence))
  .catch(() => undefined);

// Cache immutable createdAt timestamps per document to avoid redundant getDoc reads on every save
const playerCreatedAtCache = new Map<string, unknown>();
const lbCreatedAtCache = new Map<string, unknown>();

function toMillis(val: unknown, fallback = Date.now()): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || fallback;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function subscribeAuth(cb: (user: User | null) => void) {
  let active = true;
  let unsubscribeInner: (() => void) | null = null;
  authPersistenceReady.finally(() => {
    if (!active) return;
    unsubscribeInner = onAuthStateChanged(auth, cb);
  });
  return () => {
    active = false;
    unsubscribeInner?.();
  };
}

export async function signInWithGoogle(): Promise<User | null> {
  await authPersistenceReady;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string, createAccount: boolean): Promise<User> {
  await authPersistenceReady;
  const normalizedEmail = email.trim();
  const result = createAccount
    ? await createUserWithEmailAndPassword(auth, normalizedEmail, password)
    : await signInWithEmailAndPassword(auth, normalizedEmail, password);
  if (createAccount) await sendEmailVerification(result.user);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  playerCreatedAtCache.clear();
  lbCreatedAtCache.clear();
  await signOut(auth);
}

export async function loadPlayerFromCloud(uid: string): Promise<PlayerSave | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.createdAt) playerCreatedAtCache.set(uid, data.createdAt);
    return {
      uid: String(data.uid || uid),
      displayName: String(data.displayName || 'لاعب').slice(0, 40),
      serverId: String(data.serverId || 'me').slice(0, 32),
      gems: Number(data.gems ?? 0),
      coins: Number(data.coins ?? 0),
      rerolls: Number(data.rerolls ?? 0),
      soulShards: Number(data.soulShards ?? 0),
      pityCount: Number(data.pityCount ?? 0),
      totalSummons: Number(data.totalSummons ?? 0),
      totalWins: Number(data.totalWins ?? 0),
      totalRounds: Number(data.totalRounds ?? 0),
      bestWave: Number(data.bestWave ?? 0),
      teamUnitIds: Array.isArray(data.teamUnitIds) ? data.teamUnitIds.slice(0, 6) : ['goku_base'],
      ownedUnits: typeof data.ownedUnits === 'object' && data.ownedUnits ? data.ownedUnits : {},
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerToCloud(save: PlayerSave, modeId: GameModeId = 'story'): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== save.uid) return;

  const docRef = doc(db, 'players', save.uid);
  const path = `players/${save.uid}`;
  const cleanDisplayName = (save.displayName || user.displayName || 'لاعب').slice(0, 40);
  const cleanServerId = sanitizeId(save.serverId, 'me').slice(0, 32);
  const ownedCount = Object.keys(save.ownedUnits || {}).length;
  const totalRounds = Math.max(0, Math.min(1000000, Math.round(save.totalRounds ?? 0)));

  const payload = {
    uid: save.uid,
    displayName: cleanDisplayName,
    serverId: cleanServerId,
    gems: Math.max(0, Math.min(99999999, Math.round(save.gems))),
    coins: Math.max(0, Math.min(999999999, Math.round(save.coins))),
    rerolls: Math.max(0, Math.min(999999, Math.round(save.rerolls))),
    soulShards: Math.max(0, Math.min(9999999, Math.round(save.soulShards))),
    pityCount: Math.max(0, Math.min(100, Math.round(save.pityCount))),
    totalSummons: Math.max(0, Math.min(1000000, Math.round(save.totalSummons))),
    totalWins: Math.max(0, Math.min(1000000, Math.round(save.totalWins))),
    totalRounds,
    bestWave: Math.max(0, Math.min(10000, Math.round(save.bestWave))),
    teamUnitIds: save.teamUnitIds.slice(0, 6),
    ownedUnits: save.ownedUnits,
    updatedAt: serverTimestamp(),
  };

  try {
    let createdAt = playerCreatedAtCache.get(save.uid);
    if (!createdAt) {
      const existing = await getDoc(docRef);
      if (existing.exists() && existing.data().createdAt) {
        createdAt = existing.data().createdAt;
        playerCreatedAtCache.set(save.uid, createdAt);
      }
    }
    if (createdAt) {
      await setDoc(docRef, { ...payload, createdAt }, { merge: true });
    } else {
      await setDoc(docRef, { ...payload, createdAt: serverTimestamp() });
      const createdSnap = await getDoc(docRef);
      if (createdSnap.exists() && createdSnap.data().createdAt) {
        playerCreatedAtCache.set(save.uid, createdSnap.data().createdAt);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  // Also sync public non-PII leaderboard entry
  const lbRef = doc(db, 'leaderboard', save.uid);
  const lbPath = `leaderboard/${save.uid}`;
  const leadUnitId = sanitizeId(save.teamUnitIds[0] || 'goku_base', 'goku_base');
  const lbPayload = {
    uid: save.uid,
    displayName: cleanDisplayName,
    serverId: cleanServerId,
    modeId,
    bestWave: payload.bestWave,
    totalWins: payload.totalWins,
    totalRounds,
    ownedCount: Math.max(0, Math.min(500, ownedCount)),
    powerScore: Math.max(0, Math.min(999999999, calculatePowerScore(save))),
    leadUnitId,
    updatedAt: serverTimestamp(),
  };

  try {
    let lbCreatedAt = lbCreatedAtCache.get(save.uid);
    if (!lbCreatedAt) {
      const existingLb = await getDoc(lbRef);
      if (existingLb.exists() && existingLb.data().createdAt) {
        lbCreatedAt = existingLb.data().createdAt;
        lbCreatedAtCache.set(save.uid, lbCreatedAt);
      }
    }
    if (lbCreatedAt) {
      await setDoc(lbRef, { ...lbPayload, createdAt: lbCreatedAt }, { merge: true });
    } else {
      await setDoc(lbRef, { ...lbPayload, createdAt: serverTimestamp() });
      const createdLbSnap = await getDoc(lbRef);
      if (createdLbSnap.exists() && createdLbSnap.data().createdAt) {
        lbCreatedAtCache.set(save.uid, createdLbSnap.data().createdAt);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function saveRoundToCloud(uid: string, round: RoundRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== uid) return;

  const roundId = sanitizeId(round.id, `round_${Date.now()}`);
  const path = `players/${uid}/rounds/${roundId}`;

  const payload = {
    id: roundId,
    uid,
    modeId: round.modeId,
    waveReached: Math.max(0, Math.min(10000, Math.round(round.waveReached))),
    victory: Boolean(round.victory),
    gemsEarned: Math.max(0, Math.min(1000000, Math.round(round.gemsEarned))),
    coinsEarned: Math.max(0, Math.min(10000000, Math.round(round.coinsEarned))),
    shardsEarned: Math.max(0, Math.min(100000, Math.round(round.shardsEarned))),
    rerollsEarned: Math.max(0, Math.min(10000, Math.round(round.rerollsEarned))),
    kills: Math.max(0, Math.min(1000000, Math.round(round.kills))),
    durationSec: Math.max(0, Math.min(86400, Math.round(round.durationSec))),
    playedAt: Math.max(0, Math.round(round.playedAt || Date.now())),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'players', uid, 'rounds', roundId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadRoundsFromCloud(uid: string, maxCount = 50): Promise<RoundRecord[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== uid) return [];

  const path = `players/${uid}/rounds`;
  try {
    const q = query(
      collection(db, 'players', uid, 'rounds'),
      orderBy('playedAt', 'desc'),
      limit(Math.max(1, Math.min(100, maxCount)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        uid: String(data.uid || uid),
        modeId: (['story', 'raid', 'infinite', 'nightmare'].includes(data.modeId)
          ? data.modeId
          : 'story') as GameModeId,
        waveReached: Number(data.waveReached ?? 0),
        victory: Boolean(data.victory),
        gemsEarned: Number(data.gemsEarned ?? 0),
        coinsEarned: Number(data.coinsEarned ?? 0),
        shardsEarned: Number(data.shardsEarned ?? 0),
        rerollsEarned: Number(data.rerollsEarned ?? 0),
        kills: Number(data.kills ?? 0),
        durationSec: Number(data.durationSec ?? 0),
        playedAt: Number(data.playedAt ?? toMillis(data.createdAt)),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCloudLeaderboard(): Promise<LeaderboardRecord[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('powerScore', '>=', 0),
      orderBy('powerScore', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'لاعب'),
        serverId: String(data.serverId || 'me'),
        modeId: (['story', 'raid', 'infinite', 'nightmare'].includes(data.modeId)
          ? data.modeId
          : 'story') as GameModeId,
        bestWave: Number(data.bestWave ?? 0),
        totalWins: Number(data.totalWins ?? 0),
        totalRounds: Number(data.totalRounds ?? 0),
        ownedCount: Number(data.ownedCount ?? 0),
        powerScore: Number(data.powerScore ?? 0),
        leadUnitId: String(data.leadUnitId || 'goku_base'),
        updatedAt: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
