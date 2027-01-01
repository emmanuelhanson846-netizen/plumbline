'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Phone, Video, ChevronDown } from 'lucide-react';
import { CallOverlay } from '@/components/portal/call-overlay';

/**
 * A labelled "Chat" button for the portal header, shown in every section.
 * Pressing it opens a dropdown with voice- and video-call options.
 */
export function ChatMenu({ peerName = 'Plumbline team' }: { peerName?: string }) {
  const [open, setOpen] = useState(false);
  const [call, setCall] = useState<'voice' | 'video' | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function start(mode: 'voice' | 'video') {
    setOpen(false);
    setCall(mode);
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-navy transition hover:border-gold hover:text-gold-700"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Chat
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => start('voice')}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-navy transition hover:bg-ivory"
          >
            <Phone className="h-4 w-4 text-gold-600" aria-hidden="true" /> Voice call
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => start('video')}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-navy transition hover:bg-ivory"
          >
            <Video className="h-4 w-4 text-gold-600" aria-hidden="true" /> Video call
          </button>
        </div>
      )}

      {call && <CallOverlay mode={call} peerName={peerName} onEnd={() => setCall(null)} />}
    </div>
  );
}
