'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ComponentType } from 'react';
import { CalendarCheck, ChevronDown, CircleHelp, House, LayoutDashboard, LogIn, MessageCircle, Route, UserPlus } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

// Only these, in this order (owner's choice). "Roadmap" is the stage-by-stage plan on How it works;
// "Consultation" jumps to the booking form on Contact. Sign up and Sign in sit at the bottom.
const LINKS: [href: string, label: string, icon: ComponentType<{ className?: string }>][] = [
  ['/', 'Home', House],
  ['/contact', 'Contact', MessageCircle],
  ['/faq', 'FAQ', CircleHelp],
  ['/how-it-works', 'Roadmap', Route],
  ['/contact#book', 'Consultation', CalendarCheck],
];

/** Site header: the logo and one "Get Started" button that opens a short menu (shadcn Dropdown Menu). */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-[70px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" aria-label="Plumbline home">
          <Logo />
        </Link>

        <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" className="btn btn-gold group px-5 py-2.5">
              Get Started
              <ChevronDown
                className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-[min(16rem,calc(100vw-2rem))]">
            <DropdownMenuGroup>
              {LINKS.map(([href, label, Icon]) => {
                const current = pathname === href;
                return (
                  <DropdownMenuItem key={href} asChild className={cn(current ? 'bg-gold-100 text-gold-700' : 'text-ink')}>
                    <Link href={href} aria-current={current ? 'page' : undefined}>
                      <Icon className={cn('h-4 w-4', current ? 'text-gold-700' : 'text-gold-600')} />
                      {label}
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>

            <DropdownMenuSeparator />
            {/* Signed-in visitors already have an account, so they get their dashboard here instead. */}
            {signedIn ? (
              <DropdownMenuItem asChild className="justify-center bg-gold text-navy data-[highlighted]:bg-gold-600 data-[highlighted]:text-white">
                <Link href="/app">
                  <LayoutDashboard className="h-4 w-4" /> My dashboard
                </Link>
              </DropdownMenuItem>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <DropdownMenuItem asChild className="justify-center bg-gold text-navy data-[highlighted]:bg-gold-600 data-[highlighted]:text-white">
                  <Link href="/signup">
                    <UserPlus className="h-4 w-4" /> Sign up
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="justify-center text-ink ring-1 ring-inset ring-line">
                  <Link href="/login">
                    <LogIn className="h-4 w-4" /> Sign in
                  </Link>
                </DropdownMenuItem>
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
