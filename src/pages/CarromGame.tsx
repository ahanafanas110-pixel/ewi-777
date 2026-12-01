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
  Target,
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
  const [roomPasswordDraft, setRoomPasswordDraft] = useState<string>(() =>
    String(Math.floor(1000 + Math.random() * 9000))
  );
  const [joinCodeDraft, setJoinCodeDraft] = useState<string>('');
  const [joinPassDraft, setJoinPassDraft] = useState<string>('');
  const [lobbyError, setLobbyError] = useState<string>('');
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
  const pocketDropsRef = useRef<
    Array<{
      kind: CarromPiece['kind'];
      startX: number;
      startY: number;
      pktX: number;
      pktY: number;
      progress: number;
    }>
  >([]);
  const impactBurstsRef = useRef<
    Array<{ x: number; y: number; radius: number; alpha: number; color: string }>
  >([]);
  const fxRafRef = useRef<number | null>(null);

  const [strikerX, setStrikerX] = useState<number>(500);
  const [aimDrag, setAimDrag] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [isMovingShot, setIsMovingShot] = useState(false);
  const [localBanner, setLocalBanner] = useState<string>('');
  const [assistAngleDeg, setAssistAngleDeg] = useState<number>(0);
  const [assistPowerPct, setAssistPowerPct] = useState<number>(78);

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
          const curActive = activeRoomRef.current;
          if (curActive?.id) {
            const remoteMatch = (data.rooms as CarromRoom[]).find((r) => r.id === curActive.id);
            if (
              remoteMatch &&
              Number(remoteMatch.updatedAt || 0) > Number(curActive.updatedAt || 0) &&
              !isAnimatingRef.current
            ) {
              if (Array.isArray(remoteMatch.pieces) && remoteMatch.pieces.length > 0) {
                animPiecesRef.current = remoteMatch.pieces.map((p) => ({ ...p }));
              }
              setActiveRoom(remoteMatch);
            }
          }
        }
      } catch {}
    };
    fetchRooms();
    const timer = window.setInterval(fetchRooms, activeRoom?.id ? 2000 : 5000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [activeRoom?.id]);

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

  // Draw realistic wood grain & tournament Carrom board + coins + raycast aim preview on 60fps canvas
  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const flipBoard = !isBottomUser;
    const toScreenX = (bx: number) => (flipBoard ? BOARD_SIZE - bx : bx);
    const toScreenY = (by: number) => (flipBoard ? BOARD_SIZE - by : by);

    ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // 1. Handcrafted Rosewood / Mahogany Outer Frame
    const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
    frameGrad.addColorStop(0, '#4A1D0D');
    frameGrad.addColorStop(0.28, '#6B2D14');
    frameGrad.addColorStop(0.55, '#52200E');
    frameGrad.addColorStop(0.82, '#733117');
    frameGrad.addColorStop(1, '#3A1508');
    ctx.fillStyle = frameGrad;
    ctx.beginPath();
    ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 42);
    ctx.fill();

    // Subtle organic wood grain streaks along frame rails
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 42);
    ctx.clip();
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 200, 140, 0.045)' : 'rgba(20, 6, 2, 0.14)';
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, i * 44);
      ctx.bezierCurveTo(320, i * 44 + 12, 680, i * 44 - 10, BOARD_SIZE, i * 44 + 6);
      ctx.stroke();
    }
    ctx.restore();

    // Specular varnish bevel on outer edge
    ctx.strokeStyle = 'rgba(253, 224, 170, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(4, 4, BOARD_SIZE - 8, BOARD_SIZE - 8, 39);
    ctx.stroke();

    // Recessed inner frame bevel shadow before birch surface
    ctx.fillStyle = '#2B0F05';
    ctx.beginPath();
    ctx.roundRect(PLAY_MIN - 7, PLAY_MIN - 7, PLAY_MAX - PLAY_MIN + 14, PLAY_MAX - PLAY_MIN + 14, 22);
    ctx.fill();

    // Brushed Brass L-Brackets & Slotted Screws on all 4 corners
    const drawCornerBrass = (cx: number, cy: number, sx: number, sy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      const bGrad = ctx.createLinearGradient(0, 0, 110, 110);
      bGrad.addColorStop(0, '#FDE68A');
      bGrad.addColorStop(0.45, '#D4AF37');
      bGrad.addColorStop(1, '#854D0E');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(8, 28);
      ctx.quadraticCurveTo(8, 8, 28, 8);
      ctx.lineTo(118, 8);
      ctx.lineTo(96, 36);
      ctx.lineTo(44, 36);
      ctx.quadraticCurveTo(36, 36, 36, 44);
      ctx.lineTo(36, 96);
      ctx.lineTo(8, 118);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Slotted brass screws
      [
        { x: 22, y: 22 },
        { x: 88, y: 21 },
        { x: 21, y: 88 }
      ].forEach((sc) => {
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sc.x - 2.6, sc.y - 1.5);
        ctx.lineTo(sc.x + 2.6, sc.y + 1.5);
        ctx.stroke();
      });
      ctx.restore();
    };
    drawCornerBrass(0, 0, 1, 1);
    drawCornerBrass(BOARD_SIZE, 0, -1, 1);
    drawCornerBrass(0, BOARD_SIZE, 1, -1);
    drawCornerBrass(BOARD_SIZE, BOARD_SIZE, -1, -1);

    // 2. Warm Golden Birch Playing Surface with Vertical Wood Grain & Boric Powder Sheen
    const playGrad = ctx.createRadialGradient(500, 480, 70, 500, 500, 640);
    playGrad.addColorStop(0, '#FDF1C7');
    playGrad.addColorStop(0.45, '#F6DA93');
    playGrad.addColorStop(0.85, '#E9BC65');
    playGrad.addColorStop(1, '#D49E48');
    ctx.fillStyle = playGrad;
    ctx.beginPath();
    ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 18);
    ctx.fill();

    // Vertical wood veneer fibers clipped to playing board
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 18);
    ctx.clip();

    for (let x = PLAY_MIN; x <= PLAY_MAX; x += 14) {
      ctx.strokeStyle = x % 28 === 0 ? 'rgba(146, 64, 14, 0.045)' : 'rgba(255, 251, 235, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, PLAY_MIN);
      ctx.bezierCurveTo(x + 4, 340, x - 4, 660, x, PLAY_MAX);
      ctx.stroke();
    }

    // Soft recessed edge vignette around outer frame lip
    const innerEdgeShadow = ctx.createRadialGradient(500, 500, 380, 500, 500, 620);
    innerEdgeShadow.addColorStop(0, 'rgba(0,0,0,0)');
    innerEdgeShadow.addColorStop(1, 'rgba(67, 20, 7, 0.24)');
    ctx.fillStyle = innerEdgeShadow;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN);
    ctx.restore();

    // Fine outer boundary line inside playing surface
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 18);
    ctx.stroke();

    // 3. Ornate Tournament Center Mandala Rose
    ctx.save();
    ctx.translate(500, 500);

    // Outer double ring
    ctx.strokeStyle = '#3B190A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 106, 0, Math.PI * 2);
    ctx.stroke();

    // 16 outer lotus petals
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(185, 28, 28, 0.82)' : 'rgba(59, 25, 10, 0.82)';
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.quadraticCurveTo(13, -84, 0, -104);
      ctx.quadraticCurveTo(-13, -84, 0, -64);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Mid decorative ring
    ctx.fillStyle = '#F8DDA1';
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B190A';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 8-Point Compass Rose Star inside mid ring
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(11, -34);
      ctx.lineTo(0, -62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3B190A';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-11, -34);
      ctx.lineTo(0, -62);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Queen Bullseye ring
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B190A';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Foul Diagonal Arrows with Curved Tournament Arcs
    for (const p of POCKETS) {
      const dirX = p.x < 500 ? -1 : 1;
      const dirY = p.y < 500 ? -1 : 1;
      const sx = 500 + dirX * 150;
      const sy = 500 + dirY * 150;
      const ex = p.x - dirX * 62;
      const ey = p.y - dirY * 62;

      ctx.strokeStyle = 'rgba(59, 25, 10, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Decorative curved hook arc near center
      const arcAngle = Math.atan2(dirY, dirX);
      ctx.strokeStyle = 'rgba(59, 25, 10, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx + dirX * 36, sy + dirY * 36, 36, arcAngle + 0.75, arcAngle + Math.PI * 2 - 0.75);
      ctx.stroke();

      // Sharp arrowhead near pocket
      const arrowAng = Math.atan2(ey - sy, ex - sx);
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - 16 * Math.cos(arrowAng - 0.35), ey - 16 * Math.sin(arrowAng - 0.35));
      ctx.lineTo(ex - 12 * Math.cos(arrowAng), ey - 12 * Math.sin(arrowAng));
      ctx.lineTo(ex - 16 * Math.cos(arrowAng + 0.35), ey - 16 * Math.sin(arrowAng + 0.35));
      ctx.closePath();
      ctx.fill();
    }

    // 5. Tournament Baselines & Glossy Ruby Foul Circles (all 4 sides look authentic, active top & bottom interactive)
    [BASELINE_TOP, BASELINE_BOTTOM].forEach((by) => {
      const sy = toScreenY(by);
      // Subtle cream inner strip between double bars
      ctx.fillStyle = 'rgba(255, 251, 235, 0.32)';
      ctx.fillRect(BASELINE_X_MIN, sy - 16, BASELINE_X_MAX - BASELINE_X_MIN, 32);

      ctx.strokeStyle = '#291006';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(BASELINE_X_MIN, sy - 16);
      ctx.lineTo(BASELINE_X_MAX, sy - 16);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(BASELINE_X_MIN, sy + 16);
      ctx.lineTo(BASELINE_X_MAX, sy + 16);
      ctx.stroke();

      [BASELINE_X_MIN, BASELINE_X_MAX].forEach((bx) => {
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(bx, sy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#291006';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        const cg = ctx.createRadialGradient(bx - 4, sy - 4, 2, bx, sy, 14);
        cg.addColorStop(0, '#FB7185');
        cg.addColorStop(0.5, '#DC2626');
        cg.addColorStop(1, '#881337');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(bx, sy, 13.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Side decorative baselines (left & right rails, traditional 4-sided board look)
    [BASELINE_TOP, BASELINE_BOTTOM].forEach((bx) => {
      ctx.fillStyle = 'rgba(255, 251, 235, 0.25)';
      ctx.fillRect(bx - 16, BASELINE_X_MIN + 24, 32, BASELINE_X_MAX - BASELINE_X_MIN - 48);
      ctx.strokeStyle = 'rgba(41, 16, 6, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx - 16, BASELINE_X_MIN + 24);
      ctx.lineTo(bx - 16, BASELINE_X_MAX - 24);
      ctx.moveTo(bx + 16, BASELINE_X_MIN + 24);
      ctx.lineTo(bx + 16, BASELINE_X_MAX - 24);
      ctx.stroke();
      [BASELINE_X_MIN + 24, BASELINE_X_MAX - 24].forEach((by) => {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#291006';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });

    // 6. Deep 3D Recessed Corner Pockets with Braided Nylon Net Mesh
    for (const p of POCKETS) {
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);

      // Outer brass/wood pocket rim
      const rimGrad = ctx.createRadialGradient(sx - 6, sy - 6, POCKET_R - 8, sx, sy, POCKET_R + 7);
      rimGrad.addColorStop(0, '#451A03');
      rimGrad.addColorStop(0.75, '#B45309');
      rimGrad.addColorStop(1, '#78350F');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, POCKET_R + 6, 0, Math.PI * 2);
      ctx.fill();

      // Deep dark well
      const wellGrad = ctx.createRadialGradient(sx + 4, sy + 6, 6, sx, sy, POCKET_R);
      wellGrad.addColorStop(0, '#020617');
      wellGrad.addColorStop(0.78, '#0F172A');
      wellGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = wellGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, POCKET_R, 0, Math.PI * 2);
      ctx.fill();

      // Braided mesh net inside pocket
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, POCKET_R - 3, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
      ctx.lineWidth = 1.4;
      for (let d = -POCKET_R; d <= POCKET_R; d += 9) {
        ctx.beginPath();
        ctx.moveTo(sx + d - 20, sy - POCKET_R);
        ctx.lineTo(sx + d + 20, sy + POCKET_R);
        ctx.moveTo(sx + d + 20, sy - POCKET_R);
        ctx.lineTo(sx + d - 20, sy + POCKET_R);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Helper to draw a realistic lathe-turned coin or pearl striker at arbitrary scale
    const drawPieceVisual = (
      kind: CarromPiece['kind'],
      sx: number,
      sy: number,
      scale = 1,
      alpha = 1
    ) => {
      const r = getPieceRadius(kind) * scale;
      if (r <= 1) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      // Ground contact shadow on birch surface
      if (scale > 0.7) {
        ctx.fillStyle = 'rgba(30, 12, 4, 0.34)';
        ctx.beginPath();
        ctx.arc(sx + 3.5 * scale, sy + 4.5 * scale, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (kind === 'white') {
        const g = ctx.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.12, sx, sy, r);
        g.addColorStop(0, '#FFFDF7');
        g.addColorStop(0.65, '#F5E7C6');
        g.addColorStop(1, '#CBB382');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9E8354';
        ctx.lineWidth = 2 * scale;
        ctx.stroke();

        // Concentric lathe-turned wood rings
        [0.72, 0.45, 0.2].forEach((ratio) => {
          ctx.strokeStyle = 'rgba(138, 107, 62, 0.42)';
          ctx.lineWidth = 1.4 * scale;
          ctx.beginPath();
          ctx.arc(sx, sy, r * ratio, 0, Math.PI * 2);
          ctx.stroke();
        });
      } else if (kind === 'black') {
        const g = ctx.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.12, sx, sy, r);
        g.addColorStop(0, '#475569');
        g.addColorStop(0.55, '#1E293B');
        g.addColorStop(1, '#090D16');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 2 * scale;
        ctx.stroke();

        // Warm rim sheen + turned grooves
        [0.72, 0.45, 0.2].forEach((ratio) => {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
          ctx.lineWidth = 1.3 * scale;
          ctx.beginPath();
          ctx.arc(sx, sy, r * ratio, 0, Math.PI * 2);
          ctx.stroke();
        });
      } else if (kind === 'queen') {
        const g = ctx.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.12, sx, sy, r);
        g.addColorStop(0, '#FDA4AF');
        g.addColorStop(0.45, '#E11D48');
        g.addColorStop(1, '#881337');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4C0519';
        ctx.lineWidth = 2 * scale;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1.4 * scale;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.66, 0, Math.PI * 2);
        ctx.stroke();

        // Gold crown rosette center
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Mother-of-Pearl & Brushed-Gold Tournament Striker
        if (isMyTurn && !isAnimatingRef.current) {
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.65)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(sx, sy, r + 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        const rimG = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
        rimG.addColorStop(0, '#FEF08A');
        rimG.addColorStop(0.5, '#D4AF37');
        rimG.addColorStop(1, '#92400E');
        ctx.fillStyle = rimG;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();

        const pearlG = ctx.createRadialGradient(sx - r * 0.28, sy - r * 0.28, 3, sx, sy, r * 0.84);
        pearlG.addColorStop(0, '#FFFFFF');
        pearlG.addColorStop(0.45, '#E0F2FE');
        pearlG.addColorStop(0.75, '#BAE6FD');
        pearlG.addColorStop(1, '#CBD5E1');
        ctx.fillStyle = pearlG;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.82, 0, Math.PI * 2);
        ctx.fill();

        // Precision compass star inlay on striker
        ctx.strokeStyle = '#0891B2';
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(ang) * (r * 0.45), sy + Math.sin(ang) * (r * 0.45));
          ctx.lineTo(sx - Math.cos(ang) * (r * 0.45), sy - Math.sin(ang) * (r * 0.45));
          ctx.stroke();
        }
        ctx.fillStyle = '#0E7490';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // 7. Pocket-drop shrinking animations
    for (const drop of pocketDropsRef.current) {
      const curX = drop.startX + (drop.pktX - drop.startX) * drop.progress;
      const curY = drop.startY + (drop.pktY - drop.startY) * drop.progress;
      const sc = Math.max(0.15, 1 - drop.progress * 0.82);
      const al = Math.max(0, 1 - drop.progress * 0.9);
      drawPieceVisual(drop.kind, toScreenX(curX), toScreenY(curY), sc, al);
    }

    // 8. Aiming Pullback Gauge + Raycast Ghost-Ball Impact Preview
    const pieces = animPiecesRef.current;
    const striker = pieces.find((p) => p.kind === 'striker');
    if (aimDrag && striker && !isAnimatingRef.current && isMyTurn) {
      const sx = toScreenX(striker.x);
      const sy = toScreenY(striker.y);
      const dx = aimDrag.startX - aimDrag.curX;
      const dy = aimDrag.startY - aimDrag.curY;
      const pullDist = Math.min(230, Math.hypot(dx, dy));
      if (pullDist > 12) {
        const uxScreen = dx / (Math.hypot(dx, dy) || 1);
        const uyScreen = dy / (Math.hypot(dx, dy) || 1);
        const powerRatio = Math.min(1, pullDist / 210);
        const powerPct = Math.round(powerRatio * 100);

        // Power gauge arc around striker
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(sx, sy, 46, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = powerRatio > 0.78 ? '#E11D48' : powerRatio > 0.45 ? '#F59E0B' : '#0891B2';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sx, sy, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * powerRatio);
        ctx.stroke();
        ctx.lineCap = 'butt';

        // Slingshot pullback rubber line
        ctx.strokeStyle = 'rgba(41, 16, 6, 0.55)';
        ctx.lineWidth = 4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - uxScreen * pullDist * 0.68, sy - uyScreen * pullDist * 0.68);
        ctx.stroke();

        // Raycast first coin or rail intersection in board coordinates for Ghost-Ball Target
        const uxBoard = isBottomUser ? uxScreen : -uxScreen;
        const uyBoard = isBottomUser ? uyScreen : -uyScreen;
        let hitDist = 760;
        let hitCoin: CarromPiece | null = null;

        // Check rail boundary distance
        if (uxBoard > 0.001) hitDist = Math.min(hitDist, (PLAY_MAX - STRIKER_R - striker.x) / uxBoard);
        if (uxBoard < -0.001) hitDist = Math.min(hitDist, (PLAY_MIN + STRIKER_R - striker.x) / uxBoard);
        if (uyBoard > 0.001) hitDist = Math.min(hitDist, (PLAY_MAX - STRIKER_R - striker.y) / uyBoard);
        if (uyBoard < -0.001) hitDist = Math.min(hitDist, (PLAY_MIN + STRIKER_R - striker.y) / uyBoard);

        // Check closest coin collision distance
        for (const p of pieces) {
          if (p.pocketed || p.kind === 'striker') continue;
          const ocX = striker.x - p.x;
          const ocY = striker.y - p.y;
          const sumR = STRIKER_R + COIN_R;
          const b = ocX * uxBoard + ocY * uyBoard;
          const c = ocX * ocX + ocY * ocY - sumR * sumR;
          const disc = b * b - c;
          if (disc >= 0) {
            const tHit = -b - Math.sqrt(disc);
            if (tHit > 0 && tHit < hitDist) {
              hitDist = tHit;
              hitCoin = p;
            }
          }
        }

        const ghostBoardX = striker.x + uxBoard * hitDist;
        const ghostBoardY = striker.y + uyBoard * hitDist;
        const ghostScreenX = toScreenX(ghostBoardX);
        const ghostScreenY = toScreenY(ghostBoardY);

        // Forward aim line to ghost impact point
        ctx.strokeStyle = '#0891B2';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ghostScreenX, ghostScreenY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghost striker circle at contact
        ctx.strokeStyle = 'rgba(8, 145, 178, 0.85)';
        ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ghostScreenX, ghostScreenY, STRIKER_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Post-impact target coin direction stub
        if (hitCoin) {
          const defX = hitCoin.x - ghostBoardX;
          const defY = hitCoin.y - ghostBoardY;
          const defLen = Math.hypot(defX, defY) || 1;
          const coinSx = toScreenX(hitCoin.x);
          const coinSy = toScreenY(hitCoin.y);
          const tipSx = toScreenX(hitCoin.x + (defX / defLen) * 115);
          const tipSy = toScreenY(hitCoin.y + (defY / defLen) * 115);
          ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(coinSx, coinSy);
          ctx.lineTo(tipSx, tipSy);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Power percentage pill badge near pullback tail
        const badgeX = Math.max(80, Math.min(BOARD_SIZE - 80, sx - uxScreen * Math.min(110, pullDist * 0.45)));
        const badgeY = Math.max(80, Math.min(BOARD_SIZE - 80, sy - uyScreen * Math.min(110, pullDist * 0.45) + 46));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(badgeX - 34, badgeY - 15, 68, 28, 14);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${powerPct}%`, badgeX, badgeY);
      }
    }

    // 9. Draw all active coins + striker
    for (const p of pieces) {
      if (p.pocketed) continue;
      drawPieceVisual(p.kind, toScreenX(p.x), toScreenY(p.y), 1, 1);
    }

    // 10. Impact chalk / wood dust shockwaves
    for (const b of impactBurstsRef.current) {
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(toScreenX(b.x), toScreenY(b.y), b.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }, [aimDrag, isBottomUser, isMyTurn]);

  // Cosmetic FX loop for pocket drops & impact shockwaves
  const triggerFxLoop = useCallback(() => {
    if (fxRafRef.current) return;
    const tickFx = () => {
      let active = false;
      if (pocketDropsRef.current.length > 0) {
        pocketDropsRef.current = pocketDropsRef.current
          .map((d) => ({ ...d, progress: d.progress + 0.085 }))
          .filter((d) => d.progress < 1);
        active = true;
      }
      if (impactBurstsRef.current.length > 0) {
        impactBurstsRef.current = impactBurstsRef.current
          .map((b) => ({ ...b, radius: b.radius + 3.2, alpha: b.alpha - 0.09 }))
          .filter((b) => b.alpha > 0.02);
        active = true;
      }
      drawBoard();
      if (active) {
        fxRafRef.current = requestAnimationFrame(tickFx);
      } else {
        fxRafRef.current = null;
      }
    };
    fxRafRef.current = requestAnimationFrame(tickFx);
  }, [drawBoard]);

  useEffect(() => {
    drawBoard();
  }, [drawBoard, activeRoom, strikerX]);

  useEffect(() => {
    return () => {
      if (fxRafRef.current) cancelAnimationFrame(fxRafRef.current);
    };
  }, []);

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

                  if (Math.abs(velAlongNormal) > 4.5 && impactBurstsRef.current.length < 14) {
                    impactBurstsRef.current.push({
                      x: (a.x + b.x) / 2,
                      y: (a.y + b.y) / 2,
                      radius: 10,
                      alpha: 0.72,
                      color:
                        a.kind === 'striker' || b.kind === 'striker'
                          ? 'rgba(255, 251, 235, 0.9)'
                          : 'rgba(251, 191, 36, 0.75)'
                    });
                    playStrikeSound(Math.min(0.8, Math.abs(velAlongNormal) / 30));
                  }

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
                pocketDropsRef.current.push({
                  kind: p.kind,
                  startX: p.x,
                  startY: p.y,
                  pktX: pkt.x,
                  pktY: pkt.y,
                  progress: 0.05
                });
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

        // Apply table felt friction & step active FX once per frame
        if (pocketDropsRef.current.length > 0) {
          pocketDropsRef.current = pocketDropsRef.current
            .map((d) => ({ ...d, progress: d.progress + 0.085 }))
            .filter((d) => d.progress < 1);
        }
        if (impactBurstsRef.current.length > 0) {
          impactBurstsRef.current = impactBurstsRef.current
            .map((b) => ({ ...b, radius: b.radius + 3.2, alpha: b.alpha - 0.09 }))
            .filter((b) => b.alpha > 0.02);
        }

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
        if (pocketDropsRef.current.length > 0 || impactBurstsRef.current.length > 0) {
          triggerFxLoop();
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
    [drawBoard, playPocketSound, playStrikeSound, triggerFxLoop]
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

    // Allow generous mobile touch grab around striker OR tap anywhere on own baseline to slide & aim
    const nearStriker = dist(coords.x, coords.y, striker.x, striker.y) <= 170;
    const onBaseline =
      Math.abs(coords.y - myBaselineY) <= 110 &&
      coords.x >= BASELINE_X_MIN - 60 &&
      coords.x <= BASELINE_X_MAX + 60;

    if (nearStriker || onBaseline) {
      let targetStrikerX = striker.x;
      if (!nearStriker && onBaseline) {
        const clamped = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, coords.x));
        targetStrikerX = findBestBaselineX(animPiecesRef.current, myBaselineY, clamped);
        setStrikerX(targetStrikerX);
        animPiecesRef.current = animPiecesRef.current.map((p) =>
          p.kind === 'striker' ? { ...p, x: targetStrikerX, y: myBaselineY } : p
        );
        drawBoard();
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      const sx = isBottomUser ? targetStrikerX : BOARD_SIZE - targetStrikerX;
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
    if (pull < 14 || !isMyTurn) return;
    const clampedPull = Math.min(230, pull);
    const uxScreen = dxScreen / pull;
    const uyScreen = dyScreen / pull;
    const speed = 10 + (clampedPull / 230) * 28;
    const vx = (isBottomUser ? uxScreen : -uxScreen) * speed;
    const vy = (isBottomUser ? uyScreen : -uyScreen) * speed;
    executeShot(vx, vy, myPlayer?.slotIndex ?? 0, isCurrentUserForcedWinner);
  };

  const handleAssistStrike = () => {
    if (!isMyTurn || isAnimatingRef.current) return;
    const rad = (assistAngleDeg * Math.PI) / 180;
    const uxScreen = Math.sin(rad);
    const uyScreen = -Math.cos(rad);
    const speed = 12 + (Math.max(25, Math.min(100, assistPowerPct)) / 100) * 26;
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
    setLobbyError('');
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to play Deshi Carrom');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    const stake = Math.floor(Number(stakeDraft) || 0);
    if (stake < 20 || stake > 50000) {
      const msg = 'Stake must be between ৳20 and ৳50,000';
      setLobbyError(msg);
      showToast(msg);
      return;
    }
    const playableBal = Math.max(0, Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0)));
    if (playableBal < stake) {
      const msg =
        Number(user.lockedBalance || 0) > 0
          ? `Playable balance is ৳${playableBal.toFixed(0)} (Hold balance cannot play games)`
          : 'Insufficient playable wallet balance!';
      setLobbyError(msg);
      showToast(msg);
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
          stake,
          clientBalance: playableBal
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.room) {
        const msg = data?.message || 'Unable to start Carrom match';
        setLobbyError(msg);
        showToast(msg);
        return;
      }
      const betRes = placeCarromBet(stake, 'online');
      if (!betRes.success) {
        setLobbyError(betRes.message || 'Unable to place Carrom bet');
        return;
      }
      debitedIdsRef.current.add(data.room.id);
      animPiecesRef.current = (data.room.pieces || createInitialPieces()).map((p: CarromPiece) => ({ ...p }));
      setOnlineMessages([]);
      setActiveRoom(data.room);
      setLocalBanner(data.room.statusText || 'Match Started! Drag Striker & Break');
      await saveCarromRoomToFirebase(data.room).catch(() => {});
    } catch {
      setLobbyError('Network error starting match');
      showToast('Network error starting match');
    } finally {
      setIsBusy(false);
    }
  };

  // Create Password Room (Play With Friends)
  const handleCreateFriendRoom = async () => {
    setLobbyError('');
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to host a Carrom room');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    const stake = Math.floor(Number(stakeDraft) || 0);
    if (stake < 20 || stake > 50000) {
      const msg = 'Room stake must be ৳20 to ৳50,000';
      setLobbyError(msg);
      showToast(msg);
      return;
    }
    const cleanPass = roomPasswordDraft.trim() || String(Math.floor(1000 + Math.random() * 9000));
    if (cleanPass.length < 3) {
      const msg = 'Room password must be at least 3 characters';
      setLobbyError(msg);
      showToast(msg);
      return;
    }
    const playableBal = Math.max(0, Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0)));
    if (playableBal < stake) {
      const msg =
        Number(user.lockedBalance || 0) > 0
          ? `Playable balance is ৳${playableBal.toFixed(0)} (Hold balance cannot play games)`
          : 'Insufficient wallet balance for this stake!';
      setLobbyError(msg);
      showToast(msg);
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
          password: cleanPass,
          clientBalance: playableBal
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.room) {
        const msg = data?.message || 'Unable to create Carrom room';
        setLobbyError(msg);
        showToast(msg);
        return;
      }
      const betRes = placeCarromBet(stake, 'friends');
      if (!betRes.success) {
        setLobbyError(betRes.message || 'Unable to deduct room stake');
        return;
      }
      if (data.password) setRoomPasswordDraft(String(data.password));
      debitedIdsRef.current.add(data.room.id);
      animPiecesRef.current = (data.room.pieces || createInitialPieces()).map((p: CarromPiece) => ({ ...p }));
      setActiveRoom(data.room);
      setLocalBanner(data.room.statusText || 'Waiting for friend to join...');
      await saveCarromRoomToFirebase(data.room).catch(() => {});
      showToast(`Room ${data.room.code} created! Password: ${data.password || cleanPass}`);
    } catch {
      setLobbyError('Network error creating room');
      showToast('Network error creating room');
    } finally {
      setIsBusy(false);
    }
  };

  // Join Friends Room
  const handleJoinRoom = async (code: string, pass: string) => {
    setLobbyError('');
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first to join');
      setActiveTab('login');
      window.location.hash = '#/login';
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const cleanPass = pass.trim();
    if (!cleanCode || !cleanPass) {
      const msg = 'Enter Room Code & Password';
      setLobbyError(msg);
      showToast(msg);
      return;
    }
    const playableBal = Math.max(0, Number(user.balance || 0) - Math.max(0, Number(user.lockedBalance || 0)));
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
          name: user.nickname || 'Player 2',
          clientBalance: playableBal
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.room) {
        const msg = data?.message || 'Failed to join Carrom room';
        setLobbyError(msg);
        showToast(msg);
        return;
      }
      const joined: CarromRoom = data.room;
      const alreadyDebited =
        debitedIdsRef.current.has(joined.id) || joined.hostUserId === user.id;
      if (!alreadyDebited) {
        const betRes = placeCarromBet(joined.stake, 'friends');
        if (!betRes.success) {
          setLobbyError(betRes.message || 'Insufficient playable balance');
          return;
        }
        debitedIdsRef.current.add(joined.id);
      }
      animPiecesRef.current = (joined.pieces || createInitialPieces()).map((p: CarromPiece) => ({ ...p }));
      setJoinModalRoom(null);
      setJoinModalPass('');
      setActiveRoom(joined);
      setLocalBanner(joined.statusText || 'Joined! Match is live');
      await saveCarromRoomToFirebase(joined).catch(() => {});
    } catch {
      setLobbyError('Network error joining room');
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

            {/* Player Score HUD with Visual Pocketed Coins Tray */}
            <div className="grid grid-cols-2 gap-2.5">
              {[0, 1].map((idx) => {
                const pl = activeRoom.players[idx];
                const isTurn = activeRoom.status === 'playing' && currentTurnPlayer?.slotIndex === idx;
                const isWhite = (pl?.coinColor || (idx === 0 ? 'white' : 'black')) === 'white';
                const coinCount = isWhite ? boardScores.whitePocketed : boardScores.blackPocketed;
                const voiceOn = pl && activeVoicePeers.has(pl.userId);
                const hasQueen =
                  (isWhite && activeRoom.queenState === 'covered_white') ||
                  (!isWhite && activeRoom.queenState === 'covered_black');
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-2.5 border transition-all space-y-1.5 ${
                      isTurn
                        ? 'bg-gradient-to-br from-amber-50 to-white border-amber-500 shadow-sm ring-2 ring-amber-300/60'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-black text-[10px] flex-shrink-0 shadow-xs ${
                            isWhite
                              ? 'bg-gradient-to-br from-[#FFFDF7] to-[#D6BC88] border-[#9E8354] text-amber-950'
                              : 'bg-gradient-to-br from-slate-600 to-slate-950 border-slate-900 text-white'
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
                            {isTurn ? '⚡ Your Turn' : pl?.isBot ? 'Live Opponent' : 'Player'}
                          </div>
                        </div>
                      </div>
                      <div className="font-mono font-black text-xs text-amber-900 tabular-nums">
                        {coinCount}/9
                      </div>
                    </div>
                    {/* Captured Coins Tray */}
                    <div className="flex items-center gap-1 pt-0.5">
                      {Array.from({ length: 9 }).map((_, slotIdx) => {
                        const filled = slotIdx < coinCount;
                        return (
                          <span
                            key={slotIdx}
                            className={`w-2.5 h-2.5 rounded-full border transition-all ${
                              filled
                                ? isWhite
                                  ? 'bg-amber-100 border-amber-700 shadow-2xs'
                                  : 'bg-slate-900 border-slate-950 shadow-2xs'
                                : 'bg-slate-100 border-slate-200'
                            }`}
                          />
                        );
                      })}
                      {hasQueen && (
                        <span
                          title="Red Queen Covered"
                          className="w-3 h-3 rounded-full bg-gradient-to-br from-rose-400 to-rose-700 border border-rose-900 ml-0.5 shadow-2xs"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 60FPS Photorealistic Rosewood & Birch Carrom Board */}
            <div className="bg-gradient-to-b from-[#3A1609] to-[#240D05] rounded-[28px] p-2.5 border-2 border-[#78350F] shadow-[0_14px_34px_rgba(40,15,5,0.42)] space-y-2.5">
              <div className="relative w-full aspect-square rounded-2xl overflow-hidden touch-none select-none bg-[#4A1D0D] shadow-inner">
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
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/80 border border-amber-400/30 text-amber-100 text-[10px] font-black pointer-events-none whitespace-nowrap shadow-md">
                    {isMyTurn
                      ? `Slide below & Pull back ${myCoinColor.toUpperCase()} Striker to Shoot`
                      : `${currentTurnPlayer?.name || 'Opponent'}'s turn...`}
                  </div>
                )}
              </div>

              {/* Brass & Rosewood Striker Baseline Slider + Quick Mobile Strike Assist */}
              {activeRoom.status === 'playing' && (
                <div className="space-y-2">
                  <div className="px-3 py-2 rounded-2xl bg-gradient-to-r from-[#4E2110] via-[#662D16] to-[#4E2110] border border-amber-500/40 flex items-center gap-3 shadow-inner">
                    <span className="text-[10px] font-black text-amber-200 uppercase tracking-wide whitespace-nowrap">
                      Aim Rail
                    </span>
                    <input
                      type="range"
                      min={BASELINE_X_MIN}
                      max={BASELINE_X_MAX}
                      value={strikerX}
                      disabled={!isMyTurn}
                      onChange={(e) => handleSliderChange(Number(e.target.value))}
                      className="w-full accent-amber-400 h-2.5 rounded-lg cursor-pointer disabled:opacity-40"
                    />
                  </div>
                  <div className="px-3 py-2 rounded-2xl bg-[#301207]/90 border border-amber-500/30 flex items-center gap-2 text-[10px]">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <span className="font-black text-amber-200 whitespace-nowrap">Angle</span>
                      <input
                        type="range"
                        min={-65}
                        max={65}
                        value={assistAngleDeg}
                        disabled={!isMyTurn}
                        onChange={(e) => setAssistAngleDeg(Number(e.target.value))}
                        className="w-full accent-cyan-400 h-2 cursor-pointer disabled:opacity-40"
                      />
                      <span className="font-mono font-black text-cyan-200 w-9 text-right">{assistAngleDeg}°</span>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="font-black text-amber-200">Pwr</span>
                      <input
                        type="number"
                        min={25}
                        max={100}
                        value={assistPowerPct}
                        disabled={!isMyTurn}
                        onChange={(e) => setAssistPowerPct(Number(e.target.value))}
                        className="w-11 px-1.5 py-1 rounded-lg bg-[#4A1D0D] border border-amber-500/40 text-amber-100 font-mono font-black text-center"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!isMyTurn}
                      onClick={handleAssistStrike}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black uppercase tracking-wide shadow-xs active:scale-95 disabled:opacity-40 whitespace-nowrap"
                    >
                      Strike
                    </button>
                  </div>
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
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-white/15 text-[10px] font-black uppercase text-amber-200">
                  <Crown className="w-3 h-3" />
                  <span>Deshi Carrom Arena</span>
                </div>
                <h1 className="font-black text-lg leading-tight">Strike &amp; Win Real Taka (৳)</h1>
                <p className="text-[11px] text-cyan-100 font-medium">
                  1.9x Winner Payout • Online Tables &amp; Private Password Rooms
                </p>
              </div>
              <div className="w-24 h-16 rounded-2xl overflow-hidden border-2 border-amber-300/70 flex-shrink-0 shadow-md">
                <img
                  src="/assets/aistudio/image_e264b805.png"
                  alt="Deshi Carrom Live Board"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>

            {lobbyError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center justify-between gap-2">
                <span>{lobbyError}</span>
                <button
                  type="button"
                  onClick={() => setLobbyError('')}
                  className="text-rose-500 hover:text-rose-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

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
                <Target className="w-4 h-4" />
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
