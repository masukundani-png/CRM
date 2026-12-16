import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  COMPANY_SIZES,
  CONTACT_SOURCES,
  CONTACT_STATUSES,
  CURRENCIES,
  DEAL_STAGES,
  FIELD_LIMITS,
  PRIORITY_LEVELS,
  STAGE_PROBABILITY_DEFAULTS,
  type Company,
  type CompanySize,
  type Contact,
  type ContactSource,
  type ContactStatus,
  type CrmTask,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type PriorityLevel,
  type TaskRelatedType,
  type UserWorkspaceProfile,
} from '../types/crm';
import {
  createCompany,
  createContact,
  createDeal,
  createTask,
  updateCompany,
  updateContact,
  updateDeal,
  updateTask,
  updateUserProfileSettings,
} from '../services/crmService';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, subtitle, onClose, children }: ModalShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700';
const labelCls = 'block text-xs font-medium text-slate-700 mb-1.5';

// Company Modal
export function CompanyModal({
  uid,
  editing,
  onClose,
}: {
  uid: string;
  editing: Company | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? '');
  const [industry, setIndustry] = useState(editing?.industry ?? '');
  const [website, setWebsite] = useState(editing?.website ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [city, setCity] = useState(editing?.city ?? '');
  const [size, setSize] = useState<CompanySize>(editing?.size ?? '11-50');
  const [annualRevenue, setAnnualRevenue] = useState(String(editing?.annualRevenue ?? 0));
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name,
        industry,
        website,
        phone,
        city,
        size,
        annualRevenue: Math.max(0, Number(annualRevenue) || 0),
        notes,
      };
      if (editing) {
        await updateCompany(editing.id, payload);
      } else {
        await createCompany(uid, payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={editing ? 'Edit Company' : 'Add Company'}
      subtitle="B2B client or prospect organization"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Company Name *</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.companyName}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Northbridge Logistics Ltd"
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Industry</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.industry}
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. Manufacturing"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Team Size</label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value as CompanySize)}
              className={inputCls}
            >
              {COMPANY_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s} employees
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>City / Region</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.city}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Austin, TX"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Est. Annual Revenue</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={annualRevenue}
              onChange={(e) => setAnnualRevenue(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Phone</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (555) 010-2000"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Website</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.website}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://company.com"
              className={inputCls}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Account Notes</label>
          <textarea
            rows={3}
            maxLength={FIELD_LIMITS.companyNotes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Key requirements, renewal schedule, or billing context..."
            className={inputCls}
          />
        </div>
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Company'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// Contact Modal
export function ContactModal({
  uid,
  editing,
  companies,
  defaultCompanyId = '',
  onClose,
}: {
  uid: string;
  editing: Contact | null;
  companies: Company[];
  defaultCompanyId?: string;
  onClose: () => void;
}) {
  const [firstName, setFirstName] = useState(editing?.firstName ?? '');
  const [lastName, setLastName] = useState(editing?.lastName ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [jobTitle, setJobTitle] = useState(editing?.jobTitle ?? '');
  const [companyId, setCompanyId] = useState(editing?.companyId ?? defaultCompanyId);
  const [status, setStatus] = useState<ContactStatus>(editing?.status ?? 'Lead');
  const [source, setSource] = useState<ContactSource>(editing?.source ?? 'Inbound');
  const [lastContactedAt, setLastContactedAt] = useState(
    editing?.lastContactedAt ?? new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;
    setSaving(true);
    try {
      const matchedCompany = companies.find((c) => c.id === companyId);
      const payload = {
        companyId,
        companyName: matchedCompany?.name ?? (companyId ? editing?.companyName ?? '' : ''),
        firstName,
        lastName,
        email,
        phone,
        jobTitle,
        status,
        source,
        lastContactedAt,
        notes,
      };
      if (editing) {
        await updateContact(editing.id, payload);
      } else {
        await createContact(uid, payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={editing ? 'Edit Contact' : 'Add Contact'}
      subtitle="Person record linked to your customer pipeline"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>First Name *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.firstName}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Last Name *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.lastName}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              maxLength={FIELD_LIMITS.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Phone</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Company</label>
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className={inputCls}
            >
              <option value="">Independent / None</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Job Title</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.jobTitle}
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Operations Director"
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ContactStatus)}
              className={inputCls}
            >
              {CONTACT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Source</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as ContactSource)}
              className={inputCls}
            >
              {CONTACT_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Last Contacted</label>
            <input
              type="date"
              value={lastContactedAt}
              onChange={(e) => setLastContactedAt(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Notes</label>
          <textarea
            rows={3}
            maxLength={FIELD_LIMITS.contactNotes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Communication preferences, buying timeline, or context..."
            className={inputCls}
          />
        </div>
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Contact'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// Deal Modal
export function DealModal({
  uid,
  editing,
  companies,
  contacts,
  defaultStage = 'Lead',
  onClose,
}: {
  uid: string;
  editing: Deal | null;
  companies: Company[];
  contacts: Contact[];
  defaultStage?: DealStage;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [companyId, setCompanyId] = useState(editing?.companyId ?? '');
  const [contactId, setContactId] = useState(editing?.contactId ?? '');
  const [value, setValue] = useState(String(editing?.value ?? 5000));
  const [stage, setStage] = useState<DealStage>(editing?.stage ?? defaultStage);
  const [probability, setProbability] = useState(
    String(editing?.probability ?? STAGE_PROBABILITY_DEFAULTS[defaultStage]),
  );
  const [priority, setPriority] = useState<PriorityLevel>(editing?.priority ?? 'Medium');
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    editing?.expectedCloseDate ??
      new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const handleStageChange = (next: DealStage) => {
    setStage(next);
    setProbability(String(STAGE_PROBABILITY_DEFAULTS[next]));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const matchedCompany = companies.find((c) => c.id === companyId);
      const matchedContact = contacts.find((c) => c.id === contactId);
      const payload = {
        title,
        companyId,
        companyName: matchedCompany?.name ?? (companyId ? editing?.companyName ?? '' : ''),
        contactId,
        contactName: matchedContact
          ? `${matchedContact.firstName} ${matchedContact.lastName}`
          : contactId
            ? editing?.contactName ?? ''
            : '',
        value: Math.max(0, Number(value) || 0),
        stage,
        probability: Math.min(100, Math.max(0, Number(probability) || 0)),
        priority,
        expectedCloseDate,
        notes,
      };
      if (editing) {
        await updateDeal(editing.id, payload);
      } else {
        await createDeal(uid, payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={editing ? 'Edit Deal' : 'New Deal'}
      subtitle={
        stage === 'Closed Won' || stage === 'Closed Lost'
          ? 'Deals marked Closed Won or Closed Lost become finalized audit records.'
          : 'Track opportunity value, stage, and expected close date'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Deal Title *</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.dealTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Annual Fleet Telemetry Rollout"
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Company</label>
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select company (optional)</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Primary Contact</label>
            <select
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select contact (optional)</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Deal Value</label>
            <input
              type="number"
              min={0}
              step={100}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Stage</label>
            <select
              value={stage}
              onChange={(e) => handleStageChange(e.target.value as DealStage)}
              className={inputCls}
            >
              {DEAL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Win Prob (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={probability}
              onChange={(e) => setProbability(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className={inputCls}
            >
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Expected Close Date</label>
            <input
              type="date"
              value={expectedCloseDate}
              onChange={(e) => setExpectedCloseDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Deal Notes</label>
          <textarea
            rows={3}
            maxLength={FIELD_LIMITS.dealNotes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Decision criteria, stakeholders, or next milestone..."
            className={inputCls}
          />
        </div>
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Deal'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// Task Modal
export function TaskModal({
  uid,
  editing,
  deals,
  contacts,
  companies,
  defaultRelated,
  onClose,
}: {
  uid: string;
  editing: CrmTask | null;
  deals: Deal[];
  contacts: Contact[];
  companies: Company[];
  defaultRelated?: { type: TaskRelatedType; id: string; name: string };
  onClose: () => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [dueDate, setDueDate] = useState(
    editing?.dueDate ?? new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
  );
  const [priority, setPriority] = useState<PriorityLevel>(editing?.priority ?? 'Medium');
  const [relatedType, setRelatedType] = useState<TaskRelatedType>(
    editing?.relatedType ?? defaultRelated?.type ?? 'General',
  );
  const [relatedId, setRelatedId] = useState(editing?.relatedId ?? defaultRelated?.id ?? '');
  const [saving, setSaving] = useState(false);

  const options =
    relatedType === 'Deal'
      ? deals.map((d) => ({ id: d.id, name: d.title }))
      : relatedType === 'Contact'
        ? contacts.map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}` }))
        : relatedType === 'Company'
          ? companies.map((c) => ({ id: c.id, name: c.name }))
          : [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const effectiveType = relatedType !== 'General' && !relatedId ? 'General' : relatedType;
      const matched = options.find((o) => o.id === relatedId);
      const payload = {
        title,
        description,
        dueDate,
        priority,
        status: editing?.status ?? 'Open',
        relatedType: effectiveType,
        relatedId: effectiveType === 'General' ? '' : relatedId,
        relatedName:
          effectiveType === 'General'
            ? ''
            : matched?.name ?? editing?.relatedName ?? defaultRelated?.name ?? '',
      };
      if (editing) {
        await updateTask(editing.id, payload);
      } else {
        await createTask(uid, payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={editing ? 'Edit Task' : 'Add Follow-Up Task'}
      subtitle="Schedule outreach, proposal reviews, or account check-ins"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Task Title *</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.taskTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Send revised SLA proposal"
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className={inputCls}
            >
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Link To</label>
            <select
              value={relatedType}
              onChange={(e) => {
                const next = e.target.value as TaskRelatedType;
                setRelatedType(next);
                setRelatedId('');
              }}
              className={inputCls}
            >
              <option value="General">General (Unlinked)</option>
              <option value="Deal">Deal</option>
              <option value="Contact">Contact</option>
              <option value="Company">Company</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Record</label>
            <select
              value={relatedId}
              disabled={relatedType === 'General'}
              onChange={(e) => setRelatedId(e.target.value)}
              className={`${inputCls} disabled:bg-slate-50 disabled:text-slate-400`}
            >
              <option value="">
                {relatedType === 'General' ? 'None' : `Select ${relatedType}`}
              </option>
              {options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Details</label>
          <textarea
            rows={3}
            maxLength={FIELD_LIMITS.taskDescription}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Agenda, talking points, or deliverables..."
            className={inputCls}
          />
        </div>
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// Workspace Settings Modal
export function WorkspaceSettingsModal({
  profile,
  onUpdated,
  onClose,
}: {
  profile: UserWorkspaceProfile;
  onUpdated: (updated: UserWorkspaceProfile) => void;
  onClose: () => void;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [companyName, setCompanyName] = useState(profile.companyName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfileSettings(profile.ownerId, {
        displayName,
        companyName,
        currency,
      });
      onUpdated({
        ...profile,
        displayName: displayName.trim() || profile.displayName,
        companyName: companyName.trim() || profile.companyName,
        currency,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Workspace Settings"
      subtitle="Configure your SME display name and reporting currency"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Your Display Name *</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.displayName}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Business / Team Name *</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.companyName}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Reporting Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className={inputCls}
          >
            {CURRENCIES.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
        </div>
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
