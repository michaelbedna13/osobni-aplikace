# Nastavení: Supabase, GitHub Pages a iPhone

Jednorázové kroky, které musíš udělat ty (vyžadují tvůj účet).

## 1. Supabase ✅ projekt založený

- Projekt: `osobni-aplikace`, region Central EU (Frankfurt)
- Project ID: `nvjyxwsyrcslaruvqkkm`, URL: `https://nvjyxwsyrcslaruvqkkm.supabase.co`
- Veřejné údaje (URL a publishable klíč) jsou v [`.env.production`](../.env.production).
  Jsou veřejné záměrně, data chrání pravidla Row Level Security.

Zbývá v Supabase:

1. **Napojení na GitHub:** Project Settings → Integrations → GitHub
   - Working directory: `.`
   - Deploy to production: **zapnuto**, Production branch name: **`main`**
   - *Enable integration*
   - Supabase pak sám nahraje tabulky ze `supabase/migrations/` po každé změně na `main`.
     **Tabulky proto nezakládej ručně v SQL Editoru.**
2. **Tvůj uživatel:** Authentication → Users → *Add user* → *Create new user*
   (e-mail + heslo, zaškrtni *Auto Confirm User*)
3. **Vypnutí registrace:** Authentication → Sign In / Providers → vypni *Allow new users to sign up*
4. **Adresa appky:** Authentication → URL Configuration → *Site URL* =
   `https://michaelbedna13.github.io/osobni-aplikace/`

Přístupový token Supabase ani heslo k databázi do GitHubu dávat **není potřeba**,
tabulky nahrává integrace Supabase ↔ GitHub.

## 2. GitHub

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**
2. Appka se nasazuje z větve **`main`**. Po každém pushi na `main` workflow
   *Nasazení na GitHub Pages* sestaví appku a zveřejní ji na
   `https://michaelbedna13.github.io/osobni-aplikace/`

## 3. iPhone

1. Otevři `https://michaelbedna13.github.io/osobni-aplikace/` v **Safari**
2. Sdílet → **Přidat na plochu**
3. Spusť appku z plochy a přihlas se e-mailem a heslem z kroku 1.2

## 4. Import dat z původních appek

V appce: **Profil → Import ze zálohy → Vybrat soubor** a pak **Importovat**.
Funguje pro zálohu piv (`piva-….json`) i Hláškomatu (`hlaskomat-zaloha-….json`).
Import jde spustit opakovaně, nic se nezdvojí.

## 5. Upozornění (push)

Upozornění posílá funkce Supabase `untrois-push`, kterou každou celou hodinu spustí `pg_cron`. Klíče VAPID si funkce
vytvoří sama při prvním volání a drží je v tabulce `push_vapid` (čte ji jen service role). Žádné tajné klíče se nikam nezadávají.

1. **SQL Editor** → vlož celý soubor `supabase/migrations/20261010120000_upozorneni.sql` → **Run**
   (tabulky `push_subscriptions`, `notification_log`, `push_vapid`, sloupec `user_settings.notification_prefs`, hodinový job)
   a pak stejně `supabase/migrations/20261010130000_upozorneni_prava.sql` (práva pro funkci; nové tabulky se tu
   automaticky nezpřístupňují ani service roli).
2. **Edge Functions** → **Deploy a new function** → **Via Editor**, název `untrois-push`,
   obsah nahradit souborem `supabase/functions/untrois-push/index.ts` → **Deploy**.
3. V detailu funkce → **Details** vypnout **Enforce JWT verification** (volá ji pg_cron bez přihlášení;
   každé upozornění odejde nejvýš jednou za den, takže cizí volání nic nepokazí) → **Save**.
4. V iPhonu: appka z plochy → **Profil → Upozornění → Zapnout upozornění** → Povolit. Pak **Poslat zkušební**.

Funguje od iOS 16.4 a jen v appce přidané na plochu. Co a v kolik se posílá, se nastavuje v Profilu
(platí pro všechna zařízení, časy jsou v Europe/Prague).

## 5b. Kalendář

1. SQL Editor → spustit `supabase/migrations/20261213090000_kalendar.sql` (tabulka `calendar_items`, klíč odběru
   `user_settings.calendar_token` a kontrola upozornění každých 5 minut místo každou hodinu).
2. Edge Functions → nasadit znovu **untrois-push** a novou **untrois-kalendar**, obě s vypnutým **Verify JWT**
   (iPhone a pg_cron volají bez přihlášení; odběr vydá jen s platným tajným klíčem). Obě sdílejí
   `supabase/functions/_shared/kalendar.ts`, takže se nasazují s ním: `supabase functions deploy untrois-push
   untrois-kalendar --no-verify-jwt` (CLI ho přibalí samo; ve webovém editoru přidej soubor `_shared/kalendar.ts`).
3. V appce: Kalendář → dole **Odběr do Kalendáře v iPhonu** → Přidat do Kalendáře → Odebírat. V Profilu → Upozornění
   jsou nové přepínače **Kalendář** (záznamy v čas, který mají nastavený) a **Ranní přehled** (ve výchozím stavu vypnutý).

4. Widget na plochu: Kalendář → dole **Widget na plochu** → v okně postup. Widget kreslí zdarma aplikace
   Scriptable. Do telefonu se kopíruje jen zavaděč `widgets/scriptable/loader.js` (appka do něj doplní soukromou
   adresu až v telefonu); vzhled `widgets/scriptable/untrois-kalendar.js` vystavuje build na
   `<appka>/widgets/untrois-kalendar.js` a zavaděč si ho při každém obnovení stáhne, takže úpravy vzhledu se
   na plochu dostanou bez nového kopírování. Data bere z `untrois-kalendar?t=<klíč>&f=json` (vlastní záznamy na 30 dní), obnovuje se zhruba po
   15 minutách a umí malou, střední i velkou velikost a widgety na zamčené obrazovce. Po výměně adresy odběru je potřeba widget
   zkopírovat znovu.

Testy funkcí (Deno): `deno test supabase/functions/_shared/kalendar_test.ts supabase/functions/untrois-kalendar/ics_test.ts`.

## 6. Další člověk (třeba bratr)

Každý účet má svoje data, ostatní je nevidí (Row Level Security u všech tabulek).

1. Supabase → Authentication → Users → **Add user → Create new user**: e-mail, heslo, zaškrtnout **Auto Confirm User**.
2. Poslat mu adresu appky a přihlašovací údaje; v Safari **Sdílet → Přidat na plochu**, přihlásit se.
   Heslo si pak změní sám v Profilu → **Změnit heslo** (aspoň 8 znaků).
3. Doporučené: Authentication → Sign In / Providers → vypnout **Allow new users to sign up** (účty jen přes Add user)
   a zapnout ochranu proti uniklým heslům.

**Sdílený Hláškomat:** členové tabulky `quote_circle` vidí, přidávají, upravují a mažou hlášky všech členů
(u cizí hlášky appka ukáže „přidal …“); ostatní účty mají Hláškomat jen svůj. Člena přidá jen správce (SQL Editor),
`name` je jméno, které se ukazuje u hlášek:

```sql
insert into public.quote_circle (user_id, name)
select id, 'Jméno' from auth.users where email = 'e-mail@příklad.cz';
-- odebrání: delete from public.quote_circle where user_id = (select id from auth.users where email = '…');
```

**Soukromý modul untrois** (a upozornění Pátek 13.) vidí jen účet s příznakem `untrois` v `app_metadata`
(uživatel si ho z appky nezmění). Nový účet ho nemá, takže modul neuvidí. Přidání přístupu (SQL Editor):

```sql
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"untrois": true}'::jsonb where email = 'e-mail účtu';
```

## Vývoj na počítači (volitelné)

```bash
npm install
npm run dev                  # http://localhost:5173/osobni-aplikace/ – ukázkový režim bez přihlášení
cp .env.production .env.local && npm run dev   # vývoj proti skutečnému Supabase
```
