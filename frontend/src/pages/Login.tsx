import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArcField } from '../components/brand/ArcField';
import { Logomark } from '../components/brand/Logomark';
import { Wordmark } from '../components/brand/Wordmark';
import { Button, Card, DemoTag, Input, Pill } from '../components/ui';
import { actions } from '../state/store';
import { api, isDemoMode } from '../api/client';

const DEMO_USERS = [
  { label: 'New student (Riya)', hint: 'Starts onboarding', onboard: false, name: 'Riya', to: '/onboarding' },
  { label: 'Ananya', hint: 'Demo member, already in a Circle', onboard: true, name: 'Ananya', to: '/communities' },
  { label: 'Moderator (demo)', hint: 'Moderation queue, matching and demo clock', onboard: true, name: 'Moderator', to: '/admin', moderator: true },
];

export default function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [college, setCollege] = useState('');
  const [registering, setRegistering] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

  return (
    <ArcField className="min-h-dvh" variant="soft">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-12">
        <Link to="/" className="flex items-center gap-2 self-center rounded-pill bg-surface/80 px-4 py-2 text-ink shadow-soft">
          <Logomark className="h-6 w-auto" />
          <Wordmark className="text-base" />
        </Link>

        <Card className="grid gap-5 p-6 md:p-8">
          <div>
            <h1 className="text-2xl font-bold">{registering ? 'Create your account' : 'Welcome back'}</h1>
            <p className="mt-2 text-sm text-muted">Your account and profile are stored securely in Social Circles.</p>
          </div>

          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!valid || !password || (registering && (!name.trim() || !college.trim()))) return;
              setPending(true); setError('');
              try {
                await api('/auth/' + (registering ? 'register' : 'login'), {
                  method: 'POST',
                  body: JSON.stringify(registering
                    ? { display_name: name.trim(), email, password, college: college.trim() }
                    : { email, password }),
                });
                if (registering) {
                  actions.signIn(name.replace(/[^a-z]/gi, '') || 'Student');
                  nav('/onboarding');
                } else {
                  const me = await api<{ user: { id: string; display_name: string }; profile: { goal: string } | null; flags: Record<string, boolean> }>('/me');
                  const isAdmin = !!me.flags?.is_admin;
                  const hasProfile = !!me.profile?.goal;
                  actions.signIn(me.user.display_name || 'Student', me.user.id, {
                    onboarded: hasProfile || isAdmin,
                    moderator: isAdmin,
                  });
                  nav(isAdmin ? '/admin' : hasProfile ? '/communities' : '/onboarding');
                }
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : 'Could not sign in. Please try again.');
              } finally { setPending(false); }
            }}
          >
              {registering && <>
                <label htmlFor="name" className="text-sm font-semibold">Display name</label>
                <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </>}
              <label htmlFor="email" className="text-sm font-semibold">College email</label>
              <Input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" aria-describedby="email-hint" />
              {registering && <>
                <label htmlFor="college" className="text-sm font-semibold">College</label>
                <Input id="college" autoComplete="organization" value={college} onChange={(e) => setCollege(e.target.value)} />
              </>}
              <label htmlFor="password" className="text-sm font-semibold">Password</label>
              <Input id="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
              {registering && <p className="text-xs text-muted">Use at least 10 characters.</p>}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <Button type="submit" disabled={!valid || !password || pending || (registering && (!name.trim() || !college.trim()))}>{pending ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}</Button>
              <button type="button" onClick={() => { setRegistering((v) => !v); setError(''); }} className="min-h-11 text-sm font-semibold underline">{registering ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
            </form>
        </Card>

        {isDemoMode && <Card tint="cream" className="grid gap-3 p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Sign in as demo user</h2>
            <Pill className="bg-white">Demo only</Pill>
          </div>
          <ul className="grid gap-2">
            {DEMO_USERS.map((u) => (
              <li key={u.label}>
                <button type="button"
                  onClick={() => {
                    actions.demoSignIn(u.name, u.onboard, 'moderator' in u);
                    nav(u.to);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 text-left shadow-soft hover:bg-white"
                >
                  <span>
                    <span className="block font-semibold">{u.label}</span>
                    <span className="block text-xs text-muted">{u.hint}</span>
                  </span>
                  {u.label === 'Ananya' && <DemoTag />}
                </button>
              </li>
            ))}
          </ul>
        </Card>}
      </main>
    </ArcField>
  );
}
