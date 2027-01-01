'use client';

import { useEffect, useRef, useState } from 'react';
import { Paperclip, FileText, Send, Phone, Video } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { uploadFile } from '@/lib/upload-client';
import { CallOverlay } from '@/components/portal/call-overlay';

export interface ChatMessage {
  id: string;
  sender_id: string;
  body: string;
  attachment_name: string | null;
  attachment_path?: string | null;
  created_at: string;
}

const when = (iso: string) => {
  const d = new Date(iso), today = new Date().toDateString() === d.toDateString();
  return d.toLocaleString('en-GB', today ? { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
};

/** One conversation: live updates, text messages and fingerprinted file attachments. */
export function Chat({ threadId, projectId, meId, people, initial, placeholder }: {
  threadId: string;
  projectId: string;
  meId: string;
  people: Record<string, string>;
  initial: ChatMessage[];
  placeholder: string;
}) {
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [call, setCall] = useState<'voice' | 'video' | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const supabase = useRef(createClient()).current;

  // Who we are calling: the first named participant who is not me.
  const peerName = Object.entries(people).find(([id]) => id !== meId)?.[1] ?? 'Plumbline team';

  useEffect(() => {
    void supabase.rpc('mark_thread_read', { p_thread_id: threadId });
    const channel = supabase
      .channel(`thread-${threadId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `thread_id=eq.${threadId}` }, (payload: { new: Record<string, unknown> }) => {
        const m = payload.new as unknown as ChatMessage;
        setMsgs((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
        void supabase.rpc('mark_thread_read', { p_thread_id: threadId });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, threadId]);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [msgs.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.from('messages').insert({ thread_id: threadId, body }).select('id, sender_id, body, attachment_name, created_at').single();
    setBusy(false);
    if (err) return setError('Your message didn’t send. Check your connection and try again.');
    setText('');
    setMsgs((prev) => (prev.some((p) => p.id === data.id) ? prev : [...prev, data as ChatMessage]));
  }

  async function attach(file: File) {
    setBusy(true);
    setError(null);
    try {
      await uploadFile(file, { kind: 'attachment', projectId, threadId, name: file.name, caption: text.trim() });
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The file didn’t upload.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[480px] flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
        <span className="truncate text-xs font-semibold text-muted">{peerName}</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setCall('voice')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition hover:border-gold hover:text-navy"
            title={`Voice call ${peerName}`}
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Start a voice call</span>
          </button>
          <button
            type="button"
            onClick={() => setCall('video')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition hover:border-gold hover:text-navy"
            title={`Video call ${peerName}`}
          >
            <Video className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Start a video call</span>
          </button>
        </div>
      </div>
      {call && <CallOverlay mode={call} peerName={peerName} onEnd={() => setCall(null)} />}
      <div ref={box} className="flex max-h-[560px] flex-1 flex-col gap-3 overflow-y-auto bg-[#FBFAF7] p-4" aria-live="polite">
        {msgs.length === 0 && <p className="m-auto text-sm text-muted">No messages yet. Say hello.</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === meId;
          return (
            <div key={m.id} className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm ${mine ? 'self-end rounded-br-md bg-navy text-white' : 'rounded-bl-md border border-line bg-white'}`}>
              {!mine && <span className="mb-0.5 block text-xs font-bold text-gold-600">{people[m.sender_id] ?? 'Plumbline team'}</span>}
              {m.body && <p className="whitespace-pre-wrap">{m.body}</p>}
              {m.attachment_name && (
                <a href={`/api/files/attachment/${m.id}`} target="_blank" rel="noopener noreferrer"
                  className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${mine ? 'bg-white/15' : 'bg-gold-100 text-gold-700'}`}>
                  <FileText className="h-3.5 w-3.5" /> {m.attachment_name}
                </a>
              )}
              <time className="mt-1 block text-right text-[11px] opacity-60">{when(m.created_at)}</time>
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="border-t border-line bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
        <label className="flex w-11 cursor-pointer items-center justify-center rounded-lg border border-line text-muted hover:text-navy" title="Attach a file">
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Attach a file</span>
          <input type="file" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void attach(f); e.target.value = ''; }} />
        </label>
        <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Message" maxLength={4000} />
        <button className="btn btn-primary" disabled={busy || !text.trim()}>
          <Send className="h-4 w-4" aria-hidden="true" /> Send
        </button>
      </form>
    </div>
  );
}
