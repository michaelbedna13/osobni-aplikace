import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { confirmAction } from "../../components/Confirm";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { Tabs } from "../../components/Tabs";
import { useToast } from "../../components/Toast";
import { Topbar } from "../../components/Topbar";
import { addDays, startOfDay, startOfMonth, startOfWeek, WEEKDAYS_SHORT } from "../../lib/dates";
import { plural } from "../../lib/format";
import { haptic } from "../../lib/haptic";
import { MODULE_BY_KEY } from "../../lib/modules";
import { isDemo } from "../../lib/supabase";
import { expenses, subscriptions } from "../finance/data";
import { usePeople } from "../lide/data";
import {
  buildAgenda, byTime, dayKey, defaultRemind, itemEntries, KIND_NAMES, newCalItem, parseDay, paymentEntries, peopleEntries, REMIND_ALLDAY,
  REMIND_TIMED, REPEAT_NAMES, repeatShort, timeLabel, toggleDone, upcoming, useAddCalItem, useCalendar, useCalendarFeed, useDeleteCalItem,
  useUpdateCalItem, whenLabel, type CalItem, type Entry, type ItemKind, type Repeat,
} from "./data";
import { widgetSource } from "./widget";

const MODULE = MODULE_BY_KEY.kalendar;
const VECI: [string, string, string] = ["věc", "věci", "věcí"];
const SOURCE_COLOR: Record<Entry["source"], string> = {
  vlastni: MODULE.color, narozeniny: MODULE_BY_KEY.lide.color, svatek: MODULE_BY_KEY.lide.light, platba: MODULE_BY_KEY.finance.color,
};

/** Narozeniny, svátky a platby z ostatních modulů v rozsahu dnů (jen ke čtení). */
export function useExtraEntries(from: Date, to: Date): Entry[] {
  const { data: people = [] } = usePeople();
  const { data: exps = [] } = expenses.useList();
  const { data: subs = [] } = subscriptions.useList();
  const f = from.getTime(), t = to.getTime();
  return useMemo(
    () => [...peopleEntries(people, new Date(f), new Date(t)), ...paymentEntries(exps, subs, new Date(f), new Date(t))],
    [people, exps, subs, f, t],
  );
}

/** Odškrtnutí výskytu připomínky (sdílí obrazovka Kalendáře i Dnes). */
export function useToggleEntry() {
  const update = useUpdateCalItem();
  return (e: Entry) => {
    if (!e.occ) return;
    if (!e.occ.done) haptic();
    update.mutate(toggleDone(e.occ));
  };
}

export function KalendarScreen() {
  const { data: items = [], error } = useCalendar();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<"seznam" | "mesic">("seznam");
  const [editing, setEditing] = useState<CalItem | "new" | null>(null);
  const [newDay, setNewDay] = useState<Date | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [showLater, setShowLater] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const toggle = useToggleEntry();
  const toast = useToast();

  const today = startOfDay(new Date());
  const extra = useExtraEntries(addDays(today, -60), addDays(today, 400));
  const agenda = useMemo(() => buildAgenda(items, extra, new Date(), 90), [items, extra]);
  // další = nejbližší dnešní nebo budoucí (zmeškané mají vlastní počet)
  const next = useMemo(() => {
    const now = new Date();
    return upcoming(items, extra, now, 20, 30).find((e) => e.day >= today && (e.time === null || e.at >= now));
  }, [items, extra]);
  const todayCount = agenda.today.length + agenda.overdue.length;

  // ?nova=1 z karty na Dnes, ?id= z upozornění
  useEffect(() => {
    if (params.has("nova")) {
      setParams({}, { replace: true });
      setEditing("new");
      return;
    }
    const id = params.get("id");
    if (!id) return;
    const found = items.find((i) => i.id === id);
    if (found) {
      setParams({}, { replace: true });
      setEditing(found);
    }
  }, [params, setParams, items]);

  const open = (e: Entry) => e.occ && setEditing(e.occ.item);
  const addOn = (day: Date) => { setNewDay(day); setEditing("new"); };

  const section = (title: string, list: Entry[], cls = "") => list.length > 0 && (
    <section className={`kal-sec${cls ? ` ${cls}` : ""}`}>
      <h2 className="kal-sec-title">{title}</h2>
      <ul className="list kal-list">{list.map((e) => <EntryRow key={e.id} entry={e} onToggle={toggle} onOpen={open} showDay={cls !== ""} />)}</ul>
    </section>
  );

  const laterShown = showLater ? agenda.later : agenda.later.slice(0, 12);

  return (
    <div className="screen module" style={{ "--accent": MODULE.color, "--deep": MODULE.deep } as CSSProperties}>
      <div className="band">
        <Topbar title="Kalendář" />
        <div className="hero">
          <span className="icon-slot"><Icon name="kalendar" size={96} /></span>
          <span className="hero-num">{todayCount}</span>
          <span className="hero-cap">{plural(todayCount, VECI)} dnes</span>
          <p className="hero-line">
            {agenda.overdue.length > 0 && `Zmeškané ${agenda.overdue.length} · `}
            {next ? `Další: ${next.title} · ${whenLabel(next)}` : "Na příští měsíc nic v plánu."}
          </p>
        </div>
        <button className="btn-hero" onClick={() => { setNewDay(null); setEditing("new"); }}><Icon name="i-plus" size={24} /> Přidat</button>
      </div>

      {error && <p className="error">Nepodařilo se načíst kalendář. Zkontroluj připojení.</p>}

      <Tabs label="Zobrazení" value={tab} onChange={setTab} items={[{ id: "seznam", label: "Seznam" }, { id: "mesic", label: "Měsíc" }]} />

      {tab === "seznam" && (
        <div className="tab-panel">
          {section("Zmeškané", agenda.overdue, "kal-overdue")}
          {section("Dnes", agenda.today)}
          {section("Zítra", agenda.tomorrow)}
          {section("Tento týden", agenda.week, "kal-days")}
          {agenda.later.length > 0 && (
            <section className="kal-sec kal-days">
              <h2 className="kal-sec-title">Později</h2>
              <ul className="list kal-list">{laterShown.map((e) => <EntryRow key={e.id} entry={e} onToggle={toggle} onOpen={open} showDay />)}</ul>
              {agenda.later.length > laterShown.length && <button className="link" onClick={() => setShowLater(true)}>Zobrazit dalších {agenda.later.length - laterShown.length}</button>}
            </section>
          )}
          {!agenda.overdue.length && !agenda.today.length && !agenda.tomorrow.length && !agenda.week.length && !agenda.later.length && (
            <p className="empty">Zatím nic. Přidej připomínku („vrátit knihu“) nebo událost („zubař ve 14:30“).</p>
          )}
          {agenda.done.length > 0 && (
            <section className="kal-sec">
              <button className="link" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
                {showDone ? "Skrýt hotové" : `Hotové za poslední měsíc (${agenda.done.length})`}
              </button>
              {showDone && <ul className="list kal-list kal-done">{agenda.done.map((e) => <EntryRow key={e.id} entry={e} onToggle={toggle} onOpen={open} showDay />)}</ul>}
            </section>
          )}
        </div>
      )}

      {tab === "mesic" && <MonthView items={items} onToggle={toggle} onOpen={open} onAdd={addOn} />}

      {!isDemo && (
        <div className="kal-links">
          <button className="link kal-feed-link" onClick={() => setWidgetOpen(true)}>
            <Icon name="i-grid" size={18} /> Widget na plochu
          </button>
          <button className="link kal-feed-link" onClick={() => setFeedOpen(true)}>
            <Icon name="kalendar" size={18} /> Odběr do Kalendáře v iPhonu
          </button>
        </div>
      )}

      {editing && (
        <ItemSheet
          item={editing === "new" ? null : editing}
          day={newDay}
          onClose={() => { setEditing(null); setNewDay(null); }}
          onAdded={(title) => toast.show(`Přidáno: ${title}`)}
        />
      )}
      {feedOpen && <FeedSheet onClose={() => setFeedOpen(false)} />}
      {widgetOpen && <WidgetSheet onClose={() => setWidgetOpen(false)} />}
      {toast.element}
    </div>
  );
}

/** Řádek záznamu: připomínka s odškrtnutím, událost s časem, cizí (narozeniny, platba) jako odkaz do modulu. */
export function EntryRow({ entry: e, onToggle, onOpen, showDay = false, now = new Date() }: {
  entry: Entry;
  onToggle: (e: Entry) => void;
  onOpen?: (e: Entry) => void;
  /** U řádků mimo dnešek ukáže i den. */
  showDay?: boolean;
  now?: Date;
}) {
  const item = e.occ?.item;
  const reminder = item?.kind === "pripominka";
  const done = !!e.occ?.done;
  const past = !reminder && e.source === "vlastni" && e.time !== null && e.at.getTime() < now.getTime() - 30 * 60_000 && dayKey(e.day) === dayKey(now);
  const when = showDay ? whenLabel(e, now) : timeLabel(e);
  // bez onOpen (na Dnes) vede vlastní záznam do Kalendáře rovnou na jeho úpravu
  const href = e.href ?? (!onOpen && item ? `/m/kalendar?id=${item.id}` : undefined);
  const sub = [
    e.sub,
    item && item.repeat !== "ne" ? `↻ ${repeatShort[item.repeat]}` : null,
    item?.note ? item.note.split("\n")[0] : null,
  ].filter(Boolean).join(" · ");
  const body = (
    <>
      <span className="kal-when">{when}</span>
      <span className="grow">
        <b>{e.title}</b>
        {sub && <span className="occasion-kind">{sub}</span>}
      </span>
    </>
  );
  return (
    <li className={`kal-row${done ? " done" : ""}${past ? " past" : ""}`} style={{ "--dot": SOURCE_COLOR[e.source] } as CSSProperties}>
      {reminder ? (
        <button className="kal-check" aria-pressed={done} aria-label={done ? `Vrátit: ${e.title}` : `Hotovo: ${e.title}`} onClick={() => onToggle(e)}>
          <span className="nk-box" aria-hidden="true">{done && <Icon name="check" size={20} />}</span>
        </button>
      ) : (
        <span className="kal-dot" aria-hidden="true" />
      )}
      {href ? (
        <Link to={href} className="list-btn kal-body">{body}</Link>
      ) : (
        <button className="list-btn kal-body" onClick={() => onOpen?.(e)} aria-label={`${KIND_NAMES[item?.kind ?? "udalost"]}: ${e.title}, ${when}`}>{body}</button>
      )}
    </li>
  );
}

/** Měsíc: mřížka dnů s tečkami, pod ní záznamy vybraného dne. */
function MonthView({ items, onToggle, onOpen, onAdd }: { items: CalItem[]; onToggle: (e: Entry) => void; onOpen: (e: Entry) => void; onAdd: (day: Date) => void }) {
  const today = startOfDay(new Date());
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [selected, setSelected] = useState(today);
  const gridStart = startOfWeek(month);
  const gridEnd = addDays(gridStart, 41);
  const extra = useExtraEntries(gridStart, gridEnd);
  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    const all = [...itemEntries(items, gridStart, gridEnd), ...extra].sort(byTime);
    for (const e of all) {
      // vícedenní událost se ukáže v každém svém dni
      const last = e.occ?.lastDay ?? e.day;
      for (let d = e.day; d <= last; d = addDays(d, 1)) {
        const k = dayKey(d);
        map.set(k, [...(map.get(k) ?? []), e]);
      }
    }
    return map;
  }, [items, extra, gridStart.getTime(), gridEnd.getTime()]);
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const days = [...Array(42)].map((_, i) => addDays(gridStart, i));
  // poslední řádek jen když do něj měsíc zasahuje
  const weeks = days[35].getMonth() === month.getMonth() ? 6 : 5;
  const list = byDay.get(dayKey(selected)) ?? [];
  const title = month.toLocaleDateString("cs-CZ", { month: "long", year: "numeric" });

  return (
    <div className="tab-panel">
      <div className="kal-month-head">
        <button className="icon-btn" aria-label="Předchozí měsíc" onClick={() => shift(-1)}><Icon name="i-back" size={18} /></button>
        <h2>{title[0].toUpperCase() + title.slice(1)}</h2>
        <button className="icon-btn kal-next" aria-label="Další měsíc" onClick={() => shift(1)}><Icon name="i-back" size={18} /></button>
      </div>
      <div className="kal-grid" role="grid" aria-label={title}>
        {WEEKDAYS_SHORT.map((d) => <span key={d} className="kal-wd" aria-hidden="true">{d}</span>)}
        {days.slice(0, weeks * 7).map((d) => {
          const k = dayKey(d);
          const entries = byDay.get(k) ?? [];
          const cls = [
            "kal-day",
            d.getMonth() !== month.getMonth() ? "other" : "",
            k === dayKey(today) ? "today" : "",
            k === dayKey(selected) ? "sel" : "",
          ].filter(Boolean).join(" ");
          return (
            <button
              key={k} className={cls} onClick={() => setSelected(d)}
              aria-label={`${d.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" })}${entries.length ? `, ${entries.length} ${plural(entries.length, ["záznam", "záznamy", "záznamů"])}` : ""}`}
              aria-pressed={k === dayKey(selected)}
            >
              <span className="kal-num">{d.getDate()}</span>
              <span className="kal-dots" aria-hidden="true">
                {entries.slice(0, 3).map((e) => <i key={e.id} style={{ background: SOURCE_COLOR[e.source] }} />)}
              </span>
            </button>
          );
        })}
      </div>
      <section className="kal-sec">
        <div className="sec-head">
          <h2 className="kal-sec-title">{selected.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" })}</h2>
          <button className="link" onClick={() => onAdd(selected)}>+ Přidat</button>
        </div>
        {list.length ? (
          <ul className="list kal-list">{list.map((e) => <EntryRow key={e.id} entry={e} onToggle={onToggle} onOpen={onOpen} />)}</ul>
        ) : <p className="small muted">Nic v plánu.</p>}
      </section>
    </div>
  );
}

const nextHour = () => `${String(Math.min(23, new Date().getHours() + 1)).padStart(2, "0")}:00`;

/** Formulář: druh, název, den, čas (nebo celý den), konec, opakování, upozornění, poznámka. */
function ItemSheet({ item, day, onClose, onAdded }: { item: CalItem | null; day: Date | null; onClose: () => void; onAdded: (title: string) => void }) {
  const add = useAddCalItem();
  const update = useUpdateCalItem();
  const remove = useDeleteCalItem();
  const [kind, setKind] = useState<ItemKind>(item?.kind ?? "pripominka");
  const [title, setTitle] = useState(item?.title ?? "");
  const [date, setDate] = useState(item?.date ?? dayKey(day ?? new Date()));
  const [allDay, setAllDay] = useState(item ? item.time === null : true);
  const [time, setTime] = useState(item?.time ?? nextHour());
  const [endDate, setEndDate] = useState(item?.end_date ?? "");
  const [endTime, setEndTime] = useState(item?.end_time ?? "");
  const [repeat, setRepeat] = useState<Repeat>(item?.repeat ?? "ne");
  const [remind, setRemind] = useState<number | null>(item ? item.remind : defaultRemind("pripominka", false));
  const [note, setNote] = useState(item?.note ?? "");

  const options = allDay ? REMIND_ALLDAY : REMIND_TIMED;
  // přepnutí s časem / celý den nebo druhu: nabídnout výchozí upozornění, pokud to dosavadní nedává smysl
  const changeTimed = (nextAllDay: boolean) => {
    setAllDay(nextAllDay);
    const list = nextAllDay ? REMIND_ALLDAY : REMIND_TIMED;
    if (!list.some(([v]) => v === remind)) setRemind(defaultRemind(kind, !nextAllDay));
  };
  const changeKind = (k: ItemKind) => {
    setKind(k);
    if (!item) setRemind(defaultRemind(k, !allDay));
  };

  const valid = title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date) && (allDay || /^\d{2}:\d{2}$/.test(time));
  const save = () => {
    if (!valid) return;
    const fields = {
      kind, title: title.trim().slice(0, 200), note: note.trim().slice(0, 2000) || null, date,
      time: allDay ? null : time,
      end_date: kind === "udalost" && allDay && endDate && endDate > date ? endDate : null,
      end_time: kind === "udalost" && !allDay && endTime && endTime > time ? endTime : null,
      repeat, remind,
    };
    if (item) update.mutate({ ...item, ...fields, done_through: item.date === date && item.repeat === repeat ? item.done_through : null });
    else {
      add.mutate(newCalItem(fields));
      onAdded(fields.title);
    }
    onClose();
  };

  const quick = (offset: number) => setDate(dayKey(addDays(new Date(), offset)));
  const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(date) ? parseDay(date) : null;

  return (
    <Sheet title={item ? `Upravit ${KIND_NAMES[kind].toLowerCase()}` : "Nový záznam"} onClose={onClose}>
      <div className="seg seg-wide" role="group" aria-label="Druh">
        {(["pripominka", "udalost"] as ItemKind[]).map((k) => (
          <button key={k} type="button" className={`seg-btn${kind === k ? " on" : ""}`} aria-pressed={kind === k} onClick={() => changeKind(k)}>{KIND_NAMES[k]}</button>
        ))}
      </div>
      <p className="small muted kal-kind-hint">{kind === "pripominka" ? "Věc k udělání. Odškrtneš ji, až bude hotová." : "Něco v kalendáři: schůzka, výlet, termín."}</p>

      <label htmlFor="kal-title" className="field-label">Co</label>
      <input
        id="kal-title" className="input" maxLength={200} autoComplete="off" autoFocus={!item} enterKeyHint="done"
        placeholder={kind === "pripominka" ? "Vrátit knihu, zavolat do servisu…" : "Zubař, chata, narozeninová oslava…"}
        value={title} onChange={(e) => setTitle(e.target.value)}
      />

      <label htmlFor="kal-date" className="field-label">Kdy{dateObj ? ` · ${dateObj.toLocaleDateString("cs-CZ", { weekday: "long" })}` : ""}</label>
      <input id="kal-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="chips kal-quick" role="group" aria-label="Rychlá volba dne">
        <button type="button" className={`chip${date === dayKey(new Date()) ? " on" : ""}`} onClick={() => quick(0)}>Dnes</button>
        <button type="button" className={`chip${date === dayKey(addDays(new Date(), 1)) ? " on" : ""}`} onClick={() => quick(1)}>Zítra</button>
        <button type="button" className={`chip${date === dayKey(addDays(new Date(), 7)) ? " on" : ""}`} onClick={() => quick(7)}>Za týden</button>
      </div>

      <label className="kal-switch-row">
        <span>Celý den</span>
        <input type="checkbox" role="switch" className="switch" checked={allDay} onChange={(e) => changeTimed(e.target.checked)} />
      </label>
      {!allDay && (
        <div className="row2">
          <div>
            <label htmlFor="kal-time" className="field-label">Čas</label>
            <input id="kal-time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          {kind === "udalost" && (
            <div>
              <label htmlFor="kal-end-time" className="field-label">Do (nepovinné)</label>
              <input id="kal-end-time" className="input" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          )}
        </div>
      )}
      {allDay && kind === "udalost" && (
        <>
          <label htmlFor="kal-end" className="field-label">Do (víc dní, nepovinné)</label>
          <input id="kal-end" className="input" type="date" min={date} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </>
      )}

      <div className="row2">
        <div>
          <label htmlFor="kal-repeat" className="field-label">Opakovat</label>
          <select id="kal-repeat" className="input" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
            {(Object.keys(REPEAT_NAMES) as Repeat[]).map((r) => <option key={r} value={r}>{REPEAT_NAMES[r]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="kal-remind" className="field-label">Upozornit</label>
          <select id="kal-remind" className="input" value={remind === null ? "" : String(remind)} onChange={(e) => setRemind(e.target.value === "" ? null : Number(e.target.value))}>
            {options.map(([v, label]) => <option key={label} value={v === null ? "" : String(v)}>{label}</option>)}
          </select>
        </div>
      </div>

      <label htmlFor="kal-note" className="field-label">Poznámka (nepovinné)</label>
      <textarea id="kal-note" className="input" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />

      <button className="btn dark tap wide" disabled={!valid} onClick={save}>{item ? "Uložit" : "Přidat"}</button>
      {item && (
        <button className="btn tap wide" onClick={async () => {
          if (!(await confirmAction(item.repeat === "ne" ? `Smazat ${item.title}?` : `Smazat ${item.title} i všechna opakování?`))) return;
          remove.mutate(item.id);
          onClose();
        }}>Smazat</button>
      )}
    </Sheet>
  );
}

/** Widget na plochu přes aplikaci Scriptable (PWA vlastní widget mít nemůže). */
function WidgetSheet({ onClose }: { onClose: () => void }) {
  const { https, error, loading } = useCalendarFeed();
  const toast = useToast();
  const copy = async () => {
    if (!https) return;
    const app = `${location.origin}${import.meta.env.BASE_URL}`;
    try {
      await navigator.clipboard.writeText(widgetSource(https, app));
      haptic();
      toast.show("Widget je zkopírovaný, vlož ho do Scriptable");
    } catch {
      toast.show("Kopírování se nepovedlo, zkus to znovu");
    }
  };
  return (
    <Sheet title="Widget na plochu" onClose={onClose}>
      <p>Nejbližší věci z Kalendáře přímo na ploše, i s narozeninami a platbami. Widget kreslí zdarma aplikace Scriptable, data bere z appky a obnovuje se sám.</p>
      {loading && <p className="muted">Připravuju widget…</p>}
      {error && <p className="error">Widget se nepodařilo připravit. Zkus to za chvíli znovu.</p>}
      <ol className="steps">
        <li>Stáhni si zdarma <a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noreferrer">Scriptable</a> z App Store.</li>
        <li>Ťukni na <b>Zkopírovat widget</b>.</li>
        <li>Ve Scriptable ťukni na <b>+</b>, podrž prst v prázdném okně a dej <b>Vložit</b>. Nahoře skript přejmenuj na <b>untrois</b> a ťukni na <b>Hotovo</b>. (Máš-li už skript untrois, jen v něm nahraď celý obsah.)</li>
        <li>Na ploše podrž prst → <b>Upravit</b> → <b>Přidat widget</b> → <b>Scriptable</b>, vyber velikost a přidej.</li>
        <li>Podrž prst na novém widgetu → <b>Upravit widget</b> → u <b>Script</b> vyber <b>untrois</b>.</li>
      </ol>
      <button className="btn-hero kal-feed-btn" disabled={!https} onClick={() => void copy()}><Icon name="i-copy" size={22} /> Zkopírovat widget</button>
      <p className="small muted">Vzhled si widget stahuje z appky sám, nové verze se na ploše objeví bez kopírování (ve Scriptable k tomu přibude soubor untrois-kalendar-vzhled, ten nevybírej). Ťuknutí na widget otevře Kalendář v Safari, tam se jednou přihlas. Skript obsahuje tvou soukromou adresu, nikomu ho neposílej. Když adresu v Odběru vyměníš, zkopíruj widget znovu.</p>
      {toast.element}
    </Sheet>
  );
}

/** Odběr do Kalendáře v iPhonu: soukromá adresa, kterou si iPhone sám obnovuje. */
function FeedSheet({ onClose }: { onClose: () => void }) {
  const { webcal, https, error, loading, regenerate } = useCalendarFeed();
  const toast = useToast();
  const copy = async () => {
    if (!https) return;
    await navigator.clipboard?.writeText(https).catch(() => undefined);
    toast.show("Adresa je zkopírovaná");
  };
  return (
    <Sheet title="Odběr do iPhonu" onClose={onClose}>
      <p>Záznamy z appky, narozeniny, svátky a platby se ukážou v Kalendáři iPhonu a v jeho widgetech. Zapisuje se dál tady, iPhone si změny sám načítá.</p>
      {loading && <p className="muted">Načítám adresu…</p>}
      {error && <p className="error">Adresu se nepodařilo načíst. Je nasazená nová databáze?</p>}
      {webcal && (
        <>
          <a className="btn-hero kal-feed-btn" href={webcal}><Icon name="kalendar" size={24} /> Přidat do Kalendáře</a>
          <ol className="steps">
            <li>Ťukni na tlačítko a potvrď <b>Odebírat</b>.</li>
            <li>Kdyby se nic nestalo: Nastavení → Kalendář → Účty → Přidat účet → Jiný → Přidat odebíraný kalendář a vlož adresu.</li>
          </ol>
          <button className="btn tap wide" onClick={() => void copy()}>Zkopírovat adresu</button>
          <p className="small muted">Adresa je soukromá, kdo ji zná, vidí tvůj kalendář. Když unikne, vyměň ji (starý odběr pak přestane fungovat).</p>
          <button className="link" onClick={async () => { if (await confirmAction("Vyměnit adresu? Odběr v iPhonu pak musíš přidat znovu.", "Vyměnit adresu")) regenerate(); }}>Vyměnit adresu</button>
        </>
      )}
      {toast.element}
    </Sheet>
  );
}
