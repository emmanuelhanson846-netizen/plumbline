import type { Metadata } from 'next';
import Link from 'next/link';
import { Band, PageHead } from '@/components/marketing/blocks';
import { dataController as dc, PRIVACY_NOTICE_VERSION } from '@/lib/privacy';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy notice',
  description: 'How Plumbline collects, uses and protects personal information under the Nigeria Data Protection Act 2023.',
};

const updated = new Date(PRIVACY_NOTICE_VERSION).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const SECTIONS: [string, string][] = [
  ['who-we-are', 'Who we are'],
  ['what-we-collect', 'What we collect, why, and our legal basis'],
  ['legal-documents', 'Your title papers and other legal documents'],
  ['sharing', 'Who we share information with'],
  ['abroad', 'Information stored outside Nigeria'],
  ['retention', 'How long we keep information'],
  ['rights', 'Your rights'],
  ['security', 'How we protect information'],
  ['cookies', 'Cookies and your device'],
  ['children', 'Children'],
  ['changes', 'Changes to this notice'],
];

// [what, examples, why we use it, legal basis]
const USES: [string, string, string, string][] = [
  ['Account details', 'Name, email, phone number, password (stored scrambled, never readable), or your Google sign-in', 'To create and run your account and contact you about your projects', 'Contract'],
  ['Enquiries', 'Name, email, phone, country, site location, budget range and your message', 'To reply to you and prepare a quote', 'Steps you asked for before a contract; legitimate interests'],
  ['Identity check', 'Your virtual NIN or a photo of your ID, and a selfie. These go to our ID partner for checking and we don’t store the images; we keep the result (match score, liveness check, name on record, ID type)', 'To confirm you are who you say you are before you use the portal, and to prevent fraud', 'Your explicit consent (a selfie used for face matching is sensitive personal data)'],
  ['Project records', 'Site address and map pin, inspection photos and videos with their time and location, reports, defects, drawings, approvals, invoices and messages', 'To deliver inspections and keep an independent, tamper-evident record of your build', 'Contract; legitimate interests in reliable evidence'],
  ['Legal documents', 'Title papers (C of O, R of O, Governor’s consent), survey plans, deeds, contracts, ID documents, and your lawyer’s opinions', 'So the property lawyer you requested can do the work', 'Contract'],
  ['Payments', 'Invoice, amount, date and payment reference. Card details go straight to Paystack: we never see or store them', 'To take payment for our services and keep financial records', 'Contract; legal obligation (tax and accounting records)'],
  ['Professionals', 'Registration body and number, certificates and licences, references, rates, availability, bank account for payouts, and earnings', 'To verify professionals, list them for owners, and pay them', 'Contract; legal obligation'],
  ['Site workers', 'Name, trade, phone number and wages paid, entered by the engineer or inspector leading the site', 'To keep a record of who was paid, how much and when', 'Legitimate interests in an accurate payment record'],
];

const H2 = 'scroll-mt-24 font-display text-2xl font-bold text-navy';
const P = 'mt-3 leading-7 text-ink';

export default function PrivacyPage() {
  return (
    <>
      <PageHead kicker="Privacy" title="Privacy notice">
        How Plumbline collects, uses and protects your personal information, and the rights you have under the Nigeria Data Protection
        Act 2023. Last updated {updated}.
      </PageHead>
      <Band>
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[240px_1fr]">
          <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">On this page</p>
            <ol className="space-y-1.5 text-sm">
              {SECTIONS.map(([id, label]) => (
                <li key={id}><a href={`#${id}`} className="text-navy hover:text-gold-600">{label}</a></li>
              ))}
            </ol>
          </nav>

          <article className="max-w-3xl space-y-12">
            <section id="who-we-are">
              <h2 className={H2}>Who we are</h2>
              <p className={P}>
                Plumbline provides independent construction inspections and verified professionals (inspectors, engineers, architects and
                property lawyers) for people building in {site.city}. For the personal information described here, the data controller is{' '}
                <b>{dc.legalName}</b> (RC {dc.rcNumber}), {dc.address}.
              </p>
              <p className={P}>
                Our Data Protection Officer is {dc.dpoName}. For any privacy question or request, email{' '}
                <a className="font-semibold text-gold-700 underline" href={`mailto:${dc.privacyEmail}`}>{dc.privacyEmail}</a> or call {site.phone}.
              </p>
            </section>

            <section id="what-we-collect">
              <h2 className={H2}>What we collect, why, and our legal basis</h2>
              <p className={P}>We only collect what we need for the purposes below. The law requires a legal basis for each use; ours are listed alongside.</p>
              <div className="mt-5 overflow-x-auto rounded-xl border border-line">
                <table className="table text-sm">
                  <thead><tr><th>Information</th><th>Examples</th><th>Why we use it</th><th>Legal basis</th></tr></thead>
                  <tbody>
                    {USES.map(([what, ex, why, basis]) => (
                      <tr key={what}><td className="font-semibold text-navy">{what}</td><td>{ex}</td><td>{why}</td><td>{basis}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={P}>
                We do <b>not</b> record voice or video calls made in the portal, and we do not sell personal information or use it for advertising.
                Where we rely on your consent, you can withdraw it at any time. This doesn’t affect what we did before, but we may not be able to
                continue a service that depends on it, such as portal access without an identity check.
              </p>
            </section>

            <section id="legal-documents" className="rounded-2xl border border-gold/40 bg-gold-100/40 p-6">
              <h2 className={H2}>Your title papers and other legal documents</h2>
              <p className={P}>
                Title papers and contracts are some of the most sensitive documents you own. Please send them through the portal rather than
                WhatsApp or email, which we can’t protect. When you upload a document to a legal matter:
              </p>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
                <li><b>Only three parties can open it:</b> you, the property lawyer on that matter, and Plumbline’s legal desk. Your contractor, inspector, engineer, architect and project team cannot.</li>
                <li>It is stored in a <b>private, access-controlled store</b>, never on a public link. Each time it’s opened, a new link is created that expires after 60 seconds.</li>
                <li><b>Every upload and every opening is logged</b> with who and when, and you can see that log on the matter.</li>
                <li>We record a <b>digital fingerprint</b> (SHA-256) of each file, so anyone can later prove it hasn’t been changed.</li>
                <li>We check that each file really is a PDF, photo or Word document before accepting it.</li>
                <li>You can ask for a copy, or ask us to delete documents once the matter is finished (see <a href="#rights" className="underline">Your rights</a>).</li>
              </ul>
              <p className={P}>
                Your lawyer is an independent professional bound by legal professional privilege and the Rules of Professional Conduct, and by our
                agreement with them to use your documents only for your matter.
              </p>
            </section>

            <section id="sharing">
              <h2 className={H2}>Who we share information with</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
                <li><b>Professionals you engage</b> through Plumbline, only what they need for your project (for example, your site address for an inspection, or your papers for your lawyer).</li>
                <li><b>Service providers</b> who process information for us under contract: Supabase (secure hosting, database, file storage and sign-in), Dojah (identity checks), Paystack (payments), and Google (only if you choose to sign in with Google).</li>
                <li><b>Authorities</b>, where the law requires it or to protect someone’s safety. We will tell you unless we are legally prevented.</li>
              </ul>
              <p className={P}>Owners see a professional’s name, photo, registration body, verification status, rates and availability in Find professionals. Bank details are never shown.</p>
            </section>

            <section id="abroad">
              <h2 className={H2}>Information stored outside Nigeria</h2>
              <p className={P}>
                Some of our service providers store or process information outside Nigeria. When they do, we only transfer it as the Nigeria Data
                Protection Act 2023 allows, for example to countries with adequate protection, or under contracts that require the provider to
                protect it to the standard Nigerian law expects. Ask us for details of the safeguards for any transfer.
              </p>
            </section>

            <section id="retention">
              <h2 className={H2}>How long we keep information</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
                <li><b>Project records, reports and evidence:</b> 6 years after the project ends, so they remain useful if a dispute arises.</li>
                <li><b>Legal documents:</b> 6 years after the matter closes, or sooner if you ask us to delete them and no legal duty requires us to keep them.</li>
                <li><b>Identity checks:</b> we never store your ID photo or selfie. The result is kept while your account is open, and for 12 months after it closes.</li>
                <li><b>Financial records:</b> 6 years, as tax and accounting law requires.</li>
                <li><b>Enquiries that don’t become projects:</b> 12 months.</li>
              </ul>
              <p className={P}>When information is no longer needed, we delete or anonymise it.</p>
            </section>

            <section id="rights">
              <h2 className={H2}>Your rights</h2>
              <p className={P}>Under the Nigeria Data Protection Act 2023 you have the right to:</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-7">
                <li>be told how your information is used (this notice);</li>
                <li>get a copy of the information we hold about you;</li>
                <li>have inaccurate information corrected;</li>
                <li>have information deleted when we no longer need it or have no lawful basis to keep it;</li>
                <li>restrict or object to how we use it, including for direct marketing;</li>
                <li>receive your information in a common, machine-readable format, or have it sent to another organisation;</li>
                <li>withdraw consent at any time, where we rely on consent;</li>
                <li>not be subject to a decision based only on automated processing that significantly affects you. If our automatic identity match fails, a member of our team reviews it, so the decision never rests on the software alone.</li>
              </ul>
              <p className={P}>
                To use any of these rights, email <a className="font-semibold text-gold-700 underline" href={`mailto:${dc.privacyEmail}`}>{dc.privacyEmail}</a>.
                We may need to confirm your identity first. We aim to respond within 30 days, and there is no charge for a reasonable request.
              </p>
              <p className={P}>
                If you are unhappy with how we have handled your information, you can complain to the{' '}
                <a className="font-semibold text-gold-700 underline" href="https://ndpc.gov.ng" target="_blank" rel="noopener noreferrer">Nigeria Data Protection Commission</a>.
                We would appreciate the chance to put things right first.
              </p>
            </section>

            <section id="security">
              <h2 className={H2}>How we protect information</h2>
              <p className={P}>
                All traffic to Plumbline is encrypted (HTTPS). Files are kept in private storage, and opened only through short-lived links issued
                after we check, in the database, that you are allowed to see them. Database rules limit each person to their own projects. Staff
                access is limited to the people who need it, and access to legal documents is logged.
              </p>
              <p className={P}>
                If a breach is likely to put your rights at risk, we will report it to the Nigeria Data Protection Commission within 72 hours of
                becoming aware of it, and tell you promptly if the risk to you is high.
              </p>
            </section>

            <section id="cookies">
              <h2 className={H2}>Cookies and your device</h2>
              <p className={P}>
                We use only the cookies needed to keep you signed in and secure. Your display choices (such as light or dark mode) are remembered
                on your own device. We do not use advertising or tracking cookies.
              </p>
            </section>

            <section id="children">
              <h2 className={H2}>Children</h2>
              <p className={P}>Plumbline is for adults. We don’t knowingly collect information from anyone under 18.</p>
            </section>

            <section id="changes">
              <h2 className={H2}>Changes to this notice</h2>
              <p className={P}>
                When we make an important change, we’ll update the date at the top and tell you in the portal. This version is dated {updated}.
                Questions? <Link href="/contact" className="font-semibold text-gold-700 underline">Contact us</Link> or email {dc.privacyEmail}.
              </p>
            </section>
          </article>
        </div>
      </Band>
    </>
  );
}
