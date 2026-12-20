import { lazy, Suspense, useLayoutEffect, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LenisProvider, useLenis } from './lib/motion/lenis';
import { PageTransition } from './lib/motion/PageTransition';
import { ToastProvider } from './components/ui';
import { Skeleton } from './components/ui';
import { useStore } from './state/store';
import { isDemoMode } from './api/client';

const Landing = lazy(() => import('./pages/Landing'));
const Styleguide = lazy(() => import('./pages/Styleguide'));
const Login = lazy(() => import('./pages/Login'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Profile = lazy(() => import('./pages/Profile'));
const Join = lazy(() => import('./pages/Join'));
const Reveal = lazy(() => import('./pages/Reveal'));
const Communities = lazy(() => import('./pages/Communities'));
const Community = lazy(() => import('./pages/Community'));
const Thread = lazy(() => import('./pages/Thread'));
const Room = lazy(() => import('./pages/Room'));
const Continuation = lazy(() => import('./pages/Continuation'));
const Settings = lazy(() => import('./pages/Settings'));
const Notes = lazy(() => import('./pages/Notes'));
const Admin = lazy(() => import('./pages/Admin'));
const DemoScript = lazy(() => import('./pages/DemoScript'));
const NotFound = lazy(() => import('./pages/NotFound'));
const CircleLeft = lazy(() => import('./pages/CircleLeft'));
const Privacy = lazy(() => import('./pages/Privacy'));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

/** Scroll to top on every navigation (Lenis when active, native otherwise). */
function ScrollReset() {
  const { pathname } = useLocation();
  const lenis = useLenis();
  // Layout effect: runs before the Lenis provider tears down the previous instance, so the reset never touches a destroyed instance.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname resets scroll to the top on every route change
  useLayoutEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
  }, [pathname, lenis]);
  return null;
}

function Fallback() {
  return (
    <div className="mx-auto grid max-w-3xl gap-4 p-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

/** Guard: the demo requires a sign-in and a finished onboarding for app screens. */
function Guard({ children, needOnboarding = true }: { children: ReactNode; needOnboarding?: boolean }) {
  const signedIn = useStore((s) => s.signedIn);
  const onboarded = useStore((s) => s.onboarded);
  if (!signedIn) return <Navigate to="/login" replace />;
  if (needOnboarding && !onboarded) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function CircleRedirect() {
  const activeCircleId = useStore((s) => s.activeCircleId);
  const leftCircle = useStore((s) => s.leftCircle);
  if (leftCircle) return <Navigate to="/circle/left" replace />;
  if (activeCircleId) return <Navigate to={`/circle/${activeCircleId}`} replace />;
  return <Navigate to="/circle/reveal" replace />;
}

function Shell() {
  const { pathname } = useLocation();
  // Lenis is off on the Circle room chat route (and disabled by reduced-motion inside the provider).
  const isRoom = /^\/circle\/(?!reveal$|left$)[^/]+$/.test(pathname);
  return (
    <LenisProvider enabled={!isRoom}>
      <ScrollReset />
      <PageTransition>
        <Suspense fallback={<Fallback />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/login" element={<Login />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/profile" element={<Guard><Profile /></Guard>} />
            <Route path="/join" element={<Guard><Join /></Guard>} />
            <Route path="/circle/reveal" element={<Guard><Reveal /></Guard>} />
            <Route path="/circle/left" element={<Guard><CircleLeft /></Guard>} />
            <Route path="/circle/:id" element={<Guard><Room /></Guard>} />
            <Route path="/circle/:id/continue" element={<Guard><Continuation /></Guard>} />
            <Route path="/communities" element={<Guard><Communities /></Guard>} />
            <Route path="/communities/:id" element={<Guard><Community /></Guard>} />
            <Route path="/threads/:id" element={<Guard><Thread /></Guard>} />
            <Route path="/settings" element={<Guard><Settings /></Guard>} />
            <Route path="/notes" element={<Guard><Notes /></Guard>} />
            <Route path="/admin" element={<Guard><Admin /></Guard>} />
            <Route path="/demo" element={<DemoScript />} />
            {isDemoMode && <Route path="/styleguide" element={<Styleguide />} />}
            <Route path="/home" element={<Navigate to="/communities" replace />} />
            <Route path="/circle" element={<Guard><CircleRedirect /></Guard>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </PageTransition>
    </LenisProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
