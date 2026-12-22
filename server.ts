import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  BANNER_WINDOW_MS,
  SUMMON_COST_X1,
  SUMMON_COST_X10,
  computeBannerForTimestamp,
  rollSingleSummon,
} from './src/game/rules';
import { UNIT_MAP } from './src/game/roster';
import type { ChatMessage, LeaderboardRecord, Rarity, ServerChannel } from './src/game/types';

const PORT = Number(process.env.PORT || 3000);

interface ConnectedClient {
  ws: WebSocket;
  clientId: string;
  serverId: string;
  displayName: string;
}

const SERVER_DEFS: Omit<ServerChannel, 'onlineCount'>[] = [
  { id: 'me', nameAr: 'الشرق الأوسط #1', regionAr: 'الرياض · القاهرة · دبي', flag: 'ME', capacity: 500, pingMs: 28 },
  { id: 'eu', nameAr: 'أوروبا #2', regionAr: 'فرانكفورت · لندن', flag: 'EU', capacity: 500, pingMs: 46 },
  { id: 'asia', nameAr: 'آسيا وطوكيو #3', regionAr: 'طوكيو · سيول', flag: 'JP', capacity: 500, pingMs: 62 },
  { id: 'na', nameAr: 'أمريكا #4', regionAr: 'نيويورك · دالاس', flag: 'NA', capacity: 500, pingMs: 84 },
  { id: 'global', nameAr: 'السيرفر العالمي', regionAr: 'بطولات وبانر موحد', flag: 'GL', capacity: 1000, pingMs: 39 },
];

const clients = new Set<ConnectedClient>();
const chatHistory = new Map<string, ChatMessage[]>();
const leaderboardMap = new Map<string, LeaderboardRecord>();

// Seed initial welcome system messages per server channel
for (const srv of SERVER_DEFS) {
  chatHistory.set(srv.id, [
    {
      id: `sys_${srv.id}_init`,
      serverId: srv.id,
      sender: 'النظام',
      text: `مرحباً بك في ${srv.nameAr} — البانر يتجدد تلقائياً كل 5 دقائق للجميع.`,
      kind: 'system',
      timestamp: Date.now(),
    },
  ]);
}

function getServerList(): ServerChannel[] {
  return SERVER_DEFS.map((srv) => {
    let realCount = 0;
    for (const c of clients) {
      if (c.serverId === srv.id) realCount++;
    }
    return {
      ...srv,
      onlineCount: realCount,
    };
  });
}

function broadcastToServer(serverId: string, payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const c of clients) {
    if (c.serverId === serverId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function broadcastAll(payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function pushChat(msg: ChatMessage) {
  const list = chatHistory.get(msg.serverId) ?? [];
  list.push(msg);
  if (list.length > 60) list.shift();
  chatHistory.set(msg.serverId, list);
  broadcastToServer(msg.serverId, { type: 'chat:message', message: msg });
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen).replace(/[<>]/g, '');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTime: Date.now(), onlineTotal: clients.size });
  });

  app.get('/api/banner', (_req, res) => {
    const banner = computeBannerForTimestamp(Date.now());
    res.json({ ...banner, serverTime: Date.now(), windowMs: BANNER_WINDOW_MS });
  });

  app.get('/api/servers', (_req, res) => {
    res.json({ servers: getServerList(), serverTime: Date.now() });
  });

  app.get('/api/leaderboard', (_req, res) => {
    const entries = [...leaderboardMap.values()]
      .sort((a, b) => b.powerScore - a.powerScore)
      .slice(0, 50);
    res.json({ entries });
  });

  app.post('/api/leaderboard', (req, res) => {
    const body = req.body ?? {};
    const uid = sanitizeText(body.uid, 80);
    const displayName = sanitizeText(body.displayName, 40) || 'لاعب';
    const serverId = SERVER_DEFS.some((s) => s.id === body.serverId) ? body.serverId : 'me';
    const modeId = ['story', 'raid', 'infinite', 'nightmare'].includes(body.modeId) ? body.modeId : 'story';
    const leadUnitId = UNIT_MAP[body.leadUnitId] ? body.leadUnitId : 'goku_base';
    const bestWave = Math.max(0, Math.min(10000, Math.round(Number(body.bestWave) || 0)));
    const totalWins = Math.max(0, Math.min(1000000, Math.round(Number(body.totalWins) || 0)));
    const totalRounds = Math.max(0, Math.min(1000000, Math.round(Number(body.totalRounds) || 0)));
    const ownedCount = Math.max(0, Math.min(500, Math.round(Number(body.ownedCount) || 0)));
    const powerScore = Math.max(0, Math.min(999999999, Math.round(Number(body.powerScore) || 0)));

    if (!uid) {
      res.status(400).json({ error: 'Invalid player ID' });
      return;
    }

    const record: LeaderboardRecord = {
      uid,
      displayName,
      serverId,
      modeId,
      bestWave,
      totalWins,
      totalRounds,
      ownedCount,
      powerScore,
      leadUnitId,
      updatedAt: Date.now(),
    };
    leaderboardMap.set(uid, record);
    res.json({ ok: true, record });
  });

  app.post('/api/summon', (req, res) => {
    const body = req.body ?? {};
    const count = body.count === 10 ? 10 : 1;
    const cost = count === 10 ? SUMMON_COST_X10 : SUMMON_COST_X1;
    const currentPity = Math.max(0, Math.min(100, Math.floor(Number(body.pityCount) || 0)));
    const ownedIds = Array.isArray(body.ownedUnitIds)
      ? new Set<string>(body.ownedUnitIds.filter((id: unknown) => typeof id === 'string'))
      : new Set<string>();
    const serverId = SERVER_DEFS.some((s) => s.id === body.serverId) ? body.serverId : 'me';
    const displayName = sanitizeText(body.displayName, 40) || 'مستدعٍ';

    const banner = computeBannerForTimestamp(Date.now());
    let pity = currentPity;
    const results = [];

    for (let i = 0; i < count; i++) {
      const { result, nextPity } = rollSingleSummon(banner, pity, ownedIds);
      pity = nextPity;
      ownedIds.add(result.unitId);
      results.push(result);

      if (result.rarity === 'mythic' || result.rarity === 'secret') {
        const unit = UNIT_MAP[result.unitId];
        if (unit) {
          pushChat({
            id: `sum_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            serverId,
            sender: displayName,
            text: `استدعى ${unit.nameAr} (${unit.arcNameAr})!`,
            kind: 'summon',
            rarity: result.rarity as Rarity,
            unitName: unit.nameAr,
            timestamp: Date.now(),
          });
        }
      }
    }

    res.json({
      banner,
      cost,
      results,
      nextPity: pity,
      serverTime: Date.now(),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      clientId: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      serverId: 'me',
      displayName: 'لاعب',
    };
    clients.add(client);

    const sendInit = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: 'server:init',
          serverId: client.serverId,
          servers: getServerList(),
          banner: computeBannerForTimestamp(Date.now()),
          messages: chatHistory.get(client.serverId) ?? [],
        })
      );
    };
    sendInit();
    broadcastAll({ type: 'servers:update', servers: getServerList() });

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        if (data.type === 'server:join') {
          const nextServer = SERVER_DEFS.some((s) => s.id === data.serverId) ? data.serverId : 'me';
          client.serverId = nextServer;
          const nextName = sanitizeText(data.displayName, 40);
          if (nextName) client.displayName = nextName;
          sendInit();
          broadcastAll({ type: 'servers:update', servers: getServerList() });
        } else if (data.type === 'chat:send') {
          const text = sanitizeText(data.text, 180);
          const sender = sanitizeText(data.displayName, 40) || client.displayName;
          if (!text) return;
          client.displayName = sender;
          pushChat({
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            serverId: client.serverId,
            sender,
            text,
            kind: 'chat',
            timestamp: Date.now(),
          });
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      clients.delete(client);
      broadcastAll({ type: 'servers:update', servers: getServerList() });
    });
  });

  // Push synchronized banner ticks when a 5-minute window rolls over
  let lastWindowId = Math.floor(Date.now() / BANNER_WINDOW_MS);
  setInterval(() => {
    const now = Date.now();
    const currentWindow = Math.floor(now / BANNER_WINDOW_MS);
    if (currentWindow !== lastWindowId) {
      lastWindowId = currentWindow;
      broadcastAll({
        type: 'banner:rotated',
        banner: computeBannerForTimestamp(now),
      });
    }
  }, 5000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Anime Pixel TD server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
