# Plumbline

Independent construction verification for property owners building in Nigeria — starting in Uyo, Akwa Ibom.
Customers see their project schedule, locked inspection reports with photo evidence, approvals, invoices,
expenses, materials checks, safety issues and documents. Inspectors capture evidence on site. Staff run
operations and see sales analytics.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Recharts

---

## 1. What's inside

| Area | Who | Where |
|---|---|---|
| Website: home (your house photo, tilt card, Get started), How it works, Services, Living abroad, About, FAQ, Contact (consultation form saves leads) | Public | `/`, `/how-it-works`, `/services`, `/diaspora`, `/about`, `/faq`, `/contact` |
| Get started: choose client, inspector, lawyer or architect, then the matching form, with email or Google | Anyone | `/signup`, `/signup/[role]`, `/login` |
| Finish a professional application after Google sign-up | Applicants | `/signup/[role]/finish` |
| Confirm your identity: virtual NIN or photo ID + live selfie, through Dojah | Everyone except staff | `/verify-identity` |
| Review ID checks that need a person | Staff | `/app/admin/identity` |
| Client dashboard: decisions first, live site photos and map, money, defects, team, schedule | Owners | `/app/projects/[id]` |
| Live site and map, drawings (approve or request changes), messages with files, payments (Paystack), expenses charts, legal | Owners | `/app/projects/[id]/live`, `/drawings`, `/messages`, `/invoices`, `/expenses`, `/legal` |
| Find professionals with prices and availability; request one | Owners | `/app/professionals` |
| My work: projects, chat with the owner, share drawings, update legal matters; My listing | Professionals | `/app/work`, `/app/work/listing` |
| Confirm professional requests (with independence check) | Staff | `/app/admin/requests` |
| Application status for professionals who signed up (checks, decision, contact) | Applicants | `/app/application` |
| Client portal: schedule (Gantt), progress, next inspection, latest report, activity | Customer | `/app/projects/[id]` |
| Inspections list and locked report view (checklist, defects, evidence, fingerprint, addenda) | Customer, inspector, staff | `/app/projects/[id]/inspections` |
| Photos & videos (verified vs supporting), updates, approvals, invoices, expenses, materials, safety, documents, team | Customer / staff | project tabs |
| Inspector dashboard and on-site capture (declaration → checklist → camera + GPS → defects → submit & lock) | Inspector | `/app/visits` |
| Overview with revenue analytics, sales funnel, fees by service, weekly inspection pulse, pipeline KPIs, quick actions | Staff | `/app/admin` |
| Leads & pipeline, review queue, new project, invoices, materials, equipment, safety, partner verification | Staff | `/app/admin/*` |

### Motion on the website

- **Magnetic buttons**: every `.btn` leans toward the mouse (`src/components/motion-effects.tsx`).
- **Tilt card**: the report card over the hero photo tilts in 3D with a light glare (`src/components/marketing/tilt-card.tsx`).
- **Scroll reveal**: anything marked `data-reveal` fades up as it scrolls into view.
- All three switch off on touch screens (magnetic and tilt) and for visitors who ask for reduced motion. If JavaScript fails, revealed content still appears after 4 seconds.
- Photos live in `public/images/backgrounds/` (generated for Plumbline, so there are no rights issues):
  - `house-dusk.jpg`: home hero (`src/app/(marketing)/page.tsx`).
  - `site-under-construction.jpg`: sign-in and sign-up (`src/app/(auth)/auth-shell.tsx`).
  - `blueprints-plumb-bob.jpg`: the default behind every inner page header (`PageHead` in `src/components/marketing/blocks.tsx`). A page can pass `photo={...}` and `photoPosition`, or `photo={null}` for the plain navy header.
  - `uyo-estate-aerial.jpg`: the "Living abroad" header.
  - `inspector-on-site.jpg`: spare, not used yet.

  To change one, replace the file and keep the name, or update the import. The old `hero-house.jpg` and `hero-bg-house.jpg` are no longer used.

### UI library pieces (shadcn/ui and Magic UI)

Copied into `src/components/ui/` and styled with the navy and gold tokens; `components.json` lets the shadcn CLI add more.

| Piece | Library | Where it shows |
|---|---|---|
| Border Beam, Number Ticker | Magic UI | Gold light around the hero report card; its numbers count up |
| Marquee | Magic UI | Strip of the stages we inspect under the home hero (`marketing/stages-strip.tsx`) |
| Animated Beam | Magic UI | "How a site photo becomes proof" diagram on the home page (`marketing/evidence-flow.tsx`) |
| Animated List | Magic UI | "Live from site" feed in the home page portal preview (`marketing/site-feed.tsx`) |
| Grid Pattern | Magic UI | Blueprint grid behind every inner page header and the closing call to action |
| Accordion | shadcn/ui | FAQ answers; the page also carries FAQ structured data for search engines |
| Dotted Map | Magic UI | London, Toronto and Houston linked to Uyo on "Living abroad" (`marketing/diaspora-map.tsx`) |

- Numbers and list items are in the page HTML at their final values; they only rewind and animate when motion is welcome.
- The map's dots are made once by `node scripts/make-dotted-map.mjs` into `marketing/world-dots.ts` (sampling the map takes seconds,
  too slow for every page view). Run it again only to change the region or the cities.

### Sign-in animations (from the mobile app's "Flow 1")

The website's sign-in uses the Expo app's (`Desktop/plumbline code`) two logo animations, its own Lottie files in
`src/components/ui/lottie/` played by `lottie-web` (`src/components/ui/lottie-logo.tsx`). The sign-in page keeps the
website's own design; only the animations come from the app.

1. **Opening** (`/login`): the plumb bob drops, settles and becomes the logo (`plumb-drop.json`, `login/open-splash.tsx`).
   It plays once per browser session, a click skips it, and visitors who prefer reduced motion never see it.
2. **After signing in**: `/welcome?back=1` fills the logo (`logo-fill.json`) with "Welcome back, {first name}", then opens
   the dashboard. New accounts get "Account created" on the same screen. Google sign-ins go through it too.

3. **Moving between pages** (`src/components/page-transition.tsx`, in the root layout): clicking a link to another page of the
   public website plays the same plumb-bob opening over the screen while the page loads (about 3 seconds; a click skips it).
   Not inside the portal (`/app`), not for jumps within a page, outside links or new tabs, and not with reduced motion.

If the app's animations change, copy the new JSON files over the two in `src/components/ui/lottie/`.

### Who can sign up

- **Clients** get the client portal straight away.
- **Inspectors, lawyers and architects** get an account plus a *pending* entry on **Partners** (`/app/admin/partners`, marked "Applied online"). They only see their application page until checked.
- When an **admin** marks an online inspector *verified*, that person gets the inspector app automatically; marking them rejected or expired takes it away. Lawyers and architects stay on their application page, which shows them as verified.
- The database decides all of this (migration `0004_signup_roles.sql`), so nothing a visitor sends at sign-up can give them a role or a verified status. Tested in `supabase/tests/20_signup_roles.sql`.

### How evidence is protected

1. The inspector must sign a **no-conflict declaration** before adding anything.
2. Photos are taken through the app. The browser uploads to a **one-time signed URL**; then the **server**
   downloads the file, computes its **SHA-256 fingerprint**, records **server time** and compares the phone's
   **GPS** with the site pin (flags anything more than `GEOFENCE_METERS` away). Clients cannot write evidence
   records at all — there is no insert policy on `media`.
3. `submit_report()` fingerprints the whole report (checklist, summary, rating, every file hash, every defect)
   and **locks** it. Database triggers refuse any later edit, new defect, new evidence or deletion.
   Corrections go in **addenda**, which are themselves write-once.
4. Customers only see a report after operations **releases** it.
5. Inspectors never see title or contract documents, and only see projects they are assigned to.

### Roles

`customer` (default for everyone who signs up) · `inspector` · `ops` · `admin`. Only an admin — or you, in the
Supabase SQL editor — can change a role. Enforced in the database, not just the UI.

---

## 2. Set up (about 20 minutes)

### a. Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor** → run these files **in order**, one at a time:
   `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_storage.sql`, `0004_signup_roles.sql`, `0005_google_signup.sql`, `0006_identity_checks.sql`, `0007_client_portal.sql`.
3. **Authentication → URL Configuration:** set *Site URL* to your address (e.g. `http://localhost:3000`) and add
   `http://localhost:3000/auth/callback**` (and later your live domain + `/auth/callback**`) to *Redirect URLs*.
   Keep the two stars at the end: Google sign-in returns with `?next=…` on the address.
4. **Project Settings → API:** copy the URL, the `anon` key and the `service_role` key.

### a2. Google sign-in (about 10 minutes, optional)
The "Sign up with Google" and "Sign in with Google" buttons need this once. Until it's done, they show an error and email sign-up keeps working.
1. In **Supabase → Authentication → Sign In / Providers → Google**, copy the *Callback URL* it shows
   (it looks like `https://<your-project>.supabase.co/auth/v1/callback`).
2. In [Google Cloud Console](https://console.cloud.google.com) create a project, then **APIs & Services → OAuth consent screen**:
   app name *Plumbline*, your support email, and the scopes `email`, `profile`, `openid`.
3. **Credentials → Create credentials → OAuth client ID → Web application.** Under *Authorised redirect URIs* paste the
   Supabase callback URL from step 1. Copy the *Client ID* and *Client secret*.
4. Back in Supabase, turn Google on and paste the Client ID and secret. Save.
5. While Google's consent screen is in *Testing*, only test users you add can sign in. Click *Publish app* before launch.

How it behaves: clients who use Google go straight to their portal. Inspectors, lawyers and architects who use Google
come back to a short **Finish your application** page (`/signup/[role]/finish`) for their registration details, because
Google can't provide those. Name and profile photo come from the Google account.

### a3. ID checks with Dojah (KYC)
Every account except staff confirms who they are once, right after sign-up, at `/verify-identity`:
**virtual NIN + live selfie** (checked against the NIMC record), or **photo ID + live selfie** for people without a NIN.
The portal stays closed until they pass.

1. Sign up at [dojah.io](https://dojah.io), create an app, and copy the *App ID* and *Secret key* (sandbox first).
2. In `.env.local` set `KYC_MODE=sandbox`, `DOJAH_APP_ID` and `DOJAH_SECRET_KEY`. Dojah's sandbox vNIN is `AB012345678910YZ`.
3. When you're ready for real people, switch to your live keys and `KYC_MODE=live`. Each check is billed by Dojah, so
   the app allows 5 failed attempts per person per day.
4. Without keys, local development runs in **test mode**: every check passes and a purple notice says so. Test mode
   is refused in production, so a live site without keys shows "ID checks are not set up yet" instead of letting people through.

How a result is decided (`src/lib/kyc/decide.ts`):
- **Verified:** live person, face match 80%+ (vNIN) or 90%+ (photo ID, which isn't checked against a government record), and the name matches the account.
- **Needs review:** close face match, or the name on the record differs (married names, initials). Staff settle these on **ID checks** (`/app/admin/identity`).
- **Failed:** not a live person, poor match, or the vNIN wasn't found or has expired (they last 72 hours). The person can try again.

What's kept: the result, match scores, the name on the NIN record and the time of consent. Not kept: the virtual NIN
(NIMC forbids storing it), the selfie or the ID photo. Mention the ID check and Dojah in your privacy policy, as the
Nigeria Data Protection Act 2023 expects.

### a4. Client portal: payments, live photos, maps, chat
**Paystack (Plumbline's own invoices only).** Clients pay Plumbline fees online; building money still goes straight
from the owner to the contractor and is only recorded.
1. Create a Paystack account and copy your **test** secret key (`sk_test_…`) into `PAYSTACK_SECRET_KEY`, with `PAYSTACK_MODE=test`.
2. In Paystack, set the webhook address to `https://YOUR-DOMAIN/api/payments/webhook` and copy the webhook signing
   secret (`whsec_…`) into `PAYSTACK_WEBHOOK_SECRET`. The app also accepts Paystack's older `X-Paystack-Signature`
   while your account still sends it.
3. An invoice is only marked paid after the app asks Paystack's verify endpoint and the amount matches exactly, so a
   forged or replayed webhook can't mark anything paid.
4. Without keys, local development uses **offline mode**: a labelled stand-in checkout at `/app/payments/test-checkout`.
   Offline mode is refused in production.

**Live photos and chat** use Supabase Realtime. Migration 0007 adds `messages` and `media` to the `supabase_realtime`
publication; check under Database → Replication that both are listed. Row-level security still decides who receives what.
Clients see an inspector's photos as they arrive, marked "not yet reviewed"; the report itself stays hidden until operations release it.

**Maps** use Leaflet with OpenStreetMap tiles (`npm install` adds `leaflet`). That's fine while you're small; OpenStreetMap
asks heavy users to use a tile provider, so switch the tile address in `src/components/portal/site-map.tsx` to one such as
MapTiler or Stadia (free tiers) before you have lots of daily users. Set each project's latitude and longitude so photos can
be checked against the 250 m zone (`GEOFENCE_METERS`).

**Professionals** set their price, services and working days at **My listing** (`/app/work/listing`). Only verified
professionals with a price appear in **Find professionals**. A client's request goes to staff at **Requests**
(`/app/admin/requests`); confirming an inspector or engineer requires ticking their no-link-to-contractor declaration.
Confirming adds them to the project team, opens a conversation with the owner, and for lawyers opens a legal matter.

### b. The app
```bash
cp .env.example .env.local      # then paste your keys into .env.local
npm install
npm run dev                     # open http://localhost:3000
```

### c. Make yourself an admin
Sign up on the site, then in the Supabase SQL editor:
```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

### d. Add inspectors and staff
They sign up on the website like everyone else; then an admin sets their role:
```sql
update public.profiles set role = 'inspector' where email = 'inspector@example.com';
update public.profiles set role = 'ops'       where email = 'colleague@example.com';
```
Record their verification (registration body and number, references, trial inspection) under **Partners**.

### e. Optional: demo data
On a **separate test Supabase project** (never your live one):
```bash
npm run seed:demo
```
It creates demo logins (password `Plumbline-demo-2026`): `admin@demo.plumbline.ng`, `ops@…`,
`inspector@…`, `owner@…` — so every screen has data.

---

## 3. Deploy

1. Push this folder to a **private** GitHub repository (`.env.local` is ignored — never commit keys).
2. Import it on [vercel.com](https://vercel.com) and add the same environment variables
   (set `NEXT_PUBLIC_SITE_URL` to your live domain).
3. Add the live `/auth/callback` URL in Supabase (step 2a.3).

---

## 4. Before real customers use it

- [ ] Replace the placeholder phone, WhatsApp and email in `src/lib/site.ts`.
- [ ] Review the stage checklists in `src/lib/checklists.ts` with your registered inspectors.
- [ ] Set real prices in `src/lib/site.ts` (or leave "Quote after consultation").
- [ ] Have someone independent review the security rules (`supabase/migrations/0002_rls.sql`) and the upload routes
      (`src/app/api/uploads/*`). The tests in `supabase/tests/` are a starting point.
- [ ] Publish a privacy notice that meets the Nigeria Data Protection Act, and terms drafted by a lawyer.
- [ ] Turn on Supabase backups (paid plans) or schedule your own.
- [ ] Customise Supabase's sign-up email templates with the Plumbline name and logo.

## 5. Known limits (by design or for later)

- **Gallery photos:** the camera button opens the camera on most Android phones, but no website can fully stop
  someone choosing a gallery photo on every device. The server time, GPS check and fingerprint are what make the
  evidence trustworthy; off-site photos are flagged in red.
- **No offline mode yet.** On site with weak signal, the draft saves when connection returns; photos need signal
  to upload.
- **No payments.** Plumbline never holds project money. Fee invoices are tracked, not charged online. Add a
  licensed provider only after legal advice.
- **No email/WhatsApp notifications yet.** The activity feed records everything; notifications are a good next step.
- **Projects with evidence can't be deleted** — the evidence lock protects them. Cancel them instead.

## 6. Testing the database rules

`supabase/tests/` contains a small stand-in for Supabase's auth schema and a script that acts as each type of
user. Run it against a throwaway local Postgres 15+:
```bash
createdb plumbline_test
psql -d plumbline_test -f supabase/tests/00_supabase_mock.sql
for f in supabase/migrations/*.sql; do psql -d plumbline_test -f "$f"; done
psql -d plumbline_test -f supabase/tests/10_behaviour.sql
psql -d plumbline_test -f supabase/tests/20_signup_roles.sql
psql -d plumbline_test -f supabase/tests/30_google_signup.sql
psql -d plumbline_test -f supabase/tests/40_identity_checks.sql
psql -d plumbline_test -f supabase/tests/50_client_portal.sql
```
Each test line says what to expect (for example, "expect ERROR").

## 7. Folder map

```
src/app/(marketing)      public website pages (shared header and footer in layout.tsx)
src/components/marketing site header/footer, page blocks, tilt card, lead form
src/app/(auth)           sign in / sign up
src/app/app              signed-in portal (layout, role redirect)
src/app/app/projects     client portal and project tabs
src/app/app/visits       inspector dashboard and capture screen
src/app/app/admin        operations and analytics
src/app/api              upload signing/finalising and private file links
src/components           UI pieces, charts, Gantt, uploader
src/lib                  auth, Supabase clients, formatting, checklists, site details
supabase/migrations      database schema, security rules, storage buckets, sign-up roles (run 0001 to 0007 in order)
scripts/seed-demo.ts     demo data
```
