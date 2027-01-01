import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { site as brand } from '@/lib/site';
import { getContent } from '@/lib/content';

export async function SiteFooter() {
  const site = await getContent('site');
  const col = 'block py-1 text-[0.92rem] text-white/70 hover:text-gold';
  return (
    <footer className="bg-navy-950 pb-8 pt-14 text-white/70">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div data-reveal>
            <Logo light />
            <p className="mt-3 text-[0.92rem]">Independent construction inspections for property owners building in {site.city}.</p>
          </div>
          <div data-reveal>
            <h4 className="mb-3 font-display text-sm font-bold text-white">Company</h4>
            <Link className={col} href="/how-it-works">How it works</Link>
            <Link className={col} href="/services">Services</Link>
            <Link className={col} href="/diaspora">Living abroad?</Link>
            <Link className={col} href="/about">About</Link>
          </div>
          <div data-reveal>
            <h4 className="mb-3 font-display text-sm font-bold text-white">Help</h4>
            <Link className={col} href="/faq">FAQ</Link>
            <Link className={col} href="/contact">Contact</Link>
            <Link className={col} href="/privacy">Privacy notice</Link>
            <Link className={col} href="/login">Sign in</Link>
            <Link className={col} href="/signup">Get started</Link>
          </div>
          <div data-reveal>
            <h4 className="mb-3 font-display text-sm font-bold text-white">Get in touch</h4>
            <p className="text-[0.92rem] leading-7">
              {site.phone}
              <br />
              {site.email}
              <br />
              {site.city}
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-white/10 pt-5 text-[0.82rem]">
          <span>© {new Date().getFullYear()} Plumbline. {brand.tagline}</span>
          <span>
            <Link href="/privacy" className="hover:text-gold">Privacy</Link>
            <span className="mx-2 text-white/30">·</span>
            <Link href="/faq" className="hover:text-gold">FAQ</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
