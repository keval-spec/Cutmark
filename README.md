# Cutmark

**A web-to-print platform for six print divisions:**
- Labels & Stickers
- Race & Event Numbers
- MTB Boards
- Stamps
- Trophies
- Laser-Cut Work

Customers configure a product, design it in the browser (or upload artwork, or merge a CSV of entrants), pay, and approve a versioned proof. The studio then runs every job through one production console that generates print-ready files.

> **Demo build.** Payments are simulated: no card data is ever sent or stored. The app runs on free tiers (Vercel Hobby + Supabase Free).

---

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Studio admin | `admin@cutmark.test` | `Admin!234` |
| Customer | `aarav@cutmark.test` (also `priya`, `kabir`, `meera`, `rohan`, `zoya` `@cutmark.test`) | `Customer!234` |

The login page also has one-click demo buttons. **Admin → Settings → Reset demo data** restores the seeded state:
- 42 orders across every stage;
- proofs, invoices and notifications;
- real CSV files for the variable-data jobs.

**Simulated payment triggers:**
- Card `4000 0000 0000 0002` declines.
- Any UPI ID starting with `fail` declines.
- Ticking "simulate failure" on Netbanking declines.

Everything else succeeds. A declined order is kept, and the customer can retry it with another method.

---

## Walkthrough (≈5 minutes)

1. **Storefront.** Open `/products` → *Race Bibs*. Change the size, material or quantity and the price updates live. The panel shows the next volume-discount tier with a one-click switch.
2. **Designer.** Click *Design online*:
   - Click, drag, resize or rotate elements. Everything is locked inside the green print area.
   - Long names shrink, then tighten their letter-spacing, to fit their box.
   - Upload `public/samples/race-entries.csv` in the CSV panel and page through the rows. Row 8 is a deliberately long name.
   - Use *Proof preview*, then *Add to cart*.
3. **Checkout.** Try the decline card first, then pay with UPI. The order gets a number (`CM-001044`), a GST invoice and an automatic **proof v1**.
4. **Proof.** In *Account → Orders*, click *Request changes* and type a comment.
5. **Studio.** Sign in as the admin and open *Jobs*. The order shows "Changes" in its proof column. Open it, edit the artwork text and send **v2**.
   - For CSV jobs, editing a CSV-mapped field turns that field into fixed text for every row.
6. **Approval gate.** As the customer, approve v2. The job moves to *Production* and print files unlock. Until then, the console refuses to generate them or move the job.
7. **Print files.** As the admin, click *Generate print files*. You get:
   - a vector PDF with bleed and TrimBox/BleedBox set;
   - a 300 dpi PNG;
   - for CSV jobs, one PDF per row in a ZIP plus a combined PDF.

   Files are named `CM-001044_RaceBibs_20261203_Print.pdf`.
8. **Pipeline, Reports, Catalogue:**
   - *Pipeline* is a kanban board with drag-and-drop between stages.
   - *Reports* include an accounting CSV export with a CGST/SGST split.
   - *Catalogue* lets you edit pricing and tiers and hide templates or products.

---

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | Next.js 16 (App Router, Turbopack), React 19, TypeScript | One deployable unit: UI, API routes and server rendering |
| Styling | Tailwind v4 | Design tokens in `globals.css`. UI patterned on the EcomArts reference template |
| Data | PostgreSQL + Prisma 6 | Relational order/proof history; JSON columns for parameter-driven products |
| Auth | Auth.js v5 (credentials, JWT), reused from Velocity | Roles `CUSTOMER` / `ADMIN`, guarded in `proxy.ts` **and** on every route |
| Files | Supabase Storage (prod) / `.storage/` (dev) | Private buckets; browsers upload straight to storage with signed URLs |
| Print engine | pdf-lib (vector PDF), @resvg/resvg-js (PNG), fontkit, JSZip | Pure JS / WASM-free native binary; no headless browser |
| Tests | Vitest (100 unit + integration tests on real Postgres), Playwright (4 E2E flows) | |

---

## Architecture

```
src/
  app/(site)/…          storefront, account area, cart, checkout
  app/design/[slug]     full-screen designer
  app/admin/…           studio console (dashboard, jobs, pipeline, reports, customers, catalogue, settings)
  app/invoice/[id]      printable GST invoice
  app/api/…             route handlers (all validated with zod, all authorised in lib/authz.ts)
  lib/pricing.ts        the ONE pricing function (client preview == server charge)
  lib/render/design-svg.ts  the ONE renderer (storefront art, designer, proofs, PNG output)
  lib/text/fit.ts       auto-fit: shrink → tighten tracking, bounded by min/max
  lib/design/geometry.ts    rotated-bounds constraint to print areas (client + server)
  lib/orders/…          cart, checkout, pipeline + approval gate, proofs
  lib/print/…           PDF/PNG/CSV-merge generation and file naming
  lib/payments/provider.ts  PaymentProvider interface + DemoPaymentProvider
  lib/storage/…         local / Supabase drivers, upload rules
```

### Key rules

**What you approve is what prints.**
- Proofs store an immutable `designSnapshot`.
- Print files render from the latest **approved** snapshot, never from the editable design.
- The designer, proofs and PNG output all share one SVG renderer. The PDF engine mirrors its geometry exactly (same fontkit metrics) and outputs text as vector outlines.

**Approval gate.** An order can only enter `PRODUCTION`, and print files can only be generated, when the latest proof of *every* item is `APPROVED`. This is enforced in `lib/orders/pipeline.ts` and covered by tests.

**Pipeline.** `QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`.
- Moves go one stage at a time.
- Backward moves need a reason.
- Every change is written to `Activity`.

**Server re-pricing.** The cart and checkout recompute every line from current catalogue data. Order items keep `priceSnapshot` and `configSnapshot`, so later price edits never change past orders.

**Ownership.** Other users' orders, proofs, designs and files return **404** (not 403) so IDs can't be probed. Print files are admin-only.

**Uploads.** Uploads go straight to storage with signed URLs, never through a function body (Vercel's limit is 4.5 MB). Limits:

| Upload | Max size | Types |
|---|---|---|
| Artwork | 10 MB | PDF, SVG, AI, PNG |
| Logo | 5 MB | PNG, JPG, WebP, SVG |
| CSV | 1 MB | up to 300 rows |

Files are served through `/api/files/...` after permission checks. With Supabase, that route redirects to a 60-second signed URL.

**SVG safety.** Image `href`s are whitelisted, all text is XML-escaped, and served files get `nosniff` plus a sandbox CSP.

### Pricing formula (`lib/pricing.ts`)

```
unit   = max(minUnitPrice, (baseUnit + area_cm² × ratePerCm2) × Π option multipliers + Σ option add-ons)
tier   = product-specific volume tiers if any, else global (100+ 10 %, 250+ 15 %, 500+ 20 %, 1000+ 25 %)
line   = round(unit × (1 − tier%)) × qty + setupFee
total  = Σ lines + delivery (₹99, free over ₹2,500 or for studio pickup)
GST    = tax-inclusive: tax = total − total / 1.18   (CGST/SGST split 50/50 on the invoice)
```

All money is stored as **integer paise**.

---

## Data model (Prisma)

| Model | Purpose |
|---|---|
| `User`, `Account` | Customers and admins (`role`, `active`). `Account` is reserved for future corporate ordering |
| `Division`, `Product`, `VolumeTier` | Six divisions. Products are parameter-driven: `params` (size range/presets, options with multipliers/add-ons, quantity rules), `pricing`, `printSpec` (bleed, safe, dpi), `supportsCsv` |
| `Template` | Layouts stored as **fractions of the trim box** (print areas, placeholders with fit rules and CSV column), so they work at any size |
| `GalleryItem` | Finished-work samples, rendered with the same engine |
| `Design` | A customer's saved design: `config` + `data` (DesignDocument), or an uploaded file |
| `CartItem` | Design + config + optional CSV (`csvPath`, `csvRows`, `csvMapping`), `reorderOfId` |
| `Order`, `OrderItem` | Number `CM-000123`, totals in paise, simulated payment fields, contact/address snapshot, fulfilment, `archived`, `reorderOfId`. Items hold config/price snapshots and CSV data |
| `Proof`, `ProofDecision` | Versioned proofs (`v1`, `v2`…) with `designSnapshot` or `previewPath`. Every approve / request-changes is logged with its comment |
| `PrintFile` | Generated outputs (`PDF`/`PNG`/`ZIP`, `rowIndex` for CSV rows) |
| `Invoice` | `INV-2026-000123`, issued on payment |
| `Notification`, `Activity` | In-app notifications (emailed via Resend if configured) and the per-order audit trail |
| `Setting` | Singleton: GST rate, delivery fee, free-delivery threshold, number sequences, demo mode |

**DesignDocument (JSON):**
- Format: `{ version, widthMm, heightMm, background, printAreas[], elements[] }`, all in millimetres.
- Element types: `text` (font, weight, size in pt, colour, align, tracking, `placeholderKey`, `fit`), `image` and `shape`.
- Every element belongs to a print area and is clipped to it.

---

## Local development

```bash
cp .env.example .env            # then set AUTH_SECRET (openssl rand -base64 32)
npm install
npm run db:up                   # Postgres 17 in Docker on :5434 (also creates cutmark_test / cutmark_e2e)
npm run db:migrate              # apply migrations
npm run db:seed                 # demo data
npm run dev                     # http://localhost:3000
```

Without Supabase variables, files are stored in `.storage/` (gitignored).

```bash
npm run lint && npm run typecheck
npm test                        # unit + integration (uses cutmark_test)
npm run build && CHROME_PATH=/usr/bin/google-chrome npm run test:e2e   # or `npx playwright install chromium`
```

---

## Deploying on free tiers (Vercel Hobby + Supabase Free)

**Easiest path: the Supabase integration.**
1. Import the GitHub repo into Vercel (framework *Next.js*).
2. **Vercel → Storage → Connect Database → Supabase**, with no prefix. This adds `POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and related variables. The app reads them directly (`src/lib/env-aliases.ts`).
3. Add these yourself under Settings → Environment Variables (Production + Preview):

   | Variable | Value |
   |---|---|
   | `AUTH_SECRET` | `openssl rand -base64 32` |
   | `AUTH_TRUST_HOST` | `true` |
   | `NEXT_PUBLIC_APP_URL` | `https://<your-app>.vercel.app` |
   | `RESEND_API_KEY`, `EMAIL_FROM` | optional: email notifications |

4. Deploy. `vercel-build` runs `scripts/vercel-deploy.ts`, which:
   - applies migrations;
   - creates the three private storage buckets;
   - loads the demo data, **only if the database has no users yet**.

   Later deploys never touch existing data. To start over, use Admin → Settings → Reset demo data.

**Without the integration**, set the variables by hand instead. Explicit names always take priority:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Supabase transaction pooler (port **6543**) + `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | Supabase **session pooler** (port **5432**, host `aws-0-…pooler.supabase.com`). Not `db.<ref>.supabase.co`, which is IPv6-only and unreachable from Vercel builds |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key (server-only) |

**Keep-alive.** `vercel.json` schedules a daily cron to `/api/health`, which touches the database, so the free Supabase project doesn't pause after a week of inactivity. Hobby allows one daily cron.

**Free-tier guardrails already in place:**

| Area | Guardrail |
|---|---|
| Database | Pooled connections (`connection_limit=1`) |
| Uploads | Direct-to-storage, never through a function |
| Downloads | Served via signed URLs |
| CSV merge | Capped at 300 rows (well inside the 60 s function limit) |
| PNG output | Capped at 8,000 px per side |
| Fonts | Shipped TTFs, traced into functions (`outputFileTracingIncludes`); no Puppeteer or headless Chrome |

**Production storage.** On Vercel the filesystem is read-only, so the Supabase variables **must** be set there. The local driver is for development only.

---

## Decisions on ambiguous requirements

| Topic | Decision |
|---|---|
| Payments | Simulated behind a `PaymentProvider` interface. Only the method and a display hint (card last 4) reach the server; a real gateway (Razorpay / Stripe) can slot in without touching order logic |
| Currency / tax | INR with 18 % GST, **tax-inclusive** list prices (Indian B2C norm). Invoices show taxable value plus CGST/SGST |
| Proof for uploaded files | PNG/SVG uploads and designer work get an automatic v1. PDF/AI uploads wait in *Artwork* for the studio to upload a prepared proof (PNG/JPG/PDF). The customer's original file ships as `…_CustomerArtwork.pdf` |
| Changes to CSV jobs | The studio edits the proof. Editing a field mapped to a CSV column turns it into fixed text for every row in that version (shown clearly in the panel); untouched fields keep merging per row |
| Text that doesn't fit | Fit order: shrink to the minimum size, then tighten tracking to the minimum. If it still overflows, the designer warns, *Check every row* lists offending CSV rows, and the studio sees a warning at file generation |
| PDF text | Converted to vector outlines (prepress norm): no font substitution at the printer, identical metrics to the fitting engine |
| Approval granularity | Per order item; production needs every item approved |
| Archiving | Only completed (or unpaid) jobs can be archived; archived jobs leave the active lists but stay searchable |
| Reorder | Copies the original design and configuration into the cart and re-prices at today's rates; the new order links to the original |
| Corporate accounts (PRD §14) | Schema-ready (`Account` model), not exposed in the UI |

## Known limitations (demo scope)

- No real payment gateway, refunds or shipping integration.
- Uploaded PDF/AI files aren't preflighted automatically: the studio checks them.
- PDF output is RGB; CMYK conversion would happen in the RIP.
- In-app notifications are always on; email only when `RESEND_API_KEY` is set.
- Demo reset re-creates accounts with new IDs and signs everyone out; old uploaded files are left in storage.
