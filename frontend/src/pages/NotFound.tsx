import { Link } from 'react-router-dom';
import { ArcField } from '../components/brand/ArcField';
import { Logomark } from '../components/brand/Logomark';

export default function NotFound() {
  return (
    <ArcField className="min-h-dvh" variant="soft" drift={false}>
      <main className="grid min-h-dvh place-items-center gap-6 px-6 text-center">
        <Logomark className="mx-auto h-16 w-auto text-ink" />
        <h1 className="text-3xl font-bold">We could not find that page.</h1>
        <Link to="/" className="min-h-11 inline-flex items-center justify-center rounded-pill bg-ink px-6 font-semibold text-white">Back to start</Link>
      </main>
    </ArcField>
  );
}
