import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, Input, Toggle, useToast } from '../components/ui';
import { actions, useStore, SHARED_LABEL } from '../state/store';
import { SHARED_KEYS, type SharedKey } from '../api/types';
import { api, isDemoMode } from '../api/client';
import { profileToApi } from '../api/adapters';
import { Reveal } from '../lib/motion/Reveal';

const EXPLAIN: Record<SharedKey, string> = {
  interests: 'Your interest tags help people find common ground.',
  college: 'Shows your college (self-reported) on your member card.',
  yearBand: 'Shows a broad year band, not your exact enrollment date.',
  goal: 'Your connection intention (friends, study, build, or hobbies).',
  availability: 'Preferred time slots only, used to coordinate activities.',
  language: 'Languages you are comfortable talking in.',
};

const GOAL_LABEL: Record<string, string> = {
  friends: 'Meet new people',
  study: 'Study and learn',
  build: 'Find collaborators',
  hobbies: 'Shared hobbies',
};

export default function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const me = useStore((s) => s.me);
  const [draft, setDraft] = useState('');
  const [tagError, setTagError] = useState('');
  const [saving, setSaving] = useState(false);

  const value = (k: SharedKey): string => {
    switch (k) {
      case 'interests': return me.interests.join(', ') || 'Not set';
      case 'college': return me.college || 'Not set';
      case 'yearBand': return me.yearBand || 'Not set';
      case 'goal': return me.goal ? GOAL_LABEL[me.goal] ?? me.goal : 'Not set';
      case 'availability': return me.availability.join(', ') || 'Not set';
      case 'language': return me.language || 'Not set';
    }
  };

  const shownTo = SHARED_KEYS.filter((k) => me.shared[k]);

  const addInterest = () => {
    const clean = draft.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!clean) return;
    if (me.interests.length >= 8) {
      setTagError('You can keep up to 8 interests.');
      return;
    }
    if (me.interests.includes(clean)) {
      setTagError('Already on your list.');
      return;
    }
    setTagError('');
    actions.setInterests([...me.interests, clean]);
    setDraft('');
  };

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (!isDemoMode) {
        await api<void>('/profile', {
          method: 'PUT',
          body: JSON.stringify(
            profileToApi({
              interests: me.interests,
              adjacent: me.adjacent,
              goal: me.goal || '',
              availability: me.availability,
              sharedFields: shownTo,
              yearBand: me.yearBand,
              language: me.language,
            }),
          ),
        });
      }
      toast.push({ title: 'Profile and sharing preferences saved.' });
      nav('/join');
    } catch (err) {
      toast.push({ title: err instanceof Error ? err.message : 'Could not save profile.', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto grid max-w-5xl gap-6">
        <Reveal>
          <p className="text-sm font-semibold text-muted">Profile</p>
          <h1 className="font-display text-display-md font-bold">Review your profile</h1>
          <p className="mt-2 max-w-2xl text-muted">Nothing is shared until you turn it on. Circle visibility and AI facilitator permissions are controlled separately.</p>
        </Reveal>

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
          <div className="grid gap-6">
            <Card className="grid gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Interest tags</h2>
                <span className="text-xs font-semibold text-muted">{me.interests.length} / 8</span>
              </div>
              {me.interests.length === 0 ? (
                <p className="text-sm text-muted">No interests yet. Add one below.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {me.interests.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => actions.setInterests(me.interests.filter((x) => x !== t))}
                      className="min-h-11 rounded-pill bg-tint-blue px-4 text-sm font-medium"
                      aria-label={`Remove ${t}`}
                    >
                      {t} ✕
                    </button>
                  ))}
                </div>
              )}
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  addInterest();
                }}
              >
                <label htmlFor="new-tag" className="sr-only">Add an interest</label>
                <Input
                  id="new-tag"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (tagError) setTagError('');
                  }}
                  placeholder="Add an interest"
                />
                <Button variant="ghost" type="submit" className="shrink-0">Add</Button>
              </form>
              {tagError && <p role="alert" className="text-xs text-red-700">{tagError}</p>}
            </Card>

            <Card className="grid gap-4">
              <div>
                <h2 className="text-lg font-bold">Visibility permissions</h2>
                <p className="mt-1 text-sm text-muted">Choose what Circle members can see on your card.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {SHARED_KEYS.map((k) => (
                  <div key={k} className="flex items-start justify-between gap-3 rounded-2xl border border-line/60 bg-bg/50 p-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{SHARED_LABEL[k]}</p>
                      <p className="mt-0.5 text-xs text-muted">{EXPLAIN[k]}</p>
                    </div>
                    <Toggle checked={me.shared[k]} onChange={(v) => actions.setShared(k, v)} label={`Share ${SHARED_LABEL[k].toLowerCase()} with Circle`} />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <aside className="grid content-start gap-6 lg:sticky lg:top-6">
            {/* Exact live reflection of Circle-visible sharing permissions */}
            <div className="rounded-card bg-brand-gradient p-6 text-ink shadow-lift" aria-label="Preview of your member card">
              <p className="text-xs font-semibold uppercase tracking-wide">Your card, as Circle members see it</p>
              <p className="mt-4 font-display text-3xl font-bold break-words">{me.firstName || 'Student'}</p>
              {me.shared.college && me.college && <p className="mt-1 text-sm">{me.college}</p>}
              {me.shared.yearBand && me.yearBand && <p className="text-xs font-medium">{me.yearBand}</p>}
              <ul className="mt-4 flex flex-wrap gap-2">
                {me.shared.interests && me.interests.map((t) => (
                  <li key={t} className="rounded-pill bg-white/80 px-3 py-1 text-xs font-medium">{t}</li>
                ))}
                {me.shared.language && me.language && (
                  <li className="rounded-pill bg-white/80 px-3 py-1 text-xs font-medium">{me.language}</li>
                )}
                {me.shared.goal && me.goal && (
                  <li className="rounded-pill bg-white/80 px-3 py-1 text-xs font-medium">{GOAL_LABEL[me.goal] ?? me.goal}</li>
                )}
                {me.shared.availability && me.availability.map((slot) => (
                  <li key={slot} className="rounded-pill bg-white/80 px-3 py-1 text-xs font-medium">{slot}</li>
                ))}
              </ul>
              {shownTo.length === 0 && <p className="mt-4 text-sm">Only your display name is visible.</p>}
            </div>

            <Card className="grid gap-3" tint="blue">
              <h2 className="text-base font-bold">Circle visibility summary</h2>
              <dl className="grid gap-2">
                {SHARED_KEYS.map((k) => (
                  <div
                    key={k}
                    className={`flex items-start justify-between gap-3 rounded-2xl bg-surface px-3 py-2 text-sm ${me.shared[k] ? '' : 'opacity-60'}`}
                  >
                    <dt className="font-semibold">{SHARED_LABEL[k]}</dt>
                    <dd className="text-right break-words">{me.shared[k] ? value(k) : 'Hidden'}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-muted">AI facilitator permissions are managed separately in Settings.</p>
            </Card>

            <Button onClick={() => void confirm()} disabled={saving} className="w-full">
              {saving ? 'Saving…' : 'Save and continue'}
            </Button>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
