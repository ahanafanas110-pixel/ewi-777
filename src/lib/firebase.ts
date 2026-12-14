import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  collection,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  orderBy,
  disableNetwork,
  Unsubscribe
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AdminAccessLog,
  AdminSettings,
  CrashPoolState,
  DepositRequest,
  MarketPoolEntry,
  ReferralMember,
  SupportMessage,
  SupportTicket,
  Transaction,
  User,
  WinGoBet,
  WinGoMode,
  WinGoResult,
  WithdrawRequest,
  AppNotification,
  LudoRoom,
  LudoRoomMessage,
  LudoVoicePeer,
  LudoVoiceSignal,
  SportsBet,
  UsdtBindRequest,
  EwalletModifyRequest
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);

export async function connectGmailWithPopup(): Promise<{
  email: string;
  uid: string;
  domainBlocked?: boolean;
  message?: string;
}> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const email = String(cred.user?.email || '').trim().toLowerCase();
    if (!email || !email.endsWith('@gmail.com')) {
      return { email: '', uid: '', message: 'Please choose a valid @gmail.com Google account.' };
    }
    return { email, uid: cred.user.uid };
  } catch (err: any) {
    const code = String(err?.code || '');
    const msg = String(err?.message || '');
    if (
      code.includes('unauthorized-domain') ||
      code.includes('operation-not-supported') ||
      /unauthorized-domain/i.test(msg)
    ) {
      return {
        email: '',
        uid: '',
        domainBlocked: true,
        message: 'Enter your @gmail.com address below to verify instantly.'
      };
    }
    if (code.includes('popup-closed-by-user')) {
      return { email: '', uid: '', message: 'Google sign-in popup was closed. Enter your @gmail.com below to verify.' };
    }
    return {
      email: '',
      uid: '',
      domainBlocked: true,
      message: 'Enter your @gmail.com address below to complete verification.'
    };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export const FIREBASE_QUOTA_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

const QUOTA_COOLDOWN_KEY = 'ewi777_fb_quota_until';
const QUOTA_EVENT_NAME = 'ewi-firestore-quota-exceeded';
let quotaNetworkDisabled = false;
let quotaEventDispatched = false;

let firestoreQuotaCooldownUntil = (() => {
  try {
    const lsVal = Number(localStorage.getItem(QUOTA_COOLDOWN_KEY) || '0') || 0;
    const ssVal = Number(sessionStorage.getItem(QUOTA_COOLDOWN_KEY) || '0') || 0;
    return Math.max(lsVal, ssVal);
  } catch {
    return 0;
  }
})();

export function isFirestoreQuotaCooldownActive(): boolean {
  return Date.now() < firestoreQuotaCooldownUntil;
}

export function tripFirestoreQuotaCooldown(durationMs = 30 * 60 * 1000): void {
  firestoreQuotaCooldownUntil = Math.max(firestoreQuotaCooldownUntil, Date.now() + durationMs);
  try {
    localStorage.setItem(QUOTA_COOLDOWN_KEY, String(firestoreQuotaCooldownUntil));
  } catch {}
  try {
    sessionStorage.setItem(QUOTA_COOLDOWN_KEY, String(firestoreQuotaCooldownUntil));
  } catch {}
  if (!quotaNetworkDisabled) {
    quotaNetworkDisabled = true;
    void disableNetwork(db).catch(() => {});
  }
  if (typeof window !== 'undefined' && !quotaEventDispatched) {
    quotaEventDispatched = true;
    try {
      window.dispatchEvent(new CustomEvent(QUOTA_EVENT_NAME));
    } catch {}
  }
}

function isQuotaError(error: unknown): boolean {
  const code = String((error as any)?.code || '');
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'resource-exhausted' ||
    /quota\s*limit\s*exceeded|resource[-_ ]exhausted|daily\s*(?:read|write)\s*units|free\s*tier\s*database|maximum\s*backoff/i.test(msg)
  );
}

function isOfflineOrUnavailableError(error: unknown): boolean {
  const code = String((error as any)?.code || '');
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'unavailable' ||
    /the client is offline|could not reach cloud firestore|backend didn't respond|network[-_ ]error|failed to fetch/i.test(msg)
  );
}

function decodeFirestoreRestValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const arr = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return arr.map((item: any) => decodeFirestoreRestValue(item)).filter((item: any) => item !== undefined);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      const decoded = decodeFirestoreRestValue(v);
      if (decoded !== undefined) out[k] = decoded;
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreDocViaRest<T = Record<string, any>>(
  collectionName: string,
  docId: string
): Promise<{ ok: boolean; status: number; data: T | null }> {
  if (typeof fetch === 'undefined' || !firebaseConfig.projectId || !firebaseConfig.firestoreDatabaseId) {
    return { ok: false, status: 0, data: null };
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents/${encodeURIComponent(
    collectionName
  )}/${encodeURIComponent(docId)}?key=${encodeURIComponent(firebaseConfig.apiKey || '')}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 6500) : null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {})
    });
    if (res.status === 429) {
      tripFirestoreQuotaCooldown();
      return { ok: true, status: 429, data: null };
    }
    if (res.status === 404) {
      return { ok: true, status: 404, data: null };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const json = (await res.json()) as { fields?: Record<string, any> };
    const fields = json?.fields || {};
    const parsed: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      const decoded = decodeFirestoreRestValue(v);
      if (decoded !== undefined) parsed[k] = decoded;
    }
    return { ok: true, status: 200, data: parsed as T };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function testFirestoreConnection(): Promise<void> {
  if (isFirestoreQuotaCooldownActive()) {
    if (!quotaNetworkDisabled) {
      quotaNetworkDisabled = true;
      void disableNetwork(db).catch(() => {});
    }
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isQuotaError(error)) {
      tripFirestoreQuotaCooldown();
      return;
    }
    if (isOfflineOrUnavailableError(error)) {
      const restProbe = await fetchFirestoreDocViaRest('test', 'connection');
      if (restProbe.ok) {
        return;
      }
      if (restProbe.status >= 400 && restProbe.status < 500) {
        console.error('Please check your Firebase configuration.');
      }
    }
  }
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  if (isQuotaError(error)) {
    tripFirestoreQuotaCooldown();
  }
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
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function logFirestoreNonFatal(error: unknown, operationType: OperationType, path: string | null) {
  if (isQuotaError(error)) {
    tripFirestoreQuotaCooldown();
    return;
  }
  if (isOfflineOrUnavailableError(error)) {
    return;
  }
  try {
    handleFirestoreError(error, operationType, path);
  } catch {
    // Error structured & logged cleanly without crashing client render loop
  }
}

function sanitizeFirestoreId(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

// ================= BOUND WALLETS =================
export interface BoundWalletRecord {
  number: string;
  type: 'bKash' | 'Nagad' | 'Rocket' | 'Upay';
  accountName?: string;
  userId: string;
  userPhone?: string;
  createdAt: string;
}

export async function checkBoundWalletInFirebase(cleanNum: string): Promise<BoundWalletRecord | null> {
  if (isFirestoreQuotaCooldownActive()) return null;
  const path = `boundWallets/${cleanNum}`;
  try {
    const snap = await getDoc(doc(db, 'boundWallets', cleanNum));
    if (snap.exists()) {
      return snap.data() as BoundWalletRecord;
    }
    return null;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.GET, path);
    return null;
  }
}

export async function saveBoundWalletInFirebase(record: BoundWalletRecord): Promise<void> {
  if (isFirestoreQuotaCooldownActive()) return;
  const path = `boundWallets/${record.number}`;
  try {
    await setDoc(doc(db, 'boundWallets', record.number), {
      number: record.number,
      type: record.type,
      ...(record.accountName ? { accountName: record.accountName } : {}),
      userId: record.userId,
      ...(record.userPhone ? { userPhone: record.userPhone } : {}),
      createdAt: record.createdAt
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBoundWalletInFirebase(cleanNum: string): Promise<void> {
  if (isFirestoreQuotaCooldownActive()) return;
  const clean = String(cleanNum || '').replace(/\D/g, '');
  if (!clean) return;
  const path = `boundWallets/${clean}`;
  try {
    await deleteDoc(doc(db, 'boundWallets', clean));
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.DELETE, path);
  }
}

// ================= APP SETTINGS (Admin Controlled) =================
let appSettingsDocKnownExists = false;
const lastSyncedSettingsFieldMap = new Map<string, string>();

function recordSyncedAppSettings(raw: Record<string, any>) {
  appSettingsDocKnownExists = true;
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'updatedAt') continue;
    try {
      lastSyncedSettingsFieldMap.set(k, JSON.stringify(v));
    } catch {}
  }
}

export function subscribeAppSettingsInFirebase(
  onUpdate: (settings: Partial<AdminSettings>) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'appConfig/settings';
  return onSnapshot(
    doc(db, 'appConfig', 'settings'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<AdminSettings>;
        recordSyncedAppSettings(data as Record<string, any>);
        onUpdate(data);
      }
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.GET, path);
    }
  );
}

export async function saveAppSettingsToFirebase(settings: AdminSettings): Promise<boolean> {
  if (isFirestoreQuotaCooldownActive()) return false;
  const path = 'appConfig/settings';
  try {
    const safeBanners = Array.isArray(settings.banners)
      ? settings.banners.slice(0, 10).map((b) => {
          const rawUrl = String(b.url || '').slice(0, 320000);
          let normalizedUrl = rawUrl;
          if (rawUrl.includes('image_06ccef65') || rawUrl.includes('welcome-200-banner')) {
            normalizedUrl = '/assets/brand/deshi-banner-2.jpg';
          } else if (rawUrl.includes('image_d2e764e7')) {
            normalizedUrl = '/assets/brand/deshi-banner-3.jpg';
          } else if (rawUrl.includes('image_8c5384f7') || rawUrl.includes('image_3c433c14') || rawUrl.includes('image_046bb074')) {
            normalizedUrl = '/assets/brand/deshi-banner-1.jpg';
          }
          return {
            ...b,
            title: String(b.title || '')
              .replace(/Hney Win|EWI 777|EWI777/gi, 'Deshi Win')
              .replace(/\bHney\b/gi, 'Deshi'),
            url: normalizedUrl
          };
        })
      : [];
    const { adminPhone: _omitPhone, adminPassword: _omitPass, ...publicSafeSettings } = settings;
    const rawAppName = String(settings.appName || 'Deshi Win');
    const cleanAppName = /^(hney win|ewi\s*777)$/i.test(rawAppName.trim()) ? 'Deshi Win' : rawAppName;
    const payload = stripUndefinedDeep({
      ...publicSafeSettings,
      appName: cleanAppName.slice(0, 120),
      appLogoUrl: String(settings.appLogoUrl || '').slice(0, 320000),
      marqueeText: String(settings.marqueeText || '').slice(0, 2000),
      popupTitle: String(settings.popupTitle || '').slice(0, 200),
      popupMessage: String(settings.popupMessage || '').slice(0, 4000),
      popupImageUrl: String(settings.popupImageUrl || '').slice(0, 320000),
      banners: safeBanners
    }) as Record<string, any>;

    if (appSettingsDocKnownExists && lastSyncedSettingsFieldMap.size > 0) {
      const changedPatch: Record<string, any> = {};
      for (const [k, v] of Object.entries(payload)) {
        if (k === 'updatedAt') continue;
        let serialized = '';
        try {
          serialized = JSON.stringify(v);
        } catch {
          changedPatch[k] = v;
          continue;
        }
        if (lastSyncedSettingsFieldMap.get(k) !== serialized) {
          changedPatch[k] = v;
        }
      }
      if (Object.keys(changedPatch).length === 0) {
        return true;
      }
      changedPatch.updatedAt = Date.now();
      try {
        await updateDoc(doc(db, 'appConfig', 'settings'), changedPatch);
        recordSyncedAppSettings(changedPatch);
        return true;
      } catch (err: any) {
        if (String(err?.code || '') !== 'not-found') {
          throw err;
        }
      }
    }

    const fullPayload = { ...payload, updatedAt: Date.now() };
    await setDoc(doc(db, 'appConfig', 'settings'), fullPayload, { merge: true });
    recordSyncedAppSettings(fullPayload);
    return true;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
    return false;
  }
}

export async function getAppSettingsFromFirebase(): Promise<Partial<AdminSettings> | null> {
  if (isFirestoreQuotaCooldownActive()) return null;
  const path = 'appConfig/settings';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'settings'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<AdminSettings>;
    recordSyncedAppSettings(data as Record<string, any>);
    return data;
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      const rest = await fetchFirestoreDocViaRest<Partial<AdminSettings>>('appConfig', 'settings');
      if (rest.ok && rest.data) {
        recordSyncedAppSettings(rest.data as Record<string, any>);
        return rest.data;
      }
      return null;
    }
    logFirestoreNonFatal(error, OperationType.GET, path);
    return null;
  }
}

// ================= USERS =================
const knownUserSerializedFields = new Map<string, Map<string, string>>();
const pendingUserFlushTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingUserPatches = new Map<string, Record<string, any>>();
const pendingUserResolvers = new Map<string, Array<() => void>>();

function recordUserSnapshotFields(userId: string, obj: Record<string, any>) {
  let fieldMap = knownUserSerializedFields.get(userId);
  if (!fieldMap) {
    fieldMap = new Map<string, string>();
    knownUserSerializedFields.set(userId, fieldMap);
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'updatedAt') continue;
    try {
      fieldMap.set(k, JSON.stringify(v));
    } catch {}
  }
}

function buildNormalizedUserPayload(user: User, id: string): Record<string, any> {
  return stripUndefinedDeep({
    ...user,
    id,
    balance: Math.max(0, Number(user.balance) || 0),
    lockedBalance: Math.max(0, Number(user.lockedBalance) || 0),
    avatar: String(user.avatar || '').slice(0, 320000),
    nickname: String(user.nickname || 'Player').slice(0, 80)
  }) as Record<string, any>;
}

async function flushPendingUserWrite(id: string): Promise<void> {
  pendingUserFlushTimers.delete(id);
  const patch = pendingUserPatches.get(id);
  pendingUserPatches.delete(id);
  const resolvers = pendingUserResolvers.get(id) || [];
  pendingUserResolvers.delete(id);

  const finish = () => resolvers.forEach((r) => r());
  if (!patch || Object.keys(patch).length === 0 || isFirestoreQuotaCooldownActive()) {
    finish();
    return;
  }

  const path = `users/${id}`;
  try {
    const hasBaseline = knownUserSerializedFields.has(id);
    if (hasBaseline) {
      try {
        await updateDoc(doc(db, 'users', id), patch);
        recordUserSnapshotFields(id, patch);
        finish();
        return;
      } catch (err: any) {
        if (String(err?.code || '') !== 'not-found') {
          throw err;
        }
      }
    }
    await setDoc(doc(db, 'users', id), { id, balance: 0, ...patch }, { merge: true });
    recordUserSnapshotFields(id, patch);
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  } finally {
    finish();
  }
}

function queueCoalescedUserPatch(id: string, patch: Record<string, any>, delayMs = 850): Promise<void> {
  const existing = pendingUserPatches.get(id) || {};
  const merged = { ...existing, ...patch };
  pendingUserPatches.set(id, merged);

  return new Promise((resolve) => {
    const list = pendingUserResolvers.get(id) || [];
    list.push(resolve);
    pendingUserResolvers.set(id, list);

    const oldTimer = pendingUserFlushTimers.get(id);
    if (oldTimer) clearTimeout(oldTimer);
    const timer = setTimeout(() => {
      void flushPendingUserWrite(id);
    }, delayMs);
    pendingUserFlushTimers.set(id, timer);
  });
}

export function subscribeUsersInFirebase(onUpdate: (users: User[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'users';
  const q = query(collection(db, 'users'), limit(600));
  return onSnapshot(
    q,
    (snap) => {
      const list: User[] = [];
      snap.forEach((d) => {
        const data = d.data() as User;
        if (data && data.id) {
          const normalized = {
            ...data,
            balance: Math.max(0, Number(data.balance) || 0),
            lockedBalance: Math.max(0, Number(data.lockedBalance) || 0)
          };
          recordUserSnapshotFields(sanitizeFirestoreId(normalized.id), normalized as Record<string, any>);
          list.push(normalized);
        }
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSingleUserInFirebase(
  userId: string,
  onUpdate: (user: User | null) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const id = sanitizeFirestoreId(userId);
  if (!id) return () => {};
  const path = `users/${id}`;
  return onSnapshot(
    doc(db, 'users', id),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as User;
      if (data && data.id) {
        const normalized = {
          ...data,
          balance: Math.max(0, Number(data.balance) || 0),
          lockedBalance: Math.max(0, Number(data.lockedBalance) || 0)
        };
        recordUserSnapshotFields(id, normalized as Record<string, any>);
        onUpdate(normalized);
      }
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.GET, path);
    }
  );
}

export async function saveUserToFirebase(user: User): Promise<void> {
  if (!user?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(user.id);
  const path = `users/${id}`;
  try {
    const payload = buildNormalizedUserPayload(user, id);
    const baseline = knownUserSerializedFields.get(id);
    if (baseline && baseline.size > 0) {
      const changedPatch: Record<string, any> = {};
      for (const [k, v] of Object.entries(payload)) {
        if (k === 'updatedAt') continue;
        let serialized = '';
        try {
          serialized = JSON.stringify(v);
        } catch {
          changedPatch[k] = v;
          continue;
        }
        if (baseline.get(k) !== serialized) {
          changedPatch[k] = v;
        }
      }
      if (Object.keys(changedPatch).length === 0) {
        return;
      }
      if (payload.updatedAt !== undefined) {
        changedPatch.updatedAt = payload.updatedAt;
      }
      await queueCoalescedUserPatch(id, changedPatch);
      return;
    }

    await setDoc(doc(db, 'users', id), payload, { merge: true });
    recordUserSnapshotFields(id, payload);
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export async function updateUserInFirebase(
  userId: string,
  patch: Partial<User>,
  fallbackUser?: User
): Promise<void> {
  if (!userId || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(userId);
  const path = `users/${id}`;
  try {
    const cleanPatch = stripUndefinedDeep({
      ...patch,
      ...(patch.balance !== undefined ? { balance: Math.max(0, Number(patch.balance) || 0) } : {}),
      ...(patch.lockedBalance !== undefined
        ? { lockedBalance: Math.max(0, Number(patch.lockedBalance) || 0) }
        : {}),
      ...(patch.avatar !== undefined ? { avatar: String(patch.avatar || '').slice(0, 320000) } : {}),
      ...(patch.nickname !== undefined ? { nickname: String(patch.nickname || 'Player').slice(0, 80) } : {})
    }) as Record<string, any>;

    const baseline = knownUserSerializedFields.get(id);
    if (baseline && baseline.size > 0) {
      const changedKeys = Object.keys(cleanPatch).filter((k) => {
        if (k === 'updatedAt') return false;
        try {
          return baseline.get(k) !== JSON.stringify(cleanPatch[k]);
        } catch {
          return true;
        }
      });
      if (changedKeys.length === 0) return;
    }

    try {
      await updateDoc(doc(db, 'users', id), cleanPatch);
      recordUserSnapshotFields(id, cleanPatch);
    } catch (err: any) {
      if (String(err?.code || '') === 'not-found') {
        const merged = fallbackUser
          ? buildNormalizedUserPayload({ ...fallbackUser, ...cleanPatch, id } as User, id)
          : { id, balance: 0, ...cleanPatch };
        await setDoc(doc(db, 'users', id), merged, { merge: true });
        recordUserSnapshotFields(id, merged);
      } else {
        throw err;
      }
    }
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserFromFirebase(userId: string): Promise<void> {
  if (!userId || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(userId);
  const path = `users/${id}`;
  try {
    await deleteDoc(doc(db, 'users', id));
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.DELETE, path);
  }
}

export async function fetchAllUsersFromFirebase(): Promise<User[]> {
  if (isFirestoreQuotaCooldownActive()) return [];
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(600));
    const snap = await getDocs(q);
    const list: User[] = [];
    snap.forEach((d) => {
      const data = d.data() as User;
      if (data && data.id) {
        list.push({
          ...data,
          balance: Math.max(0, Number(data.balance) || 0),
          lockedBalance: Math.max(0, Number(data.lockedBalance) || 0)
        });
      }
    });
    return list;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.LIST, path);
    return [];
  }
}

export async function findUserByInviteCodeInFirebase(rawCode: string): Promise<User | null> {
  if (isFirestoreQuotaCooldownActive()) return null;
  const raw = String(rawCode || '').trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const lower = raw.toLowerCase();
  const candidates = Array.from(new Set([raw, upper, lower].filter(Boolean)));
  try {
    for (const val of candidates) {
      const q1 = query(collection(db, 'users'), where('inviteCode', '==', val), limit(1));
      const snap1 = await getDocs(q1);
      if (!snap1.empty) {
        const d = snap1.docs[0].data() as User;
        if (d?.id) return d;
      }
    }
    for (const val of candidates) {
      const q2 = query(collection(db, 'users'), where('uid', '==', val), limit(1));
      const snap2 = await getDocs(q2);
      if (!snap2.empty) {
        const d = snap2.docs[0].data() as User;
        if (d?.id) return d;
      }
    }
    return null;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.LIST, `users?inviteCode=${upper}`);
    return null;
  }
}

export async function findUserByUidInFirebase(rawUid: string): Promise<User | null> {
  if (isFirestoreQuotaCooldownActive()) return null;
  const cleanUid = String(rawUid || '').trim();
  if (!cleanUid) return null;
  try {
    const q1 = query(collection(db, 'users'), where('uid', '==', cleanUid), limit(1));
    const snap1 = await getDocs(q1);
    if (!snap1.empty) {
      const d = snap1.docs[0].data() as User;
      if (d?.id || d?.uid) return d;
    }
    const docSnap = await getDoc(doc(db, 'users', sanitizeFirestoreId(cleanUid)));
    if (docSnap.exists()) {
      const d = docSnap.data() as User;
      if (d?.id || d?.uid) return d;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchTopBalanceUsersFromFirebase(maxCount = 20): Promise<User[]> {
  if (isFirestoreQuotaCooldownActive()) return [];
  const safeLimit = Math.max(1, Math.min(50, Number(maxCount) || 20));
  const path = `users?orderBy=balance&limit=${safeLimit}`;
  try {
    const q = query(collection(db, 'users'), orderBy('balance', 'desc'), limit(safeLimit));
    const snap = await getDocs(q);
    const list: User[] = [];
    snap.forEach((d) => {
      const data = d.data() as User;
      if (data && data.id && !data.isBanned) {
        list.push({
          ...data,
          balance: Math.max(0, Number(data.balance) || 0),
          lockedBalance: Math.max(0, Number(data.lockedBalance) || 0)
        });
      }
    });
    return list;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.LIST, path);
    return [];
  }
}

// ================= DEPOSITS =================
export function subscribeDepositsInFirebase(onUpdate: (deposits: DepositRequest[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'deposits';
  const q = query(collection(db, 'deposits'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const list: DepositRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as DepositRequest;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)) || (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserDepositsInFirebase(
  userId: string,
  onUpdate: (deposits: DepositRequest[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `deposits?userId=${uid}`;
  const q = query(collection(db, 'deposits'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: DepositRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as DepositRequest;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)) || (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveDepositToFirebase(dep: DepositRequest): Promise<void> {
  if (!dep?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(dep.id);
  const path = `deposits/${id}`;
  try {
    const payload = stripUndefinedDeep({
      ...dep,
      id,
      amount: Math.max(1, Number(dep.amount) || 1)
    });
    await setDoc(doc(db, 'deposits', id), payload, { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export async function updateDepositInFirebase(
  depositId: string,
  patch: Partial<DepositRequest>,
  fallbackDep?: DepositRequest
): Promise<void> {
  if (!depositId || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(depositId);
  const path = `deposits/${id}`;
  try {
    if (fallbackDep) {
      await setDoc(
        doc(db, 'deposits', id),
        stripUndefinedDeep({ ...fallbackDep, ...patch, id }),
        { merge: true }
      );
    } else {
      await updateDoc(doc(db, 'deposits', id), stripUndefinedDeep(patch));
    }
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.UPDATE, path);
  }
}

// ================= WITHDRAWS =================
export function subscribeWithdrawsInFirebase(onUpdate: (withdraws: WithdrawRequest[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'withdraws';
  const q = query(collection(db, 'withdraws'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const list: WithdrawRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as WithdrawRequest;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)) || (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserWithdrawsInFirebase(
  userId: string,
  onUpdate: (withdraws: WithdrawRequest[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `withdraws?userId=${uid}`;
  const q = query(collection(db, 'withdraws'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: WithdrawRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as WithdrawRequest;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)) || (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveWithdrawToFirebase(wd: WithdrawRequest): Promise<void> {
  if (!wd?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(wd.id);
  const path = `withdraws/${id}`;
  try {
    const payload = stripUndefinedDeep({
      ...wd,
      id,
      amount: Math.max(1, Number(wd.amount) || 1)
    });
    await setDoc(doc(db, 'withdraws', id), payload, { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export async function updateWithdrawInFirebase(
  withdrawId: string,
  patch: Partial<WithdrawRequest>,
  fallbackWd?: WithdrawRequest
): Promise<void> {
  if (!withdrawId || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(withdrawId);
  const path = `withdraws/${id}`;
  try {
    if (fallbackWd) {
      await setDoc(
        doc(db, 'withdraws', id),
        stripUndefinedDeep({ ...fallbackWd, ...patch, id }),
        { merge: true }
      );
    } else {
      await updateDoc(doc(db, 'withdraws', id), stripUndefinedDeep(patch));
    }
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.UPDATE, path);
  }
}

// ================= SUPPORT MESSAGES =================
export function subscribeSupportMessagesInFirebase(
  onUpdate: (messages: SupportMessage[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'supportMessages';
  const q = query(collection(db, 'supportMessages'), orderBy('timestamp', 'desc'), limit(400));
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportMessage[] = [];
      snap.forEach((d) => {
        const data = d.data() as SupportMessage;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(a.timestamp || 0) - Number(b.timestamp || 0)));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserSupportMessagesInFirebase(
  userId: string,
  onUpdate: (messages: SupportMessage[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `supportMessages?userId=${uid}`;
  const q = query(collection(db, 'supportMessages'), where('userId', '==', uid), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportMessage[] = [];
      snap.forEach((d) => {
        const data = d.data() as SupportMessage;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(a.timestamp || 0) - Number(b.timestamp || 0)));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveSupportMessageToFirebase(msg: SupportMessage): Promise<void> {
  if (!msg?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(msg.id);
  const path = `supportMessages/${id}`;
  try {
    const ref = doc(db, 'supportMessages', id);

    const cleanChannel =
      msg.channel === 'agent_line'
        ? 'agent_line'
        : msg.channel === 'mentor_chat'
        ? 'mentor_chat'
        : 'support';
    const cleanRole =
      msg.repliedByRole === 'mentor' || msg.repliedByRole === 'admin'
        ? msg.repliedByRole
        : undefined;

    const payload = stripUndefinedDeep({
      id,
      userId: String(msg.userId || 'guest').slice(0, 128),
      ...(msg.userUid ? { userUid: String(msg.userUid).slice(0, 128) } : {}),
      ...(msg.userNickname ? { userNickname: String(msg.userNickname).slice(0, 80) } : {}),
      ...(msg.userPhone ? { userPhone: String(msg.userPhone).slice(0, 64) } : {}),
      sender: msg.sender === 'admin' ? 'admin' : 'user',
      channel: cleanChannel,
      ...(msg.category ? { category: String(msg.category).slice(0, 48) } : {}),
      ...(cleanRole ? { repliedByRole: cleanRole } : {}),
      ...(msg.repliedByName ? { repliedByName: String(msg.repliedByName).slice(0, 80) } : {}),
      text: String(msg.text || '').slice(0, 4000),
      ...(msg.imageUrl ? { imageUrl: String(msg.imageUrl).slice(0, 320000) } : {}),
      ...(msg.time ? { time: String(msg.time).slice(0, 32) } : {}),
      timestamp: Number(msg.timestamp) || Date.now()
    });
    await setDoc(ref, payload);
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.CREATE, path);
  }
}

// ================= SUPPORT TICKETS (WITH USER UID) =================
export function subscribeSupportTicketsInFirebase(
  onUpdate: (tickets: SupportTicket[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'supportTickets';
  const q = query(collection(db, 'supportTickets'), orderBy('createdAtMs', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportTicket[] = [];
      snap.forEach((d) => {
        const data = d.data() as SupportTicket;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserSupportTicketsInFirebase(
  userId: string,
  onUpdate: (tickets: SupportTicket[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `supportTickets?userId=${uid}`;
  const q = query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportTicket[] = [];
      snap.forEach((d) => {
        const data = d.data() as SupportTicket;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveSupportTicketToFirebase(ticket: SupportTicket): Promise<void> {
  if (!ticket?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(ticket.id);
  const path = `supportTickets/${id}`;
  try {
    await setDoc(
      doc(db, 'supportTickets', id),
      stripUndefinedDeep({
        ...ticket,
        id,
        ...(ticket.receiptImage ? { receiptImage: String(ticket.receiptImage).slice(0, 340000) } : {}),
        message: String(ticket.message || '').slice(0, 4000)
      }),
      { merge: true }
    );
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export async function updateSupportTicketInFirebase(
  ticketId: string,
  patch: Partial<SupportTicket>
): Promise<void> {
  if (!ticketId || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(ticketId);
  const path = `supportTickets/${id}`;
  try {
    await updateDoc(doc(db, 'supportTickets', id), stripUndefinedDeep(patch));
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.UPDATE, path);
  }
}

// ================= PASSWORD RECOVERY TICKETS =================
export interface PasswordRecoveryTicket {
  id: string;
  phone: string;
  userId?: string;
  note?: string;
  matchedPassword?: string;
  status: 'pending' | 'resolved';
  tempPassword?: string;
  time: string;
}

export function subscribePasswordRequestsInFirebase(
  onUpdate: (tickets: PasswordRecoveryTicket[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'passwordRequests';
  const q = query(collection(db, 'passwordRequests'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: PasswordRecoveryTicket[] = [];
      snap.forEach((d) => {
        const data = d.data() as PasswordRecoveryTicket;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function savePasswordRequestToFirebase(ticket: PasswordRecoveryTicket): Promise<void> {
  if (!ticket?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(ticket.id);
  const path = `passwordRequests/${id}`;
  try {
    await setDoc(doc(db, 'passwordRequests', id), stripUndefinedDeep({ ...ticket, id }), { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= WINGO BETS POOL =================
export function subscribeWingoBetsInFirebase(onUpdate: (bets: WinGoBet[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'wingoBets';
  const q = query(collection(db, 'wingoBets'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list: WinGoBet[] = [];
      snap.forEach((d) => {
        const data = d.data() as WinGoBet;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserWingoBetsInFirebase(
  userId: string,
  onUpdate: (bets: WinGoBet[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `wingoBets?userId=${uid}`;
  const q = query(collection(db, 'wingoBets'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: WinGoBet[] = [];
      snap.forEach((d) => {
        const data = d.data() as WinGoBet;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveWingoBetToFirebase(bet: WinGoBet): Promise<void> {
  if (!bet?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(bet.id);
  const path = `wingoBets/${id}`;
  try {
    await setDoc(doc(db, 'wingoBets', id), stripUndefinedDeep({ ...bet, id }), { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= TRANSACTIONS & NOTIFICATIONS =================
export function subscribeTransactionsInFirebase(onUpdate: (txs: Transaction[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'transactions';
  const q = query(collection(db, 'transactions'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const list: Transaction[] = [];
      snap.forEach((d) => {
        const data = d.data() as Transaction;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserTransactionsInFirebase(
  userId: string,
  onUpdate: (txs: Transaction[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `transactions?userId=${uid}`;
  const q = query(collection(db, 'transactions'), where('userId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: Transaction[] = [];
      snap.forEach((d) => {
        const data = d.data() as Transaction;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

const writtenTransactionIds = new Set<string>();

export async function saveTransactionToFirebase(tx: Transaction): Promise<void> {
  if (!tx?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(tx.id);
  if (writtenTransactionIds.has(id)) return;
  const path = `transactions/${id}`;
  try {
    const ref = doc(db, 'transactions', id);
    await setDoc(ref, stripUndefinedDeep({ ...tx, id }));
    writtenTransactionIds.add(id);
    if (writtenTransactionIds.size > 500) {
      const first = writtenTransactionIds.values().next().value;
      if (first) writtenTransactionIds.delete(first);
    }
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.CREATE, path);
  }
}

export function subscribeNotificationsInFirebase(onUpdate: (notifs: AppNotification[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'notifications';
  const q = query(collection(db, 'notifications'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: AppNotification[] = [];
      snap.forEach((d) => {
        const data = d.data() as AppNotification;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserNotificationsInFirebase(
  userId: string,
  onUpdate: (notifs: AppNotification[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `notifications?userId=${uid}`;
  const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list: AppNotification[] = [];
      snap.forEach((d) => {
        const data = d.data() as AppNotification;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (b.id > a.id ? 1 : -1));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveNotificationToFirebase(notif: AppNotification): Promise<void> {
  if (!notif?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(notif.id);
  const path = `notifications/${id}`;
  try {
    await setDoc(
      doc(db, 'notifications', id),
      stripUndefinedDeep({
        ...notif,
        id,
        title: String(notif.title || '').slice(0, 300),
        message: String(notif.message || '').slice(0, 3000)
      }),
      { merge: true }
    );
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= ADMIN ACCESS & IP LOGS =================
export function subscribeAdminAccessLogsInFirebase(
  onUpdate: (logs: AdminAccessLog[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'adminAccessLogs';
  const q = query(collection(db, 'adminAccessLogs'), orderBy('enteredAtMs', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: AdminAccessLog[] = [];
      snap.forEach((d) => {
        const data = d.data() as AdminAccessLog;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.enteredAtMs) || 0) - (Number(a.enteredAtMs) || 0));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

const lastAdminLogWrittenSig = new Map<string, { sig: string; at: number }>();

export async function saveAdminAccessLogToFirebase(entry: AdminAccessLog): Promise<void> {
  if (!entry?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(entry.id);
  const action = entry.action || 'visit';
  const sig = `${action}:${entry.phoneAttempt || ''}:${entry.ip || ''}`;
  const prev = lastAdminLogWrittenSig.get(id);
  const now = Date.now();
  // Deduplicate rapid heartbeat rewrites on the same session entry
  if (prev && prev.sig === sig && now - prev.at < 90_000) {
    return;
  }
  const path = `adminAccessLogs/${id}`;
  try {
    await setDoc(
      doc(db, 'adminAccessLogs', id),
      stripUndefinedDeep({
        id,
        ...(entry.sessionId ? { sessionId: String(entry.sessionId).slice(0, 80) } : {}),
        ip: String(entry.ip || 'Unknown').slice(0, 80),
        enteredAt: String(entry.enteredAt || new Date().toLocaleString('en-GB')).slice(0, 80),
        enteredAtMs: Number(entry.enteredAtMs) || Date.now(),
        ...(entry.lastSeenAtMs !== undefined ? { lastSeenAtMs: Number(entry.lastSeenAtMs) || Date.now() } : {}),
        ...(entry.staySeconds !== undefined ? { staySeconds: Math.max(0, Math.round(Number(entry.staySeconds) || 0)) } : {}),
        action,
        ...(entry.phoneAttempt ? { phoneAttempt: String(entry.phoneAttempt).slice(0, 64) } : {}),
        ...(entry.userAgent ? { userAgent: String(entry.userAgent).slice(0, 240) } : {}),
        route: String(entry.route || '/admin-ewi777-panel-009').slice(0, 120)
      }),
      { merge: true }
    );
    lastAdminLogWrittenSig.set(id, { sig, at: now });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= CROSS-DEVICE MARKET BET POOLS =================
export function subscribeMarketPoolsInFirebase(
  onUpdate: (pools: Record<string, MarketPoolEntry>) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'marketPools';
  const q = query(collection(db, 'marketPools'), orderBy('updatedAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, MarketPoolEntry> = {};
      snap.forEach((d) => {
        const data = d.data() as MarketPoolEntry;
        if (data && data.poolId) map[data.poolId] = data;
      });
      onUpdate(map);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

const lastMarketPoolSig = new Map<string, string>();

export async function saveMarketPoolInFirebase(pool: MarketPoolEntry): Promise<void> {
  if (!pool?.poolId || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(pool.poolId);
  const { updatedAt: _u, ...rest } = pool;
  let sig = '';
  try {
    sig = JSON.stringify(rest);
  } catch {}
  if (sig && lastMarketPoolSig.get(id) === sig) return;
  const path = `marketPools/${id}`;
  try {
    await setDoc(
      doc(db, 'marketPools', id),
      stripUndefinedDeep({ ...pool, poolId: id }),
      { merge: true }
    );
    if (sig) lastMarketPoolSig.set(id, sig);
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= REFERRALS (Cross-Device Team Sync) =================
export function subscribeReferralsInFirebase(
  onUpdate: (referrals: ReferralMember[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'referrals';
  const q = query(collection(db, 'referrals'), limit(600));
  return onSnapshot(
    q,
    (snap) => {
      const list: ReferralMember[] = [];
      snap.forEach((d) => {
        const data = d.data() as ReferralMember;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserReferralsInFirebase(
  inviteCode: string,
  onUpdate: (referrals: ReferralMember[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const code = String(inviteCode || '').trim();
  if (!code) return () => {};
  const path = `referrals?referrerCode=${code}`;
  const q = query(collection(db, 'referrals'), where('referrerCode', '==', code), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const list: ReferralMember[] = [];
      snap.forEach((d) => {
        const data = d.data() as ReferralMember;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveReferralToFirebase(refMember: ReferralMember): Promise<void> {
  if (!refMember?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(refMember.id);
  const path = `referrals/${id}`;
  try {
    await setDoc(
      doc(db, 'referrals', id),
      stripUndefinedDeep({ ...refMember, id }),
      { merge: true }
    );
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= SHARED CRASH POOL STATE (AVIATOR & LUCKY JET) =================
export function subscribeCrashStateInFirebase(
  game: 'aviator' | 'luckyjet',
  onUpdate: (state: CrashPoolState) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = `crashState/${game}`;
  return onSnapshot(
    doc(db, 'crashState', game),
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as CrashPoolState);
      }
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.GET, path);
    }
  );
}

const lastCrashStateSig: Partial<Record<'aviator' | 'luckyjet', string>> = {};
const pendingCrashStateByGame: Partial<Record<'aviator' | 'luckyjet', CrashPoolState>> = {};
const crashStateFlushTimers: Partial<Record<'aviator' | 'luckyjet', ReturnType<typeof setTimeout>>> = {};

export async function saveCrashStateToFirebase(state: CrashPoolState): Promise<void> {
  if (!state?.game || isFirestoreQuotaCooldownActive()) return;
  if (state.game !== 'aviator' && state.game !== 'luckyjet') return;
  const gameId = state.game;
  const trimmedBets = Array.isArray(state.bets) ? state.bets.slice(-25) : [];
  const nextState: CrashPoolState = {
    ...state,
    game: gameId,
    bets: trimmedBets
  };
  pendingCrashStateByGame[gameId] = nextState;

  if (crashStateFlushTimers[gameId]) {
    clearTimeout(crashStateFlushTimers[gameId]);
  }
  crashStateFlushTimers[gameId] = setTimeout(async () => {
    delete crashStateFlushTimers[gameId];
    const latest = pendingCrashStateByGame[gameId];
    delete pendingCrashStateByGame[gameId];
    if (!latest || isFirestoreQuotaCooldownActive()) return;

    const { updatedAt: _u, ...sigBody } = latest;
    let sig = '';
    try {
      sig = JSON.stringify(sigBody);
    } catch {}
    if (sig && lastCrashStateSig[gameId] === sig) return;

    const path = `crashState/${gameId}`;
    try {
      await setDoc(
        doc(db, 'crashState', gameId),
        stripUndefinedDeep(latest),
        { merge: true }
      );
      if (sig) lastCrashStateSig[gameId] = sig;
    } catch (error) {
      logFirestoreNonFatal(error, OperationType.WRITE, path);
    }
  }, 420);
}

// ================= REAL-TIME PRIVATE LUDO ROOMS =================
export function subscribeLudoRoomsInFirebase(onUpdate: (rooms: LudoRoom[]) => void): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'ludoRooms';
  const q = query(collection(db, 'ludoRooms'), orderBy('updatedAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: LudoRoom[] = [];
      snap.forEach((d) => {
        const data = d.data() as LudoRoom;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeLudoRoomByIdInFirebase(
  roomId: string,
  onUpdate: (room: LudoRoom | null) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const cleanId = sanitizeFirestoreId(roomId);
  const path = `ludoRooms/${cleanId}`;
  return onSnapshot(
    doc(db, 'ludoRooms', cleanId),
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as LudoRoom) : null);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.GET, path);
    }
  );
}

export async function saveLudoRoomToFirebase(room: LudoRoom): Promise<void> {
  if (!room?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(room.id);
  const path = `ludoRooms/${id}`;
  try {
    await setDoc(doc(db, 'ludoRooms', id), stripUndefinedDeep({ ...room, id }), { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export async function getLudoRoomByIdFromFirebase(roomId: string): Promise<LudoRoom | null> {
  if (isFirestoreQuotaCooldownActive()) return null;
  const id = sanitizeFirestoreId(roomId);
  if (!id) return null;
  const path = `ludoRooms/${id}`;
  try {
    const snap = await getDoc(doc(db, 'ludoRooms', id));
    if (!snap.exists()) return null;
    const data = snap.data() as LudoRoom;
    return data && data.id ? data : null;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.GET, path);
    return null;
  }
}

export async function getLudoRoomsFromFirebase(): Promise<LudoRoom[]> {
  if (isFirestoreQuotaCooldownActive()) return [];
  const path = 'ludoRooms';
  try {
    const q = query(collection(db, 'ludoRooms'), orderBy('updatedAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    const list: LudoRoom[] = [];
    snap.forEach((d) => {
      const data = d.data() as LudoRoom;
      if (data && data.id) list.push(data);
    });
    return list;
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.LIST, path);
    return [];
  }
}

export async function findLudoRoomByCodeInFirebase(code: string): Promise<LudoRoom | null> {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return null;
  const rooms = await getLudoRoomsFromFirebase();
  const matches = rooms.filter((r) => String(r.code || '').trim().toUpperCase() === cleanCode);
  if (matches.length === 0) return null;
  const rank = (s?: string) => (s === 'waiting' ? 0 : s === 'playing' ? 1 : s === 'finished' ? 2 : 3);
  matches.sort((a, b) => {
    const dr = rank(a.status) - rank(b.status);
    if (dr !== 0) return dr;
    return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
  });
  return matches[0];
}

export function subscribeLudoRoomMessagesInFirebase(
  roomId: string,
  onUpdate: (messages: LudoRoomMessage[]) => void,
  collectionRoot: 'ludoRooms' = 'ludoRooms'
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const id = sanitizeFirestoreId(roomId);
  if (!id) return () => {};
  const path = `${collectionRoot}/${id}/messages`;
  const q = query(collection(db, collectionRoot, id, 'messages'), orderBy('createdAtMs', 'asc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list: LudoRoomMessage[] = [];
      snap.forEach((d) => {
        const data = d.data() as LudoRoomMessage;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function sendLudoRoomMessageToFirebase(
  roomId: string,
  message: LudoRoomMessage,
  collectionRoot: 'ludoRooms' = 'ludoRooms'
): Promise<void> {
  if (isFirestoreQuotaCooldownActive()) return;
  const rId = sanitizeFirestoreId(roomId);
  const mId = sanitizeFirestoreId(message.id);
  if (!rId || !mId) return;
  const path = `${collectionRoot}/${rId}/messages/${mId}`;
  const cleanPayload: Record<string, unknown> = {
    id: mId,
    roomId: rId,
    senderId: String(message.senderId || '').slice(0, 128),
    senderName: String(message.senderName || 'Player').slice(0, 80),
    type: message.type,
    createdAtMs: Number(message.createdAtMs || Date.now())
  };
  if (message.senderColor) cleanPayload.senderColor = message.senderColor;
  if (typeof message.text === 'string' && message.text.length > 0) {
    cleanPayload.text = message.text.slice(0, 400);
  }
  if (typeof message.audioData === 'string' && message.audioData.length > 0) {
    cleanPayload.audioData = message.audioData.slice(0, 140000);
  }
  if (typeof message.audioDurationSec === 'number') {
    cleanPayload.audioDurationSec = Math.max(0, Math.min(15, Number(message.audioDurationSec)));
  }
  try {
    await setDoc(doc(db, collectionRoot, rId, 'messages', mId), cleanPayload);
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.CREATE, path);
  }
}

export function subscribeLudoVoicePeersInFirebase(
  roomId: string,
  onUpdate: (peers: LudoVoicePeer[]) => void,
  collectionRoot: 'ludoRooms' = 'ludoRooms'
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const id = sanitizeFirestoreId(roomId);
  if (!id) return () => {};
  const path = `${collectionRoot}/${id}/voicePeers`;
  const q = query(collection(db, collectionRoot, id, 'voicePeers'), limit(12));
  return onSnapshot(
    q,
    (snap) => {
      const list: LudoVoicePeer[] = [];
      snap.forEach((d) => {
        const data = d.data() as LudoVoicePeer;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveLudoVoicePeerToFirebase(
  roomId: string,
  peer: LudoVoicePeer,
  collectionRoot: 'ludoRooms' = 'ludoRooms'
): Promise<void> {
  if (isFirestoreQuotaCooldownActive()) return;
  const rId = sanitizeFirestoreId(roomId);
  const pId = sanitizeFirestoreId(peer.id || peer.userId);
  if (!rId || !pId) return;
  const path = `${collectionRoot}/${rId}/voicePeers/${pId}`;
  const cleanPayload: Record<string, unknown> = {
    id: pId,
    roomId: rId,
    userId: String(peer.userId || pId).slice(0, 128),
    name: String(peer.name || 'Player').slice(0, 80),
    micActive: Boolean(peer.micActive),
    updatedAt: Number(peer.updatedAt || Date.now())
  };
  if (peer.color) cleanPayload.color = peer.color;
  try {
    await setDoc(doc(db, collectionRoot, rId, 'voicePeers', pId), cleanPayload, { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export function subscribeLudoVoiceSignalsInFirebase(
  roomId: string,
  onSignals: (signals: LudoVoiceSignal[]) => void,
  collectionRoot: 'ludoRooms' = 'ludoRooms'
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const id = sanitizeFirestoreId(roomId);
  if (!id) return () => {};
  const path = `${collectionRoot}/${id}/voiceSignals`;
  const q = query(collection(db, collectionRoot, id, 'voiceSignals'), orderBy('createdAtMs', 'asc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: LudoVoiceSignal[] = [];
      snap.forEach((d) => {
        const data = d.data() as LudoVoiceSignal;
        if (data && data.id) list.push(data);
      });
      onSignals(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function sendLudoVoiceSignalToFirebase(
  roomId: string,
  signal: LudoVoiceSignal,
  collectionRoot: 'ludoRooms' = 'ludoRooms'
): Promise<void> {
  if (isFirestoreQuotaCooldownActive()) return;
  const rId = sanitizeFirestoreId(roomId);
  const sId = sanitizeFirestoreId(signal.id);
  if (!rId || !sId) return;
  const path = `${collectionRoot}/${rId}/voiceSignals/${sId}`;
  try {
    await setDoc(doc(db, collectionRoot, rId, 'voiceSignals', sId), {
      id: sId,
      roomId: rId,
      fromUserId: String(signal.fromUserId).slice(0, 128),
      toUserId: String(signal.toUserId).slice(0, 128),
      kind: signal.kind,
      payload: String(signal.payload).slice(0, 16000),
      createdAtMs: Number(signal.createdAtMs || Date.now())
    });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.CREATE, path);
  }
}

export function subscribeSportsBetsInFirebase(
  onUpdate: (bets: SportsBet[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'sportsBets';
  const q = query(collection(db, 'sportsBets'), orderBy('createdAtMs', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list: SportsBet[] = [];
      snap.forEach((d) => {
        const data = d.data() as SportsBet;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserSportsBetsInFirebase(
  userId: string,
  onUpdate: (bets: SportsBet[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `sportsBets?userId=${uid}`;
  const q = query(collection(db, 'sportsBets'), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: SportsBet[] = [];
      snap.forEach((d) => {
        const data = d.data() as SportsBet;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveSportsBetToFirebase(bet: SportsBet): Promise<void> {
  if (!bet?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(bet.id);
  const path = `sportsBets/${id}`;
  try {
    await setDoc(doc(db, 'sportsBets', id), stripUndefinedDeep({ ...bet, id }), { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= REAL-TIME USDT BIND REQUESTS =================

export function subscribeUsdtBindRequestsInFirebase(
  onUpdate: (reqs: UsdtBindRequest[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'usdtBindRequests';
  const q = query(collection(db, 'usdtBindRequests'), orderBy('createdAtMs', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: UsdtBindRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as UsdtBindRequest;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserUsdtBindRequestsInFirebase(
  userId: string,
  onUpdate: (reqs: UsdtBindRequest[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `usdtBindRequests?userId=${uid}`;
  const q = query(collection(db, 'usdtBindRequests'), where('userId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: UsdtBindRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as UsdtBindRequest;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveUsdtBindRequestToFirebase(req: UsdtBindRequest): Promise<void> {
  if (!req?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(req.id);
  const path = `usdtBindRequests/${id}`;
  try {
    await setDoc(doc(db, 'usdtBindRequests', id), stripUndefinedDeep({ ...req, id }), { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= REAL-TIME E-WALLET MODIFICATION REQUESTS =================

export function subscribeEwalletModifyRequestsInFirebase(
  onUpdate: (reqs: EwalletModifyRequest[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const path = 'ewalletModifyRequests';
  const q = query(collection(db, 'ewalletModifyRequests'), orderBy('createdAtMs', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: EwalletModifyRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as EwalletModifyRequest;
        if (data && data.id) list.push(data);
      });
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserEwalletModifyRequestsInFirebase(
  userId: string,
  onUpdate: (reqs: EwalletModifyRequest[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const uid = String(userId || '').trim();
  if (!uid) return () => {};
  const path = `ewalletModifyRequests?userId=${uid}`;
  const q = query(collection(db, 'ewalletModifyRequests'), where('userId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: EwalletModifyRequest[] = [];
      snap.forEach((d) => {
        const data = d.data() as EwalletModifyRequest;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      onUpdate(list);
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.LIST, path);
    }
  );
}

export async function saveEwalletModifyRequestToFirebase(req: EwalletModifyRequest): Promise<void> {
  if (!req?.id || isFirestoreQuotaCooldownActive()) return;
  const id = sanitizeFirestoreId(req.id);
  const path = `ewalletModifyRequests/${id}`;
  try {
    await setDoc(doc(db, 'ewalletModifyRequests', id), stripUndefinedDeep({ ...req, id }), { merge: true });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

// ================= SHARED 500-RESULT WINGO DRAW HISTORY =================

const COMPACT_WINGO_HISTORY_MAX = 500;
const knownWingoHeadByMode: Partial<Record<WinGoMode, { period: string; count: number; sig: string }>> = {};
const lastWingoWriteAtByMode: Partial<Record<WinGoMode, number>> = {};

function deriveCompactWingoMeta(safeNum: number): { color: WinGoResult['color']; size: WinGoResult['size'] } {
  return {
    color:
      safeNum === 0
        ? 'red-violet'
        : safeNum === 5
        ? 'green-violet'
        : safeNum % 2 === 1
        ? 'green'
        : 'red',
    size: safeNum >= 5 ? 'big' : 'small'
  };
}

function decodeWingoEntry(raw: unknown, mode: WinGoMode): WinGoResult | null {
  if (typeof raw === 'string') {
    const parts = raw.split('|');
    const p = String(parts[0] || '').trim();
    const num = Number(parts[1]);
    if (!p || Number.isNaN(num)) return null;
    const safeNum = Math.min(9, Math.max(0, Math.round(num)));
    const { color, size } = deriveCompactWingoMeta(safeNum);
    return {
      periodNumber: p,
      number: safeNum,
      color,
      size,
      time: String(parts[2] || '').slice(0, 20),
      mode,
      source: parts[3] === 'a' ? 'api' : 'local'
    };
  }
  if (raw && typeof raw === 'object') {
    const row = raw as Partial<WinGoResult>;
    const p = String(row.periodNumber || '').trim();
    const num = Number(row.number);
    if (!p || Number.isNaN(num)) return null;
    const safeNum = Math.min(9, Math.max(0, Math.round(num)));
    const fallbackMeta = deriveCompactWingoMeta(safeNum);
    return {
      periodNumber: p,
      number: safeNum,
      color: row.color || fallbackMeta.color,
      size: row.size || fallbackMeta.size,
      time: String(row.time || '').slice(0, 20),
      mode,
      source: row.source === 'api' ? 'api' : 'local'
    };
  }
  return null;
}

function encodeWingoEntriesCompact(items: WinGoResult[]): string[] {
  return items.slice(0, COMPACT_WINGO_HISTORY_MAX).map((r) => {
    const cleanTime = String(r.time || '').replace(/\|/g, '').slice(0, 20);
    const srcFlag = r.source === 'api' ? 'a' : 'l';
    return `${r.periodNumber}|${r.number}|${cleanTime}|${srcFlag}`;
  });
}

function recordKnownWingoHead(mode: WinGoMode, compact: WinGoResult[]) {
  if (!compact.length) return;
  const period = compact[0].periodNumber;
  const sig = `${period}:${compact[0].number}:${compact.length}`;
  knownWingoHeadByMode[mode] = { period, count: compact.length, sig };
}

export function getKnownWingoHeadPeriodInFirebase(mode: WinGoMode): string {
  return knownWingoHeadByMode[mode]?.period || '';
}

export function compactWingoHistoryItems(items: unknown[], mode: WinGoMode): WinGoResult[] {
  const seen = new Set<string>();
  const clean: WinGoResult[] = [];
  for (const raw of items) {
    const decoded = decodeWingoEntry(raw, mode);
    if (!decoded || seen.has(decoded.periodNumber)) continue;
    seen.add(decoded.periodNumber);
    clean.push(decoded);
  }
  clean.sort((a, b) => {
    if (a.periodNumber.length === b.periodNumber.length) {
      return b.periodNumber.localeCompare(a.periodNumber);
    }
    return b.periodNumber.length - a.periodNumber.length || b.periodNumber.localeCompare(a.periodNumber);
  });
  return clean.slice(0, COMPACT_WINGO_HISTORY_MAX);
}

export async function getWingoHistoryFromFirebase(mode: WinGoMode): Promise<WinGoResult[]> {
  if (isFirestoreQuotaCooldownActive()) return [];
  const safeMode: WinGoMode = ['30s', '1m', '3m', '5m'].includes(mode) ? mode : '30s';
  const path = `wingoHistory/${safeMode}`;
  try {
    const snap = await getDoc(doc(db, 'wingoHistory', safeMode));
    if (!snap.exists()) return [];
    const data = snap.data() as { items?: unknown[] };
    const compact = Array.isArray(data?.items) ? compactWingoHistoryItems(data.items, safeMode) : [];
    recordKnownWingoHead(safeMode, compact);
    return compact;
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      const rest = await fetchFirestoreDocViaRest<{ items?: unknown[] }>('wingoHistory', safeMode);
      if (rest.ok && rest.data && Array.isArray(rest.data.items)) {
        const compact = compactWingoHistoryItems(rest.data.items, safeMode);
        recordKnownWingoHead(safeMode, compact);
        return compact;
      }
      return [];
    }
    logFirestoreNonFatal(error, OperationType.GET, path);
    return [];
  }
}

export async function saveWingoHistoryToFirebase(mode: WinGoMode, items: WinGoResult[]): Promise<void> {
  if (isFirestoreQuotaCooldownActive() || !Array.isArray(items) || items.length === 0) return;
  const safeMode: WinGoMode = ['30s', '1m', '3m', '5m'].includes(mode) ? mode : '30s';
  const compact = compactWingoHistoryItems(items, safeMode);
  if (compact.length === 0) return;

  const topPeriod = compact[0].periodNumber;
  const sig = `${topPeriod}:${compact[0].number}:${compact.length}`;
  const known = knownWingoHeadByMode[safeMode];
  if (known && (known.sig === sig || (known.period === topPeriod && known.count >= compact.length))) {
    return;
  }

  const now = Date.now();
  const lastWriteAt = lastWingoWriteAtByMode[safeMode] || 0;
  if (now - lastWriteAt < 12_000) {
    return;
  }

  const encoded = encodeWingoEntriesCompact(compact);
  const path = `wingoHistory/${safeMode}`;
  try {
    lastWingoWriteAtByMode[safeMode] = now;
    knownWingoHeadByMode[safeMode] = { period: topPeriod, count: compact.length, sig };
    await setDoc(doc(db, 'wingoHistory', safeMode), {
      mode: safeMode,
      items: encoded,
      updatedAt: now
    });
  } catch (error) {
    logFirestoreNonFatal(error, OperationType.WRITE, path);
  }
}

export function subscribeWingoHistoryInFirebase(
  mode: WinGoMode,
  onUpdate: (items: WinGoResult[]) => void
): Unsubscribe {
  if (isFirestoreQuotaCooldownActive()) return () => {};
  const safeMode: WinGoMode = ['30s', '1m', '3m', '5m'].includes(mode) ? mode : '30s';
  const path = `wingoHistory/${safeMode}`;
  return onSnapshot(
    doc(db, 'wingoHistory', safeMode),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as { items?: unknown[] };
      if (Array.isArray(data?.items) && data.items.length > 0) {
        const compact = compactWingoHistoryItems(data.items, safeMode);
        recordKnownWingoHead(safeMode, compact);
        onUpdate(compact);
      }
    },
    (error) => {
      logFirestoreNonFatal(error, OperationType.GET, path);
    }
  );
}

