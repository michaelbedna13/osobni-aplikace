// Kalendář pro funkce (upozornění untrois-push, odběr a widget untrois-kalendar): výskyty záznamů, kdy na ně upozornit
// a přehled nejbližších věcí. Bez databáze, aby šel otestovat (kalendar_test.ts).
// Stejná pravidla opakování jako appka (src/modules/kalendar/data.ts). Dny jsou UTC půlnoci místního (pražského) data,
// „wall“ je pražský čas zapsaný jako UTC.

const cal = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const key = (d: Date) => d.toISOString().slice(0, 10);
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export interface Message {
  title: string;
  body: string;
  url: string;
}

export interface CalItem {
  id: string;
  kind: "pripominka" | "udalost";
  title: string;
  note: string | null;
  date: string;
  time: string | null;
  end_date?: string | null;
  end_time: string | null;
  repeat: "ne" | "den" | "tyden" | "mesic" | "rok";
  remind: number | null;
  done_through: string | null;
}

const parseKey = (s: string) => { const [y, m, d] = s.split("-").map(Number); return cal(y, m, d); };
const minutesOf = (t: string | null) => { if (!t) return 0; const [h, m] = t.split(":").map(Number); return h * 60 + m; };

/** n-tý výskyt; měsíční a roční drží konec měsíce (31. → 30. → 28.), 29. 2. slaví 28. 2. */
function nthDay(start: Date, repeat: CalItem["repeat"], n: number): Date {
  const y = start.getUTCFullYear(), m = start.getUTCMonth() + 1, d = start.getUTCDate();
  if (repeat === "den") return addDays(start, n);
  if (repeat === "tyden") return addDays(start, 7 * n);
  if (repeat === "mesic") { const yy = y + Math.floor((m - 1 + n) / 12), mm = ((m - 1 + n) % 12) + 1; return cal(yy, mm, Math.min(d, lastDay(yy, mm))); }
  if (repeat === "rok") return cal(y + n, m, Math.min(d, lastDay(y + n, m)));
  return start;
}

/** Dny výskytů záznamu v rozsahu [from, to]. */
export function calendarDays(item: Pick<CalItem, "date" | "repeat">, from: Date, to: Date): Date[] {
  const start = parseKey(item.date);
  if (item.repeat === "ne") return start >= from && start <= to ? [start] : [];
  const days = Math.round((from.getTime() - start.getTime()) / 86_400_000);
  const months = (from.getUTCFullYear() - start.getUTCFullYear()) * 12 + from.getUTCMonth() - start.getUTCMonth();
  let n = days <= 0 ? 0 : item.repeat === "den" ? days : item.repeat === "tyden" ? Math.floor(days / 7)
    : item.repeat === "mesic" ? Math.max(0, months - 1) : Math.max(0, from.getUTCFullYear() - start.getUTCFullYear() - 1);
  const out: Date[] = [];
  for (let guard = 0; guard < 1000; n++, guard++) {
    const day = nthDay(start, item.repeat, n);
    if (day > to) break;
    if (day >= from) out.push(day);
  }
  return out;
}

export const isDone = (item: CalItem, day: Date) => item.kind === "pripominka" && !!item.done_through && key(day) <= item.done_through;
export const hm = (t: string) => t.replace(/^0/, "");

/** Záznamy, jejichž čas upozornění nastal za posledních 30 minut (kontrola běží každých 5 minut). */
export function dueReminders(items: CalItem[], today: Date, wall: Date): { item: CalItem; day: Date }[] {
  const out: { item: CalItem; day: Date }[] = [];
  for (const item of items) {
    if (item.remind === null) continue;
    for (const day of calendarDays(item, addDays(today, -1), addDays(today, 15))) {
      if (isDone(item, day)) continue;
      const at = new Date(day.getTime() + (minutesOf(item.time) - item.remind) * 60_000);
      if (at <= wall && at.getTime() > wall.getTime() - 30 * 60_000) out.push({ item, day });
    }
  }
  return out;
}

const WEEKDAYS = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];

export function reminderMessage(item: CalItem, day: Date, today: Date): Message {
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const when = diff === 0 ? "Dnes" : diff === 1 ? "Zítra" : `${WEEKDAYS[day.getUTCDay()][0].toUpperCase()}${WEEKDAYS[day.getUTCDay()].slice(1)} ${day.getUTCDate()}. ${day.getUTCMonth() + 1}.`;
  const time = item.time ? ` v ${hm(item.time)}${item.end_time ? `–${hm(item.end_time)}` : ""}` : "";
  const note = item.note?.split("\n")[0];
  return {
    title: `${item.kind === "pripominka" ? "⏰" : "📅"} ${item.title}`,
    body: `${when}${time}${note ? ` · ${note}` : ""}`,
    url: `/m/kalendar?id=${item.id}`,
  };
}


// ---------- přehled nejbližších věcí (widget) ----------

/** Dnešek a „nástěnný“ čas v Praze (jako UTC), pro výpočty v místním čase záznamů. */
export function pragueNow(at = new Date()): { today: Date; wall: Date } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at).map((x) => [x.type, x.value]),
  );
  const today = cal(+p.year, +p.month, +p.day);
  return { today, wall: new Date(today.getTime() + (+p.hour * 60 + +p.minute) * 60_000) };
}

export interface PersonLite { id: string; name: string; birth_day: number | null; birth_month: number | null; birth_year: number | null; nameday: string | null }
export interface ExpenseLite { id: string; name: string; amount: number | string; period: string; due_day: number | null; active: boolean }
export interface SubscriptionLite { id: string; name: string; price: number | string; period: string; next_date: string; active: boolean }

export interface AgendaEntry {
  id: string;
  kind: "pripominka" | "udalost" | "narozeniny" | "svatek" | "platba";
  title: string;
  /** Den výskytu „YYYY-MM-DD“ (u probíhající vícedenní události den začátku). */
  date: string;
  time: string | null;
  end_time: string | null;
  /** Poslední den vícedenní události. */
  end_date: string | null;
  /** Neodškrtnutá připomínka z minulých dnů. */
  overdue: boolean;
  repeat: boolean;
  /** Krátký popisek u narozenin a plateb. */
  sub: string | null;
  /** Záznam v Kalendáři appky (pro odkaz), u cizích null. */
  item_id: string | null;
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const kc = (n: number | string) => `${Math.round(Number(n)).toLocaleString("cs-CZ")} Kč`;

/** Zmeškané připomínky (u opakované jen poslední), vlastní záznamy na `days` dní a narozeniny, svátky a platby na `extraDays`.
 *  Proběhlé dnešní události s časem (začátek víc než 30 min zpět) vynechá; neodškrtnutá připomínka zůstává. */
export function agenda(
  data: { items: CalItem[]; people: PersonLite[]; expenses: ExpenseLite[]; subscriptions: SubscriptionLite[] },
  today: Date, wall: Date, days = 14, extraDays = 7,
): AgendaEntry[] {
  const out: AgendaEntry[] = [];
  const end = addDays(today, days);
  for (const item of data.items) {
    const span = item.end_date ? Math.max(0, Math.round((parseKey(item.end_date).getTime() - parseKey(item.date).getTime()) / 86_400_000)) : 0;
    const base = { kind: item.kind, title: item.title, time: item.time, end_time: item.end_time, repeat: item.repeat !== "ne", sub: null, item_id: item.id };
    if (item.kind === "pripominka") {
      const missed = calendarDays(item, addDays(today, -60), addDays(today, -1)).filter((d) => !isDone(item, d)).pop();
      if (missed) out.push({ ...base, id: `${item.id}-${key(missed)}`, date: key(missed), end_date: null, overdue: true });
    }
    for (const day of calendarDays(item, addDays(today, -span), end)) {
      if (isDone(item, day)) continue;
      const last = addDays(day, span);
      if (last < today) continue;
      const start = new Date(day.getTime() + minutesOf(item.time) * 60_000);
      if (item.kind === "udalost" && item.time && !span && key(day) === key(today) && start.getTime() < wall.getTime() - 30 * 60_000) continue;
      out.push({ ...base, id: `${item.id}-${key(day)}`, date: key(day), end_date: span ? key(last) : null, overdue: false });
    }
  }
  const extraEnd = addDays(today, extraDays);
  const extra = (id: string, kind: AgendaEntry["kind"], title: string, sub: string, date: string, repeat: CalItem["repeat"]) => {
    for (const day of calendarDays({ date, repeat }, today, extraEnd)) {
      out.push({ id: `${id}-${key(day)}`, kind, title, date: key(day), time: null, end_time: null, end_date: null, overdue: false, repeat: true, sub, item_id: null });
    }
  };
  for (const p of data.people) {
    if (p.birth_month && p.birth_day) {
      for (const day of calendarDays({ date: `${p.birth_year ?? 2000}-${pad2(p.birth_month)}-${pad2(p.birth_day)}`, repeat: "rok" }, today, extraEnd)) {
        const age = p.birth_year ? day.getUTCFullYear() - p.birth_year : null;
        out.push({ id: `nar-${p.id}-${key(day)}`, kind: "narozeniny", title: age ? `${p.name} (${age})` : p.name, date: key(day), time: null, end_time: null, end_date: null, overdue: false, repeat: true, sub: "Narozeniny", item_id: null });
      }
    }
    if (p.nameday) extra(`sv-${p.id}`, "svatek", p.name, "Svátek", `2000-${p.nameday}`, "rok");
  }
  for (const e of data.expenses) {
    if (e.active && e.period === "mesic" && e.due_day) extra(`vy-${e.id}`, "platba", e.name, `Platba ${kc(e.amount)}`, `2000-01-${pad2(e.due_day)}`, "mesic");
  }
  for (const s of data.subscriptions) {
    if (s.active) extra(`pr-${s.id}`, "platba", s.name, `Předplatné ${kc(s.price)}`, s.next_date, s.period === "tyden" ? "tyden" : s.period === "rok" ? "rok" : "mesic");
  }
  const own = (e: AgendaEntry) => (e.item_id ? 0 : 1);
  return out.sort((a, b) =>
    Number(b.overdue) - Number(a.overdue) || a.date.localeCompare(b.date) || (a.time === null ? -1 : 0) - (b.time === null ? -1 : 0)
    || (a.time ?? "").localeCompare(b.time ?? "") || own(a) - own(b) || a.title.localeCompare(b.title, "cs"),
  ).slice(0, 40);
}
