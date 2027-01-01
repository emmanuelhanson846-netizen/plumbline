'use client';

import { useEffect, useState } from 'react';

/** Strip professional prefixes (Engr., Barr., Arc.…) before taking initials. */
export function initialsOf(name: string | null | undefined) {
  return (name || '?')
    .split(/\s+/)
    .filter((w) => !/^(engr|bldr|barr|arc|qs)\.?$/i.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export const avatarKey = (profileId: string) => `pl_avatar_${profileId}`;

/**
 * Shows a profile picture if one has been chosen (kept in localStorage per profile,
 * so it works without a backend), otherwise the person's initials. Updates live when
 * the picture changes anywhere via the `pl:avatar` event.
 */
export function ProfileAvatar({
  name,
  profileId,
  url = null,
  className = 'h-9 w-9 rounded-full',
  textClassName = 'text-xs',
}: {
  name: string | null;
  profileId: string;
  url?: string | null;
  className?: string;
  textClassName?: string;
}) {
  const [src, setSrc] = useState<string | null>(url);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(avatarKey(profileId));
      if (saved) setSrc(saved);
    } catch {
      /* storage unavailable */
    }
    function onChange(e: Event) {
      const detail = (e as CustomEvent).detail as { profileId: string; url: string | null };
      // A removed custom photo falls back to the profile's default picture.
      if (detail?.profileId === profileId) setSrc(detail.url ?? url);
    }
    window.addEventListener('pl:avatar', onChange);
    return () => window.removeEventListener('pl:avatar', onChange);
  }, [profileId, url]);

  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name ?? 'Profile picture'} className={`${className} object-cover`} />;
  }
  return (
    <span className={`${className} inline-flex items-center justify-center bg-navy font-bold text-gold ${textClassName}`}>
      {initialsOf(name)}
    </span>
  );
}
