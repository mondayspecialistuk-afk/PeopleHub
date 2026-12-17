import { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  Flag,
  PauseCircle,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  adminFetchAllUsers,
  adminFetchAuditLogs,
  adminFetchGrants,
  adminFetchReports,
  adminHandleReport,
  adminSetRoleGrant,
  adminUpdateUserStatus,
} from '../services/peoplehubService';
import type {
  AccountStatus,
  AdminGrant,
  AdminLogEntry,
  ModerationReport,
  PrivateAccountInfo,
  PublicProfile,
} from '../types/peoplehub';
import { formatExactDate } from '../utils/media';
import { Avatar } from './Avatar';

interface AdminDashboardViewProps {
  currentUser: PublicProfile;
  currentUserEmail: string;
  isOwner: boolean;
}

type AdminSection = 'users' | 'reports' | 'logs';

export function AdminDashboardView({
  currentUser,
  currentUserEmail,
  isOwner,
}: AdminDashboardViewProps) {
  const [section, setSection] = useState<AdminSection>('users');
  const [users, setUsers] = useState<
    Array<{ profile: PublicProfile; privateInfo: PrivateAccountInfo | null }>
  >([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [logs, setLogs] = useState<AdminLogEntry[]>([]);
  const [grants, setGrants] = useState<AdminGrant[]>([]);
  const [loading, setLoading] = useState(true);

  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [reasonModal, setReasonModal] = useState<{
    user: PublicProfile;
    email: string;
    action: 'suspend' | 'ban' | 'reactivate' | 'grant_admin' | 'revoke_admin';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

  async function loadDashboardData() {
    setLoading(true);
    try {
      const [u, r, l, g] = await Promise.all([
        adminFetchAllUsers(),
        adminFetchReports(),
        adminFetchAuditLogs(),
        adminFetchGrants(),
      ]);
      setUsers(u);
      setReports(r);
      setLogs(l);
      setGrants(g);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboardData();
  }, []);

  async function handleConfirmUserAction(e: React.FormEvent) {
    e.preventDefault();
    if (!reasonModal) return;
    const { user, email, action } = reasonModal;
    setActionBusyId(user.uid);
    try {
      if (action === 'suspend') {
        await adminUpdateUserStatus(
          currentUser,
          currentUserEmail,
          user,
          'suspended',
          actionReason || 'Suspended by administrator',
        );
      } else if (action === 'ban') {
        await adminUpdateUserStatus(
          currentUser,
          currentUserEmail,
          user,
          'banned',
          actionReason || 'Permanently banned for policy violation',
        );
      } else if (action === 'reactivate') {
        await adminUpdateUserStatus(
          currentUser,
          currentUserEmail,
          user,
          'active',
          actionReason || 'Account reactivated',
        );
      } else if (action === 'grant_admin') {
        await adminSetRoleGrant(
          currentUser,
          currentUserEmail,
          user,
          email,
          true,
          actionReason || 'Authorized as platform administrator',
        );
      } else if (action === 'revoke_admin') {
        await adminSetRoleGrant(
          currentUser,
          currentUserEmail,
          user,
          email,
          false,
          actionReason || 'Administrator access revoked',
        );
      }
      setReasonModal(null);
      setActionReason('');
      await loadDashboardData();
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleReportDecision(
    report: ModerationReport,
    decision: 'resolved' | 'dismissed',
    removeContent: boolean,
  ) {
    setActionBusyId(report.id);
    try {
      await adminHandleReport(
        currentUser,
        currentUserEmail,
        report,
        decision,
        removeContent,
        removeContent ? 'Removed reported content and resolved report' : `Marked ${decision}`,
      );
      await loadDashboardData();
    } finally {
      setActionBusyId(null);
    }
  }

  const adminGrantSet = new Set(grants.map((g) => g.uid));
  const q = userSearch.trim().toLowerCase();
  const filteredUsers = users.filter(({ profile, privateInfo }) => {
    const statusOk = statusFilter === 'all' || profile.accountStatus === statusFilter;
    if (!statusOk) return false;
    if (!q) return true;
    return (
      profile.displayName.toLowerCase().includes(q) ||
      profile.handle.toLowerCase().includes(q) ||
      profile.uid.toLowerCase().includes(q) ||
      (privateInfo?.email || '').toLowerCase().includes(q) ||
      (privateInfo?.phone || '').toLowerCase().includes(q)
    );
  });

  const openReportsCount = reports.filter((r) => r.status === 'open').length;
  const suspendedCount = users.filter((u) => u.profile.accountStatus === 'suspended').length;
  const bannedCount = users.filter((u) => u.profile.accountStatus === 'banned').length;

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-purple-900 text-teal-300 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                PeopleHub Admin Dashboard
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as {currentUser.displayName} ({isOwner ? 'Platform Owner' : 'Authorized Administrator'})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadDashboardData()}
            disabled={loading}
            className="min-h-[40px] px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-2 self-start cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>

        {/* Metrics Strip */}
        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-slate-500">Registered Users</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {users.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Open Reports</p>
            <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
              {openReportsCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Suspended Accounts</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {suspendedCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Banned Accounts</p>
            <p className="mt-1 font-display text-2xl font-bold text-rose-700 tabular-nums">
              {bannedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Section Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-white border border-slate-200 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSection('users')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
            section === 'users' ? 'bg-purple-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          Users ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('reports')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
            section === 'reports'
              ? 'bg-purple-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Flag className="w-4 h-4" />
          Reports ({openReportsCount} open)
        </button>
        <button
          type="button"
          onClick={() => setSection('logs')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
            section === 'logs' ? 'bg-purple-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Audit Log ({logs.length})
        </button>
      </div>

      {/* Section 1: Users */}
      {section === 'users' && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, @handle, email, phone, or UID..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountStatus)}
              aria-label="Filter by account status"
              className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-medium bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="banned">Banned</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No registered users match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map(({ profile, privateInfo }) => {
                    const isSelf = profile.uid === currentUser.uid;
                    const isTargetOwner = profile.role === 'owner';
                    const hasAdminGrant = adminGrantSet.has(profile.uid) || profile.role === 'admin';
                    return (
                      <tr key={profile.uid} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={profile.displayName} src={profile.avatarUrl} size="sm" />
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">
                                {profile.displayName}
                              </p>
                              <p className="text-xs text-slate-500 truncate">@{profile.handle}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{privateInfo?.email || 'No email'}</div>
                          {privateInfo?.phone && (
                            <div className="font-mono text-slate-500">{privateInfo.phone}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-700 capitalize">
                          {isTargetOwner ? 'Owner' : hasAdminGrant ? 'Admin' : 'Member'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-semibold capitalize ${
                              profile.accountStatus === 'active'
                                ? 'text-teal-700'
                                : profile.accountStatus === 'suspended'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {profile.accountStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isSelf || isTargetOwner ? (
                            <span className="text-xs text-slate-400">Protected</span>
                          ) : (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {profile.accountStatus !== 'active' ? (
                                <button
                                  type="button"
                                  disabled={actionBusyId === profile.uid}
                                  onClick={() =>
                                    setReasonModal({
                                      user: profile,
                                      email: privateInfo?.email || '',
                                      action: 'reactivate',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Reactivate
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={actionBusyId === profile.uid}
                                  onClick={() =>
                                    setReasonModal({
                                      user: profile,
                                      email: privateInfo?.email || '',
                                      action: 'suspend',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <PauseCircle className="w-3.5 h-3.5" />
                                  Suspend
                                </button>
                              )}

                              {profile.accountStatus !== 'banned' && (
                                <button
                                  type="button"
                                  disabled={actionBusyId === profile.uid}
                                  onClick={() =>
                                    setReasonModal({
                                      user: profile,
                                      email: privateInfo?.email || '',
                                      action: 'ban',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  Ban
                                </button>
                              )}

                              {isOwner && (
                                <button
                                  type="button"
                                  disabled={actionBusyId === profile.uid}
                                  onClick={() =>
                                    setReasonModal({
                                      user: profile,
                                      email: privateInfo?.email || '',
                                      action: hasAdminGrant ? 'revoke_admin' : 'grant_admin',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-purple-200 text-purple-900 hover:bg-purple-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  {hasAdminGrant ? (
                                    <>
                                      <ShieldAlert className="w-3.5 h-3.5" />
                                      Revoke Admin
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      Make Admin
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Section 2: Reports */}
      {section === 'reports' && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Reported Content &amp; Users
            </h2>
          </div>
          {reports.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No reports submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.map((report) => (
                <div
                  key={report.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900 uppercase">
                        {report.targetType}
                      </span>
                      <span>·</span>
                      <span>Reported by {report.reporterName}</span>
                      <span>·</span>
                      <span className="tabular-nums">{formatExactDate(report.createdAt)}</span>
                      <span>·</span>
                      <span
                        className={`font-semibold capitalize ${
                          report.status === 'open'
                            ? 'text-amber-700'
                            : report.status === 'resolved'
                              ? 'text-teal-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {report.status}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{report.targetSummary}</p>
                    <p className="text-xs text-slate-600">Reason: {report.reason}</p>
                    {report.resolutionNote && (
                      <p className="text-xs text-teal-800">Resolution: {report.resolutionNote}</p>
                    )}
                  </div>

                  {report.status === 'open' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {report.targetType !== 'user' && (
                        <button
                          type="button"
                          disabled={actionBusyId === report.id}
                          onClick={() => handleReportDecision(report, 'resolved', true)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Remove Content &amp; Resolve
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={actionBusyId === report.id}
                        onClick={() => handleReportDecision(report, 'resolved', false)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        disabled={actionBusyId === report.id}
                        onClick={() => handleReportDecision(report, 'dismissed', false)}
                        className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Section 3: Audit Logs */}
      {section === 'logs' && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Administrative Action Audit Log
            </h2>
            <p className="text-xs text-slate-500">
              Permanent, tamper-evident record of all moderation and role changes.
            </p>
          </div>
          {logs.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No administrative actions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Reason / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatExactDate(entry.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-medium">
                        {entry.actorName}
                      </td>
                      <td className="py-3 px-4 font-mono text-purple-900">{entry.action}</td>
                      <td className="py-3 px-4 text-slate-800">{entry.targetLabel}</td>
                      <td className="py-3 px-4 text-slate-600">{entry.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Moderation Reason Modal */}
      {reasonModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 capitalize">
              {reasonModal.action.replace('_', ' ')}: {reasonModal.user.displayName}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              This action will be recorded permanently in the administrative audit log.
            </p>
            <form onSubmit={handleConfirmUserAction} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reason / Audit Note
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={300}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Enter the reason for this administrative action..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReasonModal(null);
                    setActionReason('');
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusyId === reasonModal.user.uid}
                  className="min-h-[40px] px-4 rounded-xl bg-purple-900 hover:bg-purple-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  Confirm Action
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
