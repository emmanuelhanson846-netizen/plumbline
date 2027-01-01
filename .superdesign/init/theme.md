# Theme

## Part 1: Token summary

Colours (light, from `@theme` in src/app/globals.css):
- navy #142b3b (primary brand, sidebar bg, headings, primary button); navy-950 #0b1a24, navy-900 #0f2230, navy-700 #1f3b50 (primary hover), navy-500 #3b5a70
- gold #c4a46c (accent, active nav, focus ring); gold-600 #a98a52 (links like "See all"); gold-700 #7d6435; gold-100 #f3ead9 (tint)
- ivory #f5f3ee (page background, bar tracks, row hover)
- ink #1e2a33 (body text); muted #6b7780 (secondary text); line #e6e2d9 (borders, dividers); forest #34443d
- cards are white #fff, 1px line border, radius 0.9rem, no shadow
- status tints: Tailwind emerald/orange/amber/blue/violet/red/slate -50 backgrounds with -600/-700 text (badges, stat-card icon chips)

Dark mode (`html.dark`): ivory→#0e1821 page, ink→#e6edf2, muted→#94a3ad, line→#263642, card #16222c, text-navy→#e8eef3, btn-primary #2c536f, chart main #6f9cbb, chart grid #263642.

Type: sans = Inter (var --font-inter); display (h1-h4, big numbers, `font-display`) = Manrope; headings letter-spacing -0.01em. Page title text-2xl bold navy; card title text-sm/base semibold navy; labels text-xs muted.

Radius: btn 0.6rem, input 0.55rem, card 0.9rem, chips rounded-lg/xl, bars rounded-full.
Buttons: `.btn` padding .55rem 1rem, 0.875rem/600; `.btn-sm` .35rem .7rem 0.8rem. primary navy/white; outline white + line border; gold gold/navy.
Table: 0.85rem, th 0.75rem muted 600, cells .7rem .9rem, row line #f0ede6.
Layout: sidebar 16rem fixed navy; header h-16 white/90 blur with bottom line; main max-w-7xl, px-8 py-6; section gap space-y-6; grids gap-4 (stat cards) / gap-6 (cards).
Breakpoints: Tailwind defaults (sm 640, lg 1024, xl 1280). Focus: 2px gold outline.

## Part 2: Raw source

There is no tailwind.config file (Tailwind 4 reads `@theme` from CSS).

## `src/app/globals.css`
Full global stylesheet.

```css
@import "tailwindcss";

/* Enable class-based dark mode so `dark:` utilities also work if needed later. */
@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --color-navy: #142b3b;
  --color-navy-950: #0b1a24;
  --color-navy-900: #0f2230;
  --color-navy-700: #1f3b50;
  --color-navy-500: #3b5a70;
  --color-gold: #c4a46c;
  --color-gold-600: #a98a52;
  --color-gold-100: #f3ead9;
  --color-gold-700: #7d6435;
  --color-ivory: #f5f3ee;
  --color-forest: #34443d;
  --color-ink: #1e2a33;
  --color-muted: #6b7780;
  --color-line: #e6e2d9;

  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-display: var(--font-manrope), var(--font-inter), ui-sans-serif, system-ui, sans-serif;
}

@layer base {
  h1, h2, h3, h4 {
    font-family: var(--font-display);
    letter-spacing: -0.01em;
  }
  :focus-visible {
    outline: 2px solid var(--color-gold);
    outline-offset: 2px;
  }
}

@layer components {
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border-radius: 0.6rem;
    padding: 0.55rem 1rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.25rem;
    transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-primary { background: var(--color-navy); color: #fff; }
  .btn-primary:hover:not(:disabled) { background: var(--color-navy-700); }
  .btn-gold { background: var(--color-gold); color: var(--color-navy); }
  .btn-gold:hover:not(:disabled) { background: var(--color-gold-600); color: #fff; }
  .btn-outline { border: 1px solid var(--color-line); background: #fff; color: var(--color-ink); }
  .btn-outline:hover:not(:disabled) { border-color: var(--color-navy-500); }
  .btn-ghost-light { border: 1px solid rgba(255,255,255,.55); color: #fff; }
  .btn-ghost-light:hover { background: rgba(255,255,255,.08); }
  .btn-danger { background: #fff; border: 1px solid #f3c2c0; color: #b42318; }
  .btn-danger:hover:not(:disabled) { background: #fef3f2; }
  .btn-sm { padding: 0.35rem 0.7rem; font-size: 0.8rem; }

  .field-label { display: block; font-size: 0.78rem; font-weight: 600; color: var(--color-ink); margin-bottom: 0.3rem; }
  .input {
    width: 100%;
    border-radius: 0.55rem;
    border: 1px solid var(--color-line);
    background: #fff;
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
    color: var(--color-ink);
  }
  .input:focus { outline: 2px solid var(--color-gold); outline-offset: 0; border-color: transparent; }
  textarea.input { min-height: 5.5rem; }

  .card { background: #fff; border: 1px solid var(--color-line); border-radius: 0.9rem; }

  /* ---- magnetic buttons (see components/motion-effects.tsx) */
  .btn { transition: transform .35s cubic-bezier(.2,.8,.2,1), background-color .15s, color .15s, border-color .15s, box-shadow .25s, opacity .15s; }
  .btn.mag { transition: transform .12s ease-out, background-color .15s, color .15s, border-color .15s, box-shadow .25s; box-shadow: 0 8px 20px rgba(20,43,59,.18); }

  /* ---- scroll reveal: only hidden once the head script has confirmed motion is welcome */
  .motion [data-reveal]:not(.shown) { opacity: 0; transform: translateY(28px); animation: reveal-failsafe 0s 4s forwards; }
  .motion [data-reveal] { transition: opacity .75s cubic-bezier(.2,.7,.2,1) var(--rd, 0ms), transform .75s cubic-bezier(.2,.7,.2,1) var(--rd, 0ms); }

  /* ---- tilt card (see components/marketing/tilt-card.tsx) */
  .tilt-wrap { perspective: 800px; animation: tilt-float 6s ease-in-out infinite; }
  .tilt-card {
    position: relative;
    transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) scale(var(--rs, 1));
    transform-style: preserve-3d;
    transition: transform .5s cubic-bezier(.2,.8,.2,1);
    will-change: transform;
  }
  .tilt-card.tilting { transition: transform .08s linear; }
  .tilt-card > * { transform: translateZ(22px); }
  .tilt-card::after {
    content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    background: radial-gradient(circle at var(--gx, 50%) var(--gy, 0%), rgba(255,255,255,.75), rgba(255,255,255,0) 60%);
    opacity: var(--go, 0); transition: opacity .3s; mix-blend-mode: overlay;
  }
}

/* Sign-up: role cards lift on hover; the form slides in after a role is chosen. */
.role-card { transition: transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s, border-color .15s; }
.role-card:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(20,43,59,.12); }
.auth-enter { animation: auth-enter .5s cubic-bezier(.2,.7,.2,1) both; }
@keyframes auth-enter { from { opacity: 0; transform: translateX(28px); } }

/* If the page script never runs, revealed content still appears after 4 seconds. */
@keyframes reveal-failsafe { to { opacity: 1; transform: none; } }
@keyframes fadeIn { from { opacity: 0; transform: translateY(-6px) scale(.98); } }
@keyframes tilt-float { 50% { transform: translateY(-7px); } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .btn.mag { transform: none !important; }
}

@layer components {
  .table { width: 100%; font-size: 0.85rem; }
  .table th { text-align: left; font-weight: 600; color: var(--color-muted); font-size: 0.75rem; padding: 0.6rem 0.9rem; border-bottom: 1px solid var(--color-line); white-space: nowrap; }
  .table td { padding: 0.7rem 0.9rem; border-bottom: 1px solid var(--row-line, #f0ede6); vertical-align: middle; }
  .table tr:last-child td { border-bottom: 0; }
}

/* Grid items may shrink below their content, so long text can't push a page wider than a phone. */
@layer base { .grid > * { min-width: 0; } }

/* ============================================================
   DARK MODE
   Driven by a `dark` class on <html> (set by the no-flash script
   in layout.tsx and toggled by components/theme-toggle.tsx).
   Brand navy + gold are kept as accents; the neutral surfaces,
   text and accent tints flip to a dark palette.
   ============================================================ */
html.dark {
  color-scheme: dark;
  --row-line: #22313c;
  --chart-grid: #263642;
  --chart-main: #6f9cbb;  /* navy can't be seen on dark cards */
  --chart-hover: #1f2e3a;
  /* neutral design tokens (utilities read these via var()) */
  --color-ivory: #0e1821; /* page background (body uses bg-ivory) */
  --color-ink: #e6edf2;   /* base + text-ink */
  --color-muted: #94a3ad; /* text-muted */
  --color-line: #263642;  /* border-line, dividers */
}

/* smooth the flip (not the first paint) */
html.dark body,
html.dark .card,
html.dark .input { transition: background-color .18s ease, border-color .18s ease, color .18s ease; }

/* --- surfaces that were hard-coded white --- */
.dark .card { background: #16222c; }
.dark .input,
.dark textarea.input,
.dark select.input { background: #16222c; color: var(--color-ink); border-color: var(--color-line); }
.dark .input::placeholder { color: #6b7a84; }
.dark .btn-outline { background: #16222c; color: var(--color-ink); border-color: var(--color-line); }
.dark .btn-outline:hover:not(:disabled) { border-color: var(--color-gold); }
.dark .btn-danger { background: #2a1416; border-color: #5b2b2b; color: #fca5a5; }
.dark .btn-danger:hover:not(:disabled) { background: #371a1d; }

/* bg-white and its opacity variants used for page chrome/headers */
.dark .bg-white,
.dark .bg-white\/95,
.dark .bg-white\/90,
.dark .bg-white\/60 { background-color: #16222c !important; }

/* cream accent panels (dashboard "Needs your decision", marketing bands) */
.dark .bg-\[\#FFFBF3\],
.dark .bg-\[\#FBFAF7\],
.dark .bg-\[\#EAE6DC\],
.dark .bg-\[\#f2f2f2\] { background-color: #1a2832 !important; }
.dark .border-\[\#E8D5AE\],
.dark .border-\[\#EFE3C8\],
.dark .border-\[\#f0ede6\] { border-color: var(--color-line) !important; }
.dark .divide-\[\#EFE3C8\] > :not([hidden]) ~ :not([hidden]) { border-color: var(--color-line) !important; }

/* navy headings/labels → light so they read on dark surfaces … */
.dark .text-navy { color: #e8eef3; }
/* … but keep navy text dark where it sits on a light gold chip */
.dark .bg-gold.text-navy { color: #142b3b; }

/* --- accent / status tints (badges, stat cards, inline alerts) --- */
.dark .bg-emerald-50 { background-color: rgba(16, 185, 129, .14) !important; }
.dark .bg-orange-50  { background-color: rgba(249, 146, 60, .15) !important; }
.dark .bg-amber-50   { background-color: rgba(245, 158, 11, .15) !important; }
.dark .bg-blue-50    { background-color: rgba(59, 130, 246, .15) !important; }
.dark .bg-violet-50  { background-color: rgba(139, 92, 246, .16) !important; }
.dark .bg-red-50     { background-color: rgba(248, 113, 113, .15) !important; }
.dark .bg-slate-100  { background-color: rgba(148, 163, 184, .16) !important; }
.dark .bg-gold-100   { background-color: rgba(196, 164, 108, .16) !important; }

.dark .text-emerald-700, .dark .text-emerald-600 { color: #6ee7b7 !important; }
.dark .text-orange-700,  .dark .text-orange-600  { color: #fdba74 !important; }
.dark .text-amber-800,   .dark .text-amber-700   { color: #fcd34d !important; }
.dark .text-blue-700,    .dark .text-blue-600    { color: #93c5fd !important; }
.dark .text-violet-700,  .dark .text-violet-600  { color: #c4b5fd !important; }
.dark .text-red-700,     .dark .text-red-600     { color: #fca5a5 !important; }
.dark .text-slate-600                            { color: #cbd5e1 !important; }
.dark .text-gold-600                             { color: #d8b878 !important; }
.dark .text-gold-700                             { color: #e3c288 !important; }

.dark .ring-emerald-200 { --tw-ring-color: rgba(16, 185, 129, .32) !important; }
.dark .ring-orange-200  { --tw-ring-color: rgba(249, 146, 60, .32) !important; }
.dark .ring-amber-200   { --tw-ring-color: rgba(245, 158, 11, .32) !important; }
.dark .ring-blue-200    { --tw-ring-color: rgba(59, 130, 246, .32) !important; }
.dark .ring-violet-200  { --tw-ring-color: rgba(139, 92, 246, .32) !important; }
.dark .ring-red-200     { --tw-ring-color: rgba(248, 113, 113, .32) !important; }
.dark .ring-slate-200   { --tw-ring-color: rgba(148, 163, 184, .28) !important; }

.dark .btn-primary { background: #2c536f; }
.dark .btn-primary:hover:not(:disabled) { background: #38678a; }
.dark .rounded-full > .bg-navy { background-color: #6f9cbb; } /* progress bars */

/* keep card shadows visible on dark */
.dark .shadow-sm { --tw-shadow-color: rgba(0, 0, 0, .5); }

/* Printing: plain white pages without the menus, buttons or forms. */
@media print {
  .no-print, .btn, form { display: none !important; }
  body, .card { background: #fff !important; color: #000 !important; }
  .card { border-color: #bbb !important; break-inside: avoid; box-shadow: none !important; }
  .table td, .table th { color: #000 !important; }
  .overflow-x-auto { overflow: visible !important; }
}
```

