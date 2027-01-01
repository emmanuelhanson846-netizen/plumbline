'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, Upload } from 'lucide-react';

/** Shrinks a photo to at most `max` pixels on its long side and returns a JPEG data URL. */
export async function fileToJpeg(file: File, max: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    return drawJpeg(img, img.naturalWidth, img.naturalHeight, max, false);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawJpeg(src: CanvasImageSource, w: number, h: number, max: number, mirror: boolean) {
  const scale = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext('2d')!;
  if (mirror) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.88);
}

/**
 * Live camera with a face guide. Falls back to the phone's own camera (file input with
 * capture="user") when the browser can't open the camera here.
 */
export function SelfieCamera({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLive(false);
  };
  useEffect(() => stop, []);

  async function start() {
    setProblem(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false });
      stream.current = s;
      setLive(true);
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      setProblem('We couldn’t open your camera. Allow camera access in your browser, or use your phone’s camera below.');
    }
  }

  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    onChange(drawJpeg(v, v.videoWidth, v.videoHeight, 960, true));
    stop();
  }

  if (value) {
    return (
      <div className="flex items-center gap-4 rounded-xl border border-line bg-white p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value} alt="Your selfie" className="h-20 w-20 rounded-full object-cover" />
        <div className="flex-1 text-sm">
          <p className="font-semibold text-navy">Selfie taken</p>
          <p className="text-xs text-muted">Face clear, eyes open, nothing covering it?</p>
        </div>
        <button type="button" onClick={() => { onChange(null); void start(); }} className="flex items-center gap-1.5 text-sm font-semibold text-gold-600 hover:underline">
          <RotateCcw className="h-4 w-4" /> Retake
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {live ? (
        <div className="relative overflow-hidden rounded-2xl bg-navy-950">
          <video ref={video} playsInline muted className="aspect-[4/3] w-full -scale-x-100 object-cover" aria-label="Camera preview" />
          {/* face guide */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[72%] w-[46%] rounded-[50%] border-[3px] border-gold/90 shadow-[0_0_0_9999px_rgba(11,26,36,.45)]" />
          </div>
          <p className="absolute inset-x-0 top-3 text-center text-xs font-semibold text-white">Fit your face in the oval and look at the camera</p>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-3">
            <button type="button" onClick={stop} className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur">Cancel</button>
            <button type="button" onClick={capture} className="flex items-center gap-2 rounded-full bg-gold px-5 py-2 text-sm font-bold text-navy">
              <Camera className="h-4 w-4" /> Take selfie
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={start} className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-white p-5 text-sm hover:border-gold">
          <Camera className="h-7 w-7 text-gold-600" aria-hidden="true" />
          <span className="font-semibold text-navy">Open camera</span>
          <span className="text-xs text-muted">Good light, no glasses, hat or face covering</span>
        </button>
      )}
      {problem && <p className="text-sm text-red-700">{problem}</p>}
      {!live && (
        <label className="flex cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-navy hover:text-gold-600">
          <Upload className="h-4 w-4" /> Use my phone’s camera instead
          <input
            type="file"
            accept="image/*"
            capture="user"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) onChange(await fileToJpeg(f, 960));
            }}
          />
        </label>
      )}
    </div>
  );
}
