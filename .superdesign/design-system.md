# Plumbline design system

## Product
Plumbline is an independent construction-verification service for people building homes in Uyo, Akwa Ibom, Nigeria (many owners live abroad). Inspectors visit sites at each stage, upload evidence, and owners approve payments only after checks. Money is in Nigerian naira (₦), times are Lagos time.

Portal roles: client (owner), professional (engineer, architect, lawyer, inspector), staff (admin, operations, reviewer, finance). Staff work in the admin section: overview, needs-action inbox, projects, schedule, report review, defects, safety, professionals, consultations and leads, invoices, payouts, site wages, people and settings.

Admin overview job: in one glance, tell staff what needs doing today, how money and inspections are going, and where to click next.

## Voice
Plain, short, calm. Sentence case. No hype words. Numbers first.

## Colour
- Navy #142b3b: brand, sidebar background, headings, primary buttons. Hover #1f3b50.
- Gold #c4a46c: the only accent. Active nav item text and 3px inset bar, focus ring, bar fills. Gold-600 #a98a52 for text links. Gold-100 #f3ead9 tint.
- Ivory #f5f3ee: page background, progress-bar tracks, row hover.
- Ink #1e2a33 text; muted #6b7780 secondary; line #e6e2d9 borders.
- White cards. Status colours only from Tailwind emerald, orange, amber, blue, violet, red, slate at -50 background with -600/-700 text, used for icon chips and status badges.
- Dark mode exists (page #0e1821, cards #16222c, lines #263642) but designs here are light mode.

## Type
Inter for body and UI. Manrope (font-display) for headings and big numbers. Page title 24px bold navy. Card titles 14 to 16px semibold navy. Small labels 12px muted.

## Shape and depth
Cards: white, 1px #e6e2d9 border, 14px radius, no shadow. Buttons 10px radius, 14px semibold. Inputs 9px radius. Chips 8 to 12px radius. Bars fully rounded. No gradients, no glassmorphism, no drop shadows beyond a faint one on floating menus.

## Layout
Fixed 256px navy sidebar at left; sticky 64px white header with bottom border; content max-width 1280px, 32px side padding, 24px between sections. Stat cards in a 4-column grid with 16px gap; cards in 2 or 3 columns with 24px gap.

## Components
- StatCard: label (muted 12px), value (Manrope 24px bold navy), sub line, small tinted icon chip top right; whole card is a link.
- Card: title row with lucide icon + title at left, a small gold-600 "See all" link at right; body padding 20px or flush lists with dividers.
- Badge: small rounded pill tinted by status.
- Table: 13.6px text, muted 12px headers, light row dividers.
- Icons: lucide-react, 16 to 18px, stroke 2.

## Motion
Quick colour transitions (150ms). Respect reduced motion.
