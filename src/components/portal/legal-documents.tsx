'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Lock, FileText, Upload, Fingerprint, Eye, History, ShieldCheck } from 'lucide-react';
import { uploadFile } from '@/lib/upload-client';
import { PRIVACY_NOTICE_VERSION } from '@/lib/privacy';

export interface LegalDoc {
  id: string; name: string; category: string; note: string | null; mime_type: string | null;
  size_bytes: number; sha256: string; created_at: string; uploader: string; mine: boolean;
}
export interface LegalAccess { id: string; documentId: string; document: string; who: string; me: boolean; action: 'uploaded' | 'opened'; at: string }

const CATEGORIES: [string, string][] = [
  ['title', 'Title papers (C of O, R of O, Governor’s consent)'],
  ['survey', 'Survey plan'],
  ['deed', 'Deed or purchase agreement'],
  ['contract', 'Contract'],
  ['identity', 'ID document'],
  ['receipt', 'Receipt or proof of payment'],
  ['opinion', 'Legal opinion or letter'],
  ['other', 'Other'],
];
const LABEL = Object.fromEntries(CATEGORIES.map(([k, v]) => [k, v.split(' (')[0]]));
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/jpeg,image/png,image/webp';
const TYPES = /^(application\/pdf|image\/(jpeg|png|webp)|application\/(msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))$/;
const MAX = 25 * 1024 * 1024;

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
const size = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/**
 * Private papers on one legal matter: the client sends title papers here instead of over
 * WhatsApp, and the lawyer shares opinions back. Every upload and opening is logged.
 */
export function LegalDocuments({
  matterId, projectId, closed, audience, lawyerName, clientName, docs, access,
}: {
  matterId: string; projectId: string; closed: boolean; audience: 'client' | 'lawyer';
  lawyerName: string; clientName: string; docs: LegalDoc[]; access: LegalAccess[];
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState(audience === 'lawyer' ? 'opinion' : 'title');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const lastOpened = useMemo(() => {
    const m: Record<string, LegalAccess> = {};
    for (const a of access) if (a.action === 'opened' && !m[a.documentId]) m[a.documentId] = a; // access is newest first
    return m;
  }, [access]);

  function pick(f: File | null) {
    setError(null);
    setDone(null);
    if (!f) return setFile(null);
    if (!TYPES.test(f.type)) return setError('Send a PDF, a photo (JPG, PNG, WebP) or a Word file.');
    if (f.size > MAX) return setError('That file is over 25 MB. Scan at a lower resolution, or split it into parts.');
    setFile(f);
    if (!name) setName(f.name.replace(/\.[^.]+$/, '').slice(0, 160));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !agreed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await uploadFile(file, {
        kind: 'legal', projectId, matterId, category, name: name.trim() || file.name, notes: note.trim(),
        privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
      });
      setDone(`Sent privately to ${audience === 'client' ? lawyerName : clientName}. Fingerprint ${String(res.sha256 ?? '').slice(0, 12)}…`);
      setFile(null);
      setName('');
      setNote('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The file didn’t send. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-line" aria-label="Private documents">
      <header className="flex items-start gap-3 border-b border-line bg-ivory/60 px-4 py-3">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
        <div className="text-sm">
          <b className="block text-navy">Private documents</b>
          <span className="text-muted">
            {audience === 'client'
              ? <>Only you, {lawyerName} and Plumbline’s legal desk can open these. Your contractor, inspector and project team cannot.</>
              : <>Only you, {clientName} and Plumbline’s legal desk can open these. Every opening is logged and the client can see the log.</>}
          </span>
        </div>
      </header>

      {docs.length ? (
        <ul className="divide-y divide-line">
          {docs.map((d) => {
            const seen = lastOpened[d.id];
            return (
              <li key={d.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
                <FileText className="mt-0.5 h-5 w-5 shrink-0 text-navy" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <a href={`/api/files/legal/${d.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy hover:text-gold-600">{d.name}</a>
                  <p className="text-xs text-muted">
                    {LABEL[d.category] ?? 'Other'} · sent by {d.mine ? 'you' : d.uploader} · {when(d.created_at)} · {size(d.size_bytes)}
                  </p>
                  {d.note && <p className="mt-1 text-xs">{d.note}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1" title={`SHA-256 ${d.sha256}`}>
                      <Fingerprint className="h-3 w-3" aria-hidden="true" /> {d.sha256.slice(0, 12)}…
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      {seen ? `Last opened by ${seen.me ? 'you' : seen.who}, ${when(seen.at)}` : 'Not opened yet'}
                    </span>
                  </p>
                </div>
                <a href={`/api/files/legal/${d.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">Open</a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-4 text-sm text-muted">
          {audience === 'client' ? 'No papers yet. Send your title documents here instead of over WhatsApp or email.' : 'The client hasn’t sent any papers yet.'}
        </p>
      )}

      {closed ? (
        <p className="border-t border-line px-4 py-3 text-xs text-muted">This matter is closed, so it can’t take new papers. Everything above stays here for your records.</p>
      ) : (
        <form onSubmit={send} className="space-y-3 border-t border-line px-4 py-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-navy">
            <Upload className="h-4 w-4" aria-hidden="true" /> {audience === 'client' ? `Send papers to ${lawyerName}` : `Share a document with ${clientName}`}
          </p>
          <label className="block">
            <span className="field-label">File</span>
            <input type="file" accept={ACCEPT} className="input" disabled={busy} onChange={(e) => pick(e.target.files?.[0] ?? null)} required />
            <span className="mt-1 block text-xs text-muted">PDF, photo or Word file, up to 25 MB. A clear scan of every page works best.</span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">What is it?</span>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} disabled={busy}>
                {CATEGORIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={160} placeholder="C of O, all pages" disabled={busy} />
            </label>
          </div>
          <label className="block">
            <span className="field-label">Note (optional)</span>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Anything the lawyer should know about this document" disabled={busy} />
          </label>
          <label className="flex items-start gap-2 rounded-xl bg-ivory/70 p-3 text-xs">
            <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} disabled={busy} required />
            <span>
              I’ve read the <Link href="/privacy#legal-documents" target="_blank" className="font-semibold text-gold-700 underline">privacy notice</Link>. I understand Plumbline keeps this
              document privately for the lawyer to review, under the Nigeria Data Protection Act 2023, and that I can ask for a copy or for it to be deleted.
            </span>
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {done && <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><ShieldCheck className="h-4 w-4" aria-hidden="true" />{done}</p>}
          <button className="btn btn-primary w-full sm:w-auto" disabled={busy || !file || !agreed}>
            <Lock className="h-4 w-4" aria-hidden="true" /> {busy ? 'Sending…' : 'Send privately'}
          </button>
        </form>
      )}

      {access.length > 0 && (
        <details className="border-t border-line px-4 py-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold text-navy">
            <History className="h-4 w-4" aria-hidden="true" /> Who has opened these ({access.length})
          </summary>
          <ul className="mt-2 space-y-1 text-xs text-muted">
            {access.slice(0, 30).map((a) => (
              <li key={a.id}>
                <b className="text-ink">{a.me ? 'You' : a.who}</b> {a.action === 'opened' ? 'opened' : 'sent'} “{a.document}” · {when(a.at)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
