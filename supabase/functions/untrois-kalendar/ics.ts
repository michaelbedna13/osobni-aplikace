// Kalendář untrois jako .ics pro odběr v iPhonu: vlastní záznamy, narozeniny, svátky a platby.
// Bez databáze, aby šel otestovat (ics_test.ts). Časy jsou pražské (TZID=Europe/Prague), celodenní jako datum.

export interface CalItem {
  id: string;
  kind: "pripominka" | "udalost";
  title: string;
  note: string | null;
  date: string;
  time: string | null;
  end_date: string | null;
  end_time: string | null;
  repeat: "ne" | "den" | "tyden" | "mesic" | "rok";
  done_through: string | null;
}

export interface Person {
  id: string;
  name: string;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  nameday: string | null;
}

export interface Expense {
  id: string;
  name: string;
  amount: number | string;
  period: string;
  due_day: number | null;
  active: boolean;
}

export interface Subscription {
  id: string;
  name: string;
  price: number | string;
  period: "tyden" | "mesic" | "rok";
  next_date: string;
  active: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (s: string) => s.replace(/-/g, "");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const nextDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`;
};
const addMinutes = (date: string, time: string, minutes: number) => {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, h, mi + minutes));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`;
};
const kc = (n: number | string) => `${Math.round(Number(n)).toLocaleString("cs-CZ")} Kč`;

/** Text pro .ics: zpětné lomítko, středník, čárka a konec řádku se escapují. */
export const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Zalomení řádku po 75 bajtech (UTF-8), pokračování začíná mezerou. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "", bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

/** Měsíční den: 31. = poslední den měsíce (jako appka: 31. → 30. → 28.). 29. a 30. kalendáře v únoru vynechají
 *  (appka ukáže 28. 2.); přesnější zápis s BYSETPOS iPhone i další kalendáře nečtou spolehlivě. */
const monthDay = (d: number) => (d >= 31 ? ";BYMONTHDAY=-1" : "");

/** Opakování: měsíční drží konec měsíce, roční 29. 2. slaví poslední den února (28. 2. v nepřestupném roce). */
function rrule(repeat: CalItem["repeat"], date: string): string | null {
  const [, m, d] = date.split("-").map(Number);
  if (repeat === "den") return "RRULE:FREQ=DAILY";
  if (repeat === "tyden") return "RRULE:FREQ=WEEKLY";
  if (repeat === "mesic") return `RRULE:FREQ=MONTHLY${monthDay(d)}`;
  if (repeat === "rok") return m === 2 && d === 29 ? "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "RRULE:FREQ=YEARLY";
  return null;
}

const TIMEZONE = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Prague",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

export function buildCalendar(
  data: { items: CalItem[]; people: Person[]; expenses: Expense[]; subscriptions: Subscription[] },
  now = new Date(),
): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//untrois//Kalendar//CS", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:untrois", "X-WR-TIMEZONE:Europe/Prague", "X-APPLE-CALENDAR-COLOR:#FF7D6B",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H", ...TIMEZONE,
  ];
  const event = (uid: string, props: (string | null | false)[]) =>
    lines.push("BEGIN:VEVENT", `UID:${uid}@untrois`, `DTSTAMP:${stamp}`, ...props.filter((p): p is string => !!p), "END:VEVENT");

  for (const i of data.items) {
    const done = i.kind === "pripominka" && i.repeat === "ne" && !!i.done_through && i.done_through >= i.date;
    const summary = `${i.kind === "pripominka" ? (done ? "✓ " : "⏰ ") : ""}${i.title}`;
    const timing = i.time
      ? [
        `DTSTART;TZID=Europe/Prague:${addMinutes(i.date, i.time, 0)}`,
        `DTEND;TZID=Europe/Prague:${i.end_time && i.end_time > i.time ? addMinutes(i.date, i.end_time, 0) : addMinutes(i.date, i.time, i.kind === "pripominka" ? 15 : 60)}`,
      ]
      : [`DTSTART;VALUE=DATE:${ymd(i.date)}`, `DTEND;VALUE=DATE:${nextDay(i.end_date && i.end_date > i.date ? i.end_date : i.date)}`];
    event(i.id, [...timing, rrule(i.repeat, i.date), `SUMMARY:${esc(summary)}`, !!i.note && `DESCRIPTION:${esc(i.note)}`, !i.time && "TRANSP:TRANSPARENT"]);
  }

  for (const p of data.people) {
    if (p.birth_month && p.birth_day) {
      const date = `${p.birth_year ?? 2000}-${pad(p.birth_month)}-${pad(p.birth_day)}`;
      event(`${p.id}-narozeniny`, [
        `DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${nextDay(date)}`, rrule("rok", date),
        `SUMMARY:${esc(`🎂 ${p.name}`)}`, !!p.birth_year && `DESCRIPTION:${esc(`Ročník ${p.birth_year}`)}`, "TRANSP:TRANSPARENT",
      ]);
    }
    if (p.nameday) {
      const date = `2000-${p.nameday}`;
      event(`${p.id}-svatek`, [`DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${nextDay(date)}`, rrule("rok", date), `SUMMARY:${esc(`🎈 Svátek: ${p.name}`)}`, "TRANSP:TRANSPARENT"]);
    }
  }

  // měsíční výdaje se dnem splatnosti: začátek zhruba o rok zpět (ať jsou vidět i nedávné platby) v měsíci, kde ten den je
  for (const e of data.expenses) {
    if (!e.active || e.period !== "mesic" || !e.due_day) continue;
    const day = Math.min(e.due_day, 31);
    let y = now.getUTCFullYear() - 1, m = now.getUTCMonth() + 1;
    while (day < 31 && lastDay(y, m) < day) [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
    const date = `${y}-${pad(m)}-${pad(Math.min(day, lastDay(y, m)))}`;
    const rule = `RRULE:FREQ=MONTHLY;BYMONTHDAY=${day >= 31 ? -1 : day}`;
    event(`${e.id}-platba`, [`DTSTART;VALUE=DATE:${ymd(date)}`, `DTEND;VALUE=DATE:${nextDay(date)}`, rule, `SUMMARY:${esc(`💸 ${e.name} ${kc(e.amount)}`)}`, "TRANSP:TRANSPARENT"]);
  }
  for (const s of data.subscriptions) {
    if (!s.active) continue;
    const repeat = s.period === "tyden" ? "tyden" : s.period === "rok" ? "rok" : "mesic";
    event(`${s.id}-predplatne`, [
      `DTSTART;VALUE=DATE:${ymd(s.next_date)}`, `DTEND;VALUE=DATE:${nextDay(s.next_date)}`, rrule(repeat, s.next_date),
      `SUMMARY:${esc(`💸 ${s.name} ${kc(s.price)}`)}`, "DESCRIPTION:Obnova předplatného", "TRANSP:TRANSPARENT",
    ]);
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
