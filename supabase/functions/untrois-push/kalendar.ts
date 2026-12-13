// Kalendář pro upozornění: výskyty záznamů a kdy na ně upozornit. Bez databáze, aby šel otestovat (kalendar_test.ts).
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

