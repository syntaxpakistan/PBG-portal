# SOFTWARE DEVELOPMENT SERVICES AGREEMENT

**Contract Ref:** SC-PBG-2026-001
**Contract Date:** 7 November 2026
**Delivery Date:** 18 November 2026
**Total Contract Value:** PKR 400,000 (Four Lakh Pakistani Rupees)

---

## PARTIES

**Service Provider:**
**Synapse Cyber**
CEO: **Waqar Asghar**

**Client:**
**Syntax of Life**
CEO: **Naveed Asghar**
Authorized Representative: **Miss Hajra**

This Software Development Services Agreement ("Agreement") is entered into between **Synapse Cyber** ("the Developer") and **Syntax of Life** ("the Client") for the design, development, testing, deployment, search engine optimization and marketing enablement of the **Pakistan Biotechnology Gateway** web application ("the Portal"), accessible at **https://biotechnologygateway.com**.

---

## SECTION 1 — DEVELOPMENT

The Developer designed and engineered the Portal as a full-stack, multi-tenant digital marketplace for biotechnology services and supplies in Pakistan. The following deliverables were produced and handed over:

### 1.1 Core Platform

- **Framework:** Next.js 16 (App Router, React Server Components, Turbopack) with TypeScript
- **UI:** Tailwind CSS v4 custom design system (light/dark themes, brand palette, responsive layout, mobile-optimized navigation)
- **Database:** PostgreSQL (Neon Lakebase) with Prisma ORM — full relational schema for users, organizations, services, products, orders, projects, finances and reviews
- **Authentication:** Email/password sign-up and sign-in, Google OAuth, session management, mandatory two-factor authentication for administrator access, password reset and forgot-password flows
- **Authorization:** Four role-based portals — **ADMIN**, **PROVIDER** (laboratories), **SUPPLIER** and **CUSTOMER** — each with its own dedicated dashboard, navigation and permission boundaries

### 1.2 Marketplace & Partner Network

- **Partner directory** (`/partners`): searchable, filterable directory of approved laboratories and suppliers with Labs/Suppliers tabs, city and category filters, verified badges and featured ranking
- **Partner profiles** (`/partners/[slug]`, `/suppliers/[slug]`): public profile pages per organization — bio, capabilities, platforms, accreditations, service catalog with prices, customer reviews and contact details
- **Service catalog:** providers list fixed-price services with moderation workflow, price visibility controls (public / members-only / quote-only) and turnaround times
- **Supply marketplace:** suppliers list products (reagents, kits, consumables) with specifications, datasheets and admin moderation

### 1.3 Order & Project Pipeline

- **RFQ system:** customers submit requests for quotation with specimen details, output and analysis requirements; capability-matched providers submit sealed (blind) quotes; client compares offers and awards the contract
- **Supply enquiries:** full buyer→supplier order pipeline — enquiry → supplier quote → acceptance → invoice → payment → fulfilment → delivery confirmation → complaint/dispute handling — with per-order detail pages, threaded messaging, document attachments and timeline
- **"My orders"** list pages in the laboratory and customer portals with inline actions (accept quote, confirm receipt, billing shortcuts)
- **Projects workspace:** awarded work tracked as projects with milestones, file exchange and provider/customer visibility

### 1.4 Billing & Administration

- **Subscription plans:** Free and Partner (paid) tiers, one-time registration fee, automated subscription lifecycle (pending payment → active → expiry via scheduled cron)
- **Invoicing & payments:** sequential invoice numbering, payment recording and confirmation flows, online payment-report verification queue
- **Admin back-office:** user management with role filters, verification/approval queue for new organizations, subscription management, product & service moderation, expense register with printable vouchers and evidence uploads, finance dashboard, CSV exports and platform settings
- **Notifications:** in-app notification system across all user roles
- **Partner subdomains:** every approved organization receives a dedicated subdomain (`{slug}.biotechnologygateway.com`) serving its profile — enabled by wildcard DNS and host-based routing in the edge proxy
- **CAS-NGS pricing calculator:** a co-branded Oxford Nanopore budget-estimation widget embedded on the CAS-NGS profile, backed by a server-side pricing API (commercial rates never exposed to the browser) with one-click "Submit RFQ with these specs" prefill

### 1.5 Security

- Server-action hardening and role checks, rate limiting, Content Security Policy headers, file-access control via signed routes, input validation across forms

---

## SECTION 2 — TESTING AND DEPLOYMENT

### 2.1 Testing performed

- End-to-end verification of every portal route (admin, laboratory, supplier, customer) including regression sweeps that identified and fixed missing enquiry list pages (404s)
- Data-integrity testing: transactional deletes, invoice/payment/subscription consistency, moderation and verification state machines
- API contract validation: calculator output verified against the CAS-NGS reference baseline (1,000 samples @ 10× → 334 flow cells → PKR 200,000/sample)
- Type-level verification via TypeScript (`tsc --noEmit`) and ESLint across the codebase; production build passes all 99 generated routes
- Cross-device checks: mobile navigation, responsive tables and form layouts

### 2.2 Deployment

- **Hosting:** Vercel — production project `pbg-portal`, continuous deployment from the `main` branch of the GitHub repository (`syntaxpakistan/PBG-portal`)
- **Database:** Neon (Lakebase Postgres) — serverless, autoscaled, managed backups
- **Domains:** `biotechnologygateway.com`, `www.biotechnologygateway.com` (apex 308-redirects to www) and wildcard `*.biotechnologygateway.com`, all terminating on the Vercel edge network
- **TLS:** Let's Encrypt certificates managed by Vercel, including a wildcard certificate for all partner subdomains — fully automated issuance and renewal
- **Edge proxy:** host-detection middleware routing partner subdomains to their profiles, plus path stamping for per-route security policies

---

## SECTION 3 — SEO (SEARCH ENGINE OPTIMIZATION)

- **Dynamic sitemap** (`/sitemap.xml`): public pages, service pages and every approved partner/supplier profile indexed automatically
- **Robots policy** (`/robots.txt`): public content crawlable; admin, portal, API and auth areas excluded
- **Metadata system:** site title template, keyword set targeting Pakistani sequencing/bioinformatics searches, canonical URLs, GoogleBot directives, `noindex` on authentication flows
- **OpenGraph & Twitter cards** including a generated 1200×630 branded share image
- **Structured data (JSON-LD):** Organization, WebSite (with SearchAction) and Service catalog markup for rich search results
- **Per-partner SEO:** each approved profile generates its own title and description for individual Google indexing
- **Web app manifest** and theme color for mobile installability

---

## SECTION 4 — MARKETING

- **Brand identity implementation:** complete visual identity applied across the platform — logo, navy/yellow signature palette, custom typography and co-branded partner elements
- **Social media integration:** official social profiles (Facebook page and other channels) linked in the site footer
- **Share-ready presentation:** branded link previews (OpenGraph card) so every shared URL renders a professional card on social platforms and messengers
- **Partner-driven growth features:** public partner profiles and dedicated subdomains giving each organization a shareable, self-promoting web presence that funnels traffic to the Portal
- **Launch support materials:** copy and structure for the homepage, partners, services and contact flows written to conversion-oriented standards

---

## COMMERCIAL TERMS

| # | Section | Scope summary |
|---|---------|---------------|
| 1 | Development | Full platform — portals, marketplace, RFQ/order pipeline, billing, admin, subdomains, calculator |
| 2 | Testing & Deployment | Verification, Vercel + Neon production deployment, domains & TLS |
| 3 | SEO | Indexing infrastructure, metadata, structured data |
| 4 | Marketing | Brand implementation, social integration, shareability |

**Total contract value: PKR 400,000 (Four Lakh Pakistani Rupees)**, inclusive of all deliverables listed above.

Payment terms, bank details and milestone splits (if any) to be recorded below or as mutually agreed in writing:

```
_________________________________________________________________
_________________________________________________________________
```

---

## GENERAL CONDITIONS

1. **Acceptance.** The Client reviewed and approved the delivered platform upon handover on **18 November 2026**. The Portal is deemed accepted in the state delivered.
2. **Intellectual property.** Upon full payment, all custom code and deliverables produced under this Agreement transfer to the Client. The Developer retains rights to generic, reusable components and know-how.
3. **Confidentiality.** Both parties shall keep confidential business, pricing and technical information disclosed during the engagement.
4. **Support.** Post-delivery defect support and any additional feature work shall be governed by a separate agreement or retainer.
5. **Third-party services.** Recurring costs of third-party infrastructure (Vercel, Neon, domain registration, any paid APIs) are the Client's responsibility from the delivery date onward.
6. **Governing terms.** This document records the agreed scope and delivery. Amendments require written consent of both parties.

---

## SIGNATURES

**For Synapse Cyber**

&nbsp;

&nbsp;

_______________________________________
**Waqar Asghar** — Chief Executive Officer

Date: _______________________


**For Syntax of Life**

&nbsp;

&nbsp;

_______________________________________
**Naveed Asghar** — Chief Executive Officer

Date: _______________________


_______________________________________
**Miss Hajra** — Authorized Representative

Date: _______________________
