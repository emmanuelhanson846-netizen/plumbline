import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { Band, H2, PageHead } from '@/components/marketing/blocks';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { getContent } from '@/lib/content';

export const metadata: Metadata = { title: 'FAQ' };

export default async function FaqPage() {
  const [FAQ, site] = await Promise.all([getContent('faq'), getContent('site')]);

  // Closed answers aren't in the page until opened, so search engines get every question and answer here.
  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }).replace(/</g, '\\u003c');

  return (
    <>
      <PageHead kicker="FAQ" title="Questions owners ask">
        If yours isn’t here, send it to us — we answer every message.
      </PageHead>
      <Band>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <H2>Still unsure?</H2>
            <p data-reveal className="mt-4 text-[1.02rem] text-muted">
              Tell us about your plot, your contractor and where the build is now. We’ll tell you plainly what an
              inspection would cover.
            </p>
            <div data-reveal className="mt-6 flex flex-wrap gap-3">
              <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                <MessageCircle className="h-4 w-4" /> WhatsApp us
              </a>
              <Link href="/contact" className="btn btn-outline">Book a free consultation</Link>
            </div>
          </aside>

          <div data-reveal className="card px-5 sm:px-8">
            <Accordion type="multiple" defaultValue={['q-0']}>
              {FAQ.map(([q, a], i) => (
                <AccordionItem key={q} value={`q-${i}`}>
                  <AccordionTrigger className="text-[1.03rem]">{q}</AccordionTrigger>
                  <AccordionContent>{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </Band>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
    </>
  );
}
