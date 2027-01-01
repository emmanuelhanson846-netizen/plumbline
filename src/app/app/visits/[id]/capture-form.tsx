'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  MapPin,
  Camera,
  Video,
  CheckCircle2,
  XCircle,
  MinusCircle,
  AlertTriangle,
  Trash2,
  Lock,
  Loader2,
  ShieldAlert,
  Package,
} from 'lucide-react';
import type { ChecklistItem, ChecklistResult, Media, Rating, Severity } from '@/lib/types';
import { compressImage, uploadFile } from '@/lib/upload-client';
import { MediaThumb } from '@/components/project/media-thumb';
import { RATING_LABEL } from '@/lib/status';
import { fmtDateTime } from '@/lib/format';
import { addDefect, declareConflict, removeDefect, saveDraft, submitReport } from '../actions';

interface Props {
  visit: {
    id: string;
    projectId: string;
    scheduledFor: string;
    conflictDeclared: boolean;
    stage: string;
    projectTitle: string;
    address: string;
    contractor: string | null;
    hasSitePin: boolean;
  };
  report: { id: string; checklist: ChecklistItem[]; summary: string; rating: Rating | null };
  initialMedia: Media[];
  initialDefects: { id: string; title: string; severity: Severity; detail: string | null }[];
}

type Geo = { lat: number; lng: number; accuracy: number } | null;

function Section({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 flex items-center gap-3 font-bold text-navy">
        <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${done ? 'bg-emerald-500 text-white' : 'bg-navy text-gold'}`}>
          {done ? <CheckCircle2 className="h-4 w-4" /> : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function CaptureForm({ visit, report, initialMedia, initialDefects }: Props) {
  const router = useRouter();
  const [declared, setDeclared] = useState(visit.conflictDeclared);
  const [confirmBox, setConfirmBox] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(report.checklist);
  const [summary, setSummary] = useState(report.summary);
  const [rating, setRating] = useState<Rating | null>(report.rating);
  const [media, setMedia] = useState<Media[]>(initialMedia);
  const [defects, setDefects] = useState(initialDefects);
  const [geo, setGeo] = useState<Geo>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [defectForm, setDefectForm] = useState({ title: '', severity: 'minor' as Severity, detail: '' });
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const dirty = useRef(false);

  // Live GPS position while the screen is open.
  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setGeoError('This device has no location service.');
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGeo({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) });
        setGeoError(null);
      },
      () => setGeoError('Location is off. Turn it on so photos can be matched to the site.'),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  // Autosave the draft 1.5 s after the last change.
  const save = useCallback(async () => {
    setSaveState('saving');
    const res = await saveDraft(report.id, checklist, summary, rating);
    setSaveState(res.ok ? 'saved' : 'error');
    dirty.current = false;
  }, [report.id, checklist, summary, rating]);

  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(save, 1500);
    return () => clearTimeout(t);
  }, [checklist, summary, rating, save]);

  const touch = () => {
    dirty.current = true;
    setSaveState('idle');
  };

  const setResult = (id: string, result: ChecklistResult) => {
    touch();
    setChecklist((items) => items.map((c) => (c.id === id ? { ...c, result: c.result === result ? null : result } : c)));
  };
  const setNote = (id: string, note: string) => {
    touch();
    setChecklist((items) => items.map((c) => (c.id === id ? { ...c, note } : c)));
  };

  function onDeclare() {
    setError(null);
    startTransition(async () => {
      const res = await declareConflict(visit.id);
      if (res.ok) setDeclared(true);
      else setError(res.error ?? 'Could not record the declaration');
    });
  }

  async function onCapture(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    for (const original of Array.from(files)) {
      setUploading((n) => n + 1);
      try {
        const file = await compressImage(original);
        const row = (await uploadFile(file, {
          kind: 'evidence',
          projectId: visit.projectId,
          visitId: visit.id,
          reportId: report.id,
          source: 'in_app',
          latitude: geo?.lat ?? null,
          longitude: geo?.lng ?? null,
          accuracy: geo?.accuracy ?? null,
        })) as Media;
        setMedia((m) => [...m, row]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed');
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (photoInput.current) photoInput.current.value = '';
    if (videoInput.current) videoInput.current.value = '';
  }

  function onAddDefect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await addDefect(report.id, visit.projectId, defectForm.title, defectForm.severity, defectForm.detail);
      if (res.ok && res.data) {
        setDefects((d) => [...d, res.data!]);
        setDefectForm({ title: '', severity: 'minor', detail: '' });
      } else setError(res.error ?? 'Could not add the defect');
    });
  }

  function onRemoveDefect(id: string) {
    startTransition(async () => {
      const res = await removeDefect(id);
      if (res.ok) setDefects((d) => d.filter((x) => x.id !== id));
      else setError(res.error ?? 'Could not remove');
    });
  }

  const unanswered = checklist.filter((c) => c.result === null).length;
  const failsWithoutNote = checklist.filter((c) => c.result === 'fail' && !c.note.trim()).length;
  const verifiedPhotos = media.filter((m) => m.source === 'in_app').length;
  const blockers = [
    !declared && 'Confirm the no-conflict declaration',
    unanswered > 0 && `Answer ${unanswered} checklist item${unanswered === 1 ? '' : 's'}`,
    failsWithoutNote > 0 && `Explain ${failsWithoutNote} failed item${failsWithoutNote === 1 ? '' : 's'}`,
    verifiedPhotos === 0 && 'Take at least one photo in the app',
    !rating && 'Choose an overall rating',
    uploading > 0 && 'Wait for uploads to finish',
  ].filter(Boolean) as string[];

  function onSubmit() {
    setError(null);
    startTransition(async () => {
      const res = await submitReport(report.id, checklist, summary, rating);
      if (!res.ok) {
        setError(res.error ?? 'Could not submit');
        setConfirming(false);
        return;
      }
      router.push(`/app/projects/${visit.projectId}/inspections/${report.id}`);
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24">
      <header className="card p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Inspection visit · {fmtDateTime(visit.scheduledFor)}</p>
        <h1 className="mt-1 text-xl font-bold text-navy">{visit.stage}</h1>
        <p className="text-sm">{visit.projectTitle}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3.5 w-3.5" /> {visit.address}</p>
        <div className={`mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${geo ? 'bg-emerald-50 text-emerald-800' : 'bg-orange-50 text-orange-800'}`}>
          <MapPin className="h-4 w-4" />
          {geo ? `Location on · accurate to about ${geo.accuracy} m` : geoError ?? 'Finding your location…'}
          {!visit.hasSitePin && <span className="ml-auto">No site pin set — distance can’t be checked</span>}
        </div>
        <p className="mt-2 text-right text-xs text-muted">
          {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Draft saved' : saveState === 'error' ? 'Not saved — check connection' : ''}
        </p>
      </header>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      <Section n={1} title="Independence declaration" done={declared}>
        {declared ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <ShieldCheck className="h-4 w-4" /> Declaration recorded for this visit.
          </p>
        ) : (
          <div className="space-y-4 text-sm">
            <label className="flex gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-navy" checked={confirmBox} onChange={(e) => setConfirmBox(e.target.checked)} />
              <span>
                I have no family, business or financial connection with the contractor
                {visit.contractor ? ` (${visit.contractor})` : ''}, I have not received money, gifts or favours from them,
                and I will report what I observe honestly.
              </span>
            </label>
            <button type="button" className="btn btn-primary" disabled={!confirmBox || pending} onClick={onDeclare}>
              Confirm declaration
            </button>
          </div>
        )}
      </Section>

      <fieldset disabled={!declared} className="space-y-5 disabled:opacity-50">
        <Section n={2} title={`Stage checklist · ${checklist.length - unanswered}/${checklist.length}`} done={unanswered === 0}>
          <ul className="space-y-3">
            {checklist.map((c) => (
              <li key={c.id} className="rounded-xl border border-line p-3">
                <p className="text-sm font-medium">{c.label}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['pass', 'Pass', CheckCircle2, 'bg-emerald-600'],
                      ['fail', 'Fail', XCircle, 'bg-red-600'],
                      ['na', 'N/A', MinusCircle, 'bg-slate-500'],
                    ] as const
                  ).map(([value, label, Icon, active]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setResult(c.id, value)}
                      className={`btn btn-sm ${c.result === value ? `${active} text-white` : 'btn-outline'}`}
                      aria-pressed={c.result === value}
                    >
                      <Icon className="h-3.5 w-3.5" /> {label}
                    </button>
                  ))}
                  <input
                    className="input min-w-40 flex-1 py-1.5 text-xs"
                    placeholder={c.result === 'fail' ? 'What is wrong? (required for a fail)' : 'Note (optional)'}
                    value={c.note}
                    onChange={(e) => setNote(c.id, e.target.value)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section n={3} title={`Photo and video evidence · ${verifiedPhotos}`} done={verifiedPhotos > 0}>
          <p className="mb-4 text-xs text-muted">
            Use the buttons below to open the camera. Our server records the time, your location and a fingerprint of
            every file. Photos chosen from the gallery are not accepted as evidence.
          </p>
          <div className="flex flex-wrap gap-3">
            <input ref={photoInput} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => onCapture(e.target.files)} />
            <input ref={videoInput} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => onCapture(e.target.files)} />
            <button type="button" className="btn btn-primary" onClick={() => photoInput.current?.click()}>
              <Camera className="h-4 w-4" /> Take photo
            </button>
            <button type="button" className="btn btn-outline" onClick={() => videoInput.current?.click()}>
              <Video className="h-4 w-4" /> Record video
            </button>
            {uploading > 0 && (
              <span className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Uploading {uploading}…
              </span>
            )}
          </div>
          {media.length > 0 && (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {media.map((m) => (
                <MediaThumb key={m.id} media={m} />
              ))}
            </div>
          )}
        </Section>

        <Section n={4} title={`Defects found · ${defects.length}`}>
          {defects.length > 0 && (
            <ul className="mb-4 space-y-2">
              {defects.map((d) => (
                <li key={d.id} className="flex items-start gap-3 rounded-lg bg-ivory p-3 text-sm">
                  <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${d.severity === 'urgent' ? 'text-red-600' : d.severity === 'major' ? 'text-orange-600' : 'text-amber-600'}`} />
                  <div className="flex-1">
                    <p className="font-medium">{d.title} <span className="text-xs uppercase text-muted">· {d.severity}</span></p>
                    {d.detail && <p className="text-xs text-muted">{d.detail}</p>}
                  </div>
                  <button type="button" onClick={() => onRemoveDefect(d.id)} className="text-muted hover:text-red-600" aria-label="Remove defect">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={onAddDefect} className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <input className="input" placeholder="e.g. Honeycombing on column C3" value={defectForm.title} onChange={(e) => setDefectForm({ ...defectForm, title: e.target.value })} />
            <select className="input" value={defectForm.severity} onChange={(e) => setDefectForm({ ...defectForm, severity: e.target.value as Severity })}>
              <option value="minor">Minor</option>
              <option value="major">Major</option>
              <option value="urgent">Urgent</option>
            </select>
            <input className="input sm:col-span-2" placeholder="Details (location, size, what should be done)" value={defectForm.detail} onChange={(e) => setDefectForm({ ...defectForm, detail: e.target.value })} />
            <button className="btn btn-outline sm:w-fit" disabled={pending || !defectForm.title.trim()}>Add defect</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-4 text-sm">
            <Link href={`/app/projects/${visit.projectId}/materials`} className="flex items-center gap-1.5 font-semibold text-navy hover:text-gold-600">
              <Package className="h-4 w-4" /> Record materials check
            </Link>
            <Link href={`/app/projects/${visit.projectId}/safety`} className="flex items-center gap-1.5 font-semibold text-navy hover:text-gold-600">
              <ShieldAlert className="h-4 w-4" /> Log a safety hazard
            </Link>
          </div>
        </Section>

        <Section n={5} title="Summary and rating" done={Boolean(rating)}>
          <div>
            <p className="field-label">Overall rating</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(RATING_LABEL) as Rating[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    touch();
                    setRating(r);
                  }}
                  className={`btn btn-sm ${rating === r ? 'btn-primary' : 'btn-outline'}`}
                  aria-pressed={rating === r}
                >
                  {RATING_LABEL[r]}
                </button>
              ))}
            </div>
          </div>
          <label className="mt-4 block">
            <span className="field-label">Summary for the owner</span>
            <textarea
              className="input min-h-32"
              value={summary}
              onChange={(e) => {
                touch();
                setSummary(e.target.value);
              }}
              placeholder="What you checked, what you found, and what the owner should do before approving the next payment."
            />
          </label>
        </Section>
      </fieldset>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:pl-64">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3">
          {blockers.length ? (
            <p className="flex-1 text-xs text-muted">To submit: {blockers.join(' · ')}</p>
          ) : confirming ? (
            <p className="flex-1 text-xs font-semibold text-navy">
              Once submitted the report is locked. Later corrections are added as dated addenda.
            </p>
          ) : (
            <p className="flex-1 text-xs text-emerald-700">Ready to submit.</p>
          )}
          <button type="button" className="btn btn-outline" onClick={save} disabled={pending}>Save draft</button>
          {confirming ? (
            <>
              <button type="button" className="btn btn-outline" onClick={() => setConfirming(false)} disabled={pending}>Cancel</button>
              <button type="button" className="btn btn-gold" onClick={onSubmit} disabled={pending}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Submit and lock
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" disabled={blockers.length > 0 || pending} onClick={() => setConfirming(true)}>
              <Lock className="h-4 w-4" /> Submit report
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
