# Page dependency trees

## /app/admin (Admin overview)
Entry: `src/app/app/admin/page.tsx` (server component; data from Supabase, mocked in dev)
Layout: `src/app/app/layout.tsx`
Dependencies:
- src/components/ui/primitives.tsx (Badge, Card, StatCard)
- src/components/charts/charts.tsx (RevenueChart, WeeklyBars)
- src/components/admin/action-list.tsx
- src/lib/format.ts, src/lib/content.ts, src/lib/permissions.ts, src/lib/admin/attention.ts, src/lib/consultations.ts (logic only)
- Shell: src/app/app/layout.tsx
  - src/components/portal/sidebar.tsx
    - src/components/ui/logo.tsx
  - src/components/admin/staff-header.tsx
    - src/components/admin/notifications-bell.tsx
  - src/components/portal/chat-menu.tsx
  - src/components/theme-toggle.tsx
  - src/components/dev-role-switcher.tsx
  - src/components/ui/profile-avatar.tsx
  - src/components/ui/flash.tsx

## /app (Client dashboard)
Entry: `src/app/app/page.tsx` → client/professional/staff redirect + dashboard components
Layout: `src/app/app/layout.tsx` (same shell as above)
Dependencies:
- src/components/ui/primitives.tsx
- src/components/charts/charts.tsx

## /app/work (Professional dashboard)
Entry: `src/app/app/work/page.tsx`
Layout: `src/app/app/layout.tsx`
Dependencies:
- src/components/ui/primitives.tsx
- src/components/ui/profile-avatar.tsx

## / (Marketing home)
Entry: `src/app/(marketing)/page.tsx`
Layout: `src/app/(marketing)/layout.tsx`
Dependencies:
- src/components/marketing/site-header.tsx
  - src/components/ui/logo.tsx
- src/components/marketing/blocks.tsx
- src/components/marketing/tilt-card.tsx
- src/components/motion-effects.tsx
- src/components/marketing/site-footer.tsx

## /contact
Entry: `src/app/(marketing)/contact/page.tsx`
Dependencies:
- src/components/marketing/lead-form.tsx
