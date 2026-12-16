import { useMemo, useState } from 'react';
import { Check, CheckSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PRIORITY_LEVELS, type CrmTask, type PriorityLevel } from '../types/crm';
import { completeTask, deleteTask } from '../services/crmService';
import { formatShortDate, isDueToday, isOverdue } from '../utils/formatters';

interface TasksViewProps {
  tasks: CrmTask[];
  onNewTask: () => void;
  onEditTask: (task: CrmTask) => void;
}

type TaskTab = 'Open' | 'Overdue' | 'Today' | 'Completed';

export function TasksView({ tasks, onNewTask, onEditTask }: TasksViewProps) {
  const [tab, setTab] = useState<TaskTab>('Open');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const open = tasks.filter((t) => t.status === 'Open');
    return {
      Open: open.length,
      Overdue: open.filter((t) => isOverdue(t.dueDate)).length,
      Today: open.filter((t) => isDueToday(t.dueDate)).length,
      Completed: tasks.filter((t) => t.status === 'Completed').length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (tab === 'Completed' && t.status !== 'Completed') return false;
        if (tab === 'Open' && t.status !== 'Open') return false;
        if (tab === 'Overdue' && !(t.status === 'Open' && isOverdue(t.dueDate))) return false;
        if (tab === 'Today' && !(t.status === 'Open' && isDueToday(t.dueDate))) return false;
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.relatedName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
  }, [tasks, tab, priorityFilter, search]);

  const handleComplete = async (task: CrmTask) => {
    if (task.status === 'Completed') return;
    setBusyId(task.id);
    try {
      await completeTask(task.id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (task: CrmTask) => {
    setBusyId(task.id);
    try {
      await deleteTask(task.id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="surface-panel rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1 p-1 bg-[#070B13] border border-slate-800 rounded-lg overflow-x-auto">
            {(['Open', 'Overdue', 'Today', 'Completed'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === t
                    ? 'bg-sky-400/15 text-sky-300 border border-sky-400/30'
                    : 'text-slate-400 border border-transparent hover:text-slate-100'
                }`}
              >
                {t} ({counts[t]})
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or linked records..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#070B13] border border-slate-800 rounded-lg focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#070B13] border border-slate-800 rounded-lg">
            {(['All', ...PRIORITY_LEVELS] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        <button
          type="button"
          onClick={onNewTask}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 whitespace-nowrap shrink-0 cursor-pointer self-start xl:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Task</span>
        </button>
      </div>

      {/* Tasks List */}
      <div className="surface-panel rounded-xl overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center">
            <CheckSquare className="w-7 h-7 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-200">No tasks in {tab}</p>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              Keep deals moving by scheduling calls, quotes, and contract check-ins.
            </p>
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {filteredTasks.map((task) => {
              const overdue = task.status === 'Open' && isOverdue(task.dueDate);
              const done = task.status === 'Completed';
              return (
                <div
                  key={task.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-slate-800/35 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={done || busyId === task.id}
                      onClick={() => void handleComplete(task)}
                      aria-label={done ? 'Task completed' : `Complete ${task.title}`}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? 'bg-emerald-500 border-emerald-500 text-slate-950 cursor-default'
                          : 'border-slate-700 hover:border-sky-400 hover:bg-sky-400/15 text-transparent hover:text-sky-300 cursor-pointer'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          done ? 'text-slate-500 line-through' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                          {task.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1.5">
                        <span
                          className={`font-mono tabular-nums ${
                            overdue ? 'text-rose-400 font-medium' : ''
                          }`}
                        >
                          {overdue
                            ? `Overdue · ${formatShortDate(task.dueDate)}`
                            : `Due ${formatShortDate(task.dueDate)}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            task.priority === 'High'
                              ? 'text-amber-300'
                              : task.priority === 'Low'
                                ? 'text-slate-500'
                                : 'text-slate-300'
                          }`}
                        >
                          {task.priority} Priority
                        </span>
                        {task.relatedType !== 'General' && task.relatedName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {task.relatedType}: {task.relatedName}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!done && (
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        title="Edit task"
                        aria-label={`Edit ${task.title}`}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === task.id}
                      onClick={() => void handleDelete(task)}
                      title="Delete task"
                      aria-label={`Delete ${task.title}`}
                      className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
