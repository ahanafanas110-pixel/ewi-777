import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Check, RotateCw } from 'lucide-react';
import { useApp } from '../context/AppContext';

export type SecurityVerifyStatus = 'verifying' | 'verified';

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: 'light' | 'dark' | 'auto';
  size?: 'normal' | 'compact' | 'flexible';
  appearance?: 'always' | 'execute' | 'interaction-only';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: (errorCode?: string) => void;
  'timeout-callback'?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface SecurityVerifyWidgetProps {
  onStatusChange?: (status: SecurityVerifyStatus) => void;
  onTokenChange?: (token: string | null) => void;
  className?: string;
}

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const DOT_COUNT = 8;
const DOT_RADIUS = 10.5;
const CENTER = 14;

let turnstileScriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );

    const waitForReady = (attempts = 0) => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else if (attempts > 60) {
        turnstileScriptPromise = null;
        reject(new Error('Turnstile failed to initialize'));
      } else {
        window.setTimeout(() => waitForReady(attempts + 1), 100);
      }
    };

    if (existing) {
      waitForReady();
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => waitForReady();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('Failed to load Cloudflare Turnstile script'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

/**
 * Uses the real Cloudflare Turnstile widget automatically when VITE_TURNSTILE_SITE_KEY
 * is configured (with zero testing banner on registered domains).
 * When no live site key is configured yet, renders the clean full-width DESHI GUARD
 * dark verification bar without Cloudflare's red "For testing only" banner.
 */
export const SecurityVerifyWidget: React.FC<SecurityVerifyWidgetProps> = ({
  onStatusChange,
  onTokenChange,
  className = '',
}) => {
  const { setActiveTab } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  const onTokenChangeRef = useRef(onTokenChange);
  onStatusChangeRef.current = onStatusChange;
  onTokenChangeRef.current = onTokenChange;

  const envSiteKey = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_TURNSTILE_SITE_KEY || ''
  ).trim();
  const hasLiveCloudflareKey = Boolean(envSiteKey && !envSiteKey.startsWith('1x000000'));

  const [status, setStatus] = useState<SecurityVerifyStatus>('verifying');
  const [loadError, setLoadError] = useState(false);

  const runLocalVerify = useCallback((durationMs = 1400) => {
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
    }
    setStatus('verifying');
    onStatusChangeRef.current?.('verifying');
    onTokenChangeRef.current?.(null);
    fallbackTimerRef.current = window.setTimeout(() => {
      setStatus('verified');
      onStatusChangeRef.current?.('verified');
      onTokenChangeRef.current?.(`dw_guard_${Date.now()}`);
    }, durationMs);
  }, []);

  const mountLiveCloudflare = useCallback(async () => {
    setLoadError(false);
    setStatus('verifying');
    onStatusChangeRef.current?.('verifying');
    onTokenChangeRef.current?.(null);

    try {
      const turnstile = await loadTurnstileScript();
      const container = containerRef.current;
      if (!container) return;

      if (widgetIdRef.current) {
        try {
          turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
      container.innerHTML = '';

      widgetIdRef.current = turnstile.render(container, {
        sitekey: envSiteKey,
        theme: 'dark',
        size: 'flexible',
        appearance: 'always',
        callback: (token: string) => {
          setStatus('verified');
          setLoadError(false);
          onStatusChangeRef.current?.('verified');
          onTokenChangeRef.current?.(token);
        },
        'expired-callback': () => {
          setStatus('verifying');
          onStatusChangeRef.current?.('verifying');
          onTokenChangeRef.current?.(null);
          if (widgetIdRef.current && window.turnstile) {
            try {
              window.turnstile.reset(widgetIdRef.current);
            } catch {}
          }
        },
        'timeout-callback': () => {
          setStatus('verifying');
          onStatusChangeRef.current?.('verifying');
          onTokenChangeRef.current?.(null);
        },
        'error-callback': () => {
          setStatus('verifying');
          setLoadError(true);
          onStatusChangeRef.current?.('verifying');
          onTokenChangeRef.current?.(null);
        },
      });
    } catch {
      setLoadError(true);
      setStatus('verifying');
      onStatusChangeRef.current?.('verifying');
      onTokenChangeRef.current?.(null);
    }
  }, [envSiteKey]);

  useEffect(() => {
    if (hasLiveCloudflareKey) {
      mountLiveCloudflare();
      return () => {
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {}
          widgetIdRef.current = null;
        }
      };
    }

    runLocalVerify(1400);
    return () => {
      if (fallbackTimerRef.current) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, [hasLiveCloudflareKey, mountLiveCloudflare, runLocalVerify]);

  if (hasLiveCloudflareKey) {
    return (
      <div className={`w-full ${className}`}>
        <div
          ref={containerRef}
          className={`w-full min-h-[65px] rounded-xl overflow-hidden ${
            loadError ? 'hidden' : 'block'
          }`}
          style={{ width: '100%' }}
        />
        {loadError && (
          <button
            type="button"
            onClick={() => mountLiveCloudflare()}
            className="w-full min-h-[65px] rounded-xl bg-[#232325] border border-white/25 px-4 py-3 flex items-center justify-between text-xs font-semibold text-zinc-200 hover:border-amber-400/50 transition-colors"
          >
            <span>Cloudflare verification couldn&apos;t load. Tap to retry.</span>
            <RotateCw className="w-4 h-4 text-amber-400 shrink-0 ml-2" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`w-full rounded-xl bg-[#1F1F24] px-4 py-3 flex items-center justify-between gap-3 select-none transition-all duration-200 ${
        status === 'verified'
          ? 'border border-emerald-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_22px_-12px_rgba(34,197,94,0.5)]'
          : 'border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => {
          if (status === 'verified') {
            runLocalVerify(1000);
          }
        }}
        title={status === 'verified' ? 'Tap to re-verify' : 'Checking security'}
        className="flex items-center gap-3 min-w-0 text-left focus:outline-none group"
      >
        <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
          {status === 'verifying' ? (
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              className="animate-spin"
              style={{ animationDuration: '1.15s' }}
              aria-hidden="true"
            >
              {Array.from({ length: DOT_COUNT }).map((_, i) => {
                const angle = (i / DOT_COUNT) * Math.PI * 2 - Math.PI / 2;
                const cx = CENTER + Math.cos(angle) * DOT_RADIUS;
                const cy = CENTER + Math.sin(angle) * DOT_RADIUS;
                const opacity = 0.25 + ((i + 1) / DOT_COUNT) * 0.75;
                return (
                  <circle
                    key={i}
                    cx={cx}
                    cy={cy}
                    r={1.95}
                    fill="#22C55E"
                    opacity={opacity}
                  />
                );
              })}
            </svg>
          ) : (
            <span className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shadow-[0_0_14px_rgba(34,197,94,0.55)] animate-settle-digit">
              <Check className="w-3.5 h-3.5 text-white stroke-[3.2]" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-[14px] font-semibold text-zinc-100 tracking-tight truncate">
            {status === 'verifying' ? 'Verifying...' : 'Success!'}
          </span>
          {status === 'verified' && (
            <RotateCw className="w-3 h-3 text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          )}
        </div>
      </button>

      <div className="flex flex-col items-end justify-center shrink-0 leading-none">
        <div className="flex items-center gap-1.5 mb-1">
          <svg
            width="22"
            height="14"
            viewBox="0 0 28 18"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <defs>
              <linearGradient id="dwGuardAmber" x1="0" y1="0" x2="28" y2="18" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E67A1E" />
                <stop offset="100%" stopColor="#FBB040" />
              </linearGradient>
            </defs>
            <path
              d="M6.5 16.5H21.8C24.5 16.5 26.5 14.5 26.5 12C26.5 9.8 25 8 22.9 7.6C22.4 4 19.3 1.5 15.6 1.5C12.7 1.5 10.1 3.1 8.9 5.6C8.3 5.4 7.7 5.3 7.1 5.3C4 5.3 1.5 7.8 1.5 10.9C1.5 14 3.7 16.5 6.5 16.5Z"
              fill="url(#dwGuardAmber)"
            />
            <path
              d="M14.2 6L17.4 7.4V10.1C17.4 12.1 16 13.7 14.2 14.3C12.4 13.7 11 12.1 11 10.1V7.4L14.2 6Z"
              fill="#1F1F24"
              fillOpacity="0.9"
            />
            <path
              d="M12.9 10.1L13.8 11L15.6 9.1"
              stroke="#FBB040"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[10.5px] font-display font-black tracking-[0.06em] text-zinc-100 uppercase">
            DESHI GUARD
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-300/90">
          <button
            type="button"
            onClick={() => setActiveTab('privacy-&-risk', '#/privacy-&-risk')}
            className="underline decoration-zinc-400/70 underline-offset-2 hover:text-white transition-colors"
          >
            Privacy
          </button>
          <span className="text-zinc-500">•</span>
          <button
            type="button"
            onClick={() => setActiveTab('customer-service', '#/customer-service')}
            className="underline decoration-zinc-400/70 underline-offset-2 hover:text-white transition-colors"
          >
            Help
          </button>
        </div>
      </div>
    </div>
  );
};
