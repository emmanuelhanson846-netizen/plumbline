'use client';

import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { ProfileAvatar, avatarKey } from './profile-avatar';

/** Downscale an image to a small square-ish JPEG data URL so it fits in localStorage. */
function toAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      const max = 256;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(objUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = objUrl;
  });
}

/**
 * Pick/replace a profile picture. Stored client-side (localStorage) so it persists and
 * shows everywhere the ProfileAvatar appears. Broadcasts `pl:avatar` so other avatars update.
 */
export function AvatarUploader({
  name,
  profileId,
  url = null,
  size = 'h-20 w-20 rounded-2xl',
  textClassName = 'text-2xl',
  compact = false,
}: {
  name: string | null;
  profileId: string;
  url?: string | null;
  size?: string;
  textClassName?: string;
  compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  // Whether the user has uploaded their own photo (over any default picture).
  const [hasCustom, setHasCustom] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(avatarKey(profileId)));
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(true);
    try {
      const dataUrl = await toAvatarDataUrl(file);
      localStorage.setItem(avatarKey(profileId), dataUrl);
      window.dispatchEvent(new CustomEvent('pl:avatar', { detail: { profileId, url: dataUrl } }));
      setHasCustom(true);
    } catch {
      /* ignore bad image */
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    try {
      localStorage.removeItem(avatarKey(profileId));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent('pl:avatar', { detail: { profileId, url: null } }));
    setHasCustom(false);
  }

  const avatar = (
    <div className="relative shrink-0">
      <ProfileAvatar name={name} profileId={profileId} url={url} className={size} textClassName={textClassName} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label="Upload a profile picture"
        className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gold text-navy shadow-sm transition hover:bg-gold-600 hover:text-white"
      >
        <Camera className="h-4 w-4" />
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </div>
  );

  if (compact) return avatar;

  return (
    <div className="flex items-center gap-4">
      {avatar}
      <div className="text-sm">
        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Adding…' : hasCustom || url ? 'Change photo' : 'Upload photo'}
        </button>
        {hasCustom && (
          <button type="button" onClick={remove} className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-red-600">
            <X className="h-3.5 w-3.5" /> Remove
          </button>
        )}
        <p className="mt-1.5 max-w-xs text-xs text-muted">A clear headshot works best. Shown on your dashboard and to owners in Find professionals.</p>
      </div>
    </div>
  );
}
