'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import { compressImage, uploadFile } from '@/lib/upload-client';

const CATEGORIES = [
  ['drawing', 'Drawing'],
  ['title', 'Title / land document'],
  ['contract', 'Contract'],
  ['permit', 'Permit / approval'],
  ['receipt', 'Receipt'],
  ['report', 'Report'],
  ['other', 'Other'],
];

/** Upload supporting photos (kind="evidence") or project documents (kind="document"). */
export function FileUploader({ kind, projectId }: { kind: 'evidence' | 'document'; projectId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok?: string; error?: string }>({});
  const [category, setCategory] = useState('drawing');
  const [caption, setCaption] = useState('');

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setMessage({});
    let done = 0;
    try {
      for (const original of Array.from(files)) {
        const file = kind === 'evidence' ? await compressImage(original) : original;
        await uploadFile(file, {
          kind,
          projectId,
          source: 'supporting',
          caption: caption || undefined,
          name: original.name,
          category,
        });
        done++;
      }
      setMessage({ ok: `${done} file${done === 1 ? '' : 's'} uploaded.` });
      setCaption('');
      router.refresh();
    } catch (e) {
      setMessage({ error: e instanceof Error ? e.message : 'Upload failed' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      {kind === 'document' ? (
        <label className="block">
          <span className="field-label">Type</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </label>
      ) : (
        <label className="block min-w-56 flex-1">
          <span className="field-label">Caption (optional)</span>
          <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Photo from contractor, 3 March" />
        </label>
      )}
      <input
        ref={input}
        type="file"
        multiple
        className="hidden"
        accept={kind === 'evidence' ? 'image/*,video/*' : '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx'}
        onChange={(e) => onFiles(e.target.files)}
      />
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => input.current?.click()}>
        <Upload className="h-4 w-4" /> {busy ? 'Uploading…' : kind === 'evidence' ? 'Upload photos' : 'Upload document'}
      </button>
      {message.ok && <p className="w-full text-sm text-emerald-700">{message.ok}</p>}
      {message.error && <p className="w-full text-sm text-red-700">{message.error}</p>}
    </div>
  );
}
