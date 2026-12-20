import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Logomark } from '../brand/Logomark';
import { Wordmark } from '../brand/Wordmark';
import { BottomNav, type NavItem } from './BottomNav';
import { DemoTag } from '../ui';
import { useStore } from '../../state/store';
import { isDemoMode } from '../../api/client';

interface AppShellProps {
  children: ReactNode;
  rail?: ReactNode;
  action?: { to?: string; onClick?: () => void; label: string };
  hideBottomNav?: boolean;
}

/** Desktop: rounded floating shell on a soft gradient backdrop. Mobile: full-bleed with a compact header and bottom pill nav. */
export function AppShell({ children, rail, action, hideBottomNav = false }: AppShellProps) {
  const { pathname } = useLocation();
  const leftCircle = useStore((s) => s.leftCircle);
  const activeCircleId = useStore((s) => s.activeCircleId);
  const isModerator = useStore((s) => s.isModerator);
  const onboarded = useStore((s) => s.onboarded);

  const circleTo = leftCircle
    ? '/circle/left'
    : activeCircleId
      ? `/circle/${activeCircleId}`
      : onboarded
        ? '/circle/reveal'
        : '/onboarding';

  const navItems: NavItem[] = [
    { to: '/communities', label: 'Explore', icon: '⌂', match: (p) => p === '/communities' || p.startsWith('/communities/') || p.startsWith('/threads/') },
    { to: circleTo, label: 'Circle', icon: '◯', match: (p) => p.startsWith('/circle') },
    { to: '/notes', label: 'Notes', icon: '✎', match: (p) => p.startsWith('/notes') },
    { to: '/profile', label: 'Profile', icon: '☺', match: (p) => p.startsWith('/profile') },
  ];
  const sideLinks: NavItem[] = [
    ...navItems,
    { to: '/settings', label: 'Settings', icon: '⚙', match: (p) => p.startsWith('/settings') },
  ];

  return (
    <div className="min-h-dvh md:bg-brand-gradient md:p-6">
      <div className="mx-auto flex min-h-dvh max-w-[1280px] flex-col md:min-h-[calc(100dvh-48px)] md:flex-row md:overflow-hidden md:rounded-card md:bg-surface md:shadow-lift">
        {/* Compact mobile header */}
        <header className="flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
          <Link to="/communities" className="flex items-center gap-2 text-ink">
            <Logomark className="h-6 w-auto" />
            <Wordmark className="text-base" />
          </Link>
          <Link
            to="/settings"
            aria-label="Settings"
            aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill text-base ${
              pathname.startsWith('/settings') ? 'bg-ink text-white' : 'text-ink hover:bg-tint-cream'
            }`}
          >
            <span aria-hidden="true">⚙</span>
          </Link>
        </header>

        <aside aria-label="Sidebar" className="hidden w-60 shrink-0 flex-col gap-1 border-r border-line p-5 md:flex">
          <Link to="/communities" className="mb-6 flex items-center gap-2 text-ink">
            <Logomark className="h-7 w-auto" />
            <Wordmark />
          </Link>
          <nav aria-label="Primary" className="flex flex-col gap-1">
            {sideLinks.map((i) => {
              const active = i.match ? i.match(pathname) : pathname === i.to;
              return (
                <NavLink
                  key={i.label}
                  to={i.to}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-pill px-4 text-sm font-semibold transition-colors ${
                    active ? 'bg-ink text-white' : 'text-ink hover:bg-tint-cream'
                  }`}
                >
                  <span aria-hidden="true">{i.icon}</span>
                  {i.label}
                </NavLink>
              );
            })}
          </nav>
          <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4 text-xs text-muted">
            <p className="px-4 py-1 text-[11px] font-medium text-muted">Prototype with demo data</p>
            <Link to="/privacy" className="flex min-h-11 items-center rounded-pill px-4 py-2 hover:bg-tint-cream">
              Privacy notice
            </Link>
            {isModerator && (
              <Link to="/admin" className="flex min-h-11 items-center justify-between rounded-pill px-4 py-2 hover:bg-tint-cream">
                <span>Admin</span>
                {isDemoMode && <DemoTag />}
              </Link>
            )}
            {isDemoMode && (
              <Link to="/demo" className="flex min-h-11 items-center rounded-pill px-4 py-2 hover:bg-tint-cream">
                Demo script
              </Link>
            )}
          </div>
        </aside>

        <main
          id="main"
          className={`min-w-0 flex-1 px-4 pt-5 md:px-8 md:pb-10 md:pt-8 ${
            hideBottomNav ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]' : 'pb-[calc(7.5rem+env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </main>

        {rail && <aside aria-label="Side panel" className="hidden w-80 shrink-0 border-l border-line p-6 xl:block">{rail}</aside>}
      </div>
      {!hideBottomNav && <BottomNav items={navItems} action={action} />}
    </div>
  );
}
