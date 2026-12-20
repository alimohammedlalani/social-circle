import { Link } from 'react-router-dom';
import { ArcField } from '../components/brand/ArcField';
import { Logomark } from '../components/brand/Logomark';
import { Wordmark } from '../components/brand/Wordmark';
import { Card } from '../components/ui';

export default function Privacy() {
  return (
    <ArcField className="min-h-dvh" variant="soft" drift={false}>
      <main className="mx-auto grid max-w-2xl gap-6 px-5 py-10">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 rounded-pill bg-surface px-3 py-2 text-ink shadow-soft">
            <Logomark className="h-6 w-auto" />
            <Wordmark className="text-base" />
          </Link>
          <Link to="/communities" className="inline-flex min-h-11 items-center rounded-pill bg-ink px-5 text-sm font-semibold text-white">
            Back to app
          </Link>
        </header>

        <Card className="grid gap-5 p-6 md:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Prototype with demo data</p>
            <h1 className="mt-2 font-display text-display-md font-bold">Privacy notice</h1>
          </div>

          <section className="grid gap-2">
            <h2 className="text-lg font-bold">What is stored</h2>
            <p className="text-sm text-ink/85">
              When you register or participate, Social Circles stores your account email, display name, college,
              profile preferences (interests, connection intention, availability, and sharing toggles), community
              posts, private thank-you notes, and Circle chat messages.
            </p>
          </section>

          <section className="grid gap-2">
            <h2 className="text-lg font-bold">Simulated demo members</h2>
            <p className="text-sm text-ink/85">
              Any profile or participant marked with a <strong>Demo member</strong> badge is simulated for
              this prototype. AI facilitator messages are clearly labelled <strong>AI facilitator</strong> and
              only receive profile fields you explicitly approve.
            </p>
          </section>

          <section className="grid gap-2">
            <h2 className="text-lg font-bold">Data retention &amp; resets</h2>
            <p className="text-sm text-ink/85">
              This is a prototype deployment with demo data. Stored accounts, messages, and Circles may be
              reset at any time without notice. Do not enter sensitive personal secrets.
            </p>
          </section>
        </Card>
      </main>
    </ArcField>
  );
}
