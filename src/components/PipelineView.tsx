import { useMemo, useState } from 'react';
import {
  Download,
  Lock,
  Plus,
  Search,
} from 'lucide-react';
import {
  DEAL_STAGES,
  PRIORITY_LEVELS,
  type ActivityLog,
  type CurrencyCode,
  type Deal,
  type DealStage,
  type PriorityLevel,
} from '../types/crm';
import { moveDealStage } from '../services/crmService';
import { downloadCsv, formatCurrency, formatShortDate } from '../utils/formatters';

interface PipelineViewProps {
  uid: string;
  currency: CurrencyCode;
  deals: Deal[];
  activities: ActivityLog[];
  onNewDeal: (stage?: DealStage) => void;
  onSelectDeal: (deal: Deal) => void;
}

export function PipelineView({
  uid,
  currency,
  deals,
  onNewDeal,
  onSelectDeal,
}: PipelineViewProps) {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (priorityFilter !== 'All' && d.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.companyName.toLowerCase().includes(q) ||
        d.contactName.toLowerCase().includes(q)
      );
    });
  }, [deals, search, priorityFilter]);

  const handleMoveStage = async (deal: Deal, nextStage: DealStage) => {
    if (deal.stage === nextStage) return;
    if (deal.stage === 'Closed Won' || deal.stage === 'Closed Lost') return;
    setMovingId(deal.id);
    try {
      await moveDealStage(uid, deal, nextStage);
    } finally {
      setMovingId(null);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `kme-crm-deals-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Deal Title', 'Company', 'Contact', 'Stage', 'Value', 'Probability (%)', 'Priority', 'Expected Close'],
      filteredDeals.map((d) => [
        d.title,
        d.companyName,
        d.contactName,
        d.stage,
        d.value,
        d.probability,
        d.priority,
        d.expectedCloseDate,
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
              placeholder="Filter deals, companies, contacts..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#070B13] border border-slate-800 rounded-lg focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#070B13] border border-slate-800 rounded-lg">
            {(['All', ...PRIORITY_LEVELS] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  priorityFilter === p
                    ? 'bg-sky-400/15 text-sky-300 border border-sky-400/30'
                    : 'text-slate-400 border border-transparent hover:text-slate-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#070B13] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-sky-400/15 text-sky-300 border border-sky-400/30'
                  : 'text-slate-400 border border-transparent hover:text-slate-100'
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-sky-400/15 text-sky-300 border border-sky-400/30'
                  : 'text-slate-400 border border-transparent hover:text-slate-100'
              }`}
            >
              Table
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredDeals.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#070B13] border border-slate-700 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>

          <button
            type="button"
            onClick={() => onNewDeal('Lead')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Deal</span>
          </button>
        </div>
      </div>

      {/* Board View */}
      {viewMode === 'board' ? (
        <div className="overflow-x-auto pb-4">
          <div className="grid grid-cols-6 gap-4 min-w-[1260px]">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = filteredDeals.filter((d) => d.stage === stage);
              const stageValue = stageDeals.reduce((sum, d) => sum + d.value, 0);
              const isDropTarget = dragOverStage === stage;

              return (
                <div
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage) setDragOverStage(stage);
                  }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStage(null);
                    const deal = deals.find((d) => d.id === draggedDealId);
                    setDraggedDealId(null);
                    if (deal) void handleMoveStage(deal, stage);
                  }}
                  className={`flex flex-col rounded-xl border p-3 min-h-[480px] transition-colors ${
                    isDropTarget
                      ? 'bg-sky-950/35 border-sky-400/60'
                      : 'bg-[#090E18]/90 border-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 px-1 pb-3 border-b border-slate-800/80 mb-3">
                    <div>
                      <h3 className="font-display text-xs font-semibold text-white">
                        {stage}
                      </h3>
                      <p className="font-mono text-xs text-slate-400 tabular-nums mt-0.5">
                        {formatCurrency(stageValue, currency)} · {stageDeals.length}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNewDeal(stage)}
                      title={`Add deal in ${stage}`}
                      aria-label={`Add deal in ${stage}`}
                      className="p-1 text-slate-400 hover:text-sky-300 rounded hover:bg-slate-800/70 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {stageDeals.length === 0 ? (
                      <div className="py-8 px-2 text-center text-xs text-slate-600">
                        No deals in {stage}
                      </div>
                    ) : (
                      stageDeals.map((deal) => {
                        const isTerminal =
                          deal.stage === 'Closed Won' || deal.stage === 'Closed Lost';
                        return (
                          <div
                            key={deal.id}
                            draggable={!isTerminal}
                            onDragStart={() => setDraggedDealId(deal.id)}
                            onDragEnd={() => {
                              setDraggedDealId(null);
                              setDragOverStage(null);
                            }}
                            onClick={() => onSelectDeal(deal)}
                            className={`surface-card rounded-lg p-3.5 cursor-pointer hover:border-sky-400/40 transition-colors ${
                              movingId === deal.id ? 'opacity-60' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-display text-sm font-semibold text-white leading-snug line-clamp-2">
                                {deal.title}
                              </h4>
                              {isTerminal && (
                                <Lock
                                  className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5"
                                  aria-label="Finalized deal"
                                />
                              )}
                            </div>

                            <p className="text-xs text-slate-400 mt-1 truncate">
                              {deal.companyName || 'Direct Opportunity'}
                              {deal.contactName ? ` · ${deal.contactName}` : ''}
                            </p>

                            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-semibold text-white tabular-nums">
                                {formatCurrency(deal.value, currency)}
                              </span>
                              <span
                                className={`font-medium ${
                                  deal.priority === 'High'
                                    ? 'text-amber-300'
                                    : deal.priority === 'Low'
                                      ? 'text-slate-500'
                                      : 'text-slate-300'
                                }`}
                              >
                                {deal.priority} · {deal.probability}%
                              </span>
                            </div>

                            {!isTerminal && (
                              <div
                                className="mt-2.5 pt-2 border-t border-slate-800/70 flex items-center justify-between gap-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <label className="text-[11px] text-slate-500">Move:</label>
                                <select
                                  value={deal.stage}
                                  aria-label={`Change stage for ${deal.title}`}
                                  onChange={(e) =>
                                    void handleMoveStage(deal, e.target.value as DealStage)
                                  }
                                  className="text-xs text-slate-200 bg-[#070B13] border border-slate-700 rounded px-1.5 py-1 focus:outline-none focus:border-sky-400 cursor-pointer"
                                >
                                  {DEAL_STAGES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="surface-panel rounded-xl overflow-hidden">
          {filteredDeals.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-200">No deals match your filters</p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Create a new opportunity or adjust your search criteria.
              </p>
              <button
                type="button"
                onClick={() => onNewDeal('Lead')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Deal</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#080C16] text-xs font-medium text-slate-400">
                    <th className="py-3 px-4">Deal</th>
                    <th className="py-3 px-4">Company &amp; Contact</th>
                    <th className="py-3 px-4">Stage</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4 text-right">Probability</th>
                    <th className="py-3 px-4 text-right">Value</th>
                    <th className="py-3 px-4 text-right">Expected Close</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {filteredDeals.map((deal) => (
                    <tr
                      key={deal.id}
                      onClick={() => onSelectDeal(deal)}
                      className="h-11 hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-medium text-white">{deal.title}</td>
                      <td className="py-2.5 px-4 text-slate-300">
                        {deal.companyName || '—'}
                        {deal.contactName ? ` · ${deal.contactName}` : ''}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-xs font-medium ${
                            deal.stage === 'Closed Won'
                              ? 'text-emerald-400'
                              : deal.stage === 'Closed Lost'
                                ? 'text-rose-400'
                                : 'text-sky-400'
                          }`}
                        >
                          {deal.stage}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-300">{deal.priority}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-300 tabular-nums">
                        {deal.probability}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-medium text-white tabular-nums">
                        {formatCurrency(deal.value, currency)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-400 tabular-nums">
                        {formatShortDate(deal.expectedCloseDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
