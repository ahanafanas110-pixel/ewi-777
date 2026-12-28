import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Compact side-edge toggle tab that slides out a minimal frosted refresh button
 * matching the user's open-arc circular dot icon.
 */
export const FloatingRefreshDrawer: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    window.setTimeout(() => {
      window.location.reload();
    }, 260);
  };

  return (
    <div
      ref={containerRef}
      className="fixed right-0 top-[46%] -translate-y-1/2 z-40 flex items-center select-none"
    >
      {/* Tiny always-visible edge toggle tab */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close quick refresh' : 'Open quick refresh'}
        className="relative z-10 w-5.5 h-11 rounded-l-xl bg-[#1A0E10]/92 border border-r-0 border-red-500/45 backdrop-blur-md flex items-center justify-center text-red-300 hover:text-white hover:bg-[#2A1115] active:scale-95 transition-all shadow-[-4px_6px_18px_rgba(0,0,0,0.65)]"
      >
        {open ? (
          <ChevronRight className="w-3.5 h-3.5 stroke-[2.6]" />
        ) : (
          <ChevronLeft className="w-3.5 h-3.5 stroke-[2.6]" />
        )}
      </button>

      {/* Slide-out compact refresh button */}
      <div
        className={`overflow-hidden transition-all duration-200 ease-out flex items-center ${
          open ? 'w-11 opacity-100 ml-0' : 'w-0 opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={handleRefresh}
          aria-label="Refresh page"
          title="Refresh"
          className="w-10 h-11 bg-[#262629]/96 border border-r-0 border-white/15 hover:bg-gradient-to-br hover:from-red-600 hover:to-rose-700 hover:border-red-400/60 flex items-center justify-center text-white active:scale-90 transition-all shadow-[-6px_10px_24px_rgba(0,0,0,0.72)] shrink-0"
        >
          {/* Open circular arc with round dot endpoint matching user reference icon */}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            className={`shrink-0 ${refreshing ? 'animate-spin' : ''}`}
            style={{ animationDuration: '0.6s' }}
            aria-hidden="true"
          >
            <path
              d="M17.2 8.2A6.9 6.9 0 1 0 16.9 16.8"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <circle cx="17.2" cy="8.2" r="2.5" fill="#FFFFFF" />
          </svg>
        </button>
      </div>
    </div>
  );
};
