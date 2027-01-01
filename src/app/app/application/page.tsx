import { redirect } from 'next/navigation';
import { CheckCircle2, Circle, XCircle, MessageCircle, Mail } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { getMyApplication } from '@/lib/applications';
import { Badge, Card, PageHeader } from '@/components/ui/primitives';
import { SIGNUP_ROLES, isSignupRole } from '@/lib/signup-roles';
import { fmtDate } from '@/lib/format';
import { site } from '@/lib/site';

export const metadata = { title: 'Your application' };

export default async function ApplicationPage() {
  const { profile } = await requireUser();
  const app = await getMyApplication();
  if (!app) redirect('/app');
  if (profile.role === 'inspector' && app.status === 'verified') redirect('/app/visits');

  const role = isSignupRole(app.partner_type) ? SIGNUP_ROLES[app.partner_type] : null;
  const roleName = role?.name.toLowerCase() ?? 'professional';
  const verified = app.status === 'verified';
  const closed = app.status === 'rejected' || app.status === 'expired';

  const steps: { label: string; detail: string; state: 'done' | 'todo' | 'failed' }[] = [
    { label: 'Account created', detail: fmtDate(app.created_at), state: 'done' },
    { label: 'Details received', detail: [app.registration_body, app.registration_number].filter(Boolean).join(' ') || 'Registration to confirm', state: 'done' },
    ...(role?.checks ?? []).map((c) => ({
      label: c,
      detail: verified ? 'Checked' : closed ? 'Not completed' : 'We’ll contact you to arrange this',
      state: (verified ? 'done' : closed ? 'failed' : 'todo') as 'done' | 'todo' | 'failed',
    })),
    {
      label: verified ? 'Verified' : 'Decision',
      detail: verified ? `Since ${fmtDate(app.verified_at)}. Next review ${fmtDate(app.next_review_on)}.` : closed ? 'Application closed' : 'After the checks above',
      state: verified ? 'done' : closed ? 'failed' : 'todo',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={`Your ${roleName} application`}
        subtitle={
          verified
            ? `You’re a verified Plumbline ${roleName}. We’ll contact you when there’s work for you.`
            : closed
              ? 'This application is closed. Contact us if you think that’s a mistake or your details have changed.'
              : 'Thanks for applying. You’ll see each check here as we complete it.'
        }
        actions={<Badge status={app.status} />}
      />

      <Card title="Progress">
        <ol className="space-y-4">
          {steps.map((s) => (
            <li key={s.label} className="flex gap-3">
              {s.state === 'done' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-label="Done" />
              ) : s.state === 'failed' ? (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" aria-label="Not completed" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-line" aria-label="To do" />
              )}
              <div>
                <p className={`font-medium ${s.state === 'todo' ? 'text-muted' : 'text-ink'}`}>{s.label}</p>
                <p className="text-sm text-muted">{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card title="What you told us">
          <dl className="space-y-2 text-sm">
            {[
              ['Registration', [app.registration_body, app.registration_number].filter(Boolean).join(' ')],
              [role?.companyLabel?.replace(' (optional)', '') ?? 'Company', app.company],
              ['Based in', app.city],
              ['Experience', app.years_experience != null ? `${app.years_experience} years` : null],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v || '—'}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-muted">Need to correct something? Message us and we’ll update it.</p>
        </Card>
        <Card title="Questions?">
          <p className="text-sm text-muted">Our team handles every application personally.</p>
          <div className="mt-4 space-y-2 text-sm">
            <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-semibold text-navy hover:text-gold-600">
              <MessageCircle className="h-4 w-4" /> {site.phone}
            </a>
            <a href={`mailto:${site.email}`} className="flex items-center gap-2 font-semibold text-navy hover:text-gold-600">
              <Mail className="h-4 w-4" /> {site.email}
            </a>
          </div>
        </Card>
      </div>
    </div>
  );
}
