import { describe, expect, it } from "vitest";
import { buildAgenda, newCalItem, notifyAt, occurrences, paymentEntries, peopleEntries, toggleDone, upcoming, whenLabel, type CalItem } from "./data";
import type { Person } from "../lide/data";
import type { Expense, Subscription } from "../finance/data";

const item = (p: Partial<CalItem>): CalItem => ({
  ...newCalItem({ kind: "udalost", title: "Test", note: null, date: "2026-12-14", time: null, end_date: null, end_time: null, repeat: "ne", remind: null }),
  ...p,
});
const keys = (list: { key: string }[]) => list.map((o) => o.key);
const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);

describe("výskyty", () => {
  it("jednorázový záznam jen ve svůj den", () => {
    expect(keys(occurrences(item({}), d(2026, 12, 1), d(2026, 12, 31)))).toEqual(["2026-12-14"]);
    expect(occurrences(item({}), d(2026, 12, 15), d(2026, 12, 31))).toEqual([]);
  });

  it("týdenní a denní opakování v rozsahu", () => {
    expect(keys(occurrences(item({ repeat: "tyden" }), d(2026, 12, 20), d(2027, 1, 5)))).toEqual(["2026-12-21", "2026-12-28", "2027-01-04"]);
    expect(keys(occurrences(item({ repeat: "den", date: "2025-01-01" }), d(2026, 12, 14), d(2026, 12, 15)))).toEqual(["2026-12-14", "2026-12-15"]);
  });

  it("měsíční drží konec měsíce, roční 29. 2. slaví 28. 2.", () => {
    expect(keys(occurrences(item({ repeat: "mesic", date: "2026-01-31" }), d(2026, 1, 1), d(2026, 4, 30)))).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
    expect(keys(occurrences(item({ repeat: "rok", date: "2024-02-29" }), d(2025, 1, 1), d(2028, 12, 31)))).toEqual(["2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
  });

  it("vícedenní událost zasahuje i do rozsahu, který začíná až po jejím začátku", () => {
    const chata = item({ date: "2026-12-11", end_date: "2026-12-13" });
    const [o] = occurrences(chata, d(2026, 12, 12), d(2026, 12, 12));
    expect(o.key).toBe("2026-12-11");
    expect(o.lastDay).toEqual(d(2026, 12, 13));
  });

  it("upozornění: s časem minuty předem, celodenní od půlnoci", () => {
    const [timed] = occurrences(item({ time: "14:30", remind: 60 }), d(2026, 12, 14), d(2026, 12, 14));
    expect(notifyAt(timed)).toEqual(d(2026, 12, 14, 13, 30));
    const [morning] = occurrences(item({ remind: -480 }), d(2026, 12, 14), d(2026, 12, 14));
    expect(notifyAt(morning)).toEqual(d(2026, 12, 14, 8));
    const [eve] = occurrences(item({ remind: 360 }), d(2026, 12, 14), d(2026, 12, 14));
    expect(notifyAt(eve)).toEqual(d(2026, 12, 13, 18));
  });
});

describe("odškrtávání", () => {
  it("opakovaná připomínka: odškrtnutí platí i pro starší, zrušení vrátí předchozí", () => {
    const r = item({ kind: "pripominka", repeat: "den", date: "2026-12-10" });
    const [o12] = occurrences(r, d(2026, 12, 12), d(2026, 12, 12));
    const doneItem = toggleDone(o12);
    expect(doneItem.done_through).toBe("2026-12-12");
    const list = occurrences(doneItem, d(2026, 12, 10), d(2026, 12, 13));
    expect(list.map((o) => o.done)).toEqual([true, true, true, false]);
    const back = toggleDone(list[2]);
    expect(back.done_through).toBe("2026-12-11");
  });

  it("jednorázová připomínka", () => {
    const r = item({ kind: "pripominka" });
    const [o] = occurrences(r, d(2026, 12, 14), d(2026, 12, 14));
    expect(toggleDone(o).done_through).toBe("2026-12-14");
    const [done] = occurrences(toggleDone(o), d(2026, 12, 14), d(2026, 12, 14));
    expect(toggleDone(done).done_through).toBeNull();
  });
});

describe("seznam", () => {
  const now = d(2026, 12, 14, 10);

  it("zmeškané jen neodškrtnuté připomínky, u opakované jen poslední", () => {
    const daily = item({ id: "a", kind: "pripominka", repeat: "den", date: "2026-12-01", done_through: "2026-12-05" });
    const once = item({ id: "b", kind: "pripominka", date: "2026-12-10" });
    const event = item({ id: "c", date: "2026-12-12" });
    const a = buildAgenda([daily, once, event], [], now);
    expect(a.overdue.map((e) => `${e.occ!.item.id} ${e.occ!.key}`)).toEqual(["b 2026-12-10", "a 2026-12-13"]);
    expect(a.today.map((e) => e.occ!.item.id)).toEqual(["a"]);
  });

  it("sekce podle dnů a řazení: celodenní napřed, pak čas", () => {
    const a = buildAgenda([
      item({ id: "zubar", date: "2026-12-14", time: "14:30" }),
      item({ id: "rano", date: "2026-12-14", time: "08:00" }),
      item({ id: "cely", date: "2026-12-14" }),
      item({ id: "zitra", date: "2026-12-15" }),
      item({ id: "patek", date: "2026-12-18" }),
      item({ id: "pozdeji", date: "2027-01-20" }),
    ], [], now);
    expect(a.today.map((e) => e.occ!.item.id)).toEqual(["cely", "rano", "zubar"]);
    expect(a.tomorrow.map((e) => e.occ!.item.id)).toEqual(["zitra"]);
    expect(a.week.map((e) => e.occ!.item.id)).toEqual(["patek"]);
    expect(a.later.map((e) => e.occ!.item.id)).toEqual(["pozdeji"]);
  });

  it("později ukáže opakovaný záznam jen jednou", () => {
    const a = buildAgenda([item({ id: "florbal", date: "2026-12-14", repeat: "tyden" })], [], now, 60);
    expect(a.week.length + a.today.length).toBe(1);
    expect(a.later.map((e) => e.occ!.key)).toEqual(["2026-12-21"]);
  });

  it("co tě čeká: proběhlá dnešní událost ne, neodškrtnutá připomínka ano", () => {
    const list = upcoming([
      item({ id: "rano", date: "2026-12-14", time: "08:00" }),
      item({ id: "ukol", kind: "pripominka", date: "2026-12-14", time: "09:00" }),
      item({ id: "zubar", date: "2026-12-14", time: "14:30" }),
    ], [], now);
    expect(list.map((e) => e.occ!.item.id)).toEqual(["ukol", "zubar"]);
    expect(whenLabel(list[1], now)).toBe("dnes 14:30");
    expect(whenLabel(list[1], d(2026, 12, 14, 14))).toBe("za 30 min");
  });
});

describe("z ostatních modulů", () => {
  it("narozeniny s věkem a svátky", () => {
    const people = [{ id: "p", name: "Anna", birth_day: 15, birth_month: 12, birth_year: 1990, nameday: "07-26", note: null, created_at: "" }] as Person[];
    const list = peopleEntries(people, d(2026, 12, 1), d(2027, 7, 31));
    expect(list.map((e) => `${e.source} ${e.title} ${e.day.getDate()}.${e.day.getMonth() + 1}.`)).toEqual(["narozeniny Anna (36) 15.12.", "svatek Anna 26.7."]);
  });

  it("platby: měsíční výdaj se dnem splatnosti a obnovy předplatného", () => {
    const exps = [{ id: "e", name: "Nájem", amount: 15000, period: "mesic", due_day: 31, note: null, active: true, created_at: "" }] as Expense[];
    const subs = [{ id: "s", name: "Spotify", price: 199, period: "mesic", next_date: "2026-11-20", note: null, active: true, created_at: "" }] as Subscription[];
    const list = paymentEntries(exps, subs, d(2027, 2, 1), d(2027, 2, 28));
    expect(list.map((e) => `${e.title} ${e.day.getDate()}.`)).toEqual(["Nájem 28.", "Spotify 20."]);
  });
});
