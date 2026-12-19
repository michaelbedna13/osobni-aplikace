# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Jeden člověk: autor appky (Michael), česky mluvící, iPhone. Appku používá ve všech situacích:
rychle jednou rukou venku (hospoda, cestou: +1 pivo, zapsat hlášku dřív, než ji zapomene),
v klidu doma (statistiky, procházení hlášek, nastavení), v ranní a večerní rutině (meditace,
trénink, deník) a ukazuje ji kamarádům (hlášky, statistiky piv).

## Product Purpose

Osobní „appka na všechno“: jedno místo pro malé každodenní záznamy a jejich statistiky.
Úspěch = zápis trvá pár vteřin, appka se otevírá ráda, statistiky jsou na první pohled čitelné
a dají se ukázat kamarádům.

## Positioning

Není to produktivní nástroj ani obecný tracker: je to osobní sbírka vlastních rituálů a historek
(piva s kamarády, hlášky party, meditace), postavená přesně na míru jednomu člověku a jeho partě.

## Operating Context

- PWA přidaná na plochu iPhonu (Safari), běží na celou obrazovku; GitHub Pages + Supabase.
- Moduly: Piva (počítadlo půllitrů 0,5 l, bez druhů piv; statistiky po dnech, týdnech, podle dne
  v týdnu), Hláškomat (hláška, autor, kontext, datum, oblíbená), Meditace (vlastní zvuky začátku a konce, zvonek během meditace, časovač s gongem,
  historie délek, týdenní cíl ve dnech s meditací), Vděčnost („Za co jsem dnes vděčný?“, série, mozaika, před rokem),
  Lidé a dárky (narozeniny, jmeniny podle jména, nápady na dárky, export do Kalendáře iPhonu).
  Trénink (doma s jednoručkami a s vlastní vahou: vlastní tréninky ze šablon, série × opakování × kg
  předvyplněné z minula, náhled před spuštěním, vedený trénink přes celou obrazovku (série → pauza → další série, série na čas samy), pauza s pípnutím, rekordy, cíl týdně).
  Cornhole (rodinné hry: týmy se zakládají jen pro danou hru, protože se pokaždé míchají jinak; 2 a víc týmů,
  nepovinně hráči, body sčítáním nebo rozdílem, zápis pytlíků na desce / v díře po kolech, do 21, zajímavosti
  (nejvíc bodů v kole, přetahovaná, obrat, nejtěsnější konec…) a výhry hráčů; k tomu hra Cornhole v mobilu
  pro 2–6 hráčů na jednom telefonu: házení prstem, vítr, body rozdílem nebo sčítáním, bilance party).
  Šipky (301 / 501 / 701, zavírání libovolně, na double nebo master, legy, zadávání po šipkách nebo součtem,
  návrh co hodit na zavření, průměry, žebříček a rekordy).
  Šachy (dva hráči na jednom telefonu, přes stůl nebo s otáčením desky, šachové hodiny bullet / blitz / rapid
  s přídavkem, pauza, vrácení tahu, remíza a vzdání, historie partií se zápisem PGN).
  Odkazy (ukládání z menu Sdílet přes Zkratku, náhledy, kolekce, obrázky a screenshoty, na později).
  Filmy a knihy (zapisují se ručně textem: chci / teď / hotovo, hodnocení, kdo doporučil, deník poznámek s datem a místem v díle,
  čtenářská výzva).
  Wishlist (cena, priorita, pravidlo 30 dní, koupeno / už nechci a „ušetřeno“).
  Místa (světlá mapa z OpenStreetMap, hledání míst, ťuknutí do mapy, seznamy, chci / byl jsem,
  navigace do Apple Map, Mapy.com a Google).
  Nákup (nákupní seznam: položky se samy řadí podle oddělení v obchodě, množství z textu „2 mléka“, odškrtávání do košíku,
  návrhy toho, co kupuješ často, sdílení seznamu zprávou).
  Kalendář (připomínky k odškrtnutí a události v čase, opakování denně až ročně, upozornění v nastavený čas
  a volitelný ranní přehled; seznam Zmeškané / Dnes / Zítra / Tento týden / Později a měsíční přehled s tečkami;
  k vlastním záznamům se přidávají narozeniny, svátky a platby; „Co tě čeká“ na Dnes; odběr do Kalendáře v iPhonu).
  Untrois (osobní brand, zamčený vlastním heslem podle čísla 13: nástěnka na brainstorming – fotky, odkazy s náhledem a poznámky; významy čísla 13 rozlišené na ověřitelné a výklad; odpočet do pátku 13.).
  Dech – dechová cvičení (krabicové, 4-7-8, rezonanční, fyziologický vzdech, prodloužený výdech, střídavé,
  Wim Hof s měřením zadržení dechu; animovaný průvodce s tóny, historie).
  Deník (jeden zápis na den: text, volitelně nálada, štítky a fotka; ukládá se sám; série dní, „Před rokem“,
  hledání, kalendář nálad a rok v pixelech; večerní připomínka, když dnes chybí zápis; každý účet má svůj).
  Finance (pravidelné výdaje jako nájem, internet a energie se dnem splatnosti, předplatné s obnovami, měsíční
  a roční součet všeho pravidelného, příjmy pravidelné i jednorázové s měsíční bilancí „zbývá“, kdo komu dluží, spořicí cíle, útrata za piva).
- Obrazovka Dnes: datum a kdo má svátek, počasí v jednom řádku (Open-Meteo), dluhy (bilance po lidech), pás připnutých modulů s rychlou akcí, kdo brzy slaví (7 dní), „Za co jsem dnes
  vděčný?“, jeden odkaz „Na později“. Pořadí připnutých modulů se upravuje jen v Profilu.
- Zvuky (gong, pípnutí, zvonky) hrají i v tichém režimu iPhonu (Profil → Zvuky, jde vypnout; daň: hudba z jiné appky
  se při zvuku zastaví).
- Vzhled v Profilu: Černý (výchozí – tmavý, barva modulu jen jemně v ikonách a přechodu), barevný (moduly ve svých
  barvách), nebo duotone jako logo – krémová na off-black nebo na lesní
  zelené. Platí pro zařízení.
- Upozornění (Web Push, appka z plochy, iOS 16.4+): ráno kdo dnes a zítra slaví i s nápady na dárek, den předem
  platby a obnovy předplatného, odpoledne nákupní seznam, večer meditace a vděčnost (jen když dnes chybí), den předem
  pátek 13. Každý druh jde v Profilu vypnout a posunout na jinou hodinu; ťuknutí otevře příslušný modul,
  nepřečtená upozornění ukazuje odznak na ikoně a otevření appky ho smaže.

## Capabilities and Constraints

- React + TypeScript + Vite, plain CSS (`src/styles/app.css`), bez UI knihovny.
- Data jen přihlášeného uživatele (Supabase RLS); ukázkový režim bez Supabase v prohlížeči.
- iOS PWA omezení: žádné widgety, zvuk až po ťuknutí, při zamčeném displeji neběží JS. Upozornění proto posílá
  server (funkce Supabase `untrois-push`, každou hodinu přes `pg_cron`), povolení se musí vyžádat ťuknutím.
- Čeština všude, včetně tvarů slov (1 pivo, 2 piva, 5 piv).

## Brand Commitments

- **Čistý světlý styl s duší** (v3, říjen 2026): bílé karty, výrazné nadpisy Anton verzálkami, hlavní akce
  jako pilulky v barvě modulu, tmavé off-black přepínače, jedno pozadí pro celou appku: zrnitý barevný přechod,
  který dole slábne do bílé; mění se jen barva podle modulu.
  **Ikony jako vystřižené z papíru** (plné off-black siluety s výstřižky, inspirace štětcovou kresbou a vystřiženými
  tvary), bez podkladových dlaždic. Pixel art z appky zmizel (zůstal jen ve hře Cornhole). Ikona appky: květina se 13 lístky a okem.
  Čistou černou uživatel nechce, tmavé prvky jsou vždy off-black.
- Uživatel má rád: clean minimalism, neo brutalism, Bauhaus; jeho reference (screenshoty):
  pastelové karty s černým obrysem a tvrdým stínem, obrazovky v plných barvách, hravé ilustrace.
- „Fun“ podle uživatele: odměny a radost z akce (animace, oslava), plné barvy a velké tvary,
  hravé „živé“ postavičky/ilustrace, vtipné české texty.
- Výtky k verzi 1: všechno vypadá stejně (samé bílé karty), nudné a málo barev,
  statistiky a grafy se špatně čtou.

## Evidence on Hand

- Skutečná data: 110 piv (18. 8.–27. 9. 2026), 18 hlášek party (autoři Mišák, Juza, Jachym…).
- Žádné vlastní logo ani ilustrace; vše se kreslí v kódu (SVG).

## Product Principles

1. Zápis jedním ťuknutím; hlavní akce každého modulu je vždy největší věc na obrazovce.
2. Každý modul má na první pohled vlastní tvář – nikdy „samé stejné karty“.
3. Čísla se čtou bez přemýšlení: jedna hlavní informace na blok, srovnání vyjádřené tvarem, ne tabulkou.
4. Akce se odmění: každý zápis má viditelnou, hravou odezvu.
5. Appka mluví jako kamarád z party, ne jako úřad.

## Accessibility & Inclusion

Čitelnost venku na slunci a ve tmě hospody; dotykové cíle min. 44 px; respektovat
„Omezit pohyb“ v iOS.
