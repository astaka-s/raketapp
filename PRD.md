# RaketAcademy — PRD

As of 2026-12-19. Source of truth: the RaketAcademy — PRD doc (https://claude.ai/artifact/MfMB2QKz332rNZJJQJA2zn). This file is a copy for the coding agent.

## Executive summary

RaketAcademy is an academy-first padel app: every athlete follows a training pathway from placement to promotion, coaches plan, schedule and assess classes from their phone, and the same app handles court booking, fair matches and competitions. Competitors sell court time and match invites; we sell measurable improvement.

- **Product:** an Android app and a web app (players, coaches, academy admins, venue owners), both on one Rust backend API.
- **Core loop:** get placed on a level, train in classes, get assessed by a coach, get promoted, and play rated matches in between.
- **Modules:** the academy (pathways, curricula, smart class scheduling, assessments, promotions) at the centre, supported by court booking, coach booking, rating and matchmaking, competitions, and venue management.
- **Roles:** Player/Athlete, Parent, Coach, Academy Admin, Venue Owner/Staff, Super Admin. One person can hold several roles (an owner who also coaches), and coaches can be freelancers who teach at many venues.
- **What we borrow:** Playtomic's open matches and player levels, MATCHi's club-side scheduling and memberships, Padel Mates' social layer and fast match formats; in Indonesia, AYO's sparring and venue reach, KUYY!'s QR tickets and class passes, and Reclub's round robins and community tools.
- **Build target:** built with Claude in Google Antigravity: a Rust (Axum) backend on PostgreSQL, a Next.js web app and a Flutter Android app.

## Competitive research

Playtomic, MATCHi and Padel Mates are the three most-cited padel apps in 2026 reviews. Each covers one part of what we need; none puts academy programs, athlete development and venue operations in one product.

| App | Strongest at | We borrow | Weakness we avoid |
| --- | --- | --- | --- |
| Playtomic | Player network: open matches, 0.0–7.0 Elo-style level with a reliability %, leagues, courses you can join mid-way and pay pro-rata, wallet, split court fees | Open matches filtered by level; reliability score; split payments; wallet credit; pro-rata course enrolment | Confusing cancellation terms, no-show abuse, scores that can't be corrected, upsells during booking |
| MATCHi | Club operations: venue search with filters, memberships, activities, coach booking | Club-side scheduling, membership plans, court-type filters | No player-created games, waitlist only on the web |
| Padel Mates | Social play: game finder, groups, chat, user-created games and tournaments, ball-machine courts, cost splitting | Groups and chat, player-run Americano/Mexicano, ball machine as a bookable resource | Inaccurate level filters, too many notifications, weak waitlist |

| Capability | Playtomic | MATCHi | Padel Mates | RaketAcademy |
| --- | --- | --- | --- | --- |
| Court booking, split payment | Yes | Yes | Yes | Yes |
| Rating and level-based matches | Yes | Not found | Yes | Yes, with auto-balanced teams |
| Classes and courses | Courses | Activities | Activities, trainers | Term programs, trial classes |
| Level pathways and curricula | Not found | Not found | Not found | **Core** |
| Coach assessments and skill tracking | Not found | Not found | Feedback after matches | **Core** |
| Smart class scheduling (level + coach + court) | Not found | Not found | Not found | **Core** |
| Promotion between levels | Not found | Not found | Not found | **Core** |
| Junior and parent management | Not found | Not found | Not found | Yes |

### Indonesia: AYO, KUYY! and Reclub

| App | Strongest at | We borrow | Room left for us |
| --- | --- | --- | --- |
| AYO Indonesia | Largest venue network (900,000+ users, 3,700+ padel courts); sparring, open play, competitions with standings; venue management | Sparring/open-play terms, venue ratings, in-app reschedule, standings | No skill levels, classes or coaching |
| KUYY! | Ticketed community sessions: padel coaching, mabar, events; QR e-ticket and check-in, waitlist, passes, vouchers, host bank payouts | QR e-ticket and check-in, class passes, first-timer trial discount, host payouts | One-off classes; no curriculum, assessments or progress record |
| Reclub | Club/community play: round robins, leagues, tournaments, skill-based RSVP, match history, kudos, leaderboards | Round-robin generator with skill-based court assignment, kudos, leaderboards, live league scoring | No court booking, payments or coaching |

Indonesia launch: positioning "AYO and Reclub get you a game; we make you a better player". Payments via QRIS, GoPay, OVO, DANA, ShopeePay, bank virtual accounts. Bahasa Indonesia first (terms: mabar, sparring, kelas). Offer calendar sync/import for venues already on AYO.

## Goals, non-goals and success metrics

**Goals**

1. Make improvement the product: every athlete has a level pathway, a coach-run plan and a visible progress record.
2. Let academies run classes, scheduling, assessments and promotions without spreadsheets or WhatsApp groups.
3. Give players fair games: friendly matches auto-matched by rating into balanced teams.
4. Book a class, a coach or a court in under 60 seconds from opening the app.
5. Raise venue court utilisation and cut no-shows through prepayment, deposits and waitlists.

**Non-goals for MVP:** equipment shop; video replay and AI cameras (v2); federation ranking sync (v2); public coach marketplace (v2).

**Success metrics** (placeholder targets)

| Metric | Definition | MVP target |
| --- | --- | --- |
| Program retention | Athletes re-enrolling next term | ≥ 70% |
| Level promotion rate | Promoted per term / enrolled | ≥ 25% |
| Assessment coverage | Active athletes assessed in last 30 days | ≥ 90% |
| Class fill rate | Enrolled / capacity | ≥ 80% |
| Booking conversion | Paid bookings / slot detail views | ≥ 25% |
| Court utilisation | Booked hours / open hours per venue per week | +15 pts vs baseline |
| No-show rate | Unattended paid bookings / all bookings | < 3% |
| Open-match fill rate | Open matches reaching 4 players before start | ≥ 80% |
| Time to book | App open → payment confirmed, median | < 60 s |

## User roles

Six roles share one account system; one login with a role switcher.

| Role | Who | Main jobs | Surface |
| --- | --- | --- | --- |
| Player / Athlete | Recreational player, academy member, junior | Book courts, open matches, lessons, programs, competitions, track rating | Android + web |
| Parent / Guardian | Parent of a junior | Manage child profiles, pay fees, see attendance and feedback | Android + web |
| Coach | In-house coach of a venue/academy, or a freelancer teaching at several venues | Availability and rates, run sessions, attendance, assessments, squads | Android + web |
| Academy Admin | Head coach, academy manager | Programs and terms, assign coaches, competitions, revenue and retention | Web + Android |
| Venue Owner / Staff | Owner or staff of one or more venues, each with one or more courts; an owner may also coach | Courts, pricing, hours, bookings, memberships, coach roster, payouts, reports | Web + Android |
| Super Admin | Platform operator | Onboard venues, verify coaches, disputes, commissions | Web |

**How owners, venues, courts and coaches relate**

- An owner runs one or more venues; each venue has one or more courts.
- Each venue keeps a coach roster: in-house coaches and approved freelance coaches.
- A freelance coach belongs to no venue; they can join several rosters and teach at any of them, with one calendar across venues.
- Owner and coach can be the same person or different people; roles are independent.

## Functional requirements

Priority: **P0** = MVP, **P1** = v1, **P2** = v2.

### M1 Accounts and player profile

| ID | Requirement | Priority |
| --- | --- | --- |
| ACC-1 | Sign up with phone OTP or Google; pick roles; junior sub-profiles managed by a parent | P0 |
| ACC-2 | Onboarding questionnaire sets a starting rating from 0.0 to 5.0 | P0 |
| ACC-3 | Rating updates after each verified match (Elo-style) with a reliability %; see M3a | P0 |
| ACC-4 | Profile: preferred side, hand, play times, home venues, stats (matches, W/L, streaks) | P0 |
| ACC-5 | Coach-verified level badge that overrides the self-reported level | P1 |
| ACC-6 | Matches and partners in common with other players | P2 |

### M2 Court booking

| ID | Requirement | Priority |
| --- | --- | --- |
| BK-1 | Find venues on map or list; filter by date, time, duration (60/90/120), indoor/outdoor, court type, price | P0 |
| BK-2 | Live availability grid per court; hold a slot 5 minutes during checkout | P0 |
| BK-3 | Pay in full, or split per player with a payment link to each of 4 players | P0 |
| BK-4 | Pricing rules: peak/off-peak, member price, promo codes; dynamic last-minute discounts | P0 / P1 |
| BK-5 | Cancellation policy shown before payment with the refund amount as a number | P0 |
| BK-6 | In-app waitlist for full slots, auto-offered when a slot frees | P1 |
| BK-7 | Recurring weekly bookings | P1 |
| BK-8 | Bookable extras: ball machine, racket rental, balls | P1 |
| BK-9 | Calendar sync and reminders 24 h and 2 h before | P0 |

### M3 Open matches and social play

| ID | Requirement | Priority |
| --- | --- | --- |
| OM-1 | Create an open match with level range, gender mix, competitive/friendly flag | P0 |
| OM-2 | Level filter strict by default; host can approve players outside range | P0 |
| OM-3 | Match chat and community group chat | P1 |
| OM-4 | Score entry by both teams; disputes go to venue/admin | P0 |
| OM-5 | No-show and late-cancel flags lower reliability; repeat offenders must prepay | P1 |
| OM-6 | Notification settings per type with a default digest | P0 |

### M3a Player rating, auto-matchmaking and score recording

Every player has one RaketAcademy rating from 0.0 (complete beginner) to 5.0 (elite competitor), one decimal. Set at onboarding, moved by every verified match, used to pair players.

| ID | Requirement | Priority |
| --- | --- | --- |
| RT-1 | Rating 0.0–5.0, one decimal, with a reliability % (rises with recent verified matches) | P0 |
| RT-2 | Elo-style change on team-average rating; bigger moves while reliability is low; match weight 1.0 competitive, 0.5 friendly | P0 |
| RT-3 | Rating history chart; change shown after each match (e.g. 3.4 → 3.5) | P0 |
| RT-4 | Coach can calibrate a rating (reason logged); player can appeal once per 30 days | P1 |
| MM-1 | Auto-matchmaking for friendlies: player picks venue(s), date, time window; app finds 3 others within ±0.25 (widens to ±0.5 if none found in time) | P0 |
| MM-2 | Team balancing: choose the pairing with the closest team-average ratings, respecting preferred side when possible | P0 |
| MM-3 | When 4 confirm, app books a free court, splits the fee, opens chat; unconfirmed players are replaced | P0 |
| MM-4 | Matchmaking uses reliability and optional gender mix | P1 |
| SC-1 | Set-by-set scores (best of 3 default), tiebreaks, golden point or advantage; Americano/Mexicano point totals | P0 |
| SC-2 | One player per team submits; other team confirms or disputes within 24 h; no response = auto-confirm | P0 |
| SC-3 | Score validation (6–5 rejected, 7–6 needs tiebreak score); editable until confirmed | P0 |
| SC-4 | Match history: date, venue, partners, opponents, score, type, rating change; filter by type | P0 |
| SC-5 | Live courtside scoring with undo; offline sync | P1 |
| SC-6 | Stats: win %, sets/games won, best partners, head-to-head | P1 |

### M4 Coach booking and coaching tools

| ID | Requirement | Priority |
| --- | --- | --- |
| CO-1 | Coach profile: bio, certifications, specialities, rating, price per session (1:1, 1:2, group of 4) | P0 |
| CO-2 | Weekly availability; the court is reserved automatically when a lesson is booked | P0 |
| CO-3 | Lesson packages (e.g. 5 or 10) with expiry | P0 |
| CO-4 | Attendance by QR or coach tap | P0 |
| CO-5 | Skill assessment rubric (serve, volley, bandeja, víbora, lob, wall play, positioning) 1–5 + notes + video links | P0 |
| CO-6 | Coach earnings dashboard and payout history | P1 |
| CO-7 | Multi-venue coaches: join rosters by invitation or request; venue approves freelancers; teach at any approved venue | P0 |
| CO-8 | Availability per venue, one calendar across venues, travel buffer between venues | P0 |
| CO-9 | Lesson booking: athlete picks coach, then one of the coach's venues; only times when coach, a court there and athlete are all free | P0 |
| CO-10 | Court fee rule per venue for freelance lessons: athlete pays court + coach, coach pays court, or venue revenue share; splits follow the rule | P0 |
| CO-11 | Freelance coach can run their own academy programs at partner venues | P1 |

### M5 Academy: training pathways and athlete development (core module)

Pathway: placement → classes on a curriculum → regular coach assessments → promotion.

**Default pathway** (editable per academy)

| Level | Rating band | Skill focus |
| --- | --- | --- |
| Foundation | 0.0–0.9 | Grip, ready position, forehand/backhand, serve, rules and scoring |
| Bronze | 1.0–1.9 | Rally consistency, basic volleys, back wall |
| Silver | 2.0–2.9 | Bandeja, defensive lob, net positioning, transitions |
| Gold | 3.0–3.9 | Víbora, defending off side and back walls, pair tactics |
| Elite | 4.0–5.0 | Smash out of the court (x3/x4), match strategy, competition prep |

| ID | Requirement | Priority |
| --- | --- | --- |
| AC-1 | Placement: trial class or test sets pathway level from coach assessment + rating | P0 |
| AC-2 | Pathways and curricula: per level a skill checklist, target rating band, number of sessions; default curriculum ships | P0 |
| AC-3 | Session plans and drill library (description, court diagram, video link), reusable across terms | P0 / P1 (video) |
| AC-4 | Programs by term: schedule, level band, age group, coach, capacity, fee; trial class | P0 |
| AC-5 | Smart class scheduling: propose groups by level, age, availability; book coach and court together; flag clashes | P0 |
| AC-6 | Enrolment mid-term with pro-rata fee; waitlist per class | P0 |
| AC-7 | Attendance (QR/coach tap); make-up credits | P0 / P1 |
| AC-8 | Progress tracking: checklist ticks, 1–5 skill scores, skill radar, rating trend, attendance %, results in one record | P0 |
| AC-9 | Promotion: prompt coach for a promotion test when checklist + rating reach next band; pass → level up, badge, next program suggested | P0 |
| AC-10 | Coach dashboard: today's classes, rosters, who's due for assessment/promotion, notes | P0 |
| AC-11 | Goals and homework drills per athlete per term | P1 |
| AC-12 | Term report per athlete (in app + PDF) | P1 |
| AC-13 | Squads and high performance: training load, competition calendar | P1 |
| AC-14 | Academy analytics: enrolment, retention, promotion rate per level, fill rate, coach load | P1 |
| AC-15 | Billing: term invoices or monthly subscriptions, retries, sibling discounts | P1 |
| AC-16 | Parent view: schedule, payments, attendance, assessments, reports | P1 |

### M6 Competitions

| ID | Requirement | Priority |
| --- | --- | --- |
| CP-1 | Formats: Americano, Mexicano, knockout (P0); round robin, groups + knockout, ladder, league (P1) | P0 / P1 |
| CP-2 | Registration: entry fee, level/age/gender categories, partner invite, waitlist | P0 |
| CP-3 | Draw generation; court and time scheduling against the venue's free courts | P0 |
| CP-4 | Live scoring, live bracket and standings | P1 |
| CP-5 | Results feed ratings and an academy ranking table | P1 |
| CP-6 | Public shareable competition page | P1 |

### M7 Venue owner management

| ID | Requirement | Priority |
| --- | --- | --- |
| VN-1 | Venue setup: courts (indoor/outdoor, panoramic, single), hours, holidays, photos, amenities | P0 |
| VN-2 | Booking calendar for all courts; block slots; manual walk-in booking | P0 |
| VN-3 | Pricing rules engine; membership plans | P0 / P1 |
| VN-4 | Staff accounts with permissions | P1 |
| VN-5 | Reports: utilisation heatmap, revenue, no-shows, top customers | P1 |
| VN-6 | Payouts and commission statement; CSV export | P0 |
| VN-7 | POS for walk-ins | P2 |
| VN-8 | Coach roster: invite in-house coaches, approve/remove freelancers, allowed courts and hours, court fee rule; lessons on venue calendar | P0 |
| VN-9 | Multi-venue owners: switch venues, combined reports | P1 |

### M8 Payments, wallet and notifications

| ID | Requirement | Priority |
| --- | --- | --- |
| PY-1 | QRIS, GoPay, OVO, DANA, ShopeePay, bank virtual accounts and cards via Xendit or Midtrans; QR e-ticket for every paid booking, class and entry | P0 |
| PY-2 | Wallet with top-up; refunds as credit; venue-specific credit | P1 |
| PY-3 | Marketplace split: venue, coach, platform shares per transaction | P0 |
| PY-4 | Push, email and WhatsApp notifications with per-type opt-out | P0 / P1 |
| PY-5 | Premium player tier, never shown in booking checkout | P2 |

## Key user flows

Core loop (diagram in the doc): four entry points (book court or open match, book a coach lesson, enrol in a program, enter a competition) all create a **court reservation** on the venue's inventory (courts, hours, prices set by the owner) → pay and split (venue, coach, platform) → play the session → record the outcome (score, attendance, coach assessment) → athlete profile updated (rating, reliability, history, attendance, rankings) → feeds level matching and program placement.

1. **Book a court:** search → pick slot (held 5 min) → pay in full or split → confirm → reminders → play → both teams enter score.
2. **Join an open match:** browse matches in my range, or tap Auto-match to be paired by rating into balanced teams → join → pay share → chat → score confirmed → rating updates.
3. **Book a coach:** pick coach → pick one of their venues → see times when coach and a court there are free → single or package → pay → QR check-in → assessment.
4. **Enrol in a program:** browse by level band → pro-rated price → pay or subscribe → sessions in calendar → attendance and term report.
5. **Run a competition (admin):** create → format and categories → registration → draw → auto-schedule courts → live scoring → results to ratings and rankings.
6. **Onboard a venue (owner):** create venue → courts and hours → pricing rules → coach roster → payout account → go live.

## Data model

Every court-consuming activity (booking, lesson, program session, competition match) creates a **Reservation** on a Court; this is how all modules share one inventory.

| Entity | Key fields | Relations |
| --- | --- | --- |
| User | id, name, phone, email, avatar, roles[], rating, rating_reliability, side, hand | has many Bookings, Enrolments, Matches; parent_of User; owns many Venues; may be a Coach |
| Venue | id, owner_id, name, address, geo, hours, amenities, commission_pct | has many Courts, PricingRules, MembershipPlans, Staff, CoachVenue links |
| Court | id, venue_id, name, type (indoor/outdoor/panoramic/single), sport, status | has many Reservations |
| Reservation | id, court_id, start, end, kind (booking/lesson/program/competition/block), source_id | exclusion constraint on (court_id, time range) |
| Booking | id, reservation_id, organiser_id, players[], price, split_mode, status, is_open_match, rating_min, rating_max | has many Payments |
| Coach | user_id, bio, certifications, rates{1:1, 1:2, group}, employment (in-house/freelance), travel_buffer_min, rating | has many CoachVenue links, Availability (per venue), Lessons, Assessments |
| CoachVenue | id, coach_id, venue_id, type (in-house/freelance), status (invited/requested/approved/removed), allowed_court_ids[], court_fee_rule, revenue_share_pct | Coach ↔ Venue many-to-many |
| Academy | id, name, owner_id (venue owner or freelance coach), venue_ids[], pathway_id | has many Programs, Squads, Coaches |
| Lesson | id, coach_id, reservation_id, athletes[], package_id, status | has many Attendance |
| Program | id, academy_id, name, term_start, term_end, schedule, capacity, level_band, fee, coach_ids[] | has many Sessions, Enrolments |
| Enrolment | id, program_id, athlete_id, start_date, prorated_fee, status | has many Attendance |
| Assessment | id, coach_id, athlete_id, date, scores{skill: 1–5}, notes, media[] | belongs to Lesson or Session |
| Competition | id, organiser_id, venue_id, format, categories[], entry_fee, dates, status | has many Entries, Matches |
| Match | id, competition_id?, booking_id?, type (friendly/competitive), teams[2], sets[{team_a, team_b, tiebreak?}], scoring_rule, status (submitted/confirmed/disputed), submitted_by, confirmed_by, weight, rating_changes{user: delta}, court_id, start | updates User rating |
| MembershipPlan | id, venue_id, price, period, perks{discount_pct, free_hours, booking_window_days} | has many Memberships |
| Payment | id, payer_id, amount, currency, method, status, splits{venue, coach, platform} | belongs to Booking, Lesson, Enrolment, Entry or Membership |
| Wallet | user_id, balance, venue_scoped_credits{} | has many WalletTransactions |

## Non-functional requirements and tech stack

- **No double booking:** Postgres exclusion constraint on (court_id, tstzrange) for Reservations; writes in transactions.
- **Performance:** availability grid < 1.5 s on 4G; checkout ≤ 3 taps after slot selection.
- **Availability:** 99.5% uptime; payment webhooks idempotent and retried.
- **Security:** role- and venue-scoped authorisation in every API handler via one policy module in the domain crate; no card data stored; OTP rate limits.
- **Privacy:** parental consent for juniors; data export and account deletion in the app (required by Google Play).
- **Localisation:** Bahasa Indonesia first, with English; IDR; time zones per venue.
- **Offline tolerance:** coach attendance and live scoring queue offline and sync later.
- **Accessibility:** scalable text, contrast AA, screen-reader labels.

| Layer | Choice |
| --- | --- |
| Backend API | Rust: Axum on Tokio, SQLx, serde, tracing |
| Database | PostgreSQL 16 |
| Cache and jobs | Redis (slot holds, rate limits); apalis background jobs (reminders, waitlist offers, score auto-confirm, payouts) |
| Realtime | WebSockets in Axum (availability, live scores, chat) |
| Auth | JWT access + refresh issued by the API; phone OTP via WhatsApp/SMS; Google sign-in |
| API contract | OpenAPI from Rust with utoipa; generated TypeScript (web) and Dart (Android) clients |
| Web app | Next.js (React, TypeScript) |
| Android app | Flutter (Dart), Android first |
| Payments | Xendit (xenPlatform) or Midtrans via reqwest; signed, idempotent webhooks |
| Notifications | FCM HTTP v1 from Rust; WhatsApp Business API provider |
| Files | Google Cloud Storage, signed upload URLs |
| Hosting | Docker on Cloud Run + Cloud SQL, asia-southeast2 (Jakarta); GitHub Actions CI |
| Monitoring | Sentry, PostHog |

## Release plan

MVP ships all P0 requirements at one pilot academy venue; the academy core comes first. Next phase starts only when its gate is met.

- **MVP (academy-first pilot venue):** placement and pathways, smart class scheduling, assessments and promotions, coach dashboard and drills, rating and auto-matchmaking, scores and match history, court and coach booking, Americano/Mexicano/knockout, venue calendar and payouts. **Gate G1:** booking conversion ≥ 25%, no-shows < 3%.
- **v1 (deeper athlete development):** waitlist and recurring slots, chat and communities, goals/homework/reports, parent view and auto-billing, leagues and ladders, live scoring and rankings, wallet and memberships, staff roles and reports, rating appeals and stats. **Gate G2:** program retention ≥ 70%, open-match fill ≥ 80%.
- **v2 (scale and new revenue):** coach marketplace, premium player tier, venue POS, video replay and cameras, federation or DUPR sync, matches in common.

**MVP build order** (one agent task each): data model and auth → venues and courts → academy pathways and programs → smart class scheduling and attendance → assessments and promotions → coach booking → court booking and payments → rating, matchmaking and scores → competitions → owner dashboard.

## Risks

| Risk | Mitigation |
| --- | --- |
| Venues already sell courts on AYO and won't double-list | Start with our own academy venues; calendar sync or import later |
| Rating feels unfair | Coach-verified levels, visible reliability %, appeal path |
| No-shows and late cancellations | Prepayment or deposits, reliability score, waitlist auto-fill |
| Scope too large | Ship P0 only; keep the venue dashboard to essentials |
| Payment splits and payouts are complex | Marketplace gateway (Xendit xenPlatform); daily reconciliation report |

## Open questions

- [ ] Which Indonesian city launches first, and Xendit or Midtrans?
- [ ] One academy's own app, or a multi-tenant platform for many academies and venues?
- [ ] Business model: booking commission %, venue SaaS fee, player premium, or a mix?
- [ ] Do freelance coaches pay a platform fee, or only follow each venue's court fee rule (CO-10)?
- [ ] Which competition formats beyond Americano, Mexicano and knockout at launch?
- [ ] Federation ranking or DUPR-style rating integration required?
- [ ] Brand colours and logo for RaketAcademy.
