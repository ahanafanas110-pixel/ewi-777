import React, { useEffect, useRef, useState } from 'react';

export const RECHARGE_REQUIRED_EVENT = 'deshi-require-deposit';

export function triggerRechargeRequiredToast() {
  window.dispatchEvent(new CustomEvent(RECHARGE_REQUIRED_EVENT));
}

export const RechargeRequiredToast: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleShow = () => {
      setVisible(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, 2400);
    };

    window.addEventListener(RECHARGE_REQUIRED_EVENT, handleShow);
    return () => {
      window.removeEventListener(RECHARGE_REQUIRED_EVENT, handleShow);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-6 pointer-events-none"
      role="alert"
      aria-live="assertive"
    >
      <button
        type="button"
        onClick={() => {
          if (timerRef.current) window.clearTimeout(timerRef.current);
          setVisible(false);
        }}
        className="pointer-events-auto min-w-[238px] max-w-[300px] rounded-2xl bg-[#101014]/88 backdrop-blur-md border border-white/10 px-6 py-5 shadow-[0_18px_48px_rgba(0,0,0,0.68)] flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-150"
      >
        <span
          aria-hidden="true"
          className="text-[46px] font-black leading-none text-white tracking-tight select-none mb-2"
        >
          !
        </span>
        <div className="text-[14.5px] font-semibold text-white leading-snug tabular-nums">
          Error: 1003
        </div>
        <div className="text-[13.5px] font-medium text-zinc-100 leading-snug mt-0.5 whitespace-nowrap">
          Game requires recharge to enter
        </div>
      </button>
    </div>
  );
};
