import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppNotification } from '../types';

const AUTO_DISMISS_MS = 5000;
const EXPANDED_AUTO_DISMISS_MS = 10000;
const RECENT_CATCHUP_WINDOW_MS = 3 * 60 * 1000;

function getNotifTimestampMs(n: AppNotification): number {
  if (typeof n.createdAtMs === 'number' && n.createdAtMs > 0) return n.createdAtMs;
  const match = String(n.id || '').match(/(\d{13})/);
  if (match) return Number(match[1]) || 0;
  const parsed = n.time ? Date.parse(n.time) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function formatRelativeLabel(n: AppNotification): string {
  const ts = getNotifTimestampMs(n);
  if (!ts) return 'Now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 90) return 'Now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return n.time.split(',')[1]?.trim() || n.time;
}

function isGiftLikeNotification(n: AppNotification): boolean {
  if (n.type === 'bonus') return true;
  const combined = `${n.title} ${n.message}`.toLowerCase();
  return /reward|gift|bonus|attendance|salary|claim|vip/.test(combined);
}

const MegaphoneBadgeIcon: React.FC<{ size?: number }> = ({ size = 38 }) => {
  const sizeClass =
    size <= 28 ? 'w-7 h-7' : size <= 34 ? 'w-8.5 h-8.5' : 'w-10 h-10';
  return (
    <img
      src="/assets/aistudio/megaphone_neon_transparent.png"
      alt=""
      width={size}
      height={size}
      className={`${sizeClass} flex-shrink-0 object-contain drop-shadow-xs select-none`}
      aria-hidden="true"
    />
  );
};

const GiftBadgeIcon: React.FC<{ size?: number }> = ({ size = 38 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 44 44"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="flex-shrink-0 drop-shadow-xs"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="ewiGiftBox" x1="10" y1="18" x2="34" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#13131C" />
        <stop offset="100%" stopColor="#311016" />
      </linearGradient>
      <linearGradient id="ewiGiftRibbon" x1="18" y1="10" x2="26" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCD34D" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="40" height="40" rx="13" fill="#F0FDFA" />
    <rect x="11" y="20" width="22" height="14" rx="3" fill="url(#ewiGiftBox)" />
    <rect x="9.5" y="15.5" width="25" height="5.5" rx="2.2" fill="#2B0F14" />
    <rect x="20" y="15.5" width="4" height="18.5" rx="1" fill="url(#ewiGiftRibbon)" />
    <path
      d="M22 15.5C18.8 15.5 16.2 13.7 16.5 11.6C16.8 9.8 19.6 9.8 22 13.2C24.4 9.8 27.2 9.8 27.5 11.6C27.8 13.7 25.2 15.5 22 15.5Z"
      fill="#FBBF24"
    />
  </svg>
);

export const TopNotificationBanner: React.FC = () => {
  const { user, notifications, markNotificationsRead, setActiveTab } = useApp();
  const [visibleNotifs, setVisibleNotifs] = useState<AppNotification[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [progressStarted, setProgressStarted] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);

  const shownIdsRef = useRef<Set<string>>(new Set());
  const hydratedUserRef = useRef<string>('');
  const dismissTimerRef = useRef<number | null>(null);

  const storageKey = user.id ? `ewi777_banner_shown_v1_${user.id}` : '';

  const persistShownIds = () => {
    if (!storageKey) return;
    try {
      const arr = Array.from(shownIdsRef.current).slice(-120);
      localStorage.setItem(storageKey, JSON.stringify(arr));
    } catch {}
  };

  // Load seen IDs per user session/login
  useEffect(() => {
    if (!user.isLoggedIn || !user.id) {
      hydratedUserRef.current = '';
      shownIdsRef.current = new Set();
      setIsVisible(false);
      setVisibleNotifs([]);
      return;
    }

    if (hydratedUserRef.current !== user.id) {
      hydratedUserRef.current = user.id;
      const loaded = new Set<string>();
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((id) => {
              if (typeof id === 'string') loaded.add(id);
            });
          }
        }
      } catch {}

      // Mark older historical notifications as already seen on initial user load
      // so old unread items don't burst unexpectedly on reload, while very fresh (<3 min)
      // notifications (e.g. just approved withdrawal) still alert once cleanly.
      const now = Date.now();
      notifications.forEach((n) => {
        const ts = getNotifTimestampMs(n);
        const isFreshUnread = !n.read && ts > 0 && now - ts <= RECENT_CATCHUP_WINDOW_MS;
        if (!isFreshUnread) {
          loaded.add(n.id);
        }
      });

      shownIdsRef.current = loaded;
      persistShownIds();
    }
  }, [user.isLoggedIn, user.id, storageKey]);

  // Detect newly arriving unread notifications
  useEffect(() => {
    if (!user.isLoggedIn || !user.id || hydratedUserRef.current !== user.id) return;

    const freshUnread = notifications.filter((n) => !n.read && !shownIdsRef.current.has(n.id));
    if (freshUnread.length === 0) return;

    freshUnread.forEach((n) => shownIdsRef.current.add(n.id));
    persistShownIds();

    // Combine with any recent notifications for the Notification Center dropdown
    const combined = [
      ...freshUnread,
      ...notifications.filter((n) => !freshUnread.some((f) => f.id === n.id))
    ].slice(0, 6);

    setVisibleNotifs(combined);
    setIsExpanded(false);
    setIsVisible(true);
    setCycleKey((k) => k + 1);
  }, [notifications, user.isLoggedIn, user.id]);

  // Manage 5-second auto-dismiss timer + progress bar animation
  useEffect(() => {
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (!isVisible) {
      setProgressStarted(false);
      return;
    }

    setProgressStarted(false);
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setProgressStarted(true);
      });
    });

    const timeoutMs = isExpanded ? EXPANDED_AUTO_DISMISS_MS : AUTO_DISMISS_MS;
    dismissTimerRef.current = window.setTimeout(() => {
      setIsVisible(false);
      setIsExpanded(false);
    }, timeoutMs);

    return () => {
      window.cancelAnimationFrame(raf);
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [isVisible, isExpanded, cycleKey]);

  const displayList = useMemo(() => {
    if (visibleNotifs.length > 0) return visibleNotifs.slice(0, 6);
    return notifications.slice(0, 6);
  }, [visibleNotifs, notifications]);

  const primaryNotif = displayList[0];

  if (!user.isLoggedIn || !isVisible || !primaryNotif) return null;

  const handleClose = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIsVisible(false);
    setIsExpanded(false);
  };

  const handleNavigateForNotif = (n: AppNotification) => {
    markNotificationsRead();
    setIsVisible(false);
    setIsExpanded(false);
    const text = `${n.title} ${n.message}`.toLowerCase();
    if (/withdraw|cash withdrawal|returned|refunded/.test(text)) {
      setActiveTab('withdraw', '#/withdraw');
    } else if (/daily reward|attendance|activity|gift|bonus|salary/.test(text)) {
      setActiveTab('activity', '#/activity');
    } else if (/deposit/.test(text)) {
      setActiveTab('transaction-history', '#/transaction-history');
    }
  };

  const unreadOrTotalCount = displayList.length;

  return (
    <div
      className="fixed top-2.5 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[424px] z-[110] pointer-events-auto"
      role="status"
      aria-live="polite"
    >
      <div className="bg-[#0C0C12]/95 backdrop-blur-md rounded-2xl border border-violet-500/25 shadow-[0_14px_38px_rgba(0,0,0,0.65)] overflow-hidden transition-all duration-200">
        {!isExpanded ? (
          <div
            onClick={() => handleNavigateForNotif(primaryNotif)}
            className="px-3.5 py-3 flex items-start gap-3 cursor-pointer hover:bg-violet-500/15 transition-colors"
          >
            {isGiftLikeNotification(primaryNotif) ? (
              <GiftBadgeIcon size={40} />
            ) : (
              <MegaphoneBadgeIcon size={40} />
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[13px] font-black text-zinc-100 leading-snug truncate">
                  {primaryNotif.title}
                </h4>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {unreadOrTotalCount > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(true);
                      }}
                      className="px-2 py-0.5 rounded-md bg-violet-500/12 border border-violet-500/28 text-[10px] font-black text-violet-400 flex items-center gap-0.5 hover:bg-violet-500/25"
                    >
                      <span>{unreadOrTotalCount}</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close notification"
                    className="p-1 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.09] transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[11px] font-medium text-zinc-400 leading-relaxed mt-0.5 line-clamp-2">
                {primaryNotif.message}
              </p>
            </div>
          </div>
        ) : (
          <div>
            {/* Expanded Header: Notification Center(N) */}
            <div className="px-3.5 py-2.5 border-b border-white/[0.06] flex items-center justify-between bg-gradient-to-r from-[#0D0D14]/70 via-[#0C0C11] to-[#110C1E]/70">
              <div className="flex items-center gap-2 min-w-0">
                <MegaphoneBadgeIcon size={28} />
                <span className="text-[13px] font-black text-zinc-100 truncate">
                  Notification Center({unreadOrTotalCount})
                </span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-black text-violet-400 hover:text-violet-300 px-1.5 py-1 rounded-lg hover:bg-violet-500/18 transition-colors"
                >
                  <span>Collapse</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close Notification Center"
                  className="w-6 h-6 rounded-full bg-[#16161F] hover:bg-white/[0.12] text-zinc-400 flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Notification List */}
            <div className="max-h-[280px] overflow-y-auto divide-y divide-white/[0.06]">
              {displayList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateForNotif(item)}
                  className="w-full text-left px-3.5 py-3 flex items-start gap-3 hover:bg-violet-500/15 transition-colors"
                >
                  {isGiftLikeNotification(item) ? (
                    <GiftBadgeIcon size={34} />
                  ) : (
                    <MegaphoneBadgeIcon size={34} />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12.5px] font-black text-zinc-100 leading-snug">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap flex-shrink-0 pt-0.5">
                        {formatRelativeLabel(item)}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-zinc-400 leading-relaxed mt-0.5 line-clamp-2">
                      {item.message}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Auto-dismiss 5s countdown bar */}
        <div className="h-[2.5px] w-full bg-[#16161F] overflow-hidden">
          <div
            key={`${cycleKey}-${isExpanded ? 'exp' : 'col'}`}
            className={`h-full bg-gradient-to-r from-[#13131C] via-[#2B0F14] to-[#311016] ${
              isExpanded
                ? 'transition-[width] duration-[10000ms] ease-linear'
                : 'transition-[width] duration-[5000ms] ease-linear'
            } ${progressStarted ? 'w-0' : 'w-full'}`}
          />
        </div>
      </div>
    </div>
  );
};
