import React from 'react';
import { useApp } from '../context/AppContext';
import { Check } from 'lucide-react';

export const Toast: React.FC = () => {
  const { toastMessage } = useApp();

  if (!toastMessage) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 pointer-events-none flex justify-center w-full max-w-md px-4 z-[120] animate-fade-in">
      <div className="bg-white/95 text-slate-800 px-3.5 py-2 rounded-full flex items-center gap-2 shadow-lg backdrop-blur-sm border border-cyan-200/80 max-w-full">
        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#0891B2] to-[#0D9488] flex items-center justify-center flex-shrink-0">
          <Check className="w-3 h-3 text-white stroke-[2.8]" />
        </div>
        <span className="text-xs font-bold tracking-tight truncate">{toastMessage}</span>
      </div>
    </div>
  );
};
