import { Link } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui';

export default function CircleLeft() {
  return (
    <AppShell>
      <Card className="mx-auto grid max-w-lg gap-4 text-center">
        <h1 className="text-2xl font-bold">Explore another Circle</h1>
        <p className="text-muted">Thanks for trying this one. There are more communities and another Circle when you are ready.</p>
        <Link to="/communities" className="min-h-11 inline-flex items-center justify-center rounded-pill bg-ink px-6 font-semibold text-white">Explore communities</Link>
      </Card>
    </AppShell>
  );
}
