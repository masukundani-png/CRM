import { useState } from 'react';

export function AuthLanding({ onEnter }: { onEnter: () => Promise<void> }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enterDemo = async () => {
    setOpening(true);
    setError(null);
    try {
      await onEnter();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open the workspace.');
      setOpening(false);
    }
  };

  return (
    <div
      className="min-h-screen text-slate-100 flex items-start justify-center px-4 pt-[12vh]"
      style={{
        background:
          'radial-gradient(60% 50% at 0% 0%, rgba(13,77,89,0.45), transparent 70%), radial-gradient(50% 45% at 100% 0%, rgba(48,32,110,0.4), transparent 70%), #03060d',
      }}
    >
      <div className="w-full max-w-[480px] rounded-3xl border border-slate-800 bg-[#0f1013] p-10 shadow-2xl shadow-black/60 self-start">
        <div className="flex items-center gap-4 mb-7">
          <div className="w-[50px] h-[50px] rounded-2xl bg-gradient-to-br from-sky-400 to-violet-500 flex items-center justify-center text-slate-950 font-bold text-lg">
            K
          </div>
          <div>
            <p className="font-display text-xl font-bold tracking-[0.3em] text-white">KME</p>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-600">
              Sign in to your workspace
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-amber-700/50 bg-amber-950/30 px-4 py-3 text-sm text-amber-200 mb-7">
          Accounts aren't enabled yet. Use demo mode to explore the workspace — your data is saved
          privately in this browser.
        </div>

        <label className="block font-mono text-[11px] uppercase tracking-[0.2em] text-slate-400 mb-2">
          Email
        </label>
        <input
          type="email"
          disabled
          className="w-full h-[46px] rounded-xl bg-[#0a0b0d] border border-slate-800 mb-6 opacity-60"
        />
        <label className="block font-mono text-[11px] uppercase tracking-[0.2em] text-slate-400 mb-2">
          Password
        </label>
        <input
          type="password"
          disabled
          className="w-full h-[46px] rounded-xl bg-[#0a0b0d] border border-slate-800 mb-5 opacity-60"
        />

        <button
          type="button"
          disabled
          className="w-full h-[50px] rounded-xl bg-gradient-to-r from-teal-700 to-violet-800 text-slate-950/70 font-semibold opacity-60 cursor-not-allowed"
        >
          Sign in
        </button>

        <button
          type="button"
          onClick={enterDemo}
          disabled={opening}
          className="mt-5 w-full h-[50px] rounded-xl bg-sky-400 text-slate-950 font-semibold hover:bg-sky-300 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          {opening ? 'Opening...' : 'Enter demo mode'}
        </button>

        {error && (
          <p role="alert" className="mt-4 text-sm text-rose-300 text-center">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
