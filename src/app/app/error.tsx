'use client';

export default function PortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <h2 className="text-lg font-bold text-navy">Something went wrong</h2>
      <p className="mt-2 text-sm text-muted">
        The page could not load. Try again, and contact the Plumbline team if it keeps happening.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Ref: {error.digest}</p>}
      <button className="btn btn-primary mt-6" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
