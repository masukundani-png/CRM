import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckSquare,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { onSyncError, shareWithSuite, startLive, stopLive } from './services/localStore';
import { getUser, isReady, onSessionChange, signOut } from './lib/session';
import {
  ensureUserProfile,
  LOCAL_UID,
  subscribeCollection,
  type ActivityLog,
  type Company,
  type Contact,
  type CrmTask,
  type Deal,
  type UserWorkspaceProfile,
} from './services/crmService';
import type { CrmView, DealStage, TaskRelatedType } from './types/crm';
import { SuiteSignIn } from './components/SuiteSignIn';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { ContactsView } from './components/ContactsView';
import { CompaniesView } from './components/CompaniesView';
import { TasksView } from './components/TasksView';
import { RecordDrawer, type SelectedRecord } from './components/RecordDrawer';
import {
  CompanyModal,
  ContactModal,
  DealModal,
  TaskModal,
  WorkspaceSettingsModal,
} from './components/CrmModals';
import { getInitials } from './utils/formatters';

const NAV_ITEMS: { id: CrmView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'pipeline', label: 'Pipeline', icon: Kanban },
  { id: 'contacts', label: 'Contacts', icon: Users },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
];

function CrmWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  useEffect(() => onSyncError(setSyncError), []);
  const [user, setUser] = useState<{ uid: string; email: string } | null>(null);
  const [profile, setProfile] = useState<UserWorkspaceProfile | null>(null);
  const [activeView, setActiveView] = useState<CrmView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [tasks, setTasks] = useState<CrmTask[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Modal & Drawer States
  const [companyModal, setCompanyModal] = useState<{ open: boolean; editing: Company | null }>({
    open: false,
    editing: null,
  });
  const [contactModal, setContactModal] = useState<{ open: boolean; editing: Contact | null }>({
    open: false,
    editing: null,
  });
  const [dealModal, setDealModal] = useState<{
    open: boolean;
    editing: Deal | null;
    defaultStage: DealStage;
  }>({ open: false, editing: null, defaultStage: 'Lead' });
  const [taskModal, setTaskModal] = useState<{
    open: boolean;
    editing: CrmTask | null;
    defaultRelated?: { type: TaskRelatedType; id: string; name: string };
  }>({ open: false, editing: null });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedRef, setSelectedRef] = useState<{
    kind: 'Deal' | 'Contact' | 'Company';
    id: string;
  } | null>(null);

  // One sign-in for every KME app: follow the shared session, including sign-out elsewhere.
  useEffect(() => {
    const sync = () => {
      if (!isReady()) return; // live mode: wait for the first session check
      const su = getUser();
      if (su) {
        startLive();
        void ensureUserProfile(LOCAL_UID, su.name).then((prof) => {
          setProfile(prof);
          setUser({ uid: LOCAL_UID, email: su.email });
          setAuthReady(true);
          shareWithSuite();
        });
      } else {
        stopLive();
        setUser(null);
        setProfile(null);
        setAuthReady(true);
      }
    };
    sync();
    return onSessionChange(sync);
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setDataLoading(false);
    };

    const unsubCompanies = subscribeCollection<Company>('companies', uid, 100, (items) => {
      setCompanies(items);
      markLoaded();
    });
    const unsubContacts = subscribeCollection<Contact>('contacts', uid, 200, (items) => {
      setContacts(items);
      markLoaded();
    });
    const unsubDeals = subscribeCollection<Deal>('deals', uid, 200, (items) => {
      setDeals(items);
      markLoaded();
    });
    const unsubTasks = subscribeCollection<CrmTask>('tasks', uid, 200, (items) => {
      setTasks(items);
      markLoaded();
    });
    const unsubActivities = subscribeCollection<ActivityLog>('activities', uid, 100, (items) => {
      setActivities(items);
    });

    return () => {
      unsubCompanies();
      unsubContacts();
      unsubDeals();
      unsubTasks();
      unsubActivities();
    };
  }, [authReady, uid]);

  const selectedRecord: SelectedRecord | null = useMemo(() => {
    if (!selectedRef) return null;
    if (selectedRef.kind === 'Deal') {
      const rec = deals.find((d) => d.id === selectedRef.id);
      return rec ? { kind: 'Deal', record: rec } : null;
    }
    if (selectedRef.kind === 'Contact') {
      const rec = contacts.find((c) => c.id === selectedRef.id);
      return rec ? { kind: 'Contact', record: rec } : null;
    }
    const rec = companies.find((c) => c.id === selectedRef.id);
    return rec ? { kind: 'Company', record: rec } : null;
  }, [selectedRef, deals, contacts, companies]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-spatial-canvas flex items-center justify-center">
        <div className="text-sm text-slate-400 font-mono">Loading workspace...</div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <SuiteSignIn appName="CRM" onSignedIn={() => undefined} />
    );
  }

  const currency = profile.currency;
  const currentViewLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Overview';

  const handlePrimaryCreate = () => {
    if (activeView === 'contacts') {
      setContactModal({ open: true, editing: null });
    } else if (activeView === 'companies') {
      setCompanyModal({ open: true, editing: null });
    } else if (activeView === 'tasks') {
      setTaskModal({ open: true, editing: null });
    } else {
      setDealModal({ open: true, editing: null, defaultStage: 'Lead' });
    }
  };

  const primaryCreateLabel =
    activeView === 'contacts'
      ? 'New Contact'
      : activeView === 'companies'
        ? 'New Company'
        : activeView === 'tasks'
          ? 'New Task'
          : 'New Deal';

  const openTaskCount = tasks.filter((t) => t.status === 'Open').length;

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#080C15]/95 backdrop-blur-xl border-r border-slate-800/80 w-[252px]">
      <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
        <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          KME CRM
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const count =
            item.id === 'pipeline'
              ? deals.length
              : item.id === 'contacts'
                ? contacts.length
                : item.id === 'companies'
                  ? companies.length
                  : item.id === 'tasks'
                    ? openTaskCount
                    : null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-sky-400/15 text-sky-300 border border-sky-400/35 shadow-[inset_0_1px_0_0_rgba(56,189,248,0.18)]'
                  : 'text-slate-400 border border-transparent hover:text-slate-100 hover:bg-slate-800/50'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-400' : ''}`} />
                <span>{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    active ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 space-y-1">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 shrink-0 text-slate-400" />
          <span className="truncate">{profile.companyName}</span>
        </button>

        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center font-display text-xs font-semibold text-sky-300 shrink-0">
              {getInitials(profile.displayName)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-100 truncate">{profile.displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              signOut();
              setUser(null);
              setProfile(null);
              setCompanies([]);
              setContacts([]);
              setDeals([]);
              setTasks([]);
              setActivities([]);
            }}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-spatial-canvas text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-black/70 backdrop-blur-xs">
          <aside className="h-full">{sidebarContent}</aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#080C15]/85 backdrop-blur-xl border-b border-slate-800/80 px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800/60 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 whitespace-nowrap truncate max-w-[160px]">
                {profile.companyName}
              </span>
              <span className="text-slate-600">/</span>
              <h1 className="font-display font-semibold text-white whitespace-nowrap">
                {currentViewLabel}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrimaryCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{primaryCreateLabel}</span>
          </button>
        </header>

        {syncError && (
          <p role="alert" className="border-b border-rose-500/30 bg-rose-500/10 px-6 py-2 text-sm text-rose-200">Not saved: {syncError}</p>
        )}
        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'overview' && (
            <OverviewView
              profile={profile}
              currency={currency}
              companies={companies}
              contacts={contacts}
              deals={deals}
              tasks={tasks}
              activities={activities}
              loading={dataLoading}
              onNavigate={setActiveView}
              onNewDeal={() => setDealModal({ open: true, editing: null, defaultStage: 'Lead' })}
              onNewContact={() => setContactModal({ open: true, editing: null })}
              onNewTask={() => setTaskModal({ open: true, editing: null })}
              onDemoSeeded={() => setProfile({ ...profile, hasSeededDemo: true })}
            />
          )}

          {activeView === 'pipeline' && (
            <PipelineView
              uid={user.uid}
              currency={currency}
              deals={deals}
              activities={activities}
              onNewDeal={(stage) =>
                setDealModal({ open: true, editing: null, defaultStage: stage ?? 'Lead' })
              }
              onSelectDeal={(deal) => setSelectedRef({ kind: 'Deal', id: deal.id })}
            />
          )}

          {activeView === 'contacts' && (
            <ContactsView
              contacts={contacts}
              onNewContact={() => setContactModal({ open: true, editing: null })}
              onEditContact={(contact) => setContactModal({ open: true, editing: contact })}
              onSelectContact={(contact) => setSelectedRef({ kind: 'Contact', id: contact.id })}
            />
          )}

          {activeView === 'companies' && (
            <CompaniesView
              currency={currency}
              companies={companies}
              contacts={contacts}
              deals={deals}
              onNewCompany={() => setCompanyModal({ open: true, editing: null })}
              onEditCompany={(company) => setCompanyModal({ open: true, editing: company })}
              onSelectCompany={(company) => setSelectedRef({ kind: 'Company', id: company.id })}
            />
          )}

          {activeView === 'tasks' && (
            <TasksView
              tasks={tasks}
              onNewTask={() => setTaskModal({ open: true, editing: null })}
              onEditTask={(task) => setTaskModal({ open: true, editing: task })}
            />
          )}
        </main>
      </div>

      {/* Record Detail Drawer */}
      {selectedRecord && (
        <RecordDrawer
          uid={user.uid}
          currency={currency}
          selected={selectedRecord}
          companies={companies}
          contacts={contacts}
          deals={deals}
          tasks={tasks}
          activities={activities}
          onClose={() => setSelectedRef(null)}
          onEditDeal={(deal) => setDealModal({ open: true, editing: deal, defaultStage: deal.stage })}
          onEditContact={(contact) => setContactModal({ open: true, editing: contact })}
          onEditCompany={(company) => setCompanyModal({ open: true, editing: company })}
          onNewTaskFor={(related) =>
            setTaskModal({ open: true, editing: null, defaultRelated: related })
          }
        />
      )}

      {/* Modals */}
      {companyModal.open && (
        <CompanyModal
          uid={user.uid}
          editing={companyModal.editing}
          onClose={() => setCompanyModal({ open: false, editing: null })}
        />
      )}

      {contactModal.open && (
        <ContactModal
          uid={user.uid}
          editing={contactModal.editing}
          companies={companies}
          onClose={() => setContactModal({ open: false, editing: null })}
        />
      )}

      {dealModal.open && (
        <DealModal
          uid={user.uid}
          editing={dealModal.editing}
          companies={companies}
          contacts={contacts}
          defaultStage={dealModal.defaultStage}
          onClose={() => setDealModal({ open: false, editing: null, defaultStage: 'Lead' })}
        />
      )}

      {taskModal.open && (
        <TaskModal
          uid={user.uid}
          editing={taskModal.editing}
          deals={deals}
          contacts={contacts}
          companies={companies}
          defaultRelated={taskModal.defaultRelated}
          onClose={() => setTaskModal({ open: false, editing: null })}
        />
      )}

      {settingsOpen && (
        <WorkspaceSettingsModal
          profile={profile}
          onUpdated={setProfile}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrmWorkspace />
    </ErrorBoundary>
  );
}
