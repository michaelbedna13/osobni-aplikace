// deno test supabase/functions/untrois-kalendar/ics_test.ts
// Výstup se ověřuje i nezávislým parserem (ical.js), včetně rozvinutí opakování.
import ICAL from "npm:ical.js@1.5.0";
import { buildCalendar, esc, fold, type CalItem } from "./ics.ts";

const eq = (a: unknown, b: unknown) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`čekal jsem ${JSON.stringify(b)}, je ${JSON.stringify(a)}`);
};
const item = (p: Partial<CalItem>): CalItem => ({
  id: "i1", kind: "udalost", title: "Zubař", note: null, date: "2026-12-14", time: null, end_date: null, end_time: null, repeat: "ne", done_through: null, ...p,
});

const sample = () => buildCalendar({
  items: [
    item({ id: "zubar", time: "14:30", end_time: "15:15", note: "Kontrola; vzít kartičku, prosím\nDruhý řádek" }),
    item({ id: "chata", title: "Chata", date: "2026-12-18", end_date: "2026-12-20" }),
    item({ id: "najem", title: "Zaplatit nájem", kind: "pripominka", date: "2026-01-31", repeat: "mesic" }),
    item({ id: "kniha", title: "Vrátit knihu", kind: "pripominka", date: "2026-12-10", done_through: "2026-12-10" }),
  ],
  people: [{ id: "anna", name: "Anna", birth_day: 29, birth_month: 2, birth_year: 1996, nameday: "07-26" }],
  expenses: [{ id: "byt", name: "Nájem", amount: "15000", period: "mesic", due_day: 31, active: true }],
  subscriptions: [{ id: "sp", name: "Spotify", price: 199, period: "mesic", next_date: "2026-11-20", active: true }],
}, new Date("2026-12-13T12:00:00Z"));

Deno.test("escapování a zalomení dlouhých řádků po 75 bajtech", () => {
  eq(esc("a;b,c\\d\ne"), "a\\;b\\,c\\\\d\\ne");
  const long = "SUMMARY:" + "č".repeat(60);
  const folded = fold(long);
  for (const l of folded.split("\r\n")) if (new TextEncoder().encode(l).length > 75) throw new Error("řádek přes 75 bajtů");
  eq(folded.replace(/\r\n /g, ""), long);
});

Deno.test("parser přečte všechny události s časy a poznámkou", () => {
  const comp = new ICAL.Component(ICAL.parse(sample()));
  const events = comp.getAllSubcomponents("vevent").map((v: unknown) => new ICAL.Event(v));
  eq(events.map((e: { summary: string }) => e.summary), [
    "Zubař", "Chata", "⏰ Zaplatit nájem", "✓ Vrátit knihu", "🎂 Anna", "🎈 Svátek: Anna", "💸 Nájem 15\u00a0000 Kč", "💸 Spotify 199 Kč",
  ]);
  const zubar = events[0];
  eq(zubar.startDate.toString(), "2026-12-14T14:30:00");
  eq(zubar.endDate.toString(), "2026-12-14T15:15:00");
  eq(zubar.startDate.timezone, "Europe/Prague");
  eq(zubar.description, "Kontrola; vzít kartičku, prosím\nDruhý řádek");
  const chata = events[1];
  eq([chata.startDate.isDate, chata.startDate.toString(), chata.endDate.toString()], [true, "2026-12-18", "2026-12-21"]);
});

Deno.test("opakování drží konec měsíce a 29. 2.", () => {
  const comp = new ICAL.Component(ICAL.parse(sample()));
  const events = comp.getAllSubcomponents("vevent").map((v: unknown) => new ICAL.Event(v));
  const expand = (e: { iterator: () => { next: () => { toString: () => string } | null } }, n: number) => {
    const it = e.iterator(), out: string[] = [];
    for (let i = 0; i < n; i++) out.push(it.next()!.toString());
    return out;
  };
  eq(expand(events[2], 4), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  eq(expand(events[4], 4), ["1996-02-29", "1997-02-28", "1998-02-28", "1999-02-28"]);
  eq(expand(events[6], 3).map((d: string) => d.slice(5)), ["12-31", "01-31", "02-28"]);
});

Deno.test("výdaj splatný 30. nezačne v únoru a drží 30.", () => {
  const text = buildCalendar({
    items: [], people: [], subscriptions: [],
    expenses: [{ id: "e30", name: "Elektřina", amount: 1200, period: "mesic", due_day: 30, active: true }],
  }, new Date("2027-02-10T12:00:00Z"));
  const comp = new ICAL.Component(ICAL.parse(text));
  const ev = new ICAL.Event(comp.getFirstSubcomponent("vevent"));
  const it = ev.iterator();
  const out: string[] = [];
  for (let i = 0; i < 4; i++) out.push(it.next()!.toString());
  eq(out, ["2026-03-30", "2026-04-30", "2026-05-30", "2026-06-30"]);
});
