import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/Header';
import { buildThreeLevelTeamSummary } from '../utils/referralTree';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Copy,
  Headphones,
  Image as ImageIcon,
  Percent,
  PhoneCall,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  X
} from 'lucide-react';

// 1. /partners-reward
const PARTNER_REWARD_RULES = [
  { condition: '1st deposit ≥ ৳300', bonus: '৳58.00' },
  { condition: '1st deposit ≥ ৳1,000', bonus: '৳188.00' },
  { condition: '1st deposit ≥ ৳5,000', bonus: '৳688.00' },
  { condition: '1st deposit ≥ ৳10,000', bonus: '৳1,888.00' }
];

export const PartnerRewards: React.FC = () => {
  const { user, allUsers, referrals, adminSettings, copyInviteLink, getInviteLink, goBack, setActiveTab } =
    useApp();
  const [showRecords, setShowRecords] = useState(false);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const team = useMemo(
    () => buildThreeLevelTeamSummary(user, allUsers, referrals, tzOffset),
    [user, allUsers, referrals, tzOffset]
  );

  const qualifiedDirect = useMemo(
    () => team.level1.filter((m) => m.depositAmount >= 300),
    [team.level1]
  );

  const l1Bonus = useMemo(
    () => +team.level1.reduce((sum, m) => sum + Number(m.commission || 0), 0).toFixed(2),
    [team.level1]
  );

  const inviteLink = getInviteLink();

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header title="Partner rewards" showBack onBack={() => goBack('promotion')} />

      <div className="p-4 space-y-3.5 max-w-md mx-auto">
        {/* Top Hero Banner with Live Level-1 Bonus */}
        <div className="relative rounded-3xl overflow-hidden shadow-md border border-violet-500/25 bg-[#08080C]">
          <img
            src="/assets/media/image_9fd0d214.png"
            alt="Invite friends to get max rewards"
            referrerPolicy="no-referrer"
            className="w-full h-auto block select-none"
          />
          <div className="absolute left-[58.5%] right-[7%] top-[56%] bottom-[22%] flex items-center justify-center pointer-events-none">
            <span className="text-white font-black text-base sm:text-xl tracking-tight drop-shadow-sm tabular-nums">
              ৳{l1Bonus.toFixed(2)}
            </span>
          </div>
        </div>

        {/* 3 Stacked Summary Rows */}
        <div className="space-y-2.5">
          <div className="bg-[#0D0D12] rounded-2xl px-4 py-3.5 border border-white/[0.09] shadow-2xs flex items-center justify-between text-xs sm:text-sm">
            <span className="font-semibold text-zinc-400">Invitation count</span>
            <span className="font-black text-zinc-100 tabular-nums">{team.level1.length}</span>
          </div>

          <div className="bg-[#0D0D12] rounded-2xl px-4 py-3.5 border border-white/[0.09] shadow-2xs flex items-center justify-between text-xs sm:text-sm">
            <span className="font-semibold text-zinc-400">Effective Invitation count</span>
            <span className="font-black text-emerald-400 tabular-nums">{qualifiedDirect.length}</span>
          </div>

          <div className="bg-[#0D0D12] rounded-2xl px-4 py-3.5 border border-white/[0.09] shadow-2xs flex items-center justify-between text-xs sm:text-sm">
            <span className="font-semibold text-zinc-400">Invitation total bonus</span>
            <span className="font-black text-rose-500 tabular-nums">৳{l1Bonus.toFixed(2)}</span>
          </div>
        </div>

        {/* Centered Invitation Record Toggle */}
        <div className="pt-0.5 flex justify-center">
          <button
            type="button"
            onClick={() => setShowRecords((v) => !v)}
            className="px-4 py-1.5 rounded-full text-xs font-bold text-zinc-300 hover:text-violet-300 inline-flex items-center gap-1 transition-colors"
          >
            <span>Invitation record</span>
            {showRecords ? (
              <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <span className="text-slate-400 tracking-tighter font-extrabold">&gt;&gt;</span>
            )}
          </button>
        </div>

        {/* Collapsible Direct Invite Records */}
        {showRecords && (
          <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black text-zinc-100">Direct Partners (Level 1)</h2>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('subordinate-data');
                  window.location.hash = '#/subordinate-data';
                }}
                className="text-[11px] font-bold text-violet-400 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Full Team</span>
                <ChevronDown className="w-3 h-3 -rotate-90" />
              </button>
            </div>
            {team.level1.length === 0 ? (
              <div className="text-center py-4 text-xs text-slate-400">
                No direct partners yet. Share your invitation link below!
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {team.level1.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-[#111117] border border-white/[0.09]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-extrabold text-zinc-100 truncate">{m.nickname}</div>
                      <div className="text-[10px] text-zinc-400">
                        UID: {m.uid} · {m.phone}
                      </div>
                    </div>
                    <div className="text-right tabular-nums flex-shrink-0">
                      <div className="text-xs font-black text-zinc-100">৳{m.depositAmount.toFixed(2)}</div>
                      <div className="text-[10px] font-bold text-emerald-400">+৳{m.commission.toFixed(2)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INVITATION LINK Copy Pill */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1 h-4 rounded-full bg-gradient-to-b from-[#13131C] to-[#21173D]" />
            <h2 className="text-xs font-black tracking-wide text-zinc-100 uppercase">
              INVITATION LINK
            </h2>
          </div>

          <div className="bg-[#0D0D12] rounded-full border border-white/[0.09] shadow-2xs flex items-center overflow-hidden pl-4">
            <span className="flex-1 text-xs font-medium text-zinc-300 truncate select-all pr-2">
              {inviteLink}
            </span>
            <button
              type="button"
              onClick={copyInviteLink}
              className="h-11 px-6 bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-black text-xs flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-95 transition-all flex-shrink-0"
              aria-label="Copy invitation link"
            >
              <Copy className="w-4 h-4" />
              <span>Copy</span>
            </button>
          </div>
        </div>

        {/* Invitation Rules Card */}
        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-violet-500/12 border border-violet-500/28 text-violet-400 flex items-center justify-center">
              <BookOpen className="w-3.5 h-3.5" />
            </div>
            <h3 className="text-sm font-black text-zinc-100">Invitation rules</h3>
          </div>

          <p className="text-xs font-semibold text-zinc-300">
            If you invites player A, with in <span className="text-rose-500 font-black">0</span> Day
          </p>

          {/* Pill Header */}
          <div className="rounded-full bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white py-2.5 px-4 grid grid-cols-2 items-center text-center text-xs font-extrabold shadow-xs">
            <span className="border-r border-white/25 pr-2">When Player A</span>
            <span className="pl-2">You get bonus</span>
          </div>

          <p className="text-[11px] font-black text-rose-500">
            Each deposit is eligible for only one bonus.
          </p>

          <div className="rounded-2xl border border-white/[0.09] overflow-hidden divide-y divide-white/[0.06] text-xs">
            {PARTNER_REWARD_RULES.map((row) => (
              <div key={row.condition} className="grid grid-cols-2 text-center py-2.5 px-3 bg-[#111117]/50">
                <span className="font-bold text-zinc-300">{row.condition}</span>
                <span className="font-black text-violet-400 tabular-nums">{row.bonus}</span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 pt-1 text-[11.5px] text-zinc-400 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="text-rose-500 text-xs mt-0.5 flex-shrink-0">◆</span>
              <p>
                eg: Player A 1st deposit and turnover, if minimum threshold is not met you can&apos;t get bonus
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-rose-500 text-xs mt-0.5 flex-shrink-0">◆</span>
              <p>
                the reward has no limitation, the more you invited the more rewards you will get it
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-rose-500 text-xs mt-0.5 flex-shrink-0">◆</span>
              <p>
                If the conditions are met the rewards will be automatically credited to player&apos;s balance
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// 2. /subordinate-data
export const SubordinateData: React.FC = () => {
  const { user, allUsers, referrals, adminSettings, goBack } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week'>('all');

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const team = useMemo(
    () => buildThreeLevelTeamSummary(user, allUsers, referrals, tzOffset),
    [user, allUsers, referrals, tzOffset]
  );

  const todayStr = useMemo(
    () => new Date(Date.now() + tzOffset * 60000).toISOString().slice(0, 10),
    [tzOffset]
  );

  const weekStartMs = useMemo(() => {
    const localNow = new Date(Date.now() + tzOffset * 60000);
    const dayOfWeek = localNow.getUTCDay();
    const daysSinceMonday = (dayOfWeek + 6) % 7;
    return (
      Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate() - daysSinceMonday) -
      tzOffset * 60000
    );
  }, [tzOffset]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return team.allLevels.filter((m) => {
      if (levelFilter !== 'all' && m.level !== levelFilter) return false;
      if (dateFilter === 'today' && !String(m.registrationDate || '').startsWith(todayStr)) return false;
      if (dateFilter === 'week') {
        const s = String(m.registrationDate || '').trim();
        const ms = s ? Date.parse(s.includes('T') ? s : s.replace(' ', 'T')) : 0;
        if (!Number.isFinite(ms) || ms < weekStartMs) return false;
      }
      if (q) {
        const hay = `${m.uid} ${m.phone} ${m.nickname} ${m.viaName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [team.allLevels, levelFilter, dateFilter, searchQuery, todayStr, weekStartMs]);

  const totalDeposit = filtered.reduce((s, m) => s + Number(m.depositAmount || 0), 0);
  const totalCommission = filtered.reduce((s, m) => s + Number(m.commission || 0), 0);
  const depositCount = filtered.filter((m) => m.depositAmount > 0).length;

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header title="Subordinate data" showBack onBack={() => goBack('promotion')} />

      <div className="p-4 space-y-3.5">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search subordinate UID, phone, or nickname..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#0D0D12] border border-white/[0.09] text-xs font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap gap-2">
          <div className="flex-1 min-w-[200px] grid grid-cols-4 gap-1 p-1 bg-[#0D0D12] rounded-xl border border-white/[0.09]">
            {[
              { k: 'all' as const, label: `All (${team.allLevels.length})` },
              { k: 1 as const, label: `L1 (${team.level1.length})` },
              { k: 2 as const, label: `L2 (${team.level2.length})` },
              { k: 3 as const, label: `L3 (${team.level3.length})` }
            ].map((item) => (
              <button
                key={String(item.k)}
                type="button"
                onClick={() => setLevelFilter(item.k)}
                className={`py-1.5 rounded-lg text-[11px] font-black transition-all tabular-nums ${
                  levelFilter === item.k
                    ? 'bg-[#13131C] text-white shadow-2xs'
                    : 'text-zinc-400 hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#0D0D12] rounded-xl border border-white/[0.09]">
            {[
              { k: 'all' as const, label: 'All Time' },
              { k: 'week' as const, label: 'This Week' },
              { k: 'today' as const, label: 'Today' }
            ].map((d) => (
              <button
                key={d.k}
                type="button"
                onClick={() => setDateFilter(d.k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-all whitespace-nowrap ${
                  dateFilter === d.k
                    ? 'bg-cyan-600 text-white'
                    : 'text-zinc-400 hover:bg-white/[0.06]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Card */}
        <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] rounded-3xl p-4 text-white grid grid-cols-3 gap-2 text-center shadow-sm tabular-nums">
          <div>
            <div className="text-[10px] text-violet-300 font-semibold">Depositors</div>
            <div className="text-lg font-black mt-0.5">{depositCount}</div>
          </div>
          <div className="border-x border-white/15">
            <div className="text-[10px] text-violet-300 font-semibold">Deposit Total</div>
            <div className="text-lg font-black mt-0.5">৳{totalDeposit.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[10px] text-violet-300 font-semibold">Commission</div>
            <div className="text-lg font-black text-emerald-300 mt-0.5">৳{totalCommission.toFixed(2)}</div>
          </div>
        </div>

        {/* Member List */}
        <div className="bg-[#0D0D12] rounded-3xl p-3.5 border border-white/[0.09] shadow-2xs space-y-2.5">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              No subordinate records found matching your filter.
            </div>
          ) : (
            filtered.map((m) => (
              <div
                key={`${m.level}_${m.id}`}
                className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-zinc-100 flex items-center gap-2 flex-wrap">
                    <span className="truncate">{m.nickname}</span>
                    <span className="text-[10px] font-bold text-violet-400">Level {m.level}</span>
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-0.5 tabular-nums">
                    UID: {m.uid} · {m.phone}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Joined: {m.registrationDate}
                    {m.viaName ? ` · Via: ${m.viaName}` : ''}
                  </div>
                </div>
                <div className="text-right tabular-nums flex-shrink-0">
                  <div className="text-xs font-black text-zinc-100">৳{m.depositAmount.toFixed(2)}</div>
                  <div className="text-[10.5px] font-bold text-emerald-400 mt-0.5">
                    +৳{m.commission.toFixed(2)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// 3. /commission-detail (and /commission-detai)
export const CommissionDetail: React.FC = () => {
  const { user, allUsers, referrals, transactions, adminSettings, goBack } = useApp();

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const team = useMemo(
    () => buildThreeLevelTeamSummary(user, allUsers, referrals, tzOffset),
    [user, allUsers, referrals, tzOffset]
  );

  const l1Commission = team.level1.reduce((s, m) => s + m.commission, 0);
  const l2Commission = team.level2.reduce((s, m) => s + m.commission, 0);
  const l3Commission = team.level3.reduce((s, m) => s + m.commission, 0);

  const commissionTxs = useMemo(() => {
    return transactions.filter(
      (t) =>
        t.userId === user.id &&
        (String(t.type || '').toLowerCase().includes('commission') ||
          String(t.type || '').toLowerCase().includes('referral') ||
          String(t.title || '').toLowerCase().includes('commission') ||
          String(t.title || '').toLowerCase().includes('rebate'))
    );
  }, [transactions, user.id]);

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header title="Commission detail" showBack onBack={() => goBack('promotion')} />

      <div className="p-4 space-y-4">
        <div className="bg-gradient-to-br from-[#08080C] via-[#101018] to-[#13131C] rounded-3xl p-5 text-white shadow-md">
          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <div className="text-[11px] font-semibold text-violet-300">Total Commission</div>
              <div className="text-2xl font-black mt-1">৳{team.totalCommission.toFixed(2)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-violet-300">Yesterday Commission</div>
              <div className="text-2xl font-black text-emerald-300 mt-1">
                ৳{team.yesterdayCommission.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/15 text-center tabular-nums">
            <div>
              <div className="text-[10px] text-violet-300">L1 (0.60%)</div>
              <div className="text-sm font-black mt-0.5">৳{l1Commission.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] text-violet-300">L2 (0.18%)</div>
              <div className="text-sm font-black mt-0.5">৳{l2Commission.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] text-violet-300">L3 (0.05%)</div>
              <div className="text-sm font-black mt-0.5">৳{l3Commission.toFixed(2)}</div>
            </div>
          </div>
        </div>

        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-3">
          <h2 className="text-sm font-black text-zinc-100 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-violet-400" />
            <span>Commission Earnings Ledger</span>
          </h2>

          {commissionTxs.length === 0 && team.allLevels.filter((m) => m.commission > 0).length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              No commission payouts recorded yet. Invite players using your code to earn daily commission!
            </div>
          ) : (
            <div className="space-y-2">
              {commissionTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-2xl bg-[#111117] border border-white/[0.09] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-zinc-100 truncate">{tx.title}</div>
                    <div className="text-[10px] text-zinc-400 truncate">{tx.detail || tx.time}</div>
                  </div>
                  <div className="text-right tabular-nums flex-shrink-0">
                    <div className="text-xs font-black text-emerald-400">+৳{Math.abs(tx.amount).toFixed(2)}</div>
                    <div className="text-[10px] text-slate-400">{tx.time}</div>
                  </div>
                </div>
              ))}

              {team.allLevels
                .filter((m) => m.commission > 0)
                .map((m) => (
                  <div
                    key={`com_${m.level}_${m.id}`}
                    className="p-3 rounded-2xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-zinc-100">
                        Level {m.level} Subordinate Commission
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        UID: {m.uid} · {m.nickname} · {m.registrationDate}
                      </div>
                    </div>
                    <div className="text-right tabular-nums flex-shrink-0">
                      <div className="text-xs font-black text-emerald-400">+৳{m.commission.toFixed(2)}</div>
                      <div className="text-[10px] text-slate-400">Deposited ৳{m.depositAmount.toFixed(0)}</div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 4. /agent-line-customer-service (and /agent-line-service)
const AGENT_QUICK_STARTERS = [
  'Agent Commission Inquiry',
  'Subordinate Tracking Issue',
  'Partner Reward Claim',
  'Team VIP Rebate Check'
];

export const AgentLineService: React.FC = () => {
  const { user, supportMessages, sendSupportMessage, syncServerDataNow, goBack, setActiveTab, showToast } = useApp();

  const [chatOpen, setChatOpen] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isSendingPhoto, setIsSendingPhoto] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user.isLoggedIn || !user.id) {
      setActiveTab('login');
      return;
    }
    syncServerDataNow().catch(() => {});
  }, [user.isLoggedIn, user.id, setActiveTab, syncServerDataNow]);

  const agentMessages = useMemo(() => {
    if (!user.isLoggedIn || !user.id) return [];
    return supportMessages.filter((m) => m.userId === user.id && m.channel === 'agent_line');
  }, [supportMessages, user.isLoggedIn, user.id]);

  useEffect(() => {
    if (agentMessages.length > 0 && !chatOpen) {
      // Keep banner view initially until user clicks LIVE CHAT, unless sending
    }
  }, [agentMessages.length, chatOpen]);

  useEffect(() => {
    if (chatOpen) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [chatOpen, agentMessages.length]);

  const handleSend = async (overrideText?: string, imageUrl?: string) => {
    if (!user.isLoggedIn || !user.id) {
      showToast('Please log in first!');
      setActiveTab('login');
      return;
    }
    const text = (overrideText ?? inputMessage).trim();
    if (!text && !imageUrl) return;
    if (!overrideText) setInputMessage('');
    setIsSending(true);
    try {
      await sendSupportMessage({
        userId: user.id,
        userUid: user.uid || user.id,
        userNickname: user.nickname || user.phone || 'Member',
        userPhone: user.phone || user.email || '',
        sender: 'user',
        channel: 'agent_line',
        text,
        imageUrl
      });
    } finally {
      setIsSending(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsSendingPhoto(true);
    try {
      const steps: Array<[number, number]> = [
        [720, 0.72],
        [520, 0.62],
        [400, 0.5]
      ];
      let dataUrl = '';
      for (const [maxDim, quality] of steps) {
        dataUrl = await compressImageFileToDataUrl(file, maxDim, quality);
        if (dataUrl.length <= 280000) break;
      }
      if (!dataUrl || dataUrl.length > 340000) {
        showToast('Image too large even after compression');
        return;
      }
      await handleSend('', dataUrl);
      showToast('Image sent to Agent Line Support!');
    } catch {
      showToast('Failed to send photo');
    } finally {
      setIsSendingPhoto(false);
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col pb-8">
      <Header title="Agent line customer service" showBack onBack={() => goBack('promotion')} />

      <div className="flex-1 flex flex-col p-4 max-w-md w-full mx-auto space-y-4">
        {/* Official Agent Line Banner Image */}
        <div className="rounded-3xl overflow-hidden border border-violet-500/28 shadow-sm bg-gradient-to-br from-[#08080C] to-[#13131C]">
          <img
            src="/assets/media/image_2156c943.png"
            alt="DESHI WIN Agent line customer service"
            referrerPolicy="no-referrer"
            className="w-full h-52 object-cover object-top block"
          />
        </div>

        {/* Dedicated Call-icon LIVE CHAT Button */}
        {!chatOpen ? (
          <div className="bg-[#0D0D12] rounded-3xl p-5 border border-white/[0.09] shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 flex items-center justify-center flex-shrink-0">
                <Headphones className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-black text-zinc-100">Agent Line Customer Service</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  24/7 dedicated support desk for agency partners, commissions &amp; team rebates.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#111117] border border-white/[0.09] px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-violet-400" />
                <span>Verified Agent UID</span>
              </span>
              <span className="font-mono font-black text-violet-400">{user.uid || user.id}</span>
            </div>

            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="w-full min-h-[52px] py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white font-black text-sm shadow-md hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5"
            >
              <PhoneCall className="w-5 h-5" />
              <span>LIVE CHAT</span>
            </button>

            {agentMessages.length > 0 && (
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="w-full py-2.5 rounded-xl bg-violet-500/12 border border-violet-500/28 text-violet-400 text-xs font-bold hover:bg-violet-500/25 transition-colors"
              >
                Continue Conversation ({agentMessages.length} message{agentMessages.length > 1 ? 's' : ''})
              </button>
            )}
          </div>
        ) : (
          <div className="flex-1 bg-[#0D0D12] rounded-3xl border border-white/[0.09] shadow-xs flex flex-col min-h-[410px] max-h-[62vh] overflow-hidden">
            {/* Messenger Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-white/15 border border-white/25 flex items-center justify-center flex-shrink-0">
                  <PhoneCall className="w-4 h-4 text-violet-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black truncate">Agent Line Live Chat</div>
                  <div className="text-[10px] text-violet-300 font-semibold truncate">
                    DESHI WIN Agency Desk · UID {user.uid || user.id}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
                aria-label="Minimize chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#09090D]">
              {agentMessages.length === 0 ? (
                <div className="text-center py-6 px-3 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-500/28 flex items-center justify-center mx-auto">
                    <PhoneCall className="w-6 h-6 text-violet-400" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-black text-zinc-100">
                      Connected to Agent Line Support
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Send text messages or attach screenshots directly. Every message &amp; photo goes live to our Admin Agent Desk.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {AGENT_QUICK_STARTERS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => handleSend(starter)}
                        className="px-2.5 py-1.5 rounded-full bg-violet-500/12 hover:bg-violet-500/25 border border-violet-500/28 text-[10px] font-bold text-violet-400 active:scale-95 transition-all"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                agentMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {m.sender === 'admin' && (
                      <span className="text-[10px] font-black text-violet-400 mb-0.5 px-1">
                        {m.repliedByRole === 'mentor'
                          ? `Agent Mentor · ${m.repliedByName || 'Desk'}`
                          : 'DESHI WIN Agent Support'}
                      </span>
                    )}
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed shadow-2xs space-y-2 ${
                        m.sender === 'user'
                          ? 'bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white rounded-tr-xs'
                          : 'bg-[#0D0D12] text-zinc-100 border border-white/[0.09] rounded-tl-xs'
                      }`}
                    >
                      {m.imageUrl && (
                        <img
                          src={m.imageUrl}
                          alt="Agent attachment"
                          referrerPolicy="no-referrer"
                          onClick={() => setZoomImageUrl(m.imageUrl!)}
                          className="max-w-[200px] max-h-[200px] rounded-xl object-cover cursor-pointer border border-white/30"
                        />
                      )}
                      {m.text && <div className="break-words whitespace-pre-line">{m.text}</div>}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                      {m.timestamp
                        ? new Date(m.timestamp).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false
                          })
                        : m.time}
                    </span>
                  </div>
                ))
              )}
              <div ref={bottomAnchorRef} />
            </div>

            {/* Messenger Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3 border-t border-white/[0.09] bg-[#0D0D12] flex items-center gap-2"
            >
              <label
                title="Send photo from gallery"
                className={`w-10 h-10 rounded-2xl bg-violet-500/12 border border-violet-500/28 text-violet-400 flex items-center justify-center cursor-pointer hover:bg-violet-500/25 active:scale-95 flex-shrink-0 ${
                  isSendingPhoto ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Type message to Agent Support..."
                className="flex-1 bg-[#111117] border border-white/[0.09] rounded-2xl px-3.5 py-2.5 text-xs font-medium text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <button
                type="submit"
                disabled={isSending || !inputMessage.trim()}
                className="w-10 h-10 rounded-2xl bg-gradient-to-r from-[#13131C] via-[#1E1638] to-[#21173D] text-white flex items-center justify-center shadow-xs active:scale-95 flex-shrink-0 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomImageUrl}
            alt="Zoomed"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};

// 5. /rebate-ratio
const REBATE_CATEGORIES = [
  {
    id: 'lottery',
    label: 'Lottery / WinGo',
    rows: [
      { level: 'Level 1 (Direct)', rate: '0.60%', note: 'Every valid lottery bet by direct referrals' },
      { level: 'Level 2 (Team)', rate: '0.18%', note: 'Every valid lottery bet by L2 team members' },
      { level: 'Level 3 (Extended)', rate: '0.05%', note: 'Every valid lottery bet by L3 team members' }
    ]
  },
  {
    id: 'crash',
    label: 'Aviator & Crash',
    rows: [
      { level: 'Level 1 (Direct)', rate: '0.65%', note: 'Aviator, Lucky Jet, Plane & Mines rounds' },
      { level: 'Level 2 (Team)', rate: '0.20%', note: 'L2 Crash & Mines total turnover' },
      { level: 'Level 3 (Extended)', rate: '0.06%', note: 'L3 Crash & Mines total turnover' }
    ]
  },
  {
    id: 'casino',
    label: 'Casino & Slots',
    rows: [
      { level: 'Level 1 (Direct)', rate: '0.70%', note: 'Live casino tables & slot spins' },
      { level: 'Level 2 (Team)', rate: '0.22%', note: 'L2 casino & slots turnover' },
      { level: 'Level 3 (Extended)', rate: '0.08%', note: 'L3 casino & slots turnover' }
    ]
  },
  {
    id: 'trading',
    label: 'Trading & Sports',
    rows: [
      { level: 'Level 1 (Direct)', rate: '0.55%', note: 'Binary, Gold, Ludo & Sports bets' },
      { level: 'Level 2 (Team)', rate: '0.15%', note: 'L2 trading & sports stakes' },
      { level: 'Level 3 (Extended)', rate: '0.05%', note: 'L3 trading & sports stakes' }
    ]
  }
];

export const RebateRatio: React.FC = () => {
  const { user, goBack } = useApp();
  const [selectedCat, setSelectedCat] = useState('lottery');
  const activeCategory = REBATE_CATEGORIES.find((c) => c.id === selectedCat) || REBATE_CATEGORIES[0];

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header title="Rebate ratio" showBack onBack={() => goBack('promotion')} />

      <div className="p-4 space-y-4">
        <div className="bg-gradient-to-r from-[#08080C] via-[#101018] to-[#13131C] rounded-3xl p-5 text-white shadow-sm flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-violet-300 uppercase">Current Agency Rank</div>
            <div className="text-2xl font-black mt-0.5">VIP {user.vipLevel}</div>
            <div className="text-[11px] text-zinc-300 mt-1">
              Base L1 Bonus Rate: {(0.5 + (user.vipLevel || 0) * 0.05).toFixed(2)}%
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center flex-shrink-0">
            <Percent className="w-6 h-6 text-violet-300" />
          </div>
        </div>

        {/* Category Switcher */}
        <div className="grid grid-cols-2 gap-2">
          {REBATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`py-2.5 px-3 rounded-2xl text-xs font-black border transition-all ${
                selectedCat === cat.id
                  ? 'bg-[#13131C] text-white border-[#13131C] shadow-xs'
                  : 'bg-[#0D0D12] text-zinc-300 border-white/[0.09] hover:border-cyan-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Selected Category Rates */}
        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-zinc-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-violet-400" />
              <span>{activeCategory.label} Rebate Rates</span>
            </h2>
            <span className="text-[10px] font-bold text-violet-400">3-Level Payout</span>
          </div>

          <div className="space-y-2.5">
            {activeCategory.rows.map((r) => (
              <div
                key={r.level}
                className="p-3.5 rounded-2xl bg-[#111117] border border-white/[0.09] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-black text-zinc-100">{r.level}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{r.note}</div>
                </div>
                <div className="text-base font-black text-violet-400 tabular-nums flex-shrink-0">
                  {r.rate}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Agency VIP Boost Table */}
        <div className="bg-[#0D0D12] rounded-3xl p-4 border border-white/[0.09] shadow-2xs space-y-3">
          <h3 className="text-sm font-black text-zinc-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-400" />
            <span>VIP Agency Tier Bonus</span>
          </h3>
          <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
            {[
              { tier: 'VIP 0-2', l1: '0.60%', team: '0.83%' },
              { tier: 'VIP 3-5', l1: '0.75%', team: '1.05%' },
              { tier: 'VIP 6-10', l1: '0.95%', team: '1.35%' }
            ].map((v) => (
              <div key={v.tier} className="p-3 rounded-2xl bg-violet-500/15 border border-violet-500/25">
                <div className="font-black text-zinc-100">{v.tier}</div>
                <div className="text-[10px] text-zinc-400 mt-1">L1: {v.l1}</div>
                <div className="text-[11px] font-black text-violet-400 mt-0.5">Total: {v.team}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// 6. /invitation-records (Light Mode Daily Invitation Records)
export const InvitationRecords: React.FC = () => {
  const { user, allUsers, referrals, depositRequests, adminSettings, language, goBack } = useApp();
  const [dayMode, setDayMode] = useState<'all' | 'today' | 'yesterday' | 'custom'>('today');
  const [selectedDate, setSelectedDate] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);

  const tzOffset =
    typeof adminSettings.timezoneOffsetMinutes === 'number' ? adminSettings.timezoneOffsetMinutes : 360;

  const todayStr = useMemo(
    () => new Date(Date.now() + tzOffset * 60000).toISOString().slice(0, 10),
    [tzOffset]
  );
  const yesterdayStr = useMemo(
    () => new Date(Date.now() + tzOffset * 60000 - 86400000).toISOString().slice(0, 10),
    [tzOffset]
  );

  const team = useMemo(
    () => buildThreeLevelTeamSummary(user, allUsers, referrals, tzOffset, depositRequests),
    [user, allUsers, referrals, tzOffset, depositRequests]
  );

  const activeDateTarget =
    dayMode === 'today'
      ? todayStr
      : dayMode === 'yesterday'
      ? yesterdayStr
      : dayMode === 'custom'
      ? selectedDate
      : '';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...team.allLevels]
      .filter((m) => {
        if (levelFilter !== 'all' && m.level !== levelFilter) return false;
        const regDay = String(m.registeredAtFull || m.registrationDate || '').slice(0, 10);
        if (activeDateTarget && regDay !== activeDateTarget) return false;
        if (q) {
          const hay = `${m.uid} ${m.nickname} ${m.phone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.registeredAtFull || '').localeCompare(String(a.registeredAtFull || '')));
  }, [team.allLevels, levelFilter, activeDateTarget, searchQuery]);

  const dailySummary = useMemo(() => {
    let depositors = 0;
    let totalDep = 0;
    let totalTurn = 0;
    for (const m of filtered) {
      const depSum = Math.max(
        m.depositAmount || 0,
        (m.firstDepositAmount || 0) + (m.secondDepositAmount || 0) + (m.thirdDepositAmount || 0)
      );
      if (depSum > 0) depositors++;
      totalDep += depSum;
      totalTurn += m.turnoverAmount || 0;
    }
    return {
      users: filtered.length,
      depositors,
      depositTotal: +totalDep.toFixed(2),
      turnoverTotal: +totalTurn.toFixed(2)
    };
  }, [filtered]);

  const visibleMembers = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  const groupedByDay = useMemo(() => {
    const groups = new Map<string, { date: string; members: typeof visibleMembers; depositTotal: number }>();
    for (const m of visibleMembers) {
      const day = String(m.registeredAtFull || m.registrationDate || '').slice(0, 10) || todayStr;
      let g = groups.get(day);
      if (!g) {
        g = { date: day, members: [], depositTotal: 0 };
        groups.set(day, g);
      }
      g.members.push(m);
      g.depositTotal += Math.max(
        m.depositAmount || 0,
        (m.firstDepositAmount || 0) + (m.secondDepositAmount || 0) + (m.thirdDepositAmount || 0)
      );
    }
    return Array.from(groups.values());
  }, [visibleMembers, todayStr]);

  const isBn = language === 'bn';
  const labels = {
    title: isBn ? 'আমন্ত্রণের রেকর্ড' : 'Invitation records',
    allDays: isBn ? 'সব দিন' : 'All Days',
    today: isBn ? 'আজ' : 'Today',
    yesterday: isBn ? 'গতকাল' : 'Yesterday',
    registration: isBn ? 'নিবন্ধন' : 'Registration',
    firstDep: isBn ? 'প্রথম ডিপোজিট পরিমাণ' : '1st Deposit Amount',
    secondDep: isBn ? 'দ্বিতীয় ডিপোজিট পরিমাণ' : '2nd Deposit Amount',
    thirdDep: isBn ? 'তৃতীয় ডিপোজিট পরিমাণ' : '3rd Deposit Amount',
    bonus: isBn ? 'বোনাস' : 'Bonus',
    turnover: isBn ? 'লেনদেনের পরিমাণ' : 'Transaction Amount',
    ongoing: isBn ? 'চলমান' : 'Ongoing',
    eligible: isBn ? 'সম্পন্ন' : 'Completed',
    dailyUsers: isBn ? 'দৈনিক ইউজার' : 'Daily Users',
    depositors: isBn ? 'ডিপোজিট ইউজার' : 'Depositors',
    depTotal: isBn ? 'ডিপোজিট মোট' : 'Deposit Total',
    turnTotal: isBn ? 'মোট লেনদেন' : 'Turnover Total',
    empty: isBn ? 'এই তারিখে কোনো আমন্ত্রণের রেকর্ড পাওয়া যায়নি।' : 'No invitation records found for this day.',
    searchPh: isBn ? 'UID বা নাম দিয়ে খুঁজুন...' : 'Search by UID or nickname...',
    loadMore: isBn ? 'আরও দেখুন' : 'Show More'
  };

  const formatDayHeading = (d: string) => {
    if (d === todayStr) return `${d} · ${labels.today}`;
    if (d === yesterdayStr) return `${d} · ${labels.yesterday}`;
    return d;
  };

  const getBonusText = (depositVal: number) => {
    if (depositVal > 0) {
      return { text: labels.eligible, active: true };
    }
    return { text: labels.ongoing, active: false };
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 pb-24">
      <Header title={labels.title} showBack onBack={() => goBack('promotion')} />

      <div className="p-4 space-y-3.5 max-w-md mx-auto">
        {/* Daily Controls & Search Card (Light Mode) */}
        <div className="bg-[#0D0D12] rounded-3xl p-3.5 border border-white/[0.09] shadow-2xs space-y-3">
          {/* Quick Date Tabs + Native Date Picker */}
          <div className="flex items-center gap-1.5">
            <div className="flex-1 grid grid-cols-3 gap-1 p-1 bg-[#16161F] rounded-xl">
              {[
                { key: 'all' as const, label: labels.allDays },
                { key: 'today' as const, label: labels.today },
                { key: 'yesterday' as const, label: labels.yesterday }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setDayMode(t.key);
                    setSelectedDate('');
                    setVisibleLimit(40);
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-black transition-all whitespace-nowrap ${
                    dayMode === t.key
                      ? 'bg-[#13131C] text-white shadow-2xs'
                      : 'text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <label className="relative flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-violet-500/12 border border-violet-500/28 text-violet-400 cursor-pointer hover:bg-violet-500/25 transition-colors">
              <CalendarDays className="w-4 h-4 pointer-events-none" />
              <input
                type="date"
                value={selectedDate || activeDateTarget}
                max={todayStr}
                aria-label="Filter by date"
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    setSelectedDate(val);
                    setDayMode('custom');
                  } else {
                    setSelectedDate('');
                    setDayMode('all');
                  }
                  setVisibleLimit(40);
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>

          {dayMode === 'custom' && selectedDate && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-violet-500/12 border border-violet-500/28 text-xs">
              <span className="font-bold text-violet-400 tabular-nums">
                {isBn ? 'নির্বাচিত তারিখ:' : 'Selected Date:'} {selectedDate}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate('');
                  setDayMode('all');
                }}
                className="font-black text-violet-400 hover:underline"
              >
                {isBn ? 'সব দেখুন' : 'Reset'}
              </button>
            </div>
          )}

          {/* Level Tabs + Search */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { k: 'all' as const, label: `${isBn ? 'সব' : 'All'} (${team.allLevels.length})` },
              { k: 1 as const, label: `L1 (${team.level1.length})` },
              { k: 2 as const, label: `L2 (${team.level2.length})` },
              { k: 3 as const, label: `L3 (${team.level3.length})` }
            ].map((lv) => (
              <button
                key={String(lv.k)}
                type="button"
                onClick={() => {
                  setLevelFilter(lv.k);
                  setVisibleLimit(40);
                }}
                className={`min-h-[34px] rounded-xl text-[11px] font-black border transition-all tabular-nums ${
                  levelFilter === lv.k
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-[#111117] text-zinc-400 border-white/[0.09] hover:bg-white/[0.09]'
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(40);
              }}
              placeholder={labels.searchPh}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#111117] border border-white/[0.09] text-xs font-semibold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </div>

        {/* Light-Mode Daily Summary Strip */}
        <div className="bg-[#0D0D12] rounded-3xl p-3.5 border border-white/[0.09] shadow-2xs grid grid-cols-2 gap-2.5 text-center tabular-nums">
          <div className="rounded-2xl bg-[#111117] border border-white/[0.06] p-2.5">
            <div className="text-[11px] font-semibold text-zinc-400">{labels.dailyUsers}</div>
            <div className="text-base font-black text-zinc-100 mt-0.5">{dailySummary.users}</div>
          </div>
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/20 p-2.5">
            <div className="text-[11px] font-semibold text-zinc-400">{labels.depositors}</div>
            <div className="text-base font-black text-emerald-400 mt-0.5">{dailySummary.depositors}</div>
          </div>
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/20 p-2.5">
            <div className="text-[11px] font-semibold text-zinc-400">{labels.depTotal}</div>
            <div className="text-base font-black text-rose-400 mt-0.5">
              ৳{dailySummary.depositTotal.toFixed(2)}
            </div>
          </div>
          <div className="rounded-2xl bg-amber-500/15 border border-amber-500/20 p-2.5">
            <div className="text-[11px] font-semibold text-zinc-400">{labels.turnTotal}</div>
            <div className="text-base font-black text-amber-600 mt-0.5">
              ৳{dailySummary.turnoverTotal.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Grouped Daily Member Cards (Light-Mode Adaptation of 2nd Screenshot) */}
        {groupedByDay.length === 0 ? (
          <div className="bg-[#0D0D12] rounded-3xl p-10 border border-white/[0.09] text-center space-y-2 shadow-2xs">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-zinc-400">{labels.empty}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByDay.map((group) => (
              <div key={group.date} className="space-y-2.5">
                {/* Daily Group Header */}
                <div className="flex items-center justify-between px-2">
                  <span className="text-xs font-black text-zinc-100 tracking-tight tabular-nums">
                    {formatDayHeading(group.date)}
                  </span>
                  <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                    {group.members.length} {isBn ? 'জন' : 'users'} · ৳{group.depositTotal.toFixed(2)}
                  </span>
                </div>

                {/* Individual Invited Member Cards */}
                <div className="space-y-3">
                  {group.members.map((m) => {
                    const b1 = getBonusText(m.firstDepositAmount);
                    const b2 = getBonusText(m.secondDepositAmount);
                    const b3 = getBonusText(m.thirdDepositAmount);
                    return (
                      <div
                        key={`${m.level}_${m.id}`}
                        className="bg-[#0D0D12] rounded-2xl border border-white/[0.09] shadow-2xs p-4 space-y-2.5"
                      >
                        {/* Card Top Header: Nickname + UID */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-black text-zinc-100 truncate">
                              {m.nickname}
                            </span>
                            <span className="text-[11px] font-extrabold text-violet-400 flex-shrink-0">
                              L{m.level}
                            </span>
                          </div>
                          <span className="text-xs font-mono font-bold text-zinc-400 tabular-nums flex-shrink-0">
                            UID:{m.uid}
                          </span>
                        </div>

                        {/* Key-Value Metrics matching Reference Layout in Crisp Light Mode */}
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.registration}</span>
                            <span className="font-semibold text-zinc-100 font-mono tabular-nums">
                              {m.registeredAtFull}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.firstDep}</span>
                            <span className="font-black text-rose-400 tabular-nums">
                              ৳{(m.firstDepositAmount || 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.bonus}</span>
                            <span
                              className={`font-bold ${
                                b1.active ? 'text-emerald-400' : 'text-violet-400'
                              }`}
                            >
                              {b1.text}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.secondDep}</span>
                            <span className="font-black text-rose-400 tabular-nums">
                              ৳{(m.secondDepositAmount || 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.bonus}</span>
                            <span
                              className={`font-bold ${
                                b2.active ? 'text-emerald-400' : 'text-violet-400'
                              }`}
                            >
                              {b2.text}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.thirdDep}</span>
                            <span className="font-black text-rose-400 tabular-nums">
                              ৳{(m.thirdDepositAmount || 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-zinc-400">{labels.bonus}</span>
                            <span
                              className={`font-bold ${
                                b3.active ? 'text-emerald-400' : 'text-violet-400'
                              }`}
                            >
                              {b3.text}
                            </span>
                          </div>

                          <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-3">
                            <span className="font-semibold text-zinc-400">{labels.turnover}</span>
                            <span className="font-black text-amber-600 tabular-nums">
                              ৳{(m.turnoverAmount || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {filtered.length > visibleMembers.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 40)}
                className="w-full min-h-[44px] py-2.5 rounded-2xl bg-[#0D0D12] border border-white/[0.09] text-xs font-black text-violet-400 hover:bg-violet-500/18 active:scale-[0.99] transition-all shadow-2xs"
              >
                {labels.loadMore} ({filtered.length - visibleMembers.length})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

