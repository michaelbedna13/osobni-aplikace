// untrois-kalendar: kalendář untrois jako odběr pro iPhone (.ics).
//
//   GET ?t=<calendar_token>          → text/calendar s vlastními záznamy, narozeninami, svátky a platbami majitele klíče
//   GET ?t=<calendar_token>&f=json   → přehled nejbližších věcí pro widget na plochu (Scriptable, widgets/scriptable)
//
// Klíč je user_settings.calendar_token (appka: Kalendář → Odběr do Kalendáře v iPhonu, jde vyměnit).
// Nasazení s vypnutým „Verify JWT“: iPhone posílá jen adresu, bez přihlášení; bez platného klíče funkce nic nevydá.
// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dává Supabase funkcím sám.
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildCalendar } from "./ics.ts";
import { agenda, pragueNow } from "../_shared/kalendar.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new Response("Kalendář nenalezen", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("metoda", { status: 405 });
  const params = new URL(req.url).searchParams;
  const token = params.get("t") ?? "";
  if (!UUID.test(token)) return notFound();
  try {
    const { data: owner, error } = await db.from("user_settings").select("user_id").eq("calendar_token", token).maybeSingle();
    if (error) throw error;
    if (!owner) return notFound();
    const id = owner.user_id as string;
    const [items, people, expenses, subscriptions] = await Promise.all([
      db.from("calendar_items").select("id, kind, title, note, date, time, end_date, end_time, repeat, remind, done_through").eq("user_id", id),
      db.from("people").select("id, name, birth_day, birth_month, birth_year, nameday").eq("user_id", id),
      db.from("expenses").select("id, name, amount, period, due_day, active").eq("user_id", id),
      db.from("subscriptions").select("id, name, price, period, next_date, active").eq("user_id", id),
    ]);
    for (const r of [items, people, expenses, subscriptions]) if (r.error) throw r.error;
    if (params.get("f") === "json") {
      const { today, wall } = pragueNow();
      const entries = agenda({ items: items.data ?? [], people: people.data ?? [], expenses: expenses.data ?? [], subscriptions: subscriptions.data ?? [] }, today, wall, 30);
      return new Response(JSON.stringify({ today: today.toISOString().slice(0, 10), now: wall.toISOString().slice(11, 16), entries }), {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, max-age=60" },
      });
    }
    const body = buildCalendar({ items: items.data ?? [], people: people.data ?? [], expenses: expenses.data ?? [], subscriptions: subscriptions.data ?? [] });
    return new Response(req.method === "HEAD" ? null : body, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="untrois.ics"',
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response("Chyba", { status: 500 });
  }
});
