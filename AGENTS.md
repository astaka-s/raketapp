# AGENTS.md — RaketAcademy

Rules for the coding agent working in this repo. Read `PRD.md` before every task; it is the source of truth for scope and requirement IDs.

## Product in one paragraph

RaketAcademy is an academy-first padel app for Indonesia. Athletes follow a level pathway (placement → classes → coach assessments → promotion); players also book courts and coaches, get auto-matched into fair friendly matches by a 0.0–5.0 rating, record scores, and enter competitions. Venue owners manage multiple venues, courts and coach rosters; coaches can be in-house or freelance across many venues.

## Stack

- `backend/` — Rust workspace: Axum (Tokio), SQLx (PostgreSQL 16), serde, tracing, utoipa (OpenAPI), apalis (jobs), Redis.
  - `crates/domain` — pure business logic, no I/O: booking, pricing, rating, matchmaking, academy rules, payment splits, authorisation policies.
  - `crates/db` — SQLx queries and repositories.
  - `crates/api` — Axum routes, auth (JWT, phone OTP, Google), WebSockets, OpenAPI.
  - `crates/jobs` — background workers.
  - `migrations/` — SQLx migrations.
- `web/` — Next.js (App Router), React, TypeScript.
- `android/` — Flutter (Dart), Android target only for now.
- `clients/` — API clients generated from the OpenAPI spec. Never edit by hand.

## Commands

```bash
# backend
cd backend && cargo fmt --all && cargo clippy --all-targets -- -D warnings && cargo test
cd backend && sqlx migrate run
cd backend && cargo run -p api            # serves the API and /openapi.json

# web
cd web && npm install && npm run lint && npm run build

# android
cd android && flutter pub get && flutter analyze && flutter test && flutter build apk --debug
```

## How to work a task

1. Each task names requirement IDs from `PRD.md` (e.g. `BK-1`, `AC-5`). Implement only those; list anything unclear at the end of your reply instead of guessing.
2. Order inside a task: migration → `crates/domain` logic with unit tests → `crates/db` → `crates/api` endpoint with OpenAPI annotations → regenerate `clients/` → web screen → Android screen.
3. Finish with all commands above passing. Do not commit with failing checks.
4. Small, reviewable changes. One requirement group per branch or commit.

## Rules that must not be broken

- **No double booking.** Every court-consuming activity creates a `reservations` row. The table has an exclusion constraint on `(court_id, tstzrange(start, end))`. Never bypass it or check availability only in application code.
- **Money is integers.** Store and compute amounts in minor units (`i64`, IDR has no decimals in practice), never floats. Payment splits must sum exactly to the total.
- **Rating is 0.0–5.0.** Store as `NUMERIC(3,2)` or integer hundredths; display one decimal. Friendly match weight 0.5, competitive 1.0 (PRD RT-2). Clamp to [0.0, 5.0].
- **Business rules live in `crates/domain`** as pure functions with unit tests: rating updates, matchmaking and team balancing, pricing, pro-rata fees, court-fee rules for freelance coaches, payment splits, promotion eligibility, score validation.
- **Authorisation in every handler** through the policy module in `crates/domain`. A user may hold several roles; a coach may be linked to many venues via `coach_venues`.
- **Webhooks** (Xendit/Midtrans) verify the signature and are idempotent by provider event ID.
- **Time** is stored as UTC `timestamptz`; display in the venue's time zone (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`).
- **Secrets** only from environment variables; never commit `.env` files or keys.
- **Text** in the apps goes through i18n files; Bahasa Indonesia is the default locale, English second.

## Anti-slop rules (antislop skills)

The project ships the antislop skills (v4.1.2, from github.com/miqdadbadjuber/anti-slop) in `.agents/skills/` and `.claude/skills/`. Use them in **during** mode for this project: apply the rules while writing, without asking which mode to use.

| Work | Load |
| --- | --- |
| Any web screen (`web/`) | `antislop` + `antislop-ui` + `antislop-layoutmobile` + `antislop-human` |
| Any Android screen (`android/`) | `antislop` + `antislop-ui` + `antislop-human` (the layout, colour, state and accessibility rules; ignore CSS-only advice) |
| App text, i18n strings, notifications, emails, store listing | `antislop-copywriting` |
| Code comments in any language (Rust, TypeScript, Dart, SQL) | `antislop-code` |
| Backend logic, migrations, jobs, tests | none (the skills say they do not apply) |

When the skills and this file disagree, this file and `PRD.md` win. In particular:

- Copy rules apply to both locales. Write Bahasa Indonesia first, in natural everyday Indonesian (mabar, sparring, kelas), not a translation of the English.
- No invented trust claims, testimonials or numbers on any screen; use real venue, coach and rating data.
- Accessibility targets come from the PRD: scalable text, AA contrast, screen-reader labels. Use `antislop-human`'s contrast checker for colour pairs.
- `antislop-code` only changes comments, never code.

Finish each task that touches UI or copy with the antislop delivery-gate checklist in your reply.

## Conventions

- Rust: `thiserror` for domain errors, `anyhow` only in binaries; no `unwrap()` outside tests; SQLx `query!`/`query_as!` macros for compile-time checked SQL.
- API: REST under `/v1`, JSON, snake_case fields, cursor pagination, errors as `{ "error": { "code", "message" } }`.
- Naming follows the PRD data model (User, Venue, Court, Reservation, Booking, Coach, CoachVenue, Academy, Program, Enrolment, Lesson, Assessment, Match, Competition, Payment, Wallet).
- Tests: unit tests next to domain code; API integration tests use `#[sqlx::test]` with a real Postgres.
