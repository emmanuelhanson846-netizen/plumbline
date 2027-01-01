'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone } from 'lucide-react';

type Mode = 'voice' | 'video';
type Phase = 'connecting' | 'ringing' | 'connected' | 'ended' | 'denied';

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => !/^(engr|bldr|barr|arc|dr)\.?$/i.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'PL';

const clock = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
};

/**
 * An in-call overlay for a chat thread. Captures the real local mic (and camera
 * for a video call) so mute and camera toggles work; the peer side is simulated
 * because the dev build has no signalling server.
 */
export function CallOverlay({ mode, peerName, onEnd }: { mode: Mode; peerName: string; onEnd: () => void }) {
  const [phase, setPhase] = useState<Phase>('connecting');
  const [seconds, setSeconds] = useState(0);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(mode === 'video');
  const [hint, setHint] = useState<string | null>(null);

  const stream = useRef<MediaStream | null>(null);
  const localVideo = useRef<HTMLVideoElement>(null);

  // Acquire local media once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia(
          mode === 'video' ? { video: true, audio: true } : { audio: true },
        );
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = media;
        if (localVideo.current && mode === 'video') localVideo.current.srcObject = media;
      } catch {
        if (!cancelled) setHint('Camera / microphone unavailable — connecting audio only.');
      }
    })();
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, [mode]);

  // Simulated call setup: connecting → ringing → connected.
  useEffect(() => {
    const t1 = setTimeout(() => setPhase('ringing'), 900);
    const t2 = setTimeout(() => setPhase('connected'), 3200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Call timer while connected.
  useEffect(() => {
    if (phase !== 'connected') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    stream.current?.getAudioTracks().forEach((t) => (t.enabled = next));
  }

  function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    stream.current?.getVideoTracks().forEach((t) => (t.enabled = next));
  }

  function hangUp() {
    stream.current?.getTracks().forEach((t) => t.stop());
    setPhase('ended');
    setTimeout(onEnd, 450);
  }

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hangUp();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const status =
    phase === 'connecting' ? 'Connecting…' :
    phase === 'ringing' ? 'Ringing…' :
    phase === 'ended' ? 'Call ended' :
    clock(seconds);

  const videoLive = mode === 'video' && camOn && phase !== 'ended';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`${mode === 'video' ? 'Video' : 'Voice'} call with ${peerName}`}>
      <div className="relative flex w-full max-w-md flex-col overflow-hidden rounded-3xl bg-navy text-white shadow-2xl">
        {/* Remote / stage area */}
        <div className="relative flex min-h-[340px] flex-1 flex-col items-center justify-center gap-4 bg-gradient-to-b from-navy to-[#0b1830] px-6 py-10">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gold text-2xl font-bold text-navy shadow-lg">
            {initialsOf(peerName)}
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold">{peerName}</p>
            <p className={`mt-1 text-sm ${phase === 'connected' ? 'text-emerald-300' : 'text-white/70'}`}>
              {phase === 'ringing' && <span className="mr-1.5 inline-block animate-pulse">●</span>}
              {status}
            </p>
          </div>

          {/* Local camera preview, picture-in-picture */}
          {mode === 'video' && (
            <div className="absolute bottom-4 right-4 h-28 w-20 overflow-hidden rounded-xl border border-white/20 bg-black shadow-lg">
              {videoLive ? (
                <video ref={localVideo} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/40">
                  <VideoOff className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          {hint && <p className="absolute left-4 top-4 max-w-[70%] rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/80">{hint}</p>}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-5 border-t border-white/10 bg-black/20 py-5">
          <button
            type="button"
            onClick={toggleMic}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition ${micOn ? 'bg-white/15 hover:bg-white/25' : 'bg-white text-navy'}`}
            title={micOn ? 'Mute microphone' : 'Unmute microphone'}
            aria-pressed={!micOn}
          >
            {micOn ? <Mic className="h-5 w-5" aria-hidden="true" /> : <MicOff className="h-5 w-5" aria-hidden="true" />}
            <span className="sr-only">{micOn ? 'Mute microphone' : 'Unmute microphone'}</span>
          </button>

          {mode === 'video' && (
            <button
              type="button"
              onClick={toggleCam}
              className={`flex h-12 w-12 items-center justify-center rounded-full transition ${camOn ? 'bg-white/15 hover:bg-white/25' : 'bg-white text-navy'}`}
              title={camOn ? 'Turn camera off' : 'Turn camera on'}
              aria-pressed={!camOn}
            >
              {camOn ? <Video className="h-5 w-5" aria-hidden="true" /> : <VideoOff className="h-5 w-5" aria-hidden="true" />}
              <span className="sr-only">{camOn ? 'Turn camera off' : 'Turn camera on'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={hangUp}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 shadow-lg transition hover:bg-red-700"
            title="End call"
          >
            <PhoneOff className="h-6 w-6" aria-hidden="true" />
            <span className="sr-only">End call</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export { Phone };
