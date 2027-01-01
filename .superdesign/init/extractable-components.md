# Extractable components

## Layout

## Sidebar
- Source: `src/components/portal/sidebar.tsx`
- Category: layout
- Description: 256px navy sidebar with Plumbline logo, grouped nav links (lucide icons), active item gold with inset gold bar, sign-out row.
- Extractable props: activeItem (string, default: "Overview")
- Hardcoded: Logo SVG (LogoMark from src/components/ui/logo.tsx, white stem + gold bob), group headings, labels, icons, colours.

## PortalHeader
- Source: `src/app/app/layout.tsx` (header element)
- Category: layout
- Description: Sticky 64px white header: staff search field, "View as" select, Chat button, theme toggle, bell with count, avatar + name + role.
- Extractable props: userName (string, default: "Ada Admin"), userRole (string, default: "Admin"), notificationCount (number, default: 3)
- Hardcoded: icons, search placeholder, layout.

## SiteHeader
- Source: `src/components/marketing/site-header.tsx`
- Category: layout
- Description: Public site top navigation with logo and "Book a consultation" button.
- Extractable props: activeItem (string)

## SiteFooter
- Source: `src/components/marketing/site-footer.tsx`
- Category: layout
- Description: Public site footer.

## Basic

## StatCard
- Source: `src/components/ui/primitives.tsx`
- Category: basic
- Description: KPI tile: label, big value, sub line, tinted icon chip.
- Extractable props: tone (string), label, value, sub

## Card
- Source: `src/components/ui/primitives.tsx`
- Category: basic
- Description: White bordered card with title row (icon + title + right action) and body.

## Badge
- Source: `src/components/ui/primitives.tsx`
- Category: basic
- Description: Status pill coloured by status (paid, sent, overdue, draft...).
