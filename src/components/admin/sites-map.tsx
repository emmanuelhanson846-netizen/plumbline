'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

export interface SitePin { id: string; lat: number; lng: number; code: string; title: string; note: string; alert: boolean }

/** All active sites on one street map. Pins open the project. */
export function SitesMap({ pins, height = 520 }: { pins: SitePin[]; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import('leaflet').Map | null = null;
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false }).setView([5.0377, 7.9128], 12); // Uyo
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      for (const p of pins) {
        // Built as elements, not HTML text, so a project title can't inject markup.
        const box = document.createElement('div');
        const a = document.createElement('a');
        a.href = `/app/projects/${p.id}`;
        a.textContent = `${p.code}: ${p.title}`;
        const note = document.createElement('p');
        note.textContent = p.note;
        box.append(a, note);
        L.circleMarker([p.lat, p.lng], { radius: 10, color: '#fff', weight: 3, fillColor: p.alert ? '#D92D20' : '#142B3B', fillOpacity: 1 }).addTo(map).bindPopup(box).bindTooltip(p.code);
      }
      if (pins.length) map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 14 });
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [pins]);
  return <div ref={el} style={{ height }} className="relative z-0 rounded-xl bg-[#EAE6DC]" role="region" aria-label="Map of active sites" />;
}
