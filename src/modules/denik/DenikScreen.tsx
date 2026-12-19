import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { confirmAction } from "../../components/Confirm";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { Tabs } from "../../components/Tabs";
import { Topbar } from "../../components/Topbar";
import { plural } from "../../lib/format";
import { MODULE_BY_KEY } from "../../lib/modules";
import { uploadImage, useSignedUrls } from "../odkazy/data";
import {
  BUCKET, MOODS, averageMood, cleanTag, dayKey, dayLabel, happiestTag, isBlank, longestStreak, matches, memory, moodOf, newEntry,
  removePhoto, streak, tagCounts, useDeleteEntry, useJournal, useSaveEntry, type JournalEntry,
} from "./data";

const MODULE = MODULE_BY_KEY.denik;
const DNI: [string, string, string] = ["den", "dny", "dní"];
const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const WD = ["po", "út", "st", "čt", "pá", "so", "ne"];

/** Barva dne podle nálady; zápis bez nálady je jen tlumený. */
const dayColor = (e: JournalEntry | undefined) => (e ? moodOf(e.mood)?.color ?? "color-mix(in srgb, var(--ink) 40%, transparent)" : undefined);

export function DenikScreen() {
  const { data: entries = [], isLoading, error } = useJournal();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<"zapisy" | "kalendar">("zapisy");
  const [open, setOpen] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const now = new Date();
  const today = dayKey(now);
  const byDay = useMemo(() => new Map(entries.map((e) => [e.day, e])), [entries]);
  const written = entries.filter((e) => !isBlank(e));
  const run = streak(entries, now);
  const thisYear = written.filter((e) => e.day.startsWith(String(now.getFullYear()))).length;
  const mem = memory(written, now);
  const tags = useMemo(() => tagCounts(written), [written]);
  const visible = written.filter((e) => matches(e, search));
  const photos = useSignedUrls(visible.filter((e) => e.storage_path).map((e) => e.storage_path!), BUCKET);
  const todayEntry = byDay.get(today);

  // ?nova=1 z karty na Dnes: rovnou dnešní zápis
  useEffect(() => {
    if (!params.has("nova")) return;
    setParams({}, { replace: true });
    setOpen(today);
  }, [params, setParams, today]);

  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  return (
    <div className="screen module" style={{ "--accent": MODULE.color, "--deep": MODULE.deep } as CSSProperties}>
      <div className="band">
        <Topbar title={MODULE.name} />
        <div className="hero">
          <span className="icon-slot"><Icon name="denik" size={96} /></span>
          <span className="hero-num">{run}</span>
          <span className="hero-cap">{plural(run, DNI)} v řadě</span>
          <p className="hero-line">Letos {thisYear} {plural(thisYear, ["zápis", "zápisy", "zápisů"])}</p>
        </div>
        <button className="btn-hero" onClick={() => setOpen(today)}>
          <Icon name={todayEntry && !isBlank(todayEntry) ? "i-edit" : "i-plus"} size={24} /> {todayEntry && !isBlank(todayEntry) ? "Psát dál do dneška" : "Napsat dnešek"}
        </button>
      </div>

      {error && <p className="error">Nepodařilo se načíst deník. Zkontroluj připojení.</p>}

      {mem && (
        <button className="panel dn-memory" onClick={() => setOpen(mem.entry.day)}>
          <span className="small muted">{mem.label} · {dayLabel(mem.entry.day, now)}</span>
          <span className="dn-memory-text">{mem.entry.text}</span>
        </button>
      )}

      <div className="panel dn-month">
        <span className="small muted">{MONTHS[now.getMonth()][0].toUpperCase() + MONTHS[now.getMonth()].slice(1)} · nálada</span>
        <div className="dn-strip" aria-hidden="true">
          {[...Array(lastDay)].map((_, i) => {
            const e = byDay.get(dayKey(new Date(now.getFullYear(), now.getMonth(), i + 1)));
            return <i key={i} style={{ background: e && !isBlank(e) ? dayColor(e) : undefined }} />;
          })}
        </div>
      </div>

      <Tabs label="Zobrazení" value={tab} onChange={setTab} items={[{ id: "zapisy", label: "Zápisy" }, { id: "kalendar", label: "Kalendář" }]} />

      {tab === "zapisy" && (
        <div className="tab-panel">
          {written.length > 0 && (
            <input className="input" type="search" placeholder="Hledat v zápisech nebo #štítek" aria-label="Hledat" value={search} onChange={(e) => setSearch(e.target.value)} />
          )}
          {tags.length > 0 && (
            <div className="chips" role="group" aria-label="Štítky">
              {tags.slice(0, 12).map(({ tag, count }) => (
                <button key={tag} className={`chip${search === `#${tag}` ? " on" : ""}`} aria-pressed={search === `#${tag}`} onClick={() => setSearch(search === `#${tag}` ? "" : `#${tag}`)}>
                  #{tag} <span className="chip-count">{count}</span>
                </button>
              ))}
            </div>
          )}
          {isLoading ? <p className="empty">Načítám…</p> : visible.length === 0 ? (
            <p className="empty">{written.length === 0 ? "Zatím prázdno. Napiš pár vět o dnešku, co se stalo, co tě napadlo." : "Na tohle hledání nic."}</p>
          ) : (
            <ul className="dn-list">
              {visible.map((e) => {
                const mood = moodOf(e.mood);
                const src = e.storage_path ? photos.data?.[e.storage_path] : e.image_url;
                return (
                  <li key={e.id}>
                    <button className="dn-entry" onClick={() => setOpen(e.day)}>
                      <span className="dn-entry-head">
                        <b>{dayLabel(e.day, now)}</b>
                        {mood && <span className="dn-mood"><i style={{ background: mood.color }} />{mood.name}</span>}
                      </span>
                      <span className="dn-entry-body">
                        {e.text.trim() && <span className="dn-entry-text">{e.text}</span>}
                        {src && <img className="dn-thumb" src={src} alt="" />}
                      </span>
                      {e.tags.length > 0 && <span className="dn-tags">{e.tags.map((t) => <span key={t}>#{t}</span>)}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === "kalendar" && <CalendarTab entries={written} byDay={byDay} onOpen={setOpen} />}

      {open && <Writer key={open} day={open} existing={byDay.get(open) ?? null} tags={tags.map((t) => t.tag)} onClose={() => setOpen(null)} />}
    </div>
  );
}

function CalendarTab({ entries, byDay, onOpen }: { entries: JournalEntry[]; byDay: Map<string, JournalEntry>; onOpen: (day: string) => void }) {
  const now = new Date();
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7;
  const inMonth = entries.filter((e) => e.day.startsWith(dayKey(month).slice(0, 7)));
  const avg = averageMood(inMonth);
  const best = longestStreak(entries);
  const happy = happiestTag(entries);
  const today = dayKey(now);
  const isCurrent = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const yearLead = (yearStart.getDay() + 6) % 7;
  const yearDays = Math.round((new Date(now.getFullYear() + 1, 0, 1).getTime() - yearStart.getTime()) / 86_400_000);

  return (
    <div className="tab-panel">
      <div className="panel">
        <div className="dn-cal-head">
          <button className="icon-btn" aria-label="Předchozí měsíc" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="i-back" size={18} /></button>
          <h3>{MONTHS[month.getMonth()]} {month.getFullYear()}</h3>
          <button className="icon-btn dn-next" aria-label="Další měsíc" disabled={isCurrent} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="i-back" size={18} /></button>
        </div>
        <div className="dn-cal">
          {WD.map((w) => <span key={w} className="dn-wd">{w}</span>)}
          {[...Array(lead)].map((_, i) => <span key={`l${i}`} />)}
          {[...Array(days)].map((_, i) => {
            const key = dayKey(new Date(month.getFullYear(), month.getMonth(), i + 1));
            const e = byDay.get(key);
            const filled = e && !isBlank(e);
            const future = key > today;
            return (
              <button
                key={key}
                className={`dn-day${filled ? " filled" : ""}${key === today ? " today" : ""}`}
                style={filled ? { background: dayColor(e) } : undefined}
                disabled={future}
                aria-label={`${i + 1}. ${filled ? moodOf(e!.mood)?.name ?? "zápis" : "bez zápisu"}`}
                onClick={() => onOpen(key)}
              >{i + 1}</button>
            );
          })}
        </div>
        <div className="dn-legend">{MOODS.map((m) => <span key={m.value}><i style={{ background: m.color }} />{m.name}</span>)}</div>
      </div>

      <div className="score dn-stats">
        <div><b>{avg === null ? "–" : avg.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })}</b><span>nálada za měsíc</span></div>
        <div><b>{best}</b><span>nejdelší série</span></div>
        <div><b className="dn-stat-tag">{happy ? `#${happy}` : "–"}</b><span>kdy je ti nejlíp</span></div>
      </div>

      <div className="panel">
        <span className="small muted">Rok {now.getFullYear()}</span>
        <div className="dn-year" aria-hidden="true">
          {[...Array(yearLead)].map((_, i) => <i key={`y${i}`} className="blank" />)}
          {[...Array(yearDays)].map((_, i) => {
            const e = byDay.get(dayKey(new Date(now.getFullYear(), 0, i + 1)));
            return <i key={i} style={e && !isBlank(e) ? { background: dayColor(e) } : undefined} />;
          })}
        </div>
      </div>
    </div>
  );
}

/** Zápis dne: ukládá se sám chvíli po psaní a při zavření. Prázdný zápis se smaže. */
function Writer({ day, existing, tags, onClose }: { day: string; existing: JournalEntry | null; tags: string[]; onClose: () => void }) {
  const [entry, setEntry] = useState<JournalEntry>(() => existing ?? newEntry(day));
  const [tagText, setTagText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"" | "saved" | "error">("");
  const save = useSaveEntry();
  const remove = useDeleteEntry();
  const dirty = useRef(false);
  const stored = useRef(!!existing);
  const latest = useRef(entry);
  latest.current = entry;
  const photo = useSignedUrls(entry.storage_path ? [entry.storage_path] : [], BUCKET);
  const src = entry.storage_path ? photo.data?.[entry.storage_path] : entry.image_url;

  const flush = () => {
    if (!dirty.current) return;
    dirty.current = false;
    const e = latest.current;
    if (isBlank(e)) {
      if (stored.current) remove.mutate(e);
      stored.current = false;
      return;
    }
    stored.current = true;
    save.mutate({ ...e, updated_at: new Date().toISOString() }, { onSuccess: () => setStatus("saved"), onError: () => setStatus("error") });
  };
  const change = (patch: Partial<JournalEntry>) => {
    dirty.current = true;
    setStatus("");
    setEntry((prev) => ({ ...prev, ...patch }));
  };

  useEffect(() => {
    if (!dirty.current) return;
    const t = window.setTimeout(flush, 900);
    return () => window.clearTimeout(t);
  });
  useEffect(() => {
    const away = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  });

  const close = () => { flush(); onClose(); };
  const addTag = (raw: string) => {
    const t = cleanTag(raw);
    setTagText("");
    if (t && !entry.tags.includes(t)) change({ tags: [...entry.tags, t] });
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === " ") { e.preventDefault(); addTag(tagText); }
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const old = entry.storage_path;
      const up = await uploadImage(file, BUCKET);
      change({ storage_path: up.storage_path, image_url: up.image_url });
      if (old) void removePhoto(old);
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  };
  const suggestions = tags.filter((t) => !entry.tags.includes(t)).slice(0, 8);
  const label = dayLabel(day);

  return (
    <Sheet title={day === dayKey(new Date()) ? `Dnes · ${label.split(" ").slice(1).join(" ")}` : label} onClose={close}>
      <span className="field-label">Jak ses měl? (nepovinné)</span>
      <div className="dn-moods" role="radiogroup" aria-label="Nálada">
        {MOODS.map((m) => (
          <button key={m.value} type="button" role="radio" aria-checked={entry.mood === m.value} className={entry.mood === m.value ? "on" : ""} onClick={() => change({ mood: entry.mood === m.value ? null : m.value })}>
            <i style={{ background: m.color }} />{m.name}
          </button>
        ))}
      </div>

      <label htmlFor="dn-text" className="sr-only">Zápis</label>
      <textarea
        id="dn-text"
        className="input dn-text"
        rows={9}
        maxLength={20000}
        placeholder="Co se dnes stalo, co tě napadlo, cokoliv…"
        autoFocus={!existing?.text}
        value={entry.text}
        onChange={(e) => change({ text: e.target.value })}
      />

      <span className="field-label">Štítky</span>
      <div className="chips dn-tag-chips">
        {entry.tags.map((t) => (
          <button key={t} type="button" className="chip on" aria-label={`Odebrat štítek ${t}`} onClick={() => change({ tags: entry.tags.filter((x) => x !== t) })}>#{t} ×</button>
        ))}
        {suggestions.map((t) => <button key={t} type="button" className="chip" onClick={() => addTag(t)}>#{t}</button>)}
      </div>
      <input className="input" placeholder="Nový štítek, třeba práce" aria-label="Nový štítek" autoComplete="off" value={tagText} onChange={(e) => setTagText(e.target.value)} onKeyDown={onTagKey} onBlur={() => tagText.trim() && addTag(tagText)} />

      <span className="field-label">Fotka</span>
      {src ? (
        <div className="dn-photo">
          <img src={src} alt="Fotka k zápisu" />
          <button type="button" className="link danger" onClick={() => { const old = entry.storage_path; change({ storage_path: null, image_url: null }); if (old) void removePhoto(old); }}>Odebrat fotku</button>
        </div>
      ) : (
        <label className="btn tap wide dn-photo-btn">
          <Icon name="i-plus" size={20} /> {busy ? "Nahrávám…" : "Přidat fotku"}
          <input className="sr-only" type="file" accept="image/*" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      )}

      <button className="btn dark tap wide" onClick={close}>Hotovo</button>
      <p className="small muted dn-status" aria-live="polite">
        {status === "error" ? "Nepodařilo se uložit, zkus to znovu." : status === "saved" ? "Uloženo" : "Ukládá se samo"}
      </p>
      {existing && !isBlank(existing) && (
        <button className="link danger" onClick={async () => {
          if (!(await confirmAction(`Smazat zápis ${label}?`))) return;
          dirty.current = false;
          remove.mutate(latest.current);
          onClose();
        }}>Smazat zápis</button>
      )}
    </Sheet>
  );
}

