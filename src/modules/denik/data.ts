import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createStore } from "../../lib/db";
import { supabase } from "../../lib/supabase";

export const BUCKET = "denik";
/** Fotka k zápisu co nejmenší: delší strana 720 px, JPEG 0,55 (obvykle 30–70 kB). */
export const PHOTO_SIZE = { max: 720, quality: 0.55 };

export async function removePhoto(path: string) {
  if (supabase) await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
}

export interface JournalEntry {
  id: string;
  /** Den zápisu v místním čase „2026-12-19“. Na den je jeden zápis. */
  day: string;
  text: string;
  /** 1 mizerně … 5 skvěle, nebo null. */
  mood: number | null;
  tags: string[];
  storage_path: string | null;
  /** Jen v ukázkovém režimu bez Supabase: fotka jako data URL. */
  image_url?: string | null;
  created_at: string;
  updated_at: string;
}

/** Nálady jako počasí: od zataženého modrošedého po slunečně oranžovou (jedna souvislá škála, ne duha). */
export const MOODS: { value: number; name: string; color: string }[] = [
  { value: 1, name: "Mizerně", color: "#7D8BA8" },
  { value: 2, name: "Nic moc", color: "#A9B4C4" },
  { value: 3, name: "V pohodě", color: "#D8CBA6" },
  { value: 4, name: "Fajn", color: "#F2C14E" },
  { value: 5, name: "Skvěle", color: "#FF8C42" },
];
export const moodOf = (v: number | null | undefined) => MOODS.find((m) => m.value === v) ?? null;

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromDayKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const store = createStore<JournalEntry>("journal_entries", "day");
const KEY = ["journal_entries"];
const byNewest = (a: JournalEntry, b: JournalEntry) => b.day.localeCompare(a.day);

export const useJournal = () =>
  useQuery({ queryKey: KEY, queryFn: async () => (await store.list("1970-01-01")).map((e) => ({ ...e, tags: e.tags ?? [] })).sort(byNewest) });

/** Uložení zápisu dne. V Supabase podle (uživatel, den), takže zápis z jiného zařízení se nezdvojí. */
async function saveEntry(entry: JournalEntry) {
  if (!supabase) return store.upsert([entry]);
  const { image_url: _local, ...row } = entry;
  const { error } = await supabase.from("journal_entries").upsert(row, { onConflict: "user_id,day" });
  if (error) throw error;
}

export function newEntry(day: string, now = new Date()): JournalEntry {
  const iso = now.toISOString();
  return { id: crypto.randomUUID(), day, text: "", mood: null, tags: [], storage_path: null, created_at: iso, updated_at: iso };
}

export const isBlank = (e: Pick<JournalEntry, "text" | "mood" | "tags" | "storage_path" | "image_url">) =>
  !e.text.trim() && !e.mood && !e.tags.length && !e.storage_path && !e.image_url;

export function useSaveEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveEntry,
    onMutate: async (entry: JournalEntry) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<JournalEntry[]>(KEY);
      queryClient.setQueryData<JournalEntry[]>(KEY, (list = []) => [...list.filter((e) => e.day !== entry.day), entry].sort(byNewest));
      return { previous };
    },
    onError: (_e, _v, context) => queryClient.setQueryData(KEY, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: JournalEntry) => {
      if (entry.storage_path) await removePhoto(entry.storage_path);
      await store.remove(entry.id);
    },
    onMutate: async (entry: JournalEntry) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<JournalEntry[]>(KEY);
      queryClient.setQueryData<JournalEntry[]>(KEY, (list = []) => list.filter((e) => e.id !== entry.id));
      return { previous };
    },
    onError: (_e, _v, context) => queryClient.setQueryData(KEY, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

/** Série: kolik dní v řadě je zápis, končí dneškem (nebo včerejškem, když dnešek ještě není). */
export function streak(entries: JournalEntry[], now = new Date()): number {
  const days = new Set(entries.filter((e) => !isBlank(e)).map((e) => e.day));
  let d = days.has(dayKey(now)) ? now : addDays(now, -1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}

/** Nejdelší série za celou dobu. */
export function longestStreak(entries: JournalEntry[]): number {
  const days = [...new Set(entries.filter((e) => !isBlank(e)).map((e) => e.day))].sort();
  let best = 0, run = 0, prev: string | null = null;
  for (const day of days) {
    run = prev && dayKey(addDays(fromDayKey(prev), 1)) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/** Vzpomínka: zápis přesně před rokem, jinak před měsícem. */
export function memory(entries: JournalEntry[], now = new Date()): { label: string; entry: JournalEntry } | null {
  const find = (d: Date) => entries.find((e) => e.day === dayKey(d) && e.text.trim());
  const yearAgo = find(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()));
  if (yearAgo) return { label: "Před rokem", entry: yearAgo };
  const monthAgo = find(new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()));
  return monthAgo ? { label: "Před měsícem", entry: monthAgo } : null;
}

/** Štítky od nejčastějších. */
export function tagCounts(entries: JournalEntry[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of entries) for (const t of e.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "cs"));
}

/** „#Práce “ → „práce“; prázdné nebo jen # → null. */
export function cleanTag(raw: string): string | null {
  const t = raw.trim().replace(/^#+/, "").replace(/\s+/g, "-").toLocaleLowerCase("cs").slice(0, 30);
  return t ? t : null;
}

/** Průměrná nálada zápisů (jen s náladou), nebo null. */
export function averageMood(entries: JournalEntry[]): number | null {
  const rated = entries.filter((e) => e.mood);
  return rated.length ? rated.reduce((s, e) => s + (e.mood ?? 0), 0) / rated.length : null;
}

/** Štítek, u kterého je nálada v průměru nejlepší (aspoň 3 zápisy s náladou). */
export function happiestTag(entries: JournalEntry[]): string | null {
  let best: { tag: string; avg: number } | null = null;
  for (const { tag } of tagCounts(entries)) {
    const avg = averageMood(entries.filter((e) => e.tags.includes(tag)));
    const rated = entries.filter((e) => e.tags.includes(tag) && e.mood).length;
    if (avg !== null && rated >= 3 && (!best || avg > best.avg)) best = { tag, avg };
  }
  return best?.tag ?? null;
}

/** Hledání bez ohledu na velikost písmen a diakritiku (text a štítky). */
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export function matches(e: JournalEntry, search: string): boolean {
  const needle = norm(search.trim().replace(/^#/, ""));
  return !needle || norm(`${e.text} ${e.tags.join(" ")}`).includes(needle);
}

const WEEKDAYS = ["Neděle", "Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek", "Sobota"];
/** „Pátek 18. 12.“, u jiného roku i rok. */
export function dayLabel(day: string, now = new Date()): string {
  const d = fromDayKey(day);
  const base = `${WEEKDAYS[d.getDay()]} ${d.getDate()}. ${d.getMonth() + 1}.`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}
