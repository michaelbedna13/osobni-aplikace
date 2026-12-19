// Registr modulů: název, barva a plán. Ikony modulů jsou v src/lib/icons.ts (scripts/draw-icons.mjs).

export type ModuleKey =
  | "piva" | "hlaskomat" | "trenink" | "meditace" | "lide" | "vdecnost"
  | "odkazy" | "mista" | "filmy" | "wishlist" | "finance" | "cornhole" | "dech" | "untrois" | "skore" | "sachy" | "nakup" | "kalendar" | "denik";

export interface ModuleDef {
  key: ModuleKey;
  name: string;
  color: string;
  /** Tmavší odstín (detaily pozadí obrazovky, tmavší tvary). */
  deep: string;
  /** Světlejší odstín (odlesky v pozadí). */
  light: string;
  /** Fáze, ve které modul vznikne (viz docs/KONCEPT.md). */
  phase: 1 | 2 | 3 | 4;
  /** Modul je hotový a má vlastní obrazovku. */
  ready?: boolean;
  /** Soukromý modul: vidí ho jen účet s příznakem `app_metadata.<key> = true` v Supabase (viz src/lib/access.ts). */
  private?: boolean;
  /** Rychlá akce na kartě v pásu „Moje moduly“ a v nabídce (+). */
  quickAction: string;
  /** Co modul bude umět – zobrazuje se, dokud se modul staví. */
  plan: string[];
}

export const MODULES: ModuleDef[] = [
  {
    key: "untrois", name: "untrois", color: "#CEF17B", deep: "#7BA33A", light: "#EEFBC9", phase: 1, ready: true, private: true, quickAction: "Zapsat nápad",
    plan: ["Nápady na brand", "Co všechno znamená číslo 13", "Odpočet do pátku 13."]
  },
  {
    key: "kalendar", name: "Kalendář", color: "#FF7D6B", deep: "#C2453A", light: "#FFD3CC", phase: 1, ready: true, quickAction: "Přidat do kalendáře",
    plan: ["Připomínky k odškrtnutí a události v čase", "Opakování a upozornění", "Narozeniny a platby na jednom místě", "Odběr do Kalendáře v iPhonu"]
  },
  {
    key: "denik", name: "Deník", color: "#B5B35C", deep: "#6E6C2A", light: "#E8E6B5", phase: 1, ready: true, quickAction: "Napsat dnešek",
    plan: ["Zápis na každý den", "Nálada, štítky a fotka", "Před rokem a kalendář nálad", "Večerní připomínka"]
  },
  {
    key: "nakup", name: "Nákup", color: "#38B7A0", deep: "#1E7466", light: "#B5EADF", phase: 1, ready: true, quickAction: "Přidat na nákup",
    plan: ["Seznam seřazený podle oddělení v obchodě", "Odškrtávání v košíku", "Návrhy toho, co kupuješ často", "Sdílení seznamu zprávou"]
  },
  {
    key: "piva", name: "Piva", color: "#FEAE34", deep: "#F77622", light: "#FEE761", phase: 1, ready: true, quickAction: "Přidat pivo",
    plan: ["+1 pivo jedním ťuknutím", "Statistiky po dnech a týdnech", "Den v týdnu, kdy piju nejvíc"]
  },
  {
    key: "hlaskomat", name: "Hláškomat", color: "#0099DB", deep: "#124E89", light: "#2CE8F5", phase: 1, ready: true, quickAction: "Zapsat hlášku",
    plan: ["Převzetí stávajícího Hláškomatu i s hláškami", "Hláška dne", "Autor propojený s modulem Lidé", "Hláška jako obrázek do chatu"]
  },
  {
    key: "trenink", name: "Trénink", color: "#E43B44", deep: "#A22633", light: "#F6757A", phase: 2, ready: true, quickAction: "Začít trénink",
    plan: ["Knihovna cviků a šablony tréninků", "Předvyplnění z minula", "Časovač pauzy", "Osobní rekordy a progres"]
  },
  {
    key: "meditace", name: "Meditace", color: "#63C74D", deep: "#3E8948", light: "#B8E986", phase: 2, ready: true, quickAction: "Začít meditaci",
    plan: ["Časovač s gongem", "Historie meditací a jejich délky", "Cíl, např. 5 dní v týdnu, a série", "Statistiky"]
  },
  {
    key: "dech", name: "Dech", color: "#73BED3", deep: "#3B7D96", light: "#D6F2F7", phase: 2, ready: true, quickAction: "Krabicové dýchání",
    plan: ["Wim Hof, krabicové, 4-7-8, rezonanční a další", "Animovaný průvodce s tóny", "Historie a nejdelší zadržení dechu"]
  },
  {
    key: "lide", name: "Narozeniny", color: "#B55088", deep: "#68386C", light: "#F6757A", phase: 1, ready: true, quickAction: "Přidat nápad na dárek",
    plan: ["Narozeniny a jmeniny kamarádů", "Nápady na dárky během roku", "Odběr do Kalendáře v iPhonu", "Poznámky k lidem"]
  },
  {
    key: "vdecnost", name: "Vděčnost", color: "#E4A672", deep: "#B86F50", light: "#EAD4AA", phase: 1, ready: true, quickAction: "Zapsat vděčnost",
    plan: ["Za co jsem dnes vděčný?", "Série dní v řadě", "Mozaika posledních týdnů", "Vzpomínka na starší zápis"]
  },
  {
    key: "cornhole", name: "Cornhole", color: "#D77643", deep: "#BE4A2F", light: "#EAD4AA", phase: 1, ready: true, quickAction: "Nová hra",
    plan: ["Týmy s hráči", "Zápis pytlíků po kolech", "Víc týmů najednou", "Výhry a rekordy"]
  },
  {
    key: "skore", name: "Šipky", color: "#A884F3", deep: "#5E3FA8", light: "#D9C8FB", phase: 1, ready: true, quickAction: "Nová hra",
    plan: ["301, 501 a 701", "Zavírání na double nebo master", "Co hodit na zavření", "Legy, průměry a rekordy"]
  },
  {
    key: "sachy", name: "Šachy", color: "#C0CBDC", deep: "#5A6988", light: "#E4ECF5", phase: 1, ready: true, quickAction: "Nová partie",
    plan: ["Dva hráči na jednom telefonu", "Šachové hodiny: bullet, blitz, rapid", "Hra přes stůl nebo s otáčením desky", "Historie partií a zápis"]
  },
  {
    key: "odkazy", name: "Odkazy", color: "#C77DF3", deep: "#7E3BAE", light: "#EBD3FB", phase: 1, ready: true, quickAction: "Uložit odkaz",
    plan: ["Uložení odkazu s náhledem", "Kolekce a moodboardy", "Uložení z menu Sdílet přes Zkratku", "Obrázky a screenshoty"]
  },
  {
    key: "mista", name: "Místa", color: "#6F8CF7", deep: "#3A4FA8", light: "#C9D5FD", phase: 3, ready: true, quickAction: "Přidat místo",
    plan: ["Mapa s místy, kam se chceš podívat", "Seznamy a plány výletů", "Navigace v Apple Mapách nebo Mapy.com", "Import z Google Map"]
  },
  {
    key: "filmy", name: "Filmy / Knihy", color: "#8B9BB4", deep: "#4A5874", light: "#C0CBDC", phase: 3, ready: true, quickAction: "Přidat film nebo knihu",
    plan: ["Chci vidět / přečíst", "Hledání s plakáty a obálkami", "Kde film běží", "Čtenářská výzva"]
  },
  {
    key: "wishlist", name: "Wishlist", color: "#F98DB9", deep: "#A8336A", light: "#FDD9E8", phase: 3, ready: true, quickAction: "Přidat přání",
    plan: ["Věci, co chceš koupit", "Cena a priorita", "Pravidlo 30 dní", "Propojení se spořením"]
  },
  {
    key: "finance", name: "Finance", color: "#FEE761", deep: "#D9A21E", light: "#FFF7C2", phase: 4, ready: true, quickAction: "Přidat výdaj",
    plan: ["Předplatné a jejich obnovy", "Spořicí cíle", "Kdo mi dluží a komu dlužím", "Útrata za piva"]
  },
];

export const MODULE_BY_KEY = Object.fromEntries(MODULES.map((m) => [m.key, m])) as Record<ModuleKey, ModuleDef>;

export const isModuleKey = (value: string | undefined): value is ModuleKey =>
  !!value && value in MODULE_BY_KEY;

export const DEFAULT_PINNED: ModuleKey[] = ["meditace", "piva", "hlaskomat", "vdecnost", "lide"];
