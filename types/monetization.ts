import type { Timestamp } from 'firebase/firestore';

export type WalletStatus = 'not_activated' | 'kyc_pending' | 'active';
export type AdObjective = 'awareness' | 'traffic' | 'engagement';

export interface WalletAccount {
  userId: string;
  status: WalletStatus;
  currency: string;
  availableCents: number;
  pendingCents: number;
  payoutMethodConfigured: boolean;
  updatedAt?: Timestamp;
}

export interface AdCampaignDraft {
  id: string;
  advertiserId: string;
  title: string;
  objective: AdObjective;
  budgetCents: number;
  status: 'draft' | 'pending_review';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReferralProfile {
  userId: string;
  code: string;
  invitedCount: number;
  status: 'program_pending' | 'active';
  createdAt?: Timestamp;
}

export interface EcosystemModuleSpec {
  id: 'ads' | 'creator_earnings' | 'referrals' | 'tasks' | 'wallets' | 'withdrawals';
  title: string;
  description: string;
  architectureState: string;
  integrationRequirement: string;
}

export const FUTURE_ECOSYSTEM_MODULES: EcosystemModuleSpec[] = [
  {
    id: 'ads',
    title: 'Sponsored Advertising',
    description: 'Self-serve campaign manager for Groups, Pages, and Marketplace sellers with impression caps.',
    architectureState: 'Schema Ready (adCampaigns)',
    integrationRequirement: 'Requires payment processor checkout & ad-review policy workflow.',
  },
  {
    id: 'creator_earnings',
    title: 'Creator Earnings',
    description: 'Verified video and community creator revenue sharing tied to audited engagement.',
    architectureState: 'Planned Ledger Hook',
    integrationRequirement: 'Requires server-side settlement jobs and tax compliance verification.',
  },
  {
    id: 'referrals',
    title: 'Referral Rewards',
    description: 'Attributed member invitations with anti-abuse cooldowns and verified signup triggers.',
    architectureState: 'Schema Ready (referralProfiles)',
    integrationRequirement: 'Requires server-verified attribution before issuing credits.',
  },
  {
    id: 'tasks',
    title: 'Approved Tasks',
    description: 'Platform-verified community quests and creator milestones approved by administrators.',
    architectureState: 'Rule-Gated Architecture',
    integrationRequirement: 'Requires admin-published task definitions and proof verification.',
  },
  {
    id: 'wallets',
    title: 'Member Wallets',
    description: 'Read-only ledger balances with strict zero-client-mutation security rules.',
    architectureState: 'Schema Ready (wallets)',
    integrationRequirement: 'Client writes to balances blocked; server-only settlement required.',
  },
  {
    id: 'withdrawals',
    title: 'Real Withdrawals',
    description: 'Bank and payout-rail disbursements with KYC checks and audit trail logging.',
    architectureState: 'Integration Pending',
    integrationRequirement: 'Requires licensed payout provider (e.g., Stripe Connect) & KYC onboarding.',
  },
];
