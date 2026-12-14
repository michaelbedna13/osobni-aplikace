// deno test supabase/functions/_shared/kalendar_test.ts
import { agenda, calendarDays, dueReminders, pragueNow, reminderMessage, type CalItem } from "./kalendar.ts";

const eq = (a: unknown, b: unknown) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`čekal jsem ${JSON.stringify(b)}, je ${JSON.stringify(a)}`);
};
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const wall = (s: string) => new Date(`${s}:00Z`);
const item = (p: Partial<CalItem>): CalItem => ({
  id: "x", kind: "udalost", title: "Zubař", note: null, date: "2026-12-14", time: null, end_time: null, repeat: "ne", remind: null, done_through: null, ...p,
});
const keys = (list: Date[]) => list.map((d) => d.toISOString().slice(0, 10));

Deno.test("opakování drží konec měsíce jako appka", () => {
  eq(keys(calendarDays(item({ date: "2026-01-31", repeat: "mesic" }), day("2026-01-01"), day("2026-04-30"))), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  eq(keys(calendarDays(item({ date: "2024-02-29", repeat: "rok" }), day("2025-01-01"), day("2028-12-31"))), ["2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
  eq(keys(calendarDays(item({ date: "2026-12-14", repeat: "tyden" }), day("2026-12-20"), day("2027-01-05"))), ["2026-12-21", "2026-12-28", "2027-01-04"]);
});

Deno.test("upozornění hodinu předem přijde v okně 30 minut, ne dřív ani pozdě", () => {
  const zubar = item({ time: "14:30", remind: 60 });
  const today = day("2026-12-14");
  eq(dueReminders([zubar], today, wall("2026-12-14T13:29")).length, 0);
  eq(dueReminders([zubar], today, wall("2026-12-14T13:30")).length, 1);
  eq(dueReminders([zubar], today, wall("2026-12-14T13:55")).length, 1);
  eq(dueReminders([zubar], today, wall("2026-12-14T14:05")).length, 0);
});

Deno.test("celodenní: v ten den v 8:00 a den předem v 18:00", () => {
  eq(dueReminders([item({ remind: -480 })], day("2026-12-14"), wall("2026-12-14T08:00")).length, 1);
  const eve = dueReminders([item({ remind: 360 })], day("2026-12-13"), wall("2026-12-13T18:00"));
  eq(keys(eve.map((r) => r.day)), ["2026-12-14"]);
});

Deno.test("odškrtnutá připomínka a záznam bez upozornění nic nepošlou", () => {
  const daily = item({ kind: "pripominka", repeat: "den", date: "2026-12-01", time: "09:00", remind: 0, done_through: "2026-12-14" });
  eq(dueReminders([daily], day("2026-12-14"), wall("2026-12-14T09:00")).length, 0);
  eq(dueReminders([daily], day("2026-12-15"), wall("2026-12-15T09:00")).length, 1);
  eq(dueReminders([item({ time: "09:00" })], day("2026-12-14"), wall("2026-12-14T09:00")).length, 0);
});

Deno.test("text upozornění", () => {
  const today = day("2026-12-14");
  eq(reminderMessage(item({ time: "09:05", end_time: "10:00", note: "Vzít kartičku\ndalší řádek" }), today, today), {
    title: "📅 Zubař", body: "Dnes v 9:05–10:00 · Vzít kartičku", url: "/m/kalendar?id=x",
  });
  eq(reminderMessage(item({ kind: "pripominka", title: "Vrátit knihu" }), day("2026-12-15"), today).body, "Zítra");
  eq(reminderMessage(item({}), day("2026-12-18"), today).body, "Pátek 18. 12.");
});

Deno.test("pražský čas: letní i zimní posun", () => {
  const z = pragueNow(new Date("2026-12-14T22:30:00Z"));
  eq([z.today.toISOString().slice(0, 10), z.wall.toISOString().slice(11, 16)], ["2026-12-14", "23:30"]);
  const l = pragueNow(new Date("2026-07-01T22:30:00Z"));
  eq([l.today.toISOString().slice(0, 10), l.wall.toISOString().slice(11, 16)], ["2026-07-02", "00:30"]);
});

Deno.test("přehled pro widget: zmeškané nahoře, proběhlé pryč, narozeniny a platby", () => {
  const list = agenda({
    items: [
      item({ id: "a", kind: "pripominka", title: "Zaplatit", date: "2026-12-10", time: "09:00" }),
      item({ id: "b", title: "Zubař", time: "08:00" }),
      item({ id: "c", title: "Kino", time: "19:00" }),
      item({ id: "d", kind: "pripominka", title: "Hotovo", date: "2026-12-12", done_through: "2026-12-12" }),
      item({ id: "e", title: "Hory", date: "2026-12-13", end_date: "2026-12-15" }),
      item({ id: "f", kind: "pripominka", title: "Koš", date: "2026-12-07", repeat: "tyden" }),
    ],
    people: [{ id: "p", name: "Jana", birth_day: 16, birth_month: 12, birth_year: 1990, nameday: "12-18" }],
    expenses: [{ id: "x", name: "Nájem", amount: 12000, period: "mesic", due_day: 15, active: true }],
    subscriptions: [{ id: "s", name: "Hudba", price: 169, period: "mesic", next_date: "2027-01-02", active: false }],
  }, day("2026-12-14"), wall("2026-12-14T10:00"));
  eq(list.filter((e) => e.overdue).map((e) => `${e.title} ${e.date}`), ["Koš 2026-12-07", "Zaplatit 2026-12-10"]);
  eq(list.filter((e) => e.date <= "2026-12-16" && !e.overdue).map((e) => e.title), ["Hory", "Koš", "Kino", "Nájem", "Jana (36)"]);
  eq(list.find((e) => e.title === "Hory")?.end_date, "2026-12-15");
  eq(list.find((e) => e.kind === "platba")?.sub, "Platba 12\u00a0000 Kč");
  eq(list.some((e) => e.title === "Zubař" || e.title === "Hotovo" || e.title === "Hudba"), false);
  eq(list.find((e) => e.kind === "svatek")?.date, "2026-12-18");
});
