import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  type ActivityLog,
  type ActivityRelatedType,
  type ActivityType,
  type Company,
  type Contact,
  type CrmTask,
  type CurrencyCode,
  type Deal,
  type TaskRelatedType,
} from '../types/crm';
import {
  deleteActivity,
  deleteCompany,
  deleteContact,
  deleteDeal,
  logActivity,
} from '../services/crmService';
import { formatCurrency, formatShortDate, formatTimestamp } from '../utils/formatters';

export type SelectedRecord =
  | { kind: 'Deal'; record: Deal }
  | { kind: 'Contact'; record: Contact }
  | { kind: 'Company'; record: Company };

interface RecordDrawerProps {
  uid: string;
  currency: CurrencyCode;
  selected: SelectedRecord;
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  tasks: CrmTask[];
  activities: ActivityLog[];
  onClose: () => void;
  onEditDeal: (deal: Deal) => void;
  onEditContact: (contact: Contact) => void;
  onEditCompany: (company: Company) => void;
  onNewTaskFor: (related: { type: TaskRelatedType; id: string; name: string }) => void;
}

const LOG_TYPES: ActivityType[] = ['Call', 'Email', 'Meeting', 'Note'];

export function RecordDrawer({
  uid,
  currency,
  selected,
  contacts,
  deals,
  tasks,
  activities,
  onClose,
  onEditDeal,
  onEditContact,
  onEditCompany,
  onNewTaskFor,
}: RecordDrawerProps) {
  const [actType, setActType] = useState<ActivityType>('Call');
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const recordId = selected.record.id;
  const recordType: ActivityRelatedType = selected.kind;
  const recordName =
    selected.kind === 'Deal'
      ? selected.record.title
      : selected.kind === 'Contact'
        ? `${selected.record.firstName} ${selected.record.lastName}`
        : selected.record.name;

  const isTerminalDeal =
    selected.kind === 'Deal' &&
    (selected.record.stage === 'Closed Won' || selected.record.stage === 'Closed Lost');

  const relatedActivities = useMemo(() => {
    return activities
      .filter((a) => a.relatedType === recordType && a.relatedId === recordId)
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  }, [activities, recordType, recordId]);

  const relatedTasks = useMemo(() => {
    return tasks.filter((t) => t.relatedType === recordType && t.relatedId === recordId);
  }, [tasks, recordType, recordId]);

  const relatedDeals = useMemo(() => {
    if (selected.kind === 'Company') {
      return deals.filter((d) => d.companyId === recordId);
    }
    if (selected.kind === 'Contact') {
      return deals.filter((d) => d.contactId === recordId);
    }
    return [];
  }, [deals, selected.kind, recordId]);

  const relatedContacts = useMemo(() => {
    if (selected.kind === 'Company') {
      return contacts.filter((c) => c.companyId === recordId);
    }
    return [];
  }, [contacts, selected.kind, recordId]);

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    setSubmitting(true);
    try {
      await logActivity(uid, {
        type: actType,
        summary,
        details,
        relatedType: recordType,
        relatedId: recordId,
        relatedName: recordName,
      });
      setSummary('');
      setDetails('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async () => {
    setDeleting(true);
    try {
      if (selected.kind === 'Deal') await deleteDeal(recordId);
      if (selected.kind === 'Contact') await deleteContact(recordId);
      if (selected.kind === 'Company') await deleteCompany(recordId);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${recordType} details`}
    >
      <div className="w-full max-w-xl bg-[#090E18]/95 backdrop-blur-xl h-full border-l border-slate-800 flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-sky-400">{recordType} Record</p>
            <h2 className="font-display text-lg font-bold text-white truncate mt-0.5">
              {recordName}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isTerminalDeal && (
              <button
                type="button"
                onClick={() => {
                  if (selected.kind === 'Deal') onEditDeal(selected.record);
                  if (selected.kind === 'Contact') onEditContact(selected.record);
                  if (selected.kind === 'Company') onEditCompany(selected.record);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 border border-slate-700 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDeleteRecord()}
              aria-label={`Delete ${recordType}`}
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {selected.kind === 'Deal' && (
            <div className="space-y-4">
              {isTerminalDeal && (
                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-700/80 flex items-center gap-2 text-xs text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    Finalized as <strong className="text-white">{selected.record.stage}</strong> on{' '}
                    {formatShortDate(selected.record.closedAt)}. Record fields are locked for audit history.
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-800 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Deal Value</p>
                  <p className="font-mono text-lg font-semibold text-white tabular-nums mt-0.5">
                    {formatCurrency(selected.record.value, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Stage &amp; Probability</p>
                  <p className="font-medium text-sky-300 mt-0.5">
                    {selected.record.stage}{' '}
                    <span className="font-mono text-slate-400 tabular-nums">
                      ({selected.record.probability}%)
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Company</p>
                  <p className="text-slate-200 mt-0.5">{selected.record.companyName || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Primary Contact</p>
                  <p className="text-slate-200 mt-0.5">{selected.record.contactName || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Expected Close</p>
                  <p className="font-mono text-slate-200 tabular-nums mt-0.5">
                    {formatShortDate(selected.record.expectedCloseDate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Priority</p>
                  <p className="text-slate-200 mt-0.5">{selected.record.priority}</p>
                </div>
              </div>
              {selected.record.notes && (
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Deal Notes</p>
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {selected.record.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {selected.kind === 'Contact' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-800 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Company &amp; Title</p>
                  <p className="text-white font-medium mt-0.5">
                    {selected.record.jobTitle || '—'}
                    {selected.record.companyName ? ` · ${selected.record.companyName}` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Status &amp; Source</p>
                  <p className="text-sky-300 mt-0.5">
                    {selected.record.status} · {selected.record.source}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Email</p>
                  <p className="text-slate-200 mt-0.5 break-all">{selected.record.email || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Phone</p>
                  <p className="font-mono text-slate-200 tabular-nums mt-0.5">
                    {selected.record.phone || '—'}
                  </p>
                </div>
              </div>
              {selected.record.notes && (
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Notes</p>
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {selected.record.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {selected.kind === 'Company' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-800 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Industry &amp; Size</p>
                  <p className="text-white font-medium mt-0.5">
                    {selected.record.industry || 'General'} · {selected.record.size}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Est. Annual Revenue</p>
                  <p className="font-mono text-white tabular-nums mt-0.5">
                    {formatCurrency(selected.record.annualRevenue, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">City</p>
                  <p className="text-slate-200 mt-0.5">{selected.record.city || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Phone</p>
                  <p className="font-mono text-slate-200 tabular-nums mt-0.5">
                    {selected.record.phone || '—'}
                  </p>
                </div>
              </div>
              {selected.record.notes && (
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Account Notes</p>
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {selected.record.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Linked Contacts (for Company) */}
          {selected.kind === 'Company' && (
            <div className="pt-2 border-t border-slate-800">
              <h3 className="font-display text-xs font-semibold text-white mb-2">
                Linked Contacts ({relatedContacts.length})
              </h3>
              {relatedContacts.length === 0 ? (
                <p className="text-xs text-slate-500">No contacts linked to this company yet.</p>
              ) : (
                <ul className="divide-y divide-slate-800/60 text-sm">
                  {relatedContacts.map((c) => (
                    <li key={c.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-medium text-slate-100">
                          {c.firstName} {c.lastName}
                        </span>
                        <span className="text-xs text-slate-400 ml-2">{c.jobTitle}</span>
                      </div>
                      <span className="text-xs text-sky-400">{c.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Linked Deals (for Company / Contact) */}
          {selected.kind !== 'Deal' && (
            <div className="pt-2 border-t border-slate-800">
              <h3 className="font-display text-xs font-semibold text-white mb-2">
                Linked Deals ({relatedDeals.length})
              </h3>
              {relatedDeals.length === 0 ? (
                <p className="text-xs text-slate-500">No deals linked yet.</p>
              ) : (
                <ul className="divide-y divide-slate-800/60 text-sm">
                  {relatedDeals.map((d) => (
                    <li key={d.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-100">{d.title}</p>
                        <p className="text-xs text-slate-400">{d.stage}</p>
                      </div>
                      <span className="font-mono text-xs font-medium text-white tabular-nums">
                        {formatCurrency(d.value, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Linked Tasks */}
          <div className="pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display text-xs font-semibold text-white">
                Follow-Up Tasks ({relatedTasks.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  onNewTaskFor({
                    type: selected.kind,
                    id: recordId,
                    name: recordName,
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
            {relatedTasks.length === 0 ? (
              <p className="text-xs text-slate-500">No tasks linked to this record.</p>
            ) : (
              <ul className="divide-y divide-slate-800/60 text-xs">
                {relatedTasks.map((t) => (
                  <li key={t.id} className="py-2 flex items-center justify-between gap-2">
                    <span
                      className={
                        t.status === 'Completed'
                          ? 'text-slate-500 line-through'
                          : 'text-slate-200 font-medium'
                      }
                    >
                      {t.title}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {t.status} · {formatShortDate(t.dueDate)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Log Activity Form */}
          <div className="pt-4 border-t border-slate-800">
            <h3 className="font-display text-xs font-semibold text-white mb-3">
              Log Customer Activity
            </h3>
            <form onSubmit={handleAddActivity} className="space-y-3 bg-[#060910] border border-slate-800 rounded-lg p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {LOG_TYPES.map((lt) => (
                  <button
                    key={lt}
                    type="button"
                    onClick={() => setActType(lt)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      actType === lt
                        ? 'bg-sky-400/15 text-sky-300 border border-sky-400/35'
                        : 'text-slate-400 border border-transparent hover:text-slate-100'
                    }`}
                  >
                    {lt}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.activitySummary}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={`Summary of ${actType.toLowerCase()}...`}
                className="w-full px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#0A101D] border border-slate-700 rounded-lg focus:outline-none focus:border-sky-400"
              />
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.activityDetails}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Outcome or next steps (optional)"
                className="w-full px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#0A101D] border border-slate-700 rounded-lg focus:outline-none focus:border-sky-400"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Logging...' : `Log ${actType}`}
                </button>
              </div>
            </form>
          </div>

          {/* Activity Timeline */}
          <div className="pt-2">
            <h3 className="font-display text-xs font-semibold text-white mb-3">
              Activity History ({relatedActivities.length})
            </h3>
            {relatedActivities.length === 0 ? (
              <p className="text-xs text-slate-500">No logged interactions yet.</p>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {relatedActivities.map((act) => (
                  <div key={act.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100">{act.summary}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {act.type} · <span className="font-mono tabular-nums">{formatTimestamp(act.createdAt)}</span>
                      </p>
                      {act.details && (
                        <p className="text-xs text-slate-300 mt-1.5 whitespace-pre-wrap">
                          {act.details}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteActivity(act.id)}
                      aria-label="Delete activity entry"
                      className="p-1 text-slate-500 hover:text-rose-400 rounded cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
