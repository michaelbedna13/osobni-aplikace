// untrois · Kalendář – vzhled widgetu na plochu iPhonu (aplikace Scriptable).
//
// Tohle je modul: appka ho vystavuje na <appka>/widgets/untrois-kalendar.js a zavaděč ve Scriptable
// (loader.js, zkopírovaný z appky i se soukromou adresou) si ho při každém obnovení stáhne a spustí.
// Úpravy vzhledu se tak na plochu dostanou samy. Adresa sem nepatří, přijde jako parametr.
// Data dává funkce untrois-kalendar (?f=json), poslední odpověď se ukládá pro chvíle bez signálu.

let FEED = "";
let APP = "";

const C = {
  bg: new Color("#1C1B19"),
  ink: new Color("#F3EADB"),
  dim: new Color("#F3EADB", 0.55),
  faint: new Color("#F3EADB", 0.35),
  accent: new Color("#FF7D6B"),
};
const KIND = {
  pripominka: new Color("#FF7D6B"),
  udalost: new Color("#FF7D6B"),
  narozeniny: new Color("#D673A8"),
  svatek: new Color("#F6757A"),
  platba: new Color("#FEE761"),
};
const DAYS = ["ne", "po", "út", "st", "čt", "pá", "so"];
const WEEKDAYS = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];
const MONTHS = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];

const family = config.widgetFamily || "medium";
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "untrois-kalendar.json");

// ---------- data ----------

async function load() {
  if (!FEED || FEED.startsWith("__")) return { error: "Skript zkopíruj z appky: Kalendář → Widget na plochu." };
  try {
    const req = new Request(FEED);
    req.timeoutInterval = 10;
    const text = await req.loadString();
    const status = req.response && req.response.statusCode;
    if (status === 404) return { error: "Adresa už neplatí. Zkopíruj widget z appky znovu." };
    if (status !== 200) throw new Error(`status ${status}`);
    const data = JSON.parse(text);
    if (!Array.isArray(data.entries)) throw new Error("tvar");
    fm.writeString(cachePath, text);
    return { data, stale: false };
  } catch (e) {
    if (fm.fileExists(cachePath)) {
      try { return { data: JSON.parse(fm.readString(cachePath)), stale: true }; } catch (_) { /* poškozená kopie */ }
    }
    return { error: "Bez připojení. Zkusím to za chvíli." };
  }
}

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const short = (k) => { const d = fromKey(k); return `${d.getDate()}. ${d.getMonth() + 1}.`; };
const startOf = (e) => { const d = fromKey(e.date); if (e.time) { const [h, m] = e.time.split(":").map(Number); d.setHours(h, m); } return d; };
const hm = (t) => t.replace(/^0/, "");

/** Co platí teď: odpověď může být z mezipaměti, tak proběhlé věci dopočítá telefon.
 *  Neodškrtnutá připomínka z minulých dnů se stává zmeškanou (u opakované jen poslední výskyt). */
function current(entries, now) {
  const today = dayKey(now);
  const list = entries.filter((e) => {
    if (e.overdue || e.kind === "pripominka") return true;
    if ((e.end_date || e.date) < today) return false;
    if (e.kind === "udalost" && e.time && !e.end_date && e.date === today) return startOf(e).getTime() > now.getTime() - 30 * 60000;
    return true;
  }).map((e) => (e.kind === "pripominka" && e.date < today ? { ...e, overdue: true } : e));
  const lastMissed = {};
  for (const e of list) if (e.overdue && (!lastMissed[e.item_id] || lastMissed[e.item_id] < e.date)) lastMissed[e.item_id] = e.date;
  const missed = list.filter((e) => e.overdue && lastMissed[e.item_id] === e.date).sort((a, b) => a.date.localeCompare(b.date));
  return [...missed, ...list.filter((e) => !e.overdue)];
}

function dayLabel(k, now) {
  const today = dayKey(now);
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  if (k === today) return "Dnes";
  if (k === dayKey(tomorrow)) return "Zítra";
  const d = fromKey(k);
  return `${DAYS[d.getDay()]} ${d.getDate()}. ${d.getMonth() + 1}.`;
}

const addDays = (d, n) => { const x = new Date(d); x.setDate(d.getDate() + n); return x; };
const within = (e, now, n) => e.date <= dayKey(addDays(now, n));

/** Na plochu patří hlavně tvoje plány: vlastní záznamy vždy, narozeniny na týden, svátky a platby jen dnes a zítra. */
function important(entries, now) {
  return entries.filter((e) => e.overdue || e.item_id || (e.kind === "narozeniny" ? within(e, now, 7) : within(e, now, 1)));
}

/** Do řádků jen nejbližší výskyt opakované věci (týden s tečkami ukazuje všechny). */
function distinct(entries) {
  const seen = new Set();
  return entries.filter((e) => {
    if (e.overdue || !e.repeat) return true;
    const id = e.item_id || e.id.replace(/-\d{4}-\d{2}-\d{2}$/, "");
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

const link = (e) => (e && e.item_id ? `${APP}#/m/kalendar?id=${e.item_id}` : `${APP}#/m/kalendar`);

// ---------- kreslení ----------

function text(stack, value, { size = 13, weight = "medium", color = C.ink, lines = 1, scale } = {}) {
  const t = stack.addText(value);
  t.font = weight === "bold" ? Font.boldRoundedSystemFont(size) : weight === "semibold" ? Font.semiboldRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  if (scale) t.minimumScaleFactor = scale;
  return t;
}

function box(parent, { w = 0, h = 0, color, radius } = {}) {
  const b = parent.addStack();
  b.size = new Size(w, h);
  if (color) b.backgroundColor = color;
  if (radius) b.cornerRadius = radius;
  return b;
}

/** Kdy: „dnes · 18:30“, „zítra“, „st 16. 12. · do 21. 12.“, u narozenin a plateb i co to je. */
function meta(e, now) {
  if (e.overdue) return `zmeškané · ${short(e.date)}`;
  const today = dayKey(now);
  const day = e.date === today ? "dnes" : e.date === dayKey(addDays(now, 1)) ? "zítra" : `${DAYS[fromKey(e.date).getDay()]} ${short(e.date)}`;
  const parts = [day];
  if (e.time) parts.push(e.end_time ? `${hm(e.time)}–${hm(e.end_time)}` : hm(e.time));
  if (e.end_date) parts.push(`do ${short(e.end_date)}`);
  if (e.sub) parts.push(e.sub.charAt(0).toLowerCase() + e.sub.slice(1));
  return parts.join(" · ");
}

/** Řádek: barevná značka, název a pod ním kdy. */
function row(parent, e, now, titleSize = 15) {
  const r = parent.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  r.spacing = 10;
  r.url = link(e);
  box(r, { w: 4, h: titleSize + 20, color: KIND[e.kind] || C.accent, radius: 2 });
  const col = r.addStack();
  col.layoutVertically();
  col.spacing = 1;
  text(col, e.title, { size: titleSize, weight: "semibold" });
  text(col, meta(e, now), { size: 12, weight: e.overdue || e.date === dayKey(now) ? "semibold" : "medium", color: e.overdue ? C.accent : e.date === dayKey(now) ? C.ink : C.dim });
  r.addSpacer();
}

function rows(parent, list, now, max, titleSize, gap = 9) {
  const col = parent.addStack();
  col.layoutVertically();
  col.spacing = gap;
  for (const e of list.slice(0, max)) row(col, e, now, titleSize);
  return col;
}

function counter(entries, now) {
  const n = entries.filter((e) => e.overdue || e.date === dayKey(now)).length;
  return n ? `${n} dnes` : "dnes volno";
}

/** Velké datum: „pondělí“ nad „14“, pod tím měsíc. */
function bigDate(parent, now, size) {
  const d = parent.addStack();
  d.layoutVertically();
  text(d, WEEKDAYS[now.getDay()], { size: 13, weight: "semibold", color: C.accent });
  text(d, String(now.getDate()), { size, weight: "bold" });
  text(d, MONTHS[now.getMonth()], { size: 13, color: C.dim });
  return d;
}

function empty(parent, overdue) {
  const col = parent.addStack();
  col.layoutVertically();
  col.spacing = 2;
  text(col, "Volno", { size: 20, weight: "bold" });
  text(col, overdue ? "Jen zmeškané v appce." : "Na měsíc nic v plánu.", { size: 13, color: C.dim, lines: 2 });
}

/** Malý: den nahoře, pod ním nejbližší věc velce a kolik je toho dál. */
function small(w, entries, now, stale) {
  const upcoming = entries.filter((e) => !e.overdue);
  const next = upcoming.find((e) => e.item_id || e.kind === "narozeniny") || upcoming[0] || entries[0];
  const top = w.addStack();
  top.layoutHorizontally();
  text(top, `${WEEKDAYS[now.getDay()]} ${now.getDate()}.`, { size: 13, weight: "semibold", color: C.accent });
  w.addSpacer(14);
  w.url = link(next);
  if (!next) { empty(w, false); w.addSpacer(); return; }
  const when = next.overdue ? `zmeškané · ${short(next.date)}` : meta({ ...next, sub: null, end_date: null, end_time: null }, now);
  text(w, when, { size: 13, weight: "semibold", color: next.overdue ? C.accent : C.dim });
  w.addSpacer(2);
  text(w, next.title, { size: 18, weight: "bold", lines: 3, scale: 0.8 });
  w.addSpacer();
  const more = distinct(entries).length - 1;
  if (stale) text(w, "offline", { size: 12, color: C.faint });
  else if (more > 0) text(w, `a ${more} ${more === 1 ? "další" : more < 5 ? "další" : "dalších"}`, { size: 12, color: C.faint });
}

/** Střední: vlevo velké datum, vpravo tři nejbližší věci. */
function medium(w, entries, now, stale) {
  const main = w.addStack();
  main.layoutHorizontally();
  main.spacing = 14;
  const left = main.addStack();
  left.layoutVertically();
  left.size = new Size(84, 0);
  bigDate(left, now, 40);
  left.addSpacer();
  text(left, stale ? "offline" : counter(entries, now), { size: 12, weight: "semibold", color: stale ? C.faint : C.dim });
  const right = main.addStack();
  right.layoutVertically();
  if (!entries.length) { right.addSpacer(); empty(right, false); right.addSpacer(); return; }
  rows(right, distinct(entries), now, 3, 15);
  right.addSpacer();
}

/** Týden: 7 dní od dneška, pod číslem tečky za každou věc (max 3). */
function week(w, entries, now) {
  const strip = w.addStack();
  strip.layoutHorizontally();
  strip.spacing = 4;
  for (let i = 0; i < 7; i++) {
    const day = addDays(now, i);
    const key = dayKey(day);
    const items = entries.filter((e) => !e.overdue && e.date <= key && (e.end_date || e.date) >= key);
    const cell = strip.addStack();
    cell.layoutVertically();
    cell.size = new Size(40, 52);
    cell.cornerRadius = 12;
    if (i === 0) cell.backgroundColor = new Color("#FF7D6B", 0.16);
    cell.setPadding(5, 0, 6, 0);
    const c1 = cell.addStack(); c1.addSpacer(); text(c1, DAYS[day.getDay()], { size: 11, weight: "semibold", color: i === 0 ? C.accent : C.faint }); c1.addSpacer();
    const c2 = cell.addStack(); c2.addSpacer(); text(c2, String(day.getDate()), { size: 17, weight: "bold", color: i === 0 ? C.accent : C.ink }); c2.addSpacer();
    cell.addSpacer();
    const dots = cell.addStack();
    dots.layoutHorizontally();
    dots.spacing = 3;
    dots.addSpacer();
    for (const e of items.slice(0, 3)) box(dots, { w: 6, h: 6, color: KIND[e.kind] || C.accent, radius: 3 });
    if (!items.length) box(dots, { w: 6, h: 6 });
    dots.addSpacer();
  }
}

/** Velký: datum, týden s tečkami a pět nejbližších věcí. */
function large(w, entries, now, max, stale) {
  const top = w.addStack();
  top.layoutHorizontally();
  top.centerAlignContent();
  top.spacing = 6;
  text(top, WEEKDAYS[now.getDay()], { size: 22, weight: "bold", color: C.accent });
  text(top, `${now.getDate()}. ${MONTHS[now.getMonth()]}`, { size: 22, weight: "bold", scale: 0.8 });
  top.addSpacer();
  text(top, counter(entries, now), { size: 13, weight: "semibold", color: C.dim });
  w.addSpacer(10);
  week(w, entries, now);
  w.addSpacer(12);
  if (!entries.length) { empty(w, false); w.addSpacer(); return; }
  const list = distinct(entries);
  rows(w, list, now, max, 15, 7);
  w.addSpacer();
  const more = list.length - max;
  if (stale) text(w, "offline · ukazuju poslední data", { size: 12, color: C.faint });
  else if (more > 0) text(w, `a ${more} ${more < 5 ? "další" : "dalších"} v appce`, { size: 12, color: C.faint });
}

/** Zamčená obrazovka: obdélník a řádek nad hodinami. */
function accessory(w, entries, now) {
  const next = entries.find((e) => !e.overdue);
  const when = (e) => (e.date === dayKey(now) ? (e.time ? hm(e.time) : "dnes") : `${dayLabel(e.date, now).toLowerCase()}${e.time ? ` ${hm(e.time)}` : ""}`);
  w.url = link(next);
  if (family === "accessoryInline") {
    text(w, next ? `${when(next)} ${next.title}` : "Volno");
    return;
  }
  if (family === "accessoryCircular") {
    const n = entries.filter((e) => e.overdue || e.date === dayKey(now)).length;
    text(w, String(n), { size: 22, weight: "bold" }).centerAlignText();
    text(w, "dnes", { size: 11 }).centerAlignText();
    return;
  }
  const overdue = entries.filter((e) => e.overdue).length;
  if (overdue) text(w, `${overdue} zmeškané`, { size: 13, weight: "bold" });
  for (const e of entries.filter((x) => !x.overdue).slice(0, overdue ? 2 : 3)) text(w, `${when(e)} ${e.title}`, { size: 13, weight: e === next ? "semibold" : "medium" });
  if (!next && !overdue) text(w, "Volno", { size: 13, weight: "semibold" });
}

function message(w, now, msg) {
  text(w, `${WEEKDAYS[now.getDay()]} ${now.getDate()}. ${MONTHS[now.getMonth()]}`, { size: 13, weight: "semibold", color: C.accent });
  w.addSpacer();
  text(w, msg, { size: 14, color: C.dim, lines: 4 });
  w.addSpacer();
}

async function build() {
  const now = new Date();
  const w = new ListWidget();
  w.refreshAfterDate = new Date(now.getTime() + 15 * 60000);
  const res = await load();
  const entries = res.data ? important(current(res.data.entries, now), now) : [];
  if (family.startsWith("accessory")) {
    accessory(w, entries, now);
    return w;
  }
  w.backgroundColor = C.bg;
  w.setPadding(16, 16, 14, 16);
  w.url = !APP || APP.startsWith("__") ? null : link(null);
  if (res.error) { message(w, now, res.error); return w; }
  if (family === "small") small(w, entries, now, res.stale);
  else if (family === "medium") medium(w, entries, now, res.stale);
  else large(w, entries, now, family === "large" ? 5 : 10, res.stale);
  return w;
}

module.exports = async (feed, app) => {
  FEED = feed;
  APP = app;
  return build();
};
