import { MapPin, ShieldCheck, AlertTriangle, PlayCircle } from 'lucide-react';
import type { Media } from '@/lib/types';
import { fmtDateTime, shortHash } from '@/lib/format';

export function MediaThumb({ media }: { media: Media }) {
  const src = `/api/files/evidence/${media.id}`;
  const isVideo = media.mime_type?.startsWith('video/');
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-white">
      <a href={src} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/3] bg-slate-100">
        {isVideo ? (
          <span className="flex h-full items-center justify-center text-navy">
            <PlayCircle className="h-10 w-10" />
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={media.caption ?? 'Inspection photo'} loading="lazy" className="h-full w-full object-cover" />
        )}
        <span
          className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            media.source === 'in_app' ? 'bg-navy text-white' : 'bg-white/90 text-orange-700'
          }`}
        >
          {media.source === 'in_app' ? (
            <>
              <ShieldCheck className="h-3 w-3" /> Verified capture
            </>
          ) : (
            'Supporting · not verified'
          )}
        </span>
      </a>
      <figcaption className="space-y-1 p-3 text-[11px] text-muted">
        {media.caption && <p className="text-xs font-medium text-ink">{media.caption}</p>}
        <p>Received {fmtDateTime(media.uploaded_at)}</p>
        {media.source === 'in_app' && (
          <p className={`flex items-center gap-1 ${media.off_site ? 'font-semibold text-red-600' : ''}`}>
            {media.off_site ? <AlertTriangle className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
            {media.distance_from_site_m != null
              ? `${media.distance_from_site_m} m from site pin${media.off_site ? ' — off site' : ''}`
              : 'No GPS position'}
          </p>
        )}
        <p className="font-mono" title={media.sha256}>
          {shortHash(media.sha256)}
        </p>
      </figcaption>
    </figure>
  );
}
