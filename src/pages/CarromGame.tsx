import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CarromPiece, CarromPlayer, CarromRoom, LudoPlayer } from '../types';
import {
  ArrowLeft,
  Copy,
  Crown,
  Lock,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { apiUrl } from '../utils/phoneAndApi';
import {
  saveCarromRoomToFirebase,
  subscribeCarromRoomByIdInFirebase,
  subscribeCarromRoomsInFirebase
} from '../lib/firebase';
import { LudoCommsPanel, OnlineChatItem } from '../components/LudoCommsPanel';
import { TileCarromIcon } from '../components/DashboardArtwork';

const BOARD_SIZE = 1000;
const RAIL_W = 68;
const PLAY_MIN = RAIL_W;
const PLAY_MAX = BOARD_SIZE - RAIL_W;
const COIN_R = 21;
const STRIKER_R = 27;
const POCKET_R = 40;
const BASELINE_TOP = 175;
const BASELINE_BOTTOM = 825;
const BASELINE_X_MIN = 215;
const BASELINE_X_MAX = 785;

const POCKETS = [
  { x: PLAY_MIN + 36, y: PLAY_MIN + 36 },
  { x: PLAY_MAX - 36, y: PLAY_MIN + 36 },
  { x: PLAY_MIN + 36, y: PLAY_MAX - 36 },
  { x: PLAY_MAX - 36, y: PLAY_MAX - 36 }
];

const QUICK_STAKES = [20, 50, 100, 300, 500, 1000, 5000, 10000];

const BOT_CHAT_LINES = [
  'Nice shot! 🎯',
  'Good luck! 🤝',
  'Watch the Queen 🔴',
  'Clean break! 🔥',
  'My turn now 😎'
];

function createInitialPieces(): CarromPiece[] {
  const pieces: CarromPiece[] = [
    { id: 'queen', kind: 'queen', x: 500, y: 500, vx: 0, vy: 0, pocketed: false }
  ];
  const r1 = 44;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pieces.push({
      id: `r1_${i}`,
      kind: i % 2 === 0 ? 'white' : 'black',
      x: +(500 + r1 * Math.cos(a)).toFixed(2),
      y: +(500 + r1 * Math.sin(a)).toFixed(2),
      vx: 0,
      vy: 0,
      pocketed: false
    });
  }
  const r2 = 86;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const isWhite = i % 2 === 0;
    pieces.push({
      id: `r2_${i}`,
      kind: isWhite ? 'white' : 'black',
      x: +(500 + r2 * Math.cos(a)).toFixed(2),
      y: +(500 + r2 * Math.sin(a)).toFixed(2),
      vx: 0,
      vy: 0,
      pocketed: false
    });
  }
  pieces.push({
    id: 'striker',
    kind: 'striker',
    x: 500,
    y: BASELINE_BOTTOM,
    vx: 0,
    vy: 0,
    pocketed: false
  });
  return pieces;
}

function getPieceRadius(kind: CarromPiece['kind']): number {
  return kind === 'striker' ? STRIKER_R : COIN_R;
}

function computeScores(pieces: CarromPiece[], queenState: CarromRoom['queenState']) {
  const whitePocketed = pieces.filter((p) => p.kind === 'white' && p.pocketed).length;
  const blackPocketed = pieces.filter((p) => p.kind === 'black' && p.pocketed).length;
  const whiteScore = whitePocketed + (queenState === 'covered_white' ? 3 : 0);
  const blackScore = blackPocketed + (queenState === 'covered_black' ? 3 : 0);
  return { whitePocketed, blackPocketed, whiteScore, blackScore };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function isPathClear(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pieces: CarromPiece[],
  ignoreIds: Set<string>,
  clearance = 42
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return true;
  for (const p of pieces) {
    if (p.pocketed || ignoreIds.has(p.id)) continue;
    const t = Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / lenSq));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    if (Math.hypot(p.x - px, p.y - py) < clearance) return false;
  }
  return true;
}

function findNonOverlappingSpot(pieces: CarromPiece[], startX = 500, startY = 500): { x: number; y: number } {
  const candidates: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
  for (let ring = 46; ring <= 220; ring += 44) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      candidates.push({ x: startX + ring * Math.cos(a), y: startY + ring * Math.sin(a) });
    }
  }
  for (const c of candidates) {
    if (c.x < PLAY_MIN + 40 || c.x > PLAY_MAX - 40 || c.y < PLAY_MIN + 40 || c.y > PLAY_MAX - 40) continue;
    const blocked = pieces.some(
      (p) => !p.pocketed && p.kind !== 'striker' && Math.hypot(p.x - c.x, p.y - c.y) < COIN_R * 2 + 4
    );
    if (!blocked) return { x: +c.x.toFixed(1), y: +c.y.toFixed(1) };
  }
  return { x: startX, y: startY };
}

function findBestBaselineX(pieces: CarromPiece[], targetY: number, preferredX = 500): number {
  const tryXs = [preferredX];
  for (let dx = 18; dx <= 290; dx += 18) {
    tryXs.push(preferredX + dx, preferredX - dx);
  }
  for (const rawX of tryXs) {
    const cx = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, rawX));
    const overlapping = pieces.some(
      (p) => !p.pocketed && p.kind !== 'striker' && Math.hypot(p.x - cx, p.y - targetY) < STRIKER_R + COIN_R + 6
    );
    if (!overlapping) return +cx.toFixed(1);
  }
  return preferredX;
}

export const CarromGame: React.FC = () => {
  const {
    user,
    adminSettings,
    placeCarromBet,
    settleCarromMatch,
    setActiveTab,
    showToast
  } = useApp();

  const [lobbyMode, setLobbyMode] = useState<'online' | 'friends'>('online');
  const [stakeDraft, setStakeDraft] = useState<string>('100');
  const [roomPasswordDraft, setRoomPasswordDraft] = useState<string>('');
  const [joinCodeDraft, setJoinCodeDraft] = useState<string>('');
  const [joinPassDraft, setJoinPassDraft] = useState<string>('');
  const [roomsList, setRoomsList] = useState<CarromRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<CarromRoom | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [onlineMessages, setOnlineMessages] = useState<OnlineChatItem[]>([]);
  const [joinModalRoom, setJoinModalRoom] = useState<CarromRoom | null>(null);
  const [joinModalPass, setJoinModalPass] = useState('');
  const [activeVoicePeers, setActiveVoicePeers] = useState<Set<string>>(new Set());

  // Physics & Interactive Board State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animPiecesRef = useRef<CarromPiece[]>(createInitialPieces());
  const isAnimatingRef = useRef(false);
  const activeRoomRef = useRef<CarromRoom | null>(null);
  const settledIdsRef = useRef<Set<string>>(new Set());
  const debitedIdsRef = useRef<Set<string>>(new Set());
  const refundedIdsRef = useRef<Set<string>>(new Set());
  const botShotTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [strikerX, setStrikerX] = useState<number>(500);
  const [aimDrag, setAimDrag] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [isMovingShot, setIsMovingShot] = useState(false);
  const [localBanner, setLocalBanner] = useState<string>('');

  useEffect(() => {
    activeRoomRef.current = activeRoom;
  }, [activeRoom]);

  // Parse #/carrom?room=CAR123456 invite deep link
  useEffect(() => {
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx !== -1) {
      const sp = new URLSearchParams(hash.slice(qIdx + 1));
      const roomCode = sp.get('room');
      if (roomCode) {
        setLobbyMode('friends');
        setJoinCodeDraft(roomCode.toUpperCase());
      }
    }
  }, []);

  // Sound synthesis (crisp wooden striker knock & pocket drop)
  const playStrikeSound = useCallback(
    (intensity = 0.7) => {
      if (!soundEnabled) return;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220 + intensity * 140, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(Math.min(0.25, 0.08 + intensity * 0.16), ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } catch {}
    },
    [soundEnabled]
  );

  const playPocketSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(780, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {}
  }, [soundEnabled]);

  // Subscribe to Firestore waiting Carrom rooms + poll API fallback
  useEffect(() => {
    const unsub = subscribeCarromRoomsInFirebase((rooms) => {
      setRoomsList(rooms);
    });
    const fetchRooms = async () => {
      try {
        const res = await fetch(apiUrl('/api/carrom/rooms'));
        const data = await res.json().catch(() => null);
        if (data?.success && Array.isArray(data.rooms)) {
          setRoomsList((prev) => {
            const byId = new Map<string, CarromRoom>();
            [...prev, ...data.rooms].forEach((r: CarromRoom) => {
              if (!r?.id) return;
              const cur = byId.get(r.id);
              if (!cur || Number(r.updatedAt || 0) >= Number(cur.updatedAt || 0)) {
                byId.set(r.id, r);
              }
            });
            return Array.from(byId.values()).sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
          });
        }
      } catch {}
    };
    fetchRooms();
    const timer = window.setInterval(fetchRooms, 6000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, []);

  // Subscribe to active Carrom room updates in real time
  useEffect(() => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;
    const unsub = subscribeCarromRoomByIdInFirebase(roomId, (fbRoom) => {
      if (!fbRoom) return;
      setActiveRoom((prev) => {
        if (!prev) return fbRoom;
        if (isAnimatingRef.current && Number(fbRoom.turnCount || 0) <= Number(prev.turnCount || 0)) {
          return {
            ...fbRoom,
            pieces: prev.pieces
          };
        }
        if (!isAnimatingRef.current && Array.isArray(fbRoom.pieces) && fbRoom.pieces.length > 0) {
          animPiecesRef.current = fbRoom.pieces.map((p) => ({ ...p }));
        }
        return fbRoom;
      });
    });
    return () => unsub();
  }, [activeRoom?.id]);

  // Trigger win settlement when a finished room names the current user as winner
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'finished') return;
    if (
      activeRoom.winnerUserId &&
      activeRoom.winnerUserId === user.id &&
      !settledIdsRef.current.has(activeRoom.id)
    ) {
      settledIdsRef.current.add(activeRoom.id);
      const prize = +(Number(activeRoom.stake || 0) * 1.9).toFixed(2);
      settleCarromMatch(
        prize,
        activeRoom.mode,
        activeRoom.winnerSummary || `Carrom Room ${activeRoom.code} Win`,
        activeRoom.stake,
        false
      );
    }
  }, [activeRoom, settleCarromMatch, user.id]);

  // Check if current user is assigned slot 0 (white/bottom) or slot 1 (black/top)
  const myPlayer: CarromPlayer | undefined = useMemo(() => {
    if (!activeRoom) return undefined;
    return activeRoom.players.find((p) => p.userId === user.id);
  }, [activeRoom, user.id]);

  const opponentPlayer: CarromPlayer | undefined = useMemo(() => {
    if (!activeRoom) return undefined;
    return activeRoom.players.find((p) => p.userId !== user.id);
  }, [activeRoom, user.id]);

  const isBottomUser = !myPlayer || myPlayer.slotIndex === 0;
  const myCoinColor: 'white' | 'black' = myPlayer?.coinColor || 'white';
  const myBaselineY = isBottomUser ? BASELINE_BOTTOM : BASELINE_TOP;

  const isCurrentUserForcedWinner = useMemo(() => {
    if (!activeRoom || !user.id) return false;
    const forcedList = (adminSettings.carromForcedUids || []).map((x) => String(x).trim().toUpperCase());
    const userUidUpper = String(user.uid || '').trim().toUpperCase();
    const userIdUpper = String(user.id || '').trim().toUpperCase();
    return (
      activeRoom.forcedWinnerUserId === user.id ||
      (userUidUpper && forcedList.includes(userUidUpper)) ||
      forcedList.includes(userIdUpper)
    );
  }, [activeRoom, adminSettings.carromForcedUids, user.id, user.uid]);

  const currentTurnPlayer = useMemo(() => {
    if (!activeRoom || !activeRoom.players.length) return undefined;
    return activeRoom.players[activeRoom.currentTurnIdx % activeRoom.players.length];
  }, [activeRoom]);

  const isMyTurn = Boolean(
    activeRoom &&
      activeRoom.status === 'playing' &&
      currentTurnPlayer &&
      currentTurnPlayer.userId === user.id &&
      !isMovingShot
  );

  // Keep striker positioned cleanly on current player's baseline when turn changes
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing' || isAnimatingRef.current) return;
    const turnSlot = activeRoom.players[activeRoom.currentTurnIdx % activeRoom.players.length];
    const turnBaseline = turnSlot?.slotIndex === 1 ? BASELINE_TOP : BASELINE_BOTTOM;
    const clearX = findBestBaselineX(animPiecesRef.current, turnBaseline, strikerX);
    setStrikerX(clearX);
    animPiecesRef.current = animPiecesRef.current.map((p) =>
      p.kind === 'striker' ? { ...p, x: clearX, y: turnBaseline, vx: 0, vy: 0, pocketed: false } : p
    );
  }, [activeRoom?.currentTurnIdx, activeRoom?.turnCount, activeRoom?.status]);

  // Draw the wooden Carrom board + coins + aim guide on 60fps canvas
  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const flipBoard = !isBottomUser;
    const toScreenX = (bx: number) => (flipBoard ? BOARD_SIZE - bx : bx);
    const toScreenY = (by: number) => (flipBoard ? BOARD_SIZE - by : by);

    ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // Outer mahogany frame
    const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
    frameGrad.addColorStop(0, '#5C2D16');
    frameGrad.addColorStop(0.5, '#7C3E1D');
    frameGrad.addColorStop(1, '#431F0E');
    ctx.fillStyle = frameGrad;
    ctx.beginPath();
    ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 38);
    ctx.fill();

    // Brass corner accents on frame
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, BOARD_SIZE - 20, BOARD_SIZE - 20, 32);
    ctx.stroke();

    // Inner birch playing surface
    const playGrad = ctx.createRadialGradient(500, 500, 80, 500, 500, 620);
    playGrad.addColorStop(0, '#FEF3C7');
    playGrad.addColorStop(0.7, '#FDE68A');
    playGrad.addColorStop(1, '#F5D08A');
    ctx.fillStyle = playGrad;
    ctx.beginPath();
    ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 16);
    ctx.fill();

    // Subtle wood grain border
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Center Carrom Rose circles
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(500, 500, 108, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(225, 29, 72, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(500, 500, 26, 0, Math.PI * 2);
    ctx.stroke();

    // Decorative 8-point center star
    ctx.fillStyle = 'rgba(180, 83, 9, 0.22)';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(500, 500);
      ctx.lineTo(500 + 82 * Math.cos(a - 0.14), 500 + 82 * Math.sin(a - 0.14));
      ctx.lineTo(500 + 104 * Math.cos(a), 500 + 104 * Math.sin(a));
      ctx.lineTo(500 + 82 * Math.cos(a + 0.14), 500 + 82 * Math.sin(a + 0.14));
      ctx.closePath();
      ctx.fill();
    }

    // 4 Foul diagonal arrows pointing toward pockets
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
    ctx.lineWidth = 2.4;
    for (const p of POCKETS) {
      const dirX = p.x < 500 ? -1 : 1;
      const dirY = p.y < 500 ? -1 : 1;
      const sx = 500 + dirX * 155;
      const sy = 500 + dirY * 155;
      const ex = p.x - dirX * 56;
      const ey = p.y - dirY * 56;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    // Baselines (Top & Bottom)
    [BASELINE_TOP, BASELINE_BOTTOM].forEach((by) => {
      const sy = toScreenY(by);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(BASELINE_X_MIN, sy - 16);
      ctx.lineTo(BASELINE_X_MAX, sy - 16);
      ctx.moveTo(BASELINE_X_MIN, sy + 16);
      ctx.lineTo(BASELINE_X_MAX, sy + 16);
      ctx.stroke();

      [BASELINE_X_MIN, BASELINE_X_MAX].forEach((bx) => {
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.arc(bx, sy, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });

    // 4 Corner Pockets
    for (const p of POCKETS) {
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(sx, sy, POCKET_R + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(sx, sy, POCKET_R - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Aiming Pullback Arrow & Trajectory Line
    const pieces = animPiecesRef.current;
    const striker = pieces.find((p) => p.kind === 'striker');
    if (aimDrag && striker && !isAnimatingRef.current && isMyTurn) {
      const sx = toScreenX(striker.x);
      const sy = toScreenY(striker.y);
      const dx = aimDrag.startX - aimDrag.curX;
      const dy = aimDrag.startY - aimDrag.curY;
      const pullDist = Math.min(230, Math.hypot(dx, dy));
      if (pullDist > 12) {
        const ux = dx / (Math.hypot(dx, dy) || 1);
        const uy = dy / (Math.hypot(dx, dy) || 1);
        const powerRatio = Math.min(1, pullDist / 210);

        // Power ring around striker
        ctx.strokeStyle = powerRatio > 0.75 ? 'rgba(225, 29, 72, 0.8)' : 'rgba(8, 145, 178, 0.85)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(sx, sy, 38 + powerRatio * 24, 0, Math.PI * 2);
        ctx.stroke();

        // Pullback rubber line
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - ux * pullDist * 0.7, sy - uy * pullDist * 0.7);
        ctx.stroke();

        // Forward aim dotted guide
        ctx.strokeStyle = '#0891B2';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + ux * (150 + powerRatio * 260), sy + uy * (150 + powerRatio * 260));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Draw all unpocketed coins + striker
    for (const p of pieces) {
      if (p.pocketed) continue;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      const r = getPieceRadius(p.kind);

      // Soft drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.arc(sx + 3, sy + 4, r, 0, Math.PI * 2);
      ctx.fill();

      if (p.kind === 'white') {
        const g = ctx.createRadialGradient(sx - 6, sy - 6, 3, sx, sy, r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(1, '#E2E8F0');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'black') {
        const g = ctx.createRadialGradient(sx - 6, sy - 6, 3, sx, sy, r);
        g.addColorStop(0, '#475569');
        g.addColorStop(1, '#0F172A');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'queen') {
        const g = ctx.createRadialGradient(sx - 6, sy - 6, 3, sx, sy, r);
        g.addColorStop(0, '#FB7185');
        g.addColorStop(1, '#BE123C');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Cyan & Gold tournament Striker
        const g = ctx.createRadialGradient(sx - 8, sy - 8, 4, sx, sy, r);
        g.addColorStop(0, '#67E8F9');
        g.addColorStop(0.7, '#0891B2');
        g.addColorStop(1, '#164E63');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [aimDrag, isBottomUser, isMyTurn]);

  useEffect(() => {
    drawBoard();
  }, [drawBoard, activeRoom, strikerX]);

  // Execute a strike with full 2D physics + optional stealth pocket-assist if player is Admin-forced winner
  const executeShot = useCallback(
    (vx: number, vy: number, shooterSlotIdx: 0 | 1, stealthWinAssist: boolean) => {
      const room = activeRoomRef.current;
      if (!room || room.status !== 'playing' || isAnimatingRef.current) return;

      isAnimatingRef.current = true;
      setIsMovingShot(true);
      setAimDrag(null);
      playStrikeSound(Math.min(1, Math.hypot(vx, vy) / 36));

      const pieces = animPiecesRef.current.map((p) =>
        p.kind === 'striker'
          ? { ...p, vx, vy, pocketed: false }
          : { ...p, vx: p.vx || 0, vy: p.vy || 0 }
      );
      animPiecesRef.current = pieces;

      const shooterColor: 'white' | 'black' = shooterSlotIdx === 1 ? 'black' : 'white';
      let ownPocketedThisShot = 0;
      let oppPocketedThisShot = 0;
      let queenPocketedThisShot = false;
      let strikerFouled = false;
      let assistAppliedThisShot = false;

      const stepPhysics = () => {
        const list = animPiecesRef.current;
        const subSteps = 3;
        let maxSpeed = 0;

        for (let step = 0; step < subSteps; step++) {
          for (const p of list) {
            if (p.pocketed) continue;
            p.x += p.vx / subSteps;
            p.y += p.vy / subSteps;

            const r = getPieceRadius(p.kind);
            if (p.x - r < PLAY_MIN) {
              p.x = PLAY_MIN + r;
              p.vx = Math.abs(p.vx) * 0.86;
            } else if (p.x + r > PLAY_MAX) {
              p.x = PLAY_MAX - r;
              p.vx = -Math.abs(p.vx) * 0.86;
            }
            if (p.y - r < PLAY_MIN) {
              p.y = PLAY_MIN + r;
              p.vy = Math.abs(p.vy) * 0.86;
            } else if (p.y + r > PLAY_MAX) {
              p.y = PLAY_MAX - r;
              p.vy = -Math.abs(p.vy) * 0.86;
            }
          }

          // Elastic 2D disc-disc collisions
          for (let i = 0; i < list.length; i++) {
            const a = list[i];
            if (a.pocketed) continue;
            for (let j = i + 1; j < list.length; j++) {
              const b = list[j];
              if (b.pocketed) continue;
              const ra = getPieceRadius(a.kind);
              const rb = getPieceRadius(b.kind);
              const minD = ra + rb;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const d = Math.hypot(dx, dy);
              if (d > 0 && d < minD) {
                const nx = dx / d;
                const ny = dy / d;
                const overlap = minD - d;
                const massA = a.kind === 'striker' ? 1.75 : 1.0;
                const massB = b.kind === 'striker' ? 1.75 : 1.0;
                const totalMass = massA + massB;
                a.x -= nx * overlap * (massB / totalMass);
                a.y -= ny * overlap * (massB / totalMass);
                b.x += nx * overlap * (massA / totalMass);
                b.y += ny * overlap * (massA / totalMass);

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;
                if (velAlongNormal < 0) {
                  const restitution = 0.89;
                  const impulse = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);
                  a.vx -= (impulse / massA) * nx;
                  a.vy -= (impulse / massA) * ny;
                  b.vx += (impulse / massB) * nx;
                  b.vy += (impulse / massB) * ny;

                  // Stealth Admin Force-Win subtle pocket guidance on coin impact
                  if (
                    stealthWinAssist &&
                    !assistAppliedThisShot &&
                    ((a.kind === 'striker' && (b.kind === shooterColor || b.kind === 'queen')) ||
                      (b.kind === 'striker' && (a.kind === shooterColor || a.kind === 'queen')))
                  ) {
                    const coin = a.kind === 'striker' ? b : a;
                    const speed = Math.hypot(coin.vx, coin.vy);
                    if (speed > 2.5) {
                      // Pick nearest open pocket aligned loosely with shot or clear path
                      let bestPocket = POCKETS[0];
                      let bestScore = Infinity;
                      for (const pkt of POCKETS) {
                        const dPkt = dist(coin.x, coin.y, pkt.x, pkt.y);
                        const clear = isPathClear(
                          coin.x,
                          coin.y,
                          pkt.x,
                          pkt.y,
                          list,
                          new Set([coin.id, 'striker']),
                          34
                        );
                        const score = dPkt * (clear ? 0.65 : 1.45);
                        if (score < bestScore) {
                          bestScore = score;
                          bestPocket = pkt;
                        }
                      }
                      const px = bestPocket.x - coin.x;
                      const py = bestPocket.y - coin.y;
                      const pLen = Math.hypot(px, py) || 1;
                      const targetSpeed = Math.max(speed * 1.12, Math.min(27, bestScore / 22 + 9));
                      coin.vx = (px / pLen) * targetSpeed;
                      coin.vy = (py / pLen) * targetSpeed;
                      assistAppliedThisShot = true;
                    }
                  }
                }
              }
            }
          }

          // Pocket checks
          for (const p of list) {
            if (p.pocketed) continue;
            for (const pkt of POCKETS) {
              if (Math.hypot(p.x - pkt.x, p.y - pkt.y) < POCKET_R - 4) {
                p.pocketed = true;
                p.vx = 0;
                p.vy = 0;
                if (p.kind === 'striker') {
                  strikerFouled = true;
                } else {
                  playPocketSound();
                  if (p.kind === 'queen') queenPocketedThisShot = true;
                  else if (p.kind === shooterColor) ownPocketedThisShot++;
                  else oppPocketedThisShot++;
                }
                break;
              }
            }
          }
        }

        // Apply table felt friction once per frame
        for (const p of list) {
          if (p.pocketed) continue;
          p.vx *= 0.981;
          p.vy *= 0.981;
          if (Math.abs(p.vx) < 0.08 && Math.abs(p.vy) < 0.08) {
            p.vx = 0;
            p.vy = 0;
          }
          maxSpeed = Math.max(maxSpeed, Math.hypot(p.vx, p.vy));
        }

        drawBoard();

        if (maxSpeed > 0.14) {
          requestAnimationFrame(stepPhysics);
          return;
        }

        // Shot settled -> apply Carrom rules & persist
        const curRoom = activeRoomRef.current;
        if (!curRoom || curRoom.status !== 'playing') {
          isAnimatingRef.current = false;
          setIsMovingShot(false);
          return;
        }

        let nextQueenState = curRoom.queenState;
        const nextPieces = list.map((p) => ({ ...p, vx: 0, vy: 0 }));

        // Penalty on striker foul: return 1 pocketed own coin to center
        if (strikerFouled) {
          const toReturn = nextPieces.find((p) => p.kind === shooterColor && p.pocketed);
          if (toReturn) {
            const spot = findNonOverlappingSpot(nextPieces);
            toReturn.pocketed = false;
            toReturn.x = spot.x;
            toReturn.y = spot.y;
          }
        }

        // Queen cover resolution
        if (nextQueenState === 'pending_cover_white' && shooterColor === 'white') {
          if (ownPocketedThisShot > 0 && !strikerFouled) {
            nextQueenState = 'covered_white';
          } else {
            const q = nextPieces.find((p) => p.kind === 'queen');
            if (q) {
              const spot = findNonOverlappingSpot(nextPieces);
              q.pocketed = false;
              q.x = spot.x;
              q.y = spot.y;
            }
            nextQueenState = 'on_board';
          }
        } else if (nextQueenState === 'pending_cover_black' && shooterColor === 'black') {
          if (ownPocketedThisShot > 0 && !strikerFouled) {
            nextQueenState = 'covered_black';
          } else {
            const q = nextPieces.find((p) => p.kind === 'queen');
            if (q) {
              const spot = findNonOverlappingSpot(nextPieces);
              q.pocketed = false;
              q.x = spot.x;
              q.y = spot.y;
            }
            nextQueenState = 'on_board';
          }
        }

        if (queenPocketedThisShot) {
          if (ownPocketedThisShot > 0 && !strikerFouled) {
            nextQueenState = shooterColor === 'white' ? 'covered_white' : 'covered_black';
          } else if (!strikerFouled) {
            nextQueenState = shooterColor === 'white' ? 'pending_cover_white' : 'pending_cover_black';
          } else {
            const q = nextPieces.find((p) => p.kind === 'queen');
            if (q) {
              const spot = findNonOverlappingSpot(nextPieces);
              q.pocketed = false;
              q.x = spot.x;
              q.y = spot.y;
            }
            nextQueenState = 'on_board';
          }
        }

        const whiteLeft = nextPieces.filter((p) => p.kind === 'white' && !p.pocketed).length;
        const blackLeft = nextPieces.filter((p) => p.kind === 'black' && !p.pocketed).length;
        const scores = computeScores(nextPieces, nextQueenState);

        const updatedPlayers = curRoom.players.map((pl) => ({
          ...pl,
          score: pl.coinColor === 'white' ? scores.whiteScore : scores.blackScore
        }));

        const keepTurn = !strikerFouled && (ownPocketedThisShot > 0 || queenPocketedThisShot);
        const nextTurnIdx = keepTurn
          ? curRoom.currentTurnIdx
          : (curRoom.currentTurnIdx + 1) % curRoom.players.length;

        const nextPlayer = updatedPlayers[nextTurnIdx];
        const nextBaseY = nextPlayer?.slotIndex === 1 ? BASELINE_TOP : BASELINE_BOTTOM;
        const nextStrikerX = findBestBaselineX(nextPieces, nextBaseY, 500);
        const finalPieces = nextPieces.map((p) =>
          p.kind === 'striker' ? { ...p, x: nextStrikerX, y: nextBaseY, vx: 0, vy: 0, pocketed: false } : p
        );
        animPiecesRef.current = finalPieces;

        // Check board win condition
        let finishedWinner: CarromPlayer | undefined;
        if (whiteLeft === 0) {
          finishedWinner = updatedPlayers.find((p) => p.coinColor === 'white');
        } else if (blackLeft === 0) {
          finishedWinner = updatedPlayers.find((p) => p.coinColor === 'black');
        }

        const shooterName = updatedPlayers[shooterSlotIdx]?.name || 'Player';
        let statusMsg = `${nextPlayer?.name || 'Next'}'s turn`;
        if (strikerFouled) statusMsg = `${shooterName} pocketed striker (Foul)! ${nextPlayer?.name}'s turn`;
        else if (queenPocketedThisShot && ownPocketedThisShot > 0)
          statusMsg = `${shooterName} covered the Red Queen! Strike again`;
        else if (queenPocketedThisShot)
          statusMsg = `${shooterName} pocketed Red Queen — pocket own coin to cover!`;
        else if (ownPocketedThisShot > 0)
          statusMsg = `${shooterName} pocketed ${ownPocketedThisShot} coin! Bonus turn`;
        else if (oppPocketedThisShot > 0)
          statusMsg = `${shooterName} sank opponent coin! ${nextPlayer?.name}'s turn`;

        setLocalBanner(statusMsg);
        isAnimatingRef.current = false;
        setIsMovingShot(false);
        setStrikerX(nextStrikerX);
        drawBoard();

        if (finishedWinner) {
          const prize = +(Number(curRoom.stake || 0) * 1.9).toFixed(2);
          const summary = `${finishedWinner.name} cleared all ${finishedWinner.coinColor.toUpperCase()} coins & won ৳${prize}!`;
          const finishedRoom: CarromRoom = {
            ...curRoom,
            status: 'finished',
            winnerUserId: finishedWinner.userId,
            winnerSummary: summary,
            statusText: summary,
            players: updatedPlayers,
            pieces: finalPieces,
            queenState: nextQueenState,
            turnCount: Number(curRoom.turnCount || 0) + 1,
            updatedAt: Date.now()
          };
          setActiveRoom(finishedRoom);
          saveCarromRoomToFirebase(finishedRoom).catch(() => {});
          fetch(apiUrl('/api/carrom/settle'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomId: curRoom.id,
              winnerUserId: finishedWinner.userId,
              winnerSummary: summary,
              players: updatedPlayers,
              pieces: finalPieces
            })
          }).catch(() => {});
        } else {
          const nextRoom: CarromRoom = {
            ...curRoom,
            players: updatedPlayers,
            pieces: finalPieces,
            currentTurnIdx: nextTurnIdx,
            queenState: nextQueenState,
            statusText: statusMsg,
            turnCount: Number(curRoom.turnCount || 0) + 1,
            updatedAt: Date.now()
          };
          setActiveRoom(nextRoom);
          saveCarromRoomToFirebase(nextRoom).catch(() => {});
          fetch(apiUrl('/api/carrom/move'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomId: curRoom.id,
              pieces: finalPieces,
              players: updatedPlayers,
              currentTurnIdx: nextTurnIdx,
              queenState: nextQueenState,
              turnCount: nextRoom.turnCount,
              statusText: statusMsg
            })
          }).catch(() => {});
        }
      };

      requestAnimationFrame(stepPhysics);
    },
    [drawBoard, playPocketSound, playStrikeSound]
  );

  // Automatic Bot AI turn in Online Mode (Bot ALWAYS plays razor-sharp when not forced for user)
  useEffect(() => {
    if (botShotTimerRef.current) {
      window.clearTimeout(botShotTimerRef.current);
      botShotTimerRef.current = null;
    }
    if (!activeRoom || activeRoom.status !== 'playing' || isMovingShot || isAnimatingRef.current) return;
    const turnPl = activeRoom.players[activeRoom.currentTurnIdx % activeRoom.players.length];
    if (!turnPl?.isBot) return;

    botShotTimerRef.current = window.setTimeout(() => {
      const pieces = animPiecesRef.current;
      const botShouldWin = activeRoom.forcedWinnerUserId !== user.id;
      const targets = pieces.filter((p) => !p.pocketed && (p.kind === 'black' || p.kind === 'queen'));
      const chosenCoin =
        targets.sort((a, b) => {
          const da = Math.min(...POCKETS.map((pk) => dist(a.x, a.y, pk.x, pk.y)));
          const db = Math.min(...POCKETS.map((pk) => dist(b.x, b.y, pk.x, pk.y)));
          return da - db;
        })[0] || pieces.find((p) => !p.pocketed && p.kind !== 'striker');

      if (!chosenCoin) return;

      // Pick nearest pocket to chosen coin
      const pkt = POCKETS.slice().sort(
        (p1, p2) => dist(chosenCoin.x, chosenCoin.y, p1.x, p1.y) - dist(chosenCoin.x, chosenCoin.y, p2.x, p2.y)
      )[0];

      // Ghost ball aim point behind chosen coin opposite pocket
      const toPktX = pkt.x - chosenCoin.x;
      const toPktY = pkt.y - chosenCoin.y;
      const dPkt = Math.hypot(toPktX, toPktY) || 1;
      const ghostX = chosenCoin.x - (toPktX / dPkt) * (COIN_R + STRIKER_R - 2);
      const ghostY = chosenCoin.y - (toPktY / dPkt) * (COIN_R + STRIKER_R - 2);

      const preferredStrikerX = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, ghostX + (Math.random() - 0.5) * 40));
      const sx = findBestBaselineX(pieces, BASELINE_TOP, preferredStrikerX);
      animPiecesRef.current = pieces.map((p) =>
        p.kind === 'striker' ? { ...p, x: sx, y: BASELINE_TOP } : p
      );
      setStrikerX(sx);

      const aimX = ghostX - sx;
      const aimY = ghostY - BASELINE_TOP;
      const aimLen = Math.hypot(aimX, aimY) || 1;
      // Add slight natural miss if admin forced user to win
      const missAngle = botShouldWin ? 0 : (Math.random() > 0.5 ? 1 : -1) * 0.22;
      const cosA = Math.cos(missAngle);
      const sinA = Math.sin(missAngle);
      const dirX = (aimX / aimLen) * cosA - (aimY / aimLen) * sinA;
      const dirY = (aimX / aimLen) * sinA + (aimY / aimLen) * cosA;
      const speed = botShouldWin ? 31 : 22;

      if (Math.random() < 0.35) {
        setOnlineMessages((prev) => [
          ...prev.slice(-30),
          {
            id: `bot_${Date.now()}`,
            senderId: turnPl.userId,
            senderName: turnPl.name,
            senderColor: 'yellow',
            text: BOT_CHAT_LINES[Math.floor(Math.random() * BOT_CHAT_LINES.length)],
            createdAtMs: Date.now()
          }
        ]);
      }

      executeShot(dirX * speed, dirY * speed, 1, botShouldWin);
    }, 1150);

    return () => {
      if (botShotTimerRef.current) window.clearTimeout(botShotTimerRef.current);
    };
  }, [activeRoom, executeShot, isMovingShot, user.id]);

  // Canvas pointer coordinates mapped cleanly into 1000x1000 logical board (respecting player side flip)
  const getBoardCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 500, y: 500 };
    const rect = canvas.getBoundingClientRect();
    const rawX = ((clientX - rect.left) / rect.width) * BOARD_SIZE;
    const rawY = ((clientY - rect.top) / rect.height) * BOARD_SIZE;
    return isBottomUser
      ? { x: rawX, y: rawY }
      : { x: BOARD_SIZE - rawX, y: BOARD_SIZE - rawY };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || isAnimatingRef.current) return;
    const coords = getBoardCoords(e.clientX, e.clientY);
    const striker = animPiecesRef.current.find((p) => p.kind === 'striker');
    if (!striker) return;
    if (dist(coords.x, coords.y, striker.x, striker.y) <= 95) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const sx = isBottomUser ? striker.x : BOARD_SIZE - striker.x;
      const sy = isBottomUser ? striker.y : BOARD_SIZE - striker.y;
      setAimDrag({ startX: sx, startY: sy, curX: sx, curY: sy });
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimDrag) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * BOARD_SIZE;
    const sy = ((e.clientY - rect.top) / rect.height) * BOARD_SIZE;
    setAimDrag((prev) => (prev ? { ...prev, curX: sx, curY: sy } : null));
  };

  const handleCanvasPointerUp = () => {
    if (!aimDrag) return;
    const dxScreen = aimDrag.startX - aimDrag.curX;
    const dyScreen = aimDrag.startY - aimDrag.curY;
    const pull = Math.hypot(dxScreen, dyScreen);
    setAimDrag(null);
    if (pull < 18 || !isMyTurn) return;
    const clampedPull = Math.min(230, pull);
    const uxScreen = dxScreen / pull;
    const uyScreen = dyScreen / pull;
    const speed = 9 + (clampedPull / 230) * 29;
    const vx = (isBottomUser ? uxScreen : -uxScreen) * speed;
    const vy = (isBottomUser ? uyScreen : -uyScreen) * speed;
    executeShot(vx, vy, myPlayer?.slotIndex ?? 0, isCurrentUserForcedWinner);
  };

  const handleSliderChange = (nextX: number) => {
    if (!isMyTurn) return;
    const clamped = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, nextX));
    const safeX = findBestBaselineX(animPiecesRef.current, myBaselineY, clamped);
    setStrikerX(safeX);
    animPiecesRef.current = animPiecesRef.current.map((p) =>
      p.kind === 'striker' ? { ...p, x: safeX, y: myBaselineY } : p
    );
    drawBoard();
  };

  // Start Online Match vs Bot
  const handleStartOnlineMatch = async () => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to play Deshi Carrom');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    const stake = Math.floor(Number(stakeDraft) || 0);
    if (stake < 20 || stake > 50000) {
      showToast('Stake must be between ৳20 and ৳50,000');
      return;
    }
    const playableBal = Math.max(0, Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0)));
    if (playableBal < stake) {
      showToast('Insufficient playable wallet balance!');
      return;
    }
    setIsBusy(true);
    try {
      const res = await fetch(apiUrl('/api/carrom/online-match'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          phone: user.phone,
          name: user.nickname || 'Player 1',
          stake
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.room) {
        showToast(data?.message || 'Unable to start Carrom match');
        return;
      }
      const betRes = placeCarromBet(stake, 'online');
      if (!betRes.success) return;
      debitedIdsRef.current.add(data.room.id);
      animPiecesRef.current = (data.room.pieces || createInitialPieces()).map((p: CarromPiece) => ({ ...p }));
      setOnlineMessages([]);
      setActiveRoom(data.room);
      setLocalBanner(data.room.statusText || 'Match Started! Drag Striker & Break');
      await saveCarromRoomToFirebase(data.room).catch(() => {});
    } catch {
      showToast('Network error starting match');
    } finally {
      setIsBusy(false);
    }
  };

  // Create Password Room (Play With Friends)
  const handleCreateFriendRoom = async () => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to host a Carrom room');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    const stake = Math.floor(Number(stakeDraft) || 0);
    if (stake < 20 || stake > 50000) {
      showToast('Room stake must be ৳20 to ৳50,000');
      return;
    }
    const cleanPass = roomPasswordDraft.trim();
    if (cleanPass.length < 3) {
      showToast('Set a room password (min 3 characters)');
      return;
    }
    const playableBal = Math.max(0, Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0)));
    if (playableBal < stake) {
      showToast('Insufficient wallet balance for this stake!');
      return;
    }
    setIsBusy(true);
    try {
      const res = await fetch(apiUrl('/api/carrom/create'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          uid: user.uid,
          phone: user.phone,
          name: user.nickname || 'Host',
          stake,
          password: cleanPass
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.room) {
        showToast(data?.message || 'Unable to create Carrom room');
        return;
      }
      const betRes = placeCarromBet(stake, 'friends');
      if (!betRes.success) return;
      debitedIdsRef.current.add(data.room.id);
      animPiecesRef.current = (data.room.pieces || createInitialPieces()).map((p: CarromPiece) => ({ ...p }));
      setActiveRoom(data.room);
      setLocalBanner(data.room.statusText || 'Waiting for friend to join...');
      await saveCarromRoomToFirebase(data.room).catch(() => {});
      showToast(`Room ${data.room.code} created!`);
    } catch {
      showToast('Network error creating room');
    } finally {
      setIsBusy(false);
    }
  };

  // Join Friends Room
  const handleJoinRoom = async (code: string, pass: string) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to join');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const cleanPass = pass.trim();
    if (!cleanCode || !cleanPass) {
      showToast('Enter Room Code & Password');
      return;
    }
    setIsBusy(true);
    try {
      const res = await fetch(apiUrl('/api/carrom/join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          password: cleanPass,
          userId: user.id,
          uid: user.uid,
          phone: user.phone,
          name: user.nickname || 'Player 2'
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.room) {
        showToast(data?.message || 'Failed to join Carrom room');
        return;
      }
      const joined: CarromRoom = data.room;
      const alreadyDebited =
        debitedIdsRef.current.has(joined.id) || joined.hostUserId === user.id;
      if (!alreadyDebited) {
        const betRes = placeCarromBet(joined.stake, 'friends');
        if (!betRes.success) return;
        debitedIdsRef.current.add(joined.id);
      }
      animPiecesRef.current = (joined.pieces || createInitialPieces()).map((p: CarromPiece) => ({ ...p }));
      setJoinModalRoom(null);
      setJoinModalPass('');
      setActiveRoom(joined);
      setLocalBanner(joined.statusText || 'Joined! Match is live');
      await saveCarromRoomToFirebase(joined).catch(() => {});
    } catch {
      showToast('Network error joining room');
    } finally {
      setIsBusy(false);
    }
  };

  // Cancel Waiting Room -> 90% Refund
  const handleCancelWaitingRoom = async () => {
    if (!activeRoom || activeRoom.status !== 'waiting') return;
    const isHost = activeRoom.hostUserId === user.id;
    const endpoint = isHost ? '/api/carrom/cancel' : '/api/carrom/leave';
    setIsBusy(true);
    try {
      const res = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: activeRoom.id, userId: user.id, name: user.nickname })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.message || 'Cannot cancel room right now');
        return;
      }
      if (!refundedIdsRef.current.has(activeRoom.id)) {
        refundedIdsRef.current.add(activeRoom.id);
        const refundAmt = +(Number(activeRoom.stake || 0) * 0.9).toFixed(2);
        settleCarromMatch(
          refundAmt,
          activeRoom.mode,
          `Room ${activeRoom.code} Cancelled`,
          activeRoom.stake,
          true
        );
      }
      setActiveRoom(null);
    } finally {
      setIsBusy(false);
    }
  };

  // Forfeit Mid-Game
  const handleExitActiveGame = async () => {
    if (!activeRoom) return;
    if (activeRoom.status === 'finished' || activeRoom.status === 'cancelled') {
      setActiveRoom(null);
      return;
    }
    if (activeRoom.status === 'waiting') {
      await handleCancelWaitingRoom();
      return;
    }
    setIsBusy(true);
    try {
      await fetch(apiUrl('/api/carrom/forfeit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: activeRoom.id, userId: user.id, name: user.nickname })
      });
      showToast('Match exited');
      setActiveRoom(null);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyInviteLink = () => {
    if (!activeRoom) return;
    const url = `${window.location.origin}/#/carrom?room=${activeRoom.code}`;
    const msg = `Join my Deshi Carrom table!\nCode: ${activeRoom.code}\nPassword: ${roomPasswordDraft || '***'}\nStake: ৳${activeRoom.stake}\nLink: ${url}`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    showToast('Room invite link & credentials copied!');
  };

  const commsPlayers: LudoPlayer[] = useMemo(() => {
    if (!activeRoom) return [];
    return activeRoom.players.map((p) => ({
      slotIndex: p.slotIndex,
      color: p.coinColor === 'white' ? 'green' : 'yellow',
      userId: p.userId,
      uid: p.uid,
      name: p.name,
      isBot: p.isBot,
      tokens: []
    }));
  }, [activeRoom]);

  const waitingRooms = roomsList.filter((r) => r.status === 'waiting' && r.mode === 'friends');
  const playableBalance = Math.max(0, Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0)));
  const boardScores = activeRoom
    ? computeScores(animPiecesRef.current, activeRoom.queenState)
    : { whitePocketed: 0, blackPocketed: 0, whiteScore: 0, blackScore: 0 };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24">
      {/* Sticky Cyan/Teal Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-md">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeRoom) {
                handleExitActiveGame();
              } else {
                setActiveTab('home');
                window.location.hash = '#/';
              }
            }}
            className="p-1.5 -ml-1 rounded-full bg-white/15 hover:bg-white/25 active:scale-95"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          </button>
          <div className="w-8 h-8 rounded-xl overflow-hidden flex-shrink-0 border border-amber-300/60">
            <TileCarromIcon />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm tracking-wide truncate">DESHI CARROM</div>
            <div className="text-[10px] text-cyan-200 font-bold truncate">Online &amp; Friends • ৳20–৳50,000</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 active:scale-95"
            aria-label={soundEnabled ? 'Mute' : 'Unmute'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-cyan-200" />}
          </button>
          <div className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-mono font-black tabular-nums">
            ৳{playableBalance.toFixed(0)}
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-3 pt-4 space-y-4">
        {/* ================= ACTIVE ROOM VIEW ================= */}
        {activeRoom ? (
          <div className="space-y-3">
            {/* Match Summary Header */}
            <div className="bg-white rounded-3xl p-3.5 border border-cyan-100 shadow-xs flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-cyan-800 text-[10px] font-black uppercase">
                    {activeRoom.mode === 'online' ? 'ONLINE MATCH' : `ROOM ${activeRoom.code}`}
                  </span>
                  <span className="text-xs font-black text-emerald-700 font-mono">
                    Prize ৳{(activeRoom.stake * 1.9).toFixed(0)}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-slate-600 mt-1 truncate">
                  {localBanner || activeRoom.statusText}
                </p>
              </div>
              {activeRoom.status === 'waiting' && (
                <button
                  type="button"
                  onClick={handleCancelWaitingRoom}
                  disabled={isBusy}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-black active:scale-95"
                >
                  Cancel (90% Back)
                </button>
              )}
            </div>

            {/* Waiting Room Share Banner */}
            {activeRoom.status === 'waiting' && (
              <div className="bg-gradient-to-br from-cyan-50 to-teal-50 rounded-3xl p-4 border border-cyan-200 space-y-3 text-center">
                <div className="text-xs font-black text-cyan-900 uppercase tracking-wider">
                  Waiting for Friend to Join...
                </div>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-cyan-200 font-mono text-lg font-black text-slate-900">
                  <span>{activeRoom.code}</span>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="p-1.5 rounded-lg bg-cyan-600 text-white active:scale-95"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white text-xs font-black flex items-center gap-1.5 shadow-xs"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Copy Invite Link</span>
                  </button>
                </div>
              </div>
            )}

            {/* Player Score HUD */}
            <div className="grid grid-cols-2 gap-2.5">
              {[0, 1].map((idx) => {
                const pl = activeRoom.players[idx];
                const isTurn = activeRoom.status === 'playing' && currentTurnPlayer?.slotIndex === idx;
                const isWhite = (pl?.coinColor || (idx === 0 ? 'white' : 'black')) === 'white';
                const coinCount = isWhite ? boardScores.whitePocketed : boardScores.blackPocketed;
                const voiceOn = pl && activeVoicePeers.has(pl.userId);
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-2.5 border transition-all flex items-center justify-between gap-2 ${
                      isTurn
                        ? 'bg-cyan-50 border-cyan-500 shadow-sm ring-2 ring-cyan-300/50'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-black text-[10px] flex-shrink-0 ${
                          isWhite
                            ? 'bg-white border-slate-400 text-slate-900'
                            : 'bg-slate-900 border-slate-700 text-white'
                        }`}
                      >
                        {isWhite ? 'W' : 'B'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-xs text-slate-900 truncate flex items-center gap-1">
                          <span>{pl ? pl.name : 'Waiting...'}</span>
                          {voiceOn && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500">
                          {isTurn ? '⚡ Striking Turn' : pl?.isBot ? 'Online Opponent' : 'Player'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="font-mono font-black text-sm text-cyan-800">{coinCount}/9</div>
                      {((isWhite && activeRoom.queenState === 'covered_white') ||
                        (!isWhite && activeRoom.queenState === 'covered_black')) && (
                        <span className="text-[9px] font-black text-rose-600">+Queen 🔴</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 60FPS HTML5 Canvas Carrom Board */}
            <div className="bg-white rounded-3xl p-2.5 border border-amber-200 shadow-md space-y-2.5">
              <div className="relative w-full aspect-square rounded-2xl overflow-hidden touch-none select-none bg-[#5C2D16]">
                <canvas
                  ref={canvasRef}
                  width={BOARD_SIZE}
                  height={BOARD_SIZE}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className="w-full h-full block cursor-crosshair touch-none"
                />
                {activeRoom.status === 'playing' && (
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/75 text-white text-[10px] font-black pointer-events-none whitespace-nowrap">
                    {isMyTurn
                      ? `Slide below & Pull back ${myCoinColor.toUpperCase()} Striker to Shoot`
                      : `${currentTurnPlayer?.name || 'Opponent'}'s turn...`}
                  </div>
                )}
              </div>

              {/* Striker Baseline Slider */}
              {activeRoom.status === 'playing' && (
                <div className="px-2 py-1.5 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-center gap-3">
                  <span className="text-[10px] font-black text-amber-900 uppercase whitespace-nowrap">
                    Slide Striker
                  </span>
                  <input
                    type="range"
                    min={BASELINE_X_MIN}
                    max={BASELINE_X_MAX}
                    value={strikerX}
                    disabled={!isMyTurn}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    className="w-full accent-cyan-600 h-2 rounded-lg cursor-pointer disabled:opacity-40"
                  />
                </div>
              )}
            </div>

            {/* Finished Match Overlay Card */}
            {activeRoom.status === 'finished' && (
              <div className="bg-gradient-to-r from-[#0B2235] to-[#0891B2] rounded-3xl p-5 text-white text-center space-y-3 shadow-lg">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center mx-auto">
                  <Trophy className="w-6 h-6 text-amber-300" />
                </div>
                <div className="font-black text-base">
                  {activeRoom.winnerUserId === user.id ? 'CONGRATULATIONS! YOU WON!' : 'MATCH FINISHED'}
                </div>
                <p className="text-xs text-cyan-100 font-semibold">{activeRoom.winnerSummary}</p>
                <button
                  type="button"
                  onClick={() => setActiveRoom(null)}
                  className="px-6 py-2.5 rounded-xl bg-white text-slate-900 font-black text-xs shadow-sm active:scale-95"
                >
                  Back to Carrom Lobby
                </button>
              </div>
            )}

            {/* Text / Emoji / Voice Note / Live Mic Panel */}
            <LudoCommsPanel
              mode={activeRoom.mode === 'friends' ? 'friends' : 'online'}
              roomId={activeRoom.id}
              collectionRoot="carromRooms"
              userId={user.id}
              userName={user.nickname || 'Player'}
              userColor={myPlayer?.coinColor === 'white' ? 'green' : 'yellow'}
              players={commsPlayers}
              soundEnabled={soundEnabled}
              onRemoteVoicePeersChange={setActiveVoicePeers}
              onlineMessages={onlineMessages}
              onSendOnlineMessage={(txt) =>
                setOnlineMessages((prev) => [
                  ...prev.slice(-30),
                  {
                    id: `me_${Date.now()}`,
                    senderId: user.id,
                    senderName: user.nickname || 'You',
                    senderColor: 'green',
                    text: txt,
                    createdAtMs: Date.now()
                  }
                ])
              }
              onShowToast={showToast}
            />
          </div>
        ) : (
          /* ================= CARROM LOBBY VIEW ================= */
          <div className="space-y-4">
            {/* Hero Banner */}
            <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] rounded-3xl p-4 text-white shadow-md flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-white/15 text-[10px] font-black uppercase text-amber-200">
                  <Crown className="w-3 h-3" />
                  <span>Deshi Carrom Arena</span>
                </div>
                <h1 className="font-black text-lg leading-tight">Strike &amp; Win Real Taka (৳)</h1>
                <p className="text-[11px] text-cyan-100 font-medium">
                  1.9x Winner Payout • Online Tables &amp; Private Password Rooms
                </p>
              </div>
              <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-300/60 flex-shrink-0 shadow-md">
                <TileCarromIcon />
              </div>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
              <button
                type="button"
                onClick={() => setLobbyMode('online')}
                className={`py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all ${
                  lobbyMode === 'online'
                    ? 'bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Online Match (1.9x)</span>
              </button>
              <button
                type="button"
                onClick={() => setLobbyMode('friends')}
                className={`py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all ${
                  lobbyMode === 'friends'
                    ? 'bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Play With Friends</span>
              </button>
            </div>

            {/* Stake Selection Card */}
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900 uppercase">Select Match Stake (৳20–৳50,000)</span>
                <span className="text-xs font-mono font-black text-emerald-700">
                  Win: ৳{((Number(stakeDraft) || 0) * 1.9).toFixed(0)}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_STAKES.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setStakeDraft(String(amt))}
                    className={`py-2 rounded-xl text-xs font-mono font-black border transition-all ${
                      Number(stakeDraft) === amt
                        ? 'bg-cyan-600 border-cyan-600 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-300'
                    }`}
                  >
                    ৳{amt >= 1000 ? `${amt / 1000}K` : amt}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={20}
                max={50000}
                value={stakeDraft}
                onChange={(e) => setStakeDraft(e.target.value)}
                placeholder="Custom Stake (৳20 - ৳50,000)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-black text-slate-900 focus:outline-none focus:border-cyan-500"
              />

              {lobbyMode === 'online' ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartOnlineMatch}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#0891B2] via-[#06B6D4] to-[#0D9488] text-white font-black text-sm shadow-md active:scale-98 disabled:opacity-60"
                >
                  {isBusy ? 'Matching Opponent...' : `PLAY ONLINE MATCH • ৳${Number(stakeDraft) || 0}`}
                </button>
              ) : (
                <div className="space-y-2.5 pt-1 border-t border-slate-100">
                  <label className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-cyan-600" />
                    <span>Room Password (Share with Friend)</span>
                  </label>
                  <input
                    type="text"
                    value={roomPasswordDraft}
                    onChange={(e) => setRoomPasswordDraft(e.target.value)}
                    placeholder="Set password (min 3 chars)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleCreateFriendRoom}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-sm shadow-md flex items-center justify-center gap-2 active:scale-98 disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>CREATE PRIVATE ROOM • ৳{Number(stakeDraft) || 0}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Join Room by Code + Password + Live Public Tables */}
            {lobbyMode === 'friends' && (
              <div className="space-y-3">
                <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-2.5">
                  <div className="text-xs font-black text-slate-900 uppercase">Join Room With Code</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={joinCodeDraft}
                      onChange={(e) => setJoinCodeDraft(e.target.value.toUpperCase())}
                      placeholder="Room Code (e.g. CAR123456)"
                      className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-900"
                    />
                    <input
                      type="text"
                      value={joinPassDraft}
                      onChange={(e) => setJoinPassDraft(e.target.value)}
                      placeholder="Room Password"
                      className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleJoinRoom(joinCodeDraft, joinPassDraft)}
                    className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-black text-xs active:scale-98"
                  >
                    JOIN ROOM NOW
                  </button>
                </div>

                {/* Live Waiting Friend Tables */}
                <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-900 uppercase">
                      Waiting Friend Rooms ({waitingRooms.length})
                    </span>
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  {waitingRooms.length === 0 ? (
                    <div className="text-center text-xs text-slate-400 py-5">
                      No waiting rooms right now — create one above &amp; invite your friend!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {waitingRooms.map((rm) => (
                        <div
                          key={rm.id}
                          className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-black text-xs text-slate-900">
                              {rm.code} • {rm.hostName}
                            </div>
                            <div className="text-[11px] font-bold text-emerald-700">
                              Stake ৳{rm.stake} → Win ৳{(rm.stake * 1.9).toFixed(0)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setJoinModalRoom(rm);
                              setJoinModalPass('');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-cyan-600 text-white text-xs font-black active:scale-95"
                          >
                            Join
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Password Prompt Modal for Joining Listed Room */}
      {joinModalRoom && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-xs p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="font-black text-sm text-slate-900">Join Room {joinModalRoom.code}</div>
              <button
                type="button"
                onClick={() => setJoinModalRoom(null)}
                className="p-1 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600">
              Host: <strong>{joinModalRoom.hostName}</strong> • Stake:{' '}
              <strong className="text-emerald-700 font-mono">৳{joinModalRoom.stake}</strong>
            </div>
            <input
              type="text"
              value={joinModalPass}
              onChange={(e) => setJoinModalPass(e.target.value)}
              placeholder="Enter room password..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleJoinRoom(joinModalRoom.code, joinModalPass)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#0D9488] text-white font-black text-xs"
            >
              Confirm &amp; Enter Table (৳{joinModalRoom.stake})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
