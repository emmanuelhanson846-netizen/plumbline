import Image from 'next/image';
import Link from 'next/link';
import {
  MapPin,
  ShieldCheck,
  Lock,
  Camera,
  Check,
  ClipboardCheck,
  CalendarCheck,
  Landmark,
  HardHat,
  MessageCircle,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { TiltCard } from '@/components/marketing/tilt-card';
import { Band, CtaBand, H2, Kicker, Ticks } from '@/components/marketing/blocks';
import { EvidenceFlow } from '@/components/marketing/evidence-flow';
import { SiteFeed } from '@/components/marketing/site-feed';
import { StagesStrip } from '@/components/marketing/stages-strip';
import { BorderBeam } from '@/components/ui/border-beam';
import { NumberTicker } from '@/components/ui/number-ticker';
import { getContent } from '@/lib/content';
import { naira } from '@/lib/format';
import heroBg from '../../../public/images/backgrounds/house-dusk.jpg';

const STEPS = [
  { icon: MessageCircle, title: 'Tell us about your build', text: 'Location, stage, drawings and contractor. We agree visits and scope in writing.' },
  { icon: ShieldCheck, title: 'We assign a verified inspector', text: 'A registered builder or engineer who declares, in writing, no link to your contractor.' },
  { icon: ClipboardCheck, title: 'Inspection on site', text: 'A stage checklist, photos and video taken in our app, stamped with server time and GPS.' },
  { icon: FileText, title: 'You get a locked report', text: 'Reviewed by our team, then released to your portal. You decide what to approve or pay.' },
];

const SERVICE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  single_visit: ClipboardCheck,
  milestone_plan: CalendarCheck,
  land_check: Landmark,
  managed: HardHat,
};

export default async function HomePage() {
  const [services, site] = await Promise.all([getContent('services'), getContent('site')]);
  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <section className="relative isolate overflow-hidden bg-[#0B1A24] pb-14 pt-6 sm:pt-9">
        {/* Background photo: full width on phones, the right side on desktop, fading into navy behind the copy */}
        <div className="absolute inset-y-0 right-0 -z-20 w-full lg:w-[min(56%,860px)] lg:[-webkit-mask-image:linear-gradient(90deg,transparent_0,#000_26%)] lg:[mask-image:linear-gradient(90deg,transparent_0,#000_26%)]">
          <Image
            src={heroBg}
            alt=""
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 1024px) 56vw, 100vw"
            className="object-cover object-[70%_60%] lg:object-[62%_58%]"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,26,36,.9)_0%,rgba(11,26,36,.78)_40%,rgba(11,26,36,.2)_62%,rgba(11,26,36,.35)_74%,rgba(11,26,36,.95)_100%)] lg:bg-[linear-gradient(90deg,#0B1A24_0%,rgba(11,26,36,.8)_40%,rgba(11,26,36,.1)_64%,rgba(11,26,36,0)_100%),linear-gradient(0deg,rgba(11,26,36,.94)_0%,rgba(11,26,36,.55)_22%,rgba(11,26,36,0)_42%),linear-gradient(180deg,rgba(11,26,36,.45)_0%,rgba(11,26,36,0)_18%)]" />

        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="grid lg:min-h-[min(64vh,620px)] lg:grid-cols-2">
            <div className="self-center py-12 text-white sm:py-16">
              <p data-reveal className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-gold">
                <MapPin className="h-4 w-4" /> Independent inspections in {site.city}
              </p>
              <h1 data-reveal className="mt-5 text-4xl font-bold leading-[1.06] text-white sm:text-[3.25rem]">
                {site.heroTitle}
              </h1>
              <p data-reveal className="mt-5 max-w-lg text-[1.06rem] leading-relaxed text-white/75">
                {site.heroText}
              </p>
              <div data-reveal className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/signup" className="btn btn-gold px-7 py-3.5 text-base shadow-[0_10px_24px_rgba(196,164,108,.35)]">
                  Get started
                </Link>
                <Link href="/contact" className="btn btn-ghost-light px-6 py-3.5 uppercase tracking-wide">
                  Book a free consultation
                </Link>
              </div>
              <p data-reveal className="mt-4 text-sm text-white/60">Sign up in under a minute. No payment needed.</p>
            </div>

            <div data-reveal data-tilt-area className="relative min-h-[340px] lg:min-h-[420px]">
              <div className="absolute left-0 top-5 z-10 w-[min(260px,72%)] sm:top-8 lg:left-8">
                <TiltCard className="rounded-2xl bg-white p-4 text-ink shadow-2xl">
                  <p className="flex items-center justify-between text-[11px] font-bold text-muted">
                    DPC INSPECTION <Lock className="h-3.5 w-3.5 text-navy" aria-label="Locked report" />
                  </p>
                  <p className="font-display text-lg font-extrabold text-navy">On track</p>
                  <ul className="mt-2 space-y-1.5 text-[13px]">
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> <span><NumberTicker value={9} delay={0.5} /> of 10 checks passed</span></li>
                    <li className="flex items-center gap-2"><Camera className="h-4 w-4 text-gold-600" /> <span><NumberTicker value={14} delay={0.6} /> photos, server time-stamped</span></li>
                    <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-gold-600" /> <span>Taken on site, <NumberTicker value={12} delay={0.7} /> m from pin</span></li>
                  </ul>
                  <BorderBeam size={80} duration={7} borderWidth={1.5} />
                </TiltCard>
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, t: 'Independent of your builder', d: 'We never build on the projects we inspect.' },
              { icon: MapPin, t: 'Time and GPS on every photo', d: 'Recorded by our server, not typed in.' },
              { icon: Lock, t: 'Locked, fingerprinted reports', d: 'Nothing quietly changed after submission.' },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} data-reveal className="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-white">
                <Icon className="h-6 w-6 shrink-0 text-gold" />
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="mt-0.5 text-sm text-white/60">{d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <StagesStrip />

      {/* ---------------------------------------------------------------- problem */}
      <Band>
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <Kicker>The problem</Kicker>
            <H2>“The builder says it’s fine” isn’t evidence</H2>
            <p data-reveal className="mt-4 text-[1.08rem] text-muted">
              When you live in London, Houston or Lagos, news about your site usually comes from the people being paid to
              do the work. Payment requests get approved on trust — and problems surface months later, under the plaster.
            </p>
          </div>
          <ul className="grid gap-3">
            {['Progress photos you can’t date or place', 'Payment requests for work that isn’t finished', 'Materials invoiced but never delivered', 'Cracks and shortcuts hidden by the next stage'].map((t) => (
              <li key={t} data-reveal className="card flex items-center gap-3 p-4 font-medium">
                <AlertTriangle className="h-5 w-5 shrink-0 text-orange-500" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </Band>

      {/* ---------------------------------------------------------------- how it works */}
      <Band tone="white">
        <Kicker>How it works</Kicker>
        <H2>From your phone abroad to the site in Uyo</H2>
        <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} data-reveal className="relative rounded-2xl border border-line bg-white p-6">
              <span className="absolute -top-3 left-6 rounded-full bg-gold px-2.5 py-0.5 font-display text-xs font-extrabold text-navy">{i + 1}</span>
              <Icon className="h-7 w-7 text-navy" />
              <h3 className="mt-4 text-lg font-bold text-navy">{title}</h3>
              <p className="mt-2 text-[0.95rem] text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <Link data-reveal href="/how-it-works" className="mt-8 inline-block font-bold text-gold-600 hover:underline">
          The full inspection process
        </Link>
      </Band>

      {/* ---------------------------------------------------------------- evidence */}
      <Band>
        <div className="mx-auto max-w-2xl text-center">
          <Kicker>Evidence you can trust</Kicker>
          <H2>How a site photo becomes proof</H2>
          <p data-reveal className="mt-4 text-[1.05rem] text-muted">
            Nothing reaches your portal straight from the site. Our server records the time, checks the phone’s position
            against your site pin and fingerprints every file. Then the report is locked.
          </p>
        </div>
        <div data-reveal className="mt-12">
          <EvidenceFlow />
        </div>
      </Band>

      {/* ---------------------------------------------------------------- services */}
      <Band tone="white">
        <Kicker>Services</Kicker>
        <H2>Start with one visit. Add more when you need them.</H2>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => {
            const Icon = SERVICE_ICONS[s.key] ?? ClipboardCheck;
            return (
              <article key={s.key} data-reveal className={`card flex flex-col p-6 ${s.comingSoon ? 'opacity-80' : ''}`}>
                <Icon className="h-7 w-7 text-gold-600" />
                <h3 className="mt-4 text-lg font-bold text-navy">{s.name}</h3>
                <p className="mt-2 flex-1 text-[0.95rem] text-muted">{s.blurb}</p>
                <p className="mt-5 text-sm font-bold text-navy">
                  {s.comingSoon ? 'Coming soon' : s.price ? `From ${naira(s.price)}` : 'Quote after consultation'}
                </p>
              </article>
            );
          })}
        </div>
      </Band>

      {/* ---------------------------------------------------------------- portal */}
      <Band tone="navy">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <Kicker light>Your client portal</Kicker>
            <H2 light>Everything about your build, in one place</H2>
            <p data-reveal className="mt-4 text-[1.05rem] text-white/70">
              Sign in from anywhere to see what’s been done, what was found and what’s waiting for your decision.
            </p>
            <Ticks
              light
              items={[
                'Stage-by-stage schedule and progress',
                'Locked inspection reports with photo evidence',
                'Defects tracked until they’re fixed',
                'Approve or reject contractor payment requests with the facts in front of you',
                'Materials check: invoiced vs delivered vs used',
                'Expenses, invoices and documents in one record',
              ]}
            />
            <div data-reveal className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/signup" className="btn btn-gold px-6 py-3">Get started</Link>
              <Link href="/login" className="font-semibold text-white hover:text-gold">Sign in</Link>
            </div>
          </div>
          <div data-reveal className="rounded-2xl bg-white p-6 text-ink shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <p className="text-xs text-muted">Sample report, Ewet Housing, Uyo</p>
                <p className="font-display text-lg font-bold text-navy">DPC inspection</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">On track</span>
            </div>
            {[
              ['Damp-proof membrane laid and lapped', true],
              ['Foundation walls level at DPC height', true],
              ['Hardcore/backfill compacted', false],
              ['Materials on site match invoices', true],
            ].map(([label, ok]) => (
              <div key={String(label)} className="mt-2 flex justify-between gap-3 rounded-lg bg-ivory px-3 py-2 text-sm">
                <span>{label}</span>
                <b className={`text-xs ${ok ? 'text-emerald-600' : 'text-red-600'}`}>{ok ? 'PASS' : 'FAIL'}</b>
              </div>
            ))}
            <p className="mt-5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Live from site
            </p>
            <SiteFeed className="mt-2" />
            <p className="mt-4 flex items-center gap-2 text-xs text-muted">
              <Lock className="h-3.5 w-3.5" /> Locked on submission; fingerprint shown on every report
            </p>
          </div>
        </div>
      </Band>

      <Band>
        <CtaBand title="Building in Uyo? Let’s talk." text="A free consultation to understand your project and what an inspection would cover." />
      </Band>
    </>
  );
}
