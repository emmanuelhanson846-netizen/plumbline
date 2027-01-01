'use server';

import { requireUser } from '@/lib/auth';
import { back, optStr, str } from '@/lib/actions';

const RETURN = '/app/professionals';

export async function requestProfessional(fd: FormData) {
  const returnTo = str(fd, 'returnTo') || RETURN;
  const { supabase } = await requireUser();
  const service = str(fd, 'service');
  if (service.length < 2) back(returnTo, { error: 'Choose or describe the service you need.' });
  const date = str(fd, 'preferred_date');
  const { error } = await supabase.from('professional_requests').insert({
    project_id: str(fd, 'project_id'),
    partner_id: str(fd, 'partner_id'),
    service: service.slice(0, 120),
    preferred_date: date || null,
    message: optStr(fd, 'message')?.slice(0, 1000) ?? null,
  });
  if (error) back(returnTo, { error: error.message.replace(/^.*?: /, '') });
  back(returnTo, { ok: 'Request sent. Plumbline will confirm it and let you know.' });
}

export async function cancelRequest(fd: FormData) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('cancel_professional_request', { p_id: str(fd, 'request_id') });
  if (error) back(RETURN, { error: error.message });
  back(RETURN, { ok: 'Request cancelled.' });
}
