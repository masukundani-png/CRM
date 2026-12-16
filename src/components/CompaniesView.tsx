import { useMemo, useState } from 'react';
import { Building2, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { COMPANY_SIZES, type Company, type CompanySize, type Contact, type CurrencyCode, type Deal } from '../types/crm';
import { deleteCompany } from '../services/crmService';
import { formatCurrency } from '../utils/formatters';

interface CompaniesViewProps {
  currency: CurrencyCode;
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  onNewCompany: () => void;
  onEditCompany: (company: Company) => void;
  onSelectCompany: (company: Company) => void;
}

export function CompaniesView({
  currency,
  companies,
  contacts,
  deals,
  onNewCompany,
  onEditCompany,
  onSelectCompany,
}: CompaniesViewProps) {
  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState<'All' | CompanySize>('All');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies
      .filter((c) => {
        if (sizeFilter !== 'All' && c.size !== sizeFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.industry.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companies, search, sizeFilter]);

  const statsByCompany = useMemo(() => {
    const map = new Map<string, { contactCount: number; openValue: number; wonValue: number }>();
    for (const c of companies) {
      map.set(c.id, { contactCount: 0, openValue: 0, wonValue: 0 });
    }
    for (const contact of contacts) {
      if (contact.companyId && map.has(contact.companyId)) {
        map.get(contact.companyId)!.contactCount += 1;
      }
    }
    for (const deal of deals) {
      if (deal.companyId && map.has(deal.companyId)) {
        const entry = map.get(deal.companyId)!;
        if (deal.stage === 'Closed Won') {
          entry.wonValue += deal.value;
        } else if (deal.stage !== 'Closed Lost') {
          entry.openValue += deal.value;
        }
      }
    }
    return map;
  }, [companies, contacts, deals]);

  const handleDelete = async (company: Company) => {
    setDeletingId(company.id);
    try {
      await deleteCompany(company.id);
    } finally {
      setDeletingId(null);
    }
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
              placeholder="Search company, industry, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#070B13] border border-slate-800 rounded-lg focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#070B13] border border-slate-800 rounded-lg overflow-x-auto">
            {(['All', ...COMPANY_SIZES] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSizeFilter(sz)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sizeFilter === sz
                    ? 'bg-sky-400/15 text-sky-300 border border-sky-400/30'
                    : 'text-slate-400 border border-transparent hover:text-slate-100'
                }`}
              >
                {sz === 'All' ? 'All Sizes' : sz}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onNewCompany}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Company</span>
        </button>
      </div>

      {/* Table */}
      <div className="surface-panel rounded-xl overflow-hidden">
        {filteredCompanies.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-7 h-7 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-200">
              {companies.length === 0 ? 'No companies added yet' : 'No companies match your filters'}
            </p>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              Group stakeholders and pipeline opportunities under client organization accounts.
            </p>
            <button
              type="button"
              onClick={onNewCompany}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Company</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080C16] text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Industry &amp; Size</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4 text-right">Contacts</th>
                  <th className="py-3 px-4 text-right">Open Pipeline</th>
                  <th className="py-3 px-4 text-right">Won Revenue</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filteredCompanies.map((company) => {
                  const stats = statsByCompany.get(company.id) ?? {
                    contactCount: 0,
                    openValue: 0,
                    wonValue: 0,
                  };
                  return (
                    <tr
                      key={company.id}
                      onClick={() => onSelectCompany(company)}
                      className="h-12 hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-white">{company.name}</p>
                        {company.website && (
                          <a
                            href={company.website}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline mt-0.5"
                          >
                            <span className="truncate max-w-[180px]">
                              {company.website.replace(/^https?:\/\//, '')}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-300">
                        {company.industry || 'General'} · {company.size}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-300">{company.city || '—'}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {stats.contactCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-medium text-white tabular-nums">
                        {formatCurrency(stats.openValue, currency)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-400 tabular-nums">
                        {formatCurrency(stats.wonValue, currency)}
                      </td>
                      <td
                        className="py-2.5 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditCompany(company)}
                            title="Edit company"
                            aria-label={`Edit ${company.name}`}
                            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === company.id}
                            onClick={() => void handleDelete(company)}
                            title="Delete company"
                            aria-label={`Delete ${company.name}`}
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
