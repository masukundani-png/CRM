import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  Database,
  Plus,
} from 'lucide-react';
import {
  DEAL_STAGES,
  type ActivityLog,
  type Company,
  type Contact,
  type CrmTask,
  type CrmView,
  type CurrencyCode,
  type Deal,
  type UserWorkspaceProfile,
} from '../types/crm';
import { completeTask, seedSampleSmeDataset } from '../services/crmService';
import {
  formatCurrency,
  formatShortDate,
  formatTimestamp,
  isOverdue,
} from '../utils/formatters';

interface OverviewViewProps {
  profile: UserWorkspaceProfile;
  currency: CurrencyCode;
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  tasks: CrmTask[];
  activities: ActivityLog[];
  loading: boolean;
  onNavigate: (view: CrmView) => void;
  onNewDeal: () => void;
  onNewContact: () => void;
  onNewTask: () => void;
  onDemoSeeded: () => void;
}

export function OverviewView({
  profile,
  currency,
  companies,
  contacts,
  deals,
  tasks,
  activities,
  loading,
  onNavigate,
  onNewDeal,
  onNewContact,
  onNewTask,
  onDemoSeeded,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);

  const metrics = useMemo(() => {
    const openDeals = deals.filter((d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost');
    const wonDeals = deals.filter((d) => d.stage === 'Closed Won');
    const openPipeline = openDeals.reduce((sum, d) => sum + d.value, 0);
    const weightedForecast = openDeals.reduce(
      (sum, d) => sum + d.value * (d.probability / 100),
      0,
    );
    const wonRevenue = wonDeals.reduce((sum, d) => sum + d.value, 0);
    const openTasks = tasks.filter((t) => t.status === 'Open');
    const overdueTasks = openTasks.filter((t) => isOverdue(t.dueDate));

    return {
      openPipeline,
      openDealsCount: openDeals.length,
      weightedForecast,
      wonRevenue,
      wonDealsCount: wonDeals.length,
      openTasksCount: openTasks.length,
      overdueCount: overdueTasks.length,
    };
  }, [deals, tasks]);

  const stageSummary = useMemo(() => {
    const activeStages = DEAL_STAGES.filter((s) => s !== 'Closed Lost');
    const maxVal = Math.max(
      1,
      ...activeStages.map((s) =>
        deals.filter((d) => d.stage === s).reduce((sum, d) => sum + d.value, 0),
      ),
    );
    return activeStages.map((stage) => {
      const stageDeals = deals.filter((d) => d.stage === stage);
      const total = stageDeals.reduce((sum, d) => sum + d.value, 0);
      return {
        stage,
        count: stageDeals.length,
        total,
        widthPct: Math.round((total / maxVal) * 100),
      };
    });
  }, [deals]);

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status === 'Open')
      .slice()
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
      .slice(0, 6);
  }, [tasks]);

  const recentActivities = useMemo(() => {
    return activities
      .slice()
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
      .slice(0, 6);
  }, [activities]);

  const isEmptyWorkspace =
    !loading && companies.length === 0 && contacts.length === 0 && deals.length === 0;

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await seedSampleSmeDataset(profile.ownerId);
      onDemoSeeded();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[108px] bg-white border border-slate-200 rounded-xl p-5 animate-pulse">
              <div className="h-3 w-24 bg-slate-200 rounded mb-4" />
              <div className="h-7 w-32 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isEmptyWorkspace && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Welcome to {profile.companyName}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Add your first company, contact, or deal to start tracking revenue—or load a realistic SME sample dataset to explore the workflow.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!profile.hasSeededDemo && (
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{seeding ? 'Loading Sample Data...' : 'Load Sample SME Data'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNewDeal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Deal</span>
            </button>
          </div>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Open Pipeline</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatCurrency(metrics.openPipeline, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            <span className="font-mono tabular-nums">{metrics.openDealsCount}</span> active deals
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Weighted Forecast</p>
          <p className="font-mono text-2xl font-semibold text-blue-700 tabular-nums mt-2">
            {formatCurrency(metrics.weightedForecast, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2">Probability-adjusted value</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Closed Won Revenue</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-2">
            {formatCurrency(metrics.wonRevenue, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            <span className="font-mono tabular-nums">{metrics.wonDealsCount}</span> deals won
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Open Follow-Ups</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {metrics.openTasksCount}
          </p>
          <p className="text-xs mt-2">
            {metrics.overdueCount > 0 ? (
              <span className="text-red-700 font-medium font-mono tabular-nums">
                {metrics.overdueCount} overdue
              </span>
            ) : (
              <span className="text-slate-500">All tasks on schedule</span>
            )}
          </p>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pipeline Stage Breakdown */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Pipeline by Stage
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribution across active stages and closed wins
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {stageSummary.map((row) => (
              <div key={row.stage} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800">{row.stage}</span>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      · {row.count} {row.count === 1 ? 'deal' : 'deals'}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-medium text-slate-900 tabular-nums">
                    {formatCurrency(row.total, currency)}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      row.stage === 'Closed Won' ? 'bg-emerald-600' : 'bg-blue-700'
                    }`}
                    style={{ width: `${row.total > 0 ? Math.max(4, row.widthPct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <div className="flex items-center gap-4">
              <span>
                Companies:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">{companies.length}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Contacts:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">{contacts.length}</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onNewContact}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
              >
                + Add Contact
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contacts')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Browse Directory
              </button>
            </div>
          </div>
        </section>

        {/* Due Follow-Up Tasks */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Priority Follow-Ups
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Next tasks requiring attention</p>
            </div>
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <CheckSquare className="w-6 h-6 text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-700">No open follow-up tasks</p>
              <p className="text-xs text-slate-500 mt-1">
                Schedule calls or proposal reminders to stay ahead of deals.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 mt-2">
              {upcomingTasks.map((task) => {
                const overdue = isOverdue(task.dueDate);
                return (
                  <li key={task.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => completeTask(task.id)}
                      title="Mark task completed"
                      aria-label={`Complete ${task.title}`}
                      className="mt-0.5 w-5 h-5 rounded border border-slate-300 hover:border-blue-700 hover:bg-blue-50 flex items-center justify-center text-transparent hover:text-blue-700 transition-colors shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span
                          className={`font-mono tabular-nums ${
                            overdue ? 'text-red-700 font-medium' : ''
                          }`}
                        >
                          {overdue ? `Overdue (${formatShortDate(task.dueDate)})` : formatShortDate(task.dueDate)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'High'
                              ? 'text-amber-700 font-medium'
                              : 'text-slate-500'
                          }
                        >
                          {task.priority}
                        </span>
                        {task.relatedName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[160px]">{task.relatedName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-auto pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              <span>View All Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Recent Activity Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Customer Activity
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Logged calls, emails, meetings, and stage changes across your workspace
            </p>
          </div>
        </div>
        {recentActivities.length === 0 ? (
          <p className="text-sm text-slate-500 py-6">
            Activity entries appear here as you move deals across stages or log customer calls and notes.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentActivities.map((act) => (
              <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 font-medium truncate">{act.summary}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {act.type} · {act.relatedType}: {act.relatedName}
                    {act.details ? ` — ${act.details}` : ''}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                  {formatTimestamp(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
