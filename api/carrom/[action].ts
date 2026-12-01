import type { IncomingMessage, ServerResponse } from 'http';
import {
  extractClientIpNode,
  getFirestoreDoc,
  isAdminIpAuthorized,
  listFirestoreCollection,
  patchFirestoreDoc,
  readBodyJson,
  resolveActionSegment,
  sendJson,
  setCorsHeaders
} from '../_shared';

function buildInitialCarromPieces(): any[] {
  const pieces: any[] = [{ id: 'queen', kind: 'queen', x: 500, y: 500, vx: 0, vy: 0, pocketed: false }];
  let wCount = 0;
  let bCount = 0;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const isW = i % 2 === 0;
    const id = isW ? `w_${wCount++}` : `b_${bCount++}`;
    pieces.push({
      id,
      kind: isW ? 'white' : 'black',
      x: +(500 + Math.cos(a) * 38).toFixed(1),
      y: +(500 + Math.sin(a) * 38).toFixed(1),
      vx: 0,
      vy: 0,
      pocketed: false
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const isW = i % 2 === 0 && wCount < 9 ? true : bCount >= 9;
    const id = isW ? `w_${wCount++}` : `b_${bCount++}`;
    pieces.push({
      id,
      kind: isW ? 'white' : 'black',
      x: +(500 + Math.cos(a) * 74).toFixed(1),
      y: +(500 + Math.sin(a) * 74).toFixed(1),
      vx: 0,
      vy: 0,
      pocketed: false
    });
  }
  pieces.push({ id: 'striker', kind: 'striker', x: 500, y: 825, vx: 0, vy: 0, pocketed: false });
  return pieces;
}

async function resolveCarromPlayer(
  userId?: string,
  uid?: string,
  phone?: string,
  clientBalance?: number
): Promise<{ user: any | null; playableBalance: number; hasHold: boolean }> {
  let u: any = null;
  if (userId) {
    u = await getFirestoreDoc('users', String(userId)).catch(() => null);
  }
  if (!u && (uid || phone)) {
    const userDocs = await listFirestoreCollection('users', 200).catch(() => []);
    const found = userDocs.find(({ id, data }: any) => {
      const d = data || {};
      return (
        (userId && (id === userId || d.id === userId)) ||
        (uid && String(d.uid || '').toUpperCase() === String(uid).toUpperCase()) ||
        (phone && String(d.phone || '') === String(phone))
      );
    });
    if (found) u = { ...found.data, id: found.data?.id || found.id };
  }

  if (u) {
    const locked = Math.max(0, Number(u.lockedBalance || 0));
    const baseBal = Math.max(0, Number(u.balance || 0));
    const cBal = Number(clientBalance);
    const syncedBal =
      locked === 0 && Number.isFinite(cBal) && cBal > baseBal ? +cBal.toFixed(2) : baseBal;
    return {
      user: u,
      playableBalance: Math.max(0, +(syncedBal - locked).toFixed(2)),
      hasHold: locked > 0
    };
  }

  const cBal = Number(clientBalance);
  return {
    user: null,
    playableBalance: Number.isFinite(cBal) && cBal > 0 ? +cBal.toFixed(2) : 0,
    hasHold: false
  };
}

export default async function handler(req: IncomingMessage & { method?: string; body?: any }, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const urlStr = String((req as any).url || '');
  const cleanPath = urlStr.split('?')[0].replace(/^\/api\/carrom\/?/, '').replace(/\/+$/, '');
  const action = cleanPath || resolveActionSegment(req);

  if (action === 'rooms' && req.method === 'GET') {
    const docs = await listFirestoreCollection('carromRooms', 80).catch(() => []);
    const statusWeight = (s?: string) => (s === 'playing' ? 3 : s === 'waiting' ? 2 : 1);
    const rooms = docs
      .map(({ id, data }: any) => ({ ...data, id: data?.id || id, password: data?.password ? '***' : '' }))
      .sort((a: any, b: any) => {
        const diff = statusWeight(b?.status) - statusWeight(a?.status);
        if (diff !== 0) return diff;
        return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
      });
    return sendJson(res, 200, { success: true, rooms });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, message: 'Method not allowed' });
  }

  const body = await readBodyJson(req);
  const nowMs = Date.now();

  if (action === 'online-match') {
    const { userId, uid, phone, name, stake, clientBalance } = body || {};
    const numStake = Number(stake) || 0;
    if (!userId || numStake < 20 || numStake > 50000) {
      return sendJson(res, 400, { success: false, message: 'Stake must be ৳20–৳50,000.' });
    }
    const { user: u, playableBalance, hasHold } = await resolveCarromPlayer(
      userId,
      uid,
      phone,
      clientBalance !== undefined ? Number(clientBalance) : undefined
    );
    if (u && playableBalance < numStake) {
      return sendJson(res, 403, {
        success: false,
        message: hasHold
          ? 'Hold balance cannot be wagered until Admin releases it.'
          : 'Insufficient playable balance for Carrom.'
      });
    }
    const settingsDoc = await getFirestoreDoc('appConfig', 'settings').catch(() => null);
    const forcedUids: string[] = Array.isArray(settingsDoc?.carromForcedUids)
      ? settingsDoc.carromForcedUids.map((x: any) => String(x).trim().toUpperCase())
      : [];
    const userForcedWin =
      forcedUids.includes(String(uid || u?.uid || '').trim().toUpperCase()) ||
      forcedUids.includes(String(userId).trim().toUpperCase());

    const botPool = ['Rashed_BD', 'Sajjad_99', 'TarekPro', 'Nayeem_X', 'Shuvo_Carrom'];
    const botName = botPool[Math.floor(Math.random() * botPool.length)];
    const code = `CAR${Math.floor(100000 + Math.random() * 900000)}`;
    const roomId = `car_${code}_${nowMs}`;
    const room = {
      id: roomId,
      code,
      hostUserId: String(userId),
      hostName: String(name || 'Player 1'),
      mode: 'online' as const,
      stake: numStake,
      status: 'playing' as const,
      players: [
        { slotIndex: 0, coinColor: 'white', userId: String(userId), uid: String(uid || ''), name: String(name || 'Player 1'), score: 0, isBot: false },
        { slotIndex: 1, coinColor: 'black', userId: 'BOT_CARROM_PRO', name: botName, score: 0, isBot: true }
      ],
      currentTurnIdx: 0,
      pieces: buildInitialCarromPieces(),
      queenState: 'on_board',
      forcedWinnerUserId: userForcedWin ? String(userId) : 'BOT_CARROM_PRO',
      statusText: `Match started vs ${botName}! Strike White coins.`,
      turnCount: 0,
      createdAt: new Date(nowMs).toLocaleString('en-GB'),
      createdAtMs: nowMs,
      updatedAt: nowMs
    };
    await patchFirestoreDoc('carromRooms', roomId, room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (action === 'create') {
    const { userId, uid, phone, name, stake, password, clientBalance } = body || {};
    const numStake = Number(stake) || 0;
    if (!userId || numStake < 20 || numStake > 50000) {
      return sendJson(res, 400, { success: false, message: 'Stake must be ৳20–৳50,000.' });
    }
    const cleanPass = String(password || '').trim() || String(Math.floor(1000 + Math.random() * 9000));
    const { user: hostUser, playableBalance, hasHold } = await resolveCarromPlayer(
      userId,
      uid,
      phone,
      clientBalance !== undefined ? Number(clientBalance) : undefined
    );
    if (hostUser && playableBalance < numStake) {
      return sendJson(res, 403, {
        success: false,
        message: hasHold
          ? 'Hold balance cannot be wagered until Admin releases it.'
          : 'Insufficient playable balance for Carrom room.'
      });
    }
    const settingsDoc = await getFirestoreDoc('appConfig', 'settings').catch(() => null);
    const forcedUids: string[] = Array.isArray(settingsDoc?.carromForcedUids)
      ? settingsDoc.carromForcedUids.map((x: any) => String(x).trim().toUpperCase())
      : [];
    const hostForced =
      forcedUids.includes(String(uid || hostUser?.uid || '').trim().toUpperCase()) ||
      forcedUids.includes(String(userId).trim().toUpperCase());

    const code = `CAR${Math.floor(100000 + Math.random() * 900000)}`;
    const roomId = `car_${code}_${nowMs}`;
    const room = {
      id: roomId,
      code,
      password: cleanPass,
      hostUserId: String(userId),
      hostName: String(name || 'Host'),
      mode: 'friends' as const,
      stake: numStake,
      status: 'waiting' as const,
      players: [
        { slotIndex: 0, coinColor: 'white', userId: String(userId), uid: String(uid || ''), name: String(name || 'Player 1'), score: 0, isBot: false }
      ],
      currentTurnIdx: 0,
      pieces: buildInitialCarromPieces(),
      queenState: 'on_board',
      ...(hostForced ? { forcedWinnerUserId: String(userId) } : {}),
      statusText: `Room ${code} created — waiting for friend...`,
      turnCount: 0,
      createdAt: new Date(nowMs).toLocaleString('en-GB'),
      createdAtMs: nowMs,
      updatedAt: nowMs
    };
    await patchFirestoreDoc('carromRooms', roomId, room).catch(() => false);
    return sendJson(res, 200, { success: true, room, password: cleanPass });
  }

  if (action === 'join') {
    const { code, password, userId, uid, phone, name, clientBalance } = body || {};
    const cleanCode = String(code || '').trim().toUpperCase();
    const docs = await listFirestoreCollection('carromRooms', 80).catch(() => []);
    const found = docs.find(({ data }: any) => String(data?.code || '').toUpperCase() === cleanCode);
    if (!found?.data) {
      return sendJson(res, 404, { success: false, message: 'Carrom room not found.' });
    }
    const roomEntry: any = { ...found.data, id: found.id };
    if (String(roomEntry.password || '') !== String(password || '').trim()) {
      return sendJson(res, 401, { success: false, message: 'Incorrect room password!' });
    }
    const { user: joinerUser, playableBalance, hasHold } = await resolveCarromPlayer(
      userId,
      uid,
      phone,
      clientBalance !== undefined ? Number(clientBalance) : undefined
    );
    if (joinerUser && playableBalance < Number(roomEntry.stake || 0)) {
      return sendJson(res, 403, {
        success: false,
        message: hasHold
          ? 'Hold balance cannot be wagered until Admin releases it.'
          : 'Insufficient playable balance for Carrom room.'
      });
    }
    const players: any[] = Array.isArray(roomEntry.players) ? [...roomEntry.players] : [];
    if (!players.some((p) => p.userId === userId)) {
      if (roomEntry.status !== 'waiting' || players.length >= 2) {
        return sendJson(res, 409, { success: false, message: 'Room is already full, started, or cancelled.' });
      }
      players.push({
        slotIndex: 1,
        coinColor: 'black',
        userId: String(userId),
        uid: String(uid || ''),
        name: String(name || 'Player 2'),
        score: 0,
        isBot: false
      });
      const settingsDoc = await getFirestoreDoc('appConfig', 'settings').catch(() => null);
      const forcedUids: string[] = Array.isArray(settingsDoc?.carromForcedUids)
        ? settingsDoc.carromForcedUids.map((x: any) => String(x).trim().toUpperCase())
        : [];
      const joinerForced =
        forcedUids.includes(String(uid || joinerUser?.uid || '').trim().toUpperCase()) ||
        forcedUids.includes(String(userId).trim().toUpperCase());
      if (!roomEntry.forcedWinnerUserId && joinerForced) {
        roomEntry.forcedWinnerUserId = String(userId);
      }
      roomEntry.players = players;
      roomEntry.status = 'playing';
      roomEntry.statusText = `${String(name || 'Player 2')} joined! Match live.`;
      roomEntry.updatedAt = nowMs;
      await patchFirestoreDoc('carromRooms', roomEntry.id, roomEntry).catch(() => false);
    }
    return sendJson(res, 200, { success: true, room: roomEntry });
  }

  if (action === 'move') {
    const { roomId, pieces, players, currentTurnIdx, queenState, turnCount, status, statusText } = body || {};
    const room = await getFirestoreDoc('carromRooms', String(roomId || '')).catch(() => null);
    if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
    if (room.status === 'finished' || room.status === 'cancelled') {
      return sendJson(res, 200, { success: true, room });
    }
    if (Array.isArray(pieces)) room.pieces = pieces;
    if (Array.isArray(players)) room.players = players;
    if (typeof currentTurnIdx === 'number') room.currentTurnIdx = currentTurnIdx;
    if (queenState) room.queenState = queenState;
    if (typeof turnCount === 'number') room.turnCount = turnCount;
    if (status) room.status = status;
    if (typeof statusText === 'string' && statusText) room.statusText = statusText;
    room.updatedAt = nowMs;
    await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (action === 'settle') {
    const { roomId, winnerUserId, winnerSummary, players, pieces } = body || {};
    const room = await getFirestoreDoc('carromRooms', String(roomId || '')).catch(() => null);
    if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
    if (room.status === 'finished') {
      return sendJson(res, 200, { success: true, room, alreadySettled: true });
    }
    room.status = 'finished';
    if (winnerUserId) room.winnerUserId = winnerUserId;
    if (winnerSummary) {
      room.winnerSummary = winnerSummary;
      room.statusText = winnerSummary;
    }
    if (Array.isArray(players)) room.players = players;
    if (Array.isArray(pieces)) room.pieces = pieces;
    room.updatedAt = nowMs;
    await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (action === 'cancel') {
    const { roomId, userId } = body || {};
    const room = await getFirestoreDoc('carromRooms', String(roomId || '')).catch(() => null);
    if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
    if (String(room.hostUserId || '') !== String(userId || '')) {
      return sendJson(res, 403, { success: false, message: 'Only the room host can cancel this room.' });
    }
    if (room.status !== 'waiting') {
      return sendJson(res, 409, { success: false, message: 'Cannot cancel a match already in progress.' });
    }
    room.status = 'cancelled';
    room.statusText = `Room ${room.code} cancelled — 90% stake refunded.`;
    room.updatedAt = nowMs;
    await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (action === 'leave') {
    const { roomId, userId, name } = body || {};
    const room = await getFirestoreDoc('carromRooms', String(roomId || '')).catch(() => null);
    if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
    if (room.status !== 'waiting') {
      return sendJson(res, 409, { success: false, message: 'Cannot leave & refund after match started.' });
    }
    room.players = (room.players || []).filter((p: any) => String(p.userId) !== String(userId || ''));
    room.statusText = `${String(name || 'Player')} left room (90% refund).`;
    room.updatedAt = nowMs;
    await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (action === 'forfeit') {
    const { roomId, userId, name } = body || {};
    const room = await getFirestoreDoc('carromRooms', String(roomId || '')).catch(() => null);
    if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
    if (room.status === 'finished' || room.status === 'cancelled') {
      return sendJson(res, 200, { success: true, room, alreadySettled: true });
    }
    const prevPlayers: any[] = Array.isArray(room.players) ? room.players : [];
    const nextPlayers = prevPlayers.map((p) =>
      String(p.userId) === String(userId || '') ? { ...p, forfeited: true } : p
    );
    const opponent = nextPlayers.find((p) => !p.forfeited);
    const leaverName = String(name || prevPlayers.find((p) => String(p.userId) === String(userId || ''))?.name || 'Player');
    const winPayout = +(Number(room.stake || 0) * 1.9).toFixed(2);
    const summary = `${opponent?.name || 'Opponent'} won ৳${winPayout} (${leaverName} exited)`;
    room.players = nextPlayers;
    room.status = 'finished';
    room.winnerUserId = opponent?.userId;
    room.winnerSummary = summary;
    room.statusText = summary;
    room.updatedAt = nowMs;
    await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
    return sendJson(res, 200, { success: true, room });
  }

  if (action === 'admin/force-winner') {
    if (!isAdminIpAuthorized(extractClientIpNode(req))) {
      return sendJson(res, 403, { success: false, message: 'Access restricted' });
    }
    const { roomId, forcedWinnerUserId, targetUid, enabled } = body || {};
    if (roomId) {
      const room = await getFirestoreDoc('carromRooms', String(roomId)).catch(() => null);
      if (!room) return sendJson(res, 404, { success: false, message: 'Carrom room not found' });
      room.forcedWinnerUserId = forcedWinnerUserId ? String(forcedWinnerUserId) : '';
      room.updatedAt = nowMs;
      await patchFirestoreDoc('carromRooms', String(room.id || roomId), room).catch(() => false);
      return sendJson(res, 200, { success: true, room });
    }
    if (targetUid) {
      const settingsDoc = (await getFirestoreDoc('appConfig', 'settings').catch(() => null)) || {};
      const cleanUid = String(targetUid).trim().toUpperCase();
      const prev: string[] = Array.isArray(settingsDoc.carromForcedUids)
        ? settingsDoc.carromForcedUids.map((x: any) => String(x).trim().toUpperCase())
        : [];
      const next = enabled === false ? prev.filter((x) => x !== cleanUid) : Array.from(new Set([...prev, cleanUid]));
      await patchFirestoreDoc('appConfig', 'settings', {
        ...settingsDoc,
        carromForcedUids: next,
        updatedAt: nowMs
      }).catch(() => false);
      return sendJson(res, 200, { success: true, carromForcedUids: next });
    }
    return sendJson(res, 400, { success: false, message: 'roomId or targetUid required' });
  }

  return sendJson(res, 404, { success: false, message: `Unknown carrom action: ${action}` });
}
