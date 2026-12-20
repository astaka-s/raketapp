import { playerById } from "./data";
import type { EntrantPlayer, Tournament } from "./tournament";

const p = (id: string): EntrantPlayer => ({ playerId: id, name: playerById(id)?.name ?? id, rating: playerById(id)?.rating ?? null });

/** One open competition run by Coach Maya, so players have something to enter. */
export const sampleTournaments: Tournament[] = [
  {
    id: "cup-tahun-baru",
    name: "Turnamen Tahun Baru Venue A",
    organiser: { role: "coach", id: "maya" },
    venueId: "a",
    format: "groups",
    entryMode: "team",
    setsFormat: "one",
    groupCount: 2,
    advancePerGroup: 2,
    thirdPlace: true,
    ratingMin: 200,
    ratingMax: 350,
    maxEntries: 8,
    entryFee: 300_000,
    startDate: "2027-01-09",
    startHour: 8,
    minutes: 60,
    courtsToUse: 2,
    status: "registration",
    entries: [
      { id: "e1", players: [p("adit"), p("yoga")], paid: true },
      { id: "e2", players: [p("nadia"), p("bayu")], paid: true },
      { id: "e3", players: [p("gilang"), p("putri")], paid: true },
      { id: "e4", players: [p("sari"), p("fajar")], paid: true },
      { id: "e5", players: [p("intan"), p("tara")], paid: true },
    ],
    teams: [],
    matches: [],
  },
];
