// Kalendář: připomínky (odškrtávají se) a události (proběhnou), s opakováním a upozorněním.
// Výskyty se počítají v místním čase; k vlastním záznamům se přidávají narozeniny, svátky a platby z ostatních modulů.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createStore } from "../../lib/db";
import { addDays, startOfDay } from "../../lib/dates";
import { supabase } from "../../lib/supabase";
import type { Person } from "../lide/data";
import type { Expense, Subscription } from "../finance/data";

export type ItemKind = "pripominka" | "udalost";
export type Repeat = "ne" | "den" | "tyden" | "mesic" | "rok";

export interface CalItem {
  id: string;
  kind: ItemKind;
  title: string;
  note: string | null;
  /** Den začátku „YYYY-MM-DD“ (místní). */
  date: string;
  /** „HH:MM“, nebo null = celý den. */
  time: string | null;
  /** Poslední den vícedenní události, nebo null. */
  end_date: string | null;
  /** Konec v čase „HH:MM“, nebo null. */
  end_time: string | null;
  repeat: Repeat;
  /** Upozornění: minut před začátkem (celodenní od půlnoci, záporné = v ten den), null = žádné. */
  remind: number | null;
  /** Odškrtnuté výskyty připomínky: všechny do tohoto dne včetně. */
  done_through: string | null;
  created_at: string;
}

export const KIND_NAMES: Record<ItemKind, string> = { pripominka: "Připomínka", udalost: "Událost" };

export const REPEAT_NAMES: Record<Repeat, string> = { ne: "Neopakovat", den: "Každý den", tyden: "Každý týden", mesic: "Každý měsíc", rok: "Každý rok" };

/** Upozornění u záznamu s časem (minut předem). */
export const REMIND_TIMED: [number | null, string][] = [
  [null, "Bez upozornění"], [0, "V čas"], [5, "5 min předem"], [15, "15 min předem"], [30, "30 min předem"],
  [60, "1 h předem"], [120, "2 h předem"], [1440, "Den předem"],
];

/** Upozornění u celodenního záznamu (od půlnoci; záporné = v ten den). */
export const REMIND_ALLDAY: [number | null, string][] = [
  [null, "Bez upozornění"], [-480, "V ten den v 8:00"], [360, "Den předem v 18:00"], [1800, "2 dny předem v 18:00"], [9000, "Týden předem v 18:00"],
];

/** Výchozí upozornění: připomínka s časem v čas, událost s časem hodinu předem, celodenní ráno v ten den. */
export const defaultRemind = (kind: ItemKind, timed: boolean): number => (timed ? (kind === "pripominka" ? 0 : 60) : -480);

export function remindLabel(item: Pick<CalItem, "remind" | "time">): string {
  const list = item.time ? REMIND_TIMED : REMIND_ALLDAY;
  return list.find(([v]) => v === item.remind)?.[1] ?? (item.remind === null ? "Bez upozornění" : `${item.remind} min předem`);
}

// ---------- data a čas ----------

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const lastDay = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000);

/** Datum s časem „HH:MM“ (nebo půlnocí). */
export function withTime(day: Date, time: string | null): Date {
  const [h, m] = (time ?? "00:00").split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

/** n-tý výskyt (0 = první). Měsíční a roční drží konec měsíce (31. → 30. → 28.), 29. 2. slaví 28. 2. */
function nth(start: Date, repeat: Repeat, n: number): Date {
  const y = start.getFullYear(), m = start.getMonth(), d = start.getDate();
  switch (repeat) {
    case "den": return new Date(y, m, d + n);
    case "tyden": return new Date(y, m, d + 7 * n);
    case "mesic": {
      const yy = y + Math.floor((m + n) / 12), mm = (m + n) % 12;
      return new Date(yy, mm, Math.min(d, lastDay(yy, mm)));
    }
    case "rok": return new Date(y + n, m, Math.min(d, lastDay(y + n, m)));
    default: return start;
  }
}

/** Index prvního výskytu, který může zasahovat do dne `from` (odhad zdola, pak se dojde krokem). */
function firstIndex(start: Date, repeat: Repeat, from: Date): number {
  const days = daysBetween(start, from);
  if (days <= 0) return 0;
  switch (repeat) {
    case "den": return days;
    case "tyden": return Math.floor(days / 7);
    case "mesic": return Math.max(0, (from.getFullYear() - start.getFullYear()) * 12 + from.getMonth() - start.getMonth() - 1);
    case "rok": return Math.max(0, from.getFullYear() - start.getFullYear() - 1);
    default: return 0;
  }
}

export interface Occurrence {
  item: CalItem;
  /** Den výskytu (půlnoc). */
  day: Date;
  key: string;
  /** Začátek (den + čas). */
  at: Date;
  /** Poslední den vícedenní události. */
  lastDay: Date | null;
  /** Odškrtnutá připomínka. */
  done: boolean;
}

/** Výskyty záznamu, které zasahují do dnů [from, to] (včetně). */
export function occurrences(item: CalItem, from: Date, to: Date): Occurrence[] {
  const start = parseDay(item.date);
  const span = item.end_date ? Math.max(0, daysBetween(start, parseDay(item.end_date))) : 0;
  const f = startOfDay(addDays(from, -span)), t = startOfDay(to);
  const out: Occurrence[] = [];
  const make = (day: Date): Occurrence => {
    const key = dayKey(day);
    return {
      item, day, key, at: withTime(day, item.time), lastDay: span ? addDays(day, span) : null,
      done: item.kind === "pripominka" && !!item.done_through && key <= item.done_through,
    };
  };
  if (item.repeat === "ne") {
    if (start >= f && start <= t) out.push(make(start));
    return out;
  }
  for (let n = firstIndex(start, item.repeat, f), guard = 0; guard < 1000; n++, guard++) {
    const day = nth(start, item.repeat, n);
    if (day > t) break;
    if (day >= f) out.push(make(day));
  }
  return out;
}

/** Kdy upozornit na výskyt (null = bez upozornění). */
export const notifyAt = (o: Occurrence): Date | null =>
  o.item.remind === null ? null : new Date(o.at.getTime() - o.item.remind * 60_000);

// ---------- odškrtávání ----------

/** Předchozí výskyt před dnem (pro zrušení odškrtnutí opakované připomínky). */
function previousKey(item: CalItem, day: Date): string | null {
  if (item.repeat === "ne") return null;
  const before = occurrences(item, parseDay(item.date), addDays(day, -1));
  return before.length ? before[before.length - 1].key : null;
}

/** Odškrtne (nebo vrátí) výskyt připomínky; odškrtnutí platí i pro starší výskyty. */
export function toggleDone(o: Occurrence): CalItem {
  const { item } = o;
  if (!o.done) return { ...item, done_through: item.done_through && item.done_through > o.key ? item.done_through : o.key };
  return { ...item, done_through: previousKey(item, o.day) };
}

// ---------- záznamy z ostatních modulů ----------

export type Source = "vlastni" | "narozeniny" | "svatek" | "platba";

/** Jeden řádek v kalendáři: vlastní výskyt, nebo narozeniny / svátek / platba z jiného modulu (jen ke čtení). */
export interface Entry {
  id: string;
  source: Source;
  title: string;
  day: Date;
  /** „HH:MM“, nebo null = celý den. */
  time: string | null;
  at: Date;
  sub?: string;
  href?: string;
  occ?: Occurrence;
}

const pseudo = (id: string, date: string, repeat: Repeat): CalItem => ({
  id, kind: "udalost", title: "", note: null, date, time: null, end_date: null, end_time: null, repeat, remind: null, done_through: null, created_at: "",
});

const md = (m: number, d: number, y = 2000) => `${y}-${pad(m)}-${pad(d)}`;

/** Narozeniny a svátky lidí v rozsahu dnů. */
export function peopleEntries(people: Person[], from: Date, to: Date): Entry[] {
  const out: Entry[] = [];
  for (const p of people) {
    if (p.birth_month && p.birth_day) {
      for (const o of occurrences(pseudo(p.id, md(p.birth_month, p.birth_day, p.birth_year ?? 2000), "rok"), from, to)) {
        const age = p.birth_year ? o.day.getFullYear() - p.birth_year : null;
        out.push({ id: `nar-${p.id}-${o.key}`, source: "narozeniny", title: `${p.name}${age ? ` (${age})` : ""}`, day: o.day, time: null, at: o.at, sub: "Narozeniny", href: `/m/lide/${p.id}` });
      }
    }
    if (p.nameday) {
      const [m, d] = p.nameday.split("-").map(Number);
      for (const o of occurrences(pseudo(p.id, md(m, d), "rok"), from, to)) {
        out.push({ id: `sv-${p.id}-${o.key}`, source: "svatek", title: p.name, day: o.day, time: null, at: o.at, sub: "Svátek", href: `/m/lide/${p.id}` });
      }
    }
  }
  return out;
}

const kc = (n: number) => `${Math.round(n).toLocaleString("cs-CZ")} Kč`;

/** Platby: měsíční výdaje se dnem splatnosti a obnovy předplatného. */
export function paymentEntries(exps: Expense[], subs: Subscription[], from: Date, to: Date): Entry[] {
  const out: Entry[] = [];
  for (const e of exps) {
    if (!e.active || e.period !== "mesic" || !e.due_day) continue;
    for (const o of occurrences(pseudo(e.id, md(1, e.due_day), "mesic"), from, to)) {
      out.push({ id: `vy-${e.id}-${o.key}`, source: "platba", title: e.name, day: o.day, time: null, at: o.at, sub: `Platba ${kc(e.amount)}`, href: "/m/finance" });
    }
  }
  for (const s of subs) {
    if (!s.active) continue;
    const repeat: Repeat = s.period === "tyden" ? "tyden" : s.period === "rok" ? "rok" : "mesic";
    for (const o of occurrences(pseudo(s.id, s.next_date, repeat), from, to)) {
      out.push({ id: `pr-${s.id}-${o.key}`, source: "platba", title: s.name, day: o.day, time: null, at: o.at, sub: `Předplatné ${kc(s.price)}`, href: "/m/finance" });
    }
  }
  return out;
}

/** Vlastní výskyty jako řádky. */
export function itemEntries(items: CalItem[], from: Date, to: Date): Entry[] {
  return items.flatMap((item) => occurrences(item, from, to).map((o) => ({
    id: `${item.id}-${o.key}`, source: "vlastni" as const, title: item.title, day: o.day, time: item.time, at: o.at, occ: o,
  })));
}

/** Řazení: den, celodenní napřed, pak čas, pak vlastní před cizími. */
export const byTime = (a: Entry, b: Entry) =>
  a.day.getTime() - b.day.getTime() || (a.time === null ? -1 : 0) - (b.time === null ? -1 : 0) || a.at.getTime() - b.at.getTime()
  || (a.source === "vlastni" ? -1 : 0) - (b.source === "vlastni" ? -1 : 0) || a.title.localeCompare(b.title, "cs");

export interface Agenda {
  /** Neodškrtnuté připomínky z minulých dnů (u opakované jen poslední zmeškaný výskyt). */
  overdue: Entry[];
  today: Entry[];
  tomorrow: Entry[];
  /** Další dny do týdne. */
  week: Entry[];
  /** Dál do `horizon` dnů (opakovaný záznam jen jednou, nejbližší výskyt). */
  later: Entry[];
  /** Odškrtnuté připomínky za posledních 30 dní (nejnovější první). */
  done: Entry[];
}

/** Rozdělení záznamů do sekcí seznamu. Proběhlé události a odškrtnuté připomínky se do budoucích sekcí nedávají. */
export function buildAgenda(items: CalItem[], extra: Entry[], now = new Date(), horizon = 90): Agenda {
  const today = startOfDay(now);
  const past = itemEntries(items, addDays(today, -60), addDays(today, -1));
  const overdue = new Map<string, Entry>();
  for (const e of past) {
    if (e.occ?.item.kind !== "pripominka" || e.occ.done) continue;
    const prev = overdue.get(e.occ.item.id);
    if (!prev || prev.day < e.day) overdue.set(e.occ.item.id, e);
  }
  const future = [...itemEntries(items, today, addDays(today, horizon)), ...extra.filter((e) => e.day >= today && e.day <= addDays(today, horizon))].sort(byTime);
  const open = future.filter((e) => !e.occ?.done);
  const at = (from: number, to: number) => open.filter((e) => { const d = daysBetween(today, e.day); return d >= from && d <= to; });
  const done = [...past, ...itemEntries(items, today, addDays(today, 1))]
    .filter((e) => e.occ?.done && e.day >= addDays(today, -30))
    .sort((a, b) => b.day.getTime() - a.day.getTime());
  return {
    overdue: [...overdue.values()].sort(byTime),
    today: at(0, 0),
    tomorrow: at(1, 1),
    week: at(2, 6),
    // později jen první výskyt opakovaného záznamu, ať týdenní florbal nezaplní celý seznam
    later: at(7, horizon).filter((e, i, list) => !e.occ || e.occ.item.repeat === "ne" || list.findIndex((x) => x.occ?.item.id === e.occ!.item.id) === i),
    done,
  };
}

/** Co tě čeká: zmeškané připomínky a nejbližší neodškrtnuté záznamy od teď (proběhlé dnešní s časem vynechá). */
export function upcoming(items: CalItem[], extra: Entry[], now = new Date(), limit = 3, days = 7): Entry[] {
  const a = buildAgenda(items, extra, now, days);
  // proběhlé dnešní události vynechá, neodškrtnutá připomínka zůstává, i když její čas minul
  const ahead = [...a.today, ...a.tomorrow, ...a.week]
    .filter((e) => e.time === null || e.occ?.item.kind === "pripominka" || e.at.getTime() >= now.getTime() - 15 * 60_000);
  return [...a.overdue, ...ahead].slice(0, limit);
}

// ---------- popisky ----------

/** „14:30“, „14:30–15:30“, „celý den“, u vícedenní „do Ne 15. 12.“. */
export function timeLabel(e: Entry): string {
  const item = e.occ?.item;
  const range = e.time ? (item?.end_time ? `${e.time}–${item.end_time}` : e.time) : "celý den";
  return e.occ?.lastDay ? `${range} · do ${e.occ.lastDay.toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" })}` : range;
}

/** Kdy vzhledem k teď: „za 25 min“, „dnes 14:30“, „dnes“, „zítra 9:00“, „čt 18. 12.“, „před 2 dny“. */
export function whenLabel(e: Entry, now = new Date()): string {
  const d = daysBetween(now, e.day);
  if (d < 0) return d === -1 ? "včera" : `před ${-d} dny`;
  if (d === 0) {
    if (!e.time) return "dnes";
    const min = Math.round((e.at.getTime() - now.getTime()) / 60_000);
    if (min < -15) return `dnes ${e.time}`;
    if (min <= 0) return "teď";
    if (min < 60) return `za ${min} min`;
    return `dnes ${e.time}`;
  }
  if (d === 1) return e.time ? `zítra ${e.time}` : "zítra";
  const date = e.day.toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
  return e.time ? `${date} ${e.time}` : date;
}

export const repeatShort: Record<Repeat, string> = { ne: "", den: "denně", tyden: "týdně", mesic: "měsíčně", rok: "ročně" };

// ---------- úložiště ----------

const store = createStore<CalItem>("calendar_items", "created_at");
const KEY = ["calendar_items"];
const EPOCH = "1970-01-01T00:00:00.000Z";

export const useCalendar = () => useQuery({ queryKey: KEY, queryFn: () => store.list(EPOCH) });

function useItemsMutation<V>(fn: (vars: V) => Promise<void>, apply: (list: CalItem[], vars: V) => CalItem[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onMutate: async (vars: V) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<CalItem[]>(KEY);
      queryClient.setQueryData<CalItem[]>(KEY, (l = []) => apply(l, vars));
      return { previous };
    },
    onError: (_e, _v, context) => queryClient.setQueryData(KEY, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export const useAddCalItem = () => useItemsMutation<CalItem>((i) => store.insert(i), (l, i) => [i, ...l]);
export const useUpdateCalItem = () =>
  useItemsMutation<CalItem>(({ id, created_at: _c, ...patch }) => store.update(id, patch), (l, i) => l.map((x) => (x.id === i.id ? i : x)));
export const useDeleteCalItem = () => useItemsMutation<string>((id) => store.remove(id), (l, id) => l.filter((x) => x.id !== id));

export function newCalItem(fields: Omit<CalItem, "id" | "created_at" | "done_through">): CalItem {
  return { ...fields, id: crypto.randomUUID(), done_through: null, created_at: new Date().toISOString() };
}

// ---------- odběr do Kalendáře v iPhonu ----------

const FEED_URL = `${(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ""}/functions/v1/untrois-kalendar`;

/** Adresa odběru (webcal://…) s tajným klíčem z user_settings.calendar_token; jde vyměnit. */
export function useCalendarFeed() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["calendar_token"],
    enabled: !!supabase,
    queryFn: async () => {
      const { data: { user } } = await supabase!.auth.getUser();
      if (!user) return null;
      const read = () => supabase!.from("user_settings").select("calendar_token").eq("user_id", user.id).maybeSingle();
      let { data, error } = await read();
      if (error) throw error;
      if (!data) {
        // řádek s nastavením ještě neexistuje – vytvoří se s novým klíčem
        const ins = await supabase!.from("user_settings").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
        if (ins.error) throw ins.error;
        ({ data, error } = await read());
        if (error) throw error;
      }
      return (data?.calendar_token as string | undefined) ?? null;
    },
  });
  const regenerate = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase!.auth.getUser();
      if (!user) throw new Error("Nejsi přihlášený");
      const { error } = await supabase!.from("user_settings").update({ calendar_token: crypto.randomUUID() }).eq("user_id", user.id);
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["calendar_token"] }),
  });
  const token = query.data ?? null;
  const https = token ? `${FEED_URL}?t=${token}` : null;
  return {
    https,
    webcal: https?.replace(/^https:/, "webcal:") ?? null,
    error: query.error ?? regenerate.error,
    loading: query.isPending && !!supabase,
    regenerate: () => regenerate.mutate(),
  };
}
