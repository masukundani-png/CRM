import { useState } from 'react';
import { ArrowRight, Building2, CheckSquare, Kanban, Users } from 'lucide-react';
import { signInWithGoogle } from '../firebase';

export function AuthLanding() {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-spatial-canvas text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-800/80 bg-[#070B13]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            KME CRM
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a href="#pipeline" className="hover:text-sky-300 transition-colors whitespace-nowrap shrink-0">
              Pipeline
            </a>
            <a href="#contacts" className="hover:text-sky-300 transition-colors whitespace-nowrap shrink-0">
              Contacts
            </a>
            <a href="#accounts" className="hover:text-sky-300 transition-colors whitespace-nowrap shrink-0">
              Companies
            </a>
            <a href="#tasks" className="hover:text-sky-300 transition-colors whitespace-nowrap shrink-0">
              Follow-Ups
            </a>
          </nav>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-semibold text-slate-950 bg-sky-400 rounded-lg hover:bg-sky-300 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Connecting...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-10 lg:py-14 flex flex-col justify-center gap-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 surface-panel rounded-2xl p-8 lg:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-sky-400 tracking-wide mb-3">
                Next-Generation Revenue Operations for SMEs
              </p>
              <h1
                className="font-display text-3xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12] mb-5"
                style={{ textWrap: 'balance' }}
              >
                Command every lead, deal, and follow-up with precision.
              </h1>
              <p className="text-base text-slate-300 leading-relaxed max-w-xl mb-8">
                Designed for forward-moving small and medium businesses that need real-time pipeline clarity, structured client accounts, and zero-friction follow-through.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2.5 px-5 py-3 bg-sky-400 text-slate-950 text-sm font-semibold rounded-lg hover:bg-sky-300 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                >
                  <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-400">
                  Private per-account workspace · Real-time cloud sync
                </span>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="mt-5 p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-sm text-rose-200"
                >
                  {authError}
                </div>
              )}
            </div>

            <div className="mt-10 pt-6 border-t border-slate-800/80 grid grid-cols-3 gap-6">
              <div>
                <p className="font-mono text-xl font-semibold text-white tabular-nums">6 Stages</p>
                <p className="text-xs text-slate-400 mt-1">Lead to Closed Won</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-sky-400 tabular-nums">100%</p>
                <p className="text-xs text-slate-400 mt-1">Owner-isolated records</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold text-white tabular-nums">CSV</p>
                <p className="text-xs text-slate-400 mt-1">Instant directory export</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-800/90 bg-slate-950 min-h-[320px] lg:min-h-[460px] relative">
            {!imgFailed ? (
              <>
                <img
                  src={`${import.meta.env.BASE_URL}src/assets/images/futuristic_kme_workspace_1797428622635.jpg`}
                  alt="Futuristic architectural executive office at twilight"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060910]/70 via-transparent to-transparent pointer-events-none" />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-900 via-[#090F1C] to-slate-950 flex flex-col items-center justify-center p-8 text-center">
                <Building2 className="w-10 h-10 text-sky-400/70 mb-3" />
                <p className="font-display font-semibold text-white">KME CRM Workspace</p>
                <p className="text-sm text-slate-400 mt-1">Pipeline, accounts, contacts, and task tracking</p>
              </div>
            )}
          </div>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div id="pipeline" className="surface-card rounded-xl p-5">
            <Kanban className="w-5 h-5 text-sky-400 mb-3" />
            <h2 className="font-display text-sm font-semibold text-white">Visual Deal Pipeline</h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Move opportunities across six stages with automatic weighted revenue forecasting.
            </p>
          </div>
          <div id="contacts" className="surface-card rounded-xl p-5">
            <Users className="w-5 h-5 text-sky-400 mb-3" />
            <h2 className="font-display text-sm font-semibold text-white">Contact Directory</h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Track leads, active prospects, and customers with call and email history.
            </p>
          </div>
          <div id="accounts" className="surface-card rounded-xl p-5">
            <Building2 className="w-5 h-5 text-sky-400 mb-3" />
            <h2 className="font-display text-sm font-semibold text-white">Company Accounts</h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Connect key stakeholders and active deals under each client organization.
            </p>
          </div>
          <div id="tasks" className="surface-card rounded-xl p-5">
            <CheckSquare className="w-5 h-5 text-sky-400 mb-3" />
            <h2 className="font-display text-sm font-semibold text-white">Follow-Up Tasks</h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Surface overdue reminders and today&apos;s outreach priorities automatically.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
