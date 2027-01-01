'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

/** Shows ?ok= / ?error= messages left by server actions, then tidies the URL. */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ok = params.get('ok');
  const error = params.get('error');
  const [visible, setVisible] = useState(Boolean(ok || error));

  useEffect(() => {
    setVisible(Boolean(ok || error));
    if (ok || error) {
      const t = setTimeout(() => router.replace(pathname, { scroll: false }), 6000);
      return () => clearTimeout(t);
    }
  }, [ok, error, pathname, router]);

  if (!visible || (!ok && !error)) return null;
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`mb-5 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {error ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
      <p className="flex-1">{error ?? ok}</p>
      <button type="button" onClick={() => setVisible(false)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
