import { requirePermission } from '@/lib/auth';
import { Card, Field, PageHeader } from '@/components/ui/primitives';
import { SubmitButton } from '@/components/ui/submit-button';
import { getContent } from '@/lib/content';
import { saveFaq, saveServices, saveSiteText } from '../manage-actions';

export const metadata = { title: 'Website and prices' };

export default async function ContentPage() {
  await requirePermission('settings');
  const [services, faq, site] = await Promise.all([getContent('services'), getContent('faq'), getContent('site')]);
  return (
    <div className="space-y-6">
      <PageHeader title="Website and prices" subtitle="Changes go live on the public website as soon as you save." actions={<a href="/" target="_blank" className="btn btn-outline">Open website</a>} />
      <Card title="Services and prices">
        <form action={saveServices} className="space-y-5">
          {services.map((s) => (
            <fieldset key={s.key} className="grid gap-4 border-b border-line pb-5 sm:grid-cols-[1.5fr_1fr]">
              <input type="hidden" name="key" value={s.key} />
              <Field label="Name"><input name={`name_${s.key}`} className="input" defaultValue={s.name} required /></Field>
              <Field label="Price from (₦)" hint="Leave empty to show “Quote after consultation”."><input name={`price_${s.key}`} inputMode="numeric" className="input" defaultValue={s.price ?? ''} /></Field>
              <Field label="Short text, home page"><textarea name={`blurb_${s.key}`} rows={3} className="input" defaultValue={s.blurb} /></Field>
              <Field label="Longer text, services page"><textarea name={`detail_${s.key}`} rows={3} className="input" defaultValue={s.detail ?? ''} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={`soon_${s.key}`} defaultChecked={s.comingSoon} className="h-4 w-4 accent-navy" /> Show as “Coming soon”</label>
            </fieldset>
          ))}
          <SubmitButton>Save services</SubmitButton>
        </form>
      </Card>
      <Card title="Home page and contact details">
        <form action={saveSiteText} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Home page headline"><input name="heroTitle" className="input" defaultValue={site.heroTitle} required maxLength={120} /></Field></div>
          <div className="sm:col-span-2"><Field label="Text under the headline"><textarea name="heroText" rows={3} className="input" defaultValue={site.heroText} maxLength={400} /></Field></div>
          <Field label="Phone shown to people"><input name="phone" className="input" defaultValue={site.phone} required /></Field>
          <Field label="WhatsApp number" hint="With country code, digits only."><input name="whatsapp" className="input" defaultValue={site.whatsapp} /></Field>
          <Field label="Email"><input name="email" type="email" className="input" defaultValue={site.email} required /></Field>
          <Field label="City"><input name="city" className="input" defaultValue={site.city} /></Field>
          <div><SubmitButton>Save website text</SubmitButton></div>
        </form>
      </Card>
      <Card title="FAQs">
        <form action={saveFaq} className="space-y-4">
          <p className="text-sm text-muted">To remove a question, empty it and save. Two empty rows are ready at the end for new ones.</p>
          {[...faq, ['', ''], ['', '']].map(([q, a], i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-[1fr_1.6fr]">
              <Field label={`Question ${i + 1}`}><input name="question" className="input" defaultValue={q} maxLength={200} /></Field>
              <Field label="Answer"><textarea name="answer" rows={3} className="input" defaultValue={a} maxLength={1500} /></Field>
            </div>
          ))}
          <SubmitButton>Save FAQs</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
