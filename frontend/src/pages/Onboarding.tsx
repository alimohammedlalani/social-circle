import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logomark } from '../components/brand/Logomark';
import { ArcField } from '../components/brand/ArcField';
import { Button, Chip, Input, Card, ProgressBar } from '../components/ui';
import { CollegePicker } from '../components/ui/CollegePicker';
import { actions, getState, useStore, type Picks } from '../state/store';
import { api, isDemoMode } from '../api/client';
import { profileToApi } from '../api/adapters';
import { gsap, EASE, reducedMotion } from '../lib/motion/gsap';

const INTERESTS = [
  'film photography',
  'startups',
  'chess',
  'poetry',
  'coding',
  'indie music',
  'board games',
  'design',
  'creative writing',
  'data',
  'music production',
  'hackathons',
];
const GOALS: { id: Picks['goal']; label: string; hint: string }[] = [
  { id: 'friends', label: 'Meet new people', hint: 'Make friends and talk casually' },
  { id: 'study', label: 'Study and learn', hint: 'Share notes and learn together' },
  { id: 'build', label: 'Find collaborators', hint: 'Build projects and ideas' },
  { id: 'hobbies', label: 'Shared hobbies', hint: 'Explore activities together' },
];
const SLOTS = ['Weekday evening', 'Sat evening', 'Sun morning'];
const LANGS = ['English', 'Telugu', 'Hindi', 'Urdu'];
const YEARS = ['1st year', '2nd year', '3rd year', '4th year+'];
const INTEREST_MAX = 8;
const TAG_MAX_LEN = 32;
const SLOT_MAX = 2;

const normalizeTag = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

type Step = 'intro' | 'identity' | 'year' | 'language' | 'interests' | 'goal' | 'availability' | 'review';
const ORDER: Step[] = ['intro', 'identity', 'year', 'language', 'interests', 'goal', 'availability', 'review'];
const USER_STEPS: Step[] = ORDER.filter((s) => s !== 'intro');

export default function Onboarding() {
  const nav = useNavigate();
  const picks = useStore((s) => s.picks);
  const currentName = useStore((s) => s.me.firstName);
  const [step, setStep] = useState<Step>('intro');
  const [displayName, setDisplayName] = useState(currentName === 'Student' ? '' : currentName);
  const [customTag, setCustomTag] = useState('');
  const [tagError, setTagError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const transitioning = useRef(false);
  const card = useRef<HTMLDivElement>(null);

  const idx = ORDER.indexOf(step);
  const userPos = USER_STEPS.indexOf(step) + 1;
  const progress = step === 'intro' ? 0 : Math.round((userPos / USER_STEPS.length) * 100);

  // Enter animation with safe cleanup.
  // biome-ignore lint/correctness/useExhaustiveDependencies: replays on step change
  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const tween = reducedMotion()
      ? gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.15, onComplete: () => { transitioning.current = false; } })
      : gsap.fromTo(
          el,
          { x: 20, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.35, ease: EASE.enter, clearProps: 'transform', onComplete: () => { transitioning.current = false; } },
        );
    return () => {
      tween.kill();
    };
  }, [step]);

  const go = (next: Step) => {
    if (transitioning.current || next === step) return;
    transitioning.current = true;
    const el = card.current;
    if (!el || reducedMotion()) {
      setStep(next);
      return;
    }
    gsap.to(el, {
      x: -20,
      opacity: 0,
      duration: 0.18,
      ease: 'power2.in',
      onComplete: () => setStep(next),
    });
  };

  const nextStep = () => go(ORDER[Math.min(idx + 1, ORDER.length - 1)]);
  const prevStep = () => go(ORDER[Math.max(idx - 1, 0)]);

  const addCustomInterest = () => {
    const clean = normalizeTag(customTag);
    if (!clean) return;
    if (clean.length > TAG_MAX_LEN) {
      setTagError(`Keep tags under ${TAG_MAX_LEN} characters.`);
      return;
    }
    if (picks.interests.length >= INTEREST_MAX) {
      setTagError(`You can pick up to ${INTEREST_MAX} interests.`);
      return;
    }
    if (picks.interests.some((t) => normalizeTag(t) === clean)) {
      setTagError('You already added that interest.');
      return;
    }
    setTagError('');
    actions.setPick('interests', [...picks.interests, clean]);
    setCustomTag('');
  };

  const complete = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError('');
    const finalName = displayName.trim();
    try {
      if (finalName) actions.signIn(finalName, getState().accountId);
      if (!isDemoMode) {
        await api<void>('/profile', {
          method: 'PUT',
          body: JSON.stringify(
            profileToApi({
              interests: picks.interests,
              adjacent: [],
              goal: picks.goal || '',
              availability: picks.availability,
              sharedFields: [],
              yearBand: picks.yearBand,
              language: picks.language[0] ?? '',
            }),
          ),
        });
      }
      actions.finishOnboarding([]);
      nav('/profile');
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ArcField className="min-h-dvh" variant="soft" drift={false}>
      <main className="mx-auto flex min-h-dvh w-full max-w-xl min-w-0 flex-col gap-5 px-5 py-6 md:py-10">
        <header className="flex items-center justify-between">
          <Logomark className="h-6 w-auto text-ink" />
          <span className="text-sm font-semibold">
            {step === 'intro' ? 'Quick setup' : `Step ${userPos} of ${USER_STEPS.length}`}
          </span>
        </header>
        <ProgressBar value={progress} max={100} label="Onboarding progress" />

        <div ref={card} className="min-w-0">
          <Card className="grid min-w-0 gap-7 p-6 md:p-8">
            {step === 'intro' && (
              <>
                <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-brand-gradient shadow-soft" aria-hidden="true">
                  <Logomark className="h-10 w-auto text-ink" />
                </div>
                <div className="text-center">
                  <h1 className="font-display text-display-md font-bold">Set up your profile</h1>
                  <p className="mt-2 text-muted">Six quick questions—about 60–90 seconds. Everything stays private until you choose to share it.</p>
                </div>
                <Button onClick={nextStep}>Get started</Button>
              </>
            )}

            {step === 'identity' && (
              <Question title="What should we call you?" hint="Add your first name and college. You can skip college and add it later.">
                <div className="grid gap-2">
                  <label htmlFor="onb-name" className="text-sm font-semibold">Display name</label>
                  <Input
                    id="onb-name"
                    autoComplete="given-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your first name"
                  />
                </div>
                <div className="grid gap-2">
                  <p className="text-sm font-semibold">College <span className="font-normal text-muted">(optional)</span></p>
                  <CollegePicker value={picks.college} onChange={(v) => actions.setPick('college', v)} />
                </div>
                <StepActions
                  onBack={prevStep}
                  onNext={nextStep}
                  nextDisabled={!displayName.trim()}
                />
              </Question>
            )}

            {step === 'year' && (
              <Question title="Which year are you in?" hint="Used to keep Circle cohorts close in stage. Skip if you prefer." skippable onSkip={nextStep}>
                <OptionGrid>
                  {YEARS.map((y) => (
                    <Chip
                      key={y}
                      selected={picks.yearBand === y}
                      className="w-full justify-center"
                      onClick={() => actions.setPick('yearBand', picks.yearBand === y ? '' : y)}
                    >
                      {y}
                    </Chip>
                  ))}
                </OptionGrid>
                <StepActions onBack={prevStep} onNext={nextStep} nextDisabled={!picks.yearBand} />
              </Question>
            )}

            {step === 'language' && (
              <Question
                title="Which languages are you comfortable in?"
                hint="Helps match Circles that share a conversation language."
                count={picks.language.length ? `${picks.language.length} picked` : undefined}
                skippable
                onSkip={nextStep}
              >
                <OptionGrid>
                  {LANGS.map((l) => (
                    <Chip key={l} selected={picks.language.includes(l)} className="w-full justify-center" onClick={() => actions.togglePickList('language', l)}>
                      {l}
                    </Chip>
                  ))}
                </OptionGrid>
                <StepActions onBack={prevStep} onNext={nextStep} nextDisabled={picks.language.length === 0} />
              </Question>
            )}

            {step === 'interests' && (
              <Question
                title="What are you into?"
                hint={`Pick up to ${INTEREST_MAX} or add your own.`}
                count={`${picks.interests.length} of ${INTEREST_MAX}`}
              >
                <OptionGrid>
                  {Array.from(new Set([...INTERESTS, ...picks.interests])).map((i) => {
                    const selected = picks.interests.includes(i);
                    const full = !selected && picks.interests.length >= INTEREST_MAX;
                    return (
                      <Chip
                        key={i}
                        selected={selected}
                        disabled={full}
                        className="w-full justify-center text-center"
                        onClick={() => actions.togglePickList('interests', i, INTEREST_MAX)}
                      >
                        {i}
                      </Chip>
                    );
                  })}
                </OptionGrid>
                <form
                  className="grid gap-2 sm:grid-cols-[1fr_auto]"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addCustomInterest();
                  }}
                >
                  <label htmlFor="custom-interest" className="sr-only">Add a custom interest</label>
                  <Input
                    id="custom-interest"
                    value={customTag}
                    onChange={(e) => {
                      setCustomTag(e.target.value);
                      if (tagError) setTagError('');
                    }}
                    placeholder="Add your own interest"
                    maxLength={TAG_MAX_LEN + 4}
                  />
                  <Button type="submit" variant="ghost">Add</Button>
                </form>
                {tagError && <p role="alert" className="text-xs text-red-700">{tagError}</p>}
                <StepActions onBack={prevStep} onNext={nextStep} nextDisabled={picks.interests.length === 0} />
              </Question>
            )}

            {step === 'goal' && (
              <Question title="What are you hoping to find?" hint="Matching uses intention compatibility so expectations line up.">
                <div className="grid gap-2 sm:grid-cols-2">
                  {GOALS.map((g) => (
                    <button
                      type="button"
                      key={g.id}
                      aria-pressed={picks.goal === g.id}
                      onClick={() => actions.setPick('goal', g.id)}
                      className={`grid gap-1 rounded-2xl border p-4 text-left transition-colors ${
                        picks.goal === g.id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-tint-cream'
                      }`}
                    >
                      <span className="font-semibold">{g.label}</span>
                      <span className={`text-xs ${picks.goal === g.id ? 'text-white/80' : 'text-muted'}`}>{g.hint}</span>
                    </button>
                  ))}
                </div>
                <StepActions onBack={prevStep} onNext={nextStep} nextDisabled={!picks.goal} />
              </Question>
            )}

            {step === 'availability' && (
              <Question
                title="When are you usually free?"
                hint={`Pick up to ${SLOT_MAX}. Helps schedule a real Circle slot.`}
                count={`${picks.availability.length} of ${SLOT_MAX}`}
                skippable
                onSkip={nextStep}
              >
                <OptionGrid>
                  {SLOTS.map((s) => {
                    const selected = picks.availability.includes(s);
                    const full = !selected && picks.availability.length >= SLOT_MAX;
                    return (
                      <Chip
                        key={s}
                        selected={selected}
                        disabled={full}
                        className="w-full justify-center"
                        onClick={() => actions.togglePickList('availability', s, SLOT_MAX)}
                      >
                        {s}
                      </Chip>
                    );
                  })}
                </OptionGrid>
                <StepActions onBack={prevStep} onNext={nextStep} nextDisabled={picks.availability.length === 0} />
              </Question>
            )}

            {step === 'review' && (
              <div className="grid gap-4">
                <div>
                  <h2 className="text-xl font-bold">Review your answers</h2>
                  <p className="mt-1 text-sm text-muted">Skipped fields stay empty—nothing is invented for you.</p>
                </div>
                <dl className="grid gap-2 text-sm">
                  <ReviewRow label="Name" value={displayName.trim() || 'Not set'} onEdit={() => go('identity')} />
                  <ReviewRow label="College" value={picks.college || 'Skipped'} onEdit={() => go('identity')} />
                  <ReviewRow label="Year" value={picks.yearBand || 'Skipped'} onEdit={() => go('year')} />
                  <ReviewRow label="Languages" value={picks.language.join(', ') || 'Skipped'} onEdit={() => go('language')} />
                  <ReviewRow label="Interests" value={picks.interests.join(', ') || 'None yet'} onEdit={() => go('interests')} />
                  <ReviewRow label="Intention" value={GOALS.find((g) => g.id === picks.goal)?.label || 'Skipped'} onEdit={() => go('goal')} />
                  <ReviewRow label="Availability" value={picks.availability.join(', ') || 'Skipped'} onEdit={() => go('availability')} />
                </dl>
                {(!picks.goal || !picks.yearBand || !picks.language.length || !picks.availability.length) && (
                  <p className="rounded-2xl bg-tint-cream p-3 text-xs text-ink">
                    Note: matching needs your year, language, intention, and availability. You can complete skipped fields later in Profile.
                  </p>
                )}
                {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="ghost" onClick={prevStep}>Back</Button>
                  <Button className="flex-1" onClick={() => void complete()} disabled={saving}>
                    {saving ? 'Saving…' : 'Confirm and review privacy'}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </main>
    </ArcField>
  );
}

function Question({
  title,
  hint,
  count,
  children,
  skippable,
  onSkip,
}: {
  title: string;
  hint?: string;
  count?: string;
  children: ReactNode;
  skippable?: boolean;
  onSkip?: () => void;
}) {
  return (
    <fieldset className="grid min-w-0 gap-5">
      <legend className="pb-1 text-xl font-bold leading-tight">{title}</legend>
      {(hint || count) && (
        <div className="flex min-w-0 items-start justify-between gap-4">
          {hint && <p className="min-w-0 text-sm leading-relaxed text-muted">{hint}</p>}
          {count && <span className="ml-auto shrink-0 rounded-pill bg-tint-cream px-3 py-1 text-xs font-semibold">{count}</span>}
        </div>
      )}
      {children}
      {skippable && onSkip && (
        <button type="button" onClick={onSkip} className="min-h-11 justify-self-start text-sm font-semibold text-muted underline-offset-4 hover:underline">
          Skip for now
        </button>
      )}
    </fieldset>
  );
}

function OptionGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>;
}

function StepActions({ onBack, onNext, nextDisabled }: { onBack: () => void; onNext: () => void; nextDisabled: boolean }) {
  return (
    <div className="flex gap-2 pt-2">
      <Button variant="ghost" onClick={onBack}>Back</Button>
      <Button className="flex-1" disabled={nextDisabled} onClick={onNext}>Next</Button>
    </div>
  );
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5">
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-muted">{label}</dt>
        <dd className="truncate font-medium">{value}</dd>
      </div>
      <button type="button" onClick={onEdit} className="min-h-11 shrink-0 rounded-pill px-3 text-xs font-semibold text-ink underline-offset-4 hover:underline">
        Edit
      </button>
    </div>
  );
}
