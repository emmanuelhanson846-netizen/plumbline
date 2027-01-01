'use client';

import { useEffect, useState } from 'react';
import { Check, AlertTriangle, PlayCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface LiveMedia {
  id: string;
  caption: string | null;
  uploaded_at: string;
  distance_from_site_m: number | null;
  off_site: boolean;
  mime_type: string | null;
  latitude: number | null;
  longitude: number | null;
  source: 'in_app' | 'supporting';
  reviewed: boolean;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });

/**
 * Photos from the site, newest first. While an inspection is in progress, new photos
 * appear the moment the server records them (Supabase Realtime; row-level security
 * still decides who receives them).
 */
export function LivePhotos({ projectId, initial, live, max, columns = 'grid-cols-2 sm:grid-cols-4' }: {
  projectId: string;
  initial: LiveMedia[];
  live: { inspector: string; stage: string; startedAt: string } | null;
  max?: number;
  columns?: string;
}) {
  const [items, setItems] = useState(initial);
  const [fresh, setFresh] = useState<string | null>(null);

  useEffect(() => {
    if (!live) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`media-${projectId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'media', filter: `project_id=eq.${projectId}` }, (payload: { new: Record<string, unknown> }) => {
        const m = payload.new as unknown as LiveMedia;
        if (m.source !== 'in_app') return;
        setItems((prev) => (prev.some((p) => p.id === m.id) ? prev : [{ ...m, reviewed: false }, ...prev]));
        setFresh(m.id);
        if (m.latitude != null && m.longitude != null) {
          window.dispatchEvent(new CustomEvent('plumbline:media', {
            detail: { id: m.id, lat: m.latitude, lng: m.longitude, label: `${m.caption ?? 'Photo'} · ${time(m.uploaded_at)}`, offSite: m.off_site },
          }));
        }
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [projectId, live]);

  const shown = max ? items.slice(0, max) : items;

  return (
    <div>
      {live && (
        <div className="mb-4 flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-extrabold tracking-wide text-red-700">
            <i className="h-2 w-2 rounded-full bg-red-500 motion-safe:animate-pulse" /> LIVE
          </span>
          <p className="text-sm">
            <b className="text-navy">{live.stage} inspection in progress</b>
            <br />
            <span className="text-muted">{live.inspector} · started {time(live.startedAt)} · {items.filter((i) => !i.reviewed).length} photos so far</span>
          </p>
        </div>
      )}
      {shown.length ? (
        <div className={`grid gap-2.5 ${columns}`} aria-live="polite">
          {shown.map((m) => (
            <figure key={m.id} className={`overflow-hidden rounded-xl border border-line bg-white ${fresh === m.id ? 'motion-safe:animate-[fadeIn_.6s_ease-out]' : ''}`}>
              <a href={`/api/files/evidence/${m.id}`} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/3] bg-slate-100">
                {m.mime_type?.startsWith('video/') ? (
                  <span className="flex h-full items-center justify-center text-navy"><PlayCircle className="h-9 w-9" /></span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/files/evidence/${m.id}`} alt={m.caption ?? 'Site photo'} loading="lazy" className="h-full w-full object-cover" />
                )}
                {!m.reviewed && m.source === 'in_app' && (
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-navy/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">Live · not yet reviewed</span>
                )}
              </a>
              <figcaption className="px-2.5 py-2 text-xs leading-snug">
                <b className="block truncate text-ink">{m.caption ?? 'Site photo'}</b>
                <span className="flex items-center gap-1 text-muted">
                  {time(m.uploaded_at)}
                  {m.distance_from_site_m != null && (
                    <>
                      {' · '}{Math.round(m.distance_from_site_m)} m from pin
                      {m.off_site ? <AlertTriangle className="h-3 w-3 text-red-600" aria-label="Off site" /> : <Check className="h-3 w-3 text-emerald-600" aria-label="On site" />}
                    </>
                  )}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">{live ? 'Waiting for the first photo from site…' : 'No site photos yet.'}</p>
      )}
    </div>
  );
}
