# Routes (Next.js App Router, file-based)

Route groups: `(marketing)` public site, `(auth)` sign-in/up, `app/` signed-in portal (client, professional, staff/admin share one shell; the sidebar changes by role).

Key pages:
- `/app/admin` Admin overview: greeting + actions, KPI stat cards, Needs action list, website consultations, revenue chart + weekly pulse, sales funnel, fees by service, quick actions, upcoming inspections, recent activity, recent invoices table.
- `/app` Client dashboard. `/app/work` Professional (engineer/architect/lawyer/inspector) dashboard. `/` Marketing home.

| URL | File | Layout |
|---|---|---|
| `/login` | `src/app/(auth)/login/page.tsx` | src/app/layout.tsx |
| `/signup/[role]/finish` | `src/app/(auth)/signup/[role]/finish/page.tsx` | src/app/layout.tsx |
| `/signup/[role]` | `src/app/(auth)/signup/[role]/page.tsx` | src/app/layout.tsx |
| `/signup` | `src/app/(auth)/signup/page.tsx` | src/app/layout.tsx |
| `/verify-identity` | `src/app/(auth)/verify-identity/page.tsx` | src/app/layout.tsx |
| `/about` | `src/app/(marketing)/about/page.tsx` | src/app/(marketing)/layout.tsx |
| `/contact` | `src/app/(marketing)/contact/page.tsx` | src/app/(marketing)/layout.tsx |
| `/diaspora` | `src/app/(marketing)/diaspora/page.tsx` | src/app/(marketing)/layout.tsx |
| `/faq` | `src/app/(marketing)/faq/page.tsx` | src/app/(marketing)/layout.tsx |
| `/how-it-works` | `src/app/(marketing)/how-it-works/page.tsx` | src/app/(marketing)/layout.tsx |
| `/` | `src/app/(marketing)/page.tsx` | src/app/(marketing)/layout.tsx |
| `/privacy` | `src/app/(marketing)/privacy/page.tsx` | src/app/(marketing)/layout.tsx |
| `/services` | `src/app/(marketing)/services/page.tsx` | src/app/(marketing)/layout.tsx |
| `/app/admin/activity` | `src/app/app/admin/activity/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/checklists` | `src/app/app/admin/checklists/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/complaints/[id]` | `src/app/app/admin/complaints/[id]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/complaints` | `src/app/app/admin/complaints/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/content` | `src/app/app/admin/content/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/decisions` | `src/app/app/admin/decisions/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/defects` | `src/app/app/admin/defects/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/equipment` | `src/app/app/admin/equipment/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/evidence` | `src/app/app/admin/evidence/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/identity` | `src/app/app/admin/identity/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/inbox` | `src/app/app/admin/inbox/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/independence` | `src/app/app/admin/independence/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/inventory` | `src/app/app/admin/inventory/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/invoices` | `src/app/app/admin/invoices/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/leads` | `src/app/app/admin/leads/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/map` | `src/app/app/admin/map/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/messages` | `src/app/app/admin/messages/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin` | `src/app/app/admin/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/partners` | `src/app/app/admin/partners/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/payouts` | `src/app/app/admin/payouts/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/people/[id]` | `src/app/app/admin/people/[id]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/people/[id]/view` | `src/app/app/admin/people/[id]/view/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/people` | `src/app/app/admin/people/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/projects/[id]` | `src/app/app/admin/projects/[id]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/projects/new` | `src/app/app/admin/projects/new/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/projects` | `src/app/app/admin/projects/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/reminders` | `src/app/app/admin/reminders/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/requests` | `src/app/app/admin/requests/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/review` | `src/app/app/admin/review/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/safety` | `src/app/app/admin/safety/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/schedule` | `src/app/app/admin/schedule/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/scorecards` | `src/app/app/admin/scorecards/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/search` | `src/app/app/admin/search/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/security` | `src/app/app/admin/security/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/spot-checks` | `src/app/app/admin/spot-checks/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/summary` | `src/app/app/admin/summary/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/system` | `src/app/app/admin/system/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/templates` | `src/app/app/admin/templates/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/admin/wages` | `src/app/app/admin/wages/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/application` | `src/app/app/application/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app` | `src/app/app/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/payments/return` | `src/app/app/payments/return/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/payments/test-checkout` | `src/app/app/payments/test-checkout/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/professionals` | `src/app/app/professionals/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/approvals` | `src/app/app/projects/[id]/approvals/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/documents` | `src/app/app/projects/[id]/documents/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/drawings` | `src/app/app/projects/[id]/drawings/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/expenses` | `src/app/app/projects/[id]/expenses/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/inspections/[reportId]` | `src/app/app/projects/[id]/inspections/[reportId]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/inspections` | `src/app/app/projects/[id]/inspections/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/invoices` | `src/app/app/projects/[id]/invoices/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/legal` | `src/app/app/projects/[id]/legal/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/live` | `src/app/app/projects/[id]/live/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/materials` | `src/app/app/projects/[id]/materials/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/messages` | `src/app/app/projects/[id]/messages/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]` | `src/app/app/projects/[id]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/photos` | `src/app/app/projects/[id]/photos/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/safety` | `src/app/app/projects/[id]/safety/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/team` | `src/app/app/projects/[id]/team/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects/[id]/updates` | `src/app/app/projects/[id]/updates/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/projects` | `src/app/app/projects/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/visits/[id]` | `src/app/app/visits/[id]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/visits` | `src/app/app/visits/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/work/[projectId]` | `src/app/app/work/[projectId]/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/work/[projectId]/wages` | `src/app/app/work/[projectId]/wages/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/work/earnings` | `src/app/app/work/earnings/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/work/listing` | `src/app/app/work/listing/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/work` | `src/app/app/work/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/app/work/profile` | `src/app/app/work/profile/page.tsx` | src/app/app/layout.tsx (portal shell) |
| `/suspended` | `src/app/suspended/page.tsx` | src/app/layout.tsx |
| `/two-step` | `src/app/two-step/page.tsx` | src/app/layout.tsx |
