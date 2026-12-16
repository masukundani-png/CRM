import { useMemo, useState } from 'react';
import { Download, Pencil, PhoneCall, Plus, Search, Trash2, Users } from 'lucide-react';
import { CONTACT_STATUSES, type Contact, type ContactStatus } from '../types/crm';
import { deleteContact, markContactTouchpoint } from '../services/crmService';
import { downloadCsv, formatShortDate, getInitials } from '../utils/formatters';

interface ContactsViewProps {
  contacts: Contact[];
  onNewContact: () => void;
  onEditContact: (contact: Contact) => void;
  onSelectContact: (contact: Contact) => void;
}

export function ContactsView({
  contacts,
  onNewContact,
  onEditContact,
  onSelectContact,
}: ContactsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ContactStatus>('All');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => {
        if (statusFilter !== 'All' && c.status !== statusFilter) return false;
        if (!q) return true;
        const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
        return (
          fullName.includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.companyName.toLowerCase().includes(q) ||
          c.jobTitle.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [contacts, search, statusFilter]);

  const handleTouchpoint = async (contact: Contact) => {
    setBusyId(contact.id);
    try {
      const nextStatus: ContactStatus = contact.status === 'Lead' ? 'Active' : contact.status;
      await markContactTouchpoint(contact.id, nextStatus, contact.notes);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (contact: Contact) => {
    setBusyId(contact.id);
    try {
      await deleteContact(contact.id);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `kme-crm-contacts-${new Date().toISOString().slice(0, 10)}.csv`,
      ['First Name', 'Last Name', 'Email', 'Phone', 'Job Title', 'Company', 'Status', 'Source', 'Last Contacted'],
      filteredContacts.map((c) => [
        c.firstName,
        c.lastName,
        c.email,
        c.phone,
        c.jobTitle,
        c.companyName,
        c.status,
        c.source,
        c.lastContactedAt,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="surface-panel rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, role, or company..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#070B13] border border-slate-800 rounded-lg focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#070B13] border border-slate-800 rounded-lg overflow-x-auto">
            {(['All', ...CONTACT_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-sky-400/15 text-sky-300 border border-sky-400/30'
                    : 'text-slate-400 border border-transparent hover:text-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredContacts.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#070B13] border border-slate-700 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={onNewContact}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Contact</span>
          </button>
        </div>
      </div>

      {/* Contacts Table */}
      <div className="surface-panel rounded-xl overflow-hidden">
        {filteredContacts.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-7 h-7 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-200">
              {contacts.length === 0 ? 'No contacts added yet' : 'No contacts match your filters'}
            </p>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              {contacts.length === 0
                ? 'Store decision-makers, inbound leads, and active customers in one searchable directory.'
                : 'Try clearing your search term or switching status tabs.'}
            </p>
            <button
              type="button"
              onClick={onNewContact}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Contact</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080C16] text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Email &amp; Phone</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Last Contacted</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filteredContacts.map((contact) => {
                  const fullName = `${contact.firstName} ${contact.lastName}`;
                  return (
                    <tr
                      key={contact.id}
                      onClick={() => onSelectContact(contact)}
                      className="h-12 hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-800/90 border border-slate-700 flex items-center justify-center font-display text-xs font-semibold text-sky-300 shrink-0">
                            {getInitials(fullName)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-white truncate">{fullName}</p>
                            <p className="text-xs text-slate-400 truncate">
                              {contact.jobTitle || contact.source}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-300">{contact.companyName || '—'}</td>
                      <td className="py-2.5 px-4">
                        <p className="text-xs text-slate-200">{contact.email || '—'}</p>
                        {contact.phone && (
                          <p className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                            {contact.phone}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-xs font-medium ${
                            contact.status === 'Customer'
                              ? 'text-emerald-400'
                              : contact.status === 'Active'
                                ? 'text-sky-400'
                                : contact.status === 'Inactive'
                                  ? 'text-slate-500'
                                  : 'text-amber-300'
                          }`}
                        >
                          {contact.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-400 tabular-nums">
                        {formatShortDate(contact.lastContactedAt)}
                      </td>
                      <td
                        className="py-2.5 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === contact.id}
                            onClick={() => void handleTouchpoint(contact)}
                            title="Mark contacted today"
                            aria-label={`Log touchpoint for ${fullName}`}
                            className="p-1.5 text-slate-400 hover:text-sky-300 hover:bg-sky-400/10 rounded-md transition-colors cursor-pointer"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditContact(contact)}
                            title="Edit contact"
                            aria-label={`Edit ${fullName}`}
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === contact.id}
                            onClick={() => void handleDelete(contact)}
                            title="Delete contact"
                            aria-label={`Delete ${fullName}`}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
