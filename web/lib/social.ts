/**
 * Following people: players and coaches. Edges are "from follows to".
 * The feed is built only from real activity (open matches, sparring, clinics, competitions).
 */
import { ME, PROTOTYPE_NOW, clinics, coachById, coaches, myMatches, openMatches, playerById, players, type Coach, type Player } from "./data";
import { sparringPosts } from "./features";
import type { Tournament } from "./tournament";

export interface Follow {
  from: string;
  to: string;
}

/** Who already follows whom in the sample data. */
export const sampleFollows: Follow[] = [
  { from: ME, to: "dimas" },
  { from: ME, to: "maya" },
  { from: "dimas", to: ME },
  { from: "yoga", to: ME },
  { from: "nadia", to: ME },
  { from: "dimas", to: "maya" },
  { from: "nadia", to: "maya" },
  { from: "adit", to: "gilang" },
];

export type Person = { kind: "player"; data: Player } | { kind: "coach"; data: Coach };

export function personById(id: string): Person | undefined {
  const p = playerById(id);
  if (p) return { kind: "player", data: p };
  const c = coachById(id);
  return c ? { kind: "coach", data: c } : undefined;
}

export const allPeople = (): Person[] => [
  ...players.map((data) => ({ kind: "player" as const, data })),
  ...coaches.map((data) => ({ kind: "coach" as const, data })),
];

export const followersOf = (id: string, edges: Follow[]) => edges.filter((e) => e.to === id).map((e) => e.from);
export const followingOf = (id: string, edges: Follow[]) => edges.filter((e) => e.from === id).map((e) => e.to);
export const isFollowing = (from: string, to: string, edges: Follow[]) => edges.some((e) => e.from === from && e.to === to);

/** People you played with, then people at your venues, then close ratings; never yourself or those you follow. */
export function suggestions(edges: Follow[], limit = 6): Array<{ id: string; reason: "playedWith" | "followsYou" | "sameVenue" | "coachAtVenue" }> {
  const me = playerById(ME)!;
  const skip = new Set([ME, ...followingOf(ME, edges)]);
  const out: Array<{ id: string; reason: "playedWith" | "followsYou" | "sameVenue" | "coachAtVenue" }> = [];
  const add = (id: string, reason: (typeof out)[number]["reason"]) => {
    if (!skip.has(id)) {
      skip.add(id);
      out.push({ id, reason });
    }
  };
  for (const m of myMatches) [...m.teamA, ...m.teamB].forEach((id) => add(id, "playedWith"));
  followersOf(ME, edges).forEach((id) => add(id, "followsYou"));
  players
    .filter((p) => p.homeVenueIds.some((v) => me.homeVenueIds.includes(v)))
    .sort((a, b) => Math.abs(a.rating - me.rating) - Math.abs(b.rating - me.rating))
    .forEach((p) => add(p.id, "sameVenue"));
  coaches.filter((c) => c.venueIds.some((v) => me.homeVenueIds.includes(v))).forEach((c) => add(c.id, "coachAtVenue"));
  return out.slice(0, limit);
}

export type ActivityKind = "openMatch" | "sparring" | "clinicHost" | "clinicJoin" | "competition";
export interface Activity {
  key: string;
  who: string;
  kind: ActivityKind;
  start: string;
  venueId: string;
  /** Path under /{locale}. */
  href: string;
  name?: string;
}

/** What the given people have coming up that you could join or watch, soonest first. */
export function upcomingActivity(ids: string[], tournaments: Tournament[]): Activity[] {
  const who = new Set(ids);
  const out: Activity[] = [];
  for (const m of openMatches)
    for (const id of m.playerIds)
      if (who.has(id)) out.push({ key: `om-${m.id}-${id}`, who: id, kind: "openMatch", start: m.start, venueId: m.venueId, href: "/player/match?tab=mabar#open-heading" });
  for (const s of sparringPosts)
    for (const id of s.team)
      if (who.has(id)) out.push({ key: `sp-${s.id}-${id}`, who: id, kind: "sparring", start: s.start, venueId: s.venueId, href: "/player/match?tab=sparring" });
  for (const c of clinics) {
    if (who.has(c.coachId)) out.push({ key: `ch-${c.id}`, who: c.coachId, kind: "clinicHost", start: c.start, venueId: c.venueId, href: `/player/academy/clinics?clinic=${c.id}` });
    for (const id of c.joined)
      if (who.has(id)) out.push({ key: `cj-${c.id}-${id}`, who: id, kind: "clinicJoin", start: c.start, venueId: c.venueId, href: `/player/academy/clinics?clinic=${c.id}` });
  }
  for (const t of tournaments) {
    if (t.status === "finished") continue;
    const start = `${t.startDate}T00:00:00Z`;
    const entrants = new Set(t.entries.flatMap((e) => e.players.map((p) => p.playerId).filter((x): x is string => Boolean(x))));
    if (who.has(t.organiser.id)) entrants.add(t.organiser.id);
    for (const id of entrants)
      if (who.has(id)) out.push({ key: `cm-${t.id}-${id}`, who: id, kind: "competition", start, venueId: t.venueId, href: `/player/competitions/manage?id=${t.id}`, name: t.name });
  }
  return out.filter((a) => a.start > PROTOTYPE_NOW).sort((a, b) => a.start.localeCompare(b.start));
}

/** Past matches you played together with this person. */
export function matchesWith(id: string) {
  return myMatches.filter((m) => [...m.teamA, ...m.teamB].includes(id));
}
