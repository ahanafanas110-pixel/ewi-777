import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import type { GoogleGenAI } from '@google/genai';
import {
  evaluateCrash30Cap,
  getEwiWingoPeriodInfo,
  getSyncedCrashEngineState,
  getSyncedBinarySnapshot
} from './src/utils/syncedMarkets.ts';
import { BINARY_MARKETS } from './src/constants/markets.ts';
import { getRequestOrigin } from './api/ewi-pay/_config.ts';
import { processEwiPayWebhookPayload } from './api/ewi-pay/_firestoreSync.ts';
import {
  ADMIN_2FA_SECRET,
  DEFAULT_ADMIN_PASS_HASH,
  DEFAULT_ADMIN_PHONE_HASH,
  deleteFirestoreDoc,
  extractClientIpNode,
  getCandidateAdminPassHashes,
  getCandidateAdminPhoneHashes,
  getFirestoreDoc,
  isAuthorizedAdminRequest,
  LEGACY_ALT_PASS_HASH,
  LEGACY_DEFAULT_PASS_HASH,
  LEGACY_OTHER_PHONE_HASH,
  listFirestoreCollection,
  normalizeIpValue,
  parseDeviceNameNode,
  patchFirestoreDoc,
  resolveEffectiveSecurityIp,
  runFirestoreQuery,
  SESSION_TTL_MS,
  signMentorToken
} from './api/_shared.ts';

const EWI_PAY_DEFAULT_BASE = 'https://ewi-pay.vercel.app';
const EWI_PAY_DEFAULT_KEY = process.env.EWI_PAY_API_KEY || 'ewi_live_ewi777_88789947264e';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Shared Central JSON Store File
const DATA_FILE = path.join(__dirname, 'server-data.json');

const TWOFA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REQUEST_EXPIRY_MS = 60 * 60 * 1000;

function sha256HexServer(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

function extractClientIp(req: express.Request): string {
  return extractClientIpNode(req);
}

interface IpIntelResult {
  ip: string;
  isVpn: boolean;
  vpnReason?: string;
  country?: string;
  isp?: string;
  timezone?: string;
}

const ipIntelCache = new Map<string, { data: IpIntelResult; expiresAt: number }>();
const ipIntelInFlight = new Map<string, Promise<IpIntelResult>>();

const VPN_ISP_REGEX = /(vpn|proxy|tor\s|exit\s?node|mullvad|nordvpn|expressvpn|surfshark|proton|cyberghost|windscribe|private\s?internet|pia\b|wireguard|openvpn|shadowsocks|v2ray|torguard|ipvanish|hide\.me|hotspot\s?shield|zenmate|psiphon|tunnelbear|purevpn|privatevpn|airvpn|strongvpn|ivpn|urban\s?vpn|cloudflare\s?warp|digitalocean|amazon|aws\b|google\s?cloud|gcp\b|microsoft\s?azure|linode|akamai|vultr|hetzner|ovh|choopa|datacamp|m247|leaseweb|contabo|oracle\s?cloud|alibaba\s?cloud|tencent|scaleway|kamatera|upcloud|cogent|psychz|quadranet|colocrossing|cdn77|fastly)/i;

function isPrivateOrLoopbackIp(ip: string): boolean {
  const clean = normalizeIpValue(String(ip || ''));
  if (!clean || clean === 'Unknown' || clean === '::1' || clean === '::' || clean === '127.0.0.1' || clean === '0.0.0.0' || clean.toLowerCase() === 'localhost') return true;
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.|fc[0-9a-f]{2}:|fd[0-9a-f]{2}:|fe80:)/i.test(clean)) return true;
  return false;
}

function isValidPublicIpString(raw: unknown): string {
  const clean = normalizeIpValue(String(raw || '').trim());
  if (!clean || clean === 'Unknown' || isPrivateOrLoopbackIp(clean)) return '';
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(clean)) return clean;
  if (/^[0-9a-f:]{3,}$/i.test(clean) && clean.includes(':')) return clean;
  return '';
}

function isPublicIpv4String(raw: unknown): string {
  const clean = isValidPublicIpString(raw);
  return clean && /^(\d{1,3}\.){3}\d{1,3}$/.test(clean) ? clean : '';
}

function resolveBestClientIp(req: express.Request, clientPublicIp?: unknown): string {
  const headerIp = normalizeIpValue(extractClientIp(req));
  const bodyIp = isValidPublicIpString(clientPublicIp);
  const headerHintIp = isValidPublicIpString(req.headers?.['x-client-ipv4']);

  const headerPubV4 = isPublicIpv4String(headerIp);
  if (headerPubV4) return headerPubV4;

  const clientPubV4 = isPublicIpv4String(bodyIp) || isPublicIpv4String(headerHintIp);
  if (clientPubV4) return clientPubV4;

  const headerPub = isValidPublicIpString(headerIp);
  if (headerPub) return headerPub;

  if (bodyIp) return bodyIp;
  if (headerHintIp) return headerHintIp;
  return headerIp || 'Unknown';
}

function getMentorIpKey8(rawIp?: string): string {
  const clean = normalizeIpValue(String(rawIp || ''));
  if (!clean || clean === 'Unknown') return '';
  return clean.slice(0, 8);
}

function isMentorIpPrefix8Match(allowedIpRaw?: string, clientIpRaw?: string): boolean {
  const allowed = normalizeIpValue(String(allowedIpRaw || ''));
  const client = normalizeIpValue(String(clientIpRaw || ''));
  if (!allowed || !client || allowed === 'Unknown' || client === 'Unknown') return false;
  if (allowed === client) return true;
  if (allowed.endsWith('.') && client.startsWith(allowed)) return true;
  if (allowed.length >= 8 && client.length >= 8 && client.slice(0, 8) === allowed.slice(0, 8)) {
    return true;
  }
  const ad = allowed.replace(/\D/g, '');
  const cd = client.replace(/\D/g, '');
  if (ad.length >= 8 && cd.length >= 8 && ad.slice(0, 8) === cd.slice(0, 8)) {
    return true;
  }
  return false;
}

function getLocalDateStrServer(tzOffsetMinutes = 360): string {
  const d = new Date(Date.now() + tzOffsetMinutes * 60000);
  return d.toISOString().slice(0, 10);
}

interface ClientIpIntelHint {
  publicIp?: string;
  country?: string;
  isp?: string;
  timezone?: string;
  utcOffsetMinutes?: number;
  isVpnHint?: boolean;
  vpnReasonHint?: string;
}

async function inspectIpIntelligence(
  ip: string,
  clientTimezone?: string,
  headers?: express.Request['headers'],
  clientUtcOffsetMinutes?: number,
  clientHint?: ClientIpIntelHint
): Promise<IpIntelResult> {
  const cleanIp = String(ip || '').trim() || 'Unknown';
  const proxyHeaderHint = Boolean(
    headers?.via ||
      headers?.['x-proxy-id'] ||
      headers?.['forwarded'] ||
      (typeof headers?.['x-forwarded-for'] === 'string' && headers['x-forwarded-for'].split(',').length > 2)
  );

  if (isPrivateOrLoopbackIp(cleanIp)) {
    const hintReasons: string[] = [];
    if (proxyHeaderHint) hintReasons.push('Multi-hop proxy header detected');
    if (clientHint?.isVpnHint && clientHint.vpnReasonHint) hintReasons.push(clientHint.vpnReasonHint);
    return {
      ip: cleanIp,
      isVpn: hintReasons.length > 0,
      ...(hintReasons.length > 0 ? { vpnReason: hintReasons.join(' • ') } : {}),
      country: clientHint?.country || 'Local/Private',
      isp: clientHint?.isp || 'Local Network'
    };
  }

  const cached = ipIntelCache.get(cleanIp);
  let baseIntel: IpIntelResult | null = cached && cached.expiresAt > Date.now() ? { ...cached.data } : null;

  if (!baseIntel) {
    let pending = ipIntelInFlight.get(cleanIp);
    if (!pending) {
      pending = (async (): Promise<IpIntelResult> => {
        let resolved: IpIntelResult = { ip: cleanIp, isVpn: false };
        try {
          const ac = new AbortController();
          const t = setTimeout(() => ac.abort(), 2200);
          const r = await fetch(`https://ipwho.is/${encodeURIComponent(cleanIp)}?fields=success,country,connection,timezone,security`, {
            signal: ac.signal
          });
          clearTimeout(t);
          if (r.ok) {
            const d: any = await r.json().catch(() => null);
            if (d && d.success !== false) {
              const isp = String(d.connection?.isp || d.connection?.org || '').trim();
              const secVpn = Boolean(d.security?.vpn || d.security?.proxy || d.security?.tor || d.security?.hosting);
              const ispVpn = VPN_ISP_REGEX.test(isp);
              resolved = {
                ip: cleanIp,
                isVpn: secVpn || ispVpn,
                country: String(d.country || '').trim() || undefined,
                isp: isp || undefined,
                timezone: String(d.timezone?.id || '').trim() || undefined,
                ...(secVpn
                  ? { vpnReason: 'VPN / Proxy / Hosting IP detected' }
                  : ispVpn
                    ? { vpnReason: `Datacenter/VPN ISP: ${isp.slice(0, 48)}` }
                    : {})
              };
            }
          }
        } catch {}

        if (!resolved.country || !resolved.isVpn) {
          try {
            const ac2 = new AbortController();
            const t2 = setTimeout(() => ac2.abort(), 2200);
            const r2 = await fetch(`http://ip-api.com/json/${encodeURIComponent(cleanIp)}?fields=status,country,isp,org,proxy,hosting,timezone`, {
              signal: ac2.signal
            });
            clearTimeout(t2);
            if (r2.ok) {
              const d2: any = await r2.json().catch(() => null);
              if (d2 && d2.status === 'success') {
                const isp = String(d2.isp || d2.org || resolved.isp || '').trim();
                const flagged = Boolean(d2.proxy || d2.hosting || VPN_ISP_REGEX.test(isp));
                resolved = {
                  ip: cleanIp,
                  isVpn: resolved.isVpn || flagged,
                  country: String(d2.country || resolved.country || '').trim() || undefined,
                  isp: isp || undefined,
                  timezone: String(d2.timezone || resolved.timezone || '').trim() || undefined,
                  ...(resolved.vpnReason
                    ? { vpnReason: resolved.vpnReason }
                    : flagged
                      ? { vpnReason: d2.proxy ? 'Anonymous Proxy/VPN IP' : `Hosting/Datacenter ISP: ${isp.slice(0, 48)}` }
                      : {})
                };
              }
            }
          } catch {}
        }

        if (!resolved.country) {
          try {
            const ac3 = new AbortController();
            const t3 = setTimeout(() => ac3.abort(), 2000);
            const r3 = await fetch(`https://ipapi.co/${encodeURIComponent(cleanIp)}/json/`, { signal: ac3.signal });
            clearTimeout(t3);
            if (r3.ok) {
              const d3: any = await r3.json().catch(() => null);
              if (d3 && !d3.error) {
                const isp = String(d3.org || d3.asn || '').trim();
                const flagged = VPN_ISP_REGEX.test(isp);
                resolved = {
                  ip: cleanIp,
                  isVpn: resolved.isVpn || flagged,
                  country: String(d3.country_name || d3.country || '').trim() || undefined,
                  isp: isp || undefined,
                  timezone: String(d3.timezone || '').trim() || undefined,
                  ...(flagged && !resolved.vpnReason ? { vpnReason: `Datacenter/VPN ISP: ${isp.slice(0, 48)}` } : resolved.vpnReason ? { vpnReason: resolved.vpnReason } : {})
                };
              }
            }
          } catch {}
        }

        if (ipIntelCache.size >= 4000) {
          const oldestKey = ipIntelCache.keys().next().value;
          if (oldestKey) ipIntelCache.delete(oldestKey);
        }
        ipIntelCache.set(cleanIp, { data: resolved, expiresAt: Date.now() + 3 * 3600 * 1000 });
        return resolved;
      })().finally(() => {
        ipIntelInFlight.delete(cleanIp);
      });
      ipIntelInFlight.set(cleanIp, pending);
    }
    baseIntel = { ...(await pending) };
  }

  const reasons: string[] = [];
  if (baseIntel.vpnReason) reasons.push(baseIntel.vpnReason);
  if (proxyHeaderHint) reasons.push('Multi-hop proxy header');
  if (clientHint?.isVpnHint && clientHint.vpnReasonHint && !reasons.includes(clientHint.vpnReasonHint)) {
    reasons.push(clientHint.vpnReasonHint);
  }
  const mergedIsp = baseIntel.isp || clientHint?.isp;
  if (mergedIsp && VPN_ISP_REGEX.test(mergedIsp) && reasons.length === 0) {
    reasons.push(`Datacenter/VPN ISP: ${mergedIsp.slice(0, 48)}`);
  }

  const tzClient = String(clientTimezone || '').trim();
  const tzIp = String(baseIntel.timezone || clientHint?.timezone || '').trim();
  if (tzClient && tzIp && tzClient !== tzIp) {
    const clientRegion = tzClient.split('/')[0];
    const ipRegion = tzIp.split('/')[0];
    if (clientRegion && ipRegion && clientRegion !== ipRegion) {
      reasons.push(`Timezone mismatch (${tzClient} vs ${tzIp})`);
    } else if (
      typeof clientUtcOffsetMinutes === 'number' &&
      typeof clientHint?.utcOffsetMinutes === 'number' &&
      Math.abs(clientUtcOffsetMinutes - clientHint.utcOffsetMinutes) >= 120
    ) {
      reasons.push(`UTC offset mismatch (${tzClient} vs ${tzIp})`);
    }
  }

  return {
    ip: cleanIp,
    country: baseIntel.country || clientHint?.country,
    isp: mergedIsp,
    timezone: tzIp || undefined,
    isVpn: baseIntel.isVpn || reasons.length > 0,
    ...(reasons.length > 0 ? { vpnReason: reasons.join(' • ').slice(0, 140) } : {})
  };
}

function computeAdminTotp8(stepOffset = 0): string {
  const step = Math.floor(Date.now() / 30000) + stepOffset;
  const hmac = crypto.createHmac('sha256', ADMIN_2FA_SECRET).update(`EWI777:${step}`).digest();
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += TWOFA_ALPHABET[hmac[i] & 31];
  }
  return code;
}

interface ServerStore {
  deposits: any[];
  withdraws: any[];
  users: any[];
  boundNumbers: string[];
  passwordRequests: any[];
  wingoBets: any[];
  lotteryBets: any[];
  lotteryResults: Record<string, any[]>;
  wingoHistory: Record<string, any[]>;
  supportMessages: any[];
  supportTickets: any[];
  usdtBindRequests: any[];
  ewalletModifyRequests: any[];
  adminAccessLogs: any[];
  referrals: any[];
  marketPools: Record<string, any>;
  crashPools: Record<string, any>;
  ludoRooms: Record<string, any>;
  sportsBets: any[];
  recentWins: any[];
  notifications: any[];
  crashRolling?: { wagered: number; paidOut: number };
  wheelStates?: Record<string, any>;
  wheelGlobalRecords?: any[];
  settings: any;
}

const DEFAULT_BANNERS = [
  {
    id: 'ban_ewi777_official',
    title: 'Deshi Win Official Crown Event',
    url: '/assets/brand/deshi-banner-1.jpg',
    link: '#/wingo',
    sortOrder: 1,
    active: true
  },
  {
    id: 'ban_welcome_200_bonus',
    title: 'Deshi Win Welcome Bonus up to 200%',
    url: '/assets/brand/deshi-banner-2.jpg',
    link: '#/deposit',
    sortOrder: 2,
    active: true
  },
  {
    id: 'ban_ewi777_usdt_2pct',
    title: 'Deshi Win USDT 5% Instant Bonus ($2 - $100,000)',
    url: '/assets/brand/deshi-banner-3.jpg',
    link: '#/deposit',
    sortOrder: 3,
    active: true
  }
];

const DEFAULT_STORE: ServerStore = {
  deposits: [],
  withdraws: [],
  users: [],
  boundNumbers: [],
  passwordRequests: [],
  wingoBets: [],
  lotteryBets: [],
  lotteryResults: {},
  wingoHistory: {},
  supportMessages: [],
  supportTickets: [],
  usdtBindRequests: [],
  ewalletModifyRequests: [],
  adminAccessLogs: [],
  referrals: [],
  marketPools: {},
  crashPools: {},
  ludoRooms: {},
  sportsBets: [],
  recentWins: [],
  notifications: [],
  crashRolling: { wagered: 0, paidOut: 0 },
  wheelStates: {},
  wheelGlobalRecords: [],
  settings: {
    bkashNumber: '',
    nagadNumber: '',
    rocketNumber: '',
    usdtAddress: '',
    binancePayId: '',
    firstDepositBonusAmount: 50,
    minWithdraw: 300,
    referCommissionPercent: 10,
    depositInstructions: 'Select an active payment channel (bKash, Nagad, or USDT +5% Bonus). Minimum deposit ৳200.',
    nextWingoOutcome: 'AUTO',
    nextWingoOutcomes: {
      '30s': 'AUTO',
      '1m': 'AUTO',
      '3m': 'AUTO',
      '5m': 'AUTO'
    },
    queuedWingoOutcomes: {},
    nextEwiWingoOutcomes: {
      '15s': 'AUTO',
      '30s': 'AUTO',
      '1m': 'AUTO',
      '3m': 'AUTO'
    },
    queuedEwiWingoOutcomes: {},
    nextK3Outcomes: {
      '1m': 'AUTO',
      '3m': 'AUTO',
      '5m': 'AUTO',
      '10m': 'AUTO'
    },
    queuedK3Outcomes: {},
    nextD5Outcomes: {
      '1m': 'AUTO',
      '3m': 'AUTO',
      '5m': 'AUTO',
      '10m': 'AUTO'
    },
    queuedD5Outcomes: {},
    wingoSyncPath: 'wingo',
    wingoPattern: '1,2,3,4,5',
    showTopEarners: false,
    appName: 'Deshi Win',
    appLogoUrl: '',
    welcomeImageUrl: '/assets/media/image_6ac45c67.png',
    sectionToggles: {
      wingoHub: true,
      binary: true,
      slots: true,
      goldMarket: true,
      casino: true,
      ludo: true,
      featuredShowcase: true,
      liveBoard: true
    },
    supportLink: '',
    supportPhone: '',
    siteEnabled: true,
    depositEnabled: true,
    withdrawEnabled: true,
    giftCodeEnabled: true,
    registrationEnabled: true,
    maintenanceMode: false,
    timezoneOffsetMinutes: 360,
    gameControlModes: {
      ewiWingo: 'HIGH_BET_LOSS',
      k3: 'HIGH_BET_LOSS',
      d5: 'HIGH_BET_LOSS',
      mines: 'AUTO',
      binary: 'HIGH_BET_LOSS',
      coinflip: 'HIGH_BET_LOSS'
    },
    minesPattern: 'RANDOM',
    binaryNextCandleBias: 'AUTO',
    updatedAt: 0,
    marqueeText: 'Notice: Welcome to Deshi Win online entertainment. Fast 24/7 deposits & payouts via bKash, Nagad and Binance Pay (+5% USDT Bonus).',
    popupTitle: 'Daily Recharge USDT 5% Bonus',
    popupMessage: 'Recharge via USDT (Binance Pay) today and get an instant +5% Bonus automatically on every deposit!',
    popupImageUrl: '/assets/brand/deshi-announcement-usdt-5.jpg',
    enableSystemPopup: true,
    usdtRateBdt: 120,
    pkrRateBdt: 0.43,
    banners: DEFAULT_BANNERS,
    bannersCustomized: false,
    activeGiftCodes: [],
    games: [],
    broadcasts: [],
    mentors: [],
    mentorLogs: [],
    bannedIps: [],
    mentorBlockedIps: [],
    paymentGateways: [],
    activeAdminSession: null,
    membersResetEpoch: 0,
    adminPhoneHash: DEFAULT_ADMIN_PHONE_HASH,
    adminPasswordHash: DEFAULT_ADMIN_PASS_HASH
  }
};

function normalizePhoneServer(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+8800')) cleaned = '0' + cleaned.slice(5);
  else if (cleaned.startsWith('+880')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('8800')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('880')) cleaned = '0' + cleaned.slice(3);
  else if (/^1[3-9]\d{8}$/.test(cleaned)) cleaned = '0' + cleaned;
  else if (cleaned.startsWith('+920')) cleaned = '+92' + cleaned.slice(4);
  else if (cleaned.startsWith('920') && cleaned.length >= 12) cleaned = '+92' + cleaned.slice(3);
  else if (cleaned.startsWith('92') && cleaned.length >= 12) cleaned = '+' + cleaned;
  return cleaned;
}

function isValidBdPhoneServer(normPhone: string): boolean {
  const clean = String(normPhone || '').trim();
  if (clean.startsWith('+')) {
    return /^\+\d{7,15}$/.test(clean);
  }
  return /^01[3-9]\d{8}$/.test(clean);
}

function sanitizeBannerList(banners: any[]) {
  return banners.slice(0, 10).map((b: any) => {
    const rawUrl = String(b?.url || '');
    const cleanTitle = String(b?.title || '')
      .replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win')
      .replace(/\bHney\b/gi, 'Deshi');
    if (rawUrl.includes('image_06ccef65') || rawUrl.includes('welcome-200-banner')) {
      return { ...b, title: cleanTitle, url: '/assets/brand/deshi-banner-2.jpg' };
    }
    if (rawUrl.includes('image_8c5384f7') || rawUrl.includes('image_3c433c14') || rawUrl.includes('image_046bb074')) {
      return { ...b, title: cleanTitle, url: '/assets/brand/deshi-banner-1.jpg' };
    }
    if (rawUrl.includes('image_d2e764e7')) {
      return { ...b, title: cleanTitle, url: '/assets/brand/deshi-banner-3.jpg' };
    }
    return { ...b, title: cleanTitle, url: rawUrl };
  });
}

function redactPublicSettings(s: any) {
  const {
    adminPhone: _ap,
    adminPassword: _apw,
    adminPhoneHash: _aph,
    adminPasswordHash: _apwh,
    ...safe
  } = s || {};
  return safe;
}

function sanitizeLegacyNumberIfNeeded(val: string): string {
  const norm = normalizePhoneServer(String(val || '').trim());
  if (!norm) return '';
  return sha256HexServer(norm) === DEFAULT_ADMIN_PHONE_HASH ? '' : String(val || '').trim();
}

function loadStore(): ServerStore {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      const savedSettings = parsed.settings || {};
      const hasCustomBanners = Boolean(savedSettings.bannersCustomized);
      const rawMigratedPhoneHash =
        savedSettings.adminPhoneHash ||
        (savedSettings.adminPhone
          ? sha256HexServer(normalizePhoneServer(String(savedSettings.adminPhone)))
          : DEFAULT_ADMIN_PHONE_HASH);
      const rawMigratedPassHash =
        savedSettings.adminPasswordHash ||
        (savedSettings.adminPassword
          ? sha256HexServer(String(savedSettings.adminPassword))
          : DEFAULT_ADMIN_PASS_HASH);
      const migratedPhoneHash =
        !savedSettings.adminPhoneCustom || rawMigratedPhoneHash === LEGACY_OTHER_PHONE_HASH
          ? DEFAULT_ADMIN_PHONE_HASH
          : rawMigratedPhoneHash;
      const isLegacyDefaultPass =
        !rawMigratedPassHash ||
        rawMigratedPassHash === LEGACY_DEFAULT_PASS_HASH ||
        rawMigratedPassHash === LEGACY_ALT_PASS_HASH;
      const migratedPassHash =
        !savedSettings.adminPasswordCustom || isLegacyDefaultPass
          ? DEFAULT_ADMIN_PASS_HASH
          : rawMigratedPassHash;
      const { adminPhone: _p, adminPassword: _pw, carromForcedUids: _cf, ...cleanSaved } = savedSettings;
      const { carrom: _carromToggle, ...cleanSectionToggles } = cleanSaved.sectionToggles || {};
      return {
        ...DEFAULT_STORE,
        ...parsed,
        deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
        withdraws: Array.isArray(parsed.withdraws) ? parsed.withdraws : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        boundNumbers: Array.isArray(parsed.boundNumbers) ? parsed.boundNumbers : [],
        passwordRequests: Array.isArray(parsed.passwordRequests) ? parsed.passwordRequests : [],
        wingoBets: Array.isArray(parsed.wingoBets) ? parsed.wingoBets : [],
        lotteryBets: Array.isArray(parsed.lotteryBets) ? parsed.lotteryBets : [],
        lotteryResults: parsed.lotteryResults && typeof parsed.lotteryResults === 'object' ? parsed.lotteryResults : {},
        wingoHistory: parsed.wingoHistory && typeof parsed.wingoHistory === 'object' ? parsed.wingoHistory : {},
        supportMessages: Array.isArray(parsed.supportMessages) ? parsed.supportMessages : [],
        supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
        usdtBindRequests: Array.isArray(parsed.usdtBindRequests) ? parsed.usdtBindRequests : [],
        ewalletModifyRequests: Array.isArray(parsed.ewalletModifyRequests) ? parsed.ewalletModifyRequests : [],
        adminAccessLogs: Array.isArray(parsed.adminAccessLogs) ? parsed.adminAccessLogs : [],
        referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
        marketPools: parsed.marketPools && typeof parsed.marketPools === 'object' ? parsed.marketPools : {},
        crashPools: parsed.crashPools && typeof parsed.crashPools === 'object' ? parsed.crashPools : {},
        ludoRooms: parsed.ludoRooms && typeof parsed.ludoRooms === 'object' ? parsed.ludoRooms : {},
        sportsBets: Array.isArray(parsed.sportsBets) ? parsed.sportsBets : [],
        recentWins: Array.isArray(parsed.recentWins) ? parsed.recentWins : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        crashRolling:
          parsed.crashRolling && typeof parsed.crashRolling === 'object'
            ? {
                wagered: Math.max(0, Number(parsed.crashRolling.wagered) || 0),
                paidOut: Math.max(0, Number(parsed.crashRolling.paidOut) || 0)
              }
            : { wagered: 0, paidOut: 0 },
        wheelStates: parsed.wheelStates && typeof parsed.wheelStates === 'object' ? parsed.wheelStates : {},
        wheelGlobalRecords: Array.isArray(parsed.wheelGlobalRecords) ? parsed.wheelGlobalRecords : [],
        settings: {
          ...DEFAULT_STORE.settings,
          ...cleanSaved,
          sectionToggles: {
            ...DEFAULT_STORE.settings.sectionToggles,
            ...cleanSectionToggles
          },
          games: Array.isArray(cleanSaved.games)
            ? cleanSaved.games
                .filter(
                  (g: any) =>
                    g &&
                    g.id !== 'game_ewi_roulette' &&
                    g.slug !== 'ewi-roulette' &&
                    g.id !== 'game_carrom' &&
                    g.slug !== 'carrom'
                )
                .map((g: any) =>
                  g.id === 'game_mines'
                    ? { ...g, imageUrl: '/assets/aistudio/image_9134a507.png', category: 'Slots' }
                    : g
                )
            : [],
          depositEnabled: typeof cleanSaved.depositEnabled === 'boolean' ? cleanSaved.depositEnabled : true,
          gameControlModes: {
            ...DEFAULT_STORE.settings.gameControlModes,
            ...(cleanSaved.gameControlModes || {})
          },
          bkashNumber: sanitizeLegacyNumberIfNeeded(cleanSaved.bkashNumber),
          nagadNumber: sanitizeLegacyNumberIfNeeded(cleanSaved.nagadNumber),
          supportPhone: sanitizeLegacyNumberIfNeeded(cleanSaved.supportPhone),
          adminPhoneHash: migratedPhoneHash,
          adminPasswordHash: migratedPassHash,
          binancePayId: String(cleanSaved.binancePayId || '').trim(),
          firstDepositBonusAmount:
            typeof cleanSaved.firstDepositBonusAmount === 'number' && cleanSaved.firstDepositBonusAmount >= 0
              ? cleanSaved.firstDepositBonusAmount
              : 50,
          popupTitle:
            typeof cleanSaved.popupTitle === 'string' && cleanSaved.popupTitle.trim()
              ? cleanSaved.popupTitle
              : 'Daily Recharge USDT 5% Bonus',
          popupMessage:
            typeof cleanSaved.popupMessage === 'string' && cleanSaved.popupMessage.trim()
              ? cleanSaved.popupMessage
              : 'Recharge via USDT (Binance Pay) today and get an instant +5% Bonus automatically on every deposit!',
          popupImageUrl:
            typeof cleanSaved.popupImageUrl === 'string' && cleanSaved.popupImageUrl.trim()
              ? cleanSaved.popupImageUrl
              : '/assets/brand/deshi-announcement-usdt-5.jpg',
          enableSystemPopup:
            typeof cleanSaved.enableSystemPopup === 'boolean' ? cleanSaved.enableSystemPopup : true,
          appName:
            !cleanSaved.appName || /^(ewi\s*777|ewi777|hney\s*win|hneywin|honey\s*win|honey)$/i.test(String(cleanSaved.appName).trim())
              ? 'Deshi Win'
              : String(cleanSaved.appName),
          depositInstructions:
            typeof cleanSaved.depositInstructions === 'string' && cleanSaved.depositInstructions && !/ewi\s*pay/i.test(cleanSaved.depositInstructions)
              ? cleanSaved.depositInstructions
              : DEFAULT_STORE.settings.depositInstructions,
          marqueeText:
            typeof cleanSaved.marqueeText === 'string' && cleanSaved.marqueeText
              ? cleanSaved.marqueeText
                  .replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win')
                  .replace(/EWI PAY\s*\(?/gi, '')
                  .replace(/\bHney\b/gi, 'Deshi')
                  .replace(/,?\s*Deshi Roulette/gi, '')
              : DEFAULT_STORE.settings.marqueeText,
          banners: hasCustomBanners
            ? (Array.isArray(cleanSaved.banners) ? sanitizeBannerList(cleanSaved.banners) : DEFAULT_BANNERS)
            : DEFAULT_BANNERS
        }
      };
    }
  } catch (err) {
    console.error('Failed to load server data:', err);
  }
  return { ...DEFAULT_STORE };
}

function trimStoreForScale(target: ServerStore) {
  const now = Date.now();
  if (Array.isArray(target.deposits) && target.deposits.length > 2500) {
    target.deposits = target.deposits.slice(0, 2500);
  }
  if (Array.isArray(target.withdraws) && target.withdraws.length > 2500) {
    target.withdraws = target.withdraws.slice(0, 2500);
  }
  if (Array.isArray(target.wingoBets) && target.wingoBets.length > 500) {
    target.wingoBets = target.wingoBets.slice(0, 500);
  }
  if (Array.isArray(target.lotteryBets) && target.lotteryBets.length > 500) {
    target.lotteryBets = target.lotteryBets.slice(0, 500);
  }
  if (target.lotteryResults && typeof target.lotteryResults === 'object') {
    for (const key of Object.keys(target.lotteryResults)) {
      if (Array.isArray(target.lotteryResults[key]) && target.lotteryResults[key].length > 50) {
        target.lotteryResults[key] = target.lotteryResults[key].slice(0, 50);
      }
    }
  }
  if (target.wingoHistory && typeof target.wingoHistory === 'object') {
    for (const key of Object.keys(target.wingoHistory)) {
      if (Array.isArray(target.wingoHistory[key]) && target.wingoHistory[key].length > 500) {
        target.wingoHistory[key] = target.wingoHistory[key].slice(0, 500);
      }
    }
  }
  if (Array.isArray(target.sportsBets) && target.sportsBets.length > 1000) {
    target.sportsBets = target.sportsBets.slice(0, 1000);
  }
  if (Array.isArray(target.recentWins) && target.recentWins.length > 80) {
    target.recentWins = target.recentWins.slice(0, 80);
  }
  if (Array.isArray(target.supportMessages) && target.supportMessages.length > 400) {
    target.supportMessages = target.supportMessages.slice(-400);
  }
  if (Array.isArray(target.supportTickets) && target.supportTickets.length > 400) {
    target.supportTickets = target.supportTickets.slice(0, 400);
  }
  if (Array.isArray(target.notifications) && target.notifications.length > 400) {
    target.notifications = target.notifications.slice(0, 400);
  }
  if (Array.isArray(target.adminAccessLogs) && target.adminAccessLogs.length > 200) {
    target.adminAccessLogs = target.adminAccessLogs.slice(0, 200);
  }
  if (Array.isArray(target.referrals) && target.referrals.length > 5000) {
    target.referrals = target.referrals.slice(0, 5000);
  }
  if (target.marketPools && typeof target.marketPools === 'object') {
    const cutoff = now - 20 * 60 * 1000;
    const prunedPools: Record<string, any> = {};
    for (const [k, v] of Object.entries(target.marketPools)) {
      if (v && Number((v as any).updatedAt || 0) >= cutoff) prunedPools[k] = v;
    }
    target.marketPools = prunedPools;
  }
  if (target.ludoRooms && typeof target.ludoRooms === 'object') {
    const cutoff = now - 2 * 3600 * 1000;
    const entries = Object.entries(target.ludoRooms)
      .filter(([, v]) => v && (Number((v as any).updatedAt || 0) >= cutoff || (v as any).status === 'playing' || (v as any).status === 'waiting'))
      .sort((a, b) => Number((b[1] as any)?.updatedAt || 0) - Number((a[1] as any)?.updatedAt || 0))
      .slice(0, 200);
    target.ludoRooms = Object.fromEntries(entries);
  }
  if (Array.isArray(target.usdtBindRequests) && target.usdtBindRequests.length > 400) {
    target.usdtBindRequests = target.usdtBindRequests.slice(0, 400);
  }
  if (Array.isArray(target.ewalletModifyRequests) && target.ewalletModifyRequests.length > 400) {
    target.ewalletModifyRequests = target.ewalletModifyRequests.slice(0, 400);
  }
}

let pendingSaveTimer: NodeJS.Timeout | null = null;
let firstDirtyAtMs = 0;
let isWritingStore = false;
let dirtyDuringWrite = false;
let lastStoreRef: ServerStore | null = null;
let userIndexVersion = 0;

function markUsersDirty() {
  userIndexVersion++;
}

async function flushStoreAsync(target: ServerStore) {
  if (isWritingStore) {
    dirtyDuringWrite = true;
    lastStoreRef = target;
    return;
  }
  isWritingStore = true;
  firstDirtyAtMs = 0;
  try {
    trimStoreForScale(target);
    const json = JSON.stringify(target);
    const tmpFile = `${DATA_FILE}.tmp`;
    await fs.promises.writeFile(tmpFile, json, 'utf-8');
    await fs.promises.rename(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Failed to save server data:', err);
  } finally {
    isWritingStore = false;
    if (dirtyDuringWrite && lastStoreRef) {
      dirtyDuringWrite = false;
      const next = lastStoreRef;
      void flushStoreAsync(next);
    }
  }
}

function flushStoreSync(target: ServerStore) {
  try {
    if (pendingSaveTimer) {
      clearTimeout(pendingSaveTimer);
      pendingSaveTimer = null;
    }
    firstDirtyAtMs = 0;
    trimStoreForScale(target);
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(target), 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Failed to flush server data synchronously:', err);
  }
}

function saveStore(target: ServerStore) {
  lastStoreRef = target;
  markUsersDirty();
  const now = Date.now();
  if (!firstDirtyAtMs) firstDirtyAtMs = now;
  if (now - firstDirtyAtMs >= 4000) {
    if (pendingSaveTimer) {
      clearTimeout(pendingSaveTimer);
      pendingSaveTimer = null;
    }
    void flushStoreAsync(target);
    return;
  }
  if (pendingSaveTimer) return;
  pendingSaveTimer = setTimeout(() => {
    pendingSaveTimer = null;
    if (lastStoreRef) void flushStoreAsync(lastStoreRef);
  }, 1500);
  pendingSaveTimer.unref?.();
}

let store = loadStore();

// O(1) Indexed User Lookup Cache (rebuilt lazily when users mutate)
interface UserIndexSnapshot {
  version: number;
  length: number;
  byId: Map<string, any>;
  byUid: Map<string, any>;
  byPhone: Map<string, any>;
  byInvite: Map<string, any>;
  byReferredBy: Map<string, any[]>;
}
let cachedUserIndexes: UserIndexSnapshot | null = null;

function ensureUserIndexes(): UserIndexSnapshot {
  const users = store.users || [];
  if (
    cachedUserIndexes &&
    cachedUserIndexes.version === userIndexVersion &&
    cachedUserIndexes.length === users.length
  ) {
    return cachedUserIndexes;
  }
  const byId = new Map<string, any>();
  const byUid = new Map<string, any>();
  const byPhone = new Map<string, any>();
  const byInvite = new Map<string, any>();
  const byReferredBy = new Map<string, any[]>();
  const normUp = (v: unknown) => String(v || '').trim().toUpperCase();

  for (const u of users) {
    if (!u || typeof u !== 'object') continue;
    if (u.id) byId.set(String(u.id), u);
    if (u.uid) {
      byUid.set(String(u.uid), u);
      byInvite.set(normUp(u.uid), u);
    }
    if (u.inviteCode) {
      byInvite.set(normUp(u.inviteCode), u);
    }
    const np = normalizePhoneServer(String(u.phone || ''));
    if (np) byPhone.set(np, u);
    const refBy = normUp(u.referredBy);
    if (refBy) {
      const bucket = byReferredBy.get(refBy);
      if (bucket) bucket.push(u);
      else byReferredBy.set(refBy, [u]);
    }
  }

  cachedUserIndexes = {
    version: userIndexVersion,
    length: users.length,
    byId,
    byUid,
    byPhone,
    byInvite,
    byReferredBy
  };
  return cachedUserIndexes;
}

function getPlayableBalanceServer(u: any): number {
  if (!u) return 0;
  const total = Math.max(0, Number(u.balance) || 0);
  const locked = Math.max(0, Number(u.lockedBalance) || 0);
  return Math.max(0, +(total - locked).toFixed(2));
}

function findUserServer(userId?: string, uid?: string, phone?: string): any | null {
  const idx = ensureUserIndexes();
  const cleanId = String(userId || '').trim();
  const cleanUid = String(uid || '').trim();
  const normPhone = normalizePhoneServer(String(phone || ''));
  if (cleanId) {
    const byIdMatch = idx.byId.get(cleanId) || idx.byUid.get(cleanId);
    if (byIdMatch) return byIdMatch;
  }
  if (cleanUid) {
    const byUidMatch = idx.byUid.get(cleanUid);
    if (byUidMatch) return byUidMatch;
  }
  if (normPhone) {
    const byPhoneMatch = idx.byPhone.get(normPhone);
    if (byPhoneMatch) return byPhoneMatch;
  }
  return null;
}

function resolveCreatedAtMs(rec: any): number {
  if (typeof rec?.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs) && rec.createdAtMs > 0) {
    return rec.createdAtMs;
  }
  const rawId = String(rec?.id || '');
  const idMatch = rawId.match(/_(\d{13})(?:_|$)/);
  if (idMatch) {
    const parsedIdTs = Number(idMatch[1]);
    if (Number.isFinite(parsedIdTs) && parsedIdTs > 0) return parsedIdTs;
  }
  if (rec?.time) {
    const parsed = Date.parse(String(rec.time));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Date.now();
}

function sweepExpiredRequests() {
  const now = Date.now();
  let changed = false;

  for (const dep of store.deposits || []) {
    if (dep && (dep.status === 'pending' || dep.status === 'processing')) {
      const ts = resolveCreatedAtMs(dep);
      if (!dep.createdAtMs) dep.createdAtMs = ts;
      if (now - ts >= REQUEST_EXPIRY_MS) {
        dep.status = 'rejected';
        dep.adminNote = 'Expired after 1 hour';
        dep.rejectionReason = 'Expired after 1 hour';
        changed = true;
      }
    }
  }

  for (const wd of store.withdraws || []) {
    if (wd && (wd.status === 'pending' || wd.status === 'processing')) {
      const ts = resolveCreatedAtMs(wd);
      if (!wd.createdAtMs) wd.createdAtMs = ts;
      if (now - ts >= REQUEST_EXPIRY_MS) {
        wd.status = 'rejected';
        wd.adminNote = 'Expired after 1 hour (Refunded)';
        wd.rejectionReason = 'Expired after 1 hour (Refunded)';
        wd.userMessage = 'সময়সীমা ১ ঘণ্টা অতিক্রম করায় উত্তোলন বাতিল ও ব্যালেন্স ফেরত দেওয়া হয়েছে।';
        const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
        if (uIdx >= 0) {
          store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + Number(wd.amount || 0)).toFixed(2);
          store.users[uIdx].updatedAt = now;
        }
        changed = true;
      }
    }
  }

  if (changed) {
    saveStore(store);
  }
}

function recordServerAccessLog(
  req: express.Request,
  action: 'visit' | 'login_step1' | 'login_success' | 'login_failed',
  phoneAttempt?: string,
  sessionId?: string
) {
  const nowMs = Date.now();
  const cleanSession = sessionId ? String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
  if (cleanSession && action === 'visit') {
    const existingIdx = (store.adminAccessLogs || []).findIndex(
      (x: any) => x.sessionId === cleanSession && x.action === 'visit'
    );
    if (existingIdx >= 0) {
      const existing = store.adminAccessLogs[existingIdx];
      existing.lastSeenAtMs = nowMs;
      existing.staySeconds = Math.max(0, Math.round((nowMs - (existing.enteredAtMs || nowMs)) / 1000));
      saveStore(store);
      return existing;
    }
  }
  const entry = {
    id: cleanSession && action === 'visit' ? `log_${cleanSession}` : `log_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    ...(cleanSession ? { sessionId: cleanSession } : {}),
    ip: extractClientIp(req),
    enteredAt: new Date(nowMs).toLocaleString('en-GB'),
    enteredAtMs: nowMs,
    lastSeenAtMs: nowMs,
    staySeconds: 0,
    action,
    ...(phoneAttempt ? { phoneAttempt: String(phoneAttempt).slice(0, 40) } : {}),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 180),
    route: '/admin-ewi777-panel-009'
  };
  store.adminAccessLogs = [entry, ...(store.adminAccessLogs || []).filter((x: any) => x.id !== entry.id)].slice(0, 250);
  saveStore(store);
  return entry;
}

function resolveListenPort(): number {
  const portArgIdx = process.argv.findIndex((a) => a === '--port' || a === '-p');
  if (portArgIdx >= 0 && process.argv[portArgIdx + 1]) {
    const parsed = parseInt(process.argv[portArgIdx + 1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const eqArg = process.argv.find((a) => a.startsWith('--port='));
  if (eqArg) {
    const parsed = parseInt(eqArg.split('=')[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const envPort = process.env.PORT ? parseInt(process.env.PORT, 10) : NaN;
  const nginxPort = process.env.NGINX_PORT ? parseInt(process.env.NGINX_PORT, 10) : NaN;
  if (Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort) {
    return envPort;
  }
  const defaultPort = process.env.DEFAULT_APP_PORT ? parseInt(process.env.DEFAULT_APP_PORT, 10) : NaN;
  return Number.isFinite(defaultPort) && defaultPort > 0 ? defaultPort : 3000;
}

function ensureOwnerUserInMemory() {
  const ownerIdx = store.users.findIndex((u: any) => normalizePhoneServer(u.phone || '') === '0199');
  if (ownerIdx >= 0) {
    const owner = store.users[ownerIdx];
    let touched = false;
    if (owner.role !== 'ADMIN') {
      owner.role = 'ADMIN';
      touched = true;
    }
    if (owner.isBanned) {
      owner.isBanned = false;
      touched = true;
    }
    if (!owner.loginPassword && !owner.loginPasswordHash) {
      owner.loginPasswordHash = DEFAULT_ADMIN_PASS_HASH;
      touched = true;
    }
    if (touched) {
      saveStore(store);
      patchFirestoreDoc('users', String(owner.id), owner).catch(() => false);
    }
  } else {
    const nowIso = new Date().toISOString();
    const ownerUser = {
      id: 'owner_0199',
      uid: '1874467',
      nickname: 'Deshi Win Owner',
      phone: '0199',
      email: '',
      role: 'ADMIN',
      inviteCode: '1874467',
      referredBy: '',
      avatar: '',
      vipLevel: 0,
      exp: 0,
      balance: 0,
      safeBalance: 0,
      lockedBalance: 0,
      totalDeposited: 0,
      turnoverRequired: 0,
      turnoverCompleted: 0,
      minesRoundSeq: 0,
      isBanned: false,
      loginPasswordHash: DEFAULT_ADMIN_PASS_HASH,
      createdAt: nowIso
    };
    store.users.unshift(ownerUser);
    saveStore(store);
    patchFirestoreDoc('users', String(ownerUser.id), ownerUser).catch(() => false);
  }
}

async function hydrateStoreAndEnsureOwner() {
  try {
    const [fbSettings, fbUsers] = await Promise.all([
      getFirestoreDoc('appConfig', 'settings').catch(() => null),
      listFirestoreCollection('users', 400).catch(() => [])
    ]);
    if (fbSettings && typeof fbSettings === 'object') {
      const { adminPhone: _ap, adminPassword: _apw, carromForcedUids: _cf, ...cleanFb } = fbSettings;
      const localTs = Number(store.settings?.updatedAt || 0);
      const fbTs = Number(cleanFb.updatedAt || 0);
      if (fbTs >= localTs || localTs === 0) {
        const isLegacyPhone = !cleanFb.adminPhoneCustom || cleanFb.adminPhoneHash === LEGACY_OTHER_PHONE_HASH;
        const mergedPhoneHash = isLegacyPhone
          ? DEFAULT_ADMIN_PHONE_HASH
          : String(cleanFb.adminPhoneHash || store.settings.adminPhoneHash || DEFAULT_ADMIN_PHONE_HASH);
        const fbPassHash = String(cleanFb.adminPasswordHash || '');
        const isLegacyPass =
          !cleanFb.adminPasswordCustom ||
          !fbPassHash ||
          fbPassHash === LEGACY_DEFAULT_PASS_HASH ||
          fbPassHash === LEGACY_ALT_PASS_HASH;
        const mergedPassHash = isLegacyPass
          ? DEFAULT_ADMIN_PASS_HASH
          : fbPassHash;
        store.settings = {
          ...store.settings,
          ...cleanFb,
          adminPhoneHash: mergedPhoneHash,
          adminPasswordHash: mergedPassHash
        };
        if (isLegacyPhone || isLegacyPass) {
          patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
        }
      }
    }

    if (fbUsers.length > 0) {
      const seenIds = new Set(store.users.map((u: any) => String(u.id)));
      const seenPhones = new Set(store.users.map((u: any) => normalizePhoneServer(u.phone || '')).filter(Boolean));
      for (const item of fbUsers) {
        const u: Record<string, any> = { ...item.data, id: String(item.data?.id || item.id) };
        const normP = normalizePhoneServer(String(u.phone || ''));
        if (!seenIds.has(u.id) && (!normP || !seenPhones.has(normP))) {
          store.users.push(u);
          seenIds.add(u.id);
          if (normP) seenPhones.add(normP);
        }
      }
    }

    // Demote previous owner phone if any stale ADMIN role remains on 01874467510
    for (const u of store.users) {
      if (u && normalizePhoneServer(u.phone || '') === '01874467510' && u.role === 'ADMIN') {
        u.role = 'USER';
        patchFirestoreDoc('users', String(u.id), u).catch(() => false);
      }
    }

    ensureOwnerUserInMemory();

    // Hydrate up to 500 WinGo historical draws per mode from Firestore
    const wingoModes = ['30s', '1m', '3m', '5m'];
    const fbHistDocs = await Promise.all(
      wingoModes.map((m) => getFirestoreDoc('wingoHistory', m).catch(() => null))
    );
    if (!store.wingoHistory || typeof store.wingoHistory !== 'object') {
      store.wingoHistory = {};
    }
    wingoModes.forEach((m, idx) => {
      const doc = fbHistDocs[idx];
      if (doc && Array.isArray(doc.items) && doc.items.length > 0) {
        const merged = mergeWingoHistoryServer(store.wingoHistory[m] || [], doc.items, 500);
        store.wingoHistory[m] = merged;
      }
    });
  } catch (err) {
    console.error('Firestore boot hydration warning:', err);
  }
}

function mergeWingoHistoryServer(existingList: any[], incomingList: any[], maxItems = 500): any[] {
  const byIssue = new Map<string, any>();
  const ingest = (arr: any[]) => {
    for (const raw of arr || []) {
      const issue = String(raw?.issueNumber ?? raw?.periodNumber ?? raw?.issue ?? '').trim();
      const numVal = Number(raw?.number ?? raw?.num ?? NaN);
      if (!issue || Number.isNaN(numVal)) continue;
      const cleanNum = Math.min(9, Math.max(0, Math.round(numVal)));
      const src = raw?.source === 'api' ? 'api' : raw?.source === 'local' ? 'local' : raw?.source === 'synced' ? 'synced' : undefined;
      const normalized: Record<string, any> = {
        issueNumber: issue,
        periodNumber: issue,
        number: String(cleanNum),
        time: String(raw?.time || raw?.drawTime || raw?.createTime || ''),
        ...(raw?.premium !== undefined ? { premium: String(raw.premium) } : {}),
        ...(src ? { source: src } : {})
      };
      const prev = byIssue.get(issue);
      if (!prev) {
        byIssue.set(issue, normalized);
      } else if (src === 'api' && prev.source !== 'api') {
        byIssue.set(issue, normalized);
      }
    }
  };
  ingest(incomingList);
  ingest(existingList);
  return Array.from(byIssue.values())
    .sort((a, b) => {
      const ia = String(a.issueNumber || '');
      const ib = String(b.issueNumber || '');
      if (ia.length !== ib.length) return ib.length - ia.length;
      return ib.localeCompare(ia);
    })
    .slice(0, maxItems);
}

function ensureDemoUserInMemory() {
  if (!Array.isArray(store.users)) store.users = [];
  const demoPhone = '01711223344';
  const demoPass = 'Demo@777';
  const existing = store.users.find(
    (u: any) =>
      u &&
      (normalizePhoneServer(String(u.phone || '')) === demoPhone ||
        String(u.id || '') === 'demo_default_990077' ||
        String(u.uid || '') === '990077')
  );
  if (existing) {
    existing.isDemo = true;
    existing.isBanned = false;
    existing.isLocked = false;
    existing.gmailVerified = true;
    existing.role = 'USER';
    if (!existing.loginPasswordHash) {
      existing.loginPasswordHash = sha256HexServer(demoPass);
    }
    return;
  }
  const nowMs = Date.now();
  const demoUser: any = {
    id: 'demo_default_990077',
    uid: '990077',
    phone: demoPhone,
    email: 'demo@deshiwin.demo',
    verifiedEmail: 'demo@deshiwin.demo',
    gmailVerified: true,
    gmailVerifiedAt: new Date(nowMs).toISOString(),
    nickname: 'DeshiWin Demo',
    avatar: '',
    balance: 25000,
    safeBalance: 0,
    lockedBalance: 0,
    vipLevel: 2,
    exp: 1500,
    totalDeposited: 5000,
    totalWithdrawn: 0,
    inviteCode: 'DEMO777',
    referredBy: '',
    lastLogin: new Date(nowMs).toLocaleString(),
    isLoggedIn: false,
    loginPasswordHash: sha256HexServer(demoPass),
    turnoverRequired: 0,
    turnoverCompleted: 0,
    isBanned: false,
    isLocked: false,
    role: 'USER',
    isDemo: true,
    isMentor: false,
    createdAt: new Date(nowMs).toISOString(),
    updatedAt: nowMs
  };
  store.users.unshift(demoUser);
  markUsersDirty();
  saveStore(store);
  patchFirestoreDoc('users', String(demoUser.id), demoUser).catch(() => false);
}

async function startServer() {
  ensureOwnerUserInMemory();
  ensureDemoUserInMemory();
  const app = express();
  const PORT = resolveListenPort();

  // Zero-dependency Gzip Compression Middleware for /api JSON/text >= 1KB
  app.use((req, res, next) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!req.path.startsWith('/api/') || !/\bgzip\b/i.test(acceptEnc) || req.path.includes('stream')) {
      return next();
    }
    const origEnd = res.end.bind(res);
    const origWrite = res.write.bind(res);
    const chunks: Buffer[] = [];
    let collecting = true;

    (res as any).write = (chunk: any, encoding?: any, cb?: any) => {
      if (!collecting) return origWrite(chunk, encoding, cb);
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8'));
      }
      if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return true;
    };

    (res as any).end = (chunk?: any, encoding?: any, cb?: any) => {
      if (typeof chunk === 'function') {
        cb = chunk;
        chunk = undefined;
      } else if (typeof encoding === 'function') {
        cb = encoding;
        encoding = undefined;
      }
      if (chunk !== undefined && chunk !== null && collecting) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8'));
      }
      if (!collecting) return origEnd(chunk, encoding, cb);
      collecting = false;
      (res as any).write = origWrite;
      (res as any).end = origEnd;

      const bodyBuf = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
      const ct = String(res.getHeader('Content-Type') || '');
      const alreadyEncoded = Boolean(res.getHeader('Content-Encoding'));
      const isCompressible = !alreadyEncoded && bodyBuf.length >= 1024 && /json|text|javascript|svg|xml/i.test(ct);

      if (!isCompressible || res.statusCode === 304 || res.statusCode === 204) {
        return origEnd(bodyBuf, cb);
      }

      zlib.gzip(bodyBuf, { level: 4 }, (err, gz) => {
        if (err || !gz || gz.length >= bodyBuf.length) {
          return origEnd(bodyBuf, cb);
        }
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.removeHeader('Content-Length');
        return origEnd(gz, cb);
      });
      return res;
    };
    return next();
  });

  app.use(
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      }
    })
  );
  app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d', etag: true }));

  // Bounded Per-IP Sliding-Window Rate Limiter (protects auth & write routes under flood traffic)
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const ratePruneTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }, 60_000);
  ratePruneTimer.unref?.();

  app.use('/api', (req, res, next) => {
    if (req.method !== 'POST') return next();
    if (req.path.startsWith('/ewi-pay/webhook') || req.path.startsWith('/channels/webhook')) return next();
    const clientIp = normalizeIpValue(extractClientIp(req)) || 'unknown';
    const isAuthPath =
      req.path.startsWith('/auth/') ||
      req.path.startsWith('/admin/login') ||
      req.path.startsWith('/admin/verify') ||
      req.path.startsWith('/mentor/login');
    const bucketKey = `${isAuthPath ? 'auth' : 'write'}:${clientIp}`;
    const limitPerMin = isAuthPath ? 35 : 90;
    const now = Date.now();
    let bucket = rateBuckets.get(bucketKey);
    if (!bucket || bucket.resetAt <= now) {
      if (rateBuckets.size >= 50_000) rateBuckets.clear();
      bucket = { count: 0, resetAt: now + 60_000 };
      rateBuckets.set(bucketKey, bucket);
    }
    bucket.count += 1;
    if (bucket.count > limitPerMin) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please slow down and try again in a few seconds.'
      });
    }
    return next();
  });

  // Global IP Ban check on API routes (allows /api/security/* and /api/settings GET so client can render lock screen)
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/security/') || (req.path === '/settings' && req.method === 'GET') || req.path.startsWith('/ewi-pay/webhook') || req.path.startsWith('/channels/webhook')) {
      return next();
    }
    const clientIp = normalizeIpValue(extractClientIp(req));
    const banned: string[] = Array.isArray(store.settings?.bannedIps)
      ? store.settings.bannedIps.map((x: any) => normalizeIpValue(String(x)))
      : [];
    if (clientIp && clientIp !== 'Unknown' && banned.includes(clientIp)) {
      return res.status(403).json({
        success: false,
        bannedIp: true,
        ip: clientIp,
        message: 'Access denied: Your IP address has been restricted by Administrator.'
      });
    }
    return next();
  });

  // =================== GLOBAL API ROUTES ===================

  // 1. Deposits API (Shared across all phones/devices worldwide)
  app.get('/api/deposits', (req, res) => {
    sweepExpiredRequests();
    const userIdFilter = String(req.query.userId || '').trim();
    const phoneFilter = normalizePhoneServer(String(req.query.phone || ''));
    if (userIdFilter || phoneFilter) {
      const matched = (store.deposits || []).filter((d: any) => {
        if (userIdFilter && (d.userId === userIdFilter || d.senderNumber === userIdFilter)) return true;
        if (phoneFilter) {
          const dp = normalizePhoneServer(String(d.userPhone || d.senderNumber || ''));
          if (dp && dp === phoneFilter) return true;
        }
        return false;
      });
      return res.json({ success: true, deposits: matched.slice(0, 150) });
    }
    res.json({ success: true, deposits: (store.deposits || []).slice(0, 800) });
  });

  const completeDepositOnServer = (dep: any, autoCompletedFlag = false): { dep: any; usdtAutoBonus: number; alreadyApproved: boolean; updatedUser?: any } => {
    if (!dep) return { dep, usdtAutoBonus: 0, alreadyApproved: false };
    if (dep.status === 'approved') {
      const matchedExisting = store.users.find(
        (u) => u.id === dep.userId || u.uid === dep.userId || (dep.userPhone && normalizePhoneServer(u.phone || '') === normalizePhoneServer(dep.userPhone))
      );
      return { dep, usdtAutoBonus: Number(dep.usdtBonus || 0), alreadyApproved: true, updatedUser: matchedExisting };
    }
    dep.status = 'approved';
    if (autoCompletedFlag) dep.autoCompleted = true;
    const isUsdtDeposit = String(dep.method || '').toUpperCase() === 'USDT';
    const depAmt = Number(dep.amount || 0);
    const presetBonusTable: Record<number, number> = {
      100: 2,
      500: 50,
      1000: 100,
      2000: 100,
      5000: 500,
      10000: 1000,
      20000: 1000,
      50000: 5000
    };
    const autoDepositBonus =
      depAmt >= 100
        ? presetBonusTable[Math.round(depAmt)] ?? +(depAmt * 0.02).toFixed(2)
        : 0;
    const autoBonusTurnover = +(autoDepositBonus * 10).toFixed(2);
    const usdtAutoBonus = autoDepositBonus;
    if (autoDepositBonus > 0) dep.usdtBonus = autoDepositBonus;
    dep.bonusAmount = autoDepositBonus;
    dep.bonusTurnover = autoBonusTurnover;

    const uIdx = store.users.findIndex(
      (u) => u.id === dep.userId || u.uid === dep.userId || (dep.userPhone && normalizePhoneServer(u.phone || '') === normalizePhoneServer(dep.userPhone))
    );
    let updatedUser: any = undefined;
    if (uIdx >= 0 && depAmt > 0) {
      const targetUser = store.users[uIdx];
      let giftBonusCredit = 0;
      let giftBonusTurnover = 0;
      const pendingCode = String(targetUser.pendingDepositBonusCode || '').trim().toUpperCase();
      if (pendingCode) {
        const codes = Array.isArray(store.settings?.activeGiftCodes) ? store.settings.activeGiftCodes : [];
        const gcIdx = codes.findIndex(
          (c: any) =>
            String(c.code || '').toUpperCase() === pendingCode &&
            c.active !== false &&
            c.rewardType === 'deposit_percent' &&
            Number(c.claimedCount || 0) < Number(c.maxClaims || 1) &&
            (!c.expiresAt || Number(c.expiresAt) === 0 || Date.now() <= Number(c.expiresAt))
        );
        if (gcIdx >= 0) {
          const gc = codes[gcIdx];
          const pct = Number(gc.depositBonusPercent || gc.amount || 200);
          giftBonusCredit = +((depAmt * pct) / 100).toFixed(2);
          giftBonusTurnover = Number(gc.turnoverAmount && Number(gc.turnoverAmount) > 0 ? gc.turnoverAmount : giftBonusCredit);
          const reasonText = String(gc.reason || gc.note || `${pct}% Deposit Bonus`).trim();
          const claimerKey = normalizePhoneServer(targetUser.phone || dep.userPhone || '') || String(targetUser.id || dep.userId);
          const prevBy: string[] = Array.isArray(gc.claimedBy) ? gc.claimedBy : [];
          const prevRecs: any[] = Array.isArray(gc.claimRecords) ? gc.claimRecords : [];
          codes[gcIdx] = {
            ...gc,
            claimedCount: Number(gc.claimedCount || 0) + 1,
            claimedBy: claimerKey && !prevBy.includes(claimerKey) ? [...prevBy, claimerKey] : prevBy,
            claimRecords: [
              {
                userId: targetUser.id || dep.userId,
                uid: targetUser.uid,
                nickname: targetUser.nickname || 'Member',
                contact: targetUser.phone || targetUser.email || dep.userPhone || '',
                amount: giftBonusCredit,
                depositAmount: depAmt,
                reason: reasonText,
                time: new Date().toLocaleString()
              },
              ...prevRecs
            ]
          };
          store.settings.activeGiftCodes = codes;
          targetUser.pendingDepositBonusCode = '';
          targetUser.creditedDepositBonusCodes = [
            ...(Array.isArray(targetUser.creditedDepositBonusCodes) ? targetUser.creditedDepositBonusCodes : []),
            `${gc.code}:${dep.id}`
          ];
          targetUser.lastGiftClaimTime = new Date().toLocaleString();
          targetUser.lastGiftCode = gc.code;
          targetUser.lastGiftAmount = giftBonusCredit;
          targetUser.lastGiftReason = reasonText;
          patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
        }
      }

      targetUser.balance = +(Number(targetUser.balance || 0) + depAmt + autoDepositBonus + giftBonusCredit).toFixed(2);
      targetUser.exp = Number(targetUser.exp || 0) + depAmt;
      targetUser.totalDeposited = +(Number(targetUser.totalDeposited || 0) + depAmt).toFixed(2);
      const depTimeMs = Number(dep.createdAtMs || Date.now());
      if (!targetUser.firstDepositAmount || Number(targetUser.firstDepositAmount) <= 0) {
        targetUser.firstDepositAmount = depAmt;
      }
      if (!targetUser.firstDepositAtMs) {
        targetUser.firstDepositAtMs = depTimeMs;
      }
      targetUser.lastDepositAtMs = Math.max(Number(targetUser.lastDepositAtMs || 0), depTimeMs);
      if (targetUser.isDemo === true) {
        dep.isDemo = true;
      } else {
        targetUser.turnoverRequired = +(Number(targetUser.turnoverRequired || 0) + depAmt + autoBonusTurnover + giftBonusTurnover).toFixed(2);
      }
      targetUser.updatedAt = Date.now();
      updatedUser = targetUser;
      patchFirestoreDoc('users', String(targetUser.id), targetUser).catch(() => false);
    }
    patchFirestoreDoc('deposits', String(dep.id), dep).catch(() => false);
    saveStore(store);
    return { dep, usdtAutoBonus, alreadyApproved: false, updatedUser };
  };

  app.post('/api/deposits', (req, res) => {
    if (store.settings.depositEnabled === false) {
      return res.status(403).json({ success: false, message: 'Deposit system is currently disabled by Administrator' });
    }
    const {
      id: clientId,
      orderId,
      userId,
      userPhone,
      method,
      channel,
      gatewayId,
      gatewayName,
      amount,
      usdAmount,
      senderNumber,
      trxId,
      createdAtMs
    } = req.body || {};
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid deposit amount is required' });
    }

    const nowMs = Number(createdAtMs) || Date.now();
    const depId = String(clientId || orderId || `dep_${nowMs}_${Math.random().toString(36).substring(2, 7)}`).trim();
    const cleanOrder = String(orderId || depId).trim();
    const cleanTrx = String(trxId || cleanOrder).trim().toUpperCase();
    const methodClean = (method || 'bKash') as 'bKash' | 'Nagad' | 'USDT';
    const resolvedChannel = String(gatewayName || channel || methodClean).trim();
    const resolvedSender = String(senderNumber || userPhone || userId || 'Wallet').trim();
    const targetUser = findUserServer(userId, undefined, userPhone || resolvedSender);
    const isDemoUser = Boolean(targetUser?.isDemo);

    const newDep: any = {
      id: depId,
      orderId: cleanOrder,
      ...(gatewayId ? { gatewayId: String(gatewayId) } : {}),
      ...(gatewayName ? { gatewayName: String(gatewayName) } : {}),
      userId: userId || 'guest',
      userPhone: String(userPhone || resolvedSender).trim(),
      method: methodClean,
      channel: resolvedChannel,
      amount: Number(amount),
      ...(usdAmount !== undefined && Number(usdAmount) > 0 ? { usdAmount: Number(usdAmount) } : {}),
      senderNumber: resolvedSender,
      trxId: cleanTrx,
      status: 'pending',
      ...(isDemoUser ? { isDemo: true } : {}),
      createdAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };

    store.deposits = [
      newDep,
      ...(store.deposits || []).filter(
        (d: any) => d.id !== newDep.id && d.orderId !== newDep.orderId && d.trxId !== newDep.trxId
      )
    ];

    let completedRes: { dep: any; usdtAutoBonus: number; alreadyApproved: boolean; updatedUser?: any } | null = null;
    if (isDemoUser) {
      completedRes = completeDepositOnServer(newDep, true);
    } else {
      saveStore(store);
      patchFirestoreDoc('deposits', String(newDep.id), newDep).catch(() => false);
    }

    console.log(`[DEPOSIT SUBMITTED] ৳${amount} via ${methodClean} [${resolvedChannel}] (ORDER: ${cleanOrder}${isDemoUser ? ' • DEMO AUTO' : ''})`);
    res.json({
      success: true,
      autoCompleted: isDemoUser,
      deposit: completedRes?.dep || newDep,
      ...(completedRes?.updatedUser ? { user: completedRes.updatedUser } : {})
    });
  });

  app.post('/api/deposits/approve', (req, res) => {
    const { id } = req.body || {};
    const dep = store.deposits.find((d) => d.id === id || d.orderId === id);
    if (!dep) {
      return res.status(404).json({ success: false, message: 'Deposit not found' });
    }
    const result = completeDepositOnServer(dep, false);
    res.json({
      success: true,
      deposit: result.dep,
      usdtAutoBonus: result.usdtAutoBonus,
      alreadyApproved: result.alreadyApproved
    });
  });

  app.post('/api/deposits/reject', (req, res) => {
    const { id, note, rejectionReason } = req.body || {};
    const dep = store.deposits.find((d) => d.id === id || d.orderId === id);
    if (!dep) {
      return res.status(404).json({ success: false, message: 'Deposit not found' });
    }
    if (dep.status === 'approved') {
      return res.status(400).json({ success: false, message: 'Cannot reject an already completed deposit' });
    }
    const reasonText = String(rejectionReason || note || 'Rejected by Administrator').trim();
    dep.status = 'rejected';
    dep.adminNote = reasonText;
    dep.rejectionReason = reasonText;
    saveStore(store);
    res.json({ success: true, deposit: dep });
  });

  app.post('/api/deposits/update', (req, res) => {
    const { id, status, note, rejectionReason } = req.body || {};
    const dep = store.deposits.find((d) => d.id === id || d.orderId === id);
    if (!dep) {
      return res.status(404).json({ success: false, message: 'Deposit not found' });
    }
    if (status === 'approved') {
      const result = completeDepositOnServer(dep, false);
      return res.json({ success: true, deposit: result.dep, usdtAutoBonus: result.usdtAutoBonus });
    }
    if (status === 'rejected') {
      if (dep.status === 'approved') {
        return res.status(400).json({ success: false, message: 'Cannot reject an already completed deposit' });
      }
      const reasonText = String(rejectionReason || note || 'Rejected by Administrator').trim();
      dep.status = 'rejected';
      dep.adminNote = reasonText;
      dep.rejectionReason = reasonText;
      saveStore(store);
      return res.json({ success: true, deposit: dep });
    }
    if (status === 'processing' || status === 'pending') {
      dep.status = status;
      if (typeof note === 'string' && note.trim()) dep.adminNote = note.trim();
      saveStore(store);
      return res.json({ success: true, deposit: dep });
    }
    res.status(400).json({ success: false, message: 'Invalid deposit status' });
  });

  // 1b. Unique-Link Mobile Wallet Checkout Sessions (Nagad & bKash Send Money)
  const DEFAULT_MANUAL_PAY_NUMBER = '01874467510';
  const PAY_SESSION_TTL_MS = 10 * 60 * 1000;
  const SERVER_DEPOSIT_BONUS_MAP: Record<number, number> = {
    100: 2,
    500: 50,
    1000: 100,
    2000: 100,
    5000: 500,
    10000: 1000,
    20000: 1000,
    50000: 5000
  };
  const computeServerDepositBonus = (amt: number): number => {
    const clean = Math.round(Number(amt) || 0);
    if (clean < 100) return 0;
    if (SERVER_DEPOSIT_BONUS_MAP[clean] !== undefined) return SERVER_DEPOSIT_BONUS_MAP[clean];
    return +(clean * 0.02).toFixed(2);
  };
  const resolveManualPayNumberServer = (method: 'Nagad' | 'bKash', gatewayId?: string): string => {
    const gateways: any[] = Array.isArray(store.settings?.paymentGateways) ? store.settings.paymentGateways : [];
    const targetType = method === 'Nagad' ? 'nagad' : 'bkash';
    const gw =
      (gatewayId ? gateways.find((g: any) => g && g.id === gatewayId) : null) ||
      gateways.find((g: any) => g && g.active && g.type === targetType && String(g.accountNumber || '').trim());
    const gwNum = String(gw?.accountNumber || '').trim();
    if (gwNum) return gwNum;
    const settingNum = String(
      method === 'Nagad' ? store.settings?.nagadNumber || '' : store.settings?.bkashNumber || ''
    ).trim();
    return settingNum || DEFAULT_MANUAL_PAY_NUMBER;
  };
  const sanitizePaySession = (dep: any) => {
    const nowMs = Date.now();
    const createdAtMs = Number(dep.createdAtMs) || nowMs;
    const expiresAtMs = Number(dep.expiresAtMs) || createdAtMs + PAY_SESSION_TTL_MS;
    const trxSubmitted = Boolean(dep.trxSubmitted || (dep.trxId && dep.trxId !== dep.orderId && dep.status !== 'pending'));
    const bAmt = typeof dep.bonusAmount === 'number' ? dep.bonusAmount : computeServerDepositBonus(Number(dep.amount || 0));
    const bTurn = typeof dep.bonusTurnover === 'number' ? dep.bonusTurnover : +(bAmt * 10).toFixed(2);
    return {
      orderId: String(dep.orderId || dep.id),
      method: dep.method === 'bKash' ? 'bKash' : 'Nagad',
      channel: String(dep.channel || dep.method || 'Nagad'),
      amount: Number(dep.amount || 0),
      bonusAmount: bAmt,
      bonusTurnover: bTurn,
      payNumber: String(dep.payNumber || resolveManualPayNumberServer(dep.method === 'bKash' ? 'bKash' : 'Nagad', dep.gatewayId)),
      status: (dep.status || 'pending') as 'pending' | 'processing' | 'approved' | 'rejected',
      trxSubmitted,
      ...(trxSubmitted && dep.trxId ? { trxId: String(dep.trxId) } : {}),
      ...(dep.rejectionReason ? { rejectionReason: String(dep.rejectionReason) } : {}),
      checkoutUrl: `#/pay/${encodeURIComponent(String(dep.orderId || dep.id))}`,
      createdAtMs,
      expiresAtMs,
      expired: !trxSubmitted && dep.status === 'pending' && nowMs > expiresAtMs
    };
  };

  app.post('/api/pay-session/create', (req, res) => {
    try {
      if (store.settings.depositEnabled === false) {
        return res.status(403).json({ success: false, message: 'Deposit system is currently paused by Administrator' });
      }
      const { amount, method, gatewayId, channel, userId, uid, userPhone } = req.body || {};
      const numAmt = Number(amount);
      if (!Number.isFinite(numAmt) || numAmt < 100 || numAmt > 100000) {
        return res.status(400).json({ success: false, message: 'Deposit amount must be between ৳100 and ৳100,000' });
      }
      const methodClean: 'Nagad' | 'bKash' = String(method || '').toLowerCase() === 'bkash' ? 'bKash' : 'Nagad';
      const cleanAmt = +numAmt.toFixed(2);
      const nowMs = Date.now();
      const dateStamp = new Date(nowMs).toISOString().slice(2, 10).replace(/-/g, '');
      const uniqueSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
      const orderId = `DW${dateStamp}${uniqueSuffix}`;
      const payNumber = resolveManualPayNumberServer(methodClean, gatewayId ? String(gatewayId) : undefined);
      const bonusAmount = computeServerDepositBonus(cleanAmt);
      const bonusTurnover = +(bonusAmount * 10).toFixed(2);
      const resolvedChannel = String(channel || `${methodClean} Send Money`).trim();
      const targetUser = findUserServer(userId, uid, userPhone);
      const isDemoUser = Boolean(targetUser?.isDemo);

      const newDep: any = {
        id: orderId,
        orderId,
        sessionId: orderId,
        ...(gatewayId ? { gatewayId: String(gatewayId) } : {}),
        userId: String(userId || targetUser?.id || 'guest'),
        userPhone: String(userPhone || targetUser?.phone || uid || 'Wallet').trim(),
        method: methodClean,
        channel: resolvedChannel,
        amount: cleanAmt,
        bonusAmount,
        bonusTurnover,
        payNumber,
        senderNumber: String(userPhone || targetUser?.phone || uid || 'Wallet').trim(),
        trxId: '',
        trxSubmitted: false,
        status: 'pending',
        checkoutUrl: `#/pay/${orderId}`,
        expiresAtMs: nowMs + PAY_SESSION_TTL_MS,
        ...(isDemoUser ? { isDemo: true } : {}),
        createdAtMs: nowMs,
        time: new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19)
      };

      store.deposits = [
        newDep,
        ...(store.deposits || []).filter((d: any) => d.id !== newDep.id && d.orderId !== newDep.orderId)
      ];
      saveStore(store);
      patchFirestoreDoc('deposits', String(newDep.id), newDep).catch(() => false);

      return res.json({
        success: true,
        orderId,
        checkoutUrl: `#/pay/${orderId}`,
        session: sanitizePaySession(newDep),
        deposit: newDep
      });
    } catch (err: any) {
      console.error('[pay-session/create] error:', err?.message || err);
      return res.status(500).json({
        success: false,
        message: 'Unable to create payment session. Please try again.'
      });
    }
  });

  app.get('/api/pay-session/:orderId', (req, res) => {
    const rawId = String(req.params.orderId || '').trim();
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(rawId)) {
      return res.status(400).json({ success: false, message: 'Invalid payment order ID' });
    }
    const dep = (store.deposits || []).find(
      (d: any) => d && (d.orderId === rawId || d.id === rawId || d.sessionId === rawId)
    );
    if (!dep) {
      return res.status(404).json({ success: false, message: 'Payment link not found or expired' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, session: sanitizePaySession(dep) });
  });

  app.post('/api/pay-session/:orderId/submit-trx', (req, res) => {
    const rawId = String(req.params.orderId || '').trim();
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(rawId)) {
      return res.status(400).json({ success: false, message: 'Invalid payment order ID' });
    }
    const cleanTrx = String(req.body?.trxId || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (cleanTrx.length < 6 || cleanTrx.length > 32) {
      return res.status(400).json({ success: false, message: 'Enter a valid Transaction ID (6-32 characters)' });
    }

    const dep = (store.deposits || []).find(
      (d: any) => d && (d.orderId === rawId || d.id === rawId || d.sessionId === rawId)
    );
    if (!dep) {
      return res.status(404).json({ success: false, message: 'Payment order not found' });
    }
    if (dep.status === 'approved') {
      return res.json({ success: true, alreadyApproved: true, session: sanitizePaySession(dep), deposit: dep });
    }
    if (dep.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'This payment order was already declined' });
    }
    const nowMs = Date.now();
    const expiresAtMs = Number(dep.expiresAtMs || Number(dep.createdAtMs || nowMs) + PAY_SESSION_TTL_MS);
    if (!dep.trxSubmitted && nowMs > expiresAtMs) {
      return res.status(400).json({ success: false, message: 'Payment session expired. Please create a new order.' });
    }

    const duplicate = (store.deposits || []).find(
      (d: any) =>
        d &&
        d.id !== dep.id &&
        d.orderId !== dep.orderId &&
        String(d.trxId || '').trim().toUpperCase() === cleanTrx &&
        (d.status === 'approved' || d.status === 'processing')
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'This Transaction ID has already been submitted. Please check your TrxID.'
      });
    }

    dep.trxId = cleanTrx;
    dep.trxSubmitted = true;
    dep.submittedAtMs = nowMs;
    dep.status = 'processing';

    let autoCompleted = false;
    if (dep.isDemo) {
      completeDepositOnServer(dep, true);
      autoCompleted = true;
    } else {
      saveStore(store);
      patchFirestoreDoc('deposits', String(dep.id), dep).catch(() => false);
    }

    console.log(`[PAY SESSION TRX] Order ${dep.orderId} (${dep.method} ৳${dep.amount}) TrxID=${cleanTrx}${autoCompleted ? ' • DEMO AUTO' : ''}`);
    return res.json({
      success: true,
      autoCompleted,
      session: sanitizePaySession(dep),
      deposit: dep
    });
  });

  // 2. Users & Strict Auth API (Centrally maintained, O(1) indexed lookup)
  app.get('/api/users', (req, res) => {
    const sanitizeOut = (u: any) => {
      if (!u || typeof u !== 'object') return u;
      const { loginPasswordHash: _lph, ...safe } = u;
      return safe;
    };
    const userIdFilter = String(req.query.userId || '').trim();
    const uidFilter = String(req.query.uid || '').trim();
    const phoneFilter = normalizePhoneServer(String(req.query.phone || ''));
    if (userIdFilter || uidFilter || phoneFilter) {
      const matched = findUserServer(userIdFilter, uidFilter, phoneFilter);
      return res.json({ success: true, users: matched ? [sanitizeOut(matched)] : [] });
    }
    const isAdmin = isAuthorizedAdminRequest(req, store.settings);
    const maxRows = isAdmin ? 2000 : 250;
    res.json({ success: true, users: (store.users || []).slice(0, maxRows).map(sanitizeOut) });
  });

  function updateUserIpAndVisitTelemetry(
    target: any,
    clientIp: string,
    intel: IpIntelResult,
    opts?: { deviceName?: string; recordVisit?: boolean }
  ) {
    const nowMs = Date.now();
    const tzOffset =
      typeof store.settings?.timezoneOffsetMinutes === 'number' ? store.settings.timezoneOffsetMinutes : 360;
    const todayStr = getLocalDateStrServer(tzOffset);
    const cleanIp = normalizeIpValue(String(clientIp || '').trim());
    const hasUsableIp = Boolean(cleanIp && cleanIp !== 'Unknown' && cleanIp !== '0.0.0.0' && cleanIp !== 'localhost');
    const hasPublicIp = Boolean(hasUsableIp && !isPrivateOrLoopbackIp(cleanIp));

    if (hasPublicIp) {
      if (!target.registeredIp || target.registeredIp === 'Unknown' || isPrivateOrLoopbackIp(String(target.registeredIp))) {
        target.registeredIp = cleanIp;
      }
      target.lastIp = cleanIp;
      const prevHist = Array.isArray(target.ipHistory) ? target.ipHistory : [];
      const mergedHist = [cleanIp, ...prevHist.filter((x: string) => x && x !== cleanIp && x !== 'Unknown' && !isPrivateOrLoopbackIp(x))];
      if (target.registeredIp && !isPrivateOrLoopbackIp(target.registeredIp) && !mergedHist.includes(target.registeredIp)) {
        mergedHist.push(target.registeredIp);
      }
      target.ipHistory = mergedHist.slice(0, 25);
    } else if (hasUsableIp) {
      if (!target.registeredIp || target.registeredIp === 'Unknown') {
        target.registeredIp = cleanIp;
      }
      if (!target.lastIp || target.lastIp === 'Unknown' || isPrivateOrLoopbackIp(String(target.lastIp))) {
        target.lastIp = cleanIp;
      }
      const prevHist = Array.isArray(target.ipHistory) ? target.ipHistory : [];
      const mergedHist = [cleanIp, ...prevHist.filter((x: string) => x && x !== cleanIp && x !== 'Unknown')];
      target.ipHistory = Array.from(new Set(mergedHist)).slice(0, 25);
    } else if (!target.lastIp) {
      target.lastIp = 'Unknown';
    }

    if (opts?.deviceName) target.deviceName = opts.deviceName;
    if (hasPublicIp) {
      target.isVpn = Boolean(intel.isVpn);
    } else {
      target.isVpn = Boolean(intel.isVpn || target.isVpn);
    }
    if (target.isVpn && intel.vpnReason) {
      target.vpnReason = intel.vpnReason;
    } else if (!target.isVpn) {
      delete target.vpnReason;
    }
    if (intel.country && intel.country !== 'Local/Private') target.ipCountry = intel.country;
    else if (!target.ipCountry && intel.country) target.ipCountry = intel.country;
    if (intel.isp && intel.isp !== 'Local Network') target.ipIsp = intel.isp;
    else if (!target.ipIsp && intel.isp) target.ipIsp = intel.isp;

    if (opts?.recordVisit) {
      const prevCounts = target.dailyLoginCounts && typeof target.dailyLoginCounts === 'object' ? target.dailyLoginCounts : {};
      const nextCounts = { ...prevCounts, [todayStr]: (Number(prevCounts[todayStr]) || 0) + 1 };
      const keys = Object.keys(nextCounts).sort();
      if (keys.length > 45) {
        keys.slice(0, keys.length - 45).forEach((k) => delete nextCounts[k]);
      }
      target.dailyLoginCounts = nextCounts;
      target.lastLoginAtMs = nowMs;
      target.lastLogin = new Date(nowMs + tzOffset * 60000).toISOString().replace('T', ' ').slice(0, 19);
      const entry = {
        ip: hasPublicIp ? cleanIp : target.lastIp || 'Unknown',
        ...(target.deviceName ? { deviceName: target.deviceName } : {}),
        isVpn: Boolean(target.isVpn),
        ...(target.ipCountry ? { country: target.ipCountry } : {}),
        ...(target.ipIsp ? { isp: target.ipIsp } : {}),
        time: target.lastLogin,
        timestamp: nowMs
      };
      const prevLogins = Array.isArray(target.loginHistory) ? target.loginHistory : [];
      target.loginHistory = [entry, ...prevLogins].slice(0, 40);
    }

    target.updatedAt = Math.max(nowMs, Number(target.updatedAt || 0));
  }

  function evaluateConcurrentSessionLock(
    target: any,
    rawSessionId?: string,
    opts?: { isPlay?: boolean; deviceName?: string; gameName?: string }
  ): { locked: boolean; newlyLocked: boolean; lockReason?: string } {
    if (!target) return { locked: false, newlyLocked: false };
    const normPhone = normalizePhoneServer(target.phone || '');
    if (target.isDemo || normPhone === '0199' || String(target.role || '').toUpperCase() === 'ADMIN') {
      return { locked: false, newlyLocked: false };
    }
    if (target.isLocked) {
      return {
        locked: true,
        newlyLocked: false,
        lockReason: target.lockReason || 'Account locked: Simultaneous login/play detected on 2 mobile devices.'
      };
    }

    const clientSid = String(rawSessionId || '').trim().slice(0, 80);
    if (!clientSid) return { locked: false, newlyLocked: false };

    const now = Date.now();
    const prevSid = String(target.activeSessionId || '').trim();
    const prevSeenAt = Number(target.activeSessionSeenAtMs || 0);
    const prevPlayAt = Number(target.activeSessionPlayAtMs || 0);

    const isDifferentDevice = Boolean(prevSid && prevSid !== clientSid);
    const isPrevPlayingRecently = prevPlayAt > 0 && now - prevPlayAt < 10 * 60 * 1000;
    const isPrevLoggedRecently = prevSeenAt > 0 && now - prevSeenAt < 3 * 60 * 1000;
    const isConcurrentWhilePlaying =
      Boolean(opts?.isPlay) && prevSeenAt > 0 && now - prevSeenAt < 10 * 60 * 1000;

    if (isDifferentDevice && (isPrevPlayingRecently || isConcurrentWhilePlaying || isPrevLoggedRecently)) {
      const reason = `Security Lock: Logged in / playing from 2 mobile devices at the same time (${target.activeSessionDevice || 'Device 1'} & ${opts?.deviceName || target.deviceName || 'Device 2'}).`;
      target.isLocked = true;
      target.lockReason = reason;
      target.lockedAt = new Date(now).toISOString();
      target.lockedAtMs = now;
      target.updatedAt = now;
      saveStore(store);
      patchFirestoreDoc('users', String(target.id), target).catch(() => false);
      return { locked: true, newlyLocked: true, lockReason: reason };
    }

    target.activeSessionId = clientSid;
    target.activeSessionSeenAtMs = now;
    if (opts?.deviceName) target.activeSessionDevice = opts.deviceName;
    if (opts?.isPlay) {
      target.activeSessionPlayAtMs = now;
      if (opts?.gameName) target.activeSessionGame = String(opts.gameName).slice(0, 40);
    }
    return { locked: false, newlyLocked: false };
  }

  app.post('/api/auth/register', async (req, res) => {
    if (store.settings.registrationEnabled === false) {
      return res.status(403).json({ success: false, message: 'New user registration is currently disabled by Administrator' });
    }
    const { user: clientUser, clientTimezone, clientUtcOffset, clientPublicIp, clientIpIntel, deviceName } = req.body;
    if (!clientUser) {
      return res.status(400).json({ success: false, message: 'User payload required' });
    }
    const rawPass = String(clientUser.loginPassword || '');
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(rawPass)) {
      return res.status(400).json({
        success: false,
        message: 'The password must be at least 8 digits and must contain letters + numbers'
      });
    }
    const normPhone = normalizePhoneServer(clientUser.phone || '');
    const normEmail = (clientUser.email || '').trim().toLowerCase();

    if (!normEmail && !isValidBdPhoneServer(normPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid mobile number starting with 1.'
      });
    }

    const duplicate = store.users.find((u) => {
      const uPhone = normalizePhoneServer(u.phone || '');
      const uEmail = (u.email || '').trim().toLowerCase();
      return (normPhone && uPhone === normPhone) || (normEmail && uEmail === normEmail);
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'This phone number already has an account! Only 1 account per number is allowed.'
      });
    }

    const rawInvite = String(clientUser.referredBy || '').trim();
    if (!rawInvite) {
      return res.status(400).json({
        success: false,
        message: 'Refer Code is not Valid'
      });
    }
    let matchedReferrer: any = store.users.find(
      (u) =>
        String(u.inviteCode || '').trim().toUpperCase() === rawInvite.toUpperCase() ||
        String(u.uid || '').trim().toUpperCase() === rawInvite.toUpperCase()
    );
    if (!matchedReferrer) {
      try {
        const cleanCode = rawInvite.trim();
        const upperCode = cleanCode.toUpperCase();
        const codeCandidates = Array.from(new Set([cleanCode, upperCode]));
        for (const c of codeCandidates) {
          const byInvite = await runFirestoreQuery({
            from: [{ collectionId: 'users' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'inviteCode' },
                op: 'EQUAL',
                value: { stringValue: c }
              }
            },
            limit: 1
          }).catch(() => []);
          if (byInvite[0]?.data) {
            matchedReferrer = { ...byInvite[0].data, id: String(byInvite[0].data.id || byInvite[0].id) };
            break;
          }
          const byUid = await runFirestoreQuery({
            from: [{ collectionId: 'users' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'uid' },
                op: 'EQUAL',
                value: { stringValue: c }
              }
            },
            limit: 1
          }).catch(() => []);
          if (byUid[0]?.data) {
            matchedReferrer = { ...byUid[0].data, id: String(byUid[0].data.id || byUid[0].id) };
            break;
          }
        }
        if (!matchedReferrer) {
          const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
          const foundDoc = fbUsers.find(({ data: u }) =>
            u &&
            (String(u.inviteCode || '').trim().toUpperCase() === upperCode ||
              String(u.uid || '').trim().toUpperCase() === upperCode)
          );
          if (foundDoc?.data) matchedReferrer = { ...foundDoc.data, id: String(foundDoc.data.id || foundDoc.id) };
        }
      } catch {}
    }
    if (!matchedReferrer) {
      return res.status(400).json({
        success: false,
        message: 'Refer Code is not Valid'
      });
    }

    const clientIp = resolveBestClientIp(req, clientPublicIp || clientIpIntel?.publicIp);
    const intel = await inspectIpIntelligence(clientIp, clientTimezone, req.headers, clientUtcOffset, clientIpIntel);
    const resolvedDevice =
      String(deviceName || clientUser.deviceName || '').trim() ||
      parseDeviceNameNode(String(req.headers['user-agent'] || ''));

    const sanitized: any = {
      ...clientUser,
      role: normPhone === '0199' ? 'ADMIN' : 'USER',
      phone: normPhone || clientUser.phone,
      email: normEmail || clientUser.email,
      referredBy: matchedReferrer ? (matchedReferrer.inviteCode || rawInvite.toUpperCase()) : '',
      balance: 0,
      safeBalance: 0,
      lockedBalance: 0,
      totalDeposited: 0,
      turnoverRequired: 0,
      turnoverCompleted: 0,
      minesRoundSeq: 0,
      createdAt: clientUser.createdAt || new Date().toISOString()
    };
    updateUserIpAndVisitTelemetry(sanitized, clientIp, intel, {
      deviceName: resolvedDevice,
      recordVisit: true
    });
    store.users.push(sanitized);

    if (matchedReferrer) {
      const refEntry = {
        id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        referrerCode: matchedReferrer.inviteCode || matchedReferrer.uid,
        phone: sanitized.phone || sanitized.email || '',
        uid: sanitized.uid || sanitized.id,
        nickname: sanitized.nickname || 'Member',
        registrationDate: new Date().toISOString().slice(0, 10),
        commission: 0,
        depositAmount: 0,
        level: 1,
        status: 'active'
      };
      store.referrals = [refEntry, ...(store.referrals || [])];
    }

    saveStore(store);
    patchFirestoreDoc('users', String(sanitized.id), sanitized).catch(() => false);
    res.json({ success: true, user: sanitized, intel });
  });

  app.post('/api/auth/login', async (req, res) => {
    const {
      identifier,
      password,
      clientTimezone,
      clientUtcOffset,
      clientPublicIp,
      clientIpIntel,
      deviceName,
      deviceSessionId
    } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Phone/email and password are required' });
    }
    const trimmed = String(identifier).trim();
    const normInput = trimmed.includes('@') ? trimmed.toLowerCase() : normalizePhoneServer(trimmed);

    const matchUserPred = (u: any) => {
      const uPhone = normalizePhoneServer(u.phone || '');
      const uEmail = (u.email || '').trim().toLowerCase();
      return (normInput && (uPhone === normInput || uEmail === normInput)) || u.uid === trimmed;
    };

    let existing = store.users.find(matchUserPred);
    if (!existing) {
      const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
      for (const item of fbUsers) {
        const candidate = { ...item.data, id: String(item.data?.id || item.id) };
        if (!store.users.some((u: any) => u.id === candidate.id)) {
          store.users.push(candidate);
        }
      }
      existing = store.users.find(matchUserPred);
    }

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Account not found! Only registered IDs can log in. Please register first.'
      });
    }

    if (existing.isBanned) {
      return res.status(403).json({
        success: false,
        banned: true,
        banReason: existing.banReason || 'Restricted by Administrator',
        message: 'This account has been banned. Please contact Customer Care.'
      });
    }

    const passStr = String(password);
    const hasPlainMatch = existing.loginPassword ? existing.loginPassword === passStr : false;
    const hasHashMatch = existing.loginPasswordHash ? sha256HexServer(passStr) === existing.loginPasswordHash : false;
    if ((existing.loginPassword && !hasPlainMatch) || (!existing.loginPassword && existing.loginPasswordHash && !hasHashMatch)) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect login password! Please try again.'
      });
    }

    const clientIp = resolveBestClientIp(req, clientPublicIp || clientIpIntel?.publicIp);
    const intel = await inspectIpIntelligence(clientIp, clientTimezone, req.headers, clientUtcOffset, clientIpIntel);
    const resolvedDevice =
      String(deviceName || '').trim() ||
      parseDeviceNameNode(String(req.headers['user-agent'] || '')) ||
      existing.deviceName;
    const existingNormPhone = normalizePhoneServer(existing.phone || '');
    existing.role = existingNormPhone === '0199' ? 'ADMIN' : (existing.role === 'ADMIN' ? 'USER' : existing.role || 'USER');
    updateUserIpAndVisitTelemetry(existing, clientIp, intel, {
      deviceName: resolvedDevice,
      recordVisit: true
    });

    const lockCheck = evaluateConcurrentSessionLock(existing, deviceSessionId, {
      isPlay: false,
      deviceName: resolvedDevice
    });
    if (lockCheck.locked) {
      const { loginPasswordHash: _lphLocked, ...safeLocked } = existing;
      return res.status(423).json({
        success: false,
        locked: true,
        lockReason: lockCheck.lockReason,
        user: safeLocked,
        message: 'Account locked due to dual-mobile login while active. Please contact Admin.'
      });
    }

    saveStore(store);
    patchFirestoreDoc('users', String(existing.id), existing).catch(() => false);

    const { loginPasswordHash: _lph, ...safeExisting } = existing;
    res.json({ success: true, user: safeExisting, intel });
  });

  const ipFirestoreSyncAt = new Map<string, number>();

  app.post('/api/users/ip-ping', async (req, res) => {
    const {
      userId,
      uid,
      phone,
      clientTimezone,
      clientUtcOffset,
      clientPublicIp,
      clientIpIntel,
      deviceName,
      sessionVisit,
      deviceSessionId,
      isPlaying,
      activeGame
    } = req.body || {};
    const clientIp = resolveBestClientIp(req, clientPublicIp || clientIpIntel?.publicIp);
    const intel = await inspectIpIntelligence(clientIp, clientTimezone, req.headers, clientUtcOffset, clientIpIntel);
    const target = findUserServer(userId, uid, phone);
    let updatedUser: any = null;
    if (target) {
      const prevIp = target.lastIp;
      const prevDev = target.deviceName;
      const prevVpn = Boolean(target.isVpn);
      const prevCountry = target.ipCountry;
      const resolvedDevice =
        String(deviceName || '').trim() ||
        parseDeviceNameNode(String(req.headers['user-agent'] || '')) ||
        target.deviceName;
      const lockCheck = evaluateConcurrentSessionLock(target, deviceSessionId, {
        isPlay: Boolean(isPlaying),
        deviceName: resolvedDevice,
        gameName: activeGame
      });
      const telemetryChanged =
        lockCheck.newlyLocked ||
        Boolean(sessionVisit) ||
        (clientIp !== 'Unknown' && prevIp !== clientIp) ||
        resolvedDevice !== prevDev ||
        Boolean(intel.isVpn) !== prevVpn ||
        (intel.country && intel.country !== 'Local/Private' && intel.country !== prevCountry);

      if (telemetryChanged) {
        updateUserIpAndVisitTelemetry(target, clientIp, intel, {
          deviceName: resolvedDevice,
          recordVisit: Boolean(sessionVisit)
        });
        saveStore(store);
        const targetId = String(target.id);
        const now = Date.now();
        const lastSync = ipFirestoreSyncAt.get(targetId) || 0;
        if (lockCheck.newlyLocked || sessionVisit || now - lastSync >= 180_000) {
          if (ipFirestoreSyncAt.size > 50_000) ipFirestoreSyncAt.clear();
          ipFirestoreSyncAt.set(targetId, now);
          patchFirestoreDoc('users', targetId, target).catch(() => false);
        }
      }
      const { loginPasswordHash: _lph, ...safeTarget } = target;
      updatedUser = safeTarget;
      if (lockCheck.locked) {
        return res.json({
          success: true,
          locked: true,
          lockReason: lockCheck.lockReason,
          intel,
          user: updatedUser
        });
      }
    }
    res.json({ success: true, intel, user: updatedUser });
  });

  app.post('/api/security/session-check', async (req, res) => {
    const { userId, uid, phone, deviceSessionId, isPlaying, activeGame, deviceName } = req.body || {};
    let target = findUserServer(userId, uid, phone);
    if (!target && userId) {
      const fbDoc = await getFirestoreDoc('users', String(userId)).catch(() => null);
      if (fbDoc) {
        target = { ...fbDoc, id: String(fbDoc.id || userId) };
        store.users.push(target);
      }
    }
    if (!target) {
      return res.json({ success: true, locked: false });
    }
    const resolvedDevice =
      String(deviceName || '').trim() ||
      parseDeviceNameNode(String(req.headers['user-agent'] || '')) ||
      target.deviceName;
    const lockCheck = evaluateConcurrentSessionLock(target, deviceSessionId, {
      isPlay: Boolean(isPlaying),
      deviceName: resolvedDevice,
      gameName: activeGame
    });
    saveStore(store);
    const { loginPasswordHash: _lph, ...safeTarget } = target;
    if (lockCheck.locked) {
      return res.status(423).json({
        success: false,
        locked: true,
        lockReason: lockCheck.lockReason,
        user: safeTarget,
        message: lockCheck.lockReason || 'Account locked due to dual-mobile session.'
      });
    }
    res.json({ success: true, locked: false, user: safeTarget });
  });

  app.post('/api/users/toggle-lock', async (req, res) => {
    const { userId, userPhone, fallbackUser, isLocked, reason } = req.body || {};
    const targetKey = String(userId || fallbackUser?.id || '').trim();
    const normPhone = normalizePhoneServer(String(userPhone || fallbackUser?.phone || ''));
    let target =
      findUserServer(targetKey, targetKey, normPhone) ||
      (fallbackUser ? { ...fallbackUser, id: String(fallbackUser.id || targetKey) } : null);
    if (!target && targetKey) {
      const fbDoc = await getFirestoreDoc('users', targetKey).catch(() => null);
      if (fbDoc) {
        target = { ...fbDoc, id: String(fbDoc.id || targetKey) };
        store.users.push(target);
      }
    }
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const nowMs = Date.now();
    const nextLocked = isLocked !== undefined ? Boolean(isLocked) : !Boolean(target.isLocked);
    const nextReason = nextLocked
      ? String(reason || '').trim() || 'Account locked by Administrator (Multi-Device Policy)'
      : '';
    target.isLocked = nextLocked;
    target.lockReason = nextReason;
    target.lockedAt = nextLocked ? new Date(nowMs).toISOString() : '';
    target.lockedAtMs = nextLocked ? nowMs : 0;
    if (!nextLocked) {
      target.activeSessionId = '';
      target.activeSessionSeenAtMs = 0;
      target.activeSessionPlayAtMs = 0;
      target.activeSessionGame = '';
    }
    target.updatedAt = nowMs;
    saveStore(store);
    await patchFirestoreDoc('users', String(target.id), target).catch(() => false);
    const { loginPasswordHash: _lph, ...safeTarget } = target;
    res.json({ success: true, isLocked: nextLocked, user: safeTarget });
  });

  app.get('/api/security/ip-report', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    try {
      const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
      if (fbUsers.length > 0) {
        const localById = new Map((store.users || []).map((u: any) => [String(u.id), u]));
        for (const item of fbUsers) {
          const remoteU: any = { ...item.data, id: String(item.data?.id || item.id) };
          const existing = localById.get(remoteU.id);
          if (!existing) {
            store.users.push(remoteU);
          } else {
            const remoteReg = String(remoteU.registeredIp || '').trim();
            const remoteLast = String(remoteU.lastIp || '').trim();
            if ((!existing.lastIp || existing.lastIp === 'Unknown') && remoteLast && remoteLast !== 'Unknown') {
              existing.lastIp = remoteLast;
            }
            if ((!existing.registeredIp || existing.registeredIp === 'Unknown') && remoteReg && remoteReg !== 'Unknown') {
              existing.registeredIp = remoteReg;
            }
            if (Array.isArray(remoteU.ipHistory) && remoteU.ipHistory.length > 0) {
              existing.ipHistory = Array.from(new Set([...(existing.ipHistory || []), ...remoteU.ipHistory])).slice(0, 25);
            }
          }
        }
      }
    } catch {}

    const ipBuckets = new Map<string, any[]>();
    const vpnUsers: any[] = [];
    const realUsers = (store.users || []).filter((u: any) => u && !u.isDemo);

    for (const u of realUsers) {
      const primaryIp = normalizeIpValue(String(u.lastIp || u.registeredIp || '').trim());
      const regIp = normalizeIpValue(String(u.registeredIp || '').trim());
      const histIps = Array.isArray(u.ipHistory) ? u.ipHistory.map((x: any) => normalizeIpValue(String(x || ''))) : [];
      const userSummary = {
        id: u.id,
        uid: u.uid,
        nickname: u.nickname || 'Member',
        phone: u.phone || u.email || '',
        balance: Number(u.balance) || 0,
        registeredIp: regIp || primaryIp || 'Unknown',
        lastIp: primaryIp || 'Unknown',
        ipHistory: histIps,
        deviceName: u.deviceName || '',
        isVpn: Boolean(u.isVpn),
        vpnReason: u.vpnReason || '',
        ipCountry: u.ipCountry || '',
        ipIsp: u.ipIsp || '',
        isBanned: Boolean(u.isBanned),
        lastLogin: u.lastLogin || ''
      };

      if (userSummary.isVpn) {
        vpnUsers.push(userSummary);
      }

      const publicIps = new Set<string>();
      const allUsableIps = new Set<string>();
      [primaryIp, regIp, ...histIps].forEach((rawIp) => {
        const clean = normalizeIpValue(String(rawIp || '').trim());
        if (!clean || clean === 'Unknown' || clean === '0.0.0.0' || clean === 'localhost') return;
        allUsableIps.add(clean);
        if (!isPrivateOrLoopbackIp(clean)) {
          publicIps.add(clean);
        }
      });
      const ipsToTrack = publicIps.size > 0 ? publicIps : allUsableIps;
      ipsToTrack.forEach((ipAddr) => {
        const list = ipBuckets.get(ipAddr) || [];
        if (!list.some((x) => x.id === userSummary.id)) {
          list.push(userSummary);
          ipBuckets.set(ipAddr, list);
        }
      });
    }

    const multiIpGroups = Array.from(ipBuckets.entries())
      .filter(([, usersList]) => usersList.length >= 2)
      .map(([ip, usersList]) => ({
        ip,
        count: usersList.length,
        hasVpn: usersList.some((x) => x.isVpn),
        country: usersList.find((x) => x.ipCountry)?.ipCountry || '',
        isp: usersList.find((x) => x.ipIsp)?.ipIsp || '',
        users: usersList
      }))
      .sort((a, b) => b.count - a.count);

    res.json({
      success: true,
      multiIpGroups,
      vpnUsers,
      totalTrackedUsers: realUsers.length
    });
  });

  const getSyncedMentorSettingsDoc = async (): Promise<Record<string, any>> => {
    const fbDoc = await getFirestoreDoc('appConfig', 'settings').catch(() => null);
    if (fbDoc && typeof fbDoc === 'object') {
      const fbTs = Number(fbDoc.updatedAt || 0);
      const localTs = Number(store.settings?.updatedAt || 0);
      const preferRemote = fbTs >= localTs;
      const merged = preferRemote
        ? { ...store.settings, ...fbDoc }
        : { ...fbDoc, ...store.settings };
      if (preferRemote) {
        store.settings = { ...store.settings, ...merged };
      }
      return merged;
    }
    return store.settings || {};
  };

  app.get('/api/security/status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = normalizeIpValue(resolveEffectiveSecurityIp(req, req.query?.ipv4 || req.headers['x-client-ipv4'])) || 'Unknown';
    const deviceName = parseDeviceNameNode(String(req.headers['user-agent'] || ''));
    const settingsDoc = await getSyncedMentorSettingsDoc();
    const banned: string[] = Array.isArray(settingsDoc?.bannedIps)
      ? settingsDoc.bannedIps.map((x: any) => normalizeIpValue(String(x)))
      : [];
    const mentorBlocked = Array.isArray(settingsDoc?.mentorBlockedIps) ? settingsDoc.mentorBlockedIps : [];
    res.json({
      success: true,
      ip: clientIp,
      deviceName,
      isAdminIpAllowed: false,
      isBannedIp: clientIp !== 'Unknown' && banned.includes(clientIp),
      isMentorBlocked: false
    });
  });

  app.post('/api/security/ban-ip', (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const targetIp = normalizeIpValue(String(req.body?.ip || ''));
    const unban = Boolean(req.body?.unban) || req.body?.action === 'unban';
    if (!targetIp || targetIp === 'Unknown') {
      return res.status(400).json({ success: false, message: 'Valid IP required' });
    }
    const prev: string[] = Array.isArray(store.settings?.bannedIps)
      ? store.settings.bannedIps.map((x: any) => normalizeIpValue(String(x))).filter(Boolean)
      : [];
    const nextBanned = unban ? prev.filter((x) => x !== targetIp) : Array.from(new Set([...prev, targetIp]));
    store.settings.bannedIps = nextBanned;
    store.settings.updatedAt = Date.now();
    saveStore(store);
    patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
    res.json({ success: true, bannedIps: nextBanned });
  });

  app.post('/api/users/sync', (req, res) => {
    const clientUser = req.body?.user;
    const reqPubIp = resolveBestClientIp(req, req.body?.clientPublicIp || clientUser?.lastIp);
    const reqCleanPub = isValidPublicIpString(reqPubIp);
    if (clientUser && (clientUser.phone || clientUser.email || clientUser.id)) {
      const normPhone = normalizePhoneServer(clientUser.phone || '');
      const idx = store.users.findIndex(
        (u) =>
          u.id === clientUser.id ||
          (clientUser.uid && u.uid === clientUser.uid) ||
          (normPhone && normalizePhoneServer(u.phone || '') === normPhone)
      );
      if (idx >= 0) {
        const existing = store.users[idx];
        const existingTs = Number(existing.updatedAt || 0);
        const clientTs = Number(clientUser.updatedAt || 0);
        if (existingTs > 0 && clientTs > 0 && clientTs < existingTs) {
          return res.json({ success: true, user: existing, ignoredStale: true });
        }
        const preservedAvatar = clientUser.avatar || existing.avatar || '';
        const mergedTs = Math.max(existingTs, clientTs || Date.now());
        const authoritativeLocked =
          existing.lockedBalance !== undefined
            ? Math.max(0, Number(existing.lockedBalance) || 0)
            : Math.max(0, Number(clientUser.lockedBalance) || 0);
        const authoritativeSecurityLock =
          existing.isLocked !== undefined ? Boolean(existing.isLocked) : Boolean(clientUser.isLocked);
        const authoritativeLockReason = authoritativeSecurityLock
          ? existing.lockReason || clientUser.lockReason || 'Multi-device session lock'
          : '';
        const authoritativeLockedAt = authoritativeSecurityLock ? existing.lockedAt || clientUser.lockedAt || '' : '';
        const authoritativeLockedAtMs = authoritativeSecurityLock ? Number(existing.lockedAtMs || clientUser.lockedAtMs || 0) : 0;
        const authoritativeSessionId =
          existing.activeSessionId !== undefined ? existing.activeSessionId : clientUser.activeSessionId;
        const authoritativeSessionSeenAtMs =
          existing.activeSessionSeenAtMs !== undefined
            ? existing.activeSessionSeenAtMs
            : clientUser.activeSessionSeenAtMs;
        const authoritativeSessionPlayAtMs =
          existing.activeSessionPlayAtMs !== undefined
            ? existing.activeSessionPlayAtMs
            : clientUser.activeSessionPlayAtMs;
        const authoritativeSessionGame =
          existing.activeSessionGame !== undefined ? existing.activeSessionGame : clientUser.activeSessionGame;
        const authoritativeSessionDevice =
          existing.activeSessionDevice !== undefined ? existing.activeSessionDevice : clientUser.activeSessionDevice;
        const mergedIpHist = Array.from(
          new Set(
            [
              ...(reqCleanPub ? [reqCleanPub] : []),
              ...(Array.isArray(existing.ipHistory) ? existing.ipHistory : []),
              ...(Array.isArray(clientUser.ipHistory) ? clientUser.ipHistory : []),
              existing.lastIp,
              clientUser.lastIp,
              existing.registeredIp,
              clientUser.registeredIp
            ]
              .map((x) => isValidPublicIpString(x))
              .filter(Boolean)
          )
        ).slice(0, 25);

        const resolvedRegIp =
          isValidPublicIpString(existing.registeredIp) ||
          isValidPublicIpString(clientUser.registeredIp) ||
          reqCleanPub ||
          normalizeIpValue(String(existing.registeredIp || clientUser.registeredIp || reqPubIp || '')) ||
          undefined;

        const resolvedLastIp =
          reqCleanPub ||
          isValidPublicIpString(clientUser.lastIp) ||
          isValidPublicIpString(existing.lastIp) ||
          normalizeIpValue(String(clientUser.lastIp || existing.lastIp || reqPubIp || '')) ||
          undefined;

        const authoritativeMentor =
          existing.isMentor !== undefined ? Boolean(existing.isMentor) : Boolean(clientUser.isMentor);
        const authoritativeDemo =
          existing.isDemo !== undefined ? Boolean(existing.isDemo) : Boolean(clientUser.isDemo);

        store.users[idx] = {
          ...existing,
          ...clientUser,
          balance: Math.max(0, Number(clientUser.balance ?? existing.balance ?? 0) || 0),
          lockedBalance: authoritativeLocked,
          isLocked: authoritativeSecurityLock,
          lockReason: authoritativeLockReason,
          lockedAt: authoritativeLockedAt,
          lockedAtMs: authoritativeLockedAtMs,
          activeSessionId: authoritativeSessionId,
          activeSessionSeenAtMs: authoritativeSessionSeenAtMs,
          activeSessionPlayAtMs: authoritativeSessionPlayAtMs,
          activeSessionGame: authoritativeSessionGame,
          activeSessionDevice: authoritativeSessionDevice,
          isMentor: authoritativeMentor,
          isDemo: authoritativeDemo,
          avatar: preservedAvatar,
          registeredIp: resolvedRegIp,
          lastIp: resolvedLastIp,
          ipHistory: mergedIpHist,
          dailyLoginCounts: existing.dailyLoginCounts || clientUser.dailyLoginCounts,
          loginHistory: existing.loginHistory || clientUser.loginHistory,
          lastLoginAtMs: Math.max(Number(existing.lastLoginAtMs || 0), Number(clientUser.lastLoginAtMs || 0)) || undefined,
          isVpn: Boolean(existing.isVpn || clientUser.isVpn),
          vpnReason: existing.vpnReason || clientUser.vpnReason,
          ipCountry:
            existing.ipCountry && existing.ipCountry !== 'Local/Private'
              ? existing.ipCountry
              : clientUser.ipCountry || existing.ipCountry,
          ipIsp:
            existing.ipIsp && existing.ipIsp !== 'Local Network'
              ? existing.ipIsp
              : clientUser.ipIsp || existing.ipIsp,
          updatedAt: mergedTs
        };
      } else {
        const cleanReg = isValidPublicIpString(clientUser.registeredIp) || reqCleanPub || normalizeIpValue(String(clientUser.registeredIp || reqPubIp || ''));
        const cleanLast = reqCleanPub || isValidPublicIpString(clientUser.lastIp) || cleanReg;
        const initHist = Array.from(new Set([cleanLast, cleanReg].filter((x) => Boolean(isValidPublicIpString(x)))));
        store.users.push({
          ...clientUser,
          balance: Math.max(0, Number(clientUser.balance) || 0),
          lockedBalance: Math.max(0, Number(clientUser.lockedBalance) || 0),
          registeredIp: cleanReg || undefined,
          lastIp: cleanLast || undefined,
          ...(initHist.length > 0 ? { ipHistory: initHist } : {}),
          updatedAt: Number(clientUser.updatedAt || Date.now())
        });
      }
      saveStore(store);
    }
    res.json({ success: true });
  });

  app.post('/api/users/modify-balance', (req, res) => {
    const {
      userId,
      action,
      amount,
      userPhone,
      fallbackUser,
      lockedBalance,
      locked,
      turnoverRequired,
      turnoverDelta
    } = req.body || {};
    const normPhone = normalizePhoneServer(String(userPhone || fallbackUser?.phone || ''));
    let idx = store.users.findIndex(
      (u) =>
        u.id === userId ||
        u.uid === userId ||
        (normPhone && normalizePhoneServer(u.phone || '') === normPhone)
    );
    if (idx < 0 && fallbackUser && (fallbackUser.id || fallbackUser.phone || fallbackUser.email)) {
      store.users.push({ ...fallbackUser });
      idx = store.users.length - 1;
    }
    if (idx < 0) return res.status(404).json({ success: false, message: 'User not found' });
    const numAmt = Number(amount) || 0;
    const curBal = Math.max(0, Number(store.users[idx].balance || 0));
    let nextBal = curBal;
    if (action === 'add') nextBal = +(curBal + numAmt).toFixed(2);
    else if (action === 'deduct') nextBal = +Math.max(0, curBal - numAmt).toFixed(2);
    else if (action === 'set') nextBal = +Math.max(0, numAmt).toFixed(2);
    store.users[idx].balance = nextBal;

    const curLocked = Math.max(0, Number(store.users[idx].lockedBalance || 0));
    if (lockedBalance !== undefined) {
      store.users[idx].lockedBalance = Math.max(0, +(Number(lockedBalance) || 0).toFixed(2));
    } else if (locked === true) {
      if (action === 'add') store.users[idx].lockedBalance = +(curLocked + Math.max(0, numAmt)).toFixed(2);
      else if (action === 'set') store.users[idx].lockedBalance = nextBal;
    } else if (locked === false) {
      store.users[idx].lockedBalance = Math.min(curLocked, nextBal);
    } else if (curLocked > nextBal) {
      store.users[idx].lockedBalance = nextBal;
    }

    if (turnoverRequired !== undefined) {
      store.users[idx].turnoverRequired = Math.max(0, Number(turnoverRequired) || 0);
    } else if (turnoverDelta !== undefined) {
      store.users[idx].turnoverRequired = Math.max(
        0,
        +(Number(store.users[idx].turnoverRequired || 0) + (Number(turnoverDelta) || 0)).toFixed(2)
      );
    }

    store.users[idx].updatedAt = Date.now();
    saveStore(store);
    res.json({ success: true, user: store.users[idx] });
  });

  app.post('/api/users/update', async (req, res) => {
    const { userId, userUid, patch, deleteUser, userPhone, fallbackUser } = req.body || {};
    if (deleteUser) {
      store.users = store.users.filter((u) => u.id !== userId && u.uid !== userId && (!userUid || u.uid !== userUid));
      saveStore(store);
      if (userId) deleteFirestoreDoc('users', String(userId)).catch(() => false);
      return res.json({ success: true, deleted: true });
    }
    const cleanUid = String(userUid || fallbackUser?.uid || '').trim();
    const normPhone = normalizePhoneServer(String(userPhone || fallbackUser?.phone || ''));
    let idx = store.users.findIndex(
      (u) =>
        (userId && (u.id === userId || u.uid === userId)) ||
        (cleanUid && u.uid === cleanUid) ||
        (normPhone && normalizePhoneServer(u.phone || '') === normPhone)
    );
    if (idx < 0 && (userId || cleanUid || normPhone)) {
      let fbDoc: any = null;
      if (userId) {
        fbDoc = await getFirestoreDoc('users', String(userId)).catch(() => null);
      }
      if (!fbDoc && cleanUid) {
        const qUid = await runFirestoreQuery({
          from: [{ collectionId: 'users' }],
          where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: cleanUid } } },
          limit: 1
        }).catch(() => []);
        if (qUid[0]?.data) fbDoc = { ...qUid[0].data, id: String(qUid[0].data.id || qUid[0].id) };
      }
      if (!fbDoc && normPhone) {
        const qPh = await runFirestoreQuery({
          from: [{ collectionId: 'users' }],
          where: { fieldFilter: { field: { fieldPath: 'phone' }, op: 'EQUAL', value: { stringValue: normPhone } } },
          limit: 1
        }).catch(() => []);
        if (qPh[0]?.data) fbDoc = { ...qPh[0].data, id: String(qPh[0].data.id || qPh[0].id) };
      }
      if (fbDoc) {
        store.users.push({ ...fbDoc, id: String(fbDoc.id || userId) });
        idx = store.users.length - 1;
      }
    }
    if (idx < 0 && fallbackUser && (fallbackUser.id || fallbackUser.phone || fallbackUser.email)) {
      store.users.push({ ...fallbackUser });
      idx = store.users.length - 1;
    }
    if (idx >= 0 && patch) {
      const normalizedPatch = {
        ...patch,
        ...(patch.balance !== undefined ? { balance: Math.max(0, Number(patch.balance) || 0) } : {}),
        ...(patch.lockedBalance !== undefined
          ? { lockedBalance: Math.max(0, Number(patch.lockedBalance) || 0) }
          : {}),
        ...(patch.isLocked === false
          ? {
              lockReason: '',
              lockedAt: '',
              lockedAtMs: 0,
              activeSessionId: '',
              activeSessionSeenAtMs: 0,
              activeSessionPlayAtMs: 0,
              activeSessionGame: ''
            }
          : {})
      };
      store.users[idx] = { ...store.users[idx], ...normalizedPatch, updatedAt: Number(normalizedPatch.updatedAt || Date.now()) };
      saveStore(store);
      await patchFirestoreDoc('users', String(store.users[idx].id), store.users[idx]).catch(() => false);
    }
    res.json({ success: true, user: idx >= 0 ? store.users[idx] : null });
  });

  app.post('/api/users/verify-gmail', async (req, res) => {
    const { userId, uid, userPhone, gmail, fallbackUser } = req.body || {};
    const cleanEmail = String(gmail || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@gmail\.com$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please connect a valid @gmail.com address.' });
    }
    const cleanUid = String(uid || fallbackUser?.uid || '').trim();
    const cleanUserId = String(userId || fallbackUser?.id || '').trim();
    const normPhone = normalizePhoneServer(String(userPhone || fallbackUser?.phone || ''));
    let idx = store.users.findIndex(
      (u) =>
        (cleanUserId && (u.id === cleanUserId || u.uid === cleanUserId)) ||
        (cleanUid && u.uid === cleanUid) ||
        (normPhone && normalizePhoneServer(u.phone || '') === normPhone)
    );
    let targetUser = idx >= 0 ? store.users[idx] : null;
    if (!targetUser && cleanUserId) {
      const sanitizedId = cleanUserId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const fbDoc =
        (await getFirestoreDoc('users', cleanUserId).catch(() => null)) ||
        (sanitizedId !== cleanUserId ? await getFirestoreDoc('users', sanitizedId).catch(() => null) : null);
      if (fbDoc) targetUser = { ...fbDoc, id: String(fbDoc.id || cleanUserId) };
    }
    if (!targetUser && cleanUid) {
      const byUid = await runFirestoreQuery({
        from: [{ collectionId: 'users' }],
        where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: cleanUid } } },
        limit: 1
      }).catch(() => []);
      if (byUid[0]?.data) targetUser = { ...byUid[0].data, id: String(byUid[0].data.id || byUid[0].id) };
    }
    if (!targetUser && normPhone) {
      const byPhone = await runFirestoreQuery({
        from: [{ collectionId: 'users' }],
        where: { fieldFilter: { field: { fieldPath: 'phone' }, op: 'EQUAL', value: { stringValue: normPhone } } },
        limit: 1
      }).catch(() => []);
      if (byPhone[0]?.data) targetUser = { ...byPhone[0].data, id: String(byPhone[0].data.id || byPhone[0].id) };
    }
    if (!targetUser && fallbackUser && (fallbackUser.id || fallbackUser.phone || fallbackUser.email || fallbackUser.uid)) {
      targetUser = {
        ...fallbackUser,
        id: String(fallbackUser.id || cleanUserId || `u_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_')
      };
    }
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    const nowMs = Date.now();
    const verifiedAt = new Date(nowMs).toISOString();
    const updatedUser = {
      ...targetUser,
      gmailVerified: true,
      verifiedEmail: cleanEmail,
      gmailVerifiedAt: verifiedAt,
      updatedAt: nowMs
    };
    if (idx >= 0) store.users[idx] = updatedUser;
    else store.users.push(updatedUser);
    saveStore(store);
    await patchFirestoreDoc('users', String(updatedUser.id), updatedUser).catch(() => false);
    res.json({ success: true, user: updatedUser });
  });

  app.post('/api/currency/switch', async (req, res) => {
    const { userId, uid, userPhone, targetCurrency } = req.body || {};
    const nextCurrency = String(targetCurrency || '').trim().toUpperCase();
    if (nextCurrency !== 'BDT' && nextCurrency !== 'USD' && nextCurrency !== 'PKR') {
      return res.status(400).json({ success: false, message: 'Supported currencies: USD, BDT, PKR.' });
    }
    const cleanUserId = String(userId || '').trim();
    const cleanUid = String(uid || '').trim();
    const normPhone = normalizePhoneServer(String(userPhone || ''));
    let idx = store.users.findIndex(
      (u) =>
        (cleanUserId && (u.id === cleanUserId || u.uid === cleanUserId)) ||
        (cleanUid && u.uid === cleanUid) ||
        (normPhone && normalizePhoneServer(u.phone || '') === normPhone)
    );
    let targetUser = idx >= 0 ? store.users[idx] : null;
    if (!targetUser && cleanUserId) {
      const fbDoc = await getFirestoreDoc('users', cleanUserId.replace(/[^a-zA-Z0-9_-]/g, '_')).catch(() => null);
      if (fbDoc) targetUser = { ...fbDoc, id: String(fbDoc.id || cleanUserId) };
    }
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Please log in first to switch trading currency.' });
    }
    const currentCurrency = String(targetUser.tradeCurrency || 'BDT').toUpperCase();
    if (currentCurrency === nextCurrency) {
      return res.json({ success: true, tradeCurrency: nextCurrency, balance: targetUser.balance, feeDeducted: 0, user: targetUser });
    }
    const playable = getPlayableBalanceServer(targetUser);
    if (playable < 5) {
      return res.status(400).json({ success: false, message: 'Minimum ৳5 playable balance required to switch currency.' });
    }
    const nowMs = Date.now();
    const nextBal = +Math.max(0, Number(targetUser.balance || 0) - 5).toFixed(2);
    const updatedUser = {
      ...targetUser,
      balance: nextBal,
      tradeCurrency: nextCurrency,
      updatedAt: nowMs
    };
    if (idx >= 0) store.users[idx] = updatedUser;
    else store.users.push(updatedUser);

    const tx = {
      id: `tx_curr_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      userId: String(updatedUser.id),
      type: 'other',
      title: `Currency Switch Fee (${currentCurrency} → ${nextCurrency})`,
      detail: `Trading currency changed to ${nextCurrency} (৳5 conversion fee)`,
      amount: -5,
      balanceAfter: nextBal,
      time: new Date(nowMs).toLocaleString(),
      status: 'success'
    };
    saveStore(store);
    await patchFirestoreDoc('users', String(updatedUser.id), updatedUser).catch(() => false);
    await patchFirestoreDoc('transactions', tx.id, tx).catch(() => false);
    res.json({ success: true, tradeCurrency: nextCurrency, balance: nextBal, feeDeducted: 5, user: updatedUser, transaction: tx });
  });

  // 2B. Withdraws API
  app.get('/api/withdraws', (req, res) => {
    sweepExpiredRequests();
    const userIdFilter = String(req.query.userId || '').trim();
    const phoneFilter = normalizePhoneServer(String(req.query.phone || ''));
    if (userIdFilter || phoneFilter) {
      const matched = (store.withdraws || []).filter((w: any) => {
        if (userIdFilter && (w.userId === userIdFilter || w.userPhone === userIdFilter)) return true;
        if (phoneFilter) {
          const wp = normalizePhoneServer(String(w.userPhone || ''));
          if (wp && wp === phoneFilter) return true;
        }
        return false;
      });
      return res.json({ success: true, withdraws: matched.slice(0, 150) });
    }
    res.json({ success: true, withdraws: (store.withdraws || []).slice(0, 800) });
  });

  app.post('/api/withdraws', async (req, res) => {
    if (store.settings.withdrawEnabled === false) {
      return res.status(403).json({ success: false, message: 'Withdraw system is currently disabled by Administrator' });
    }
    const {
      id: clientId,
      orderId,
      ewiPayWithdrawId,
      gatewayId,
      status: requestedStatus,
      userId,
      uid: bodyUid,
      userName,
      userPhone,
      amount,
      method,
      channel,
      number,
      usdAmount,
      accountName,
      network,
      createdAtMs
    } = req.body || {};
    const numAmt = Number(amount) || 0;
    const methodStr = String(method || 'bKash').trim();
    const isUsdtWd = methodStr.toUpperCase() === 'USDT';
    const usdtRate = Math.max(80, Number(store.settings?.usdtRateBdt || 120));
    const minWd = isUsdtWd ? +(10 * usdtRate).toFixed(2) : Math.max(300, Number(store.settings.minWithdraw || 300));
    const maxWd = isUsdtWd ? +(50000 * usdtRate).toFixed(2) : 50000;
    if (!numAmt || !number) {
      return res.status(400).json({ success: false, message: 'Missing withdraw fields' });
    }
    if (numAmt < minWd || numAmt > maxWd) {
      return res.status(400).json({ success: false, message: `Withdrawal amount must be between ৳${minWd} and ৳${maxWd}` });
    }
    const normWdPhone = normalizePhoneServer(String(userPhone || ''));
    let uIdx = store.users.findIndex(
      (u) =>
        (userId && (u.id === userId || u.uid === userId)) ||
        (bodyUid && u.uid === bodyUid) ||
        (normWdPhone && normalizePhoneServer(u.phone || '') === normWdPhone)
    );
    if (uIdx < 0 && userId) {
      const fbUser = await getFirestoreDoc('users', String(userId)).catch(() => null);
      if (fbUser) {
        store.users.push({ ...fbUser, id: String(fbUser.id || userId) });
        uIdx = store.users.length - 1;
      }
    }
    const targetUser = uIdx >= 0 ? store.users[uIdx] : null;
    const isDemoUser = Boolean(targetUser?.isDemo);

    if (targetUser) {
      if (!isDemoUser && targetUser.gmailVerified !== true && req.body?.gmailVerified !== true) {
        return res.status(403).json({
          success: false,
          requiresGmailVerify: true,
          message: 'Please verify your Gmail ID first before withdrawing.'
        });
      }
      const playable = getPlayableBalanceServer(targetUser);
      if (playable < numAmt) {
        return res.status(403).json({
          success: false,
          message:
            Number(targetUser.lockedBalance || 0) > 0
              ? `Insufficient playable balance! ৳${Number(targetUser.lockedBalance || 0).toFixed(2)} is restricted and cannot be withdrawn or played.`
              : 'Insufficient balance'
        });
      }
    }
    const nowMs = Number(createdAtMs) || Date.now();
    const wdId = String(clientId || orderId || `wd_${nowMs}_${Math.random().toString(36).substring(2, 6)}`).trim();
    const cleanOrder = String(orderId || wdId).trim();
    const initStatus = isDemoUser ? 'completed' : requestedStatus === 'processing' ? 'processing' : 'pending';
    const newWd = {
      id: wdId,
      orderId: cleanOrder,
      ...(ewiPayWithdrawId ? { ewiPayWithdrawId: String(ewiPayWithdrawId).trim() } : {}),
      ...(gatewayId ? { gatewayId: String(gatewayId).trim() } : {}),
      userId: userId || 'guest',
      userName: userName || userPhone || 'User',
      userPhone: userPhone || '',
      amount: numAmt,
      ...(usdAmount !== undefined ? { usdAmount: Number(usdAmount) } : {}),
      method: methodStr || 'bKash',
      channel: String(channel || methodStr || 'bKash').trim(),
      number: String(number).trim(),
      ...(accountName ? { accountName: String(accountName).trim() } : {}),
      ...(network ? { network: String(network).trim() } : {}),
      status: initStatus,
      ...(isDemoUser ? { isDemo: true, adminNote: 'Demo Instant Auto-Complete' } : {}),
      createdAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };
    store.withdraws = [
      newWd,
      ...(store.withdraws || []).filter((w: any) => w.id !== wdId && w.orderId !== cleanOrder)
    ];
    if (uIdx >= 0) {
      store.users[uIdx].balance = +Math.max(0, Number(store.users[uIdx].balance || 0) - numAmt).toFixed(2);
      if (isDemoUser) {
        store.users[uIdx].totalWithdrawn = +(Number(store.users[uIdx].totalWithdrawn || 0) + numAmt).toFixed(2);
      }
      store.users[uIdx].updatedAt = Date.now();
      patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
    }
    saveStore(store);
    patchFirestoreDoc('withdraws', String(newWd.id), newWd).catch(() => false);
    if (!isDemoUser && newWd.userId && newWd.userId !== 'guest') {
      pushUserNotificationServer({
        id: `notif_wd_req_${newWd.id}`,
        userId: String(newWd.userId),
        title: 'Apply for withdrawal',
        message: 'Your withdrawal request has been sent',
        type: 'system',
        createdAtMs: nowMs
      }).catch(() => null);
    }
    res.json({
      success: true,
      autoCompleted: isDemoUser,
      withdraw: newWd,
      ...(uIdx >= 0 ? { user: store.users[uIdx] } : {})
    });
  });

  app.post('/api/withdraws/update', (req, res) => {
    const {
      id,
      status,
      adminNote,
      ewiPayWithdrawId,
      gatewayId,
      payoutTrxId,
      userMessage,
      rejectionReason,
      skipAutoRefund
    } = req.body || {};
    const wd = store.withdraws.find((w) => w.id === id || w.orderId === id || (w.ewiPayWithdrawId && w.ewiPayWithdrawId === id));
    if (!wd) return res.status(404).json({ success: false, message: 'Withdraw request not found' });
    const prevStatus = wd.status;
    if (status) wd.status = status;
    if (typeof adminNote === 'string' && adminNote.trim()) {
      wd.adminNote = adminNote.trim();
    } else if (status === 'rejected' && !wd.adminNote) {
      wd.adminNote = String(rejectionReason || 'আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ').trim();
    }
    if (typeof rejectionReason === 'string' && rejectionReason.trim()) {
      wd.rejectionReason = rejectionReason.trim();
    }
    if (typeof userMessage === 'string' && userMessage.trim()) {
      wd.userMessage = userMessage.trim();
    }
    if (typeof ewiPayWithdrawId === 'string' && ewiPayWithdrawId.trim()) {
      wd.ewiPayWithdrawId = ewiPayWithdrawId.trim();
    }
    if (typeof gatewayId === 'string' && gatewayId.trim()) {
      wd.gatewayId = gatewayId.trim();
    }
    if (typeof payoutTrxId === 'string' && payoutTrxId.trim()) {
      wd.payoutTrxId = payoutTrxId.trim();
    }
    if (status === 'rejected') {
      if (prevStatus !== 'rejected') {
        (wd as any).rejectedAtMs = Date.now();
      }
      if (skipAutoRefund === true) {
        (wd as any).skipAutoRefund = true;
        if ((wd as any).manualBalanceDelta === undefined) {
          (wd as any).manualBalanceDelta = 0;
        }
      }
    }

    const uIdx = store.users.findIndex((u) => u.id === wd.userId || u.uid === wd.userId);
    if (uIdx >= 0) {
      if (status === 'completed' && prevStatus !== 'completed') {
        store.users[uIdx].totalWithdrawn = +(Number(store.users[uIdx].totalWithdrawn || 0) + wd.amount).toFixed(2);
        store.users[uIdx].updatedAt = Date.now();
        patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
      } else if (
        status === 'rejected' &&
        prevStatus !== 'rejected' &&
        prevStatus !== 'completed' &&
        skipAutoRefund !== true
      ) {
        store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + wd.amount).toFixed(2);
        store.users[uIdx].updatedAt = Date.now();
        patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
      }
    }
    if (status === 'completed' && prevStatus !== 'completed' && wd.userId) {
      pushUserNotificationServer({
        id: `notif_wd_app_${wd.id}`,
        userId: String(wd.userId),
        title: 'Notification of cash withdrawal',
        message:
          'Your withdrawal has been approved and the funds have been transferred. Please check this. The arrival of funds will be delayed on public holidays',
        type: 'system',
        createdAtMs: Date.now()
      }).catch(() => null);
    } else if (status === 'rejected' && prevStatus !== 'rejected' && prevStatus !== 'completed' && wd.userId) {
      const orderRef = String(wd.orderId || wd.id);
      const methodLabel = wd.method === 'USDT' ? 'USDT' : 'E-Wallet';
      pushUserNotificationServer({
        id: `notif_wd_ret_${wd.id}`,
        userId: String(wd.userId),
        title: 'Withdrawal returned',
        message: `Your ${methodLabel} withdrawal order ${orderRef} (amount ৳${Number(wd.amount || 0).toFixed(2)}) has been returned.${
          skipAutoRefund === true ? '' : ' The funds are back in your wallet balance.'
        }`,
        reason: wd.userMessage || wd.rejectionReason || wd.adminNote,
        type: 'system',
        createdAtMs: Date.now()
      }).catch(() => null);
    }
    patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
    saveStore(store);
    res.json({ success: true, withdraw: wd });
  });

  app.post('/api/withdraws/urge', async (req, res) => {
    const { id } = req.body || {};
    const lookup = String(id || '').trim();
    if (!lookup) {
      return res.status(400).json({ success: false, message: 'Withdraw ID is required' });
    }
    let wd: any = (store.withdraws || []).find((w) => w.id === lookup || w.orderId === lookup);
    if (!wd) {
      wd = await getFirestoreDoc('withdraws', lookup).catch(() => null);
      if (wd) {
        store.withdraws = [wd, ...(store.withdraws || []).filter((w) => w.id !== wd.id)];
      }
    }
    if (!wd) {
      return res.status(404).json({ success: false, message: 'Withdraw order not found' });
    }
    if (wd.status !== 'pending' && wd.status !== 'processing') {
      return res.status(400).json({ success: false, message: 'Only pending or processing withdrawals can be urged' });
    }
    const nowMs = Date.now();
    const cooldownMs = 10 * 60 * 1000;
    const prevUrgedAt = Number(wd.urgedAtMs || 0);
    if (prevUrgedAt > 0 && nowMs - prevUrgedAt < cooldownMs) {
      const waitMin = Math.max(1, Math.ceil((cooldownMs - (nowMs - prevUrgedAt)) / 60000));
      return res.json({
        success: false,
        cooldown: true,
        message: `Priority review already requested. Try again in ${waitMin} min.`,
        withdraw: wd
      });
    }
    wd.urgedAtMs = nowMs;
    wd.urgeCount = Math.max(0, Number(wd.urgeCount || 0)) + 1;
    patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
    saveStore(store);
    res.json({
      success: true,
      message: 'Priority review sent! Your withdrawal order has been marked urgent.',
      withdraw: wd
    });
  });

  app.post('/api/withdraws/adjust-balance', async (req, res) => {
    const { id, action } = req.body || {};
    if (!id || (action !== 'add' && action !== 'deduct')) {
      return res.status(400).json({ success: false, message: 'Valid withdraw id and action (add/deduct) required' });
    }
    let wd: any = store.withdraws.find((w) => w.id === id || w.orderId === id);
    if (!wd) {
      wd = await getFirestoreDoc('withdraws', String(id)).catch(() => null);
      if (wd) {
        store.withdraws = [wd, ...(store.withdraws || []).filter((w) => w.id !== wd.id)];
      }
    }
    if (!wd) return res.status(404).json({ success: false, message: 'Withdraw request not found' });
    if (wd.status !== 'rejected') {
      return res.status(400).json({ success: false, message: 'Only rejected withdrawals can be manually adjusted' });
    }
    const stepAmt = +Math.max(0, Number(wd.amount || 0)).toFixed(2);
    if (stepAmt <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid withdrawal amount' });
    }

    let uIdx = store.users.findIndex((u) => u.id === wd.userId || u.uid === wd.userId || (wd.userPhone && u.phone === wd.userPhone));
    if (uIdx < 0 && wd.userId) {
      const fbUser = (await getFirestoreDoc('users', String(wd.userId)).catch(() => null)) as any;
      if (fbUser) {
        store.users.push(fbUser);
        uIdx = store.users.length - 1;
      }
    }
    if (uIdx < 0) {
      return res.status(404).json({ success: false, message: 'Target user not found' });
    }

    const nowMs = Date.now();
    const curBal = +Math.max(0, Number(store.users[uIdx].balance || 0)).toFixed(2);
    let nextBal = curBal;
    let appliedDelta = 0;
    if (action === 'add') {
      nextBal = +(curBal + stepAmt).toFixed(2);
      appliedDelta = stepAmt;
    } else {
      const deductAmt = +Math.min(curBal, stepAmt).toFixed(2);
      nextBal = +Math.max(0, curBal - stepAmt).toFixed(2);
      appliedDelta = -deductAmt;
    }

    store.users[uIdx].balance = nextBal;
    store.users[uIdx].updatedAt = nowMs;
    wd.skipAutoRefund = true;
    wd.manualBalanceDelta = +(Number(wd.manualBalanceDelta || 0) + appliedDelta).toFixed(2);

    saveStore(store);
    patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
    patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);

    res.json({
      success: true,
      withdraw: wd,
      userBalance: nextBal,
      appliedDelta
    });
  });

  // 3. Customer Service Password Recovery & Self-Service Verification Code Reset
  const forgotPasswordOtps = new Map<
    string,
    {
      codeHash: string;
      otpCodePlain: string;
      salt: string;
      userId: string;
      expiresAt: number;
      attempts: number;
      lastSentAt: number;
    }
  >();

  app.post('/api/auth/forgot-password/send-code', async (req, res) => {
    const rawPhone = String(req.body?.phone || '').trim();
    const normPhone = normalizePhoneServer(rawPhone);
    if (!normPhone || !isValidBdPhoneServer(normPhone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid mobile number.' });
    }
    if (normPhone === '0199') {
      return res.status(403).json({ success: false, message: 'Administrator password cannot be reset from this form.' });
    }

    let target = store.users.find((u: any) => normalizePhoneServer(u.phone || '') === normPhone);
    if (!target) {
      const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
      for (const item of fbUsers) {
        const candidate = { ...item.data, id: String(item.data?.id || item.id) };
        if (!store.users.some((u: any) => u.id === candidate.id)) {
          store.users.push(candidate);
        }
      }
      target = store.users.find((u: any) => normalizePhoneServer(u.phone || '') === normPhone);
    }

    if (!target) {
      return res.status(404).json({
        success: false,
        message: 'No registered account found for this phone number.'
      });
    }
    if (target.role === 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Administrator password cannot be reset from this form.' });
    }
    if (target.isBanned) {
      return res.status(403).json({
        success: false,
        message: 'This account has been suspended. Please contact Customer Support.'
      });
    }

    const now = Date.now();
    const existingOtp = forgotPasswordOtps.get(normPhone);
    if (existingOtp && now - existingOtp.lastSentAt < 45_000) {
      const waitSec = Math.max(1, Math.ceil((45_000 - (now - existingOtp.lastSentAt)) / 1000));
      return res.status(429).json({
        success: false,
        message: `Please wait ${waitSec}s before requesting another verification code.`
      });
    }

    if (forgotPasswordOtps.size >= 10_000) {
      for (const [k, v] of forgotPasswordOtps.entries()) {
        if (v.expiresAt <= now) forgotPasswordOtps.delete(k);
      }
      if (forgotPasswordOtps.size >= 10_000) {
        const firstKey = forgotPasswordOtps.keys().next().value;
        if (firstKey) forgotPasswordOtps.delete(firstKey);
      }
    }

    const codePlain = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = sha256HexServer(`${salt}:${codePlain}`);
    const expiresAt = now + 10 * 60 * 1000;

    forgotPasswordOtps.set(normPhone, {
      codeHash,
      otpCodePlain: codePlain,
      salt,
      userId: String(target.id),
      expiresAt,
      attempts: 0,
      lastSentAt: now
    });

    const reqId = `pw_${now}_${crypto.randomBytes(3).toString('hex')}`;
    const ticket = {
      id: reqId,
      phone: normPhone,
      note: 'Verification code requested via Forgot Password page',
      status: 'pending',
      time: new Date(now).toLocaleString()
    };
    store.passwordRequests = [
      ticket,
      ...store.passwordRequests.filter((r: any) => !(normalizePhoneServer(r.phone || '') === normPhone && r.status === 'pending'))
    ].slice(0, 300);
    saveStore(store);

    return res.json({
      success: true,
      cooldownSeconds: 60,
      expiresInSeconds: 600,
      message: 'Verification code issued! Contact 24/7 Support or Admin to receive your 6-digit code.'
    });
  });

  app.post('/api/auth/forgot-password/reset', async (req, res) => {
    const rawPhone = String(req.body?.phone || '').trim();
    const normPhone = normalizePhoneServer(rawPhone);
    const nextPassword = String(req.body?.newPassword || '').trim();
    const cleanCode = String(req.body?.verificationCode || '').replace(/\D/g, '').trim();

    if (!normPhone || !isValidBdPhoneServer(normPhone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid mobile number.' });
    }
    if (normPhone === '0199') {
      return res.status(403).json({ success: false, message: 'Administrator password cannot be reset from this form.' });
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,64}$/.test(nextPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include both letters and numbers.'
      });
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 6-digit verification code.' });
    }

    const otpRec = forgotPasswordOtps.get(normPhone);
    const now = Date.now();
    if (!otpRec || otpRec.expiresAt <= now) {
      if (otpRec) forgotPasswordOtps.delete(normPhone);
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired or was not requested. Please tap Send first.'
      });
    }

    otpRec.attempts += 1;
    if (otpRec.attempts > 5) {
      forgotPasswordOtps.delete(normPhone);
      return res.status(429).json({
        success: false,
        message: 'Too many invalid attempts. Please request a new verification code.'
      });
    }

    const candidateHash = sha256HexServer(`${otpRec.salt}:${cleanCode}`);
    const match =
      candidateHash.length === otpRec.codeHash.length &&
      crypto.timingSafeEqual(Buffer.from(candidateHash, 'utf8'), Buffer.from(otpRec.codeHash, 'utf8'));

    if (!match) {
      const remaining = Math.max(0, 5 - otpRec.attempts);
      return res.status(400).json({
        success: false,
        message: remaining > 0 ? `Invalid verification code (${remaining} attempts remaining).` : 'Invalid verification code.'
      });
    }

    forgotPasswordOtps.delete(normPhone);

    const target = findUserServer(otpRec.userId, undefined, normPhone);
    if (!target || target.role === 'ADMIN') {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    if (target.isBanned) {
      return res.status(403).json({ success: false, message: 'This account has been suspended.' });
    }

    target.loginPassword = nextPassword;
    target.loginPasswordHash = sha256HexServer(nextPassword);
    target.updatedAt = now;

    store.passwordRequests = store.passwordRequests.map((r: any) =>
      normalizePhoneServer(r.phone || '') === normPhone && r.status === 'pending'
        ? { ...r, status: 'resolved', note: 'Reset completed via verification code' }
        : r
    );

    saveStore(store);
    patchFirestoreDoc('users', String(target.id), target).catch(() => false);

    return res.json({
      success: true,
      message: 'Password reset successfully! You can now log in with your new password.'
    });
  });

  app.get('/api/password-requests', (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const now = Date.now();
    const enriched = (store.passwordRequests || []).map((r: any) => {
      const normP = normalizePhoneServer(String(r?.phone || ''));
      const activeOtp = normP ? forgotPasswordOtps.get(normP) : undefined;
      if (r?.status === 'pending' && activeOtp && activeOtp.expiresAt > now) {
        return {
          ...r,
          otpCode: activeOtp.otpCodePlain,
          otpExpiresAtMs: activeOtp.expiresAt
        };
      }
      return r;
    });
    res.json({ success: true, requests: enriched });
  });

  app.post('/api/password-requests', (req, res) => {
    const { phone, note } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number is required' });
    }

    const cleanPhone = String(phone).trim();
    const newReq = {
      id: `pw_${Date.now()}`,
      phone: cleanPhone,
      note: note || 'User requested password recovery via Customer Care',
      status: 'pending',
      time: new Date().toLocaleString()
    };

    store.passwordRequests = [newReq, ...store.passwordRequests].slice(0, 300);
    saveStore(store);

    res.json({
      success: true,
      message: 'To reset or recover your password, please message Customer Care in Live Chat.',
      ticket: newReq
    });
  });

  app.post('/api/password-requests/resolve', (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const { id, tempPassword } = req.body;
    const reqItem = store.passwordRequests.find((r) => r.id === id);
    if (!reqItem) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    reqItem.status = 'resolved';
    if (tempPassword) {
      const nextPass = String(tempPassword).trim();
      reqItem.tempPassword = nextPass;
      const normReqPhone = normalizePhoneServer(reqItem.phone || '');
      const user = store.users.find((u) => normalizePhoneServer(u.phone || '') === normReqPhone || u.phone === reqItem.phone);
      if (user && user.role !== 'ADMIN') {
        user.loginPassword = nextPass;
        user.loginPasswordHash = sha256HexServer(nextPass);
        user.updatedAt = Date.now();
        forgotPasswordOtps.delete(normReqPhone);
        patchFirestoreDoc('users', String(user.id), user).catch(() => false);
      }
    }

    saveStore(store);
    res.json({ success: true, ticket: reqItem });
  });

  // 4. Bound Wallets Registry (Global 1-number-per-site enforcement)
  const isNumberBoundElsewhere = (cleanNum: string, userId?: string): boolean => {
    const inBound = store.boundNumbers.some((item: any) => {
      if (typeof item === 'string') return normalizePhoneServer(item) === cleanNum;
      if (item && typeof item === 'object') {
        const numMatch = normalizePhoneServer(item.number || '') === cleanNum;
        if (!numMatch) return false;
        return !userId || item.userId !== userId;
      }
      return false;
    });
    if (inBound) return true;
    return store.users.some((u: any) => {
      if (userId && u.id === userId) return false;
      const b1 = normalizePhoneServer(u.boundBkash || '') === cleanNum;
      const b2 = normalizePhoneServer(u.boundNagad || '') === cleanNum;
      const b3 = Array.isArray(u.boundWallets) && u.boundWallets.some((w: any) => normalizePhoneServer(w.number || '') === cleanNum);
      return b1 || b2 || b3;
    });
  };

  app.get('/api/bound-numbers', (req, res) => {
    res.json({ success: true, boundNumbers: store.boundNumbers });
  });

  app.post('/api/bound-numbers/check', (req, res) => {
    const { number, userId } = req.body || {};
    const clean = normalizePhoneServer(String(number || '').trim());
    if (!clean) return res.status(400).json({ success: false, bound: false, message: 'Number required' });
    const boundElsewhere = isNumberBoundElsewhere(clean, userId);
    res.json({ success: true, bound: boundElsewhere });
  });

  const getMergedUserWalletsServer = (u: any): Array<{ id: string; type: string; number: string; accountName?: string; addedAt?: string }> => {
    const list: Array<{ id: string; type: string; number: string; accountName?: string; addedAt?: string }> = [];
    const seen = new Set<string>();
    const addUnique = (w: any) => {
      const rawNum = String(w?.number || '').trim();
      const cleanNum = normalizePhoneServer(rawNum) || rawNum.replace(/\D/g, '') || rawNum;
      if (!cleanNum || seen.has(cleanNum)) return;
      seen.add(cleanNum);
      list.push({
        id: String(w?.id || `w_${cleanNum}`),
        type: String(w?.type || 'bKash'),
        number: cleanNum,
        ...(w?.accountName ? { accountName: String(w.accountName) } : {}),
        ...(w?.addedAt ? { addedAt: String(w.addedAt) } : {})
      });
    };
    if (Array.isArray(u?.boundWallets)) {
      u.boundWallets.forEach(addUnique);
    }
    if (u?.boundBkash) {
      addUnique({ id: `legacy_bkash_${u.boundBkash}`, type: 'bKash', number: u.boundBkash });
    }
    if (u?.boundNagad) {
      addUnique({ id: `legacy_nagad_${u.boundNagad}`, type: 'Nagad', number: u.boundNagad });
    }
    return list;
  };

  app.post('/api/bound-numbers', (req, res) => {
    const { number, userId } = req.body || {};
    if (!number) return res.status(400).json({ success: false, message: 'Number is required' });
    const clean = normalizePhoneServer(String(number).trim()) || String(number).replace(/\D/g, '');
    if (isNumberBoundElsewhere(clean, userId)) {
      return res.status(409).json({
        success: false,
        message: 'This number is already registered/logged in on another account! Each bKash/Nagad number can only be linked once.'
      });
    }
    if (userId) {
      const targetUser = store.users.find((u: any) => u.id === userId || u.uid === userId);
      if (targetUser) {
        const existingWallets = getMergedUserWalletsServer(targetUser);
        const alreadySame = existingWallets.some((w) => (normalizePhoneServer(w.number) || w.number) === clean);
        if (!alreadySame && existingWallets.length >= 2) {
          return res.status(400).json({
            success: false,
            message: 'Maximum 2 withdraw wallets allowed per account! Use Modify E-Wallet Information to change an existing wallet.'
          });
        }
      }
    }
    const alreadyExists = store.boundNumbers.some(
      (item: any) => (normalizePhoneServer(typeof item === 'string' ? item : item?.number || '') || String(item || '').replace(/\D/g, '')) === clean
    );
    if (!alreadyExists) {
      store.boundNumbers.push(clean);
      saveStore(store);
    }
    res.json({ success: true });
  });

  // 5. Admin Settings & Global Gift Code Redemption API (Cached Pre-Serialized ETag)
  let settingsRespCache: { updatedAt: number; jsonStr: string; etag: string } | null = null;

  app.get('/api/settings', (req, res) => {
    const curUpd = Number(store.settings?.updatedAt || 0);
    if (!settingsRespCache || settingsRespCache.updatedAt !== curUpd) {
      const jsonStr = JSON.stringify({ success: true, settings: redactPublicSettings(store.settings) });
      settingsRespCache = {
        updatedAt: curUpd,
        jsonStr,
        etag: `W/"set-${curUpd}-${jsonStr.length}"`
      };
    }
    res.setHeader('Cache-Control', 'public, max-age=3, stale-while-revalidate=5');
    res.setHeader('ETag', settingsRespCache.etag);
    if (req.headers['if-none-match'] === settingsRespCache.etag) {
      return res.status(304).end();
    }
    res.setHeader('Content-Type', 'application/json');
    return res.send(settingsRespCache.jsonStr);
  });

  app.post('/api/settings', (req, res) => {
    const incoming = { ...(req.body?.settings || {}) };
    const rootNewPhone = req.body?.newAdminPhone ? String(req.body.newAdminPhone).trim() : '';
    const rootNewPass = req.body?.newAdminPassword ? String(req.body.newAdminPassword).trim() : '';
    const touchesSensitiveAdminFields =
      Boolean(rootNewPhone) ||
      Boolean(rootNewPass) ||
      Boolean(incoming.adminPhone) ||
      Boolean(incoming.adminPassword) ||
      Boolean(incoming.adminPhoneHash) ||
      Boolean(incoming.adminPasswordHash) ||
      'bannedIps' in incoming ||
      'mentors' in incoming ||
      'activeAdminSession' in incoming;

    if (!isAuthorizedAdminRequest(req, store.settings)) {
      if (touchesSensitiveAdminFields) {
        return res.status(403).json({ success: false, message: 'Admin authorization required' });
      }
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }

    const phoneCandidate = rootNewPhone || (incoming.adminPhone ? String(incoming.adminPhone).trim() : '');
    const passCandidate = rootNewPass || (incoming.adminPassword ? String(incoming.adminPassword).trim() : '');

    if (phoneCandidate) {
      const norm = normalizePhoneServer(phoneCandidate);
      if (norm) {
        incoming.adminPhoneHash = sha256HexServer(norm);
        incoming.adminPhoneCustom = true;
      }
    }
    if (passCandidate && passCandidate.length >= 4) {
      incoming.adminPasswordHash = sha256HexServer(passCandidate);
      incoming.adminPasswordCustom = true;
    }
    delete incoming.adminPhone;
    delete incoming.adminPassword;
    delete incoming.carromForcedUids;

    const touchesPopup =
      'popupTitle' in incoming ||
      'popupMessage' in incoming ||
      'popupImageUrl' in incoming ||
      'enableSystemPopup' in incoming;
    const { carrom: _dropCarrom, ...cleanIncomingToggles } = incoming.sectionToggles || {};
    const nextSettings = {
      ...store.settings,
      ...incoming,
      ...(incoming.sectionToggles
        ? {
            sectionToggles: {
              ...DEFAULT_STORE.settings.sectionToggles,
              ...(store.settings.sectionToggles || {}),
              ...cleanIncomingToggles
            }
          }
        : {}),
      updatedAt: Number(incoming.updatedAt || Date.now()),
      popupCustomized: touchesPopup ? true : Boolean(store.settings.popupCustomized),
      bannersCustomized:
        typeof incoming.bannersCustomized === 'boolean'
          ? incoming.bannersCustomized
          : store.settings.bannersCustomized
    };
    if (Array.isArray(nextSettings.banners)) {
      nextSettings.banners = sanitizeBannerList(nextSettings.banners);
    }
    if (Array.isArray(nextSettings.games)) {
      nextSettings.games = nextSettings.games
        .filter(
          (g: any) =>
            g &&
            g.id !== 'game_ewi_roulette' &&
            g.slug !== 'ewi-roulette' &&
            g.id !== 'game_carrom' &&
            g.slug !== 'carrom'
        )
        .map((g: any) =>
          g.id === 'game_mines'
            ? { ...g, imageUrl: '/assets/aistudio/image_9134a507.png', category: 'Slots' }
            : g
        );
    }
    store.settings = nextSettings;
    saveStore(store);
    patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
    res.json({ success: true, settings: redactPublicSettings(store.settings) });
  });

  // 5B. Live Global WinGo Bets Pool API (Syncs all mobile bets into Admin Engine Monitor)
  app.get('/api/wingo/bets', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const modeFilter = req.query.mode ? String(req.query.mode) : '';
    const periodFilter = req.query.period ? String(req.query.period) : '';
    let filtered = store.wingoBets;
    if (modeFilter) filtered = filtered.filter((b) => b.mode === modeFilter);
    if (periodFilter) filtered = filtered.filter((b) => b.periodNumber === periodFilter);
    res.json({ success: true, bets: filtered.slice(0, 250) });
  });

  app.post('/api/wingo/bet', (req, res) => {
    const b = req.body || {};
    if (!b.id || !b.periodNumber || !b.mode || !b.type || b.value === undefined) {
      return res.status(400).json({ success: false, message: 'Missing WinGo bet fields' });
    }
    const modeStr = String(b.mode || '');
    const modeDurMap: Record<string, number> = { '30s': 30, '1m': 60, '3m': 180, '5m': 300 };
    const durSec = modeDurMap[modeStr];
    if (b.timeRemaining !== undefined && Number(b.timeRemaining) <= 5) {
      return res.status(403).json({
        success: false,
        message: 'Betting closed for final 5 seconds!'
      });
    }
    if (b.timeRemaining === undefined && durSec) {
      const rem = durSec - (Math.floor(Date.now() / 1000) % durSec);
      if (rem <= 5) {
        return res.status(403).json({
          success: false,
          message: 'Betting closed for final 5 seconds!'
        });
      }
    }
    const totalBet = Number(b.totalAmount) || Number(b.amount) || 0;
    const bettor = findUserServer(b.userId, undefined, b.userPhone);
    if (bettor && getPlayableBalanceServer(bettor) < totalBet) {
      return res.status(403).json({
        success: false,
        message: 'Hold balance cannot be used for betting! Please wait for Admin release.'
      });
    }
    const sanitizedBet = {
      id: String(b.id),
      userId: String(b.userId || 'guest'),
      nickname: String(b.nickname || 'Player'),
      userPhone: String(b.userPhone || ''),
      periodNumber: String(b.periodNumber),
      mode: String(b.mode),
      type: String(b.type),
      value: b.value,
      amount: Number(b.amount) || 0,
      multiplier: Number(b.multiplier) || 1,
      totalAmount: totalBet,
      status: 'pending',
      time: String(b.time || new Date().toTimeString().slice(0, 8))
    };
    store.wingoBets = [sanitizedBet, ...store.wingoBets.filter((x) => x.id !== sanitizedBet.id)].slice(0, 500);
    saveStore(store);
    res.json({ success: true, bet: sanitizedBet });
  });

  // 5C. Energy Boost Panel API (mirrors GetPanel structure synced with live WinGo rounds & pool)
  app.get('/api/energy/panel', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const gameCodeRaw = String(req.query.gameCode || '').trim();
    const modeRaw = String(req.query.mode || '').trim().toLowerCase();
    const codeToMode: Record<string, '30s' | '1m' | '3m' | '5m'> = {
      WinGo_30S: '30s',
      WinGo_1M: '1m',
      WinGo_3M: '3m',
      WinGo_5M: '5m'
    };
    const modeToCode: Record<string, string> = {
      '30s': 'WinGo_30S',
      '1m': 'WinGo_1M',
      '3m': 'WinGo_3M',
      '5m': 'WinGo_5M'
    };
    const mode: '30s' | '1m' | '3m' | '5m' =
      codeToMode[gameCodeRaw] ||
      (['30s', '1m', '3m', '5m'].includes(modeRaw) ? (modeRaw as any) : '30s');
    const gameCode = modeToCode[mode];
    const durMap: Record<string, number> = { '30s': 30, '1m': 60, '3m': 180, '5m': 300 };
    const dur = durMap[mode] || 30;
    const nowSec = Math.floor(Date.now() / 1000);
    const computedRem = dur - (nowSec % dur);
    const timeRemaining = req.query.timeRemaining !== undefined
      ? Math.max(0, Math.min(dur, Number(req.query.timeRemaining) || computedRem))
      : computedRem;

    let periodNumber = String(req.query.period || '').trim();
    if (!periodNumber) {
      const d = new Date();
      const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
      const utcSecOfDay = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
      const dailyIdx = Math.floor(utcSecOfDay / dur) + 1;
      const offset = mode === '30s' ? 50000 : mode === '1m' ? 10000 : mode === '3m' ? 20000 : 30000;
      periodNumber = `${ymd}1000${String(offset + dailyIdx).padStart(5, '0')}`;
    }

    const userId = String(req.query.userId || '').trim();
    const roundNumberBets = (store.wingoBets || []).filter(
      (b: any) => b.periodNumber === periodNumber && b.mode === mode && b.type === 'number'
    );
    const poolByDigit = new Array(10).fill(0);
    let userWager = 0;
    let userNumBetCount = 0;

    for (const b of roundNumberBets) {
      const d = Number(b.value);
      const amt = Math.max(0, Number(b.totalAmount) || 0);
      if (Number.isInteger(d) && d >= 0 && d <= 9) {
        poolByDigit[d] += amt;
      }
      if (userId && b.userId === userId) {
        userNumBetCount += 1;
        userWager += amt;
      }
    }

    const isLocked = timeRemaining <= 5;
    const isFinalBoost = timeRemaining > 5 && timeRemaining <= 8;
    const lockSec = Math.max(0, dur - 5);
    const effectiveElapsed = isLocked ? lockSec : Math.max(0, dur - timeRemaining);
    const bucketSize = 5;
    const curBucket = effectiveElapsed < 5 ? 0 : Math.floor(effectiveElapsed / bucketSize);
    const prevBucket = curBucket <= 1 ? 0 : curBucket - 1;

    const hashSeedFn = (str: string) => {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };
    const unitFn = (s: number) => {
      const x = Math.sin(s * 0.0001 + 1.2345) * 43758.5453;
      return x - Math.floor(x);
    };

    const snapFor = (bucket: number) => {
      if (bucket <= 0) {
        return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d, idx) => ({
          digit: d,
          sharePct: 10,
          rank: idx + 1,
          poolAmount: poolByDigit[d] || 0
        }));
      }
      const weights = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
        const baseAffinity = 0.65 + unitFn(hashSeedFn(`${mode}:${periodNumber}:d${d}`)) * 0.9;
        const step = unitFn(hashSeedFn(`${mode}:${periodNumber}:b${bucket}:d${d}`));
        const prev = unitFn(hashSeedFn(`${mode}:${periodNumber}:b${Math.max(1, bucket - 1)}:d${d}`));
        const wave = 0.72 + (step * 0.65 + prev * 0.35) * 0.7;
        return Math.max(12, Math.round(100 * baseAffinity * wave + (poolByDigit[d] || 0) * 0.14));
      });
      const sumW = weights.reduce((a, b) => a + b, 0) || 1;
      const rawShares = weights.map((w) => (w / sumW) * 100);
      const floors = rawShares.map((v) => Math.max(4, Math.floor(v)));
      let rem = 100 - floors.reduce((a, b) => a + b, 0);
      const byFrac = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(
        (a, b) => rawShares[b] - Math.floor(rawShares[b]) - (rawShares[a] - Math.floor(rawShares[a]))
      );
      let c = 0;
      while (rem > 0 && c < 20) {
        floors[byFrac[c % 10]] += 1;
        rem -= 1;
        c += 1;
      }
      while (rem < 0 && c < 20) {
        const i = byFrac[9 - (c % 10)];
        if (floors[i] > 4) {
          floors[i] -= 1;
          rem += 1;
        }
        c += 1;
      }
      const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => {
        if (floors[b] !== floors[a]) return floors[b] - floors[a];
        if (weights[b] !== weights[a]) return weights[b] - weights[a];
        return a - b;
      });
      const ranks = new Array(10).fill(10);
      order.forEach((d, idx) => {
        ranks[d] = idx + 1;
      });
      return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({
        digit: d,
        sharePct: floors[d],
        rank: ranks[d],
        poolAmount: poolByDigit[d] || 0
      }));
    };

    const curSnap = snapFor(curBucket);
    const prevSnap = snapFor(prevBucket);
    const digits = curSnap.map((item) => ({
      digit: item.digit,
      sharePct: item.sharePct,
      rank: item.rank,
      rankDelta: curBucket === 0 ? 0 : (prevSnap[item.digit]?.rank ?? item.rank) - item.rank,
      poolAmount: item.poolAmount
    }));
    const sortedRank = [...digits].sort((a, b) => a.rank - b.rank);
    const userEnergy = userNumBetCount > 0 ? Math.min(100, Math.max(10, 10 + Math.floor(userWager / 50))) : 0;

    // Collect recent big winners + fallback masked jackpot entries
    const recentWonNumberBets = (store.wingoBets || [])
      .filter((b: any) => b.status === 'won' && b.type === 'number' && Number(b.winAmount || 0) >= 50)
      .slice(0, 2)
      .map((b: any) => {
        const nick = String(b.nickname || b.userId || 'USER').toUpperCase();
        const masked = nick.length > 4 ? `${nick.slice(0, 4)}****${nick.slice(-3)}` : `${nick}****WIN`;
        return { maskedUser: masked, amount: +Number(b.winAmount || 0).toFixed(2) };
      });
    const fallbackEntries = [
      { maskedUser: 'YA0Q****WZU', amount: 18618 },
      { maskedUser: 'C5AK****5I1', amount: 42132 },
      { maskedUser: 'K3O7****QY2', amount: 28832 },
      { maskedUser: 'QJSB****M6D', amount: 68674 }
    ];

    // Try live upstream Energy Boost GetPanel API for real-time numbers every 5s
    let finalDigits = digits;
    let dataSource: 'server' | 'upstream' = 'server';
    try {
      const randStr = String(Math.floor(100000000000 + Math.random() * 899999999999));
      const tsNow = Math.floor(Date.now() / 1000);
      const upstreamUrl = `https://api.ar-lottery01.com/api/Energy/GetPanel?gameCode=${encodeURIComponent(
        gameCode
      )}&language=en&random=${randStr}&timestamp=${tsNow}`;
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 3200);
      const upResp = await fetch(upstreamUrl, {
        signal: ctrl.signal,
        headers: {
          Accept: 'application/json, text/plain, */*',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
        }
      });
      clearTimeout(tid);
      if (upResp.ok) {
        const upText = await upResp.text();
        if (upText.trim().startsWith('{')) {
          const upJson = JSON.parse(upText);
          const upData = upJson?.data || upJson;
          const rawList =
            upData?.list ||
            upData?.digits ||
            upData?.numberList ||
            upData?.energyList ||
            upData?.panelList ||
            [];
          if (Array.isArray(rawList) && rawList.length >= 10) {
            const parsedDigits = rawList
              .map((entry: any, idx: number) => {
                const digitNum = Number(
                  entry?.number ?? entry?.digit ?? entry?.num ?? entry?.code ?? idx
                );
                const share = Number(
                  entry?.sharePct ?? entry?.ratio ?? entry?.percent ?? entry?.percentage ?? entry?.energy ?? 0
                );
                const normalizedShare = share > 0 && share <= 1 ? Math.round(share * 100) : Math.round(share);
                const rnk = Number(entry?.rank ?? entry?.ranking ?? idx + 1);
                return {
                  digit: Number.isInteger(digitNum) && digitNum >= 0 && digitNum <= 9 ? digitNum : idx,
                  sharePct: normalizedShare > 0 ? normalizedShare : 10,
                  rank: Number.isInteger(rnk) && rnk >= 1 && rnk <= 10 ? rnk : idx + 1,
                  rankDelta: Number(entry?.rankDelta ?? entry?.delta ?? 0) || 0,
                  poolAmount: poolByDigit[digitNum] || 0
                };
              })
              .sort((a: any, b: any) => a.digit - b.digit);
            if (parsedDigits.length === 10) {
              const allSame = parsedDigits.every((d: any) => d.sharePct === parsedDigits[0].sharePct);
              if (!allSame || curBucket === 0) {
                finalDigits = parsedDigits;
                dataSource = 'upstream';
              }
            }
          }
        }
      }
    } catch {
      // Gracefully fall back to synced server calculation
    }

    const finalSortedRank = [...finalDigits].sort((a, b) => a.rank - b.rank);

    res.json({
      success: true,
      data: {
        gameCode,
        mode,
        periodNumber,
        timeRemaining,
        durationSec: dur,
        isLocked,
        isFinalBoost,
        userEnergy,
        maxEnergy: 100,
        digits: finalDigits,
        hot3: finalSortedRank.slice(0, 3).map((d) => d.digit),
        cold3: finalSortedRank.slice(-3).reverse().map((d) => d.digit),
        jackpotFeed: [...recentWonNumberBets, ...fallbackEntries].slice(0, 4),
        source: dataSource,
        updatedAt: Date.now()
      }
    });
  });

  app.post('/api/gift-codes/redeem', (req, res) => {
    if (store.settings.giftCodeEnabled === false) {
      return res.status(403).json({ success: false, message: 'Gift Code system is currently disabled by Administrator' });
    }
    const { code, userId, userUid, phone, nickname } = req.body;
    const trimmed = String(code || '').trim().toUpperCase();
    if (!trimmed) {
      return res.status(400).json({ success: false, message: 'Please enter a gift code' });
    }

    const codes = Array.isArray(store.settings.activeGiftCodes) ? store.settings.activeGiftCodes : [];
    const targetIdx = codes.findIndex((c: any) => String(c.code || '').toUpperCase() === trimmed);

    if (targetIdx < 0) {
      return res.status(404).json({ success: false, message: 'Invalid or non-existent gift code' });
    }

    const codeItem = codes[targetIdx];
    const now = Date.now();

    if (codeItem.active === false) {
      return res.status(400).json({ success: false, message: 'This gift code is currently inactive!' });
    }

    if (codeItem.expiresAt && Number(codeItem.expiresAt) > 0 && now > Number(codeItem.expiresAt)) {
      return res.status(400).json({ success: false, message: 'This gift code has expired!' });
    }

    const maxClaims = Number(codeItem.maxClaims) || 1;
    const claimedCount = Number(codeItem.claimedCount) || 0;
    if (claimedCount >= maxClaims) {
      return res.status(400).json({ success: false, message: 'Gift code claim limit has been reached!' });
    }

    const uIdx = store.users.findIndex(
      (u) => u.id === userId || (userUid && u.uid === userUid) || (phone && normalizePhoneServer(u.phone || '') === normalizePhoneServer(phone))
    );
    const matchedServerUser = uIdx >= 0 ? store.users[uIdx] : null;
    const claimerUid = String(userUid || matchedServerUser?.uid || '').trim().toUpperCase();

    const targetUidRaw = String(codeItem.targetUid || '').trim().toUpperCase();
    if (targetUidRaw && targetUidRaw !== 'ALL') {
      const allowedUids = targetUidRaw
        .split(/[\s,;]+/)
        .map((s: string) => s.trim().toUpperCase())
        .filter(Boolean);
      if (!claimerUid || !allowedUids.includes(claimerUid)) {
        return res.status(403).json({
          success: false,
          message: 'This gift code is reserved for a specific UID and is not valid for your account.'
        });
      }
    }

    const minRequired = Number(codeItem.minRequiredBalance || 0);
    if (minRequired > 0 && matchedServerUser && Number(matchedServerUser.balance || 0) < minRequired) {
      return res.status(400).json({ success: false, message: `Minimum ৳${minRequired} balance required to claim this code!` });
    }

    const claimerKey = normalizePhoneServer(phone || '') || String(userId || '').trim();
    const claimedBy: string[] = Array.isArray(codeItem.claimedBy) ? codeItem.claimedBy : [];
    if (claimerKey && claimedBy.includes(claimerKey)) {
      return res.status(400).json({ success: false, message: 'You have already claimed this gift code!' });
    }

    const rewardType = codeItem.rewardType === 'deposit_percent' ? 'deposit_percent' : 'fixed';
    const pct = Number(codeItem.depositBonusPercent || codeItem.amount || 200);
    const reasonText = String(codeItem.reason || codeItem.note || (rewardType === 'deposit_percent' ? `${pct}% Deposit Bonus` : 'Admin Gift Bonus')).trim();

    if (rewardType === 'deposit_percent') {
      const normUserPhone = normalizePhoneServer(phone || matchedServerUser?.phone || '');
      const recentCutoff = Number(codeItem.createdAt || 0) - 24 * 60 * 60 * 1000;
      const approvedDeps = (store.deposits || []).filter((d: any) => {
        if (d.status !== 'approved') return false;
        const depPhone = normalizePhoneServer(d.userPhone || d.senderNumber || '');
        const belongs =
          (userId && d.userId === userId) ||
          (claimerUid && String(d.userId || '').toUpperCase() === claimerUid) ||
          (normUserPhone && depPhone === normUserPhone);
        if (!belongs) return false;
        const creditedList: string[] = Array.isArray(matchedServerUser?.creditedDepositBonusCodes)
          ? matchedServerUser.creditedDepositBonusCodes
          : [];
        if (creditedList.includes(`${trimmed}:${d.id}`)) return false;
        const parsedTs = Date.parse(d.time || '');
        if (Number.isFinite(parsedTs) && recentCutoff > 0 && parsedTs < recentCutoff) return false;
        return Number(d.amount || 0) > 0;
      });

      const qualifyingDep = approvedDeps[0];
      if (!qualifyingDep) {
        if (uIdx >= 0) {
          store.users[uIdx].pendingDepositBonusCode = trimmed;
          store.users[uIdx].updatedAt = Date.now();
          saveStore(store);
        }
        return res.json({
          success: true,
          pendingDeposit: true,
          code: trimmed,
          rewardType: 'deposit_percent',
          depositBonusPercent: pct,
          reason: reasonText,
          amount: 0,
          turnoverAmount: 0,
          message: `${pct}% Deposit Bonus (${trimmed}) activated! Make a deposit now — bonus will auto-credit on approval.`,
          settings: store.settings
        });
      }

      const depAmt = Number(qualifyingDep.amount || 0);
      const bonusAmount = +((depAmt * pct) / 100).toFixed(2);
      const turnoverAmount =
        codeItem.turnoverAmount && Number(codeItem.turnoverAmount) > 0
          ? Number(codeItem.turnoverAmount)
          : bonusAmount;

      const existingRecords = Array.isArray(codeItem.claimRecords) ? codeItem.claimRecords : [];
      const claimRecord = {
        userId: String(userId || 'guest'),
        uid: claimerUid || undefined,
        nickname: nickname || matchedServerUser?.nickname || String(phone || 'User'),
        contact: String(phone || ''),
        amount: bonusAmount,
        depositAmount: depAmt,
        reason: reasonText,
        time: new Date().toLocaleString()
      };

      codes[targetIdx] = {
        ...codeItem,
        claimedCount: claimedCount + 1,
        claimedBy: claimerKey ? [...claimedBy, claimerKey] : claimedBy,
        claimRecords: [claimRecord, ...existingRecords]
      };
      store.settings.activeGiftCodes = codes;

      if (uIdx >= 0) {
        const prevCredited = Array.isArray(store.users[uIdx].creditedDepositBonusCodes)
          ? store.users[uIdx].creditedDepositBonusCodes
          : [];
        store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + bonusAmount).toFixed(2);
        store.users[uIdx].turnoverRequired = +(Number(store.users[uIdx].turnoverRequired || 0) + turnoverAmount).toFixed(2);
        store.users[uIdx].lastGiftClaimTime = claimRecord.time;
        store.users[uIdx].lastGiftCode = trimmed;
        store.users[uIdx].lastGiftAmount = bonusAmount;
        store.users[uIdx].lastGiftReason = reasonText;
        store.users[uIdx].pendingDepositBonusCode = '';
        store.users[uIdx].creditedDepositBonusCodes = [...prevCredited, `${trimmed}:${qualifyingDep.id}`];
        store.users[uIdx].updatedAt = Date.now();
      }

      saveStore(store);
      return res.json({
        success: true,
        pendingDeposit: false,
        code: trimmed,
        rewardType: 'deposit_percent',
        depositBonusPercent: pct,
        depositAmount: depAmt,
        reason: reasonText,
        amount: bonusAmount,
        turnoverAmount,
        settings: store.settings
      });
    }

    const bonusAmount = Number(codeItem.amount) || 0;
    const turnoverAmount =
      codeItem.turnoverAmount !== undefined && codeItem.turnoverAmount !== null
        ? Number(codeItem.turnoverAmount)
        : bonusAmount;

    const existingRecords = Array.isArray(codeItem.claimRecords) ? codeItem.claimRecords : [];
    const claimRecord = {
      userId: String(userId || 'guest'),
      uid: claimerUid || undefined,
      nickname: nickname || matchedServerUser?.nickname || String(phone || 'User'),
      contact: String(phone || ''),
      amount: bonusAmount,
      reason: reasonText,
      time: new Date().toLocaleString()
    };

    codes[targetIdx] = {
      ...codeItem,
      claimedCount: claimedCount + 1,
      claimedBy: claimerKey ? [...claimedBy, claimerKey] : claimedBy,
      claimRecords: [claimRecord, ...existingRecords]
    };
    store.settings.activeGiftCodes = codes;

    if (uIdx >= 0) {
      store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + bonusAmount).toFixed(2);
      store.users[uIdx].turnoverRequired = +(Number(store.users[uIdx].turnoverRequired || 0) + turnoverAmount).toFixed(2);
      store.users[uIdx].lastGiftClaimTime = claimRecord.time;
      store.users[uIdx].lastGiftCode = trimmed;
      store.users[uIdx].lastGiftAmount = bonusAmount;
      store.users[uIdx].lastGiftReason = reasonText;
      store.users[uIdx].updatedAt = Date.now();
    }

    saveStore(store);
    res.json({
      success: true,
      pendingDeposit: false,
      code: trimmed,
      rewardType: 'fixed',
      reason: reasonText,
      amount: bonusAmount,
      turnoverAmount,
      settings: store.settings
    });
  });

  // 5C. Admin Two-Step Authentication & Visitor IP Access Logger
  app.get('/api/admin/access-logs', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const ip = resolveEffectiveSecurityIp(req, req.query?.ipv4 || req.headers['x-client-ipv4']);
    const intel = await inspectIpIntelligence(ip, undefined, req.headers);
    res.json({
      success: true,
      detectedIp: ip,
      ipIntel: intel,
      logs: (store.adminAccessLogs || []).slice(0, 200)
    });
  });

  app.post('/api/admin/access-logs', async (req, res) => {
    const action = req.body?.action;
    const isPrivilegedAction = action === 'login_success' || action === 'heartbeat';
    if (isPrivilegedAction && !isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const sessionId = req.body?.sessionId ? String(req.body.sessionId) : undefined;
    if (action === 'heartbeat' && sessionId) {
      const cleanSession = sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const existing = (store.adminAccessLogs || []).find((x: any) => x.sessionId === cleanSession);
      if (existing) {
        const nowMs = Date.now();
        existing.lastSeenAtMs = nowMs;
        existing.staySeconds = Math.max(0, Math.round((nowMs - (existing.enteredAtMs || nowMs)) / 1000));
        saveStore(store);
        return res.json({
          success: true,
          detectedIp: existing.ip,
          entry: existing,
          logs: []
        });
      }
    }
    const validAction =
      action === 'login_step1' || action === 'login_success' || action === 'login_failed'
        ? action
        : 'visit';
    const entry: any = recordServerAccessLog(req, validAction, req.body?.phoneAttempt, sessionId);
    try {
      const intel = await inspectIpIntelligence(entry.ip, req.body?.clientTimezone, req.headers);
      entry.isVpn = intel.isVpn;
      if (intel.vpnReason) entry.vpnReason = intel.vpnReason;
      if (intel.country) entry.country = intel.country;
      if (intel.isp) entry.isp = intel.isp;
      saveStore(store);
    } catch {}
    res.json({
      success: true,
      detectedIp: entry.ip,
      entry,
      logs: []
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const { phone, password, route, sessionId, deviceName, forceTakeover, clientPublicIpv4 } = req.body || {};
    if (route && String(route) !== '/admin-ewi777-panel-009') {
      recordServerAccessLog(req, 'login_failed', String(phone || ''));
      return res.status(403).json({ success: false, message: 'Unauthorized admin access route!' });
    }
    const rawPhone = String(phone || '').trim();
    const rawPass = String(password || '');
    const inputPhone = normalizePhoneServer(rawPhone);
    if (!inputPhone || rawPass.length < 4) {
      return res.status(400).json({ success: false, message: 'Please enter a valid Admin Phone and Password.' });
    }

    const clientIp =
      normalizeIpValue(resolveEffectiveSecurityIp(req, clientPublicIpv4 || req.headers['x-client-ipv4'])) || 'Unknown';
    const bannedIps: string[] = Array.isArray(store.settings?.bannedIps)
      ? store.settings.bannedIps.map((x: any) => normalizeIpValue(String(x)))
      : [];
    if (clientIp !== 'Unknown' && bannedIps.includes(clientIp)) {
      return res.status(403).json({ success: false, bannedIp: true, message: 'Access denied: Your IP address is blocked.' });
    }

    const candidatePhoneHashes = getCandidateAdminPhoneHashes(store.settings);
    const candidatePassHashes = getCandidateAdminPassHashes(store.settings);
    const inputPhoneHash = sha256HexServer(inputPhone);
    const inputPassHash = sha256HexServer(rawPass);

    if (!candidatePhoneHashes.includes(inputPhoneHash) || !candidatePassHashes.includes(inputPassHash)) {
      recordServerAccessLog(req, 'login_failed', inputPhone);
      return res.status(401).json({ success: false, message: 'Invalid Admin Number or Password!' });
    }

    const nowMs = Date.now();
    const resolvedDevice = String(deviceName || '').trim() || parseDeviceNameNode(String(req.headers['user-agent'] || ''));
    const active = store.settings.activeAdminSession;
    const incomingSid = String(sessionId || '').trim() || `adm_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    const isStillAlive =
      active &&
      active.sessionId &&
      active.sessionId !== incomingSid &&
      nowMs - Number(active.lastSeenAtMs || active.loggedInAtMs || 0) < SESSION_TTL_MS;

    if (isStillAlive && !forceTakeover) {
      return res.status(409).json({
        success: false,
        sessionConflict: true,
        activeSession: active,
        message: `Admin is already logged in on ${active.deviceName || 'another device'} (IP: ${active.ip || 'Unknown'}). End that session first.`
      });
    }

    const nextSession = {
      sessionId: incomingSid,
      ip: clientIp,
      deviceName: resolvedDevice,
      loggedInAt: new Date(nowMs).toLocaleString('en-GB'),
      loggedInAtMs: nowMs,
      lastSeenAtMs: nowMs
    };
    store.settings.activeAdminSession = nextSession;
    store.settings.updatedAt = nowMs;
    saveStore(store);
    patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
    recordServerAccessLog(req, 'login_success', inputPhone);
    const sessionToken = crypto
      .createHmac('sha256', ADMIN_2FA_SECRET)
      .update(`ADMIN_SESSION:${inputPhoneHash}:${incomingSid}:${Math.floor(nowMs / 86400000)}`)
      .digest('hex')
      .slice(0, 32);
    res.json({
      success: true,
      requires2FA: false,
      sessionToken,
      sessionId: incomingSid,
      activeSession: nextSession,
      message: 'Admin authenticated'
    });
  });

  app.get('/api/admin/sessions', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const nowMs = Date.now();
    const active = store.settings.activeAdminSession || null;
    const valid =
      active && nowMs - Number(active.lastSeenAtMs || active.loggedInAtMs || 0) < SESSION_TTL_MS ? active : null;
    res.json({ success: true, activeSession: valid });
  });

  app.post('/api/admin/sessions', (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const { action, sessionId } = req.body || {};
    const nowMs = Date.now();
    const active = store.settings.activeAdminSession || null;
    const valid =
      active && nowMs - Number(active.lastSeenAtMs || active.loggedInAtMs || 0) < SESSION_TTL_MS ? active : null;

    if (action === 'kick' || action === 'logout') {
      if (action === 'logout' && valid && sessionId && valid.sessionId !== sessionId) {
        return res.json({ success: true, activeSession: valid });
      }
      store.settings.activeAdminSession = null;
      store.settings.updatedAt = nowMs;
      saveStore(store);
      patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
      return res.json({ success: true, activeSession: null, kicked: action === 'kick' });
    }
    if (action === 'heartbeat') {
      if (valid && sessionId && valid.sessionId !== sessionId) {
        return res.status(409).json({
          success: false,
          kicked: true,
          activeSession: valid,
          message: 'Your admin session was ended.'
        });
      }
      if (valid && (!sessionId || valid.sessionId === sessionId)) {
        store.settings.activeAdminSession = { ...valid, lastSeenAtMs: nowMs };
        saveStore(store);
        return res.json({ success: true, activeSession: store.settings.activeAdminSession });
      }
      return res.json({ success: true, activeSession: valid });
    }
    res.status(400).json({ success: false, message: 'Unsupported session action' });
  });

  // 5D. Mentor Governance & Strict 7-Feature API (Zero money amounts/totals exposed, synced with Firestore)
  const isUserMentorEligibleServer = (u: any): boolean => {
    if (!u || u.isBanned) return false;
    if (u.isMentor === true) return true;
    const norm = normalizePhoneServer(String(u.phone || ''));
    return u.role === 'ADMIN' || u.uid === 'ADMIN001' || norm === '0199';
  };

  let lastMentorDataFbHydrateAt = 0;

  const fetchAndMergeUserForMentorServer = async (
    targetId?: string,
    targetUid?: string,
    targetPhone?: string
  ): Promise<any | null> => {
    const cleanId = String(targetId || '').trim();
    const cleanUid = String(targetUid || '').trim();
    const normP = normalizePhoneServer(String(targetPhone || ''));

    const localIdx = (store.users || []).findIndex(
      (x: any) =>
        (cleanId && (x.id === cleanId || x.uid === cleanId)) ||
        (cleanUid && x.uid === cleanUid) ||
        (normP && normalizePhoneServer(x.phone || '') === normP)
    );
    const localUser = localIdx >= 0 ? store.users[localIdx] : null;

    let fbDoc: any = null;
    if (cleanId) {
      fbDoc = (await getFirestoreDoc('users', cleanId).catch(() => null)) as any;
      if (!fbDoc) {
        const sanitized = cleanId.replace(/[^a-zA-Z0-9_-]/g, '_');
        if (sanitized !== cleanId) {
          fbDoc = (await getFirestoreDoc('users', sanitized).catch(() => null)) as any;
        }
      }
    }
    if (!fbDoc && (cleanUid || (localUser && localUser.uid))) {
      const uidLookup = cleanUid || String(localUser.uid);
      const qUid = await runFirestoreQuery({
        from: [{ collectionId: 'users' }],
        where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: uidLookup } } },
        limit: 1
      }).catch(() => []);
      if (qUid[0]?.data) fbDoc = { ...qUid[0].data, id: String(qUid[0].data.id || qUid[0].id) };
    }
    if (!fbDoc && (normP || (localUser && localUser.phone))) {
      const phoneLookup = normP || normalizePhoneServer(String(localUser.phone || ''));
      if (phoneLookup) {
        const qPh = await runFirestoreQuery({
          from: [{ collectionId: 'users' }],
          where: { fieldFilter: { field: { fieldPath: 'phone' }, op: 'EQUAL', value: { stringValue: phoneLookup } } },
          limit: 1
        }).catch(() => []);
        if (qPh[0]?.data) fbDoc = { ...qPh[0].data, id: String(qPh[0].data.id || qPh[0].id) };
      }
    }
    if (!fbDoc && !localUser) {
      const fbList = await listFirestoreCollection('users', 400).catch(() => []);
      const found = fbList.find((row: any) => {
        const d = row.data || {};
        return (
          (cleanId && (row.id === cleanId || d.id === cleanId || d.uid === cleanId)) ||
          (cleanUid && d.uid === cleanUid) ||
          (normP && normalizePhoneServer(d.phone || '') === normP)
        );
      });
      if (found?.data) fbDoc = { ...found.data, id: String(found.data.id || found.id) };
    }

    let merged: any = null;
    if (localUser && fbDoc) {
      const localTs = Number(localUser.updatedAt || 0);
      const fbTs = Number(fbDoc.updatedAt || 0);
      merged = fbTs >= localTs ? { ...localUser, ...fbDoc, id: String(fbDoc.id || localUser.id) } : { ...fbDoc, ...localUser, id: String(localUser.id || fbDoc.id) };
    } else {
      merged = fbDoc || localUser;
    }

    if (merged) {
      if (localIdx >= 0) {
        store.users[localIdx] = merged;
      } else {
        store.users.push(merged);
      }
      saveStore(store);
    }
    return merged;
  };

  const resolveAuthorizedMentor = async (
    _settingsDoc: Record<string, any>,
    mentorId: string,
    token: string,
    _clientIp: string
  ): Promise<any | null> => {
    const cleanId = String(mentorId || '').trim();
    if (!cleanId || !token || !cleanId.startsWith('usr_mnt_')) return null;

    const targetUserId = cleanId.slice(8);
    if (!targetUserId) return null;
    if (signMentorToken(cleanId, 'USER_MENTOR_AUTH') !== token) return null;

    const u =
      (await fetchAndMergeUserForMentorServer(targetUserId, targetUserId)) ||
      (targetUserId === 'ADMIN001'
        ? { id: 'ADMIN001', uid: 'ADMIN001', phone: '0199', nickname: 'Super Admin', role: 'ADMIN', isMentor: true }
        : null);
    if (!isUserMentorEligibleServer(u)) return null;

    return {
      id: cleanId,
      userId: u.id,
      name: String(u.nickname || 'Mentor'),
      username: String(u.phone || u.uid || u.id),
      giftCodeBudget: Number(u.mentorBudget ?? 5000),
      giftCodeSpent: Number(u.mentorSpent ?? 0),
      isAssignedUserMentor: true
    };
  };

  app.post('/api/mentor/login', async (req, res) => {
    const clientIp = normalizeIpValue(resolveBestClientIp(req, req.body?.clientPublicIp)) || 'Unknown';
    const settingsDoc = await getSyncedMentorSettingsDoc();

    const autoUserId = String(req.body?.userId || '').trim();
    const autoUserUid = String(req.body?.userUid || '').trim();
    const autoUserPhone = String(req.body?.userPhone || '').trim();
    if (!autoUserId && !autoUserUid && !autoUserPhone) {
      return res.status(403).json({
        success: false,
        message: 'Mentor Panel is restricted to assigned Mentor user IDs only. Please open from your authorized Account.'
      });
    }

    const adminReqOk = isAuthorizedAdminRequest(req, store.settings);
    let matchedUser = await fetchAndMergeUserForMentorServer(autoUserId, autoUserUid, autoUserPhone);
    if (!matchedUser && (adminReqOk || autoUserId === 'ADMIN001' || normalizePhoneServer(autoUserPhone) === '0199')) {
      if (adminReqOk) {
        matchedUser = { id: 'ADMIN001', uid: 'ADMIN001', phone: '0199', nickname: 'Super Admin', role: 'ADMIN', isMentor: true };
      }
    }
    if (!matchedUser || !isUserMentorEligibleServer(matchedUser)) {
      return res.status(403).json({
        success: false,
        message: matchedUser?.isBanned
          ? 'Account is banned.'
          : 'Your account has not been assigned Mentor access by Admin.'
      });
    }

    const userMentorId = `usr_mnt_${matchedUser.id}`;
    const nowMs = Date.now();
    const nextLogs = [
      {
        id: `mlog_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        mentorId: userMentorId,
        mentorName: String(matchedUser.nickname || 'Mentor'),
        mentorUsername: String(matchedUser.uid || matchedUser.phone || matchedUser.id),
        ip: clientIp,
        action: 'login_success',
        detail: `Assigned Mentor ID signed in (UID: ${matchedUser.uid || matchedUser.id})`,
        time: new Date(nowMs).toLocaleString('en-GB'),
        timestamp: nowMs
      },
      ...(Array.isArray(settingsDoc.mentorLogs) ? settingsDoc.mentorLogs : [])
    ].slice(0, 300);
    store.settings.mentorLogs = nextLogs;
    store.settings.updatedAt = nowMs;
    saveStore(store);

    return res.json({
      success: true,
      token: signMentorToken(userMentorId, 'USER_MENTOR_AUTH'),
      mentor: {
        id: userMentorId,
        userId: matchedUser.id,
        name: String(matchedUser.nickname || 'Mentor'),
        username: String(matchedUser.uid || matchedUser.phone || matchedUser.id),
        giftCodeBudget: Number((matchedUser as any).mentorBudget ?? 5000),
        giftCodeSpent: Number((matchedUser as any).mentorSpent ?? 0)
      }
    });
  });

  app.post('/api/mentor/data', async (req, res) => {
    const clientIp = normalizeIpValue(resolveBestClientIp(req, req.body?.clientPublicIp)) || 'Unknown';
    const { mentorId, token } = req.body || {};
    const settingsDoc = await getSyncedMentorSettingsDoc();
    const mentor = await resolveAuthorizedMentor(settingsDoc, String(mentorId || ''), String(token || ''), clientIp);
    if (!mentor) {
      return res.status(401).json({ success: false, message: 'Mentor session expired or access revoked.' });
    }
    const shouldHydrateFromFb =
      Date.now() - lastMentorDataFbHydrateAt > 60000 || (store.users || []).length === 0;
    const [fbUsers, fbWithdraws, fbDeposits, fbMsgs, fbRefs] = shouldHydrateFromFb
      ? await Promise.all([
          listFirestoreCollection('users', 400).catch(() => []),
          listFirestoreCollection('withdraws', 250).catch(() => []),
          listFirestoreCollection('deposits', 300).catch(() => []),
          listFirestoreCollection('supportMessages', 400).catch(() => []),
          listFirestoreCollection('referrals', 500).catch(() => [])
        ]).then((resArr) => {
          lastMentorDataFbHydrateAt = Date.now();
          return resArr;
        })
      : [[], [], [], [], []];
    const userMap = new Map<string, any>();
    (store.users || []).forEach((u: any) => {
      if (u?.id) userMap.set(String(u.id), u);
    });
    fbUsers.forEach(({ id, data }) => {
      userMap.set(String(data.id || id), { ...userMap.get(String(data.id || id)), ...data, id: data.id || id });
    });
    const mergedUsers = Array.from(userMap.values());

    const wdMap = new Map<string, any>();
    (store.withdraws || []).forEach((w: any) => {
      if (w?.id) wdMap.set(String(w.id), w);
    });
    fbWithdraws.forEach(({ id, data }) => {
      wdMap.set(String(data.id || id), { ...wdMap.get(String(data.id || id)), ...data, id: data.id || id });
    });
    const mergedWithdraws = Array.from(wdMap.values());

    const depMap = new Map<string, any>();
    (store.deposits || []).forEach((d: any) => {
      if (d?.id) depMap.set(String(d.id), d);
    });
    fbDeposits.forEach(({ id, data }) => {
      depMap.set(String(data.id || id), { ...depMap.get(String(data.id || id)), ...data, id: data.id || id });
    });
    const mergedDeposits = Array.from(depMap.values());

    const refMap = new Map<string, any>();
    (store.referrals || []).forEach((r: any) => {
      if (r?.id) refMap.set(String(r.id), r);
    });
    fbRefs.forEach(({ id, data }) => {
      refMap.set(String(data.id || id), { ...refMap.get(String(data.id || id)), ...data, id: data.id || id });
    });
    const mergedRefs = Array.from(refMap.values());

    const msgMap = new Map<string, any>();
    (store.supportMessages || []).forEach((m: any) => {
      if (m?.id) msgMap.set(String(m.id), m);
    });
    fbMsgs.forEach(({ id, data }) => {
      msgMap.set(String(data.id || id), { ...msgMap.get(String(data.id || id)), ...data, id: data.id || id });
    });
    const mergedMsgs = Array.from(msgMap.values()).sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0)).slice(-400);

    const ipPeersMap = new Map<string, string[]>();
    mergedUsers.forEach((u) => {
      if (u?.isDemo) return;
      const uidLabel = String(u.uid || u.id || '');
      const rawIps = [u.lastIp, u.registeredIp, ...(Array.isArray(u.ipHistory) ? u.ipHistory : [])];
      const uniq = new Set(rawIps.map((x: any) => isValidPublicIpString(x)).filter(Boolean));
      uniq.forEach((ip) => {
        const list = ipPeersMap.get(ip) || [];
        if (uidLabel && !list.includes(uidLabel)) list.push(uidLabel);
        ipPeersMap.set(ip, list);
      });
    });

    const enrichedUsers = mergedUsers.map((u) => {
      const regIpClean = normalizeIpValue(String(u.registeredIp || ''));
      const lastIpClean = normalizeIpValue(String(u.lastIp || ''));
      const primaryIp =
        isValidPublicIpString(lastIpClean) ||
        isValidPublicIpString(regIpClean) ||
        lastIpClean ||
        regIpClean ||
        'Unknown';
      const userPublicIps = Array.from(
        new Set(
          [lastIpClean, regIpClean, ...(Array.isArray(u.ipHistory) ? u.ipHistory : [])]
            .map((x: any) => isValidPublicIpString(x))
            .filter(Boolean)
        )
      );
      const sameIpPeerSet = new Set<string>();
      for (const pubIp of userPublicIps) {
        for (const peerUid of ipPeersMap.get(pubIp) || []) {
          sameIpPeerSet.add(peerUid);
        }
      }
      const sameIpUids = u?.isDemo ? [] : Array.from(sameIpPeerSet);
      const teamAudit = auditSalaryDownlineIpVpnServer(u, mergedUsers, mergedRefs, mergedDeposits);
      return {
        id: u.id,
        uid: u.uid || '',
        nickname: u.nickname || 'Member',
        phone: u.phone || u.email || '',
        balance: Number(u.balance || 0),
        lockedBalance: Number(u.lockedBalance || 0),
        totalDeposited: Number(u.totalDeposited || 0),
        totalWithdrawn: Number(u.totalWithdrawn || 0),
        vipLevel: Number(u.vipLevel || 0),
        inviteCode: u.inviteCode || '',
        referredBy: u.referredBy || '',
        registeredIp: regIpClean || primaryIp || 'Unknown',
        lastIp: primaryIp || 'Unknown',
        deviceName: u.deviceName || 'Unknown Device',
        isVpn: Boolean(u.isVpn),
        vpnReason: u.vpnReason || '',
        ipCountry: u.ipCountry || '',
        ipIsp: u.ipIsp || '',
        sameIpCount: u?.isDemo ? 0 : Math.max(1, sameIpUids.length),
        sameIpUids,
        hasHoldingBalance: Number(u.lockedBalance || 0) > 0,
        turnoverRequired: Number(u.turnoverRequired || 0),
        turnoverCompleted: Number(u.turnoverCompleted || 0),
        l1Depositors: teamAudit.l1Depositors,
        l2Depositors: teamAudit.l2Depositors,
        l3Depositors: teamAudit.l3Depositors,
        totalDepositors: teamAudit.totalDepositors,
        l1Deposit: teamAudit.l1Deposit,
        l2Deposit: teamAudit.l2Deposit,
        l3Deposit: teamAudit.l3Deposit,
        totalTeamDeposit: teamAudit.totalTeamDeposit,
        allLevels25Ok: teamAudit.allLevels25Ok,
        teamDirty: teamAudit.dirty,
        teamDirtyReasons: teamAudit.reasons,
        createdAt: u.createdAt || '',
        lastLogin: u.lastLogin || '',
        isBanned: Boolean(u.isBanned)
      };
    });
    const mentorWithdraws = mergedWithdraws
      .map((w) => ({
        id: w.id,
        orderId: w.orderId || w.id,
        userId: w.userId,
        userName: w.userName,
        userPhone: w.userPhone,
        amount: Number(w.amount || 0),
        ...(w.usdAmount !== undefined ? { usdAmount: Number(w.usdAmount || 0) } : {}),
        method: w.method,
        number: w.number,
        status: w.status,
        time: w.time,
        createdAtMs: w.createdAtMs || 0,
        adminNote: w.adminNote || '',
        rejectionReason: w.rejectionReason || '',
        userMessage: w.userMessage || ''
      }))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    const todayYmd = new Date().toISOString().slice(0, 10);
    const todayRegistrationsCount = mergedUsers.filter((u) => String(u.createdAt || '').startsWith(todayYmd)).length;
    const binarySet = new Set<string>();
    const mfsSet = new Set<string>();
    mergedDeposits.forEach((d) => {
      if (d.status !== 'approved') return;
      const key = String(d.userId || d.userPhone || d.id);
      const m = String(d.method || '').toLowerCase();
      if (m === 'usdt' || m.includes('binary')) binarySet.add(key);
      else if (m === 'bkash' || m === 'nagad' || m === 'rocket') mfsSet.add(key);
    });
    const myGiftCodes = (Array.isArray(settingsDoc.activeGiftCodes) ? settingsDoc.activeGiftCodes : []).filter(
      (g: any) => g.createdByMentorId === mentor.id
    );
    res.json({
      success: true,
      mentor: {
        id: mentor.id,
        userId: mentor.userId,
        name: mentor.name,
        username: mentor.username,
        giftCodeBudget: Number(mentor.giftCodeBudget || 0),
        giftCodeSpent: Number(mentor.giftCodeSpent || 0)
      },
      countsOnly: {
        todayRegistrationsCount,
        binaryDepositorsCount: binarySet.size,
        bkashNagadDepositorsCount: mfsSet.size
      },
      users: enrichedUsers,
      withdraws: mentorWithdraws,
      supportMessages: mergedMsgs,
      giftCodes: myGiftCodes
    });
  });

  app.post('/api/mentor/action', async (req, res) => {
    const clientIp = normalizeIpValue(extractClientIp(req)) || 'Unknown';
    const { mentorId, token, op } = req.body || {};
    const settingsDoc = await getSyncedMentorSettingsDoc();
    const mentors: any[] = Array.isArray(settingsDoc.mentors) ? settingsDoc.mentors : [];
    const mentor = await resolveAuthorizedMentor(settingsDoc, String(mentorId || ''), String(token || ''), clientIp);
    if (!mentor) {
      return res.status(401).json({ success: false, message: 'Mentor session expired or access revoked.' });
    }
    const nowMs = Date.now();
    const nowStr = new Date(nowMs).toLocaleString('en-GB');
    const pushLog = async (action: string, detail: string, extra?: Record<string, any>, extraSettings?: Record<string, any>) => {
      const nextLogs = [
        {
          id: `mlog_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          mentorId: mentor.id,
          mentorName: mentor.name,
          mentorUsername: mentor.username,
          ip: clientIp,
          action,
          detail,
          time: nowStr,
          timestamp: nowMs,
          ...(extra || {})
        },
        ...(Array.isArray(settingsDoc.mentorLogs) ? settingsDoc.mentorLogs : [])
      ].slice(0, 300);
      const nextSettings = {
        ...settingsDoc,
        ...(extraSettings || {}),
        mentorLogs: nextLogs,
        updatedAt: nowMs
      };
      store.settings = { ...store.settings, ...nextSettings };
      saveStore(store);
      await patchFirestoreDoc('appConfig', 'settings', nextSettings).catch(() => false);
    };

    if (op === 'support_reply') {
      const { userId, userUid, userNickname, userPhone, text, imageUrl, channel } = req.body;
      if (!userId || (!String(text || '').trim() && !imageUrl)) {
        return res.status(400).json({ success: false, message: 'Message or image required' });
      }
      const latestUserMsg = [...(store.supportMessages || [])]
        .reverse()
        .find((m: any) => m && m.userId === String(userId));
      const requestedChannel = channel || latestUserMsg?.channel || 'mentor_chat';
      const resolvedChannel: 'support' | 'agent_line' | 'mentor_chat' =
        requestedChannel === 'agent_line'
          ? 'agent_line'
          : requestedChannel === 'support'
          ? 'support'
          : 'mentor_chat';
      const msg = {
        id: `cs_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        userId: String(userId),
        userUid: String(userUid || ''),
        userNickname: String(userNickname || 'Member'),
        userPhone: String(userPhone || ''),
        sender: 'admin',
        channel: resolvedChannel,
        repliedByRole: 'mentor',
        repliedByName: mentor.name,
        text: String(text || '').trim().slice(0, 4000),
        ...(typeof imageUrl === 'string' && imageUrl.startsWith('data:image/') ? { imageUrl: imageUrl.slice(0, 320000) } : {}),
        time: new Date(nowMs).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
        timestamp: nowMs
      };
      store.supportMessages = [...store.supportMessages, msg].slice(-500);
      saveStore(store);
      await patchFirestoreDoc('supportMessages', msg.id, msg).catch(() => false);
      await pushLog('support_reply', `Replied to chat (${userUid || userId}): ${msg.text.slice(0, 80)}`, { targetUid: String(userUid || userId) });
      return res.json({ success: true, message: msg });
    }

    if (op === 'withdraw_update') {
      const { withdrawId, status, note } = req.body;
      if (status !== 'processing' && status !== 'rejected') {
        return res.status(403).json({ success: false, message: 'Mentors can only set Processing or Rejected.' });
      }
      const wdLocal = (store.withdraws || []).find((w) => w.id === withdrawId || w.orderId === withdrawId);
      const wdFb = await getFirestoreDoc('withdraws', String(withdrawId || '')).catch(() => null);
      const wd = wdFb || wdLocal;
      if (!wd) return res.status(404).json({ success: false, message: 'Withdraw not found' });
      if (wd.status === 'completed') return res.status(400).json({ success: false, message: 'Already completed' });
      const prevSt = wd.status;
      const cleanNote = String(note || '').trim() || (status === 'rejected' ? 'আপনি কিছুক্ষণ পর আবার চেষ্টা করুন ধন্যবাদ' : 'Processing by Mentor');
      const updatedWd = {
        ...wd,
        status,
        adminNote: cleanNote,
        ...(status === 'rejected' ? { rejectionReason: cleanNote, userMessage: cleanNote } : {})
      };
      if (wdLocal) Object.assign(wdLocal, updatedWd);
      await patchFirestoreDoc('withdraws', String(wd.id || withdrawId), updatedWd).catch(() => false);
      if (status === 'rejected' && prevSt !== 'rejected') {
        const uLocal = (store.users || []).find((x) => x.id === wd.userId || x.uid === wd.userId);
        const uFb = await getFirestoreDoc('users', String(wd.userId || '')).catch(() => null);
        const targetUser = uFb || uLocal;
        if (targetUser) {
          const nextBal = +(Number(targetUser.balance || 0) + Number(wd.amount || 0)).toFixed(2);
          if (uLocal) {
            uLocal.balance = nextBal;
            uLocal.updatedAt = nowMs;
          }
          await patchFirestoreDoc('users', String(targetUser.id || wd.userId), {
            ...targetUser,
            balance: nextBal,
            updatedAt: nowMs
          }).catch(() => false);
        }
      }
      saveStore(store);
      await pushLog('withdraw_updated', `Marked withdrawal ${wd.orderId || withdrawId} as ${status.toUpperCase()} (${cleanNote})`, { targetUid: String(wd.userId || '') });
      return res.json({ success: true });
    }

    if (op === 'release_holding') {
      const targetKey = String(req.body?.userId || '');
      const uLocal = (store.users || []).find((x) => x.id === targetKey || x.uid === targetKey);
      const uFb = await getFirestoreDoc('users', targetKey).catch(() => null);
      const u = uFb || uLocal;
      if (!u) return res.status(404).json({ success: false, message: 'User not found' });
      const curLocked = Math.max(0, Number(u.lockedBalance || 0));
      const reqAmt = Number(req.body?.amount);
      const releaseAmt = reqAmt > 0 ? Math.min(curLocked, +reqAmt.toFixed(2)) : curLocked;
      const nextLocked = Math.max(0, +(curLocked - releaseAmt).toFixed(2));
      const addTurnover = Math.max(0, +(Number(req.body?.addTurnover || 0) || 0).toFixed(2));
      const nextTurnoverRequired = +(Math.max(0, Number(u.turnoverRequired || 0)) + addTurnover).toFixed(2);
      if (uLocal) {
        uLocal.lockedBalance = nextLocked;
        uLocal.turnoverRequired = nextTurnoverRequired;
        uLocal.updatedAt = nowMs;
      }
      saveStore(store);
      await patchFirestoreDoc('users', String(u.id || targetKey), {
        ...u,
        lockedBalance: nextLocked,
        turnoverRequired: nextTurnoverRequired,
        updatedAt: nowMs
      }).catch(() => false);
      await pushLog(
        'holding_released',
        `Released ৳${releaseAmt.toFixed(2)} holding balance for UID ${u.uid || u.id} (remaining: ৳${nextLocked.toFixed(2)}${addTurnover > 0 ? `, +৳${addTurnover.toFixed(2)} turnover` : ''})`,
        { targetUid: String(u.uid || u.id), amount: releaseAmt }
      );
      return res.json({ success: true, lockedBalance: nextLocked, releasedAmount: releaseAmt, turnoverRequired: nextTurnoverRequired });
    }

    if (op === 'hold_balance') {
      const targetKey = String(req.body?.userId || '');
      const uLocal = (store.users || []).find((x) => x.id === targetKey || x.uid === targetKey);
      const uFb = await getFirestoreDoc('users', targetKey).catch(() => null);
      const u = uFb || uLocal;
      if (!u) return res.status(404).json({ success: false, message: 'User not found' });
      const curBal = Math.max(0, Number(u.balance || 0));
      const reqAmt = Number(req.body?.amount);
      const holdAmt = reqAmt > 0 ? Math.min(curBal, +reqAmt.toFixed(2)) : curBal;
      if (holdAmt <= 0) {
        return res.status(400).json({ success: false, message: 'No available balance to hold' });
      }
      const nextLocked = +(Math.max(0, Number(u.lockedBalance || 0)) + holdAmt).toFixed(2);
      if (uLocal) {
        uLocal.lockedBalance = nextLocked;
        uLocal.updatedAt = nowMs;
      }
      saveStore(store);
      await patchFirestoreDoc('users', String(u.id || targetKey), {
        ...u,
        lockedBalance: nextLocked,
        updatedAt: nowMs
      }).catch(() => false);
      await pushLog('holding_applied', `Held ৳${holdAmt.toFixed(2)} balance for UID ${u.uid || u.id}`, {
        targetUid: String(u.uid || u.id),
        amount: holdAmt
      });
      return res.json({ success: true, lockedBalance: nextLocked });
    }

    if (op === 'toggle_ban') {
      const targetKey = String(req.body?.userId || '');
      const uLocal = (store.users || []).find((x) => x.id === targetKey || x.uid === targetKey);
      const uFb = await getFirestoreDoc('users', targetKey).catch(() => null);
      const u = uFb || uLocal;
      if (!u) return res.status(404).json({ success: false, message: 'User not found' });
      const nextBanned = req.body?.isBanned !== undefined ? Boolean(req.body.isBanned) : !Boolean(u.isBanned);
      const reason = String(req.body?.banReason || '').trim() || (nextBanned ? `Restricted by Mentor ${mentor.name}` : '');
      if (uLocal) {
        uLocal.isBanned = nextBanned;
        uLocal.banReason = reason;
        uLocal.updatedAt = nowMs;
      }
      saveStore(store);
      await patchFirestoreDoc('users', String(u.id || targetKey), {
        ...u,
        isBanned: nextBanned,
        banReason: reason,
        updatedAt: nowMs
      }).catch(() => false);
      await pushLog('user_ban_toggled', `${nextBanned ? 'Banned' : 'Unbanned'} UID ${u.uid || u.id}`, {
        targetUid: String(u.uid || u.id)
      });
      return res.json({ success: true, isBanned: nextBanned });
    }

    if (op === 'toggle_lock') {
      const targetKey = String(req.body?.userId || '');
      const uLocal = (store.users || []).find((x) => x.id === targetKey || x.uid === targetKey);
      const uFb = await getFirestoreDoc('users', targetKey).catch(() => null);
      const u = uFb || uLocal;
      if (!u) return res.status(404).json({ success: false, message: 'User not found' });
      const nextLocked = req.body?.isLocked !== undefined ? Boolean(req.body.isLocked) : !Boolean(u.isLocked);
      const reason = String(req.body?.lockReason || '').trim() || (nextLocked ? `Locked by Mentor ${mentor.name}` : '');
      const lockFields = nextLocked
        ? { isLocked: true, lockReason: reason, lockedAt: new Date(nowMs).toISOString(), lockedAtMs: nowMs, updatedAt: nowMs }
        : {
            isLocked: false,
            lockReason: '',
            lockedAt: '',
            lockedAtMs: 0,
            activeSessionId: '',
            activeSessionSeenAtMs: 0,
            activeSessionPlayAtMs: 0,
            activeSessionGame: '',
            updatedAt: nowMs
          };
      if (uLocal) Object.assign(uLocal, lockFields);
      saveStore(store);
      await patchFirestoreDoc('users', String(u.id || targetKey), { ...u, ...lockFields }).catch(() => false);
      await pushLog('user_lock_toggled', `${nextLocked ? 'Locked' : 'Unlocked'} UID ${u.uid || u.id}`, {
        targetUid: String(u.uid || u.id)
      });
      return res.json({ success: true, isLocked: nextLocked });
    }

    if (op === 'adjust_turnover') {
      const targetKey = String(req.body?.userId || '');
      const uLocal = (store.users || []).find((x) => x.id === targetKey || x.uid === targetKey);
      const uFb = await getFirestoreDoc('users', targetKey).catch(() => null);
      const u = uFb || uLocal;
      if (!u) return res.status(404).json({ success: false, message: 'User not found' });
      const nextReq = Math.max(0, Number(req.body?.turnoverRequired ?? u.turnoverRequired ?? 0));
      const nextComp = Math.max(0, Number(req.body?.turnoverCompleted ?? u.turnoverCompleted ?? 0));
      if (uLocal) {
        uLocal.turnoverRequired = nextReq;
        uLocal.turnoverCompleted = nextComp;
        uLocal.updatedAt = nowMs;
      }
      saveStore(store);
      await patchFirestoreDoc('users', String(u.id || targetKey), {
        ...u,
        turnoverRequired: nextReq,
        turnoverCompleted: nextComp,
        updatedAt: nowMs
      }).catch(() => false);
      await pushLog('turnover_adjusted', `Adjusted turnover for UID ${u.uid || u.id} (Req ৳${nextReq})`, { targetUid: String(u.uid || u.id) });
      return res.json({ success: true });
    }

    if (op === 'create_gift_code') {
      const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const amount = Math.max(1, Number(req.body?.amount) || 0);
      const maxClaims = Math.max(1, Math.floor(Number(req.body?.maxClaims) || 1));
      const turnoverAmount = Math.max(0, Number(req.body?.turnoverAmount) || amount);
      const targetUid = String(req.body?.targetUid || '').trim().toUpperCase();
      const reason = String(req.body?.reason || `Mentor Gift (${mentor.name})`).trim();
      const existing: any[] = Array.isArray(settingsDoc.activeGiftCodes) ? settingsDoc.activeGiftCodes : [];
      if (existing.some((c) => String(c.code || '').toUpperCase() === code)) {
        return res.status(409).json({ success: false, message: 'Gift code already exists!' });
      }
      const totalCost = +(amount * maxClaims).toFixed(2);
      const budget = Number(mentor.giftCodeBudget || 0);
      const spent = Number(mentor.giftCodeSpent || 0);
      if (spent + totalCost > budget) {
        return res.status(403).json({ success: false, message: `Insufficient Mentor Budget! Remaining: ৳${Math.max(0, budget - spent).toFixed(2)}` });
      }
      const newGift = {
        code,
        rewardType: 'fixed',
        amount,
        maxClaims,
        claimedCount: 0,
        turnoverAmount,
        createdAt: nowMs,
        claimedBy: [],
        active: true,
        ...(targetUid ? { targetUid } : {}),
        reason,
        note: `Created by Mentor ${mentor.name}`,
        createdByMentorId: mentor.id,
        createdByMentorName: mentor.name,
        claimRecords: []
      };
      const nextSpent = +(spent + totalCost).toFixed(2);
      const nextMentors = mentors.map((m) => (m.id === mentor.id ? { ...m, giftCodeSpent: nextSpent } : m));
      if (mentor.isAssignedUserMentor && mentor.userId) {
        const uLocal = (store.users || []).find((x: any) => x.id === mentor.userId);
        if (uLocal) {
          (uLocal as any).mentorSpent = nextSpent;
          uLocal.updatedAt = nowMs;
          saveStore(store);
          await patchFirestoreDoc('users', String(uLocal.id), { ...uLocal, mentorSpent: nextSpent, updatedAt: nowMs }).catch(() => false);
        }
      }
      await pushLog('gift_code_created', `Created Gift Code ${code} (৳${amount} × ${maxClaims} = ৳${totalCost})`, { code, amount: totalCost, targetUid }, {
        activeGiftCodes: [newGift, ...existing],
        mentors: nextMentors
      });
      return res.json({ success: true, giftCode: newGift, giftCodeSpent: nextSpent });
    }

    if (op === 'send_notice') {
      const { targetUid, title, message } = req.body;
      const cleanTitle = String(title || '').trim();
      const cleanMessage = String(message || '').trim();
      if (!cleanTitle || !cleanMessage) {
        return res.status(400).json({ success: false, message: 'Title and message are required.' });
      }
      let resolvedUserId = 'ALL';
      if (targetUid && String(targetUid).trim().toUpperCase() !== 'ALL') {
        const cleanUid = String(targetUid).trim().toUpperCase();
        const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
        const allCandidates = [...(store.users || []), ...fbUsers.map((x) => x.data)];
        const matchedUser = allCandidates.find(
          (u: any) =>
            String(u.uid || '').toUpperCase() === cleanUid ||
            String(u.id || '').toUpperCase() === cleanUid ||
            String(u.phone || '') === String(targetUid).trim()
        );
        if (!matchedUser) {
          return res.status(404).json({ success: false, message: `User UID "${cleanUid}" not found.` });
        }
        resolvedUserId = String(matchedUser.id);
      }
      const notif = {
        id: `notif_m_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        userId: resolvedUserId,
        title: cleanTitle.slice(0, 300),
        message: cleanMessage.slice(0, 3000),
        reason: `Sent by Mentor ${mentor.name}`,
        type: 'system',
        read: false,
        time: nowStr
      };
      store.notifications = [notif, ...(store.notifications || [])].slice(0, 200);
      saveStore(store);
      await patchFirestoreDoc('notifications', notif.id, notif).catch(() => false);
      await pushLog('broadcast_sent', `Sent notice "${notif.title}"`, { targetUid: resolvedUserId === 'ALL' ? 'ALL' : String(targetUid || '') });
      return res.json({ success: true });
    }

    if (op === 'change_password') {
      const { currentPassword, newPassword } = req.body;
      if (String(currentPassword || '') !== mentor.password) {
        return res.status(401).json({ success: false, message: 'Current password incorrect' });
      }
      if (!newPassword || String(newPassword).trim().length < 6) {
        return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
      }
      const nextMentors = mentors.map((m) => (m.id === mentor.id ? { ...m, password: String(newPassword).trim() } : m));
      await pushLog('password_changed', `Mentor ${mentor.username} updated password`, undefined, { mentors: nextMentors });
      return res.json({ success: true, message: 'Mentor password updated successfully!' });
    }

    res.status(400).json({ success: false, message: 'Unknown mentor action' });
  });

  // 5E. EWI Ludo Private Friend Rooms API (Store + Firestore dual-synced)
  app.get('/api/ludo/rooms', async (_req, res) => {
    try {
      const fbDocs = await listFirestoreCollection('ludoRooms', 60).catch(() => []);
      for (const { id, data } of fbDocs) {
        if (data && id) {
          const existing = store.ludoRooms?.[id];
          if (!existing || Number(data.updatedAt || 0) >= Number(existing.updatedAt || 0)) {
            store.ludoRooms[id] = { ...data, id };
          }
        }
      }
    } catch {}
    const rooms = Object.values(store.ludoRooms || {})
      .map((r: any) => ({ ...r, password: r.password ? '***' : '' }))
      .sort((a: any, b: any) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
    res.json({ success: true, rooms });
  });

  app.post('/api/ludo/create', async (req, res) => {
    const { userId, uid, name, mode, stake, password } = req.body || {};
    const numStake = Number(stake) || 0;
    if (!userId || numStake < 20 || numStake > 50000 || !String(password || '').trim()) {
      return res.status(400).json({ success: false, message: 'Stake must be ৳20–৳50,000 and password is required.' });
    }
    const hostUser = findUserServer(userId, uid);
    if (hostUser && getPlayableBalanceServer(hostUser) < numStake) {
      return res.status(403).json({
        success: false,
        message: 'Hold balance cannot be used for Ludo rooms! Please wait for Admin release.'
      });
    }
    const nowMs = Date.now();
    const maxPlayers = mode === '2p_winner' ? 2 : 4;
    const code = `LUDO${Math.floor(100000 + Math.random() * 900000)}`;
    const roomId = `ludo_${code}_${nowMs}`;
    const room = {
      id: roomId,
      code,
      password: String(password).trim(),
      hostUserId: String(userId),
      hostName: String(name || 'Host'),
      mode: mode === '4p_split' ? '4p_split' : mode === '4p_winner' ? '4p_winner' : '2p_winner',
      maxPlayers,
      stake: numStake,
      status: 'waiting',
      players: [
        { slotIndex: 0, color: 'red', userId: String(userId), uid: String(uid || ''), name: String(name || 'Player 1'), isBot: false, tokens: [-1, -1, -1, -1] }
      ],
      currentTurnIdx: 0,
      createdAt: new Date(nowMs).toLocaleString('en-GB'),
      createdAtMs: nowMs,
      updatedAt: nowMs
    };
    store.ludoRooms[roomId] = room;
    saveStore(store);
    await patchFirestoreDoc('ludoRooms', roomId, room).catch(() => false);
    res.json({ success: true, room });
  });

  app.post('/api/ludo/join', async (req, res) => {
    const { code, password, userId, uid, name } = req.body || {};
    const cleanCode = String(code || '').trim().toUpperCase();
    let roomEntry: any = Object.values(store.ludoRooms || {}).find((r: any) => String(r.code || '').toUpperCase() === cleanCode);
    if (!roomEntry) {
      const fbDocs = await listFirestoreCollection('ludoRooms', 80).catch(() => []);
      const foundFb = fbDocs.find(({ data }) => String(data?.code || '').toUpperCase() === cleanCode);
      if (foundFb?.data) {
        roomEntry = { ...foundFb.data, id: foundFb.id };
        store.ludoRooms[roomEntry.id] = roomEntry;
      }
    }
    if (!roomEntry) return res.status(404).json({ success: false, message: 'Ludo room not found.' });
    if (String(roomEntry.password || '') !== String(password || '').trim()) {
      return res.status(401).json({ success: false, message: 'Incorrect room password!' });
    }
    const joinerUser = findUserServer(userId, uid);
    if (joinerUser && getPlayableBalanceServer(joinerUser) < Number(roomEntry.stake || 0)) {
      return res.status(403).json({
        success: false,
        message: 'Hold balance cannot be used for Ludo rooms! Please wait for Admin release.'
      });
    }
    const players: any[] = Array.isArray(roomEntry.players) ? [...roomEntry.players] : [];
    if (!players.some((p) => p.userId === userId)) {
      if (roomEntry.status !== 'waiting' || players.length >= Number(roomEntry.maxPlayers || 2)) {
        return res.status(409).json({ success: false, message: 'Room is already full, started, or cancelled.' });
      }
      const colors = Number(roomEntry.maxPlayers) === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];
      const slotIdx = players.length;
      players.push({
        slotIndex: slotIdx,
        color: colors[slotIdx] || 'blue',
        userId: String(userId),
        uid: String(uid || ''),
        name: String(name || `Player ${slotIdx + 1}`),
        isBot: false,
        tokens: [-1, -1, -1, -1]
      });
      roomEntry.players = players;
      if (players.length >= Number(roomEntry.maxPlayers || 2)) roomEntry.status = 'playing';
      roomEntry.updatedAt = Date.now();
      store.ludoRooms[roomEntry.id] = roomEntry;
      saveStore(store);
      await patchFirestoreDoc('ludoRooms', roomEntry.id, roomEntry).catch(() => false);
    }
    res.json({ success: true, room: roomEntry });
  });

  app.post('/api/ludo/move', async (req, res) => {
    const { roomId, players, currentTurnIdx, lastRoll, status, statusText } = req.body || {};
    let room = store.ludoRooms?.[String(roomId || '')];
    if (!room) {
      room = await getFirestoreDoc('ludoRooms', String(roomId || '')).catch(() => null);
    }
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });
    if (Array.isArray(players)) room.players = players;
    if (typeof currentTurnIdx === 'number') room.currentTurnIdx = currentTurnIdx;
    if (typeof lastRoll === 'number') room.lastRoll = lastRoll;
    if (status) room.status = status;
    if (typeof statusText === 'string' && statusText) room.statusText = statusText;
    room.updatedAt = Date.now();
    store.ludoRooms[room.id || String(roomId)] = room;
    saveStore(store);
    await patchFirestoreDoc('ludoRooms', String(room.id || roomId), room).catch(() => false);
    res.json({ success: true, room });
  });

  app.post('/api/ludo/settle', async (req, res) => {
    const { roomId, payouts, winnerUserId, winnerSummary } = req.body || {};
    let room = store.ludoRooms?.[String(roomId || '')];
    if (!room) {
      room = await getFirestoreDoc('ludoRooms', String(roomId || '')).catch(() => null);
    }
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });
    if (room.status === 'finished') {
      return res.json({ success: true, room, alreadySettled: true });
    }
    room.status = 'finished';
    if (winnerUserId) room.winnerUserId = winnerUserId;
    if (winnerSummary) room.winnerSummary = winnerSummary;
    if (Array.isArray(payouts)) room.payouts = payouts;
    room.updatedAt = Date.now();
    store.ludoRooms[room.id || String(roomId)] = room;
    saveStore(store);
    await patchFirestoreDoc('ludoRooms', String(room.id || roomId), room).catch(() => false);
    res.json({ success: true, room });
  });

  app.post('/api/ludo/cancel', async (req, res) => {
    const { roomId, userId } = req.body || {};
    let room = store.ludoRooms?.[String(roomId || '')];
    if (!room) {
      room = await getFirestoreDoc('ludoRooms', String(roomId || '')).catch(() => null);
    }
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });
    if (String(room.hostUserId || '') !== String(userId || '')) {
      return res.status(403).json({ success: false, message: 'Only the room host can cancel this room.' });
    }
    if (room.status !== 'waiting') {
      return res.status(409).json({ success: false, message: 'Cannot cancel a match that has already started.' });
    }
    room.status = 'cancelled';
    room.statusText = `Room ${room.code} cancelled — 90% stake refunded.`;
    room.updatedAt = Date.now();
    store.ludoRooms[room.id || String(roomId)] = room;
    saveStore(store);
    await patchFirestoreDoc('ludoRooms', String(room.id || roomId), room).catch(() => false);
    res.json({ success: true, room });
  });

  app.post('/api/ludo/leave', async (req, res) => {
    const { roomId, userId, name } = req.body || {};
    let room = store.ludoRooms?.[String(roomId || '')];
    if (!room) {
      room = await getFirestoreDoc('ludoRooms', String(roomId || '')).catch(() => null);
    }
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });
    if (room.status !== 'waiting') {
      return res.status(409).json({ success: false, message: 'Cannot leave & refund after match started.' });
    }
    const prevPlayers: any[] = Array.isArray(room.players) ? room.players : [];
    const nextPlayers = prevPlayers
      .filter((p) => String(p.userId) !== String(userId || ''))
      .map((p, idx) => ({ ...p, slotIndex: idx }));
    room.players = nextPlayers;
    room.statusText = `${String(name || 'Player')} left room (90% refund).`;
    room.updatedAt = Date.now();
    store.ludoRooms[room.id || String(roomId)] = room;
    saveStore(store);
    await patchFirestoreDoc('ludoRooms', String(room.id || roomId), room).catch(() => false);
    res.json({ success: true, room });
  });

  app.post('/api/ludo/forfeit', async (req, res) => {
    const { roomId, userId, name } = req.body || {};
    let room = store.ludoRooms?.[String(roomId || '')];
    if (!room) {
      room = await getFirestoreDoc('ludoRooms', String(roomId || '')).catch(() => null);
    }
    if (!room) return res.status(404).json({ success: false, message: 'Room not found' });
    if (room.status === 'finished' || room.status === 'cancelled') {
      return res.json({ success: true, room, alreadySettled: true });
    }
    if (room.status !== 'playing') {
      return res.json({ success: true, room });
    }

    const prevPlayers: any[] = Array.isArray(room.players) ? room.players : [];
    const nextPlayers = prevPlayers.map((p) =>
      String(p.userId) === String(userId || '')
        ? { ...p, forfeited: true, finishedRank: 99 }
        : p
    );
    const activePlayers = nextPlayers.filter((p) => !p.forfeited && p.finishedRank !== 99);
    const leaverName = String(
      name || prevPlayers.find((p) => String(p.userId) === String(userId || ''))?.name || 'Player'
    );
    const stake = Number(room.stake || 0);
    const nowMs = Date.now();

    if (activePlayers.length <= 1 || room.mode === '2p_winner') {
      const ranked = [...nextPlayers].sort((a, b) => {
        if (Boolean(a.forfeited) !== Boolean(b.forfeited)) return a.forfeited ? 1 : -1;
        const rA = Number(a.finishedRank || 99);
        const rB = Number(b.finishedRank || 99);
        if (rA !== rB) return rA - rB;
        const doneA = Array.isArray(a.tokens) ? a.tokens.filter((t: number) => t === 56).length : 0;
        const doneB = Array.isArray(b.tokens) ? b.tokens.filter((t: number) => t === 56).length : 0;
        if (doneA !== doneB) return doneB - doneA;
        const progA = Array.isArray(a.tokens) ? a.tokens.reduce((s: number, t: number) => s + Math.max(0, t), 0) : 0;
        const progB = Array.isArray(b.tokens) ? b.tokens.reduce((s: number, t: number) => s + Math.max(0, t), 0) : 0;
        return progB - progA;
      });
      const totalPool = room.mode === '2p_winner' ? stake * 2 : stake * 4;
      const payouts = ranked.map((p, idx) => {
        if (p.forfeited) return { userId: p.userId, name: p.name, rank: idx + 1, amount: 0 };
        if (room.mode === '2p_winner') {
          return { userId: p.userId, name: p.name, rank: idx + 1, amount: idx === 0 ? +(stake * 1.9).toFixed(2) : 0 };
        }
        if (room.mode === '4p_winner' || activePlayers.length <= 1) {
          return { userId: p.userId, name: p.name, rank: idx + 1, amount: idx === 0 ? +(totalPool * 0.9).toFixed(2) : 0 };
        }
        const shares = [0.5, 0.25, 0.15, 0];
        return { userId: p.userId, name: p.name, rank: idx + 1, amount: +(totalPool * (shares[idx] || 0)).toFixed(2) };
      });
      const first = payouts[0];
      const summary = `${first?.name || 'Winner'} won ৳${first?.amount || 0} (${leaverName} exited & forfeited)`;
      room.players = nextPlayers;
      room.status = 'finished';
      room.payouts = payouts;
      room.winnerUserId = first?.userId;
      room.winnerSummary = summary;
      room.statusText = summary;
      room.updatedAt = nowMs;
    } else {
      let nextTurn = Number(room.currentTurnIdx || 0) % nextPlayers.length;
      let guard = 0;
      while (
        (nextPlayers[nextTurn]?.forfeited ||
          (Array.isArray(nextPlayers[nextTurn]?.tokens) && nextPlayers[nextTurn].tokens.every((t: number) => t === 56))) &&
        guard < nextPlayers.length
      ) {
        nextTurn = (nextTurn + 1) % nextPlayers.length;
        guard++;
      }
      room.players = nextPlayers;
      room.currentTurnIdx = nextTurn;
      room.statusText = `${leaverName} exited & forfeited! ${nextPlayers[nextTurn]?.name}'s turn`;
      room.updatedAt = nowMs;
    }

    store.ludoRooms[room.id || String(roomId)] = room;
    saveStore(store);
    await patchFirestoreDoc('ludoRooms', String(room.id || roomId), room).catch(() => false);
    res.json({ success: true, room });
  });

  // =================== LIVE CRICKET & FOOTBALL SPORTS ROUTES ===================
  app.get('/api/sports/matches', async (req, res) => {
    try {
      const fbSettings = await getFirestoreDoc('appConfig', 'settings').catch(() => null);
      if (fbSettings && Array.isArray(fbSettings.sportsMatches)) {
        store.settings.sportsMatches = fbSettings.sportsMatches;
      }
    } catch {}
    const matches = Array.isArray(store.settings?.sportsMatches) ? store.settings.sportsMatches : [];
    const userId = String(req.query?.userId || '').trim();
    let bets: any[] = [];
    if (userId) {
      bets = (store.sportsBets || [])
        .filter((b: any) => String(b?.userId || '') === userId)
        .sort((a: any, b: any) => Number(b?.createdAtMs || 0) - Number(a?.createdAtMs || 0));
    }
    res.json({ success: true, matches, bets });
  });

  app.post('/api/sports/bet', async (req, res) => {
    const { userId, matchId, sport, matchTitle, selectedTeam, teamName, odds, amount } = req.body || {};
    const cleanAmount = Number(amount) || 0;
    const cleanOdds = Number(odds) || 0;
    if (!userId || !matchId || (sport !== 'cricket' && sport !== 'football')) {
      return res.status(400).json({ success: false, message: 'Invalid match or user parameters.' });
    }
    if (selectedTeam !== 'teamA' && selectedTeam !== 'teamB') {
      return res.status(400).json({ success: false, message: 'Only Team A or Team B win bets are allowed.' });
    }
    if (cleanAmount < 10 || cleanAmount > 50000 || cleanOdds < 1.05) {
      return res.status(400).json({ success: false, message: 'Stake must be between ৳10 and ৳50,000.' });
    }
    const sportsUser = findUserServer(userId);
    if (sportsUser && getPlayableBalanceServer(sportsUser) < cleanAmount) {
      return res.status(403).json({
        success: false,
        message: 'Hold balance cannot be used for sports betting! Please wait for Admin release.'
      });
    }
    const matches: any[] = Array.isArray(store.settings?.sportsMatches) ? store.settings.sportsMatches : [];
    const foundMatch = matches.find((m: any) => String(m?.id) === String(matchId));
    if (foundMatch && foundMatch.status === 'finished') {
      return res.status(409).json({ success: false, message: 'This match has already finished.' });
    }
    const nowMs = Date.now();
    const betId = `sb_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
    const bet = {
      id: betId,
      userId: String(userId),
      matchId: String(matchId),
      sport: sport === 'football' ? 'football' : 'cricket',
      matchTitle: String(matchTitle || (foundMatch ? `${foundMatch.teamA} vs ${foundMatch.teamB}` : 'Live Match')),
      selectedTeam,
      teamName: String(teamName || (selectedTeam === 'teamA' ? foundMatch?.teamA || 'Team A' : foundMatch?.teamB || 'Team B')),
      odds: +cleanOdds.toFixed(2),
      amount: +cleanAmount.toFixed(2),
      potentialWin: +(cleanAmount * cleanOdds).toFixed(2),
      status: 'pending',
      time: new Date(nowMs).toLocaleTimeString('en-US', { hour12: false }),
      createdAtMs: nowMs
    };
    store.sportsBets = [bet, ...(store.sportsBets || [])].slice(0, 500);
    saveStore(store);
    await patchFirestoreDoc('sportsBets', betId, bet).catch(() => false);
    res.json({ success: true, bet });
  });

  app.post('/api/sports/upsert-match', async (req, res) => {
    const { match } = req.body || {};
    if (!match || !match.teamA || !match.teamB || (match.sport !== 'cricket' && match.sport !== 'football')) {
      return res.status(400).json({ success: false, message: 'Sport, Team A, and Team B are required.' });
    }
    const nowMs = Date.now();
    const existing: any[] = Array.isArray(store.settings?.sportsMatches) ? [...store.settings.sportsMatches] : [];
    const cleanMatch = {
      id: String(match.id || `sp_${nowMs}_${Math.random().toString(36).slice(2, 6)}`),
      sport: match.sport === 'football' ? 'football' : 'cricket',
      league: String(match.league || (match.sport === 'football' ? 'Live Football' : 'Live Cricket')).trim(),
      teamA: String(match.teamA).trim(),
      teamB: String(match.teamB).trim(),
      teamAOdds: Math.max(1.05, Number(match.teamAOdds) || 1.85),
      teamBOdds: Math.max(1.05, Number(match.teamBOdds) || 1.95),
      scoreA: String(match.scoreA || ''),
      scoreB: String(match.scoreB || ''),
      statusText: String(match.statusText || 'Match Live'),
      status: match.status === 'finished' ? 'finished' : match.status === 'upcoming' ? 'upcoming' : 'live',
      ...(match.winner === 'teamA' || match.winner === 'teamB' ? { winner: match.winner } : {}),
      startTime: String(match.startTime || new Date(nowMs).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })),
      updatedAt: nowMs
    };
    const idx = existing.findIndex((m: any) => String(m?.id) === cleanMatch.id);
    const nextMatches = idx >= 0 ? existing.map((m: any, i: number) => (i === idx ? cleanMatch : m)) : [cleanMatch, ...existing];
    store.settings.sportsMatches = nextMatches;
    saveStore(store);
    await patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
    res.json({ success: true, match: cleanMatch, matches: nextMatches });
  });

  app.post('/api/sports/settle', async (req, res) => {
    const { matchId, winner } = req.body || {};
    if (!matchId || (winner !== 'teamA' && winner !== 'teamB')) {
      return res.status(400).json({ success: false, message: 'matchId and winner (teamA or teamB) required.' });
    }
    const nowMs = Date.now();
    const existing: any[] = Array.isArray(store.settings?.sportsMatches) ? [...store.settings.sportsMatches] : [];
    let updatedMatch: any = null;
    const nextMatches = existing.map((m: any) => {
      if (String(m?.id) !== String(matchId)) return m;
      const winTeam = winner === 'teamA' ? m.teamA : m.teamB;
      updatedMatch = { ...m, status: 'finished', winner, statusText: `${winTeam} Won`, updatedAt: nowMs };
      return updatedMatch;
    });
    if (updatedMatch) {
      store.settings.sportsMatches = nextMatches;
      await patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);
    }
    let settledCount = 0;
    store.sportsBets = (store.sportsBets || []).map((b: any) => {
      if (String(b?.matchId || '') === String(matchId) && b?.status === 'pending') {
        const won = b.selectedTeam === winner;
        const winAmount = won ? +((Number(b.amount) || 0) * (Number(b.odds) || 1.9)).toFixed(2) : 0;
        const settled = { ...b, status: won ? 'won' : 'lost', winAmount };
        settledCount++;
        patchFirestoreDoc('sportsBets', String(b.id), settled).catch(() => false);
        return settled;
      }
      return b;
    });
    saveStore(store);
    res.json({ success: true, match: updatedMatch, settledCount });
  });

  app.post('/api/admin/verify-2fa', (req, res) => {
    const { phone, password, code, route } = req.body || {};
    if (route && String(route) !== '/admin-ewi777-panel-009') {
      return res.status(403).json({ success: false, message: 'Unauthorized admin access route!' });
    }
    const rawPhone = String(phone || '').trim();
    const rawPass = String(password || '');
    const candidatePhoneHashes = getCandidateAdminPhoneHashes(store.settings);
    const candidatePassHashes = getCandidateAdminPassHashes(store.settings);
    const inputPhone = normalizePhoneServer(rawPhone);
    const inputPhoneHash = inputPhone ? sha256HexServer(inputPhone) : '';
    const inputPassHash = rawPass ? sha256HexServer(rawPass) : '';

    if (!inputPhoneHash || !candidatePhoneHashes.includes(inputPhoneHash) || !candidatePassHashes.includes(inputPassHash)) {
      recordServerAccessLog(req, 'login_failed', inputPhone);
      return res.status(401).json({ success: false, message: 'Invalid Admin Phone or Password!' });
    }

    const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length !== 8) {
      return res.status(400).json({ success: false, message: 'Please enter the exact 8-character security code.' });
    }

    const validCodes = [computeAdminTotp8(0), computeAdminTotp8(-1), computeAdminTotp8(1)];
    if (!validCodes.includes(cleanCode)) {
      recordServerAccessLog(req, 'login_failed', inputPhone);
      return res.status(401).json({ success: false, message: 'Invalid or expired 8-character 2FA code!' });
    }

    recordServerAccessLog(req, 'login_success', inputPhone);
    const sessionToken = crypto
      .createHmac('sha256', ADMIN_2FA_SECRET)
      .update(`ADMIN_SESSION:${inputPhoneHash}:${Math.floor(Date.now() / 86400000)}`)
      .digest('hex')
      .slice(0, 32);

    res.json({ success: true, message: '2FA verified successfully', sessionToken });
  });

  type SupportCat = 'salary' | 'deposit_problem' | 'withdraw_problem' | 'usdt_kyc' | 'account_password' | 'general';

  const classifySupportCategory = (text: string, channel?: string, explicitCat?: string): SupportCat => {
    const valid: SupportCat[] = ['salary', 'deposit_problem', 'withdraw_problem', 'usdt_kyc', 'account_password', 'general'];
    if (explicitCat && valid.includes(explicitCat as SupportCat)) return explicitCat as SupportCat;
    const t = String(text || '').toLowerCase();
    if (/(\bsalary\b|স্যালারি|বেতন|সেলারি|3\s*level|agent\s*salary|team\s*salary|teacher|mentor|consultation)/i.test(t) || channel === 'agent_line') {
      return 'salary';
    }
    if (/(deposit|recharge|bkash|nagad|trx|trxid|ডিপোজিট|রিচার্জ|টাকা\s*আসে\s*নাই|টাকা\s*যোগ)/i.test(t)) {
      return 'deposit_problem';
    }
    if (/(withdraw|withdrawal|payout|cashout|cash\s*out|উইথড্র|উত্তোলন|পেন্ডিং|pending)/i.test(t)) {
      return 'withdraw_problem';
    }
    if (/(usdt|trc20|binance|kyc|wallet\s*bind|e-wallet)/i.test(t)) {
      return 'usdt_kyc';
    }
    if (/(password|pass|login|recover|লগইন|পাসওয়ার্ড|পাসওয়ার্ড)/i.test(t)) {
      return 'account_password';
    }
    return 'general';
  };

  const getGeminiServerClient = async (): Promise<GoogleGenAI | null> => {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return null;
    try {
      const { GoogleGenAI: GenAIClient } = await import('@google/genai');
      return new GenAIClient({
        apiKey: key,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' }
        }
      });
    } catch {
      return null;
    }
  };

  const runGeminiSupportWithTimeout = async (
    aiClient: GoogleGenAI,
    contents: string,
    systemInstruction: string,
    timeoutMs = 7500
  ): Promise<string> => {
    const aiRes = await Promise.race([
      aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: { systemInstruction }
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
    ]);
    return aiRes && (aiRes as any).text ? String((aiRes as any).text).trim() : '';
  };

  const pushUserNotificationServer = async (params: {
    id?: string;
    userId: string;
    title: string;
    message: string;
    reason?: string;
    type?: 'turnover' | 'system' | 'bonus';
    createdAtMs?: number;
  }) => {
    const cleanUid = String(params.userId || '').trim();
    if (!cleanUid) return null;
    const nowMs = Number(params.createdAtMs) || Date.now();
    const cleanId =
      String(params.id || '').trim() ||
      `notif_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
    const notif = {
      id: cleanId,
      userId: cleanUid,
      title: String(params.title || 'Deshi Win Support Notice').slice(0, 260),
      message: String(params.message || '').slice(0, 3000),
      ...(params.reason ? { reason: String(params.reason).slice(0, 400) } : {}),
      type: params.type || 'system',
      read: false,
      createdAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };
    store.notifications = [
      notif,
      ...(store.notifications || []).filter((n: any) => n?.id !== cleanId)
    ].slice(0, 300);
    saveStore(store);
    await patchFirestoreDoc('notifications', notif.id, notif).catch(() => false);
    return notif;
  };

  const auditSalaryDownlineIpVpnServer = (
    targetUser: any,
    usersOverride?: any[],
    refsOverride?: any[],
    depositsOverride?: any[]
  ): {
    dirty: boolean;
    reasons: string[];
    l1Depositors: number;
    l2Depositors: number;
    l3Depositors: number;
    totalDepositors: number;
    l1Deposit: number;
    l2Deposit: number;
    l3Deposit: number;
    totalTeamDeposit: number;
    ownDeposit: number;
    l1Has25: boolean;
    l2Has25: boolean;
    l3Has25: boolean;
    allLevels25Ok: boolean;
    eligible: boolean;
  } => {
    const empty = {
      dirty: false,
      reasons: [],
      l1Depositors: 0,
      l2Depositors: 0,
      l3Depositors: 0,
      totalDepositors: 0,
      l1Deposit: 0,
      l2Deposit: 0,
      l3Deposit: 0,
      totalTeamDeposit: 0,
      ownDeposit: 0,
      l1Has25: false,
      l2Has25: false,
      l3Has25: false,
      allLevels25Ok: false,
      eligible: false
    };
    if (!targetUser) return empty;
    const normCode = (v?: unknown) => String(v || '').trim().toUpperCase();
    const allUsersList = (Array.isArray(usersOverride) ? usersOverride : Array.isArray(store.users) ? store.users : []).filter((u: any) => u && !u.isDemo);
    const allRefsList = Array.isArray(refsOverride) ? refsOverride : Array.isArray(store.referrals) ? store.referrals : [];
    const allDepsList = (Array.isArray(depositsOverride) ? depositsOverride : Array.isArray(store.deposits) ? store.deposits : []).filter((d: any) => d && !d.isDemo);

    // Approved deposit sum per userId/uid from live deposits ledger
    const depByUserKey = new Map<string, number>();
    for (const d of allDepsList) {
      if (d?.status !== 'approved') continue;
      const amt = Number(d?.amount || 0);
      if (amt <= 0) continue;
      if (d?.userId) depByUserKey.set(String(d.userId), (depByUserKey.get(String(d.userId)) || 0) + amt);
      if (d?.userPhone) depByUserKey.set(String(d.userPhone), (depByUserKey.get(String(d.userPhone)) || 0) + amt);
    }

    const getUserDepositTotal = (u: any, fallbackRefDep = 0): number => {
      const ledgerAmt = Math.max(
        depByUserKey.get(String(u?.id || '')) || 0,
        depByUserKey.get(String(u?.uid || '')) || 0,
        depByUserKey.get(String(u?.phone || '')) || 0
      );
      return Math.max(Number(u?.totalDeposited || 0), ledgerAmt, Number(fallbackRefDep || 0));
    };

    // Build global IP -> unique user IDs map across all public IPs
    const ipToUserIds = new Map<string, Set<string>>();
    for (const u of allUsersList) {
      if (!u?.id) continue;
      const ips = [u.registeredIp, u.lastIp, ...(Array.isArray(u.ipHistory) ? u.ipHistory : [])];
      for (const raw of ips) {
        const clean = isValidPublicIpString(raw);
        if (!clean) continue;
        const set = ipToUserIds.get(clean) || new Set<string>();
        set.add(String(u.id));
        ipToUserIds.set(clean, set);
      }
    }

    const userByKey = new Map<string, any>();
    for (const u of allUsersList) {
      if (u?.id) userByKey.set(String(u.id).toUpperCase(), u);
      if (u?.uid) userByKey.set(normCode(u.uid), u);
      if (u?.inviteCode) userByKey.set(normCode(u.inviteCode), u);
    }

    const downlineUsers: any[] = [];
    const levelBuckets: Record<1 | 2 | 3, Array<{ user: any; depAmount: number }>> = { 1: [], 2: [], 3: [] };
    const visitedIds = new Set<string>([String(targetUser.id || '')]);
    let frontierCodes = new Set<string>(
      [normCode(targetUser.inviteCode), normCode(targetUser.uid)].filter(Boolean)
    );

    for (const lvl of [1, 2, 3] as const) {
      if (frontierCodes.size === 0) break;
      const nextFrontier = new Set<string>();

      for (const r of allRefsList) {
        if (!frontierCodes.has(normCode(r?.referrerCode))) continue;
        const matched =
          userByKey.get(normCode(r?.uid)) ||
          allUsersList.find((u: any) => u?.phone && r?.phone && u.phone === r.phone);
        if (matched && !visitedIds.has(String(matched.id))) {
          visitedIds.add(String(matched.id));
          downlineUsers.push(matched);
          levelBuckets[lvl].push({ user: matched, depAmount: getUserDepositTotal(matched, Number(r?.depositAmount || 0)) });
          if (matched.inviteCode) nextFrontier.add(normCode(matched.inviteCode));
          if (matched.uid) nextFrontier.add(normCode(matched.uid));
        } else if (!matched && r?.uid && !visitedIds.has(normCode(r.uid))) {
          visitedIds.add(normCode(r.uid));
          levelBuckets[lvl].push({ user: r, depAmount: Number(r?.depositAmount || 0) });
        }
      }

      for (const u of allUsersList) {
        if (!u?.id || visitedIds.has(String(u.id))) continue;
        if (frontierCodes.has(normCode(u.referredBy))) {
          visitedIds.add(String(u.id));
          downlineUsers.push(u);
          levelBuckets[lvl].push({ user: u, depAmount: getUserDepositTotal(u, 0) });
          if (u.inviteCode) nextFrontier.add(normCode(u.inviteCode));
          if (u.uid) nextFrontier.add(normCode(u.uid));
        }
      }

      frontierCodes = nextFrontier;
    }

    const reasons: string[] = [];
    const inspectList = [targetUser, ...downlineUsers];
    for (const member of inspectList) {
      if (member?.isVpn) {
        reasons.push(`VPN detected on UID ${member.uid || member.id}`);
      }
      const mIps = [member?.registeredIp, member?.lastIp, ...(Array.isArray(member?.ipHistory) ? member.ipHistory : [])];
      for (const raw of mIps) {
        const clean = isValidPublicIpString(raw);
        if (!clean) continue;
        const usersOnIp = ipToUserIds.get(clean);
        if (usersOnIp && usersOnIp.size >= 2) {
          reasons.push(`Shared IP ${clean} (${usersOnIp.size} IDs)`);
        }
      }
    }

    const l1Depositors = levelBuckets[1].filter((x) => x.depAmount > 0).length;
    const l2Depositors = levelBuckets[2].filter((x) => x.depAmount > 0).length;
    const l3Depositors = levelBuckets[3].filter((x) => x.depAmount > 0).length;
    const totalDepositors = l1Depositors + l2Depositors + l3Depositors;
    const l1Deposit = +levelBuckets[1].reduce((s, x) => s + x.depAmount, 0).toFixed(2);
    const l2Deposit = +levelBuckets[2].reduce((s, x) => s + x.depAmount, 0).toFixed(2);
    const l3Deposit = +levelBuckets[3].reduce((s, x) => s + x.depAmount, 0).toFixed(2);
    const totalTeamDeposit = +(l1Deposit + l2Deposit + l3Deposit).toFixed(2);
    const ownDeposit = getUserDepositTotal(targetUser, 0);
    const min25Threshold = totalTeamDeposit * 0.25;
    const l1Has25 = totalTeamDeposit > 0 && l1Deposit >= min25Threshold;
    const l2Has25 = totalTeamDeposit > 0 && l2Deposit >= min25Threshold;
    const l3Has25 = totalTeamDeposit > 0 && l3Deposit >= min25Threshold;
    const allLevels25Ok = l1Has25 && l2Has25 && l3Has25;
    const dirty = reasons.length > 0;
    const eligible = !dirty && totalDepositors >= 5 && totalTeamDeposit >= 3000 && allLevels25Ok;

    return {
      dirty,
      reasons: Array.from(new Set(reasons)),
      l1Depositors,
      l2Depositors,
      l3Depositors,
      totalDepositors,
      l1Deposit,
      l2Deposit,
      l3Deposit,
      totalTeamDeposit,
      ownDeposit,
      l1Has25,
      l2Has25,
      l3Has25,
      allLevels25Ok,
      eligible
    };
  };

  const generateSmartSupportAutoReply = async (params: {
    userId: string;
    userUid?: string;
    userPhone?: string;
    text: string;
    channel: 'support' | 'agent_line' | 'mentor_chat';
    category: SupportCat;
  }): Promise<string> => {
    const recentThread = (store.supportMessages || [])
      .filter((m: any) => m.userId === params.userId && (m.channel || 'support') === params.channel)
      .slice(-8);
    const priorBotTexts = recentThread
      .filter((m: any) => m.sender !== 'user')
      .map((m: any) => String(m.text || '').trim())
      .filter(Boolean);
    const combinedTextForLookup = `${params.userPhone || ''} ${params.userUid || ''} ${params.text || ''} ${recentThread
      .map((m: any) => String(m.text || ''))
      .join(' ')}`;

    const pickDistinctVariant = (variants: string[]): string => {
      const fresh = variants.filter(
        (v) => !priorBotTexts.some((prev) => prev.trim() === v.trim())
      );
      if (fresh.length > 0) return fresh[0];
      const snippet = String(params.text || '').trim().slice(0, 48);
      const base = variants[(priorBotTexts.length + String(params.text || '').length) % variants.length];
      return snippet ? `${base} (আপনার বার্তা: "${snippet}")` : base;
    };

    const extractedPhoneMatch = combinedTextForLookup.match(/(?:\+?880|0)?1[3-9]\d{8}/);
    const extractedUidMatch = combinedTextForLookup.match(/\b(\d{5,9})\b/);
    const extractedEmailMatch = combinedTextForLookup.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

    let matchedUser =
      findUserServer(
        params.userId,
        params.userUid || extractedUidMatch?.[1],
        params.userPhone || extractedPhoneMatch?.[0]
      ) || null;
    if (!matchedUser && extractedEmailMatch?.[0]) {
      const targetEmail = extractedEmailMatch[0].toLowerCase();
      matchedUser =
        (store.users || []).find((u: any) => String(u.email || '').trim().toLowerCase() === targetEmail) || null;
    }

    const uidLabel = String(matchedUser?.uid || params.userUid || extractedUidMatch?.[1] || params.userId || '');
    const textLower = String(params.text || '').trim().toLowerCase();
    const isRecoveryThread =
      params.category === 'account_password' ||
      /forgot\s*password|reset\s*password|recover|পাসওয়ার্ড|পাসওয়ার্ড/i.test(textLower);
    const isSalaryIntent =
      !isRecoveryThread &&
      (params.category === 'salary' ||
        /(\bhello\s*mam\b|salary|বেতন|স্যালারি|commission|refer|team|level)/i.test(textLower));

    // 1. Salary application / inquiry — full L1-L3 deposit + 25% balance + strict IP/VPN audit
    if (isSalaryIntent) {
      const audit = auditSalaryDownlineIpVpnServer(matchedUser);
      if (audit.dirty) {
        return pickDistinctVariant([
          'প্রিয়, আমি আপনার এখানে একই আইপি অ্যাড্রেসে একাধিক আইডি পেয়েছি (অথবা আপনার রেফার টিমে VPN ব্যবহার করা হয়েছে), তাই আপনাকে আপনার আজকের স্যালারি দিতে পারতেছি না। আপনি প্লিজ ভালোভাবে রেফার করেন এর পর কালকে আবার স্যালারি নিবেন।',
          `প্রিয় সদস্য (UID: ${uidLabel}), আপনার রেফারেল টিমে Same-IP বা VPN (${audit.reasons[0] || 'Multiple IDs on same IP'}) পাওয়া গেছে। তাই আজকের স্যালারি অনুমোদন হয়নি — আলাদা ডিভাইস ও ক্লিন নেটওয়ার্কে রেফার করে আগামীকাল পুনরায় আবেদন করুন।`
        ]);
      }

      if (audit.eligible) {
        const aiClient = await getGeminiServerClient();
        if (aiClient) {
          try {
            const sysPrompt =
              'You are DESHI WIN Official Support AI. The member passed EVERY salary requirement (clean unique IP, no VPN, 5+ depositing referrals across L1-L3, ৳3,000+ L1-L3 team deposit, and 25%+ in L1/L2/L3). Start your reply EXACTLY with "Dear, processing" or "Dear — আপনার স্যালারি এখন processing এ আছে" and warmly confirm in 2 short polite sentences (Bangla + English) that their daily salary is currently processing and will be credited shortly. NEVER repeat the exact wording of any previous assistant reply.';
            const ctx = `UID: ${uidLabel} | Depositors (L1:${audit.l1Depositors}, L2:${audit.l2Depositors}, L3:${audit.l3Depositors}, Total:${audit.totalDepositors}) | Team Deposit L1-L3: ৳${audit.totalTeamDeposit.toFixed(0)} | Previous Replies: ${priorBotTexts.slice(-2).join(' | ')} | Message: ${params.text}`;
            const generated = await runGeminiSupportWithTimeout(aiClient, ctx, sysPrompt, 7500);
            if (generated && /dear/i.test(generated) && /processing/i.test(generated) && !priorBotTexts.includes(generated.trim())) {
              return generated.slice(0, 1200);
            }
          } catch {}
        }
        return pickDistinctVariant([
          `Dear, your daily salary for UID ${uidLabel} is currently processing! ✅ Verified ${audit.totalDepositors} depositing members across L1–L3 (Total Team Deposit: ৳${audit.totalTeamDeposit.toFixed(0)}, L1/L2/L3 25%+ rule completed & Clean IP). আপনাকে কিছুক্ষণের মধ্যেই স্যালারি দেওয়া হবে।`,
          `Dear — আপনার স্যালারি এখন processing এ আছে (UID ${uidLabel})। মোট ${audit.totalDepositors} জন অ্যাক্টিভ ডিপোজিটর ও ৳${audit.totalTeamDeposit.toFixed(0)} টিম ডিপোজিট যাচাই সম্পন্ন হয়েছে। অল্প সময়ের মধ্যে ব্যালেন্স যুক্ত হবে।`
        ]);
      }

      // Clean IP / No VPN, but L1-L3 targets not yet complete
      const missingParts: string[] = [];
      if (audit.totalDepositors < 5) {
        missingParts.push(`ডিপোজিট মেম্বার ${audit.totalDepositors}/5 জন (আরও ${5 - audit.totalDepositors} জন প্রয়োজন)`);
      }
      if (audit.totalTeamDeposit < 3000) {
        missingParts.push(`L1-L3 মোট ডিপোজিট ৳${audit.totalTeamDeposit.toFixed(0)}/৳3,000`);
      }
      if (!audit.allLevels25Ok) {
        const lackLevels = [
          !audit.l1Has25 ? `L1 (৳${audit.l1Deposit.toFixed(0)})` : '',
          !audit.l2Has25 ? `L2 (৳${audit.l2Deposit.toFixed(0)})` : '',
          !audit.l3Has25 ? `L3 (৳${audit.l3Deposit.toFixed(0)})` : ''
        ].filter(Boolean);
        missingParts.push(`প্রতি লেভেলে ২৫%+ ডিপোজিট বাকি: ${lackLevels.join(', ')}`);
      }
      return pickDistinctVariant([
        `Hello dear (UID: ${uidLabel}), আপনার অ্যাকাউন্ট ও IP একদম পরিষ্কার আছে, তবে আজকের Daily Salary পাওয়ার জন্য শর্তগুলো এখনো সম্পূর্ণ হয়নি: ${missingParts.join(' • ')}। শর্ত পূরণ হলেই স্যালারি Processing হয়ে যাবে।`,
        `প্রিয় সদস্য (UID: ${uidLabel}), আপনার টিমের বর্তমান অবস্থা চেক করা হয়েছে। স্যালারি চালু করতে এখনও বাকি রয়েছে: ${missingParts.join(' | ')}। টার্গেট পূরণ হওয়া মাত্র আবার মেসেজ করুন।`
      ]);
    }

    // Gather live context for the user
    const targetUserIdForLookup = String(matchedUser?.id || params.userId);
    const pendingDeposits = (store.deposits || []).filter(
      (d: any) => d.userId === targetUserIdForLookup && (d.status === 'pending' || d.status === 'processing')
    ).length;
    const pendingWithdraws = (store.withdraws || []).filter(
      (w: any) => w.userId === targetUserIdForLookup && (w.status === 'pending' || w.status === 'processing')
    ).length;
    const remTurnover = matchedUser
      ? Math.max(0, Number(matchedUser.turnoverRequired || 0) - Number(matchedUser.turnoverCompleted || 0))
      : 0;

    // 2. Try server-side Gemini for fresh contextual reply that never repeats previous assistant messages
    const aiClient = await getGeminiServerClient();
    if (aiClient) {
      try {
        const threadSummary = recentThread
          .map((m: any) => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${String(m.text || '').slice(0, 180)}`)
          .join('\n');
        const antiRepetitionRule =
          priorBotTexts.length > 0
            ? ` CRITICAL RULE: NEVER repeat, reuse, or paraphrase any previous Assistant response below (${priorBotTexts
                .slice(-3)
                .map((t) => `"${t.slice(0, 80)}"`)
                .join('; ')}). Directly answer what the user just asked in their Latest Message with fresh phrasing.`
            : '';
        const recoveryDirective = isRecoveryThread
          ? ' This is an active Forgot Password / Account Recovery conversation. Respond directly to the Latest Message! If the account is matched, confirm their account/UID is queued for Mentor/Admin password reset review and ask for only missing verification info (registered phone/email or last deposit receipt). If not yet provided, politely ask for their registered mobile number/email and UID. NEVER reveal existing passwords.'
          : '';
        const sysPrompt =
          params.channel === 'mentor_chat'
            ? `You are DESHI WIN Official Mentor AI Assistant. Reply concisely in natural Bangla or English matching the user's Latest Message (2-3 short sentences max). Help with Forgot Password recovery, account verification, team guidance, daily salary, gift codes, withdrawals, deposits, and direct Mentor support.${recoveryDirective}${antiRepetitionRule}`
            : `You are DESHI WIN Customer Care Assistant. Reply concisely in natural Bangla or English matching the user's Latest Message (2-3 short sentences max). Never fabricate financial transactions. State exact live statuses when relevant.${recoveryDirective}${antiRepetitionRule}`;
        const userCtx = `Channel: ${params.channel} | Category: ${params.category} | Account Matched: ${
          matchedUser ? `YES (UID ${matchedUser.uid}, Verified: ${Boolean(matchedUser.gmailVerified)})` : 'NO'
        } | User UID: ${uidLabel} | Balance: ৳${Number(matchedUser?.balance || 0).toFixed(2)} | Pending Deposits: ${pendingDeposits} | Pending Withdraws: ${pendingWithdraws} | Remaining Turnover: ৳${remTurnover.toFixed(
          2
        )}${threadSummary ? `\nConversation History:\n${threadSummary}` : ''}\nLatest Message: ${params.text}`;
        const generated = await runGeminiSupportWithTimeout(aiClient, userCtx, sysPrompt, 7500);
        const cleanedGen = String(generated || '').trim();
        if (
          cleanedGen &&
          !priorBotTexts.some((prev) => prev.toLowerCase() === cleanedGen.toLowerCase())
        ) {
          return cleanedGen.slice(0, 1200);
        }
      } catch {}
    }

    // 3. Intent-aware multi-variant deterministic fallback (never sends exact same text twice)
    const isGreeting = /^(hi+|hello+|hey+|hlw|assalamu|salam|kmn|kemon|কেমন|সালাম|হ্যালো|হাই)[\s!?.]*$/i.test(textLower);
    const isThanks = /^(ok+|okay|thanks?|thank\s*you|thx|dhonnobad|ধন্যবাদ|ঠিক\s*আছে|আচ্ছা)[\s!?.]*$/i.test(textLower);
    const isGiftIntent = params.category === ('gift_code' as any) || /gift|promo|bonus\s*code|গিফট|কোড/i.test(textLower);
    const isDepositIntent = params.category === 'deposit_problem' || /deposit|trx|txid|bkash|nagad|রিচার্জ|ডিপোজিট/i.test(textLower);
    const isWithdrawIntent = params.category === 'withdraw_problem' || /withdraw|payout|উইথড্র|টাকা\s*আসে|বিকাশ|নগদ/i.test(textLower);
    const isKycIntent = params.category === 'usdt_kyc' || /usdt|binance|verify|gmail|wallet|ভেরিফাই|জিমেইল|ওয়ালেট/i.test(textLower);

    if (isGreeting) {
      return pickDistinctVariant([
        `স্বাগতম! আমি DESHI WIN ${params.channel === 'mentor_chat' ? 'মেন্টর' : 'সাপোর্ট'} ডেস্ক থেকে বলছি (UID: ${uidLabel})। ডিপোজিট, উইথড্র, গিফট কোড বা অ্যাকাউন্ট—কোন বিষয়ে সাহায্য করতে পারি?`,
        `হ্যালো! আপনার অ্যাকাউন্ট (UID: ${uidLabel}) লাইভ সাপোর্টে সংযুক্ত রয়েছে। আপনার প্রশ্ন বা সমস্যাটি লিখুন, এখনই সমাধান দিচ্ছি।`,
        `Hello dear (UID: ${uidLabel})! কীভাবে সাহায্য করতে পারি? ডিপোজিট, উইথড্র, স্যালারি বা পাসওয়ার্ড বিষয়ে বিস্তারিত লিখে পাঠান।`
      ]);
    }
    if (isThanks) {
      return pickDistinctVariant([
        `ধন্যবাদ! অন্য কোনো প্রশ্ন থাকলে নির্দ্বিধায় জানাতে পারেন (UID: ${uidLabel})।`,
        `আপনাকেও ধন্যবাদ! DESHI WIN এর সাথে থাকার জন্য শুভেচ্ছা—যেকোনো সহায়তায় আমরা ২৪/৭ পাশে আছি।`,
        `ঠিক আছে! পরবর্তীতে কোনো সমস্যা হলে সরাসরি এখানে মেসেজ করবেন, আমরা দ্রুত সহায়তা করব।`
      ]);
    }
    if (isDepositIntent) {
      return pickDistinctVariant([
        `প্রিয় গ্রাহক (UID: ${uidLabel}), আপনার অ্যাকাউন্টে বর্তমানে ${pendingDeposits}টি পেন্ডিং ডিপোজিট রয়েছে। অনুগ্রহ করে সঠিক TrxID, সেন্ডার নম্বর এবং পেমেন্ট স্ক্রিনশট দিন—যাচাই শেষে ব্যালেন্স যোগ হবে।`,
        `ডিপোজিট চেক করা হচ্ছে (UID: ${uidLabel} · Pending: ${pendingDeposits})। পেমেন্ট সম্পন্ন করার ৫–৩০ মিনিটের মধ্যে টাকা না এলে অনুগ্রহ করে স্ক্রিনশট ও TrxID এখানে শেয়ার করুন।`,
        `আপনার ডিপোজিট অনুরোধটি ফাইন্যান্স টিমের নজরে দেওয়া হয়েছে। অ্যামাউন্ট, মাধ্যম (bKash/Nagad/USDT) ও TrxID পাঠিয়ে রাখুন—অ্যাডমিন দ্রুত আপডেট দেবেন।`
      ]);
    }
    if (isWithdrawIntent) {
      return pickDistinctVariant([
        `প্রিয় গ্রাহক (UID: ${uidLabel}), আপনার বর্তমানে ${pendingWithdraws}টি পেন্ডিং উইথড্র রয়েছে এবং বাকি টার্নওভার ৳${remTurnover.toFixed(0)}। টার্নওভার ০ হলে সাধারণত ৫–১৫ মিনিটের মধ্যে উইথড্র প্রসেস হয়।`,
        `উইথড্র স্ট্যাটাস আপডেট (UID: ${uidLabel}): বাকি টার্নওভার ৳${remTurnover.toFixed(0)} এবং পেন্ডিং অর্ডার ${pendingWithdraws}টি। কোনো অর্ডার আটকে থাকলে অর্ডার আইডি ও ওয়ালেট নম্বর লিখে পাঠান।`,
        `আপনার উইথড্র অনুরোধটি চেক করা হচ্ছে (UID: ${uidLabel})। Gmail ভেরিফিকেশন ও ১x টার্নওভার সম্পন্ন থাকলে পেমেন্ট দ্রুত সম্পন্ন হয়ে যাবে।`
      ]);
    }
    if (isGiftIntent) {
      return pickDistinctVariant([
        `গিফট কোড সংক্রান্ত তথ্য প্রেরণ করা হয়েছে (UID: ${uidLabel})। লাইভ মেন্টর অনলাইনে এসে আপনার অ্যাক্টিভিটি ও ডিপোজিট দেখে কোড শেয়ার করবেন।`,
        `প্রিয় সদস্য (UID: ${uidLabel}), আপনার গিফট কোড অনুরোধটি মেন্টর কিউতে রয়েছে। নিয়মিত গেম প্লে ও টিম অ্যাক্টিভিটি বজায় রাখলে বিশেষ কোড পেয়ে যাবেন।`,
        `ধন্যবাদ! মেন্টর ডেস্ক আপনার গিফট কোড রিকোয়েস্টটি দেখতে পাচ্ছে—একটু অপেক্ষা করুন, অনুমোদিত হলেই এখানে কোড জানিয়ে দেওয়া হবে।`
      ]);
    }
    if (isKycIntent) {
      return pickDistinctVariant([
        `প্রিয় গ্রাহক (UID: ${uidLabel}), Withdraw চালু করতে Account/Withdraw থেকে আপনার @gmail.com ভেরিফাই করুন এবং সর্বোচ্চ ২টি ওয়ালেট বা USDT অ্যাড্রেস যুক্ত করুন।`,
        `ওয়ালেট ও Gmail ভেরিফিকেশনের জন্য Withdraw পেজ থেকে Verify Gmail এ ক্লিক করুন। USDT অ্যাড বা পরিবর্তন করতে Customer Service ফর্ম ব্যবহার করুন।`,
        `আপনার ভেরিফিকেশন অনুরোধ নোট করা হয়েছে (UID: ${uidLabel})। পরিষ্কার স্ক্রিনশট ও সঠিক ওয়ালেট নম্বর দিলে অ্যাডমিন দ্রুত অ্যাপ্রুভ করে দেবেন।`
      ]);
    }
    if (isRecoveryThread) {
      if (matchedUser) {
        return pickDistinctVariant([
          `প্রিয় সদস্য (UID: ${matchedUser.uid}), আপনার Forgot Password Request সফলভাবে আমাদের মেন্টর ও রিকভারি টিমের কাছে পৌঁছেছে। অ্যাকাউন্টটির প্রাথমিক তথ্য মিলেছে — অনুগ্রহ করে একটু অপেক্ষা করুন, অথবা দ্রুত ভেরিফিকেশনের জন্য শেষ ডিপোজিটের স্ক্রিনশট এখানে পাঠান।`,
          `UID ${matchedUser.uid} অ্যাকাউন্টটি রিকভারি কিউতে যুক্ত হয়েছে। অনুগ্রহ করে নিরাপত্তার জন্য আপনার শেষ ডিপোজিট অ্যামাউন্ট বা ওয়ালেট নম্বর নিশ্চিত করুন—মেন্টর সরাসরি নতুন পাসওয়ার্ড রিসেট করে দেবেন।`,
          `আপনার পাসওয়ার্ড রিসেট আবেদন মেন্টর প্যানেলে পাঠানো আছে (UID: ${matchedUser.uid})। মেন্টর যাচাই শেষ করা মাত্র এই চ্যাটে নতুন পাসওয়ার্ড পেয়ে যাবেন।`
        ]);
      }
      return pickDistinctVariant([
        `প্রিয় সদস্য, আপনার Forgot Password Request মেন্টর চ্যাটে গ্রহণ করা হয়েছে। আপনার অ্যাকাউন্টটি দ্রুত খুঁজে পেতে অনুগ্রহ করে আপনার রেজিস্টার্ড মোবাইল নম্বর ও UID নম্বরটি লিখে পাঠান।`,
        `পাসওয়ার্ড রিসেট করতে আপনার অ্যাকাউন্টের রেজিস্টার্ড ফোন নম্বর (অথবা ইমেইল) এবং UID এখানে শেয়ার করুন, আমাদের মেন্টর দ্রুত সাহায্য করবেন।`
      ]);
    }
    return pickDistinctVariant([
      `আপনার মেসেজটি পেয়েছি (UID: ${uidLabel})। অনুগ্রহ করে সমস্যাটির বিস্তারিত ও প্রয়োজনীয় স্ক্রিনশট দিলে আমাদের টিম দ্রুত সমাধান দেবে।`,
      `ধন্যবাদ (UID: ${uidLabel})! বিষয়টি নোট করা হয়েছে—আরও স্পষ্ট তথ্য (যেমন অর্ডার আইডি, তারিখ বা স্ক্রিনশট) শেয়ার করলে আমি/আমাদের প্রতিনিধি এখনই চেক করে দেব।`,
      `আপনার অনুরোধটি সাপোর্ট ডেস্কে যুক্ত রয়েছে (UID: ${uidLabel})। লাইভ অ্যাডমিন বা মেন্টর শীঘ্রই এই চ্যাটে উত্তর দেবেন।`
    ]);
  };

  let lastNotifsFbHydrateAt = 0;
  let lastSupportMsgsFbHydrateAt = 0;

  app.get('/api/notifications', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const userIdFilter = String(req.query.userId || '').trim();
    const now = Date.now();
    if (now - lastNotifsFbHydrateAt > 120000 || (store.notifications || []).length === 0) {
      try {
        const fbNotifs = await listFirestoreCollection('notifications', 250).catch(() => []);
        lastNotifsFbHydrateAt = now;
        if (Array.isArray(fbNotifs) && fbNotifs.length > 0) {
          const map = new Map<string, any>();
          (store.notifications || []).forEach((n: any) => {
            if (n?.id) map.set(String(n.id), n);
          });
          fbNotifs.forEach(({ id, data }: any) => {
            if (id && data && !map.has(String(id))) {
              map.set(String(id), { ...data, id });
            }
          });
          store.notifications = Array.from(map.values()).slice(0, 300);
        }
      } catch {}
    }
    const list = (store.notifications || []).filter(
      (n: any) => !userIdFilter || n.userId === userIdFilter || n.userId === 'ALL'
    );
    res.json({ success: true, notifications: list.slice(0, 100) });
  });

  app.post('/api/notifications/user', async (req, res) => {
    const { id, userId, title, message, reason, type, createdAtMs } = req.body || {};
    if (!userId || !String(message || '').trim()) {
      return res.status(400).json({ success: false, message: 'userId and message are required' });
    }
    const notif = await pushUserNotificationServer({
      ...(id ? { id: String(id) } : {}),
      userId: String(userId),
      title: String(title || 'Deshi Win Notification'),
      message: String(message),
      reason: reason ? String(reason) : undefined,
      type: type === 'bonus' || type === 'turnover' ? type : 'system',
      ...(createdAtMs ? { createdAtMs: Number(createdAtMs) } : {})
    });
    res.json({ success: true, notification: notif });
  });

  app.get('/api/support/messages', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const userIdFilter = req.query.userId ? String(req.query.userId) : '';
    const now = Date.now();
    if (now - lastSupportMsgsFbHydrateAt > 90000 || (store.supportMessages || []).length === 0) {
      try {
        const fbMsgs = await listFirestoreCollection('supportMessages', 400).catch(() => []);
        lastSupportMsgsFbHydrateAt = now;
        if (Array.isArray(fbMsgs) && fbMsgs.length > 0) {
          const msgMap = new Map<string, any>();
          (store.supportMessages || []).forEach((m: any) => {
            if (m?.id) msgMap.set(String(m.id), m);
          });
          fbMsgs.forEach((fm: any) => {
            const docData = fm?.data ? { ...fm.data, id: fm.id } : fm;
            if (docData?.id && !msgMap.has(String(docData.id))) {
              msgMap.set(String(docData.id), docData);
            }
          });
          const merged = Array.from(msgMap.values())
            .sort((a, b) => (Number(a.timestamp || 0) - Number(b.timestamp || 0)))
            .slice(-500);
          if (merged.length !== (store.supportMessages || []).length) {
            store.supportMessages = merged;
          }
        }
      } catch {}
    }
    const msgs = userIdFilter
      ? (store.supportMessages || []).filter((m) => m.userId === userIdFilter)
      : (store.supportMessages || []);
    const sorted = [...msgs].sort((a, b) => (Number(a.timestamp || 0) - Number(b.timestamp || 0)));
    res.json({ success: true, messages: sorted.slice(-500) });
  });

  app.post('/api/support/messages', async (req, res) => {
    const {
      userId,
      userUid,
      userNickname,
      userPhone,
      sender,
      channel,
      category,
      text,
      imageUrl,
      repliedByRole,
      repliedByName
    } = req.body || {};
    if (!userId || (!String(text || '').trim() && !imageUrl)) {
      return res.status(400).json({ success: false, message: 'Message text or image is required' });
    }

    const resolvedChannel: 'support' | 'agent_line' | 'mentor_chat' =
      channel === 'agent_line'
        ? 'agent_line'
        : channel === 'mentor_chat'
        ? 'mentor_chat'
        : 'support';
    const resolvedCategory = classifySupportCategory(String(text || ''), resolvedChannel, category);

    const msg = {
      id: `cs_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: String(userId),
      userUid: String(userUid || ''),
      userNickname: String(userNickname || 'Member'),
      userPhone: String(userPhone || ''),
      sender: sender === 'admin' ? 'admin' : 'user',
      channel: resolvedChannel,
      category: resolvedCategory,
      ...(repliedByRole ? { repliedByRole: repliedByRole === 'mentor' ? 'mentor' : 'admin' } : {}),
      ...(repliedByName ? { repliedByName: String(repliedByName) } : {}),
      text: String(text || '').trim(),
      imageUrl: typeof imageUrl === 'string' && imageUrl.startsWith('data:image/') ? imageUrl : undefined,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      timestamp: Date.now()
    };

    store.supportMessages = [...(store.supportMessages || []), msg].slice(-500);
    saveStore(store);
    const savedToFirestore = await patchFirestoreDoc('supportMessages', msg.id, msg).catch(() => false);

    // Notify user immediately if Admin replies regarding Deposit / Withdrawal problem
    if (
      msg.sender === 'admin' &&
      (resolvedCategory === 'deposit_problem' || resolvedCategory === 'withdraw_problem') &&
      msg.text
    ) {
      await pushUserNotificationServer({
        userId: msg.userId,
        title:
          resolvedCategory === 'deposit_problem'
            ? 'Deposit Problem Update'
            : 'Withdrawal Problem Update',
        message: msg.text,
        reason: 'Live Support Reply',
        type: 'system'
      });
    }

    res.json({ success: true, message: msg, savedToFirestore: Boolean(savedToFirestore) });
  });

  app.post('/api/support/verify-uid', async (req, res) => {
    const rawUid = String(req.body?.uid || '').trim();
    const digitsOnly = rawUid.replace(/\D/g, '');
    if (!rawUid || digitsOnly.length < 4) {
      return res.json({ success: true, matched: false, uid: rawUid });
    }
    let matchedUser = (store.users || []).find(
      (u: any) =>
        String(u.uid || '').trim() === rawUid ||
        (digitsOnly && String(u.uid || '').trim() === digitsOnly)
    );
    if (!matchedUser) {
      const byUid = await runFirestoreQuery({
        from: [{ collectionId: 'users' }],
        where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: digitsOnly || rawUid } } },
        limit: 1
      }).catch(() => []);
      if (byUid[0]?.data) {
        matchedUser = byUid[0].data;
      }
    }
    return res.json({
      success: true,
      matched: Boolean(matchedUser),
      uid: matchedUser ? String(matchedUser.uid || rawUid) : rawUid
    });
  });

  app.post('/api/support/auto-reply', async (req, res) => {
    const { userId, userUid, userNickname, userPhone, channel, category, text, suppressAutoReply } = req.body || {};
    if (suppressAutoReply) {
      return res.json({ success: true, suppressed: true, reply: null });
    }
    if (!userId || !String(text || '').trim()) {
      return res.status(400).json({ success: false, message: 'userId and text are required' });
    }
    const resolvedChannel: 'support' | 'agent_line' | 'mentor_chat' =
      channel === 'agent_line'
        ? 'agent_line'
        : channel === 'mentor_chat'
        ? 'mentor_chat'
        : 'support';
    const resolvedCategory = classifySupportCategory(String(text || ''), resolvedChannel, category);
    const replyText = await generateSmartSupportAutoReply({
      userId: String(userId),
      userUid: userUid ? String(userUid) : undefined,
      userPhone: userPhone ? String(userPhone) : undefined,
      text: String(text || ''),
      channel: resolvedChannel,
      category: resolvedCategory
    });

    const aiMsg = {
      id: `cs_ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: String(userId),
      userUid: String(userUid || ''),
      userNickname: String(userNickname || 'Member'),
      userPhone: String(userPhone || ''),
      sender: 'admin' as const,
      channel: resolvedChannel,
      category: resolvedCategory,
      repliedByRole: resolvedChannel === 'mentor_chat' ? ('mentor' as const) : ('admin' as const),
      repliedByName: resolvedChannel === 'mentor_chat' ? 'Mentor AI Assistant' : 'Deshi Win AI Assistant',
      text: replyText,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      timestamp: Date.now()
    };

    store.supportMessages = [...(store.supportMessages || []), aiMsg].slice(-500);
    saveStore(store);
    const savedToFirestore = await patchFirestoreDoc('supportMessages', aiMsg.id, aiMsg).catch(() => false);
    res.json({ success: true, reply: aiMsg, category: resolvedCategory, savedToFirestore: Boolean(savedToFirestore) });
  });

  // 5F. Structured Support Tickets (Deposit Not Received / Withdrawal Problem — Requires Login & UID)
  app.get('/api/support-tickets', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const userIdFilter = String(req.query.userId || '').trim();
    const uidFilter = String(req.query.uid || '').trim();
    const list = (store.supportTickets || []).filter((t: any) => {
      if (userIdFilter && t.userId !== userIdFilter) return false;
      if (uidFilter && t.uid !== uidFilter) return false;
      return true;
    });
    res.json({ success: true, tickets: list.slice(0, 400) });
  });

  app.post('/api/support-tickets', (req, res) => {
    const { id, userId, uid, userPhone, userNickname, topic, trxId, orderId, amount, message, receiptImage, createdAtMs } = req.body || {};
    if (!userId || userId === 'guest' || !uid) {
      return res.status(401).json({ success: false, message: 'Login and valid UID required to submit support ticket' });
    }
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      return res.status(400).json({ success: false, message: 'Please describe your issue' });
    }
    const nowMs = Number(createdAtMs) || Date.now();
    const ticket = {
      id: String(id || `tkt_${nowMs}_${Math.random().toString(36).slice(2, 7)}`).trim(),
      userId: String(userId).trim(),
      uid: String(uid).trim(),
      userPhone: String(userPhone || '').trim(),
      userNickname: String(userNickname || '').trim(),
      topic: ['deposit_not_received', 'withdrawal_problem', 'account_recovery', 'salary_inquiry', 'other'].includes(String(topic))
        ? String(topic)
        : 'other',
      ...(trxId ? { trxId: String(trxId).trim().toUpperCase() } : {}),
      ...(orderId ? { orderId: String(orderId).trim() } : {}),
      ...(amount !== undefined && String(amount).trim() ? { amount: String(amount).trim() } : {}),
      ...(typeof receiptImage === 'string' && receiptImage.startsWith('data:image/')
        ? { receiptImage: receiptImage.slice(0, 340000) }
        : {}),
      message: cleanMsg.slice(0, 4000),
      status: 'pending',
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      time: new Date(nowMs).toLocaleString()
    };
    store.supportTickets = [
      ticket,
      ...(store.supportTickets || []).filter((x: any) => x.id !== ticket.id)
    ].slice(0, 400);
    saveStore(store);
    patchFirestoreDoc('supportTickets', ticket.id, ticket).catch(() => false);
    res.json({ success: true, ticket });
  });

  app.post('/api/support-tickets/update', async (req, res) => {
    const { id, status, adminReply, repliedBy } = req.body || {};
    const ticket = (store.supportTickets || []).find((t: any) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
    if (status && ['pending', 'processing', 'resolved'].includes(String(status))) {
      ticket.status = status;
    }
    const cleanReply = typeof adminReply === 'string' && adminReply.trim() ? adminReply.trim().slice(0, 4000) : '';
    if (cleanReply) {
      ticket.adminReply = cleanReply;
    }
    if (repliedBy) ticket.repliedBy = String(repliedBy);
    ticket.updatedAtMs = Date.now();
    saveStore(store);

    // Send user notification whenever Admin responds or updates Deposit / Withdrawal / Support tickets
    if (ticket.userId) {
      const topicTitle =
        ticket.topic === 'deposit_not_received'
          ? 'Deposit Problem Update'
          : ticket.topic === 'withdrawal_problem'
          ? 'Withdrawal Problem Update'
          : ticket.topic === 'salary_inquiry'
          ? 'Salary Ticket Update'
          : 'Support Ticket Update';
      const notifBody = cleanReply
        ? cleanReply
        : `Your ${ticket.topic.replace(/_/g, ' ')} ticket status is now ${String(ticket.status).toUpperCase()}.`;
      await pushUserNotificationServer({
        userId: ticket.userId,
        title: `${topicTitle} (${String(ticket.status).toUpperCase()})`,
        message: notifBody,
        reason: ticket.trxId ? `TRX/Order: ${ticket.trxId}` : `UID ${ticket.uid}`,
        type: 'system'
      });
    }

    res.json({ success: true, ticket });
  });

  // 5G. ADD USDT ADDRESS Verification API (5-Field Submission + Anti-Duplicate + Admin Review)
  const isUsdtAddressUsedElsewhere = async (addr: string, userId?: string): Promise<boolean> => {
    const norm = String(addr || '').trim().toUpperCase();
    if (!norm) return false;
    const checkList = (usersList: any[], reqList: any[]): boolean => {
      const inUsers = usersList.some(
        (u: any) =>
          u &&
          String(u.id || '') !== String(userId || '') &&
          String(u.uid || '') !== String(userId || '') &&
          String(u.boundUsdt || '').trim().toUpperCase() === norm
      );
      if (inUsers) return true;
      return reqList.some(
        (r: any) =>
          r &&
          (r.status === 'pending' || r.status === 'approved') &&
          String(r.userId || '') !== String(userId || '') &&
          String(r.usdtAddress || '').trim().toUpperCase() === norm
      );
    };
    if (checkList(store.users || [], store.usdtBindRequests || [])) return true;
    try {
      const [fbUsers, fbReqs] = await Promise.all([
        listFirestoreCollection('users', 400).catch(() => []),
        listFirestoreCollection('usdtBindRequests', 300).catch(() => [])
      ]);
      if (checkList(fbUsers.map((x) => x.data), fbReqs.map((x) => x.data))) return true;
    } catch {}
    return false;
  };

  app.get('/api/usdt-bind/list', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const fbReqs = await listFirestoreCollection('usdtBindRequests', 250).catch(() => []);
      if (fbReqs.length > 0) {
        const byId = new Map<string, any>();
        (store.usdtBindRequests || []).forEach((r: any) => {
          if (r?.id) byId.set(String(r.id), r);
        });
        fbReqs.forEach(({ id, data }) => {
          if (data && id) {
            const cur = byId.get(id);
            if (!cur || Number(data.reviewedAtMs || data.createdAtMs || 0) >= Number(cur.reviewedAtMs || cur.createdAtMs || 0)) {
              byId.set(id, { ...data, id });
            }
          }
        });
        store.usdtBindRequests = Array.from(byId.values()).sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      }
    } catch {}
    const userIdFilter = String(req.query.userId || '').trim();
    const list = userIdFilter
      ? (store.usdtBindRequests || []).filter((r: any) => r.userId === userIdFilter)
      : (store.usdtBindRequests || []);
    res.json({ success: true, requests: list.slice(0, 300) });
  });

  app.post('/api/usdt-bind/submit', async (req, res) => {
    const {
      id,
      userId,
      uid,
      userPhone,
      userNickname,
      gameId,
      usdtAddress,
      network,
      usdtScreenshot,
      idFrontImage,
      idBackImage
    } = req.body || {};

    if (!userId || userId === 'guest') {
      return res.status(401).json({ success: false, message: 'Please log in first to bind your USDT address.' });
    }
    const cleanGameId = String(gameId || uid || '').trim();
    const cleanAddr = String(usdtAddress || '').trim();
    if (!cleanGameId) {
      return res.status(400).json({ success: false, message: 'DESHI WIN Game Id is required.' });
    }
    if (cleanAddr.length < 16 || cleanAddr.length > 160) {
      return res.status(400).json({ success: false, message: 'Please enter a valid USDT Address (TRC20 / BEP20).' });
    }
    if (!usdtScreenshot || !idFrontImage || !idBackImage) {
      return res.status(400).json({
        success: false,
        message: 'USDT Address screenshot, Identity Card Front, and Identity Card Back are all required.'
      });
    }

    const duplicate = await isUsdtAddressUsedElsewhere(cleanAddr, String(userId));
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'This USDT address is already bound or under verification on another account!'
      });
    }

    const nowMs = Date.now();
    const reqId = String(id || `ubind_${nowMs}_${Math.random().toString(36).slice(2, 7)}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const record = {
      id: reqId,
      userId: String(userId),
      uid: String(uid || cleanGameId),
      userPhone: String(userPhone || ''),
      userNickname: String(userNickname || 'Member'),
      gameId: cleanGameId.slice(0, 64),
      usdtAddress: cleanAddr.slice(0, 160),
      network: String(network || (cleanAddr.startsWith('T') ? 'TRC20' : 'BEP20')).slice(0, 24),
      usdtScreenshot: String(usdtScreenshot).slice(0, 340000),
      idFrontImage: String(idFrontImage).slice(0, 340000),
      idBackImage: String(idBackImage).slice(0, 340000),
      status: 'pending' as const,
      time: new Date(nowMs).toLocaleString(),
      createdAtMs: nowMs
    };
    store.usdtBindRequests = [record, ...(store.usdtBindRequests || []).filter((x: any) => x.id !== reqId)].slice(0, 400);
    saveStore(store);
    await patchFirestoreDoc('usdtBindRequests', reqId, record).catch(() => false);
    res.json({ success: true, request: record });
  });

  app.post('/api/usdt-bind/review', async (req, res) => {
    const { id, action, rejectionReason } = req.body || {};
    if (!id || (action !== 'approve' && action !== 'reject')) {
      return res.status(400).json({ success: false, message: 'id and action (approve/reject) required.' });
    }
    let record = (store.usdtBindRequests || []).find((r: any) => r.id === id);
    if (!record) {
      const fbDoc = await getFirestoreDoc('usdtBindRequests', String(id)).catch(() => null);
      if (fbDoc) record = { ...fbDoc, id: String(id) };
    }
    if (!record) {
      return res.status(404).json({ success: false, message: 'USDT bind request not found.' });
    }

    const nowMs = Date.now();
    if (action === 'approve') {
      const duplicate = await isUsdtAddressUsedElsewhere(record.usdtAddress, record.userId);
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'This USDT address is already bound to another user account!'
        });
      }
      record.status = 'approved';
      record.reviewedAtMs = nowMs;
      record.adminNote = 'Verified & approved by Admin';
      const uIdx = store.users.findIndex((u: any) => u.id === record.userId || u.uid === record.userId || u.uid === record.gameId);
      if (uIdx >= 0) {
        store.users[uIdx].boundUsdt = record.usdtAddress;
        store.users[uIdx].usdtNetwork = record.network || (record.usdtAddress.startsWith('T') ? 'TRC20' : 'BEP20');
        store.users[uIdx].updatedAt = nowMs;
        await patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
      } else {
        const fbUser = await getFirestoreDoc('users', String(record.userId)).catch(() => null);
        if (fbUser) {
          await patchFirestoreDoc('users', String(record.userId), {
            ...fbUser,
            boundUsdt: record.usdtAddress,
            usdtNetwork: record.network || (record.usdtAddress.startsWith('T') ? 'TRC20' : 'BEP20'),
            updatedAt: nowMs
          }).catch(() => false);
        }
      }
    } else {
      const reason = String(rejectionReason || '').trim() || 'Rejected by Admin — please check your USDT address and ID documents.';
      record.status = 'rejected';
      record.rejectionReason = reason.slice(0, 500);
      record.adminNote = reason.slice(0, 500);
      record.reviewedAtMs = nowMs;
    }

    store.usdtBindRequests = [record, ...(store.usdtBindRequests || []).filter((x: any) => x.id !== record.id)].slice(0, 400);
    saveStore(store);
    await patchFirestoreDoc('usdtBindRequests', String(record.id), record).catch(() => false);
    res.json({ success: true, request: record });
  });

  // 5G-2. Modify E-Wallet Information Requests & Review
  app.get('/api/ewallet-modify/list', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const fbReqs = await listFirestoreCollection('ewalletModifyRequests', 250).catch(() => []);
      if (fbReqs.length > 0) {
        const byId = new Map<string, any>();
        (store.ewalletModifyRequests || []).forEach((r: any) => {
          if (r?.id) byId.set(String(r.id), r);
        });
        fbReqs.forEach(({ id, data }) => {
          if (data && id) {
            const cur = byId.get(id);
            if (!cur || Number(data.reviewedAtMs || data.createdAtMs || 0) >= Number(cur.reviewedAtMs || cur.createdAtMs || 0)) {
              byId.set(id, { ...data, id });
            }
          }
        });
        store.ewalletModifyRequests = Array.from(byId.values()).sort(
          (a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)
        );
      }
    } catch {}
    const userIdFilter = String(req.query.userId || '').trim();
    const list = userIdFilter
      ? (store.ewalletModifyRequests || []).filter((r: any) => r.userId === userIdFilter)
      : (store.ewalletModifyRequests || []);
    res.json({ success: true, requests: list.slice(0, 300) });
  });

  app.post('/api/ewallet-modify/submit', async (req, res) => {
    const {
      id,
      userId,
      uid,
      userPhone,
      userNickname,
      modificationCategory,
      oldWalletType,
      oldBeneficiaryName,
      oldWalletNo,
      newWalletType,
      newBeneficiaryName,
      newWalletNo,
      identityCardImage,
      oldWalletImg1,
      oldWalletImg2,
      newWalletImg
    } = req.body || {};

    if (!userId || userId === 'guest') {
      return res.status(401).json({ success: false, message: 'Please log in first to modify E-Wallet information.' });
    }
    const cat = String(modificationCategory || '').trim();
    const oldType = String(oldWalletType || '').trim();
    const oldName = String(oldBeneficiaryName || '').trim();
    const oldNo = String(oldWalletNo || '').trim();
    const newType = String(newWalletType || '').trim();
    const newName = String(newBeneficiaryName || '').trim();
    const newNo = String(newWalletNo || '').trim();

    if (!cat || !oldType || !oldName || !oldNo || !newType || !newName || !newNo) {
      return res.status(400).json({ success: false, message: 'All required E-Wallet modification fields must be filled.' });
    }
    if (!identityCardImage || !oldWalletImg1 || !newWalletImg) {
      return res.status(400).json({
        success: false,
        message: 'Identity Card, OLD E-Wallet 1, and NEW E-Wallet photos are required.'
      });
    }

    const nowMs = Date.now();
    const reqId = String(id || `ewmod_${nowMs}_${Math.random().toString(36).slice(2, 7)}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const record = {
      id: reqId,
      userId: String(userId),
      uid: String(uid || ''),
      userPhone: String(userPhone || ''),
      userNickname: String(userNickname || 'Member'),
      modificationCategory: cat.slice(0, 120),
      oldWalletType: oldType.slice(0, 40),
      oldBeneficiaryName: oldName.slice(0, 500),
      oldWalletNo: oldNo.slice(0, 64),
      newWalletType: newType.slice(0, 40),
      newBeneficiaryName: newName.slice(0, 500),
      newWalletNo: newNo.slice(0, 64),
      identityCardImage: String(identityCardImage).slice(0, 340000),
      oldWalletImg1: String(oldWalletImg1).slice(0, 340000),
      ...(typeof oldWalletImg2 === 'string' && oldWalletImg2 ? { oldWalletImg2: String(oldWalletImg2).slice(0, 340000) } : {}),
      newWalletImg: String(newWalletImg).slice(0, 340000),
      status: 'pending' as const,
      time: new Date(nowMs).toLocaleString(),
      createdAtMs: nowMs
    };

    store.ewalletModifyRequests = [
      record,
      ...(store.ewalletModifyRequests || []).filter((x: any) => x.id !== reqId)
    ].slice(0, 400);
    saveStore(store);
    await patchFirestoreDoc('ewalletModifyRequests', reqId, record).catch(() => false);
    res.json({ success: true, request: record });
  });

  app.post('/api/ewallet-modify/review', async (req, res) => {
    const { id, action, rejectionReason } = req.body || {};
    if (!id || (action !== 'approve' && action !== 'reject')) {
      return res.status(400).json({ success: false, message: 'id and action (approve/reject) required.' });
    }
    let record = (store.ewalletModifyRequests || []).find((r: any) => r.id === id);
    if (!record) {
      const fbDoc = await getFirestoreDoc('ewalletModifyRequests', String(id)).catch(() => null);
      if (fbDoc) record = { ...fbDoc, id: String(id) };
    }
    if (!record) {
      return res.status(404).json({ success: false, message: 'E-Wallet modification request not found.' });
    }

    const nowMs = Date.now();
    let updatedUserResponse: any = null;
    if (action === 'approve') {
      record.status = 'approved';
      record.reviewedAtMs = nowMs;
      record.adminNote = 'E-Wallet modification approved by Admin';

      const normNewNo = normalizePhoneServer(record.newWalletNo) || String(record.newWalletNo).replace(/\D/g, '') || String(record.newWalletNo).trim();
      const normOldNo = normalizePhoneServer(record.oldWalletNo) || String(record.oldWalletNo).replace(/\D/g, '') || String(record.oldWalletNo).trim();
      const mappedType = /nagad/i.test(record.newWalletType)
        ? 'Nagad'
        : /rocket/i.test(record.newWalletType)
        ? 'Rocket'
        : /upay/i.test(record.newWalletType)
        ? 'Upay'
        : 'bKash';

      const uIdx = store.users.findIndex((u: any) => u.id === record.userId || (record.uid && u.uid === record.uid));
      const fbUser = uIdx < 0 ? await getFirestoreDoc('users', String(record.userId)).catch(() => null) : null;
      const targetUser = uIdx >= 0 ? store.users[uIdx] : fbUser;
      if (targetUser) {
        const curWallets = getMergedUserWalletsServer(targetUser).map((w) => ({
          ...w,
          addedAt: w.addedAt || new Date(nowMs).toLocaleDateString()
        }));
        let matchIdx = curWallets.findIndex(
          (w: any) =>
            w &&
            ((normalizePhoneServer(String(w.number || '')) || String(w.number || '').replace(/\D/g, '')) === normOldNo ||
              String(w.number || '').trim() === String(record.oldWalletNo).trim())
        );
        if (matchIdx < 0 && record.oldWalletType) {
          const oldTypeLower = String(record.oldWalletType).trim().toLowerCase();
          const typeMatches = curWallets
            .map((w, idx) => ({ w, idx }))
            .filter((x) => String(x.w.type || '').trim().toLowerCase() === oldTypeLower);
          if (typeMatches.length === 1) {
            matchIdx = typeMatches[0].idx;
          }
        }
        const replacedOldNum =
          matchIdx >= 0
            ? normalizePhoneServer(curWallets[matchIdx].number) || curWallets[matchIdx].number
            : normOldNo;
        const nextEntry = {
          id: matchIdx >= 0 ? curWallets[matchIdx].id : `bw_${nowMs}`,
          type: mappedType,
          number: normNewNo,
          accountName: record.newBeneficiaryName,
          addedAt: new Date(nowMs).toLocaleDateString()
        };
        if (matchIdx >= 0) {
          curWallets[matchIdx] = nextEntry;
        } else if (curWallets.length < 2) {
          curWallets.push(nextEntry);
        } else {
          curWallets[0] = nextEntry;
        }

        const dedupedWallets: typeof curWallets = [];
        const seenW = new Set<string>();
        for (const item of curWallets) {
          const key = normalizePhoneServer(item.number) || item.number;
          if (!key || seenW.has(key)) continue;
          seenW.add(key);
          dedupedWallets.push(item);
        }
        const finalWallets = dedupedWallets.slice(0, 2);
        const firstBkash = finalWallets.find((w) => w.type === 'bKash')?.number || '';
        const firstNagad = finalWallets.find((w) => w.type === 'Nagad')?.number || '';

        const nextPatch: any = {
          ...targetUser,
          boundWallets: finalWallets,
          boundBkash: firstBkash,
          boundNagad: firstNagad,
          updatedAt: nowMs
        };
        updatedUserResponse = nextPatch;
        if (uIdx >= 0) store.users[uIdx] = nextPatch;
        await patchFirestoreDoc('users', String(nextPatch.id || record.userId), nextPatch).catch(() => false);

        if (replacedOldNum && replacedOldNum !== normNewNo) {
          store.boundNumbers = (store.boundNumbers || []).filter(
            (item: any) => (normalizePhoneServer(typeof item === 'string' ? item : item?.number || '') || String(item || '').replace(/\D/g, '')) !== replacedOldNum
          );
          await deleteFirestoreDoc('boundWallets', replacedOldNum).catch(() => false);
        }
        if (
          normNewNo &&
          !(store.boundNumbers || []).some(
            (item: any) => (normalizePhoneServer(typeof item === 'string' ? item : item?.number || '') || String(item || '').replace(/\D/g, '')) === normNewNo
          )
        ) {
          store.boundNumbers.push(normNewNo);
        }
        await patchFirestoreDoc('boundWallets', normNewNo, {
          number: normNewNo,
          type: mappedType,
          ...(record.newBeneficiaryName ? { accountName: String(record.newBeneficiaryName).slice(0, 120) } : {}),
          userId: String(nextPatch.id || record.userId),
          userPhone: String(nextPatch.phone || record.userPhone || ''),
          createdAt: new Date(nowMs).toISOString()
        }).catch(() => false);
      }

      await pushUserNotificationServer({
        userId: String(record.userId),
        title: 'E-Wallet Modification Approved',
        message: `Your E-Wallet update (${record.newWalletType}: ${record.newWalletNo}) has been approved by Admin.`,
        type: 'system'
      }).catch(() => {});
    } else {
      const reason = String(rejectionReason || '').trim() || 'Rejected by Admin — please check your E-Wallet photos & details.';
      record.status = 'rejected';
      record.rejectionReason = reason.slice(0, 500);
      record.adminNote = reason.slice(0, 500);
      record.reviewedAtMs = nowMs;

      await pushUserNotificationServer({
        userId: String(record.userId),
        title: 'E-Wallet Modification Rejected',
        message: reason.slice(0, 500),
        reason: reason.slice(0, 500),
        type: 'system'
      }).catch(() => {});
    }

    store.ewalletModifyRequests = [
      record,
      ...(store.ewalletModifyRequests || []).filter((x: any) => x.id !== record.id)
    ].slice(0, 400);
    saveStore(store);
    await patchFirestoreDoc('ewalletModifyRequests', String(record.id), record).catch(() => false);
    res.json({ success: true, request: record, ...(updatedUserResponse ? { updatedUser: updatedUserResponse } : {}) });
  });

  // 5H. Admin Reset All Members API (Wipes all members & member records cleanly, preserves admin & site config)
  app.post('/api/admin/reset-all-members', async (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    try {
      const preservedUsers = (store.users || []).filter((u: any) => u && u.role === 'ADMIN');
      const nowMs = Date.now();
      const nextEpoch = Number(store.settings?.membersResetEpoch || 0) + 1;

      const colsToPurge = [
        'users',
        'deposits',
        'withdraws',
        'transactions',
        'referrals',
        'supportTickets',
        'supportMessages',
        'passwordRequests',
        'wingoBets',
        'notifications',
        'marketPools',
        'ludoRooms',
        'sportsBets',
        'usdtBindRequests',
        'ewalletModifyRequests',
        'boundWallets'
      ];

      await Promise.all(
        colsToPurge.map(async (col) => {
          const docs = await listFirestoreCollection(col, 400).catch(() => []);
          await Promise.all(
            docs
              .filter((d) => !(col === 'users' && d.data?.role === 'ADMIN'))
              .map((d) => deleteFirestoreDoc(col, d.id).catch(() => false))
          );
        })
      );

      store.users = preservedUsers;
      store.deposits = [];
      store.withdraws = [];
      store.boundNumbers = [];
      store.passwordRequests = [];
      store.wingoBets = [];
      store.lotteryBets = [];
      store.supportMessages = [];
      store.supportTickets = [];
      store.usdtBindRequests = [];
      store.ewalletModifyRequests = [];
      store.referrals = [];
      store.marketPools = {};
      store.ludoRooms = {};
      store.sportsBets = [];
      store.recentWins = [];
      store.notifications = [];
      store.settings.membersResetEpoch = nextEpoch;
      store.settings.updatedAt = nowMs;

      saveStore(store);
      flushStoreSync(store);
      await patchFirestoreDoc('appConfig', 'settings', store.settings).catch(() => false);

      res.json({
        success: true,
        membersResetEpoch: nextEpoch,
        message: 'All member accounts, wallets, bets, and histories have been permanently cleared.'
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Member reset failed' });
    }
  });

  // 6. External WinGo, K3 & 5D History Proxies with Live Cache Relay & Daily-Aligned 50-Issue Sync
  const seededVal = (seedStr: string, mod: number) => {
    const hash = crypto.createHash('sha256').update(seedStr).digest();
    return hash.readUInt32BE(0) % mod;
  };

  const lotteryUpstreamCache: Record<string, { list: any[]; expiresAt: number; freshUntil: number; source?: string }> = {};
  const lotteryUpstreamInFlight = new Map<string, Promise<{ list: any[]; source: string }>>();
  const wingoFbSyncAt: Record<string, { head: string; count: number; ts: number }> = {};

  function persistWingoHistoryModeServer(modeParam: string, incomingList: any[]) {
    if (!['30s', '1m', '3m', '5m'].includes(modeParam)) return [];
    if (!store.wingoHistory || typeof store.wingoHistory !== 'object') {
      store.wingoHistory = {};
    }
    const merged = mergeWingoHistoryServer(store.wingoHistory[modeParam] || [], incomingList, 2000);
    store.wingoHistory[modeParam] = merged;
    const head = String(merged[0]?.issueNumber || '');
    const count = merged.length;
    const prevSync = wingoFbSyncAt[modeParam];
    const now = Date.now();
    if (
      count > 0 &&
      (!prevSync || prevSync.head !== head || count > prevSync.count || now - prevSync.ts > 60_000)
    ) {
      wingoFbSyncAt[modeParam] = { head, count, ts: now };
      saveStore(store);
      patchFirestoreDoc('wingoHistory', modeParam, {
        mode: modeParam,
        items: merged.map((item) => ({
          issueNumber: String(item.issueNumber || ''),
          number: Math.min(9, Math.max(0, Math.round(Number(item.number) || 0))),
          time: String(item.time || ''),
          ...(item.premium !== undefined ? { premium: String(item.premium) } : {}),
          ...(item.source ? { source: String(item.source) } : {})
        })),
        updatedAt: now
      }).catch(() => false);
    }
    return merged;
  }

  function buildDailyIssueNumber(
    game: 'wingo' | 'k3' | 'd5',
    modeParam: string,
    dur: number,
    issueMs: number
  ): string {
    const d = new Date(issueMs);
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
    const utcSecOfDay = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
    const dailyIdx = Math.floor(utcSecOfDay / dur) + 1;

    let prefix = '1000';
    let offset = 10000;
    if (game === 'wingo') {
      prefix = '1000';
      offset =
        modeParam === '30s' ? 50000 : modeParam === '1m' ? 10000 : modeParam === '3m' ? 20000 : 30000;
    } else if (game === 'k3') {
      prefix =
        modeParam === '1m' ? '1010' : modeParam === '3m' ? '1020' : modeParam === '5m' ? '1030' : '1040';
      offset = 10000;
    } else {
      prefix =
        modeParam === '1m' ? '1030' : modeParam === '3m' ? '1031' : modeParam === '5m' ? '1032' : '1033';
      offset = 10000;
    }

    return `${ymd}${prefix}${String(offset + dailyIdx).padStart(5, '0')}`;
  }

  app.post('/api/lottery/cache', (req, res) => {
    const { game, mode, list } = req.body || {};
    if (
      (game === 'wingo' || game === 'k3' || game === 'd5') &&
      typeof mode === 'string' &&
      Array.isArray(list) &&
      list.length > 0 &&
      (list[0]?.issueNumber || list[0]?.periodNumber)
    ) {
      const cleanMode = mode.toLowerCase();
      const key = `${game}:${cleanMode}`;
      const now = Date.now();
      const taggedList = game === 'wingo'
        ? list.map((x: any) => ({ ...x, source: x?.source === 'local' || x?.source === 'synced' ? x.source : 'api' }))
        : list.slice(0, 50);
      const mergedList = game === 'wingo' ? persistWingoHistoryModeServer(cleanMode, taggedList) : taggedList;
      lotteryUpstreamCache[key] = {
        list: mergedList,
        freshUntil: now + 10_000,
        expiresAt: now + 90_000,
        source: 'api'
      };
    }
    res.json({ success: true });
  });

  app.post('/api/wingo/history/push', (req, res) => {
    const { mode, list, item } = req.body || {};
    const modeParam = String(mode || '30s').toLowerCase();
    const rawIncoming = Array.isArray(list) ? list : item ? [item] : [];
    const incoming = rawIncoming.filter((x: any) => x?.source !== 'synced');
    if (incoming.length > 0) {
      const merged = persistWingoHistoryModeServer(modeParam, incoming);
      return res.json({ success: true, count: merged.length, list: merged });
    }
    res.json({ success: true, count: (store.wingoHistory?.[modeParam] || []).length });
  });

  app.get('/api/wingo/history', async (req, res) => {
    const modeParam = String(req.query.mode || '30s').toLowerCase();
    const limitParam = Math.min(2000, Math.max(10, Number(req.query.limit) || 2000));
    const cacheKey = `wingo:${modeParam}`;
    const existingCache = lotteryUpstreamCache[cacheKey];
    if (existingCache && existingCache.freshUntil > Date.now() && existingCache.list.length > 0) {
      const cacheSrc = existingCache.source || 'cache';
      if (cacheSrc === 'api' || cacheSrc === 'cache') {
        const mergedCached = mergeWingoHistoryServer(store.wingoHistory?.[modeParam] || [], existingCache.list, 2000);
        return res.json({
          success: true,
          list: (mergedCached.length > 0 ? mergedCached : existingCache.list).slice(0, limitParam),
          source: cacheSrc
        });
      }
      return res.json({
        success: true,
        list: existingCache.list.slice(0, limitParam),
        source: cacheSrc
      });
    }

    let pending = lotteryUpstreamInFlight.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const segmentMap: Record<string, string> = {
          '30s': 'WinGo_30S',
          '1m': 'WinGo_1M',
          '3m': 'WinGo_3M',
          '5m': 'WinGo_5M'
        };
        const segment = segmentMap[modeParam] || 'WinGo_30S';
        const url = `https://draw.ar-lottery01.com/WinGo/${segment}/GetHistoryIssuePage.json?pageNo=1&pageSize=50&ts=${Date.now()}`;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const upstream = await fetch(url, {
            signal: controller.signal,
            headers: {
              Accept: 'application/json, text/plain, */*',
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Referer: 'https://draw.ar-lottery01.com/'
            }
          });
          clearTimeout(timeoutId);

          if (upstream.ok) {
            const text = await upstream.text();
            if (text.trim().startsWith('{')) {
              const parsed = JSON.parse(text);
              const list = parsed?.data?.list || parsed?.list || [];
              if (Array.isArray(list) && list.length > 0) {
                if (list.length < 500) {
                  try {
                    const seen = new Set(list.map((x: any) => String(x?.issueNumber || x?.issue || '')));
                    const batchSize = list.length <= 12 ? 10 : 50;
                    const maxPage = batchSize === 10 ? 50 : 12;
                    const chunkSize = 10;
                    for (let start = 2; start <= maxPage && list.length < 500; start += chunkSize) {
                      const end = Math.min(maxPage, start + chunkSize - 1);
                      const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);
                      const extraResults = await Promise.allSettled(
                        pages.map((p) =>
                          fetch(
                            `https://draw.ar-lottery01.com/WinGo/${segment}/GetHistoryIssuePage.json?pageNo=${p}&pageSize=${batchSize}&ts=${Date.now()}`,
                            {
                              headers: {
                                Accept: 'application/json, text/plain, */*',
                                'User-Agent':
                                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                                Referer: 'https://draw.ar-lottery01.com/'
                              }
                            }
                          ).then((r) => (r.ok ? r.text() : ''))
                        )
                      );
                      let addedInChunk = 0;
                      for (const resp of extraResults) {
                        if (resp.status !== 'fulfilled' || !resp.value || !resp.value.trim().startsWith('{')) continue;
                        const pJson = JSON.parse(resp.value);
                        const extra = pJson?.data?.list || pJson?.list || [];
                        if (Array.isArray(extra)) {
                          for (const item of extra) {
                            const key = String(item?.issueNumber || item?.issue || '');
                            if (key && !seen.has(key)) {
                              seen.add(key);
                              list.push(item);
                              addedInChunk += 1;
                            }
                          }
                        }
                      }
                      if (addedInChunk === 0) break;
                    }
                  } catch {}
                }
                const taggedApiList = list.map((x: any) => ({ ...x, source: 'api' }));
                const merged500 = persistWingoHistoryModeServer(modeParam, taggedApiList);
                const now = Date.now();
                lotteryUpstreamCache[cacheKey] = {
                  list: merged500,
                  freshUntil: now + 10_000,
                  expiresAt: now + 90_000,
                  source: 'api'
                };
                return { list: merged500, source: 'api' };
              }
            }
          }
        } catch {}

        const storedHistory = store.wingoHistory?.[modeParam];
        if (Array.isArray(storedHistory) && storedHistory.length > 0) {
          const hasRealApi = storedHistory.some((x: any) => x?.source === 'api');
          if (hasRealApi) {
            return { list: storedHistory.slice(0, 2000), source: 'cache' };
          }
        }

        const cached = lotteryUpstreamCache[cacheKey];
        if (cached && cached.expiresAt > Date.now() && cached.list.length > 0 && cached.source === 'api') {
          return { list: cached.list, source: 'cache' };
        }

        const dur = modeParam === '30s' ? 30 : modeParam === '1m' ? 60 : modeParam === '3m' ? 180 : 300;
        const nowMs = Date.now();
        const curIdx = Math.floor(Math.floor(nowMs / 1000) / dur);
        const list: any[] = [];
        for (let i = 1; i <= 120; i++) {
          const pIdx = curIdx - i;
          const issueMs = pIdx * dur * 1000;
          const d = new Date(issueMs);
          const issueNumber = buildDailyIssueNumber('wingo', modeParam, dur, issueMs);
          const num = seededVal(`wingo:${modeParam}:${issueNumber}`, 10);
          list.push({
            issueNumber,
            number: String(num),
            time: d.toTimeString().slice(0, 8),
            source: 'synced'
          });
        }
        // Keep synthetic fallback ephemeral — NEVER persist fake draws over official API history!
        lotteryUpstreamCache[cacheKey] = {
          list,
          freshUntil: nowMs + 8_000,
          expiresAt: nowMs + 30_000,
          source: 'synced'
        };
        return { list, source: 'synced' };
      })().finally(() => {
        lotteryUpstreamInFlight.delete(cacheKey);
      });
      lotteryUpstreamInFlight.set(cacheKey, pending);
    }

    const result = await pending;
    return res.json({ success: true, list: result.list.slice(0, limitParam), source: result.source });
  });

  app.get('/api/k3/history', async (req, res) => {
    const modeParam = String(req.query.mode || '1m').toLowerCase();
    const cacheKey = `k3:${modeParam}`;
    const existingCache = lotteryUpstreamCache[cacheKey];
    if (existingCache && existingCache.freshUntil > Date.now() && existingCache.list.length > 0) {
      return res.json({ success: true, list: existingCache.list, source: 'cache' });
    }

    let pending = lotteryUpstreamInFlight.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const segmentMap: Record<string, string> = {
          '1m': 'K3_1M',
          '3m': 'K3_3M',
          '5m': 'K3_5M',
          '10m': 'K3_10M'
        };
        const segment = segmentMap[modeParam] || 'K3_1M';
        const url = `https://draw.ar-lottery01.com/K3/${segment}/GetHistoryIssuePage.json?pageNo=1&pageSize=50&ts=${Date.now()}`;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const upstream = await fetch(url, {
            signal: controller.signal,
            headers: {
              Accept: 'application/json, text/plain, */*',
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Referer: 'https://draw.ar-lottery01.com/'
            }
          });
          clearTimeout(timeoutId);

          if (upstream.ok) {
            const text = await upstream.text();
            if (text.trim().startsWith('{')) {
              const parsed = JSON.parse(text);
              const list = parsed?.data?.list || parsed?.list || [];
              if (Array.isArray(list) && list.length > 0) {
                const sliced = list.slice(0, 50);
                const now = Date.now();
                lotteryUpstreamCache[cacheKey] = {
                  list: sliced,
                  freshUntil: now + 10_000,
                  expiresAt: now + 90_000
                };
                return { list: sliced, source: 'api' };
              }
            }
          }
        } catch {}

        const cached = lotteryUpstreamCache[cacheKey];
        if (cached && cached.expiresAt > Date.now() && cached.list.length > 0) {
          return { list: cached.list, source: 'cache' };
        }

        const dur = modeParam === '1m' ? 60 : modeParam === '3m' ? 180 : modeParam === '5m' ? 300 : 600;
        const nowMs = Date.now();
        const curIdx = Math.floor(Math.floor(nowMs / 1000) / dur);
        const list: any[] = [];
        for (let i = 1; i <= 50; i++) {
          const pIdx = curIdx - i;
          const issueMs = pIdx * dur * 1000;
          const d = new Date(issueMs);
          const issueNumber = buildDailyIssueNumber('k3', modeParam, dur, issueMs);
          const d1 = seededVal(`k3:${modeParam}:${issueNumber}:1`, 6) + 1;
          const d2 = seededVal(`k3:${modeParam}:${issueNumber}:2`, 6) + 1;
          const d3 = seededVal(`k3:${modeParam}:${issueNumber}:3`, 6) + 1;
          list.push({
            issueNumber,
            number: `${d1},${d2},${d3}`,
            time: d.toTimeString().slice(0, 8)
          });
        }
        lotteryUpstreamCache[cacheKey] = {
          list,
          freshUntil: nowMs + 8_000,
          expiresAt: nowMs + 30_000
        };
        return { list, source: 'synced' };
      })().finally(() => {
        lotteryUpstreamInFlight.delete(cacheKey);
      });
      lotteryUpstreamInFlight.set(cacheKey, pending);
    }

    const result = await pending;
    return res.json({ success: true, list: result.list, source: result.source });
  });

  app.get('/api/d5/history', async (req, res) => {
    const modeParam = String(req.query.mode || '1m').toLowerCase();
    const cacheKey = `d5:${modeParam}`;
    const existingCache = lotteryUpstreamCache[cacheKey];
    if (existingCache && existingCache.freshUntil > Date.now() && existingCache.list.length > 0) {
      return res.json({ success: true, list: existingCache.list, source: 'cache' });
    }

    let pending = lotteryUpstreamInFlight.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const segmentMap: Record<string, string> = {
          '1m': 'D5_1M',
          '3m': 'D5_3M',
          '5m': 'D5_5M',
          '10m': 'D5_10M'
        };
        const segment = segmentMap[modeParam] || 'D5_1M';
        const url = `https://draw.ar-lottery01.com/D5/${segment}/GetHistoryIssuePage.json?pageNo=1&pageSize=50&ts=${Date.now()}`;

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const upstream = await fetch(url, {
            signal: controller.signal,
            headers: {
              Accept: 'application/json, text/plain, */*',
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Referer: 'https://draw.ar-lottery01.com/'
            }
          });
          clearTimeout(timeoutId);

          if (upstream.ok) {
            const text = await upstream.text();
            if (text.trim().startsWith('{')) {
              const parsed = JSON.parse(text);
              const list = parsed?.data?.list || parsed?.list || [];
              if (Array.isArray(list) && list.length > 0) {
                const sliced = list.slice(0, 50);
                const now = Date.now();
                lotteryUpstreamCache[cacheKey] = {
                  list: sliced,
                  freshUntil: now + 10_000,
                  expiresAt: now + 90_000
                };
                return { list: sliced, source: 'api' };
              }
            }
          }
        } catch {}

        const cached = lotteryUpstreamCache[cacheKey];
        if (cached && cached.expiresAt > Date.now() && cached.list.length > 0) {
          return { list: cached.list, source: 'cache' };
        }

        const dur = modeParam === '1m' ? 60 : modeParam === '3m' ? 180 : modeParam === '5m' ? 300 : 600;
        const nowMs = Date.now();
        const curIdx = Math.floor(Math.floor(nowMs / 1000) / dur);
        const list: any[] = [];
        for (let i = 1; i <= 50; i++) {
          const pIdx = curIdx - i;
          const issueMs = pIdx * dur * 1000;
          const d = new Date(issueMs);
          const issueNumber = buildDailyIssueNumber('d5', modeParam, dur, issueMs);
          const digits = [0, 1, 2, 3, 4].map((slot) => seededVal(`d5:${modeParam}:${issueNumber}:${slot}`, 10));
          list.push({
            issueNumber,
            number: digits.join(','),
            time: d.toTimeString().slice(0, 8)
          });
        }
        lotteryUpstreamCache[cacheKey] = {
          list,
          freshUntil: nowMs + 8_000,
          expiresAt: nowMs + 30_000
        };
        return { list, source: 'synced' };
      })().finally(() => {
        lotteryUpstreamInFlight.delete(cacheKey);
      });
      lotteryUpstreamInFlight.set(cacheKey, pending);
    }

    const result = await pending;
    return res.json({ success: true, list: result.list, source: result.source });
  });

  // 7. Shared Authoritative Aviator, Lucky Jet & PLANE Crash Engine (Silent 30% Payout Pool & Rolling Cap)
  type CrashGameId = 'aviator' | 'luckyjet' | 'plane';

  function parseCrashGameId(raw: any): CrashGameId {
    if (raw === 'luckyjet') return 'luckyjet';
    if (raw === 'plane') return 'plane';
    return 'aviator';
  }

  function ensureCrashRolling() {
    if (!store.crashRolling || typeof store.crashRolling !== 'object') {
      store.crashRolling = { wagered: 0, paidOut: 0 };
    }
    return store.crashRolling;
  }

  function ensureCrashPoolForRound(game: CrashGameId, roundId: string) {
    if (!store.crashPools || typeof store.crashPools !== 'object') store.crashPools = {};
    const cur = store.crashPools[game];
    if (!cur || cur.roundId !== roundId) {
      store.crashPools[game] = {
        game,
        roundId,
        totalPool: 0,
        totalPaidOut: 0,
        maxPayoutCap: 0,
        forcedCrashMultiplier: 0,
        forcedCrashedAtMs: 0,
        bets: [],
        updatedAt: Date.now()
      };
    }
    return store.crashPools[game];
  }

  function buildAuthoritativeCrashState(game: CrashGameId, nowMs = Date.now()) {
    const base = getSyncedCrashEngineState(game, nowMs);
    const pool = ensureCrashPoolForRound(game, base.roundId);
    const rolling = ensureCrashRolling();

    // Check active bettors & silent 30% pool/rolling payout cap dynamically during flying phase
    if (base.phase === 'flying' && !pool.forcedCrashMultiplier && pool.totalPool > 0) {
      if (pool.totalPaidOut >= pool.maxPayoutCap && pool.totalPaidOut > 0) {
        pool.forcedCrashMultiplier = Math.max(1.0, +(base.currentMultiplier - 0.01).toFixed(2));
        pool.forcedCrashedAtMs = nowMs;
        pool.bets = (pool.bets || []).map((b: any) =>
          b.status === 'active' ? { ...b, status: 'lost' } : b
        );
        pool.updatedAt = nowMs;
        saveStore(store);
      } else {
        const activeBets = (pool.bets || []).filter((b: any) => b.status === 'active');
        if (activeBets.length > 0) {
          const largestActive = Math.max(...activeBets.map((b: any) => Number(b.amount || 0)));
          if (largestActive >= 500) {
            pool.forcedCrashMultiplier = 1.0;
            pool.forcedCrashedAtMs = nowMs;
            pool.bets = (pool.bets || []).map((b: any) =>
              b.status === 'active' ? { ...b, status: 'lost' } : b
            );
            pool.updatedAt = nowMs;
            saveStore(store);
          } else {
            const uniqueUsers = new Set(activeBets.map((b: any) => b.userId)).size;
            const evalRes = evaluateCrash30Cap({
              totalPool: pool.totalPool,
              totalPaidOut: pool.totalPaidOut,
              activeBetAmount: largestActive,
              currentMultiplier: base.currentMultiplier,
              activePlayerCount: uniqueUsers,
              rollingWagered: rolling.wagered,
              rollingPaidOut: rolling.paidOut
            });
            if (evalRes.shouldForceCrash) {
              pool.forcedCrashMultiplier = Math.max(1.0, +(base.currentMultiplier - 0.01).toFixed(2));
              pool.forcedCrashedAtMs = nowMs;
              pool.bets = (pool.bets || []).map((b: any) =>
                b.status === 'active' ? { ...b, status: 'lost' } : b
              );
              pool.updatedAt = nowMs;
              saveStore(store);
            }
          }
        }
      }
    }

    if (pool.forcedCrashMultiplier > 0 && (base.phase === 'flying' || base.phase === 'crashed')) {
      return {
        ...base,
        phase: 'crashed' as const,
        phaseStartedAt: pool.forcedCrashedAtMs || nowMs,
        crashPoint: pool.forcedCrashMultiplier,
        currentMultiplier: pool.forcedCrashMultiplier,
        forcedCrashAt: pool.forcedCrashMultiplier,
        totalPool: pool.totalPool,
        totalPaidOut: pool.totalPaidOut,
        payoutCapRemaining: Math.max(0, +(pool.maxPayoutCap - pool.totalPaidOut).toFixed(2))
      };
    }

    return {
      ...base,
      totalPool: pool.totalPool,
      totalPaidOut: pool.totalPaidOut,
      payoutCapRemaining: Math.max(0, +(pool.maxPayoutCap - pool.totalPaidOut).toFixed(2))
    };
  }

  const crashStateJsonCache: Record<string, { at: number; jsonStr: string }> = {};

  app.get('/api/aviator/state', (_req, res) => {
    const now = Date.now();
    const c = crashStateJsonCache.aviator_only;
    if (c && now - c.at < 250) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      return res.send(c.jsonStr);
    }
    const jsonStr = JSON.stringify({
      success: true,
      state: buildAuthoritativeCrashState('aviator', now)
    });
    crashStateJsonCache.aviator_only = { at: now, jsonStr };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    return res.send(jsonStr);
  });

  app.get('/api/crash/state', (req, res) => {
    const game = parseCrashGameId(req.query.game);
    const now = Date.now();
    const c = crashStateJsonCache[game];
    if (c && now - c.at < 250) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      return res.send(c.jsonStr);
    }
    const state = buildAuthoritativeCrashState(game, now);
    const pool = ensureCrashPoolForRound(game, state.roundId);
    const jsonStr = JSON.stringify({ success: true, state, pool });
    crashStateJsonCache[game] = { at: now, jsonStr };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    return res.send(jsonStr);
  });

  app.post('/api/crash/bet', (req, res) => {
    const game = parseCrashGameId(req.body?.game);
    const roundId = String(req.body?.roundId || '');
    const userId = String(req.body?.userId || 'guest');
    const nickname = String(req.body?.nickname || 'Player').slice(0, 36);
    const amount = Number(req.body?.amount) || 0;
    const betId = String(req.body?.betId || `cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    if (!roundId || amount < 10) {
      return res.status(400).json({ success: false, message: 'Minimum bet is ৳10' });
    }
    const crashUser = findUserServer(userId);
    if (crashUser && getPlayableBalanceServer(crashUser) < amount) {
      return res.status(403).json({
        success: false,
        message: 'Hold balance cannot be used for betting! Please wait for Admin release.'
      });
    }
    const pool = ensureCrashPoolForRound(game, roundId);
    if (pool.forcedCrashMultiplier > 0) {
      return res.status(409).json({ success: false, message: 'Round already crashed' });
    }
    const rolling = ensureCrashRolling();
    rolling.wagered = +(Number(rolling.wagered || 0) + amount).toFixed(2);
    if (rolling.wagered > 100000) {
      rolling.wagered = +(rolling.wagered * 0.5).toFixed(2);
      rolling.paidOut = +(rolling.paidOut * 0.5).toFixed(2);
    }

    pool.bets = [
      ...(pool.bets || []).filter((b: any) => b.id !== betId),
      {
        id: betId,
        game,
        roundId,
        userId,
        nickname,
        amount,
        status: 'active',
        placedAt: Date.now()
      }
    ].slice(-60);
    pool.totalPool = +(Number(pool.totalPool || 0) + amount).toFixed(2);
    pool.maxPayoutCap = +(pool.totalPool * 0.30).toFixed(2);
    pool.updatedAt = Date.now();
    saveStore(store);
    res.json({ success: true, pool });
  });

  app.post('/api/crash/cancel', (req, res) => {
    const game = parseCrashGameId(req.body?.game);
    const roundId = String(req.body?.roundId || '');
    const betId = String(req.body?.betId || '');
    const stateNow = getSyncedCrashEngineState(game, Date.now());
    if (stateNow.phase !== 'waiting') {
      return res.status(409).json({ success: false, message: 'Flight already started' });
    }
    const pool = ensureCrashPoolForRound(game, roundId || stateNow.roundId);
    const target = (pool.bets || []).find((b: any) => b.id === betId && b.status === 'active');
    if (target) {
      const rolling = ensureCrashRolling();
      rolling.wagered = Math.max(0, +(Number(rolling.wagered || 0) - Number(target.amount || 0)).toFixed(2));
      pool.bets = (pool.bets || []).filter((b: any) => b.id !== betId);
      pool.totalPool = Math.max(0, +(Number(pool.totalPool || 0) - Number(target.amount || 0)).toFixed(2));
      pool.maxPayoutCap = +(pool.totalPool * 0.30).toFixed(2);
      pool.updatedAt = Date.now();
      saveStore(store);
    }
    res.json({ success: true, cancelled: Boolean(target), pool });
  });

  app.post('/api/crash/cashout', (req, res) => {
    const game = parseCrashGameId(req.body?.game);
    const roundId = String(req.body?.roundId || '');
    const userId = String(req.body?.userId || 'guest');
    const betId = String(req.body?.betId || '');
    const requestedMult = Math.max(1, Number(req.body?.multiplier) || 1);

    const stateNow = buildAuthoritativeCrashState(game, Date.now());
    const pool = ensureCrashPoolForRound(game, roundId || stateNow.roundId);
    const rolling = ensureCrashRolling();

    if (stateNow.phase === 'crashed' || pool.forcedCrashMultiplier > 0) {
      return res.status(409).json({
        success: false,
        crashed: true,
        crashPoint: stateNow.crashPoint || pool.forcedCrashMultiplier
      });
    }

    const betEntry = (pool.bets || []).find(
      (b: any) => (betId ? b.id === betId : b.userId === userId && b.status === 'active')
    );
    const activeAmount = Number(betEntry?.amount || req.body?.amount || 0);
    const uniqueUsers = new Set((pool.bets || []).filter((b: any) => b.status === 'active').map((b: any) => b.userId)).size;

    const evalRes = evaluateCrash30Cap({
      totalPool: pool.totalPool || activeAmount,
      totalPaidOut: pool.totalPaidOut || 0,
      activeBetAmount: activeAmount,
      currentMultiplier: requestedMult,
      activePlayerCount: Math.max(1, uniqueUsers),
      rollingWagered: rolling.wagered,
      rollingPaidOut: rolling.paidOut
    });

    if (evalRes.shouldForceCrash) {
      const crashAt = Math.max(1.0, +(requestedMult - 0.01).toFixed(2));
      pool.forcedCrashMultiplier = crashAt;
      pool.forcedCrashedAtMs = Date.now();
      pool.bets = (pool.bets || []).map((b: any) =>
        b.status === 'active' ? { ...b, status: 'lost' } : b
      );
      pool.updatedAt = Date.now();
      saveStore(store);
      return res.status(409).json({
        success: false,
        crashed: true,
        crashPoint: crashAt
      });
    }

    const winAmount = +(activeAmount * requestedMult).toFixed(2);
    pool.totalPaidOut = +(Number(pool.totalPaidOut || 0) + winAmount).toFixed(2);
    rolling.paidOut = +(Number(rolling.paidOut || 0) + winAmount).toFixed(2);
    if (betEntry) {
      betEntry.status = 'cashed_out';
      betEntry.cashoutMultiplier = requestedMult;
      betEntry.payoutAmount = winAmount;
    }
    pool.updatedAt = Date.now();
    saveStore(store);
    res.json({ success: true, winAmount, multiplier: requestedMult, pool });
  });

  app.post('/api/crash/admin-force', (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    const game = parseCrashGameId(req.body?.game);
    const nowMs = Date.now();
    const stateNow = buildAuthoritativeCrashState(game, nowMs);
    const pool = ensureCrashPoolForRound(game, stateNow.roundId);
    if (stateNow.phase === 'waiting') {
      return res.status(409).json({
        success: false,
        message: 'Flight is waiting for takeoff — wait until FLYING phase to force crash'
      });
    }
    if (stateNow.phase === 'flying') {
      const crashAt = Math.max(1.0, Number(req.body?.multiplier) || stateNow.currentMultiplier || 1.0);
      pool.forcedCrashMultiplier = +crashAt.toFixed(2);
      pool.forcedCrashedAtMs = nowMs;
      pool.bets = (pool.bets || []).map((b: any) =>
        b.status === 'active' ? { ...b, status: 'lost' } : b
      );
      pool.updatedAt = nowMs;
      saveStore(store);
    }
    const nextState = buildAuthoritativeCrashState(game, nowMs);
    res.json({ success: true, state: nextState, pool });
  });

  function fillTemplateId(template: string, id: string): string {
    const enc = encodeURIComponent(id);
    if (/(:idOrOrderId|:withdrawalId|:siteUserId|:sessionId|:depositId|:orderId|:id)/i.test(template)) {
      return template.replace(/(:idOrOrderId|:withdrawalId|:siteUserId|:sessionId|:depositId|:orderId|:id)/gi, enc);
    }
    return `${template.replace(/\/+$/, '')}/${enc}`;
  }

  function normalizeBdPhone11Server(num: any): string {
    const digits = String(num || '').replace(/\D/g, '');
    if (digits.startsWith('880') && digits.length >= 13) return `0${digits.slice(3, 13)}`;
    if (digits.startsWith('0') && digits.length >= 11) return digits.slice(0, 11);
    if (digits.length === 10) return `0${digits}`;
    return digits.slice(0, 11);
  }

  function getServerEwiPayConfig() {
    const raw = (store.settings?.ewiPayConfig && typeof store.settings.ewiPayConfig === 'object'
      ? store.settings.ewiPayConfig
      : {}) as Record<string, any>;
    const baseUrl = String(raw.baseUrl || '').trim().replace(/\/+$/, '') || EWI_PAY_DEFAULT_BASE;
    const siteSlug = String(raw.siteSlug || '').trim() || 'ewi777';
    const apiKey = String(raw.apiKey || '').trim() || EWI_PAY_DEFAULT_KEY;
    return {
      baseUrl,
      siteSlug,
      apiKey,
      bkashCheckoutUrl: String(raw.bkashCheckoutUrl || '').trim() || `${baseUrl}/api/v1/bkash/checkout/create`,
      bkashTransactionsUrl: String(raw.bkashTransactionsUrl || '').trim() || `${baseUrl}/api/v1/bkash/transactions`,
      bkashWithdrawUrl: String(raw.bkashWithdrawUrl || '').trim() || `${baseUrl}/api/v1/bkash/withdrawals/request`,
      bkashWithdrawStatusUrl: String(raw.bkashWithdrawStatusUrl || '').trim() || `${baseUrl}/api/v1/bkash/withdrawals/:id/status`,
      bkashDepositStatusUrl: String(raw.bkashDepositStatusUrl || '').trim() || `${baseUrl}/api/v1/bkash/deposits/:id/status`,
      nagadCheckoutUrl: String(raw.nagadCheckoutUrl || '').trim() || `${baseUrl}/api/v1/nagad/checkout/create`,
      nagadTransactionsUrl: String(raw.nagadTransactionsUrl || '').trim() || `${baseUrl}/api/v1/nagad/transactions`,
      nagadWithdrawUrl: String(raw.nagadWithdrawUrl || '').trim() || `${baseUrl}/api/v1/nagad/withdrawals/request`,
      nagadWithdrawStatusUrl: String(raw.nagadWithdrawStatusUrl || '').trim() || `${baseUrl}/api/v1/nagad/withdrawals/:id/status`,
      nagadDepositStatusUrl: String(raw.nagadDepositStatusUrl || '').trim() || `${baseUrl}/api/v1/nagad/deposits/:id/status`,
      unifiedCheckoutUrl: String(raw.unifiedCheckoutUrl || '').trim() || `${baseUrl}/api/v1/checkout/create`,
      unifiedDepositStatusUrl: `${baseUrl}/api/v1/deposits/:orderId/status`,
      unifiedWithdrawStatusUrl: `${baseUrl}/api/v1/withdrawals/:withdrawalId/status`,
      memberStatusUrl: String(raw.memberStatusUrl || '').trim() || `${baseUrl}/api/v1/member/:siteUserId/status`,
      checkoutStatusUrl: String(raw.checkoutStatusUrl || '').trim() || `${baseUrl}/api/v1/checkout/status/:sessionId`,
      webhookUrl: String(raw.webhookUrl || '').trim()
    };
  }

  // 7B. EWI-Pay Live Deposit & Withdrawal Gateway Proxy (Server-side API Key Injection)
  app.post('/api/ewi-pay/checkout-create', async (req, res) => {
    if (store.settings.depositEnabled === false) {
      return res.status(403).json({ success: false, message: 'NOW NOT AVAILABLE' });
    }
    try {
      const cfg = getServerEwiPayConfig();
      const {
        amount,
        usdAmount,
        user_id,
        userId,
        siteUserId,
        orderId: rawOrderId,
        method,
        provider: rawProvider,
        channel,
        senderNumber,
        callbackUrl: rawCallbackUrl,
        returnUrl,
        return_url
      } = req.body || {};
      const methodStr = String(method || rawProvider || 'bKash');
      const isUsdt = methodStr.toUpperCase() === 'USDT';
      const usdtRate = Math.max(100, Number(store.settings?.usdtRateBdt || 120));
      const numUsd = usdAmount !== undefined ? Number(usdAmount) : 0;
      const numAmt = isUsdt && numUsd > 0 ? +(numUsd * usdtRate).toFixed(2) : Number(amount) || 0;
      const cleanUserId = String(siteUserId || user_id || userId || 'USER_1').trim();
      if (isUsdt) {
        const checkUsd = numUsd > 0 ? numUsd : +(numAmt / usdtRate).toFixed(2);
        if (checkUsd < 2 || checkUsd > 100000) {
          return res.status(400).json({ success: false, message: 'Binance / USDT deposit must be between $2 and $100,000' });
        }
      } else if (numAmt < 200 || numAmt > 50000) {
        return res.status(400).json({ success: false, message: 'Deposit amount must be between ৳200 and ৳50,000' });
      }
      const methodLower = methodStr.toLowerCase();
      const providerSlug = methodLower.includes('bkash')
        ? 'bkash'
        : methodLower.includes('nagad')
        ? 'nagad'
        : isUsdt
        ? 'usdt'
        : '';
      const gatewayEndpoint =
        providerSlug === 'bkash'
          ? cfg.bkashCheckoutUrl
          : providerSlug === 'nagad'
          ? cfg.nagadCheckoutUrl
          : cfg.unifiedCheckoutUrl;
      const uniqueOrderId =
        String(rawOrderId || '')
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '_') ||
        `DEP_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const siteOrigin = getRequestOrigin(req);
      const resolvedCallbackUrl =
        String(rawCallbackUrl || cfg.webhookUrl || '').trim() || `${siteOrigin}/api/ewi-pay/webhook`;
      const resolvedReturnUrl = String(returnUrl || return_url || `${siteOrigin}/#/transaction-history`).trim();
      const methodQuery = providerSlug ? `&method=${encodeURIComponent(providerSlug)}` : '';
      const fallbackUrl = `${cfg.baseUrl}/payment/${encodeURIComponent(cfg.siteSlug)}?amount=${encodeURIComponent(String(numAmt))}&user_id=${encodeURIComponent(cleanUserId)}${methodQuery}`;

      let upstreamJson: any = null;
      let upstreamOk = false;
      try {
        const upRes = await fetch(gatewayEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': cfg.apiKey
          },
          body: JSON.stringify({
            amount: numAmt,
            siteUserId: cleanUserId,
            orderId: uniqueOrderId,
            callbackUrl: resolvedCallbackUrl,
            returnUrl: resolvedReturnUrl,
            ...(providerSlug ? { provider: providerSlug } : {}),
            ...(isUsdt && numUsd > 0 ? { usdAmount: numUsd } : {}),
            site: cfg.siteSlug,
            user_id: cleanUserId,
            method: providerSlug || methodStr,
            channel: channel || 'Deshi Win',
            return_url: resolvedReturnUrl
          })
        });
        upstreamOk = upRes.ok;
        upstreamJson = await upRes.json().catch(() => null);
      } catch {
        upstreamOk = false;
      }

      const paymentUrl =
        upstreamJson?.paymentUrl ||
        upstreamJson?.payment_url ||
        upstreamJson?.checkoutUrl ||
        upstreamJson?.checkout_url ||
        upstreamJson?.data?.paymentUrl ||
        upstreamJson?.data?.payment_url ||
        upstreamJson?.data?.checkoutUrl ||
        upstreamJson?.data?.checkout_url ||
        upstreamJson?.data?.url ||
        fallbackUrl;
      const sessionId =
        upstreamJson?.sessionId ||
        upstreamJson?.session_id ||
        upstreamJson?.data?.sessionId ||
        upstreamJson?.data?.session_id ||
        '';
      const returnedDepId =
        upstreamJson?.depositId ||
        upstreamJson?.deposit_id ||
        upstreamJson?.orderId ||
        upstreamJson?.id ||
        upstreamJson?.data?.depositId ||
        upstreamJson?.data?.id ||
        '';

      const nowMs = Date.now();
      const depRecord = {
        id: uniqueOrderId,
        orderId: uniqueOrderId,
        sessionId: sessionId ? String(sessionId) : String(returnedDepId || uniqueOrderId),
        checkoutUrl: paymentUrl,
        userId: cleanUserId,
        userPhone: String(senderNumber || cleanUserId),
        method: (method || 'bKash') as 'bKash' | 'Nagad' | 'USDT',
        provider: providerSlug || methodLower,
        channel: channel || (isUsdt ? 'Binance Pay' : 'Deshi Win'),
        amount: numAmt,
        ...(isUsdt && numUsd > 0 ? { usdAmount: numUsd } : {}),
        senderNumber: String(senderNumber || cleanUserId),
        trxId: String(upstreamJson?.trx_id || upstreamJson?.trxId || uniqueOrderId).toUpperCase(),
        status: 'pending',
        createdAtMs: nowMs,
        time: new Date(nowMs).toLocaleString()
      };
      store.deposits = [
        depRecord,
        ...(store.deposits || []).filter(
          (d) =>
            d.id !== depRecord.id &&
            d.orderId !== depRecord.orderId &&
            !(depRecord.sessionId && d.sessionId === depRecord.sessionId)
        )
      ];
      saveStore(store);

      res.json({
        success: true,
        upstreamSynced: upstreamOk,
        paymentUrl,
        checkoutUrl: paymentUrl,
        orderId: uniqueOrderId,
        sessionId: depRecord.sessionId,
        depositId: String(returnedDepId || uniqueOrderId),
        deposit: depRecord,
        gateway: upstreamJson
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Payment checkout error' });
    }
  });

  app.get('/api/ewi-pay/checkout-status/:sessionId', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').trim();
    if (!sessionId) {
      return res.status(400).json({ success: false, message: 'sessionId required' });
    }
    const cfg = getServerEwiPayConfig();
    try {
      const upRes = await fetch(fillTemplateId(cfg.checkoutStatusUrl, sessionId), {
        headers: { 'x-api-key': cfg.apiKey }
      });
      const json = await upRes.json().catch(() => ({}));
      res.json({ ...(json && typeof json === 'object' ? json : {}), success: upRes.ok, sessionId, gateway: json });
    } catch (err: any) {
      res.status(502).json({ success: false, message: err?.message || 'Checkout status error' });
    }
  });

  app.get('/api/ewi-pay/deposit-status/:id', async (req, res) => {
    const id = String(req.params.id || '').trim();
    const methodLower = String(req.query.method || '').toLowerCase();
    if (!id) return res.status(400).json({ success: false, message: 'deposit id required' });
    const cfg = getServerEwiPayConfig();
    const unifiedUrl = fillTemplateId(cfg.unifiedDepositStatusUrl, id);
    const methodUrl = methodLower.includes('bkash')
      ? fillTemplateId(cfg.bkashDepositStatusUrl, id)
      : methodLower.includes('nagad')
      ? fillTemplateId(cfg.nagadDepositStatusUrl, id)
      : '';
    try {
      let upRes = await fetch(unifiedUrl, { headers: { 'x-api-key': cfg.apiKey } });
      let json = upRes.ok ? await upRes.json().catch(() => ({})) : {};
      const statusStr = String(json?.status || json?.deposit?.status || json?.data?.status || '').toLowerCase();
      if ((!upRes.ok || !statusStr) && methodUrl) {
        const mRes = await fetch(methodUrl, { headers: { 'x-api-key': cfg.apiKey } });
        if (mRes.ok) {
          upRes = mRes;
          json = await mRes.json().catch(() => ({}));
        }
      }
      res.json({
        ...(json && typeof json === 'object' ? json : {}),
        success: upRes.ok,
        depositId: id,
        orderId: id,
        gateway: json
      });
    } catch (err: any) {
      res.status(502).json({ success: false, message: err?.message || 'Deposit status error' });
    }
  });

  app.get('/api/ewi-pay/transactions', async (req, res) => {
    try {
      const cfg = getServerEwiPayConfig();
      const methodFilter = String(req.query.method || '').toLowerCase();
      const rawSources: Array<{ url: string; forcedMethod?: 'bKash' | 'Nagad' }> = [
        { url: cfg.bkashTransactionsUrl, forcedMethod: 'bKash' },
        { url: cfg.nagadTransactionsUrl, forcedMethod: 'Nagad' },
        { url: `${cfg.baseUrl}/api/v1/merchant/transactions` }
      ];
      const sources = rawSources.filter((s) => {
        if (!methodFilter) return true;
        if (methodFilter === 'bkash') return s.forcedMethod === 'bKash' || !s.forcedMethod;
        if (methodFilter === 'nagad') return s.forcedMethod === 'Nagad' || !s.forcedMethod;
        return true;
      });
      const results = await Promise.all(
        sources.map(async ({ url, forcedMethod }) => {
          try {
            const upRes = await fetch(url, { headers: { 'x-api-key': cfg.apiKey } });
            if (!upRes.ok) return [];
            const json = await upRes.json().catch(() => ({}));
            const rows = Array.isArray(json?.transactions)
              ? json.transactions
              : Array.isArray(json?.data)
              ? json.data
              : Array.isArray(json)
              ? json
              : [];
            return rows.map((item: any) => {
              if (!item || typeof item !== 'object') return item;
              const rawM = String(item.method || item.wallet || item.provider || forcedMethod || '').toLowerCase();
              const normM = forcedMethod || (rawM.includes('nagad') ? 'Nagad' : rawM.includes('bkash') ? 'bKash' : item.method);
              return { ...item, method: normM || item.method };
            });
          } catch {
            return [];
          }
        })
      );
      const mergedMap = new Map<string, any>();
      results.flat().forEach((item: any) => {
        if (!item) return;
        const baseId = String(item.id || item.deposit_id || item.depositId || item.sessionId || item.trx_id || item.trxId || '');
        if (!baseId) return;
        const mapKey = `${String(item.method || 'generic').toLowerCase()}:${baseId}`;
        const prev = mergedMap.get(mapKey) || {};
        mergedMap.set(mapKey, { ...prev, ...item });
      });
      res.json({ success: true, transactions: Array.from(mergedMap.values()) });
    } catch (err: any) {
      res.status(502).json({ success: false, transactions: [], message: err?.message || 'Gateway fetch error' });
    }
  });

  app.post('/api/ewi-pay/approve', async (req, res) => {
    const cfg = getServerEwiPayConfig();
    const depositId = String(req.body?.depositId || '').trim();
    const methodLower = String(req.body?.method || '').toLowerCase();
    if (!depositId) return res.status(400).json({ success: false, message: 'depositId required' });
    const primaryUrl = methodLower.includes('bkash')
      ? `${cfg.baseUrl}/api/v1/bkash/transactions/${encodeURIComponent(depositId)}/approve`
      : methodLower.includes('nagad')
      ? `${cfg.baseUrl}/api/v1/nagad/transactions/${encodeURIComponent(depositId)}/approve`
      : `${cfg.baseUrl}/api/v1/merchant/transactions/${encodeURIComponent(depositId)}/approve`;
    try {
      let upRes = await fetch(primaryUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey }
      });
      if (!upRes.ok && (methodLower.includes('bkash') || methodLower.includes('nagad'))) {
        upRes = await fetch(`${cfg.baseUrl}/api/v1/merchant/transactions/${encodeURIComponent(depositId)}/approve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey }
        });
      }
      const json = await upRes.json().catch(() => ({}));
      res.json({ success: upRes.ok, gateway: json });
    } catch (err: any) {
      res.status(502).json({ success: false, message: err?.message || 'Gateway approve error' });
    }
  });

  app.post('/api/ewi-pay/reject', async (req, res) => {
    const cfg = getServerEwiPayConfig();
    const depositId = String(req.body?.depositId || '').trim();
    const note = String(req.body?.note || '').trim();
    const methodLower = String(req.body?.method || '').toLowerCase();
    if (!depositId) return res.status(400).json({ success: false, message: 'depositId required' });
    const primaryUrl = methodLower.includes('bkash')
      ? `${cfg.baseUrl}/api/v1/bkash/transactions/${encodeURIComponent(depositId)}/reject`
      : methodLower.includes('nagad')
      ? `${cfg.baseUrl}/api/v1/nagad/transactions/${encodeURIComponent(depositId)}/reject`
      : `${cfg.baseUrl}/api/v1/merchant/transactions/${encodeURIComponent(depositId)}/reject`;
    try {
      let upRes = await fetch(primaryUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey },
        body: JSON.stringify({ note })
      });
      if (!upRes.ok && (methodLower.includes('bkash') || methodLower.includes('nagad'))) {
        upRes = await fetch(`${cfg.baseUrl}/api/v1/merchant/transactions/${encodeURIComponent(depositId)}/reject`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey },
          body: JSON.stringify({ note })
        });
      }
      const json = await upRes.json().catch(() => ({}));
      res.json({ success: upRes.ok, gateway: json });
    } catch (err: any) {
      res.status(502).json({ success: false, message: err?.message || 'Gateway reject error' });
    }
  });

  app.post('/api/ewi-pay/withdraw', async (req, res) => {
    try {
      const cfg = getServerEwiPayConfig();
      const {
        amount,
        method,
        provider: rawProvider,
        accountNumber,
        number,
        recipientNumber: rawRecipient,
        userId,
        user_id,
        siteUserId,
        orderId: rawOrderId,
        callbackUrl: rawCallbackUrl,
        autoDispatch
      } = req.body || {};
      const methodStr = String(rawProvider || method || 'bKash');
      const methodLower = methodStr.toLowerCase();
      const providerSlug = methodLower.includes('nagad') ? 'nagad' : 'bkash';
      const withdrawUrl = providerSlug === 'bkash' ? cfg.bkashWithdrawUrl : cfg.nagadWithdrawUrl;
      const cleanUserId = String(siteUserId || user_id || userId || 'USER_1').trim();
      const orderId = String(rawOrderId || `wd_${Date.now()}`).trim();
      const recipientNumber = normalizeBdPhone11Server(rawRecipient || number || accountNumber || '');
      const siteOrigin = getRequestOrigin(req);
      const resolvedCallbackUrl =
        String(rawCallbackUrl || cfg.webhookUrl || '').trim() || `${siteOrigin}/api/ewi-pay/webhook`;

      const upRes = await fetch(withdrawUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey },
        body: JSON.stringify({
          siteUserId: cleanUserId,
          orderId,
          recipientNumber,
          provider: providerSlug,
          amount: Number(amount) || 0,
          callbackUrl: resolvedCallbackUrl,
          autoDispatch: autoDispatch !== undefined ? Boolean(autoDispatch) : true,
          site: cfg.siteSlug,
          user_id: cleanUserId,
          method: providerSlug,
          account_number: recipientNumber,
          accountNumber: recipientNumber,
          wallet_number: recipientNumber
        })
      });
      const json = await upRes.json().catch(() => ({}));
      const withdrawalId = String(
        json?.withdrawalId ||
          json?.withdrawal_id ||
          json?.id ||
          json?.withdrawal?.id ||
          json?.data?.withdrawalId ||
          json?.data?.withdrawal_id ||
          json?.data?.id ||
          ''
      ).trim();
      res.json({ success: upRes.ok, withdrawalId, orderId, provider: providerSlug, gateway: json });
    } catch (err: any) {
      res.status(502).json({ success: false, message: err?.message || 'Gateway withdraw error' });
    }
  });

  app.get('/api/ewi-pay/withdraw-status/:id', async (req, res) => {
    const id = String(req.params.id || '').trim();
    const methodLower = String(req.query.method || '').toLowerCase();
    if (!id) return res.status(400).json({ success: false, message: 'withdrawal id required' });
    const cfg = getServerEwiPayConfig();
    const unifiedUrl = fillTemplateId(cfg.unifiedWithdrawStatusUrl, id);
    const methodUrl = methodLower.includes('bkash')
      ? fillTemplateId(cfg.bkashWithdrawStatusUrl, id)
      : methodLower.includes('nagad')
      ? fillTemplateId(cfg.nagadWithdrawStatusUrl, id)
      : '';
    try {
      let upRes = await fetch(unifiedUrl, { headers: { 'x-api-key': cfg.apiKey } });
      let json = upRes.ok ? await upRes.json().catch(() => ({})) : {};
      const statusStr = String(json?.status || json?.withdrawal?.status || json?.data?.status || '').toLowerCase();
      if ((!upRes.ok || !statusStr) && methodUrl) {
        const mRes = await fetch(methodUrl, { headers: { 'x-api-key': cfg.apiKey } });
        if (mRes.ok) {
          upRes = mRes;
          json = await mRes.json().catch(() => ({}));
        }
      }
      res.json({ ...(json && typeof json === 'object' ? json : {}), success: upRes.ok, withdrawalId: id, gateway: json });
    } catch (err: any) {
      res.status(502).json({ success: false, message: err?.message || 'Withdrawal status error' });
    }
  });

  app.get('/api/ewi-pay/member-status/:siteUserId', async (req, res) => {
    const siteUserId = String(req.params.siteUserId || '').trim();
    if (!siteUserId) return res.status(400).json({ success: false, message: 'siteUserId required' });
    const cfg = getServerEwiPayConfig();
    try {
      const upRes = await fetch(fillTemplateId(cfg.memberStatusUrl, siteUserId), {
        headers: { 'x-api-key': cfg.apiKey }
      });
      const json = await upRes.json().catch(() => ({}));
      const deposits = Array.isArray(json?.deposits)
        ? json.deposits
        : Array.isArray(json?.data?.deposits)
        ? json.data.deposits
        : [];
      const withdrawals = Array.isArray(json?.withdrawals)
        ? json.withdrawals
        : Array.isArray(json?.data?.withdrawals)
        ? json.data.withdrawals
        : [];
      res.json({
        ...(json && typeof json === 'object' ? json : {}),
        success: upRes.ok,
        siteUserId,
        deposits,
        withdrawals,
        gateway: json
      });
    } catch (err: any) {
      res.status(502).json({
        success: false,
        siteUserId,
        deposits: [],
        withdrawals: [],
        message: err?.message || 'Member status error'
      });
    }
  });

  // 7D. Dynamic Admin Payment Channel API (Deposit & Withdraw Dispatch, Verify, Bidirectional Webhook)
  app.post('/api/channels/checkout', async (req, res) => {
    if (store.settings.depositEnabled === false) {
      return res.status(403).json({ success: false, message: 'Deposit system is currently paused by Administrator' });
    }
    try {
      const {
        gatewayId,
        amount,
        usdAmount,
        userId,
        uid,
        userPhone,
        method,
        senderNumber,
        trxId,
        orderId: rawOrderId
      } = req.body || {};
      const gateways: any[] = Array.isArray(store.settings?.paymentGateways) ? store.settings.paymentGateways : [];
      const gw =
        gateways.find((g: any) => g && g.id === gatewayId) ||
        gateways.find((g: any) => g && g.active && g.type === String(method || '').toLowerCase() && g.apiUrl) ||
        null;
      const methodClean = (method || (gw?.type === 'nagad' ? 'Nagad' : gw?.type === 'usdt' ? 'USDT' : 'bKash')) as
        | 'bKash'
        | 'Nagad'
        | 'USDT';
      const isUsdt = methodClean.toUpperCase() === 'USDT';
      const usdtRate = Math.max(80, Number(store.settings?.usdtRateBdt || 120));
      const numUsd = usdAmount !== undefined ? Number(usdAmount) : 0;
      const numAmt = isUsdt && numUsd > 0 ? +(numUsd * usdtRate).toFixed(2) : Number(amount) || 0;

      if (isUsdt) {
        const checkUsd = numUsd > 0 ? numUsd : +(numAmt / usdtRate).toFixed(2);
        if (checkUsd < 2 || checkUsd > 100000) {
          return res.status(400).json({ success: false, message: 'USDT deposit must be between $2 and $100,000' });
        }
      } else if (numAmt < 100 || numAmt > 100000) {
        return res.status(400).json({ success: false, message: 'Deposit amount must be between ৳100 and ৳100,000' });
      }

      const nowMs = Date.now();
      const orderId =
        String(rawOrderId || '')
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '_') || `DEP_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
      const channelName = String(gw?.name || methodClean).trim();
      const siteOrigin = getRequestOrigin(req);
      const callbackUrl = gw?.id
        ? `${siteOrigin}/api/channels/webhook/${encodeURIComponent(gw.id)}`
        : `${siteOrigin}/api/channels/webhook`;
      const globalCallbackUrl = `${siteOrigin}/api/channels/webhook`;
      const returnUrl = `${siteOrigin}/#/transaction-history`;

      let checkoutUrl = '';
      let sessionId = orderId;
      let upstreamJson: any = null;
      let upstreamAutoApproved = false;
      let upstreamError = '';

      if (gw?.apiUrl && String(gw.apiUrl).trim()) {
        try {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (gw.apiKey) {
            headers['x-api-key'] = String(gw.apiKey).trim();
            headers['Authorization'] = `Bearer ${String(gw.apiKey).trim()}`;
          }
          const upRes = await fetch(String(gw.apiUrl).trim(), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              amount: numAmt,
              ...(isUsdt && numUsd > 0 ? { usdAmount: numUsd } : {}),
              orderId,
              userId: String(userId || 'guest'),
              uid: String(uid || ''),
              userPhone: String(userPhone || senderNumber || ''),
              method: methodClean,
              channelName,
              callbackUrl,
              webhookUrl: callbackUrl,
              globalCallbackUrl,
              returnUrl
            })
          });
          upstreamJson = await upRes.json().catch(() => null);
          if (!upRes.ok) {
            upstreamError = String(upstreamJson?.message || upstreamJson?.error || `Channel HTTP ${upRes.status}`);
          }
          checkoutUrl = String(
            upstreamJson?.checkoutUrl ||
              upstreamJson?.checkout_url ||
              upstreamJson?.paymentUrl ||
              upstreamJson?.payment_url ||
              upstreamJson?.url ||
              upstreamJson?.data?.checkoutUrl ||
              upstreamJson?.data?.paymentUrl ||
              upstreamJson?.data?.url ||
              ''
          ).trim();
          const upSession =
            upstreamJson?.sessionId ||
            upstreamJson?.session_id ||
            upstreamJson?.depositId ||
            upstreamJson?.data?.sessionId ||
            '';
          if (upSession) sessionId = String(upSession);
          const upStatus = String(
            upstreamJson?.status || upstreamJson?.data?.status || ''
          ).toLowerCase();
          if (
            gw.autoComplete !== false &&
            ['completed', 'approved', 'paid', 'success', 'deposit.approved', 'deposit.completed'].includes(upStatus)
          ) {
            upstreamAutoApproved = true;
          }
        } catch (err: any) {
          upstreamError = err?.message || 'External channel API request failed';
          console.error('Channel checkout upstream call failed:', err);
        }
      }

      const checkoutUser = findUserServer(String(userId || ''), String(uid || ''), String(userPhone || senderNumber || ''));
      const isDemoUser = Boolean(checkoutUser?.isDemo);

      const depRecord: any = {
        id: orderId,
        orderId,
        sessionId,
        ...(checkoutUrl && !isDemoUser ? { checkoutUrl } : {}),
        ...(gw?.id ? { gatewayId: gw.id } : {}),
        gatewayName: channelName,
        userId: String(checkoutUser?.id || userId || 'guest'),
        userPhone: String(userPhone || senderNumber || '').trim(),
        method: methodClean,
        channel: channelName,
        amount: numAmt,
        ...(isUsdt && numUsd > 0 ? { usdAmount: numUsd } : {}),
        senderNumber: String(senderNumber || userPhone || uid || 'Wallet').trim(),
        trxId: String(trxId || upstreamJson?.trxId || orderId).trim().toUpperCase(),
        status: 'pending',
        ...(isDemoUser ? { isDemo: true, adminNote: 'Demo Instant Auto-Deposit' } : {}),
        createdAtMs: nowMs,
        time: new Date(nowMs).toLocaleString()
      };

      store.deposits = [
        depRecord,
        ...(store.deposits || []).filter(
          (d: any) => d.id !== depRecord.id && d.orderId !== depRecord.orderId
        )
      ];
      saveStore(store);
      patchFirestoreDoc('deposits', String(depRecord.id), depRecord).catch(() => false);

      const shouldAutoComplete = Boolean(upstreamAutoApproved || isDemoUser);
      let completedUserSnapshot: any = null;
      if (shouldAutoComplete) {
        const resComplete = completeDepositOnServer(depRecord, true);
        completedUserSnapshot = resComplete.updatedUser || null;
      }

      res.json({
        success: true,
        checkoutUrl: isDemoUser ? '' : checkoutUrl,
        orderId,
        sessionId,
        autoCompleted: shouldAutoComplete,
        deposit: depRecord,
        ...(completedUserSnapshot ? { user: completedUserSnapshot } : {}),
        gateway: upstreamJson,
        ...(upstreamError && !isDemoUser ? { upstreamError } : {})
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Channel checkout error' });
    }
  });

  // 8B. Dedicated Admin Demo Account Generator & Management API
  const generateUniqueDemoPhone = (): string => {
    const prefixes = ['017', '018', '019', '016', '015', '013'];
    for (let i = 0; i < 40; i++) {
      const p = prefixes[Math.floor(Math.random() * prefixes.length)];
      const tail = String(Math.floor(10000000 + Math.random() * 89999999));
      const candidate = `${p}${tail}`;
      if (!findUserServer(undefined, undefined, candidate)) return candidate;
    }
    return `019${String(Date.now()).slice(-8)}`;
  };

  const generateUniqueDemoUid = (): string => {
    for (let i = 0; i < 40; i++) {
      const cand = String(Math.floor(700000 + Math.random() * 299999));
      if (!store.users.some((u: any) => String(u.uid) === cand)) return cand;
    }
    return String(Math.floor(700000 + Math.random() * 299999));
  };

  app.get('/api/admin/demo-users', async (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    try {
      if (!Array.isArray(store.users)) store.users = [];
      const fbDemos = await runFirestoreQuery({
        from: [{ collectionId: 'users' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'isDemo' },
            op: 'EQUAL',
            value: { booleanValue: true }
          }
        },
        limit: 200
      }).catch(() => []);
      if (fbDemos.length > 0) {
        const localIds = new Set((store.users || []).map((u: any) => String(u.id)));
        let mergedNew = false;
        for (const item of fbDemos) {
          const cand = { ...item.data, id: String(item.data?.id || item.id) };
          if (!localIds.has(cand.id)) {
            store.users.push(cand);
            localIds.add(cand.id);
            mergedNew = true;
          }
        }
        if (mergedNew) saveStore(store);
      }
      const demos = (store.users || [])
        .filter((u: any) => u && u.isDemo === true)
        .map(({ loginPasswordHash: _h, ...safe }: any) => safe);
      res.json({ success: true, users: demos, demoUsers: demos });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Failed to load demo accounts' });
    }
  });

  app.post('/api/admin/demo-users', async (req, res) => {
    if (!isAuthorizedAdminRequest(req, store.settings)) {
      return res.status(403).json({ success: false, message: 'Admin authorization required' });
    }
    try {
      if (!Array.isArray(store.users)) store.users = [];
      const { action = 'create', phone, password, initialBalance, nickname, userId, balance } = req.body || {};

      if (action === 'set_balance') {
        const targetIdx = store.users.findIndex((u: any) => u.isDemo === true && (u.id === userId || u.uid === userId));
        if (targetIdx < 0) {
          return res.status(404).json({ success: false, message: 'Demo user not found' });
        }
        const nextBal = Math.max(0, +(Number(balance ?? initialBalance ?? 0) || 0).toFixed(2));
        store.users[targetIdx].balance = nextBal;
        store.users[targetIdx].turnoverRequired = 0;
        store.users[targetIdx].updatedAt = Date.now();
        saveStore(store);
        patchFirestoreDoc('users', String(store.users[targetIdx].id), store.users[targetIdx]).catch(() => false);
        const { loginPasswordHash: _h, ...safeUser } = store.users[targetIdx];
        return res.json({ success: true, user: safeUser });
      }

      if (action === 'delete') {
        const target = store.users.find((u: any) => u.isDemo === true && (u.id === userId || u.uid === userId));
        if (!target) {
          return res.status(404).json({ success: false, message: 'Demo user not found' });
        }
        store.users = store.users.filter((u: any) => u.id !== target.id);
        saveStore(store);
        deleteFirestoreDoc('users', String(target.id)).catch(() => false);
        return res.json({ success: true, deletedId: target.id });
      }

      const cleanPhone = normalizePhoneServer(String(phone || '')) || generateUniqueDemoPhone();
      const existingWithPhone = findUserServer(undefined, undefined, cleanPhone);
      if (existingWithPhone) {
        return res.status(409).json({ success: false, message: `Phone ${cleanPhone} already exists! Use another number or Random.` });
      }
      const cleanPass =
        String(password || '').trim() ||
        `DW${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
      const nowMs = Date.now();
      const demoUid = generateUniqueDemoUid();
      const initBal = Math.max(0, +(Number(initialBalance || 0) || 0).toFixed(2));
      const demoId = `demo_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
      const demoUser = {
        id: demoId,
        uid: demoUid,
        phone: cleanPhone,
        email: '',
        verifiedEmail: `demo.${demoUid}@deshiwin.demo`,
        gmailVerified: true,
        gmailVerifiedAt: new Date(nowMs).toISOString(),
        nickname: String(nickname || '').trim() || `Demo_${demoUid.slice(-4)}`,
        avatar: '',
        balance: initBal,
        safeBalance: 0,
        lockedBalance: 0,
        vipLevel: 0,
        exp: 0,
        totalDeposited: 0,
        totalWithdrawn: 0,
        inviteCode: `DM${demoUid}`,
        referredBy: '',
        lastLogin: new Date(nowMs).toLocaleString(),
        isLoggedIn: false,
        loginPassword: cleanPass,
        loginPasswordHash: sha256HexServer(cleanPass),
        turnoverRequired: 0,
        turnoverCompleted: 0,
        isBanned: false,
        role: 'USER',
        isDemo: true,
        isMentor: false,
        createdAt: new Date(nowMs).toISOString(),
        updatedAt: nowMs
      };

      store.users.unshift(demoUser);
      saveStore(store);
      await patchFirestoreDoc('users', String(demoUser.id), demoUser).catch(() => false);
      const { loginPasswordHash: _h, ...safeDemo } = demoUser;
      res.json({
        success: true,
        user: safeDemo,
        credentials: { phone: cleanPhone, password: cleanPass, uid: demoUid }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Unable to create demo account' });
    }
  });

  app.post('/api/channels/withdraw', async (req, res) => {
    try {
      const {
        withdrawId,
        orderId: rawOrderId,
        gatewayId,
        channel,
        method,
        amount,
        accountNumber,
        accountName,
        userId,
        uid,
        userPhone
      } = req.body || {};

      const wdLookupKey = String(withdrawId || rawOrderId || '').trim();
      const wdLocal = (store.withdraws || []).find(
        (w: any) => w.id === wdLookupKey || w.orderId === wdLookupKey
      );
      const wd = wdLocal || (wdLookupKey ? await getFirestoreDoc('withdraws', wdLookupKey).catch(() => null) : null);
      const resolvedOrderId = String(rawOrderId || wd?.orderId || wd?.id || wdLookupKey || `wd_${Date.now()}`).trim();
      const resolvedMethod = String(method || wd?.method || 'bKash').trim();
      const resolvedChannel = String(channel || wd?.channel || resolvedMethod).trim();
      const resolvedAmount = Number(amount || wd?.amount || 0);
      const resolvedNumber = String(accountNumber || wd?.number || '').trim();
      const resolvedAccName = String(accountName || wd?.accountName || '').trim();
      const methodSlug = resolvedMethod.toLowerCase().includes('nagad')
        ? 'nagad'
        : resolvedMethod.toLowerCase().includes('usdt')
        ? 'usdt'
        : 'bkash';

      const gateways: any[] = Array.isArray(store.settings?.paymentGateways) ? store.settings.paymentGateways : [];
      const gw =
        gateways.find((g: any) => g && g.id === (gatewayId || wd?.gatewayId) && g.withdrawApiUrl) ||
        gateways.find(
          (g: any) =>
            g &&
            g.active !== false &&
            g.withdrawApiUrl &&
            (g.name === resolvedChannel || g.type === methodSlug || g.type === 'custom')
        ) ||
        null;

      const siteOrigin = getRequestOrigin(req);
      let externalRefId = '';
      let gwJson: any = null;
      let dispatchedTo: 'channel_api' | 'ewi_pay' | 'local_only' = 'local_only';
      let immediateStatus: 'processing' | 'completed' | 'rejected' = 'processing';
      let payoutTrxId = '';
      let rejectionReason = '';

      if (gw?.withdrawApiUrl && String(gw.withdrawApiUrl).trim()) {
        dispatchedTo = 'channel_api';
        const callbackUrl = `${siteOrigin}/api/channels/webhook/${encodeURIComponent(gw.id)}`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (gw.apiKey) {
          headers['x-api-key'] = String(gw.apiKey).trim();
          headers['Authorization'] = `Bearer ${String(gw.apiKey).trim()}`;
        }
        if (gw.webhookSecret) {
          headers['x-webhook-secret'] = String(gw.webhookSecret).trim();
        }
        try {
          const upRes = await fetch(String(gw.withdrawApiUrl).trim(), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              withdrawalId: resolvedOrderId,
              orderId: resolvedOrderId,
              amount: resolvedAmount,
              accountNumber: resolvedNumber,
              recipientNumber: resolvedNumber,
              accountName: resolvedAccName,
              method: resolvedMethod,
              channel: resolvedChannel,
              gatewayId: gw.id,
              userId: String(userId || wd?.userId || ''),
              uid: String(uid || ''),
              userPhone: String(userPhone || wd?.userPhone || ''),
              callbackUrl,
              webhookUrl: `${siteOrigin}/api/channels/webhook`
            })
          });
          gwJson = await upRes.json().catch(() => ({}));
          externalRefId = String(
            gwJson?.withdrawalId ||
              gwJson?.withdrawal_id ||
              gwJson?.payoutId ||
              gwJson?.id ||
              gwJson?.data?.withdrawalId ||
              gwJson?.data?.payoutId ||
              gwJson?.data?.id ||
              ''
          ).trim();
          const stLower = String(gwJson?.status || gwJson?.data?.status || '').toLowerCase();
          payoutTrxId = String(gwJson?.payoutTrxId || gwJson?.trxId || gwJson?.data?.payoutTrxId || '').trim();
          rejectionReason = String(gwJson?.rejectionReason || gwJson?.reason || gwJson?.message || '').trim();
          if (['completed', 'paid', 'approved', 'success'].includes(stLower)) immediateStatus = 'completed';
          else if (['rejected', 'failed', 'cancelled'].includes(stLower)) immediateStatus = 'rejected';
        } catch (err: any) {
          gwJson = { error: err?.message || 'Channel withdraw API request failed' };
        }
      } else {
        const cfg = getServerEwiPayConfig();
        const hasEwiCfg = Boolean(cfg.baseUrl && cfg.apiKey && (methodSlug === 'bkash' || methodSlug === 'nagad'));
        if (hasEwiCfg && (store.settings?.ewiPayConfig?.baseUrl || process.env.EWI_PAY_API_URL)) {
          dispatchedTo = 'ewi_pay';
          try {
            const withdrawUrl = methodSlug === 'nagad' ? cfg.nagadWithdrawUrl : cfg.bkashWithdrawUrl;
            const recipientNumber = normalizeBdPhone11Server(resolvedNumber);
            const upRes = await fetch(withdrawUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey },
              body: JSON.stringify({
                siteUserId: String(uid || userId || 'USER_1'),
                orderId: resolvedOrderId,
                recipientNumber,
                provider: methodSlug,
                amount: resolvedAmount,
                callbackUrl: `${siteOrigin}/api/ewi-pay/webhook`,
                autoDispatch: true
              })
            });
            gwJson = await upRes.json().catch(() => ({}));
            externalRefId = String(
              gwJson?.withdrawalId || gwJson?.withdrawal_id || gwJson?.id || gwJson?.data?.withdrawalId || ''
            ).trim();
          } catch (err: any) {
            gwJson = { error: err?.message || 'EWI-Pay withdraw dispatch failed' };
          }
        }
      }

      if (wd) {
        if (externalRefId) wd.ewiPayWithdrawId = externalRefId;
        if (gw?.id) wd.gatewayId = gw.id;
        if (immediateStatus === 'completed' && wd.status !== 'completed') {
          wd.status = 'completed';
          if (payoutTrxId) wd.payoutTrxId = payoutTrxId;
          const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].totalWithdrawn = +(Number(store.users[uIdx].totalWithdrawn || 0) + Number(wd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
            patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
          }
        } else if (immediateStatus === 'rejected' && wd.status !== 'rejected' && wd.status !== 'completed') {
          wd.status = 'rejected';
          wd.rejectionReason = rejectionReason || 'Rejected by Payment Channel';
          wd.adminNote = wd.rejectionReason;
          const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + Number(wd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
            patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
          }
        } else if (wd.status === 'pending') {
          wd.status = 'processing';
        }
        saveStore(store);
        patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
      }

      res.json({
        success: true,
        dispatchedTo,
        withdrawalId: externalRefId || resolvedOrderId,
        orderId: resolvedOrderId,
        status: wd?.status || immediateStatus,
        payoutTrxId: payoutTrxId || undefined,
        rejectionReason: rejectionReason || undefined,
        gateway: gwJson
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || 'Channel withdraw error' });
    }
  });

  app.get('/api/channels/verify/:orderId', async (req, res) => {
    const orderId = String(req.params.orderId || '').trim();
    if (!orderId) return res.status(400).json({ success: false, message: 'orderId required' });

    const dep = (store.deposits || []).find(
      (d: any) => d.id === orderId || d.orderId === orderId || d.sessionId === orderId
    );
    if (!dep) return res.status(404).json({ success: false, message: 'Deposit order not found' });

    if (dep.status === 'approved') {
      return res.json({ success: true, status: 'approved', autoCompleted: Boolean(dep.autoCompleted), deposit: dep });
    }

    const gateways: any[] = Array.isArray(store.settings?.paymentGateways) ? store.settings.paymentGateways : [];
    const gw = gateways.find((g: any) => g && (g.id === dep.gatewayId || g.name === dep.channel));

    if (gw?.statusApiUrl && String(gw.statusApiUrl).trim()) {
      try {
        const targetUrl = String(gw.statusApiUrl)
          .trim()
          .replace(':orderId', encodeURIComponent(dep.orderId || dep.id))
          .replace(':sessionId', encodeURIComponent(dep.sessionId || dep.id))
          .replace(':id', encodeURIComponent(dep.id));
        const headers: Record<string, string> = {};
        if (gw.apiKey) {
          headers['x-api-key'] = String(gw.apiKey).trim();
          headers['Authorization'] = `Bearer ${String(gw.apiKey).trim()}`;
        }
        const upRes = await fetch(targetUrl, { headers });
        const json = upRes.ok ? await upRes.json().catch(() => ({})) : {};
        const upStatus = String(
          json?.status || json?.deposit?.status || json?.data?.status || ''
        )
          .trim()
          .toLowerCase();

        if (
          gw.autoComplete !== false &&
          (['completed', 'approved', 'paid', 'success'].includes(upStatus) ||
            json?.paid === true ||
            json?.completed === true)
        ) {
          const result = completeDepositOnServer(dep, true);
          return res.json({
            success: true,
            status: 'approved',
            autoCompleted: true,
            usdtAutoBonus: result.usdtAutoBonus,
            deposit: result.dep
          });
        }

        if (['rejected', 'failed', 'cancelled'].includes(upStatus) && dep.status !== 'rejected') {
          const reason = String(json?.rejectionReason || json?.reason || json?.message || 'Declined by payment channel').trim();
          dep.status = 'rejected';
          dep.rejectionReason = reason;
          dep.adminNote = reason;
          patchFirestoreDoc('deposits', String(dep.id), dep).catch(() => false);
          saveStore(store);
        } else if (upStatus === 'processing' && dep.status === 'pending') {
          dep.status = 'processing';
          patchFirestoreDoc('deposits', String(dep.id), dep).catch(() => false);
          saveStore(store);
        }
      } catch (err) {
        console.error('Channel status verify call failed:', err);
      }
    }

    res.json({ success: true, status: dep.status, autoCompleted: false, deposit: dep });
  });

  app.get('/api/channels/verify-withdraw/:withdrawId', async (req, res) => {
    const withdrawId = String(req.params.withdrawId || '').trim();
    if (!withdrawId) return res.status(400).json({ success: false, message: 'withdrawId required' });

    const wd = (store.withdraws || []).find(
      (w: any) => w.id === withdrawId || w.orderId === withdrawId || w.ewiPayWithdrawId === withdrawId
    );
    if (!wd) return res.status(404).json({ success: false, message: 'Withdraw not found' });

    if (wd.status === 'completed' || wd.status === 'rejected') {
      return res.json({ success: true, status: wd.status, withdraw: wd });
    }

    const gateways: any[] = Array.isArray(store.settings?.paymentGateways) ? store.settings.paymentGateways : [];
    const gw = gateways.find((g: any) => g && (g.id === wd.gatewayId || g.name === wd.channel));

    if (gw?.withdrawStatusApiUrl && String(gw.withdrawStatusApiUrl).trim()) {
      try {
        const targetUrl = String(gw.withdrawStatusApiUrl)
          .trim()
          .replace(':orderId', encodeURIComponent(wd.orderId || wd.id))
          .replace(':withdrawalId', encodeURIComponent(wd.ewiPayWithdrawId || wd.id))
          .replace(':id', encodeURIComponent(wd.id));
        const headers: Record<string, string> = {};
        if (gw.apiKey) {
          headers['x-api-key'] = String(gw.apiKey).trim();
          headers['Authorization'] = `Bearer ${String(gw.apiKey).trim()}`;
        }
        const upRes = await fetch(targetUrl, { headers });
        const json = upRes.ok ? await upRes.json().catch(() => ({})) : {};
        const stLower = String(json?.status || json?.withdrawal?.status || json?.data?.status || '').trim().toLowerCase();
        const payoutTrxId = String(json?.payoutTrxId || json?.trxId || json?.data?.payoutTrxId || '').trim();
        const reason = String(json?.rejectionReason || json?.reason || json?.message || '').trim();

        if (['completed', 'paid', 'approved', 'success', 'settled'].includes(stLower) || json?.completed === true) {
          wd.status = 'completed';
          if (payoutTrxId) wd.payoutTrxId = payoutTrxId;
          const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].totalWithdrawn = +(Number(store.users[uIdx].totalWithdrawn || 0) + Number(wd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
            patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
          }
          patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
          saveStore(store);
        } else if (['rejected', 'failed', 'cancelled', 'reversed'].includes(stLower) || json?.rejected === true) {
          wd.status = 'rejected';
          wd.rejectionReason = reason || 'Rejected by Payment Channel';
          wd.adminNote = wd.rejectionReason;
          wd.userMessage = String(json?.userMessage || wd.rejectionReason);
          const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + Number(wd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
            patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
          }
          patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
          saveStore(store);
        }
      } catch (err) {
        console.error('Channel withdraw status check failed:', err);
      }
    }

    res.json({ success: true, status: wd.status, withdraw: wd });
  });

  const handleUnifiedChannelWebhook = async (req: express.Request, res: express.Response) => {
    const channelParam = String(req.params.channelId || '').trim();
    const body = req.body || {};
    const data = body.data && typeof body.data === 'object' ? body.data : body;
    const evt = String(body?.event || body?.type || data?.event || '').trim().toLowerCase();
    const statusRaw = String(data?.status || body?.status || evt || '').trim().toLowerCase();

    const gateways: any[] = Array.isArray(store.settings?.paymentGateways) ? store.settings.paymentGateways : [];
    const matchedGw = channelParam ? gateways.find((g: any) => g && g.id === channelParam) : null;
    if (matchedGw?.webhookSecret && String(matchedGw.webhookSecret).trim()) {
      const providedSecret = String(
        req.headers['x-webhook-secret'] || req.headers['x-api-key'] || body?.secret || data?.secret || ''
      ).trim();
      if (providedSecret !== String(matchedGw.webhookSecret).trim()) {
        return res.status(401).json({ success: false, message: 'Invalid channel webhook secret' });
      }
    }

    const explicitWdId = String(
      data?.withdrawalId || data?.withdrawal_id || data?.payoutId || data?.payout_id || ''
    ).trim();
    const explicitDepId = String(
      data?.depositId || data?.deposit_id || data?.sessionId || ''
    ).trim();
    const genericOrderId = String(data?.orderId || data?.order_id || data?.id || body?.orderId || '').trim();
    const lookupKey = explicitWdId || explicitDepId || genericOrderId;
    if (!lookupKey) {
      return res.status(400).json({ success: false, message: 'orderId, depositId, or withdrawalId required' });
    }

    const reason = String(data?.rejectionReason || data?.reason || data?.note || data?.message || '').trim();
    const payoutTrxId = String(data?.payoutTrxId || data?.payout_trx_id || data?.trxId || data?.trx_id || '').trim();

    const matchedWd = (store.withdraws || []).find(
      (w: any) =>
        (explicitWdId && (w.ewiPayWithdrawId === explicitWdId || w.id === explicitWdId || w.orderId === explicitWdId)) ||
        (genericOrderId && (w.id === genericOrderId || w.orderId === genericOrderId || w.ewiPayWithdrawId === genericOrderId))
    );
    const matchedDep = (store.deposits || []).find(
      (d: any) =>
        (explicitDepId && (d.id === explicitDepId || d.orderId === explicitDepId || d.sessionId === explicitDepId)) ||
        (genericOrderId && (d.id === genericOrderId || d.orderId === genericOrderId || d.sessionId === genericOrderId))
    );

    const isWithdrawEvent =
      evt.startsWith('withdraw') ||
      Boolean(explicitWdId) ||
      (Boolean(matchedWd) && !matchedDep);

    if (isWithdrawEvent) {
      const wd = matchedWd || (await getFirestoreDoc('withdraws', lookupKey).catch(() => null));
      if (!wd) return res.status(404).json({ success: false, message: 'Withdraw order not found' });
      const prevSt = wd.status;

      if (
        ['completed', 'paid', 'approved', 'success', 'settled', 'withdrawal.completed', 'withdraw.completed'].includes(statusRaw) ||
        data?.completed === true ||
        body?.completed === true
      ) {
        if (prevSt !== 'completed') {
          wd.status = 'completed';
          if (payoutTrxId) wd.payoutTrxId = payoutTrxId;
          const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].totalWithdrawn = +(Number(store.users[uIdx].totalWithdrawn || 0) + Number(wd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
            patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
          }
          if (wd.userId) {
            pushUserNotificationServer({
              id: `notif_wd_app_${wd.id}`,
              userId: String(wd.userId),
              title: 'Notification of cash withdrawal',
              message:
                'Your withdrawal has been approved and the funds have been transferred. Please check this. The arrival of funds will be delayed on public holidays',
              type: 'system',
              createdAtMs: Date.now()
            }).catch(() => null);
          }
          patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
          saveStore(store);
        }
        return res.json({ success: true, type: 'withdraw', status: 'completed', withdraw: wd });
      }

      if (
        ['rejected', 'failed', 'cancelled', 'reversed', 'withdrawal.rejected', 'withdraw.rejected'].includes(statusRaw) ||
        data?.rejected === true ||
        body?.rejected === true
      ) {
        if (prevSt !== 'rejected' && prevSt !== 'completed') {
          const usrMsg = String(data?.userMessage || reason || 'Withdrawal rejected by channel — balance refunded').trim();
          const nowMs = Date.now();
          wd.status = 'rejected';
          wd.rejectedAtMs = nowMs;
          wd.rejectionReason = reason || 'Rejected by Payment Channel';
          wd.adminNote = wd.rejectionReason;
          wd.userMessage = usrMsg;
          const uIdx = store.users.findIndex((u: any) => u.id === wd.userId || u.uid === wd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + Number(wd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = nowMs;
            patchFirestoreDoc('users', String(store.users[uIdx].id), store.users[uIdx]).catch(() => false);
          }
          const orderRef = String(wd.orderId || wd.id);
          const methodLabel = wd.method === 'USDT' ? 'USDT' : 'E-Wallet';
          pushUserNotificationServer({
            id: `notif_wd_ret_${wd.id}`,
            userId: String(wd.userId),
            title: 'Withdrawal returned',
            message: `Your ${methodLabel} withdrawal order ${orderRef} (amount ৳${Number(wd.amount || 0).toFixed(2)}) has been returned. The funds are back in your wallet balance.`,
            reason: wd.userMessage || wd.rejectionReason,
            type: 'system',
            createdAtMs: nowMs
          }).catch(() => null);
          patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
          saveStore(store);
        }
        return res.json({ success: true, type: 'withdraw', status: 'rejected', refunded: true, withdraw: wd });
      }

      if (['processing', 'withdrawal.processing', 'withdraw.processing'].includes(statusRaw) && prevSt === 'pending') {
        wd.status = 'processing';
        if (explicitWdId) wd.ewiPayWithdrawId = explicitWdId;
        patchFirestoreDoc('withdraws', String(wd.id), wd).catch(() => false);
        saveStore(store);
      }
      return res.json({ success: true, type: 'withdraw', status: wd.status, withdraw: wd });
    }

    const dep = matchedDep || (await getFirestoreDoc('deposits', lookupKey).catch(() => null));
    if (!dep) {
      return res.status(404).json({ success: false, message: 'Deposit order not found' });
    }

    if (
      ['approved', 'completed', 'paid', 'success', 'deposit.approved', 'deposit.completed', 'deposit complete'].includes(statusRaw) ||
      data?.completed === true ||
      data?.paid === true ||
      body?.completed === true
    ) {
      const result = completeDepositOnServer(dep, true);
      return res.json({ success: true, type: 'deposit', status: 'approved', autoCompleted: true, deposit: result.dep });
    }
    if (['rejected', 'failed', 'cancelled', 'deposit.rejected', 'deposit.failed'].includes(statusRaw) || data?.rejected === true) {
      if (dep.status !== 'approved') {
        dep.status = 'rejected';
        dep.rejectionReason = reason || 'Rejected by Payment Channel';
        dep.adminNote = dep.rejectionReason;
        patchFirestoreDoc('deposits', String(dep.id), dep).catch(() => false);
        saveStore(store);
      }
      return res.json({ success: true, type: 'deposit', status: 'rejected', deposit: dep });
    }
    if (['processing', 'deposit.processing'].includes(statusRaw) && dep.status === 'pending') {
      dep.status = 'processing';
      patchFirestoreDoc('deposits', String(dep.id), dep).catch(() => false);
      saveStore(store);
    }
    res.json({ success: true, type: 'deposit', status: dep.status, deposit: dep });
  };

  app.post('/api/channels/webhook', handleUnifiedChannelWebhook);
  app.post('/api/channels/webhook/:channelId', handleUnifiedChannelWebhook);

  app.post('/api/ewi-pay/webhook', async (req: any, res) => {
    const cfg = getServerEwiPayConfig();
    const sig = String(req.headers['x-ewi-signature'] || '').trim().toLowerCase().replace(/^sha256=/, '');
    const raw = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});
    const secret = process.env.EWI_PAY_WEBHOOK_SECRET || cfg.apiKey;
    if (sig) {
      const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex').toLowerCase();
      let validSig = false;
      if (sig.length === expected.length) {
        try {
          validSig = crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'));
        } catch {
          validSig = false;
        }
      }
      if (!validSig) {
        return res.status(401).json({ ok: false, success: false, message: 'Invalid signature' });
      }
    }

    const evt = String(req.body?.event || req.body?.type || '').toLowerCase();
    const data = req.body?.data && typeof req.body.data === 'object' ? req.body.data : req.body || {};
    const orderId = String(data?.orderId || data?.order_id || '').trim();
    const depId = String(data?.deposit_id || data?.depositId || orderId || data?.id || '').trim();
    const wdId = String(data?.withdrawal_id || data?.withdrawalId || orderId || data?.id || '').trim();
    const payoutTrxId = String(data?.payoutTrxId || data?.payout_trx_id || data?.trxId || data?.trx_id || '').trim();
    const rejectionReason = String(data?.rejectionReason || data?.reason || data?.note || data?.message || '').trim();
    const userMessage = String(data?.userMessage || data?.user_message || 'কিছুক্ষণ পর আবার চেষ্টা করুন').trim();

    if (evt === 'deposit.approved' && depId) {
      const matchedDep = (store.deposits || []).find(
        (d: any) => d.id === depId || d.orderId === orderId || d.sessionId === depId
      );
      if (matchedDep && matchedDep.status !== 'approved') {
        completeDepositOnServer(matchedDep, true);
      }
    } else if (evt === 'deposit.rejected' && depId) {
      const matchedDep = (store.deposits || []).find(
        (d: any) => d.id === depId || d.orderId === orderId || d.sessionId === depId
      );
      if (matchedDep && matchedDep.status !== 'approved' && matchedDep.status !== 'rejected') {
        matchedDep.status = 'rejected';
        matchedDep.rejectionReason = rejectionReason || 'Rejected by Payment Channel';
        matchedDep.adminNote = matchedDep.rejectionReason;
        saveStore(store);
      }
    } else if (evt.startsWith('withdrawal.') && wdId) {
      const matchedWd = (store.withdraws || []).find(
        (w: any) => w.id === wdId || w.orderId === orderId || w.ewiPayWithdrawId === wdId
      );
      if (matchedWd) {
        const prevSt = matchedWd.status;
        if (evt.includes('completed') && prevSt !== 'completed') {
          matchedWd.status = 'completed';
          if (payoutTrxId) matchedWd.payoutTrxId = payoutTrxId;
          const uIdx = store.users.findIndex((u: any) => u.id === matchedWd.userId || u.uid === matchedWd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].totalWithdrawn = +(Number(store.users[uIdx].totalWithdrawn || 0) + Number(matchedWd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
          }
          saveStore(store);
        } else if (evt.includes('rejected') && prevSt !== 'rejected' && prevSt !== 'completed') {
          matchedWd.status = 'rejected';
          matchedWd.userMessage = userMessage;
          if (rejectionReason) matchedWd.rejectionReason = rejectionReason;
          matchedWd.adminNote = rejectionReason || userMessage;
          const uIdx = store.users.findIndex((u: any) => u.id === matchedWd.userId || u.uid === matchedWd.userId);
          if (uIdx >= 0) {
            store.users[uIdx].balance = +(Number(store.users[uIdx].balance || 0) + Number(matchedWd.amount || 0)).toFixed(2);
            store.users[uIdx].updatedAt = Date.now();
          }
          saveStore(store);
        } else if (evt.includes('processing') && prevSt === 'pending') {
          matchedWd.status = 'processing';
          if (data?.withdrawalId || data?.withdrawal_id) {
            matchedWd.ewiPayWithdrawId = String(data?.withdrawalId || data?.withdrawal_id);
          }
          saveStore(store);
        }
      }
    }

    try {
      await processEwiPayWebhookPayload(req.body);
    } catch {}

    res.status(200).json({ ok: true, success: true, received: evt || 'ok' });
  });

  // 7C. Cross-Device Referrals API (supports live invite code validation + full 3-level team query)
  app.get('/api/referrals/validate', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawCode = String(req.query.code || req.query.inviteCode || '').trim();
    const upperCode = rawCode.toUpperCase();
    if (!rawCode) {
      return res.json({ success: true, valid: false });
    }
    let matched: any = (store.users || []).find(
      (u: any) =>
        u &&
        (String(u.inviteCode || '').trim().toUpperCase() === upperCode ||
          String(u.uid || '').trim().toUpperCase() === upperCode)
    );
    if (!matched) {
      try {
        const candidates = Array.from(new Set([rawCode, upperCode]));
        for (const c of candidates) {
          const byInvite = await runFirestoreQuery({
            from: [{ collectionId: 'users' }],
            where: { fieldFilter: { field: { fieldPath: 'inviteCode' }, op: 'EQUAL', value: { stringValue: c } } },
            limit: 1
          }).catch(() => []);
          if (byInvite[0]?.data) {
            matched = { ...byInvite[0].data, id: String(byInvite[0].data.id || byInvite[0].id) };
            break;
          }
          const byUid = await runFirestoreQuery({
            from: [{ collectionId: 'users' }],
            where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: c } } },
            limit: 1
          }).catch(() => []);
          if (byUid[0]?.data) {
            matched = { ...byUid[0].data, id: String(byUid[0].data.id || byUid[0].id) };
            break;
          }
        }
        if (!matched) {
          const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
          const found = fbUsers.find(({ data: u }) =>
            u &&
            (String(u.inviteCode || '').trim().toUpperCase() === upperCode ||
              String(u.uid || '').trim().toUpperCase() === upperCode)
          );
          if (found?.data) matched = { ...found.data, id: String(found.data.id || found.id) };
        }
        if (matched && !store.users.some((u: any) => u.id === matched.id)) {
          store.users.push(matched);
          saveStore(store);
        }
      } catch {}
    }
    if (!matched) {
      return res.json({ success: true, valid: false });
    }
    return res.json({
      success: true,
      valid: true,
      referrer: {
        id: String(matched.id || ''),
        uid: String(matched.uid || ''),
        inviteCode: String(matched.inviteCode || matched.uid || upperCode),
        nickname: String(matched.nickname || 'Member')
      }
    });
  });

  app.get('/api/referrals', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const inviteCode = String(req.query.inviteCode || '').trim().toUpperCase();
    const limitParam = Math.max(1, Math.min(500, Number(req.query.limit || 500) || 500));
    const offsetParam = Math.max(0, Number(req.query.offset || 0) || 0);
    const tzOffset =
      typeof store.settings?.timezoneOffsetMinutes === 'number' ? store.settings.timezoneOffsetMinutes : 360;

    const formatFullRegTs = (rawTs?: string): string => {
      const s = String(rawTs || '').trim();
      if (!s) return new Date(Date.now() + tzOffset * 60000).toISOString().replace('T', ' ').slice(0, 19);
      if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}$/.test(s)) return s;
      const ms = Date.parse(s.includes('T') ? s : s.replace(' ', 'T'));
      if (Number.isFinite(ms) && ms > 0) {
        return new Date(ms + tzOffset * 60000).toISOString().replace('T', ' ').slice(0, 19);
      }
      return s.slice(0, 19);
    };

    if (inviteCode) {
      const idx = ensureUserIndexes();
      const maskPhone = (p?: string) => {
        const s = String(p || '').trim();
        return s.length >= 7 ? `${s.slice(0, 3)}***${s.slice(-4)}` : s || 'Member';
      };
      const normalize = (v?: string) => String(v || '').trim().toUpperCase();
      const rootUser = idx.byInvite.get(inviteCode);
      const myCodes = new Set([inviteCode, normalize(rootUser?.inviteCode), normalize(rootUser?.uid)].filter(Boolean));
      const seen = new Set<string>(myCodes);
      const resultMap = new Map<string, any>();

      const yesterdayStr = new Date(Date.now() + tzOffset * 60000 - 86400000).toISOString().slice(0, 10);

      // Build fast 1st/2nd/3rd deposit tiers + yesterday counts only when requested
      const depMap = new Map<string, Array<{ amount: number; ts: number; dateStr: string }>>();
      for (const d of store.deposits || []) {
        if (!d || d.status !== 'approved' || d.isDemo) continue;
        const amt = Number(d.amount || 0);
        if (amt <= 0) continue;
        const ts = Number(d.createdAtMs || Date.parse(String(d.time || '')) || 0);
        const dateStr =
          ts > 0
            ? new Date(ts + tzOffset * 60000).toISOString().slice(0, 10)
            : String(d.time || '').slice(0, 10);
        const uKey = normalize(d.userId);
        const pKey = normalizePhoneServer(String(d.userPhone || ''));
        if (uKey) {
          const arr = depMap.get(uKey);
          if (arr) arr.push({ amount: amt, ts, dateStr });
          else depMap.set(uKey, [{ amount: amt, ts, dateStr }]);
        }
        if (pKey) {
          const arr = depMap.get(`P:${pKey}`);
          if (arr) arr.push({ amount: amt, ts, dateStr });
          else depMap.set(`P:${pKey}`, [{ amount: amt, ts, dateStr }]);
        }
      }
      depMap.forEach((arr) => arr.sort((a, b) => a.ts - b.ts));

      const enrichMemberTiers = (baseRec: any, uObj: any, lvlOverride?: 1 | 2 | 3) => {
        const uKey = normalize(uObj?.id || uObj?.uid || baseRec?.uid);
        const uidKey = normalize(uObj?.uid || baseRec?.uid);
        const pKey = normalizePhoneServer(String(uObj?.phone || baseRec?.phone || ''));
        const tiers =
          (uKey && depMap.get(uKey)) ||
          (uidKey && depMap.get(uidKey)) ||
          (pKey && depMap.get(`P:${pKey}`)) ||
          [];
        const isDemoMember = Boolean(uObj?.isDemo);
        const totalDep = isDemoMember ? 0 : Math.max(Number(baseRec?.depositAmount || 0), Number(uObj?.totalDeposited || 0));
        const firstDep = isDemoMember ? 0 : (tiers[0]?.amount ?? (Number(uObj?.firstDepositAmount || 0) || (totalDep > 0 ? totalDep : 0)));
        const secondDep = isDemoMember ? 0 : (tiers[1]?.amount ?? 0);
        const thirdDep = isDemoMember ? 0 : (tiers[2]?.amount ?? 0);
        const fullCreatedAt = formatFullRegTs(uObj?.createdAt || baseRec?.createdAt || baseRec?.registrationDate);
        const regDay = fullCreatedAt.slice(0, 10);
        let yDepCount = 0;
        let yDepAmount = 0;
        let firstDepositDate = tiers[0]?.dateStr || (uObj?.firstDepositAtMs ? new Date(Number(uObj.firstDepositAtMs) + tzOffset * 60000).toISOString().slice(0, 10) : '');
        if (!isDemoMember && tiers.length > 0) {
          const yTiers = tiers.filter((t) => t.dateStr === yesterdayStr);
          yDepCount = yTiers.length;
          yDepAmount = yTiers.reduce((s, t) => s + t.amount, 0);
        } else if (!isDemoMember && totalDep > 0 && regDay === yesterdayStr) {
          yDepCount = 1;
          yDepAmount = totalDep;
          if (!firstDepositDate) firstDepositDate = yesterdayStr;
        }
        const mLevel = Number(lvlOverride || baseRec?.level || 1);
        const rate = mLevel === 1 ? 0.006 : mLevel === 2 ? 0.0018 : 0.0005;
        const yComm = !isDemoMember && yDepAmount > 0 ? +(yDepAmount * rate).toFixed(2) : !isDemoMember && regDay === yesterdayStr ? Number(baseRec?.commission || 0) : 0;
        return {
          ...baseRec,
          nickname: uObj?.nickname || baseRec.nickname || 'Member',
          registrationDate: regDay,
          createdAt: fullCreatedAt,
          depositAmount: +totalDep.toFixed(2),
          firstDepositAmount: +Number(firstDep || 0).toFixed(2),
          secondDepositAmount: +Number(secondDep || 0).toFixed(2),
          thirdDepositAmount: +Number(thirdDep || 0).toFixed(2),
          yesterdayDepositCount: yDepCount,
          yesterdayDepositAmount: +yDepAmount.toFixed(2),
          firstDepositDate,
          yesterdayCommission: yComm,
          isDemo: isDemoMember,
          turnoverAmount: +Math.max(Number(baseRec?.turnoverAmount || 0), Number(uObj?.turnoverCompleted || 0)).toFixed(2)
        };
      };

      const uidSet = new Set<string>();
      for (const r of store.referrals || []) {
        if (myCodes.has(normalize(r.referrerCode))) {
          const uObj = idx.byUid.get(String(r.uid || '')) || idx.byInvite.get(normalize(r.uid));
          const enriched = enrichMemberTiers(r, uObj);
          resultMap.set(r.id, enriched);
          if (r.uid) uidSet.add(normalize(r.uid));
        }
      }

      const l1Users: any[] = [];
      for (const c of myCodes) {
        const list = idx.byReferredBy.get(c);
        if (list) l1Users.push(...list);
      }
      const l1Codes = new Set<string>();
      for (const u of l1Users) {
        const k = normalize(u.uid || u.id);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        if (u.inviteCode) l1Codes.add(normalize(u.inviteCode));
        if (u.uid) l1Codes.add(normalize(u.uid));
        if (!uidSet.has(normalize(u.uid))) {
          uidSet.add(normalize(u.uid));
          resultMap.set(
            `u_l1_${u.id}`,
            enrichMemberTiers(
              {
                id: `u_l1_${u.id}`,
                referrerCode: inviteCode,
                phone: maskPhone(u.phone || u.email),
                uid: u.uid || u.id,
                nickname: u.nickname || 'Member',
                commission: 0,
                depositAmount: Number(u.totalDeposited || 0),
                level: 1,
                status: 'active'
              },
              u
            )
          );
        }
      }

      const l2Users: any[] = [];
      for (const c of l1Codes) {
        const list = idx.byReferredBy.get(c);
        if (list) l2Users.push(...list);
      }
      const l2Codes = new Set<string>();
      for (const u of l2Users) {
        const k = normalize(u.uid || u.id);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        if (u.inviteCode) l2Codes.add(normalize(u.inviteCode));
        if (u.uid) l2Codes.add(normalize(u.uid));
        if (!uidSet.has(normalize(u.uid))) {
          uidSet.add(normalize(u.uid));
          resultMap.set(
            `u_l2_${u.id}`,
            enrichMemberTiers(
              {
                id: `u_l2_${u.id}`,
                referrerCode: inviteCode,
                phone: maskPhone(u.phone || u.email),
                uid: u.uid || u.id,
                nickname: u.nickname || 'Member',
                commission: 0,
                depositAmount: Number(u.totalDeposited || 0),
                level: 2,
                status: 'active'
              },
              u
            )
          );
        }
      }

      const l3Users: any[] = [];
      for (const c of l2Codes) {
        const list = idx.byReferredBy.get(c);
        if (list) l3Users.push(...list);
      }
      for (const u of l3Users) {
        const k = normalize(u.uid || u.id);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        if (!uidSet.has(normalize(u.uid))) {
          uidSet.add(normalize(u.uid));
          resultMap.set(
            `u_l3_${u.id}`,
            enrichMemberTiers(
              {
                id: `u_l3_${u.id}`,
                referrerCode: inviteCode,
                phone: maskPhone(u.phone || u.email),
                uid: u.uid || u.id,
                nickname: u.nickname || 'Member',
                commission: 0,
                depositAmount: Number(u.totalDeposited || 0),
                level: 3,
                status: 'active'
              },
              u
            )
          );
        }
      }

      const allItems = Array.from(resultMap.values());
      return res.json({
        success: true,
        total: allItems.length,
        referrals: allItems.slice(offsetParam, offsetParam + limitParam)
      });
    }
    res.json({ success: true, referrals: (store.referrals || []).slice(0, 1000) });
  });

  app.post('/api/referrals', (req, res) => {
    const r = req.body?.referral;
    if (!r || !r.id || !r.referrerCode) {
      return res.status(400).json({ success: false, message: 'Invalid referral record' });
    }
    store.referrals = [r, ...(store.referrals || []).filter((x: any) => x.id !== r.id)].slice(0, 5000);
    saveStore(store);
    res.json({ success: true, referral: r });
  });

  // 7b. 25-Stage Invitation Treasure Chests Engine (৳500+ deposit & ৳5,000+ betting L1 referrals)
  const PROMOTION_CHEST_MILESTONES: Array<{ target: number; reward: number }> = [
    { target: 1, reward: 50 },
    { target: 2, reward: 80 },
    { target: 3, reward: 100 },
    { target: 5, reward: 200 },
    { target: 10, reward: 500 },
    { target: 15, reward: 750 },
    { target: 20, reward: 1000 },
    { target: 30, reward: 1600 },
    { target: 50, reward: 3200 },
    { target: 75, reward: 4500 },
    { target: 100, reward: 5000 },
    { target: 150, reward: 9500 },
    { target: 200, reward: 11000 },
    { target: 300, reward: 20000 },
    { target: 500, reward: 42000 },
    { target: 750, reward: 58000 },
    { target: 1000, reward: 65000 },
    { target: 1500, reward: 120000 },
    { target: 2000, reward: 135000 },
    { target: 3000, reward: 250000 },
    { target: 4000, reward: 280000 },
    { target: 5000, reward: 300000 },
    { target: 6000, reward: 320000 },
    { target: 7500, reward: 480000 },
    { target: 10000, reward: 825000 }
  ];

  const CHEST_MIN_DEPOSIT_BDT = 500;
  const CHEST_MIN_BETTING_BDT = 5000;

  const computeUserChestTelemetry = (targetUser: any) => {
    const normCode = (v?: unknown) => String(v || '').trim().toUpperCase();
    const myCodes = new Set([normCode(targetUser.inviteCode), normCode(targetUser.uid)].filter(Boolean));
    ensureUserIndexes();

    const realUsers = (store.users || []).filter((u: any) => u && !u.isDemo);
    const realByKey = new Map<string, any>();
    for (const u of realUsers) {
      if (u.id) realByKey.set(normCode(u.id), u);
      if (u.uid) realByKey.set(normCode(u.uid), u);
      if (u.inviteCode) realByKey.set(normCode(u.inviteCode), u);
    }

    // Index approved deposits & recorded betting turnover per member (real non-demo)
    const depTotals = new Map<string, number>();
    for (const d of store.deposits || []) {
      if (!d || d.status !== 'approved' || d.isDemo) continue;
      const amt = Number(d.amount || 0);
      if (amt <= 0) continue;
      if (d.userId) depTotals.set(normCode(d.userId), (depTotals.get(normCode(d.userId)) || 0) + amt);
      const p = normalizePhoneServer(String(d.userPhone || ''));
      if (p) depTotals.set(`P:${p}`, (depTotals.get(`P:${p}`) || 0) + amt);
    }

    const betTotals = new Map<string, number>();
    const addBetTotal = (userKey: unknown, rawAmt: unknown) => {
      const k = normCode(userKey);
      const amt = Number(rawAmt || 0);
      if (!k || amt <= 0) return;
      betTotals.set(k, (betTotals.get(k) || 0) + amt);
    };
    for (const b of store.wingoBets || []) {
      if (!b || b.isDemo) continue;
      addBetTotal(b.userId, b.totalAmount ?? b.amount);
    }
    for (const b of store.lotteryBets || []) {
      if (!b || b.isDemo) continue;
      addBetTotal(b.userId, b.totalAmount ?? b.amount);
    }
    for (const b of store.sportsBets || []) {
      if (!b || b.isDemo) continue;
      addBetTotal(b.userId, b.stake ?? b.amount ?? b.totalAmount);
    }

    const getMemberTotalDeposit = (m: any): number => {
      if (!m || m.isDemo) return 0;
      const p = normalizePhoneServer(String(m.phone || ''));
      const ledgerDep = Math.max(
        depTotals.get(normCode(m.id)) || 0,
        depTotals.get(normCode(m.uid)) || 0,
        p ? depTotals.get(`P:${p}`) || 0 : 0
      );
      return Math.max(Number(m.totalDeposited || 0), Number(m.depositAmount || 0), ledgerDep);
    };

    const getMemberTotalBetting = (m: any): number => {
      if (!m || m.isDemo) return 0;
      const ledgerBet = Math.max(
        betTotals.get(normCode(m.id)) || 0,
        betTotals.get(normCode(m.uid)) || 0
      );
      return Math.max(
        Number(m.turnoverCompleted || 0),
        Number(m.turnoverAmount || 0),
        Number(m.totalBet || 0),
        ledgerBet
      );
    };

    const seenMemberIds = new Set<string>([String(targetUser.id), ...Array.from(myCodes)]);
    const l1Members: any[] = [];

    for (const u of realUsers) {
      if (!u?.id) continue;
      const refBy = normCode(u.referredBy);
      if (!refBy || !myCodes.has(refBy)) continue;
      const uk = String(u.id);
      const udk = normCode(u.uid);
      if (seenMemberIds.has(uk) || (udk && seenMemberIds.has(udk))) continue;
      seenMemberIds.add(uk);
      if (udk) seenMemberIds.add(udk);
      l1Members.push(u);
    }

    for (const r of store.referrals || []) {
      if (!r || Number(r.level || 1) !== 1) continue;
      const refC = normCode(r.referrerCode);
      if (!refC || !myCodes.has(refC)) continue;
      const matched = realByKey.get(normCode(r.uid));
      if (matched?.isDemo) continue;
      const mem = matched || r;
      const uk = String(mem.id || r.id || '');
      const udk = normCode(mem.uid || r.uid);
      if ((uk && seenMemberIds.has(uk)) || (udk && seenMemberIds.has(udk))) continue;
      if (uk) seenMemberIds.add(uk);
      if (udk) seenMemberIds.add(udk);
      l1Members.push(mem);
    }

    const qualifiedReferrals = new Set<string>();
    for (const m of l1Members) {
      const dep = getMemberTotalDeposit(m);
      const bet = getMemberTotalBetting(m);
      const key = String(m.id || m.uid || '');
      if (dep >= CHEST_MIN_DEPOSIT_BDT && bet >= CHEST_MIN_BETTING_BDT && key) {
        qualifiedReferrals.add(key);
      }
    }

    return {
      validDepositingReferrals: qualifiedReferrals.size,
      minDepositRequired: CHEST_MIN_DEPOSIT_BDT,
      minBettingRequired: CHEST_MIN_BETTING_BDT,
      milestones: PROMOTION_CHEST_MILESTONES
    };
  };

  const resolveUserForChestServer = async (params: {
    userId?: unknown;
    uid?: unknown;
    phone?: unknown;
    userSnapshot?: any;
  }): Promise<any | null> => {
    const cleanId = String(params.userId || params.userSnapshot?.id || '').trim();
    const cleanUid = String(params.uid || params.userSnapshot?.uid || '').trim();
    const cleanPhone = String(params.phone || params.userSnapshot?.phone || '').trim();

    const found = findUserServer(cleanId, cleanUid, cleanPhone);
    if (found) return found;

    try {
      if (cleanId) {
        const doc = await getFirestoreDoc('users', cleanId).catch(() => null);
        if (doc?.data) {
          const hydrated = { ...doc.data, id: String(doc.data.id || doc.id || cleanId) };
          store.users.push(hydrated);
          markUsersDirty();
          saveStore(store);
          return hydrated;
        }
      }
      if (cleanUid) {
        const byUid = await runFirestoreQuery({
          from: [{ collectionId: 'users' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'EQUAL',
              value: { stringValue: cleanUid }
            }
          },
          limit: 1
        }).catch(() => []);
        if (byUid[0]?.data) {
          const hydrated = { ...byUid[0].data, id: String(byUid[0].data.id || byUid[0].id) };
          store.users.push(hydrated);
          markUsersDirty();
          saveStore(store);
          return hydrated;
        }
      }
      const normP = normalizePhoneServer(cleanPhone);
      if (normP) {
        const fbUsers = await listFirestoreCollection('users', 400).catch(() => []);
        const matched = fbUsers.find(({ data: u }) => u && normalizePhoneServer(String(u.phone || '')) === normP);
        if (matched?.data) {
          const hydrated = { ...matched.data, id: String(matched.data.id || matched.id) };
          store.users.push(hydrated);
          markUsersDirty();
          saveStore(store);
          return hydrated;
        }
      }
    } catch {}

    const snap = params.userSnapshot;
    if (snap && typeof snap === 'object' && (cleanId || cleanUid || cleanPhone)) {
      const nowMs = Date.now();
      const hydratedUser: any = {
        id: cleanId || `u_chest_${cleanUid || nowMs}`,
        uid: cleanUid || cleanId || String(nowMs).slice(-6),
        phone: normalizePhoneServer(cleanPhone) || cleanPhone || '',
        email: String(snap.email || ''),
        nickname: String(snap.nickname || 'Member'),
        inviteCode: String(snap.inviteCode || cleanUid || '').trim().toUpperCase(),
        referredBy: String(snap.referredBy || '').trim().toUpperCase(),
        balance: Math.max(0, Number(snap.balance || 0)),
        safeBalance: Math.max(0, Number(snap.safeBalance || 0)),
        lockedBalance: Math.max(0, Number(snap.lockedBalance || 0)),
        totalDeposited: Math.max(0, Number(snap.totalDeposited || 0)),
        totalWithdrawn: Math.max(0, Number(snap.totalWithdrawn || 0)),
        role: String(snap.role || 'USER'),
        isDemo: Boolean(snap.isDemo),
        claimedPromotionChests: Array.isArray(snap.claimedPromotionChests) ? snap.claimedPromotionChests : [],
        createdAt: String(snap.createdAt || new Date(nowMs).toISOString().slice(0, 10)),
        updatedAt: nowMs
      };
      store.users.push(hydratedUser);
      markUsersDirty();
      saveStore(store);
      return hydratedUser;
    }

    return null;
  };

  app.get('/api/promotion/chests-state', async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const userId = String(req.query.userId || '').trim();
      const uid = String(req.query.uid || '').trim();
      const phone = String(req.query.phone || '').trim();
      const target = await resolveUserForChestServer({ userId, uid, phone });
      if (!target) {
        return res.status(404).json({ success: false, message: 'User account not found. Please log in again.' });
      }
      const chestTelemetry = computeUserChestTelemetry(target);
      res.json({
        success: true,
        validDepositingReferrals: chestTelemetry.validDepositingReferrals,
        minDepositRequired: chestTelemetry.minDepositRequired,
        minBettingRequired: chestTelemetry.minBettingRequired,
        milestones: chestTelemetry.milestones,
        claimedPromotionChests: Array.isArray(target.claimedPromotionChests) ? target.claimedPromotionChests : []
      });
    } catch (err) {
      console.error('Chests state error:', err);
      res.status(500).json({ success: false, message: 'Unable to load invitation chests right now.' });
    }
  });

  app.post('/api/promotion/claim-chest', async (req, res) => {
    try {
      const { userId, uid, phone, targetCount, userSnapshot } = req.body || {};
      const target = await resolveUserForChestServer({ userId, uid, phone, userSnapshot });
      if (!target) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      if (target.isBanned) {
        return res.status(403).json({ success: false, message: 'Account is banned' });
      }
      const cleanTarget = Number(targetCount || 0);
      const milestone = PROMOTION_CHEST_MILESTONES.find((m) => m.target === cleanTarget);
      if (!milestone) {
        return res.status(400).json({ success: false, message: 'Invalid invitation chest milestone' });
      }

      const chestTelemetry = computeUserChestTelemetry(target);
      const validRefs = Number(chestTelemetry.validDepositingReferrals || 0);
      const claimedList: number[] = Array.isArray(target.claimedPromotionChests)
        ? target.claimedPromotionChests.map((n: any) => Number(n))
        : [];

      if (claimedList.includes(cleanTarget)) {
        return res.status(400).json({ success: false, message: `Chest +${cleanTarget} has already been claimed` });
      }
      if (validRefs < cleanTarget) {
        return res.status(400).json({
          success: false,
          message: `Need ${cleanTarget} referrals with ৳500+ deposit & ৳5,000+ betting (${validRefs}/${cleanTarget} unlocked)`
        });
      }

      const nowMs = Date.now();
      const tzOffset = typeof store.settings?.timezoneOffsetMinutes === 'number' ? store.settings.timezoneOffsetMinutes : 360;
      const formattedTime = new Date(nowMs + tzOffset * 60000).toISOString().replace('T', ' ').slice(0, 19);

      target.claimedPromotionChests = [...claimedList, cleanTarget].sort((a, b) => a - b);
      target.balance = +(Number(target.balance || 0) + milestone.reward).toFixed(2);
      target.turnoverRequired = +(Number(target.turnoverRequired || 0) + milestone.reward).toFixed(2);
      target.updatedAt = nowMs;

      const tx = {
        id: `tx_chest_${cleanTarget}_${nowMs}`,
        userId: String(target.id),
        type: 'chest_reward',
        title: `Invitation Chest +${cleanTarget} Reward`,
        detail: `Unlocked & claimed treasure chest for ${cleanTarget} referrals (৳500+ deposit & ৳5,000+ betting each)`,
        amount: milestone.reward,
        status: 'completed',
        time: formattedTime
      };

      saveStore(store);
      patchFirestoreDoc('users', String(target.id), target).catch(() => false);
      patchFirestoreDoc('transactions', String(tx.id), tx).catch(() => false);

      res.json({
        success: true,
        target: cleanTarget,
        reward: milestone.reward,
        newBalance: target.balance,
        newTurnoverRequired: target.turnoverRequired,
        claimedPromotionChests: target.claimedPromotionChests,
        transaction: tx
      });
    } catch (err) {
      console.error('Claim chest error:', err);
      res.status(500).json({ success: false, message: 'Unable to claim chest reward right now.' });
    }
  });

  // 8. Shared Authoritative Multi-Asset Binary Trading Engine & Cross-Device Market Pools
  let binarySnapshotCache: { at: number; bias: string; offsetMin: number; jsonStr: string } | null = null;

  app.get('/api/binary/state', (_req, res) => {
    const now = Date.now();
    const bias = (store.settings?.binaryNextCandleBias as 'AUTO' | 'BULL' | 'BEAR') || 'AUTO';
    const offsetMin =
      typeof store.settings?.timezoneOffsetMinutes === 'number'
        ? store.settings.timezoneOffsetMinutes
        : 360;
    if (
      binarySnapshotCache &&
      now - binarySnapshotCache.at < 400 &&
      binarySnapshotCache.bias === bias &&
      binarySnapshotCache.offsetMin === offsetMin
    ) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      return res.send(binarySnapshotCache.jsonStr);
    }
    const snap = getSyncedBinarySnapshot(BINARY_MARKETS, now, bias, offsetMin);
    const jsonStr = JSON.stringify({
      success: true,
      serverNow: snap.serverNow,
      candleSecRemaining: snap.candleSecRemaining,
      markets: snap.markets
    });
    binarySnapshotCache = { at: now, bias, offsetMin, jsonStr };
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    return res.send(jsonStr);
  });

  const activeBinaryStakes: Array<{
    id: string;
    userId: string;
    asset: string;
    direction: 'UP' | 'DOWN';
    amount: number;
    endTime: number;
  }> = [];

  function buildActiveBinaryPool(asset?: string) {
    const now = Date.now();
    // Prune bets expired more than 8s ago so finished trades never pollute live HIGH_BET_LOSS pools
    for (let i = activeBinaryStakes.length - 1; i >= 0; i--) {
      if (activeBinaryStakes[i].endTime + 8000 < now) {
        activeBinaryStakes.splice(i, 1);
      }
    }
    const cleanAssetFilter = asset ? String(asset) : '';
    const poolsByAsset: Record<string, { up: number; down: number }> = {};
    for (const st of activeBinaryStakes) {
      if (cleanAssetFilter && st.asset !== cleanAssetFilter) continue;
      if (!poolsByAsset[st.asset]) poolsByAsset[st.asset] = { up: 0, down: 0 };
      if (st.direction === 'UP') poolsByAsset[st.asset].up += st.amount;
      else poolsByAsset[st.asset].down += st.amount;
    }
    return poolsByAsset;
  }

  app.post('/api/binary/bet', (req, res) => {
    const { userId, uid, phone, amount, asset, direction, endTime, betId } = req.body || {};
    const numAmt = Number(amount) || 0;
    const binUser = findUserServer(userId, uid, phone);
    if (binUser && binUser.isLocked) {
      return res.status(423).json({
        success: false,
        locked: true,
        lockReason: binUser.lockReason || 'Account locked due to concurrent mobile access.',
        message: 'Account locked. Please contact Admin.'
      });
    }
    if (binUser && numAmt > 0 && getPlayableBalanceServer(binUser) < numAmt) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient playable balance for trading.'
      });
    }
    if (asset && (direction === 'UP' || direction === 'DOWN') && numAmt > 0) {
      const safeEnd = Number(endTime) > Date.now() ? Number(endTime) : Date.now() + 60_000;
      activeBinaryStakes.push({
        id: String(betId || `bin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
        userId: String(userId || binUser?.id || ''),
        asset: String(asset),
        direction,
        amount: numAmt,
        endTime: safeEnd
      });
      if (activeBinaryStakes.length > 2000) activeBinaryStakes.splice(0, 500);
    }
    const pool = asset ? buildActiveBinaryPool(String(asset))[String(asset)] || { up: 0, down: 0 } : { up: 0, down: 0 };
    res.json({ success: true, pool });
  });

  app.get('/api/market-pools', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cutoff = Date.now() - 20 * 60 * 1000;
    const activePools: Record<string, any> = {};
    for (const [k, v] of Object.entries(store.marketPools || {})) {
      if (k.startsWith('binary_')) continue;
      if (v && Number(v.updatedAt || 0) >= cutoff) {
        activePools[k] = v;
      }
    }
    // Recompute live binary_*_live pools strictly from unexpired trades so HIGH_BET_LOSS stays accurate
    const liveBinPools = buildActiveBinaryPool();
    for (const [assetName, totals] of Object.entries(liveBinPools)) {
      const poolId = `binary_${assetName.replace(/[^a-zA-Z0-9_-]/g, '_')}_live`;
      activePools[poolId] = {
        poolId,
        game: 'binary',
        mode: assetName,
        period: 'live',
        selections: {
          UP: +totals.up.toFixed(2),
          DOWN: +totals.down.toFixed(2)
        },
        totalAmount: +(totals.up + totals.down).toFixed(2),
        betCount: activeBinaryStakes.filter((b) => b.asset === assetName).length,
        updatedAt: Date.now()
      };
    }
    store.marketPools = activePools;
    res.json({ success: true, pools: activePools });
  });

  app.post('/api/market-pools/bet', (req, res) => {
    const { poolId, game, mode, period, selection, amount, userId, uid, phone } = req.body || {};
    const cleanId = String(poolId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
    const numAmt = Number(amount) || 0;
    if (!cleanId || !game || numAmt <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid market pool bet payload' });
    }
    if (game === 'binary') {
      return res.json({ success: true, delegatedToBinaryEndpoint: true });
    }
    if (userId || uid || phone) {
      const poolUser = findUserServer(userId, uid, phone);
      if (poolUser && getPlayableBalanceServer(poolUser) < numAmt) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient playable balance for betting.'
        });
      }
    }
    if (!store.marketPools || typeof store.marketPools !== 'object') {
      store.marketPools = {};
    }
    const existing = store.marketPools[cleanId] || {
      poolId: cleanId,
      game: String(game),
      mode: String(mode || 'default'),
      period: String(period || ''),
      selections: {},
      selectionCounts: {},
      totalAmount: 0,
      betCount: 0,
      updatedAt: Date.now()
    };
    const selKey = String(selection || 'BET').slice(0, 48);
    existing.selections = {
      ...(existing.selections || {}),
      [selKey]: +(Number(existing.selections?.[selKey] || 0) + numAmt).toFixed(2)
    };
    existing.selectionCounts = {
      ...(existing.selectionCounts || {}),
      [selKey]: Number(existing.selectionCounts?.[selKey] || 0) + 1
    };
    existing.totalAmount = +(Number(existing.totalAmount || 0) + numAmt).toFixed(2);
    existing.betCount = Number(existing.betCount || 0) + 1;
    existing.updatedAt = Date.now();
    store.marketPools[cleanId] = existing;
    saveStore(store);
    res.json({ success: true, pool: existing });
  });

  // Live Multi-Lottery Bets Pool & Resolved Results Sync (Deshi WinGo / K3 / 5D)
  app.get('/api/lottery/bets', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const gameFilter = req.query.game ? String(req.query.game) : '';
    const modeFilter = req.query.mode ? String(req.query.mode) : '';
    const periodFilter = req.query.period ? String(req.query.period) : '';
    let filtered = store.lotteryBets || [];
    if (gameFilter) filtered = filtered.filter((b: any) => b.game === gameFilter);
    if (modeFilter) filtered = filtered.filter((b: any) => b.mode === modeFilter);
    if (periodFilter) filtered = filtered.filter((b: any) => b.periodNumber === periodFilter);
    res.json({ success: true, bets: filtered.slice(0, 250) });
  });

  app.post('/api/lottery/bet', (req, res) => {
    const b = req.body || {};
    if (!b.id || !b.game || !b.mode || !b.periodNumber) {
      return res.status(400).json({ success: false, message: 'Missing lottery bet fields' });
    }
    if (b.game === 'ewi_wingo') {
      const tzOffset =
        typeof store.settings?.timezoneOffsetMinutes === 'number'
          ? store.settings.timezoneOffsetMinutes
          : 360;
      const modeVal = (['15s', '30s', '1m', '3m'].includes(String(b.mode)) ? String(b.mode) : '15s') as
        | '15s'
        | '30s'
        | '1m'
        | '3m';
      const liveInfo = getEwiWingoPeriodInfo(modeVal, Date.now(), tzOffset);
      if (liveInfo.timeRemaining <= 5) {
        return res.status(403).json({
          success: false,
          message: 'Betting closed for final 5 seconds!'
        });
      }
    } else if (b.timeRemaining !== undefined && Number(b.timeRemaining) <= 5) {
      return res.status(403).json({
        success: false,
        message: 'Betting closed for final 5 seconds!'
      });
    }
    const totalBet = Number(b.totalAmount) || 0;
    const bettor = findUserServer(b.userId, undefined, b.userPhone);
    if (bettor && totalBet > 0 && getPlayableBalanceServer(bettor) < totalBet) {
      return res.status(403).json({
        success: false,
        message: 'Hold balance cannot be used for betting! Please wait for Admin release.'
      });
    }
    const sanitizedBet = {
      id: String(b.id),
      game: String(b.game) as 'ewi_wingo' | 'k3' | 'd5',
      userId: String(b.userId || 'guest'),
      nickname: String(b.nickname || 'Player'),
      userPhone: String(b.userPhone || ''),
      mode: String(b.mode),
      periodNumber: String(b.periodNumber),
      betType: String(b.betType || ''),
      position: b.position ? String(b.position) : undefined,
      selection: String(b.selection || ''),
      totalAmount: totalBet,
      status: 'pending' as const,
      time: String(b.time || new Date().toTimeString().slice(0, 8))
    };
    store.lotteryBets = [
      sanitizedBet,
      ...(store.lotteryBets || []).filter((x: any) => x.id !== sanitizedBet.id)
    ].slice(0, 500);
    saveStore(store);
    res.json({ success: true, bet: sanitizedBet });
  });

  app.get('/api/lottery/results', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const key = req.query.key ? String(req.query.key).replace(/[^a-zA-Z0-9_-]/g, '_') : '';
    if (key) {
      return res.json({ success: true, results: (store.lotteryResults?.[key] || []).slice(0, 50) });
    }
    res.json({ success: true, resultsByKey: store.lotteryResults || {} });
  });

  app.post('/api/lottery/results', (req, res) => {
    const { key, result } = req.body || {};
    const cleanKey = String(key || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    if (!cleanKey || !result || !result.periodNumber) {
      return res.status(400).json({ success: false, message: 'Invalid lottery result payload' });
    }
    if (!store.lotteryResults || typeof store.lotteryResults !== 'object') {
      store.lotteryResults = {};
    }
    const existing = Array.isArray(store.lotteryResults[cleanKey]) ? store.lotteryResults[cleanKey] : [];
    const merged = [result, ...existing.filter((r: any) => r.periodNumber !== result.periodNumber)].slice(0, 50);
    store.lotteryResults[cleanKey] = merged;
    saveStore(store);
    res.json({ success: true, results: merged });
  });

  // Public Masked Real Leaderboards (Top 5 Real Balances + Recent Real Settled Wins)
  const WIN_PHONE_PREFIXES = ['018', '013', '019', '015'];

  const maskMemberDisplay = (u: any): string => {
    const rawNick = String(u?.nickname || '').trim();
    const uidTail = String(u?.uid || u?.id || '777').replace(/[^a-zA-Z0-9]/g, '').slice(-3).toUpperCase() || '777';
    if (rawNick && !/^member$/i.test(rawNick) && rawNick.length >= 4) {
      const clean = rawNick.replace(/\s+/g, '');
      const head = clean.slice(0, 3);
      const tail = clean.slice(-3);
      return `${head}***${tail}`;
    }
    return `Mem***${uidTail}`;
  };

  const maskPhoneForWinFeed = (u: any): string => {
    const norm = normalizePhoneServer(String(u?.phone || u?.userPhone || ''));
    let digits = norm.replace(/\D/g, '');
    if (digits.startsWith('92') && digits.length >= 11) {
      digits = '0' + digits.slice(2);
    } else if (digits.startsWith('880') && digits.length >= 12) {
      digits = '0' + digits.slice(3);
    }
    if (digits.length >= 6) {
      return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
    }
    const seedStr = String(u?.uid || u?.id || u?.userId || '777');
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    const prefix = WIN_PHONE_PREFIXES[hash % WIN_PHONE_PREFIXES.length];
    const tail = String((hash % 900) + 100);
    return `${prefix}****${tail}`;
  };

  let topBalancesCache: { at: number; docs: any[] } = { at: 0, docs: [] };
  let topBalancesJsonCache: { at: number; jsonStr: string; etag: string } | null = null;
  let topBalancesInFlight: Promise<void> | null = null;

  app.get('/api/leaderboard/top-balances', async (req, res) => {
    const now = Date.now();
    if (topBalancesJsonCache && now - topBalancesJsonCache.at < 15_000) {
      res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=15');
      res.setHeader('ETag', topBalancesJsonCache.etag);
      if (req.headers['if-none-match'] === topBalancesJsonCache.etag) {
        return res.status(304).end();
      }
      res.setHeader('Content-Type', 'application/json');
      return res.send(topBalancesJsonCache.jsonStr);
    }

    if (now - topBalancesCache.at > 120000) {
      if (!topBalancesInFlight) {
        topBalancesInFlight = (async () => {
          topBalancesCache.at = Date.now();
          try {
            const fbTop = await runFirestoreQuery({
              from: [{ collectionId: 'users' }],
              orderBy: [{ field: { fieldPath: 'balance' }, direction: 'DESCENDING' }],
              limit: 30
            }).catch(() => []);
            if (fbTop.length > 0) {
              topBalancesCache = {
                at: Date.now(),
                docs: fbTop.map((row) => ({ ...row.data, id: String(row.data?.id || row.id) }))
              };
            } else {
              const fbList = await listFirestoreCollection('users', 200).catch(() => []);
              topBalancesCache = {
                at: Date.now(),
                docs: fbList.map((row) => ({ ...row.data, id: String(row.data?.id || row.id) }))
              };
            }
          } catch {}
        })().finally(() => {
          topBalancesInFlight = null;
        });
      }
      await topBalancesInFlight;
    }

    const mergedByKey = new Map<string, any>();
    const absorbUser = (u: any) => {
      if (!u || u.isBanned || u.isDemo || !Number.isFinite(Number(u.balance))) return;
      const key = String(u.id || u.uid || u.phone || '');
      if (!key) return;
      const prev = mergedByKey.get(key);
      if (!prev || (Number(u.balance) || 0) >= (Number(prev.balance) || 0)) {
        mergedByKey.set(key, u);
      }
    };
    (topBalancesCache.docs || []).forEach(absorbUser);
    (store.users || []).forEach(absorbUser);

    const eligible = Array.from(mergedByKey.values())
      .filter((u: any) => u && !u.isBanned && !u.isDemo && Number.isFinite(Number(u.balance)))
      .sort((a: any, b: any) => (Number(b.balance) || 0) - (Number(a.balance) || 0))
      .slice(0, 10)
      .map((u: any, idx: number) => ({
        rank: idx + 1,
        id: String(u.id || u.uid || idx),
        displayName: maskMemberDisplay(u),
        avatar: String(u.avatar || ''),
        balance: +(Number(u.balance) || 0).toFixed(2)
      }));

    const jsonStr = JSON.stringify({ success: true, leaders: eligible });
    const etag = `W/"top-${now}-${jsonStr.length}"`;
    topBalancesJsonCache = { at: now, jsonStr, etag };
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=15');
    res.setHeader('ETag', etag);
    res.setHeader('Content-Type', 'application/json');
    return res.send(jsonStr);
  });

  app.post('/api/leaderboard/record-win', (req, res) => {
    const { id, userId, uid, phone, avatar, game, amount, ts } = req.body || {};
    const payout = Number(amount || 0);
    if (!Number.isFinite(payout) || payout <= 0 || !game) {
      return res.status(400).json({ success: false, message: 'Invalid win entry' });
    }
    const uObj = findUserServer(userId, uid, phone);
    if (uObj?.isDemo) {
      return res.json({ success: true, ignoredDemo: true });
    }
    const entryId = String(id || `rw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).slice(0, 80);
    const item = {
      id: entryId,
      userId: String(userId || uid || ''),
      displayName: maskPhoneForWinFeed(uObj || { phone, uid, id: userId }),
      avatar: String(uObj?.avatar || avatar || ''),
      game: String(game).slice(0, 40),
      amount: +payout.toFixed(2),
      ts: Number(ts) && Number(ts) > 1700000000000 ? Number(ts) : Date.now()
    };
    if (!Array.isArray(store.recentWins)) store.recentWins = [];
    store.recentWins = [item, ...store.recentWins.filter((w: any) => w?.id !== entryId)].slice(0, 80);
    saveStore(store);
    res.json({ success: true, win: item });
  });

  let recentWinsJsonCache: { at: number; jsonStr: string; etag: string } | null = null;

  app.get('/api/leaderboard/recent-wins', (req, res) => {
    const now = Date.now();
    if (recentWinsJsonCache && now - recentWinsJsonCache.at < 5_000) {
      res.setHeader('Cache-Control', 'public, max-age=4, stale-while-revalidate=8');
      res.setHeader('ETag', recentWinsJsonCache.etag);
      if (req.headers['if-none-match'] === recentWinsJsonCache.etag) {
        return res.status(304).end();
      }
      res.setHeader('Content-Type', 'application/json');
      return res.send(recentWinsJsonCache.jsonStr);
    }

    const idx = ensureUserIndexes();
    const lookupUser = (uId?: string) => (uId ? idx.byId.get(String(uId)) || idx.byUid.get(String(uId)) : undefined);
    const byId = new Map<
      string,
      {
        id: string;
        displayName: string;
        avatar: string;
        game: string;
        amount: number;
        time: string;
        ts: number;
      }
    >();

    for (const w of store.recentWins || []) {
      const payout = Number(w?.amount || 0);
      if (w?.id && payout > 0) {
        const uObj = lookupUser(w.userId);
        if (uObj?.isDemo) continue;
        byId.set(String(w.id), {
          id: String(w.id),
          displayName: uObj ? maskPhoneForWinFeed(uObj) : /^\d{3}\*+\d{3}$/.test(String(w.displayName || '')) ? String(w.displayName) : maskPhoneForWinFeed(w),
          avatar: String(uObj?.avatar || w.avatar || ''),
          game: String(w.game || 'wingo'),
          amount: +payout.toFixed(2),
          time: '',
          ts: Number(w.ts || Date.now())
        });
      }
    }

    for (const b of store.wingoBets || []) {
      const payout = Number(b?.winAmount || b?.payout || 0);
      if (b?.status === 'won' && payout > 0) {
        const uObj = lookupUser(b.userId);
        if (uObj?.isDemo) continue;
        const id = `wg_${b.id}`;
        byId.set(id, {
          id,
          displayName: maskPhoneForWinFeed(uObj || { phone: b.userPhone, uid: b.userId }),
          avatar: String(uObj?.avatar || ''),
          game: 'wingo',
          amount: +payout.toFixed(2),
          time: String(b.time || ''),
          ts: Number(b.createdAtMs || Date.now())
        });
      }
    }

    for (const b of store.lotteryBets || []) {
      const payout = Number(b?.winAmount || b?.payout || 0);
      if (b?.status === 'won' && payout > 0) {
        const uObj = lookupUser(b.userId);
        const id = `lt_${b.id}`;
        byId.set(id, {
          id,
          displayName: maskPhoneForWinFeed(uObj || { phone: b.userPhone, uid: b.userId }),
          avatar: String(uObj?.avatar || ''),
          game: String(b.game || 'ewi_wingo'),
          amount: +payout.toFixed(2),
          time: String(b.time || ''),
          ts: Number(b.createdAtMs || Date.now())
        });
      }
    }

    for (const b of store.sportsBets || []) {
      const payout = Number(b?.winAmount || 0);
      if (b?.status === 'won' && payout > 0) {
        const uObj = lookupUser(b.userId);
        const id = `sp_${b.id}`;
        byId.set(id, {
          id,
          displayName: maskPhoneForWinFeed(uObj || { phone: b.userPhone, uid: b.userId }),
          avatar: String(uObj?.avatar || ''),
          game: 'sports',
          amount: +payout.toFixed(2),
          time: String(b.time || ''),
          ts: Number(b.createdAtMs || Date.now())
        });
      }
    }

    for (const pool of Object.values(store.crashPools || {})) {
      for (const b of (pool as any)?.bets || []) {
        const payout = Number(b?.payoutAmount || 0);
        if (b?.status === 'cashed_out' && payout > 0) {
          const uObj = lookupUser(b.userId);
          const id = `cr_${b.id}`;
          byId.set(id, {
            id,
            displayName: maskPhoneForWinFeed(uObj || { uid: b.userId }),
            avatar: String(uObj?.avatar || ''),
            game: String((pool as any)?.game || 'aviator'),
            amount: +payout.toFixed(2),
            time: '',
            ts: Number((pool as any)?.updatedAt || Date.now())
          });
        }
      }
    }

    const sorted = Array.from(byId.values())
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 30);

    const jsonStr = JSON.stringify({ success: true, wins: sorted });
    const etag = `W/"rw-${now}-${jsonStr.length}"`;
    recentWinsJsonCache = { at: now, jsonStr, etag };
    res.setHeader('Cache-Control', 'public, max-age=4, stale-while-revalidate=8');
    res.setHeader('ETag', etag);
    res.setHeader('Content-Type', 'application/json');
    return res.send(jsonStr);
  });

  // Server-side Cloudflare Turnstile token verification
  app.post('/api/turnstile/verify', async (req, res) => {
    try {
      const token = String(req.body?.token || '').trim();
      if (!token) {
        return res.status(400).json({ success: false, message: 'Missing Turnstile verification token' });
      }
      const secretKey = (process.env.TURNSTILE_SECRET_KEY || '').trim();
      if (!secretKey) {
        if (token.startsWith('dw_guard_')) {
          return res.status(200).json({ success: true, mode: 'guard' });
        }
        return res.status(400).json({ success: false, message: 'Verification key not configured' });
      }
      const remoteIp = extractClientIp(req);

      const formData = new URLSearchParams();
      formData.append('secret', secretKey);
      formData.append('response', token);
      if (remoteIp && remoteIp !== 'Unknown' && !isPrivateOrLoopbackIp(remoteIp)) {
        formData.append('remoteip', remoteIp);
      }

      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      });

      const outcome: any = await verifyRes.json().catch(() => null);
      if (!verifyRes.ok || !outcome?.success) {
        return res.status(403).json({
          success: false,
          message: 'Cloudflare verification failed. Please retry.',
          errorCodes: Array.isArray(outcome?.['error-codes']) ? outcome['error-codes'] : []
        });
      }

      return res.status(200).json({
        success: true,
        hostname: outcome.hostname || undefined,
        challengeTs: outcome.challenge_ts || undefined
      });
    } catch (err: any) {
      console.error('Turnstile verify error:', err?.message || err);
      return res.status(502).json({
        success: false,
        message: 'Unable to reach Cloudflare verification service'
      });
    }
  });

  // Top-level Express error safeguard so malformed payloads never crash the process
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) return next();
    console.error('Express API error:', err?.message || err);
    if (!res.headersSent) {
      res.status(err?.status || 500).json({ success: false, message: 'Internal server error' });
    }
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // =================== VITE MIDDLEWARE / STATIC FILES ===================
  const hasDistIndex = fs.existsSync(path.join(__dirname, 'dist', 'index.html'));
  const isProdCommand =
    process.env.npm_lifecycle_event === 'start' ||
    (process.env.NODE_ENV === 'production' && process.env.npm_lifecycle_event !== 'dev');
  const isProduction = hasDistIndex && isProdCommand;

  if (isProduction) {
    app.use(
      express.static(path.join(__dirname, 'dist'), {
        maxAge: '1d',
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        }
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  } else {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    let vitePromise: Promise<any> | null = null;
    const ensureVite = () => {
      if (!vitePromise) {
        vitePromise = import('vite').then(({ createServer: createViteServer }) =>
          createViteServer({
            server: { middlewareMode: true, hmr: false, ws: false, watch: null },
            appType: 'spa'
          })
        );
      }
      return vitePromise;
    };
    app.use(async (req, res, next) => {
      try {
        const vite = await ensureVite();
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
    setImmediate(() => {
      ensureVite().catch((err) => console.error('Vite middleware warmup error:', err));
    });
  }

  const expiryTimer = setInterval(sweepExpiredRequests, 30000);
  expiryTimer.unref?.();

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Deshi Win Full-Stack Server active on http://0.0.0.0:${PORT}`);
    void hydrateStoreAndEnsureOwner();
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 66000;
  server.keepAliveTimeout = 65000;
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection caught cleanly:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});
process.on('SIGINT', () => {
  flushStoreSync(store);
  process.exit(0);
});
process.on('SIGTERM', () => {
  flushStoreSync(store);
  process.exit(0);
});
process.on('beforeExit', () => {
  flushStoreSync(store);
});

startServer().catch((err) => {
  console.error('Fatal Server Boot Error:', err);
});
