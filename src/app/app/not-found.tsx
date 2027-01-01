import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <h2 className="text-lg font-bold text-navy">Not found</h2>
      <p className="mt-2 text-sm text-muted">This page doesn’t exist, or you don’t have access to it.</p>
      <Link href="/app" className="btn btn-primary mt-6">
        Back to dashboard
      </Link>
    </div>
  );
}
