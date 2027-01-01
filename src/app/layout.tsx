import type { Metadata } from 'next';
import { Inter, Manrope } from 'next/font/google';
import { MotionEffects } from '@/components/motion-effects';
import { PageTransition } from '@/components/page-transition';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' });

export const metadata: Metadata = {
  title: { default: 'Plumbline — Build from anywhere. See it true.', template: '%s · Plumbline' },
  description:
    'Independent, verified construction inspections in Uyo, Akwa Ibom. Dated, locked photo reports at every stage of your build — wherever you are.',
  icons: { icon: '/icon.svg' },
};

// Runs before first paint: turns on reveal animations only when JavaScript works and the
// visitor hasn't asked for reduced motion, so content is never hidden without a way back.
const motionScript = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion')}catch(e){}`;

// Runs before first paint: applies the saved theme (or the system preference) so there is
// no light flash before the dark theme loads.
const themeScript = `try{var t=localStorage.getItem('plumbline-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
      </head>
      <body className="bg-ivory font-sans text-ink antialiased">
        {children}
        <MotionEffects />
        <PageTransition />
      </body>
    </html>
  );
}
