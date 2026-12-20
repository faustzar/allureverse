/**
 * THE ALLUREVERSE — Static File + Real-Time WebSocket Room Server
 * Runs the authoritative Velvet Boudoir engine.js for Multi-Device Room Play.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

import {
  createGame,
  revealTurn,
  performDrawPhase,
  skipActionAndDraw,
  beginPlayCard,
  playDeniedCard,
  resolvePendingPlay,
  resolvePrompt,
  resolveRansom,
  discardFromHand,
} from './games/velvet-boudoir/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const DENY_WINDOW_MS = 6000;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// ==========================================
// STATIC FILE SERVER
// ==========================================
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  if (relPath.endsWith('/')) relPath += 'index.html';

  const safePath = path.normalize(path.join(__dirname, relPath));
  if (!safePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(safePath, (err, stat) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    if (stat.isDirectory() && !urlPath.endsWith('/')) {
      res.writeHead(301, { Location: `${urlPath}/` });
      res.end();
      return;
    }
    const targetFile = stat.isDirectory() ? path.join(safePath, 'index.html') : safePath;
    const ext = path.extname(targetFile);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(targetFile).pipe(res);
  });
});

// ==========================================
// ROOM STATE & WEBSOCKET SERVER (/ws)
// ==========================================
const wss = new WebSocketServer({ server, path: '/ws' });
const rooms = new Map(); // code -> Room

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function generateRoomCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function projectStateForPlayer(state, playerIndex) {
  return {
    ...state,
    players: state.players.map((p, idx) =>
      idx === playerIndex
        ? p
        : {
            id: p.id,
            name: p.name,
            boudoir: p.boudoir,
            handCount: p.hand.length,
            hand: [], // Never leak another player's hand
          }
    ),
  };
}

function broadcastRoom(room) {
  room.lastActivity = Date.now();

  if (!room.game) {
    const lobbyPayload = {
      type: 'lobby_state',
      roomCode: room.code,
      maxSpice: room.maxSpice,
      players: room.members.map((m, idx) => ({
        index: idx,
        name: m.name,
        isHost: m.token === room.hostToken,
        connected: Boolean(m.ws && m.ws.readyState === 1),
      })),
    };
    room.members.forEach((m, idx) => {
      sendJson(m.ws, {
        ...lobbyPayload,
        myPlayerIndex: idx,
        isHost: m.token === room.hostToken,
        playerToken: m.token,
      });
    });
    return;
  }

  // In multi-device mode, skip the Pass-and-Play privacy curtain automatically!
  if (room.game.phase === 'privacy') {
    revealTurn(room.game);
  }

  room.members.forEach((m, idx) => {
    const sanitized = projectStateForPlayer(room.game, idx);
    sendJson(m.ws, {
      type: 'game_state',
      roomCode: room.code,
      myPlayerIndex: idx,
      playerToken: m.token,
      denyDeadlineMs: room.denyDeadlineMs || null,
      denyPassed: room.denyPassed ? Array.from(room.denyPassed) : [],
      state: sanitized,
    });
  });
}

function clearDenyTimer(room) {
  if (room.denyTimer) {
    clearTimeout(room.denyTimer);
    room.denyTimer = null;
  }
  room.denyDeadlineMs = null;
  room.denyPassed = new Set();
}

function startDenyTimer(room) {
  clearDenyTimer(room);
  room.denyDeadlineMs = Date.now() + DENY_WINDOW_MS;
  room.denyPassed = new Set();
  room.denyTimer = setTimeout(() => {
    if (room.game && room.game.phase === 'deny_window') {
      resolvePendingPlay(room.game);
      clearDenyTimer(room);
      broadcastRoom(room);
    }
  }, DENY_WINDOW_MS);
}

function handleAction(room, playerIndex, action) {
  const g = room.game;
  if (!g) return;

  if (action.kind === 'draw') {
    if (g.currentPlayerIndex !== playerIndex || g.phase !== 'draw') return;
    performDrawPhase(g);
    broadcastRoom(room);
  } else if (action.kind === 'skip') {
    if (g.currentPlayerIndex !== playerIndex || g.phase !== 'action') return;
    skipActionAndDraw(g);
    broadcastRoom(room);
  } else if (action.kind === 'play') {
    if (g.currentPlayerIndex !== playerIndex || g.phase !== 'action') return;
    const res = beginPlayCard(
      g,
      playerIndex,
      action.cardUid,
      action.targetPlayerIndex ?? null,
      action.targetCardUid ?? null
    );
    if (!res.ok) {
      sendJson(room.members[playerIndex].ws, { type: 'error', message: res.error });
      return;
    }
    if (g.phase === 'deny_window') {
      startDenyTimer(room);
    }
    broadcastRoom(room);
  } else if (action.kind === 'deny') {
    if (g.phase !== 'deny_window' || !g.pendingPlay) return;
    const stackLen = g.pendingPlay.deniedStack.length;
    if (stackLen === 0 && playerIndex === g.pendingPlay.playerIndex) return;
    const player = g.players[playerIndex];
    const denyCard = player.hand.find((c) => c.type === 'denied');
    if (!denyCard) return;

    playDeniedCard(g, playerIndex, denyCard.uid);
    if (g.phase === 'deny_window') {
      startDenyTimer(room); // Reset 6s chain window
    } else {
      clearDenyTimer(room);
    }
    broadcastRoom(room);
  } else if (action.kind === 'pass_deny') {
    if (g.phase !== 'deny_window' || !g.pendingPlay) return;
    room.denyPassed.add(playerIndex);
    const eligibleCount =
      g.pendingPlay.deniedStack.length === 0 ? g.players.length - 1 : g.players.length;
    if (room.denyPassed.size >= eligibleCount) {
      clearDenyTimer(room);
      resolvePendingPlay(g);
    }
    broadcastRoom(room);
  } else if (action.kind === 'prompt') {
    if (g.phase !== 'prompt') return;
    resolvePrompt(g, Boolean(action.completed));
    broadcastRoom(room);
  } else if (action.kind === 'ransom') {
    if (g.phase !== 'ransom' || !g.pendingRansom) return;
    if (playerIndex !== g.pendingRansom.targetIndex) return;
    resolveRansom(g, action.choice === 'penalty' ? 'penalty' : 'surrender');
    broadcastRoom(room);
  } else if (action.kind === 'discard') {
    if (g.currentPlayerIndex !== playerIndex || g.phase !== 'discard') return;
    discardFromHand(g, playerIndex, action.cardUid);
    broadcastRoom(room);
  }
}

wss.on('connection', (ws) => {
  let boundRoom = null;
  let boundToken = null;
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      ws.isAlive = true;
      sendJson(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'create_room') {
      const code = generateRoomCode();
      const token = crypto.randomBytes(12).toString('hex');
      const name = String(msg.name || 'Host').trim().slice(0, 20) || 'Host';
      const maxSpice = [1, 2, 3].includes(Number(msg.maxSpice)) ? Number(msg.maxSpice) : 2;
      const room = {
        code,
        hostToken: token,
        maxSpice,
        members: [{ token, name, ws }],
        game: null,
        denyTimer: null,
        denyDeadlineMs: null,
        denyPassed: new Set(),
        lastActivity: Date.now(),
      };
      rooms.set(code, room);
      boundRoom = room;
      boundToken = token;
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', message: `Room "${code}" not found.` });
        return;
      }

      // Reconnect existing player by token
      if (msg.playerToken) {
        const existing = room.members.find((m) => m.token === msg.playerToken);
        if (existing) {
          existing.ws = ws;
          boundRoom = room;
          boundToken = existing.token;
          broadcastRoom(room);
          return;
        }
      }

      if (room.game) {
        sendJson(ws, { type: 'error', message: 'This game has already begun.' });
        return;
      }
      if (room.members.length >= 6) {
        sendJson(ws, { type: 'error', message: 'This Boudoir is full (max 6 players).' });
        return;
      }

      const token = crypto.randomBytes(12).toString('hex');
      const name = String(msg.name || `Guest ${room.members.length + 1}`).trim().slice(0, 20);
      room.members.push({ token, name, ws });
      boundRoom = room;
      boundToken = token;
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'start_game' && boundRoom) {
      if (boundToken !== boundRoom.hostToken) return;
      if (boundRoom.members.length < 2) {
        sendJson(ws, { type: 'error', message: 'Need at least 2 players to begin.' });
        return;
      }
      boundRoom.game = createGame({
        playerNames: boundRoom.members.map((m) => m.name),
        maxSpice: boundRoom.maxSpice,
      });
      broadcastRoom(boundRoom);
      return;
    }

    if (msg.type === 'game_action' && boundRoom && boundRoom.game) {
      const idx = boundRoom.members.findIndex((m) => m.token === boundToken);
      if (idx !== -1) {
        handleAction(boundRoom, idx, msg.action || {});
      }
    }
  });

  ws.on('close', () => {
    if (boundRoom && !boundRoom.game) {
      broadcastRoom(boundRoom);
    }
  });
});

// Keep WebSocket connections alive through Render's idle timeout
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 25 * 1000);

// Periodic cleanup of inactive rooms
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActivity > ROOM_TTL_MS) {
      clearDenyTimer(room);
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000);

server.listen(PORT, () => {
  console.log(`Allureverse server listening on http://localhost:${PORT}`);
});
