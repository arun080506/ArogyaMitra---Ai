import { useEffect, useState, type ReactNode } from 'react';
import { ROUTES, type RoutePath } from '../hooks/useHashRoute';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useAppData } from '../state/AppContext';
import { DemoBadge } from './ui';

export function Layout({ route, children }: { route: RoutePath; children: ReactNode }) {
  const online = useOnlineStatus();
  const { pendingSync } = useAppData();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [route]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-brand-900 p-4 text-white lg:flex">
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}arogyamitra-logo.svg`} alt="" className="h-10 w-10 rounded-xl" />
          <p className="font-display text-xl font-bold">ArogyaMitra</p>
        </div>
        <p className="mb-6 text-xs text-brand-200">Health-worker companion</p>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {ROUTES.map((r) => (
            <a
              key={r.path}
              href={`#/${r.path}`}
              aria-current={route === r.path ? 'page' : undefined}
              className={`rounded-xl px-3 py-3 text-sm font-medium transition ${route === r.path ? 'bg-white font-bold text-brand-900 shadow-sm' : 'text-brand-100 hover:bg-brand-800 hover:text-white'}`}
            >
              {r.label}
            </a>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((value) => !value)}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold text-brand-900 shadow-sm lg:hidden"
              aria-label="Open dashboard menu"
              aria-expanded={mobileMenuOpen}
            >
              <span className="flex flex-col gap-1">
                <span className="block h-0.5 w-4 rounded-full bg-brand-900" />
                <span className="block h-0.5 w-4 rounded-full bg-brand-900" />
                <span className="block h-0.5 w-4 rounded-full bg-brand-900" />
              </span>
              Menu
            </button>
            <span className="flex items-center gap-2 font-display text-base font-bold text-brand-900 lg:hidden">
              <img src={`${import.meta.env.BASE_URL}arogyamitra-logo.svg`} alt="" className="h-8 w-8 rounded-lg" />
              ArogyaMitra
            </span>
            <DemoBadge />
          </div>
          <div className="flex items-center gap-3 text-sm" aria-live="polite">
            {pendingSync > 0 && <span className="text-slate-700">{pendingSync} change(s) queued</span>}
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${online ? 'bg-brand-100 text-brand-800' : 'bg-saffron-500 text-ink'}`}>
              {online ? 'Online' : 'Offline - working locally'}
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 h-full w-full cursor-default bg-slate-950/50" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label="Main navigation" className="absolute inset-x-4 top-16 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <span className="text-sm font-bold uppercase tracking-[0.08em] text-slate-500">Dashboards</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
            <nav aria-label="Mobile main" className="grid grid-cols-2 gap-2">
              {ROUTES.map((r) => (
                <a
                  key={r.path}
                  href={`#/${r.path}`}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={route === r.path ? 'page' : undefined}
                  className={`rounded-xl px-3 py-3 text-center text-xs font-semibold ${route === r.path ? 'bg-brand-900 text-white' : 'bg-slate-100 text-slate-700'}`}
                >
                  {r.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
