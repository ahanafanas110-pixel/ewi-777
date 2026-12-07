import React from 'react';
import {
  ShieldCheck,
  X,
  Smartphone,
  Globe,
  Mail,
  KeyRound,
  Lock,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface SecurityCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChangePassword: () => void;
  onVerifyGmail: () => void;
}

export const SecurityCenterModal: React.FC<SecurityCenterModalProps> = ({
  isOpen,
  onClose,
  onChangePassword,
  onVerifyGmail
}) => {
  const { user, visitorIpInfo } = useApp();

  if (!isOpen) return null;

  const loginHistory = (user.loginHistory || []).slice(0, 8);
  const securityScore =
    (user.gmailVerified ? 45 : 15) +
    ((user.boundWallets?.length || (user.boundBkash || user.boundNagad ? 1 : 0)) > 0 ? 30 : 0) +
    ((user.safeBalance || 0) > 0 ? 25 : 15);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="bg-gradient-to-r from-[#0B2235] via-[#0E314A] to-[#0891B2] px-5 py-4 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">Security &amp; Sessions</h3>
              <p className="text-[11px] text-cyan-100">Device activity &amp; protection status</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
            aria-label="Close Security Center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]">
          {/* Protection Score */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">Account Protection</span>
              <span className="text-xs font-black text-emerald-700 tabular-nums">{securityScore}/100</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0891B2] to-emerald-500 rounded-full transition-all"
                style={{ width: `${Math.min(100, securityScore)}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2">
                {user.gmailVerified ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-slate-500">Gmail ID</div>
                  <div className="font-black text-slate-800 truncate">
                    {user.gmailVerified ? 'Verified' : 'Unverified'}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2">
                <Lock className="w-4 h-4 text-cyan-600 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-slate-500">Safe Lock</div>
                  <div className="font-black text-slate-800 tabular-nums truncate">
                    ৳{(user.safeBalance || 0).toFixed(0)}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onChangePassword}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-cyan-700" />
                <span>Password</span>
              </button>
              {!user.gmailVerified && (
                <button
                  type="button"
                  onClick={onVerifyGmail}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Verify Gmail</span>
                </button>
              )}
            </div>
          </div>

          {/* Current Session */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
            <div className="font-black text-slate-900 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-cyan-600" />
              <span>Current Active Session</span>
            </div>
            <div className="p-3 rounded-xl bg-cyan-50/60 border border-cyan-200/70 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Device</span>
                <span className="font-black text-slate-900">{user.deviceName || 'Web Browser'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Network IP</span>
                <span className="font-mono font-bold text-cyan-800">
                  {user.lastIp || visitorIpInfo?.ip || 'Verified'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Last Login</span>
                <span className="text-slate-600 font-semibold">{user.lastLogin || 'Active now'}</span>
              </div>
            </div>
          </div>

          {/* Login History */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-cyan-600" />
                <span>Recent Login Log</span>
              </span>
              <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                {loginHistory.length} records
              </span>
            </div>

            {loginHistory.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400 font-medium">
                Current session logged — future logins will appear here.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {loginHistory.map((item, idx) => (
                  <div key={`${item.timestamp}_${idx}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">
                        {item.deviceName || 'Web Device'}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {item.ip} {item.country ? `· ${item.country}` : ''}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap">
                      {item.time}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
