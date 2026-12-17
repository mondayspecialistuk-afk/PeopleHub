import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Gift,
  Lock,
  Megaphone,
  Plus,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  createAdCampaignDraft,
  getOrInitializeReferralProfile,
  getOrInitializeWalletShell,
  listMyAdCampaignDrafts,
} from '../services/peoplehubService';
import {
  FUTURE_ECOSYSTEM_MODULES,
  type AdCampaignDraft,
  type AdObjective,
  type ReferralProfile,
  type WalletAccount,
} from '../types/monetization';
import type { PublicProfile } from '../types/peoplehub';

interface MonetizationHubViewProps {
  currentUser: PublicProfile;
}

export function MonetizationHubView({ currentUser }: MonetizationHubViewProps) {
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [referral, setReferral] = useState<ReferralProfile | null>(null);
  const [campaigns, setCampaigns] = useState<AdCampaignDraft[]>([]);
  const [loading, setLoading] = useState(true);

  const [adTitle, setAdTitle] = useState('');
  const [adObjective, setAdObjective] = useState<AdObjective>('awareness');
  const [adBudgetUsd, setAdBudgetUsd] = useState('50');
  const [savingDraft, setSavingDraft] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      getOrInitializeWalletShell(currentUser.uid),
      getOrInitializeReferralProfile(currentUser.uid),
      listMyAdCampaignDrafts(currentUser.uid),
    ])
      .then(([w, r, c]) => {
        if (!active) return;
        setWallet(w);
        setReferral(r);
        setCampaigns(c);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser.uid]);

  async function handleSaveCampaignDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!adTitle.trim()) return;
    setSavingDraft(true);
    try {
      const budgetCents = Math.max(0, Math.round(Number(adBudgetUsd || 0) * 100));
      await createAdCampaignDraft(currentUser.uid, {
        title: adTitle,
        objective: adObjective,
        budgetCents,
      });
      setAdTitle('');
      const refreshed = await listMyAdCampaignDrafts(currentUser.uid);
      setCampaigns(refreshed);
    } finally {
      setSavingDraft(false);
    }
  }

  function handleCopyReferral() {
    if (!referral) return;
    void navigator.clipboard.writeText(referral.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Creator, Ads &amp; Wallet Architecture
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              PeopleHub&apos;s monetization foundation is rule-hardened for future advertising, creator earnings, referral rewards, approved tasks, wallets, and verified payouts. No simulated earnings or fake balances are shown.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-medium text-teal-800 bg-teal-50 px-3 py-1.5 rounded-lg shrink-0">
            <ShieldCheck className="w-4 h-4" />
            Payout Rails Pending Integration
          </span>
        </div>
      </div>

      {/* Wallet & Referral Real Status Shells */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-900 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Member Wallet Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  Status: {wallet?.status === 'not_activated' ? 'Not Activated' : wallet?.status || 'Loading'}
                </p>
              </div>
            </div>
            <Lock className="w-4 h-4 text-slate-400" />
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Available Balance</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {loading ? '—' : `$${((wallet?.availableCents ?? 0) / 100).toFixed(2)}`}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Pending Settlement</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {loading ? '—' : `$${((wallet?.pendingCents ?? 0) / 100).toFixed(2)}`}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
            Withdrawals remain disabled until a licensed payment processor and identity verification flow are connected server-side. Client writes to wallet balances are blocked by Firestore security rules.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Referral Program Profile
                </h2>
                <p className="text-xs text-slate-500">
                  Status: {referral?.status === 'program_pending' ? 'Attribution Ready (Rewards Pending Launch)' : referral?.status || 'Loading'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Your Referral Code</p>
              <p className="font-mono text-base font-semibold text-purple-950">
                {referral?.code || 'Loading...'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyReferral}
              disabled={!referral}
              className="min-h-[38px] px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCode ? <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" /> : null}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Verified referrals recorded: <strong className="text-slate-900 tabular-nums">{referral?.invitedCount ?? 0}</strong>
          </p>
        </section>
      </div>

      {/* Ad Campaign Draft Builder */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-900 flex items-center justify-center">
            <Megaphone className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Advertising Campaign Drafts
            </h2>
            <p className="text-xs text-slate-500">
              Prepare campaign drafts now; billing and ad delivery activate once checkout is integrated.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveCampaignDraft} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={adTitle}
            onChange={(e) => setAdTitle(e.target.value)}
            placeholder="Campaign title (e.g. Spring Collection)"
            className="sm:col-span-2 h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
          />
          <select
            value={adObjective}
            onChange={(e) => setAdObjective(e.target.value as AdObjective)}
            className="h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="awareness">Objective: Awareness</option>
            <option value="traffic">Objective: Traffic</option>
            <option value="engagement">Objective: Engagement</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={adBudgetUsd}
              onChange={(e) => setAdBudgetUsd(e.target.value)}
              aria-label="Planned budget in USD"
              className="w-24 h-11 px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
            />
            <button
              type="submit"
              disabled={savingDraft || !adTitle.trim()}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Save Draft
            </button>
          </div>
        </form>

        {campaigns.length > 0 && (
          <div className="border-t border-slate-100 pt-3 divide-y divide-slate-100">
            {campaigns.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-slate-900">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    Objective: {c.objective} · Planned budget{' '}
                    <span className="tabular-nums">${(c.budgetCents / 100).toFixed(2)}</span>
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-600">{c.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Architecture Matrix */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <ClipboardCheck className="w-4 h-4 text-teal-700" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            Prepared Ecosystem Modules
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FUTURE_ECOSYSTEM_MODULES.map((mod) => (
            <div key={mod.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
              <p className="text-xs font-medium text-teal-700">{mod.architectureState}</p>
              <h3 className="font-display text-sm font-semibold text-slate-900">{mod.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{mod.description}</p>
              <p className="text-[11px] text-slate-500 pt-1">{mod.integrationRequirement}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
