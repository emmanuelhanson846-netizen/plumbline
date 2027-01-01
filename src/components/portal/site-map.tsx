'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  offSite: boolean;
}

/**
 * Street map of the site: the site pin, the geofence circle used to flag off-site photos,
 * and a dot for every photo where the inspector's phone was. New live photos are added
 * when <LivePhotos> announces them.
 */
export function SiteMap({ lat, lng, points, radius = 250, height = 320, zoom = 17 }: {
  lat: number; lng: number; points: MapPoint[]; radius?: number; height?: number; zoom?: number;
}) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import('leaflet').Map | null = null;
    let onMedia: ((e: Event) => void) | null = null;
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false }).setView([lat, lng], zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      L.circle([lat, lng], { radius, color: '#C4A46C', weight: 2, dashArray: '6 6', fillOpacity: 0.04 }).addTo(map);
      L.circleMarker([lat, lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#142B3B', fillOpacity: 1 })
        .addTo(map)
        .bindPopup('Site pin');
      const add = (p: MapPoint) =>
        map &&
        L.circleMarker([p.lat, p.lng], { radius: 6, color: '#fff', weight: 2, fillColor: p.offSite ? '#D92D20' : '#2E9E6A', fillOpacity: 1 })
          .addTo(map)
          .bindPopup(p.label);
      points.forEach(add);
      onMedia = (e: Event) => {
        const p = (e as CustomEvent<MapPoint>).detail;
        if (p && Number.isFinite(p.lat) && Number.isFinite(p.lng)) add(p);
      };
      window.addEventListener('plumbline:media', onMedia);
    })();
    return () => {
      cancelled = true;
      if (onMedia) window.removeEventListener('plumbline:media', onMedia);
      map?.remove();
    };
    // Points after the first render arrive through the live event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, radius, zoom]);

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div ref={el} style={{ height }} className="bg-[#EAE6DC]" role="region" aria-label="Map of the site with photo locations" />
      <div className="flex flex-wrap gap-4 border-t border-line bg-white px-3 py-2 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-navy" /> Site pin</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Photo on site</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-red-600" /> Off site</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-gold" /> {radius} m check zone</span>
      </div>
    </div>
  );
}
