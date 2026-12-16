import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import type { PublicProfile, ReportTargetType } from '../types/peoplehub';
import { submitReport } from '../services/peoplehubService';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  targetSummary: string;
}

interface ReportModalProps {
  currentUser: PublicProfile;
  target: ReportTarget | null;
  onClose: () => void;
  onSubmitted: () => void;
}

const PRESET_REASONS = [
  'Harassment or abusive behavior',
  'Spam, scam, or misleading listing',
  'Inappropriate or unsafe media',
  'Impersonation or fake account',
];

export function ReportModal({ currentUser, target, onClose, onSubmitted }: ReportModalProps) {
  const [reason, setReason] = useState(PRESET_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!target) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    setError('');
    setSubmitting(true);
    try {
      const combined = details.trim() ? `${reason}: ${details.trim()}` : reason;
      await submitReport(currentUser, {
        targetType: target.targetType,
        targetId: target.targetId,
        targetSummary: target.targetSummary,
        reason: combined,
      });
      setDetails('');
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Report {target.targetType}
              </h3>
              <p className="text-xs text-slate-500 truncate max-w-[230px]">{target.targetSummary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Reason</label>
            <div className="space-y-2">
              {PRESET_REASONS.map((item) => (
                <label
                  key={item}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-sm cursor-pointer transition-colors ${
                    reason === item
                      ? 'border-purple-700 bg-purple-50 text-purple-950'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={reason === item}
                    onChange={() => setReason(item)}
                    className="accent-purple-800"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Additional details (optional)
            </label>
            <textarea
              rows={3}
              maxLength={320}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide context for the moderation team..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
