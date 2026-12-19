import { describe, expect, it } from "vitest";
import { cleanTag, happiestTag, isBlank, longestStreak, matches, memory, newEntry, streak, tagCounts, type JournalEntry } from "./data";

const e = (day: string, p: Partial<JournalEntry> = {}): JournalEntry => ({ ...newEntry(day), text: "něco", ...p });

describe("Deník", () => {
  const now = new Date(2026, 11, 19);

  it("série končí dneškem, nebo včerejškem, když dnešek ještě není", () => {
    const list = [e("2026-12-18"), e("2026-12-17"), e("2026-12-16"), e("2026-12-14")];
    expect(streak(list, now)).toBe(3);
    expect(streak([e("2026-12-19"), ...list], now)).toBe(4);
    expect(streak([e("2026-12-17")], now)).toBe(0);
    expect(streak([e("2026-12-18", { text: "" })], now)).toBe(0);
  });

  it("nejdelší série přes celou dobu", () => {
    expect(longestStreak([e("2026-01-01"), e("2026-01-02"), e("2026-01-03"), e("2026-02-10"), e("2026-02-11")])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("prázdný zápis = bez textu, nálady, štítků i fotky", () => {
    expect(isBlank(newEntry("2026-12-19"))).toBe(true);
    expect(isBlank({ ...newEntry("2026-12-19"), mood: 3 })).toBe(false);
    expect(isBlank({ ...newEntry("2026-12-19"), text: "  " })).toBe(true);
  });

  it("vzpomínka: přesně před rokem, jinak před měsícem", () => {
    expect(memory([e("2025-12-19"), e("2026-11-19")], now)?.label).toBe("Před rokem");
    expect(memory([e("2026-11-19")], now)?.label).toBe("Před měsícem");
    expect(memory([e("2026-11-18")], now)).toBeNull();
  });

  it("štítky: čištění, počty a kdy je nejlíp", () => {
    expect(cleanTag("  #Práce  ")).toBe("práce");
    expect(cleanTag("#")).toBeNull();
    expect(cleanTag("dlouhý výlet")).toBe("dlouhý-výlet");
    const list = [
      e("2026-12-01", { tags: ["tenis"], mood: 5 }), e("2026-12-02", { tags: ["tenis"], mood: 4 }), e("2026-12-03", { tags: ["tenis", "práce"], mood: 5 }),
      e("2026-12-04", { tags: ["práce"], mood: 2 }), e("2026-12-05", { tags: ["práce"], mood: 3 }),
    ];
    expect(tagCounts(list)[0]).toEqual({ tag: "práce", count: 3 });
    expect(happiestTag(list)).toBe("tenis");
  });

  it("hledá bez diakritiky i podle štítku", () => {
    const x = e("2026-12-19", { text: "Běh kolem přehrady", tags: ["sport"] });
    expect(matches(x, "prehrady")).toBe(true);
    expect(matches(x, "#sport")).toBe(true);
    expect(matches(x, "tenis")).toBe(false);
  });
});
