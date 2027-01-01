import type { Metadata } from 'next';
import { MessageCircle, Mail, MapPin } from 'lucide-react';
import { Band, H2, PageHead } from '@/components/marketing/blocks';
import { LeadForm } from '@/components/marketing/lead-form';
import { getContent } from '@/lib/content';

export const metadata: Metadata = { title: 'Contact' };

export default async function ContactPage() {
  const [site, services] = await Promise.all([getContent('site'), getContent('services')]);
  return (
    <>
      <PageHead kicker="Contact" title="Book a free consultation">
        Tell us about your property. We’ll explain what an inspection would cover and agree a plan before you pay anything.
      </PageHead>
      <Band>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:items-start">
          <div>
            <H2>Talk to us</H2>
            <p data-reveal className="mt-3 text-[1.05rem] text-muted">We reply within one working day.</p>
            <div className="mt-7 space-y-5">
              <p data-reveal className="flex gap-3">
                <MessageCircle className="h-5 w-5 shrink-0 text-gold-600" />
                <span>
                  <b>WhatsApp or phone</b>
                  <br />
                  <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer" className="hover:text-gold-600">{site.phone}</a>
                </span>
              </p>
              <p data-reveal className="flex gap-3">
                <Mail className="h-5 w-5 shrink-0 text-gold-600" />
                <span>
                  <b>Email</b>
                  <br />
                  <a href={`mailto:${site.email}`} className="hover:text-gold-600">{site.email}</a>
                </span>
              </p>
              <p data-reveal className="flex gap-3">
                <MapPin className="h-5 w-5 shrink-0 text-gold-600" />
                <span>
                  <b>Where we work</b>
                  <br />
                  {site.city}
                </span>
              </p>
            </div>
          </div>
          {/* "Consultation" in the header menu links here (#book); scroll-mt clears the sticky header. */}
          <div id="book" data-reveal className="scroll-mt-24 rounded-2xl border border-line">
            <LeadForm services={services.map(({ key, name }) => ({ key, name }))} />
          </div>
        </div>
      </Band>
    </>
  );
}
