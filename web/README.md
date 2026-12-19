# RaketAcademy web prototype

A clickable prototype of the web app for all four roles: player, coach, academy admin and venue owner. It runs on sample data with no backend and takes no real payments.

```bash
npm install
npm run dev        # http://localhost:3000 → /id/player
npm run lint && npm run build

# Static export for GitHub Pages, as the deploy workflow builds it
GITHUB_PAGES=true PAGES_BASE_PATH=/raketapp npm run build   # writes out/
```

- **Languages:** Bahasa Indonesia at `/id/...` (default) and English at `/en/...`. All text is in `i18n/dictionaries/`.
- **Roles:** switch with the role menu in the header. Routes live under `app/[lang]/{player,coach,academy,venue}`.
- **Sample data:** `lib/data.ts`. The app runs on a fixed clock (Monday 21 Dec 2026, 10:00 WIB) so every screen agrees.
- **Business rules:** `lib/rules.ts` holds prototype copies of rules that belong in the Rust `crates/domain` crate (splits, refunds, pro-rata fees, score checks, team balancing, matchmaking, lesson slots, class proposals). Replace them with API calls once the backend exists; don't extend them.
- **Payment rules:** `lib/policy.ts` holds every money rule that may change, as data. `PLATFORM_POLICY` is set by the platform (slot hold, players per split, rounding). Each venue overrides `VenuePaymentSettings` (split deadline, what happens to an unpaid share, cancellation tiers) on the venue owner's **Aturan bayar** screen. Bookings keep a copy of the tiers they were paid under. The backend should store and return the same shape.
- **Saved state:** bookings, enrolments, clinics, invites, academy roadmap, location settings and new programs made in the prototype are kept in the browser's localStorage (`lib/store.ts`).

Design direction: "Sporty, softened". Neutral paper and ink carry the screen, one near-black focal card anchors each view, Plus Jakarta Sans handles display and body text in sentence case, and padel-ball lime is kept for the main action. There's a light/dark toggle in the header.
