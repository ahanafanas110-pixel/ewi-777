import React from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

function classifyToastTone(message: string): 'error' | 'warning' | 'success' {
  const lower = message.toLowerCase();
  if (
    /(unable|failed|error|invalid|banned|insufficient|rejected|wrong|not found|required|need \d|at least \d|blocked|expired|must |could not|denied|impossible)/.test(
      lower
    )
  ) {
    return 'error';
  }
  if (
    /(no spins|unlock|already|pending|processing|wait|please |sign in|log in|invite friends)/.test(lower)
  ) {
    return 'warning';
  }
  return 'success';
}

export const Toast: React.FC = () => {
  const { toastMessage } = useApp();

  if (!toastMessage) return null;

  const tone = classifyToastTone(toastMessage);

  const toneStyles =
    tone === 'error'
      ? {
          shell: 'bg-[#111827]/95 text-white border-rose-500/45 shadow-[0_14px_34px_rgba(15,23,42,0.28)]',
          iconWrap: 'bg-rose-500/20 text-rose-400',
          Icon: AlertCircle
        }
      : tone === 'warning'
      ? {
          shell: 'bg-[#111827]/95 text-white border-amber-400/45 shadow-[0_14px_34px_rgba(15,23,42,0.26)]',
          iconWrap: 'bg-amber-400/20 text-amber-300',
          Icon: Info
        }
      : {
          shell: 'bg-[#0F172A]/95 text-white border-teal-400/45 shadow-[0_14px_34px_rgba(15,23,42,0.26)]',
          iconWrap: 'bg-teal-400/20 text-violet-300',
          Icon: CheckCircle2
        };

  const Icon = toneStyles.Icon;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 pointer-events-none flex justify-center w-full max-w-md px-4 z-[120] animate-fade-in">
      <div
        role="status"
        aria-live="polite"
        className={`px-3.5 py-2.5 rounded-2xl border backdrop-blur-md flex items-center gap-2.5 max-w-full ${toneStyles.shell}`}
      >
        <div className={`w-6 h-6 rounded-xl flex items-center justify-center flex-shrink-0 ${toneStyles.iconWrap}`}>
          <Icon className="w-4 h-4 stroke-[2.4]" />
        </div>
        <span className="text-xs font-semibold tracking-tight leading-snug text-slate-100 break-words">
          {toastMessage}
        </span>
      </div>
    </div>
  );
};
