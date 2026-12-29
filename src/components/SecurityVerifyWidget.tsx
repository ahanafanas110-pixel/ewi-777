import React, { useEffect, useRef, useState, useCallback } from 'react';
import { RotateCw } from 'lucide-react';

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

const ENV_TURNSTILE_SITE_KEY = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_TURNSTILE_SITE_KEY || ''
).trim();

export const HAS_LIVE_TURNSTILE_KEY = Boolean(
  ENV_TURNSTILE_SITE_KEY && !ENV_TURNSTILE_SITE_KEY.startsWith('1x000000')
);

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
 * Renders the real Cloudflare Turnstile widget when VITE_TURNSTILE_SITE_KEY is configured.
 * When no live key is present, renders nothing (DESHI GUARD box removed) and marks status verified.
 */
export const SecurityVerifyWidget: React.FC<SecurityVerifyWidgetProps> = ({
  onStatusChange,
  onTokenChange,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  const onTokenChangeRef = useRef(onTokenChange);
  onStatusChangeRef.current = onStatusChange;
  onTokenChangeRef.current = onTokenChange;

  const [loadError, setLoadError] = useState(false);

  const mountLiveCloudflare = useCallback(async () => {
    setLoadError(false);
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
        sitekey: ENV_TURNSTILE_SITE_KEY,
        theme: 'dark',
        size: 'flexible',
        appearance: 'always',
        callback: (token: string) => {
          setLoadError(false);
          onStatusChangeRef.current?.('verified');
          onTokenChangeRef.current?.(token);
        },
        'expired-callback': () => {
          onStatusChangeRef.current?.('verifying');
          onTokenChangeRef.current?.(null);
          if (widgetIdRef.current && window.turnstile) {
            try {
              window.turnstile.reset(widgetIdRef.current);
            } catch {}
          }
        },
        'timeout-callback': () => {
          onStatusChangeRef.current?.('verifying');
          onTokenChangeRef.current?.(null);
        },
        'error-callback': () => {
          setLoadError(true);
          onStatusChangeRef.current?.('verifying');
          onTokenChangeRef.current?.(null);
        },
      });
    } catch {
      setLoadError(true);
      onStatusChangeRef.current?.('verifying');
      onTokenChangeRef.current?.(null);
    }
  }, []);

  useEffect(() => {
    if (HAS_LIVE_TURNSTILE_KEY) {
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

    onStatusChangeRef.current?.('verified');
    onTokenChangeRef.current?.(null);
  }, [mountLiveCloudflare]);

  if (!HAS_LIVE_TURNSTILE_KEY) {
    return null;
  }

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
};
