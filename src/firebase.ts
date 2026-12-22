import { initializeApp } from 'firebase/app';
import {
  Timestamp,
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { GameModeId, LeaderboardRecord } from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

function toMillis(value: unknown, fallback = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return fallback;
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

export async function fetchCloudLeaderboard(): Promise<LeaderboardRecord[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('powerScore', '>=', 0),
      orderBy('powerScore', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((document) => {
      const data = document.data();
      return {
        uid: String(data.uid || document.id),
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
    console.error('Unable to fetch the cloud leaderboard:', error);
    throw error;
  }
}
