'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Bell } from 'lucide-react';
import { markNotificationsSeen } from '@/app/app/admin/manage-actions';

export interface BellItem { key: string; title: string; detail: string; href: string; when: string; isNew: boolean; urgent: boolean }

export function NotificationsBell({ items, total, fresh }: { items: BellItem[]; total: number; fresh: number }) {
  const [open, setOpen] = useState(false);
  const [unseen, setUnseen] = useState(fresh);
  const [, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setUnseen(fresh), [fresh]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button" aria-expanded={open} aria-label={unseen ? `Notifications, ${unseen} new` : 'Notifications'}
        onClick={() => { setOpen((o) => !o); if (unseen) { setUnseen(0); start(() => markNotificationsSeen()); } }}
        className="relative rounded-lg p-2 text-muted hover:bg-ivory hover:text-navy"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unseen > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[1.15rem] rounded-full bg-red-600 px-1 text-center text-[0.68rem] font-bold leading-[1.15rem] text-white">{unseen > 99 ? '99+' : unseen}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] overflow-hidden shadow-lg">
          <p className="border-b border-line px-4 py-3 text-sm font-bold text-navy">Waiting on you: {total}</p>
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {items.map((i) => (
              <li key={i.key}>
                <Link href={i.href} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-ivory">
                  <span className="flex items-start gap-2 text-sm font-medium text-ink">
                    {i.isNew && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold"><span className="sr-only">New: </span></span>}
                    <span>{i.title}</span>
                  </span>
                  <span className={`mt-0.5 block text-xs ${i.urgent ? 'text-red-600' : 'text-muted'}`}>{i.detail} · {i.when}</span>
                </Link>
              </li>
            ))}
            {!items.length && <li className="px-4 py-6 text-center text-sm text-muted">Nothing is waiting.</li>}
          </ul>
          <Link href="/app/admin/inbox" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-sm font-semibold text-gold-600">See everything</Link>
        </div>
      )}
    </div>
  );
}
