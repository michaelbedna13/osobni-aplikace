// untrois · Kalendář – widget na plochu iPhonu (aplikace Scriptable).
//
// Nekopíruj tenhle soubor ručně: appka (Kalendář → Widget na plochu) ho zkopíruje
// i s tvou soukromou adresou (FEED níž). Kdo adresu zná, vidí tvůj kalendář.
// Data dává funkce untrois-kalendar (?f=json), poslední odpověď se ukládá pro chvíle bez signálu.

const FEED = "__UNTROIS_FEED__";
const APP = "__UNTROIS_APP__";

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
const MONTHS = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];

const family = config.widgetFamily || "medium";
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "untrois-kalendar.json");

// ---------- data ----------

async function load() {
  if (FEED.startsWith("__")) return { error: "Skript zkopíruj z appky: Kalendář → Widget na plochu." };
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

function header(w, now, info, infoColor = C.dim) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  const day = family !== "small" ? `${DAYS[now.getDay()]} ${now.getDate()}. ${MONTHS[now.getMonth()]}`
    : info ? `${now.getDate()}. ${now.getMonth() + 1}.` : `${DAYS[now.getDay()]} ${now.getDate()}. ${now.getMonth() + 1}.`;
  text(row, day.charAt(0).toUpperCase() + day.slice(1), { size: 13, weight: "semibold", color: C.accent });
  row.addSpacer();
  if (info) text(row, info, { size: 12, weight: "semibold", color: infoColor });
}

function bar(stack, color, height) {
  const b = stack.addStack();
  b.size = new Size(4, height);
  b.cornerRadius = 2;
  b.backgroundColor = color;
}

/** Jeden řádek: barevná značka, čas, název a popisek. */
function row(w, e, now) {
  const r = w.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  r.spacing = 8;
  r.size = new Size(0, 20);
  r.url = link(e);
  bar(r, KIND[e.kind] || C.accent, 14);
  const when = r.addStack();
  when.size = new Size(40, 0);
  const label = e.overdue ? short(e.date) : e.time ? hm(e.time) : "";
  text(when, label, { size: 12, weight: "semibold", color: e.overdue ? C.accent : C.dim });
  when.addSpacer();
  text(r, e.title, { size: 14, weight: "semibold" });
  const sub = e.end_date ? `do ${short(e.end_date)}` : e.kind === "platba" ? e.sub.replace(/^\S+ /, "") : e.kind !== "pripominka" && e.kind !== "udalost" ? e.sub : null;
  if (sub) text(r, sub, { size: 12, color: C.faint });
  r.addSpacer();
}

function section(w, label, color = C.faint) {
  const s = w.addStack();
  s.size = new Size(0, 17);
  s.bottomAlignContent();
  text(s, label.toUpperCase(), { size: 11, weight: "semibold", color });
  s.addSpacer();
}

/** Seznam po dnech, kolik se vejde: medium ~5 řádků, large ~14. */
function list(w, entries, now, room) {
  let used = 0;
  let lastDay = null;
  let shown = 0;
  const overdue = entries.filter((e) => e.overdue);
  const rest = entries.filter((e) => !e.overdue);
  if (overdue.length && used + 2 <= room) {
    section(w, overdue.length === 1 ? "Zmeškané" : `Zmeškané · ${overdue.length}`, C.accent);
    used++;
    for (const e of overdue.slice(0, family === "large" ? 3 : 1)) { if (used >= room) break; row(w, e, now); used++; shown++; }
  }
  for (const e of rest) {
    const needs = e.date !== lastDay ? 2 : 1;
    if (used + needs > room) break;
    if (e.date !== lastDay) { section(w, dayLabel(e.date, now)); lastDay = e.date; used++; }
    row(w, e, now);
    used++;
    shown++;
  }
  return entries.length - shown;
}

/** Malý: nejbližší věc velce (dnešní s časem má přednost před celodenní), pod ní ta další. */
function small(w, entries, now) {
  const overdue = entries.filter((e) => e.overdue).length;
  const upcoming = entries.filter((e) => !e.overdue);
  const next = upcoming.find((e) => e.date === dayKey(now) && e.time) || upcoming[0];
  w.addSpacer(8);
  if (!next) {
    text(w, overdue ? `${overdue} zmeškané` : "Volno", { size: 20, weight: "bold", color: overdue ? C.accent : C.ink });
    text(w, overdue ? "Odškrtni je v appce." : "Na 14 dní nic v plánu.", { size: 13, color: C.dim, lines: 2 });
    w.addSpacer();
    w.url = link(null);
    return;
  }
  w.url = link(next);
  const today = dayKey(now);
  const day = next.date === today ? "" : `${dayLabel(next.date, now)} `;
  text(w, next.time ? `${day}${hm(next.time)}` : next.date === today ? (next.end_date ? `do ${short(next.end_date)}` : "Dnes") : dayLabel(next.date, now), { size: 22, weight: "bold", scale: 0.6 });
  w.addSpacer(4);
  const t = w.addStack();
  t.layoutHorizontally();
  t.spacing = 6;
  bar(t, KIND[next.kind] || C.accent, next.title.length > 14 ? 34 : 16);
  text(t, next.title, { size: 15, weight: "semibold", lines: 2 });
  w.addSpacer();
  const then = upcoming.find((e) => e !== next);
  if (then) {
    const day = then.date === today ? "" : `${dayLabel(then.date, now).toLowerCase()} `;
    text(w, `${then === upcoming[0] ? "Dnes" : "Pak"} ${day}${then.time ? `${hm(then.time)} ` : ""}${then.title}`.replace("Dnes zítra", "Zítra"), { size: 12, weight: "semibold", color: C.dim });
  }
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

function message(w, msg, title) {
  w.addSpacer();
  if (title) text(w, title, { size: 20, weight: "bold" });
  text(w, msg, { size: 14, color: C.dim, lines: 4 });
  w.addSpacer();
}

async function build() {
  const now = new Date();
  const w = new ListWidget();
  w.refreshAfterDate = new Date(now.getTime() + 15 * 60000);
  const res = await load();
  if (family.startsWith("accessory")) {
    accessory(w, res.data ? current(res.data.entries, now) : [], now);
    return w;
  }
  w.backgroundColor = C.bg;
  w.setPadding(14, 16, 12, 16);
  if (res.error) {
    header(w, now, null);
    message(w, res.error);
    w.url = APP.startsWith("__") ? null : link(null);
    return w;
  }
  const entries = current(res.data.entries, now);
  const todayCount = entries.filter((e) => e.overdue || e.date === dayKey(now)).length;
  const overdue = entries.filter((e) => e.overdue).length;
  if (res.stale) header(w, now, "offline");
  else if (family === "small") header(w, now, overdue ? `${overdue} zmešk.` : null, C.accent);
  else header(w, now, todayCount ? `${todayCount} dnes` : null);
  if (family === "small") { small(w, entries, now); return w; }
  w.url = link(null);
  w.addSpacer(4);
  if (!entries.length) { message(w, "Na 14 dní nic v plánu.", "Volno"); return w; }
  const room = family === "medium" ? 6 : family === "large" ? 15 : 24;
  const left = list(w, entries, now, room);
  w.addSpacer();
  if (left > 0 && family !== "medium") text(w, `a ${left} dalších`, { size: 12, color: C.faint });
  return w;
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
