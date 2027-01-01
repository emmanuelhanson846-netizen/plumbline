'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import { uploadFile } from '@/lib/upload-client';

/** For the architect or engineer on a project (and staff): share a drawing or a new revision. */
export function DrawingUploader({ projectId, titles }: { projectId: string; titles: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const fd = new FormData(f);
    const file = fd.get('file') as File | null;
    const name = String(fd.get('name') ?? '').trim();
    if (!file || !file.size) return setMsg({ error: 'Choose the drawing file.' });
    if (name.length < 2) return setMsg({ error: 'Give the drawing a title, for example “Ground floor plan”.' });
    setBusy(true);
    setMsg({});
    try {
      const res = await uploadFile(file, {
        kind: 'drawing', projectId, name,
        discipline: String(fd.get('discipline') ?? 'architectural'),
        notes: String(fd.get('notes') ?? ''),
      });
      f.reset();
      setMsg({ ok: `${res.title} revision ${res.revision} shared with the owner for approval.` });
      router.refresh();
    } catch (err) {
      setMsg({ error: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block">
        <span className="field-label">Title</span>
        <input className="input" name="name" list="drawing-titles" placeholder="Ground floor plan" required />
        <datalist id="drawing-titles">{titles.map((t) => <option key={t} value={t} />)}</datalist>
        <span className="mt-1 block text-xs text-muted">Use an existing title to upload a new revision of it.</span>
      </label>
      <label className="block">
        <span className="field-label">Discipline</span>
        <select className="input" name="discipline" defaultValue="architectural">
          <option value="architectural">Architectural</option>
          <option value="structural">Structural</option>
          <option value="mechanical">Mechanical (plumbing)</option>
          <option value="electrical">Electrical</option>
          <option value="other">Other</option>
        </select>
      </label>
      <label className="block">
        <span className="field-label">What changed</span>
        <textarea className="input" name="notes" rows={2} maxLength={1000} placeholder="Kitchen door moved 600 mm east" />
      </label>
      <label className="block">
        <span className="field-label">File (PDF, image or DWG, up to 50 MB)</span>
        <input className="input" type="file" name="file" accept="application/pdf,image/*,.dwg,.dxf" required />
      </label>
      {msg.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg.error}</p>}
      {msg.ok && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg.ok}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>
        <Upload className="h-4 w-4" aria-hidden="true" /> {busy ? 'Uploading…' : 'Share with the owner'}
      </button>
    </form>
  );
}
