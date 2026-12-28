d# Security Audit Report — Pakistan Biotechnology Gateway (PBG-portal)

**Date:** 2026-12-08
**Scope:** Full application — authentication, authorization, server actions, file upload/serving, API routes, headers, secrets, injection, XSS, rate limiting
**Stack:** Next.js 16 (App Router, Turbopack), Better Auth, Prisma + PostgreSQL (Neon), Neon S3 object storage, Vercel

---

## Executive summary

The application demonstrates a **strong security posture** for a marketplace handling payments and document exchange. Authentication, role-based access control, per-record authorization, file-access controls, upload validation, and security headers are all properly implemented.

**All findings from this audit have been remediated.** One vulnerability class was found and fixed during the audit (unguarded internal helpers exposed as server-action endpoints), and all three hardening recommendations were subsequently implemented (role-update lockdown, enforcing CSP, action rate limits).

| Severity | Count | Status |
|---|---|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 1 | ✅ Fixed |
| Low | 3 | ✅ Fixed |
| Info | 2 | Noted |

---

## Findings

### ✅ Fixed — F-01: Unguarded internal functions exposed as server-action endpoints (Medium)

**Description:** Next.js registers *every* exported async function in a `"use server"` file as a publicly callable server-action endpoint. Several files exported internal helpers that contained **no authentication or authorization checks**:

| Function | File (before) | Risk if invoked |
|---|---|---|
| `issueInvoice` | `src/lib/actions/billing.ts` | Create an invoice for **any** `billedUserId` — arbitrary billing records |
| `autoIssueFeeInvoice` | `src/lib/actions/billing.ts` | Force platform-fee invoices on any transaction |
| `notifyProvidersForRfq` | `src/lib/actions/marketplace.ts` | Spam/notify all approved providers about a crafted RFQ object |
| `createOrgProfileFor` | `src/lib/actions/onboarding.ts` | Create org profiles + subscriptions for arbitrary `userId` |

**Exploitability:** Low in practice — action IDs are build-time hashes not shipped to the browser for unreferenced exports — but the endpoints existed and the functions performed privileged writes with no checks.

**Fix applied:** Moved all four helpers (plus their private dependencies) into plain server modules that are **not** `"use server"` files, so they can only be called from other server code:

- `src/lib/billing-core.ts` — `issueInvoice`, `autoIssueFeeInvoice`, `createFeeInvoice`, `nextInvoiceNumber`, `orgSnapshot`, `billingHref`, `audit`
- `src/lib/rfq-notify.ts` — `notifyProvidersForRfq`
- `src/lib/org-profile.ts` — `createOrgProfileFor`, `OrgProfileInput`

All callers (`billing.ts`, `marketplace.ts`, `onboarding.ts`, `auth-forms.ts`, `admin.ts`, `api/cron/subscriptions`) updated. Verified with `tsc --noEmit` and ESLint — clean.

**Verification:** every remaining export in a `"use server"` file now begins with a session/role/ownership check.

---

### ✅ Fixed — R-01: `role` field client-settable (Low–Medium)

`auth.ts` declares `role` in `additionalFields` with `input: true` (required so the join form can choose CUSTOMER/PROVIDER/SUPPLIER). Signup was already protected — `databaseHooks.user.create.before` whitelists roles to the three non-admin values.

**Residual risk found:** Better Auth's profile-update path could also accept `input: true` additional fields, potentially letting a signed-in user change their own role.

**Fix applied:** added `databaseHooks.user.update.before` in `src/lib/auth.ts` that strips `role` from every update payload — role is now writable only at signup (whitelisted) and via direct database/admin operations. Verified against `@better-auth/core` type definitions: the hook receives the update payload and its returned `data` replaces it. Admin role changes in this codebase go through Prisma directly, so they are unaffected.

### ✅ Fixed — R-02: Content-Security-Policy was report-only (Low)

**Fix applied:** `next.config.ts` now sends an **enforcing** `Content-Security-Policy` (was `-Report-Only`), and the policy was tightened with `object-src 'none'` and `base-uri 'self'`. The script policy still permits `'unsafe-inline'`/`'unsafe-eval'` (required by the current Next.js/Turbopack setup); nonce-based tightening remains a future hardening task.

### ✅ Fixed — R-03: No rate limit on most server actions (Low)

**Fix applied:** per-user rate limits added using the existing `lib/rate-limit` helper:

| Action | Limit |
|---|---|
| `reportPayment` | 10/hour per user |
| `attachReceipt` | 10/hour per user |
| `requestPlanChange` | 5/hour per user |
| `submitQuote` | 20/day per provider |

---

### ℹ️ Informational

- **I-01:** `.env.local` on developer machines contains production database credentials. Normal for this setup, but treat the file as production-secret material (never commit, never share).
- **I-02:** `/api/health` runs `SELECT 1` publicly — harmless liveness check, may reveal DB reachability. Acceptable.

---

## Areas verified as secure

### Authentication & sessions
- Better Auth with email+password (`minPasswordLength: 12`), 7-day sessions, secure cookies
- Rate limiting enabled globally (100 req / 10s / IP) with stricter built-in auth-path rules
- Two-factor plugin (`twoFactor`) registered
- Google OAuth is **sign-in only** (`disableSignUp: true`); account linking requires verified email
- Password reset via emailed single-use link; reset emails don't leak whether an account exists beyond the email itself
- `trustedOrigins` restricted to known production/preview domains

### Authorization (IDOR / privilege escalation)
- Every admin server action calls `requireAdmin()` (session role must be `ADMIN`)
- Customer actions verify ownership (`rfq.customerId !== session.user.id → throw`, invoice `billedUserId` checks, payment `recordedById` checks)
- Escrowed payments (milestone / supply-sale invoices) can only be confirmed by admin — never the counterparty
- `assertCustomerApproved()` blocks unverified customers from portal actions
- Profile updates scoped to the session user

### File upload & serving
- Extension **and** MIME allowlist; 25 MB cap; raw genomic formats explicitly rejected
- Random unguessable storage keys (`timestamp-randomhex`), `path.basename` traversal protection
- `/api/files/[key]` performs **per-record party authorization** before serving: project customer/lab, invoice payer/issuer, RFQ owner/invitee, product owner, admin — otherwise 401/403/404
- Uploaded HTML served inline only with `Content-Security-Policy: sandbox`; `X-Content-Type-Options: nosniff` on all file responses
- docx preview HTML-escapes extracted text and filename

### Injection & XSS
- Prisma parameterized queries throughout; the only `$queryRaw` is `SELECT 1` in the health check
- CSV export escapes quotes (`""` doubling)
- No `dangerouslySetInnerHTML` in application code
- React default escaping; the single raw-HTML response (docx preview) escapes all interpolated content

### Headers & transport
- HSTS (`max-age=63072000; includeSubDomains; preload`)
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic/geo disabled)
- Cron endpoints require `Authorization: Bearer $CRON_SECRET`

### Secrets & config
- `.env*` fully gitignored; no secrets in repository history or source
- DB credentials only in env vars; pooled + unpooled URLs separated correctly

### Rate limiting & abuse
- Custom in-memory limiter (`lib/rate-limit`) on: RFQ creation (admin-configurable), project/order messages (60/hr), complaints/tickets (5/day), public leads (3/day per email + honeypot field)
- Admin export, push subscription, and notification endpoints all require session

---

## Methodology

Manual code review of: `src/lib/auth.ts`, `src/lib/session.ts`, all files in `src/lib/actions/`, all routes under `src/app/api/`, `src/lib/files.ts`, `next.config.ts`, `prisma/schema.prisma`, `.gitignore`, and call-site imports across `src/app` and `src/components`. Automated checks: `tsc --noEmit`, ESLint.

## Remaining risk notes

- The app handles real money movement **offline** (bank transfer verification by admin) — the security boundary is the admin confirmation step, which is audit-logged (`PAYMENT_CONFIRMED`, `PAYMENT_RECORDED`, etc.).
- Audit log (`AuditLog` table) records actor/action/entity for sensitive operations — recommend periodic review of `/admin` audit views.
- Neon DB is IP-unrestricted by default on the pooler endpoint; consider Neon IP allow-listing for production as defense-in-depth.
