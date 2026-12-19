import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { Sheet } from "../../components/Sheet";
import { Icon } from "../../components/Icon";
import { Tabs } from "../../components/Tabs";
import { Topbar } from "../../components/Topbar";
import { formatDate, plural } from "../../lib/format";
import { MODULE_BY_KEY } from "../../lib/modules";
import { useSettings } from "../../lib/settings";
import { usePeople } from "../lide/data";
import { useBeers } from "../piva/data";
import { PaymentTimeline, SpendBars, type Payment, type SpendItem } from "./Charts";
import { confirmAction } from "../../components/Confirm";
import {
  EXPENSE_PERIODS, EXPENSE_PRESETS, INCOME_PERIODS, INCOME_PRESETS, PERIOD_NAMES, balancesByPerson, computeFinanceStats, computeIncomeStats, dayKey, daysUntil,
  debts, expenseMonthly, expenses, formatKc, incomeMonthly, incomes, monthly, nextDue, nextRenewal, parseAmount, roundKc, savings, subscriptions,
  type Debt, type Expense, type ExpensePeriod, type Income, type IncomePeriod, type Period, type SavingsGoal, type Subscription,
} from "./data";

const MODULE = MODULE_BY_KEY.finance;
type Tab = "vydaje" | "prijmy" | "predplatne" | "dluhy" | "sporeni";
const TABS: Tab[] = ["vydaje", "prijmy", "predplatne", "dluhy", "sporeni"];
const DNI: [string, string, string] = ["den", "dny", "dní"];
const when = (days: number) => (days === 0 ? "dnes" : days === 1 ? "zítra" : `za ${days} ${plural(days, DNI)}`);

export function FinanceScreen() {
  const { data: subs = [], error } = subscriptions.useList();
  const { data: ds = [] } = debts.useList();
  const { data: goals = [] } = savings.useList();
  const { data: exps = [] } = expenses.useList();
  const { data: incs = [] } = incomes.useList();
  const income = useMemo(() => computeIncomeStats(incs), [incs]);
  const { data: beers = [] } = useBeers();
  const { settings, update: updateSettings } = useSettings();
  const stats = useMemo(() => computeFinanceStats(subs, ds, goals, exps), [subs, ds, goals, exps]);
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>("vydaje");
  const [sheet, setSheet] = useState<
    { kind: "exp"; item: Expense | null } | { kind: "inc"; item: Income | null } | { kind: "sub"; item: Subscription | null } | { kind: "debt"; item: Debt | null } | { kind: "goal"; item: SavingsGoal | null } | { kind: "beer" } | null
  >(null);

  useEffect(() => {
    const t = params.get("tab");
    if (TABS.includes(t as Tab)) setTab(t as Tab);
    else if (params.has("nova")) setSheet({ kind: "exp", item: null });
    else return;
    setParams({}, { replace: true });
  }, [params, setParams]);

  const year = new Date().getFullYear();
  const beersThisYear = beers.filter((b) => new Date(b.drunk_at).getFullYear() === year).length;
  const upcoming = subs.filter((s) => s.active).map((s) => ({ s, next: nextRenewal(s.next_date, s.period) })).sort((a, b) => a.next.getTime() - b.next.getTime());
  const balances = balancesByPerson(ds);
  const addCurrent = () =>
    setSheet(tab === "vydaje" ? { kind: "exp", item: null } : tab === "prijmy" ? { kind: "inc", item: null } : tab === "predplatne" ? { kind: "sub", item: null } : tab === "dluhy" ? { kind: "debt", item: null } : { kind: "goal", item: null });
  const activeExps = exps.filter((e) => e.active).sort((a, b) => expenseMonthly(b) - expenseMonthly(a));
  // grafy: všechno pravidelné v měsíčním přepočtu a platby, které padnou na tento měsíc
  const spend: SpendItem[] = [
    ...activeExps.map((e) => ({ key: `e${e.id}`, name: e.name, value: expenseMonthly(e), onOpen: () => setSheet({ kind: "exp", item: e }) })),
    ...upcoming.map(({ s }) => ({ key: `s${s.id}`, name: s.name, value: monthly(s), onOpen: () => setSheet({ kind: "sub", item: s }) })),
  ];
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const payments: Payment[] = [
    ...activeExps.filter((e) => e.period === "mesic" && e.due_day).map((e) => ({ key: `e${e.id}`, name: e.name, day: Math.min(e.due_day!, lastDay), amount: e.amount })),
    ...upcoming.filter(({ next }) => next.getFullYear() === now.getFullYear() && next.getMonth() === now.getMonth()).map(({ s, next }) => ({ key: `s${s.id}`, name: s.name, day: next.getDate(), amount: s.price })),
  ];

  return (
    <div className="screen module" style={{ "--accent": MODULE.color, "--deep": MODULE.deep } as CSSProperties}>
      <div className="band">
        <Topbar title="Finance" />
        <div className="hero hero-long">
          <span className="icon-slot"><Icon name="finance" size={96} /></span>
          <span className="hero-num" aria-label={`${roundKc(stats.monthlyTotal)} měsíčně`}>{Math.round(stats.monthlyTotal).toLocaleString("cs-CZ")}<span className="unit">Kč</span></span>
        </div>
        {/* výdaj i příjem jdou zapsat hned nahoře; ostatní (předplatné, dluh, spoření) tlačítkem u své záložky */}
        <div className="hero-actions">
          <button className="btn-hero" onClick={() => { setTab("vydaje"); setSheet({ kind: "exp", item: null }); }}><Icon name="i-plus" size={24} /> Výdaj</button>
          <button className="btn-hero" onClick={() => { setTab("prijmy"); setSheet({ kind: "inc", item: null }); }}><Icon name="i-plus" size={24} /> Příjem</button>
        </div>
      </div>

      {error && <p className="error">Nepodařilo se načíst finance. Zkontroluj připojení.</p>}

      <div className="score">
        <div><b>{Math.round(stats.owedToMe).toLocaleString("cs-CZ")}<span className="unit">Kč</span></b><span>dluží mně</span></div>
        <div><b>{Math.round(stats.iOwe).toLocaleString("cs-CZ")}<span className="unit">Kč</span></b><span>dlužím já</span></div>
        <div><b>{Math.round(stats.savedTotal).toLocaleString("cs-CZ")}<span className="unit">Kč</span></b><span>naspořeno</span></div>
      </div>

      {incs.length > 0 && (
        <section className="panel fin-balance">
          <h3>Měsíční bilance</h3>
          <ul className="ranking">
            <li><span className="grow">Pravidelné příjmy</span><span className="money plus">+{roundKc(income.monthlyIncome)}</span></li>
            <li><span className="grow">Výdaje a předplatné</span><span className="money out">{stats.monthlyTotal > 0 ? "−" : ""}{roundKc(stats.monthlyTotal)}</span></li>
            <li className="fin-balance-total">
              <span className="grow">Zbývá</span>
              <span className={`money ${income.monthlyIncome >= stats.monthlyTotal ? "plus" : "minus"}`}>
                {income.monthlyIncome >= stats.monthlyTotal ? "+" : "−"}{roundKc(Math.abs(income.monthlyIncome - stats.monthlyTotal))}
              </span>
            </li>
          </ul>
          {income.oneOffYear > 0 && (
            <p className="small muted">Jednorázově navíc: tento měsíc +{roundKc(income.oneOffMonth)}, letos +{roundKc(income.oneOffYear)}.</p>
          )}
        </section>
      )}

      <button className="panel beer-panel" onClick={() => setSheet({ kind: "beer" })}>
        <Icon name="piva" size={32} />
        <span className="grow">
          <b>Za piva letos ≈ {roundKc(beersThisYear * settings.beer_price)}</b>
          <span className="small muted">{beersThisYear} {plural(beersThisYear, ["pivo", "piva", "piv"])} × {formatKc(settings.beer_price)} · změnit cenu</span>
        </span>
      </button>

      {spend.length > 0 && (
        <section className="panel fin-chart">
          <div className="row-between"><h3>Kam jdou peníze</h3><span className="small muted">za rok {roundKc(stats.yearlyTotal)}</span></div>
          <SpendBars items={spend} />
        </section>
      )}
      {payments.length > 0 && (
        <section className="panel fin-chart">
          <h3>Platby tento měsíc</h3>
          <PaymentTimeline payments={payments} now={now} />
        </section>
      )}

      <Tabs label="Část" value={tab} onChange={setTab} items={[{ id: "vydaje", label: "Výdaje" }, { id: "prijmy", label: "Příjmy" }, { id: "predplatne", label: "Předplatné" }, { id: "dluhy", label: "Dluhy" }, { id: "sporeni", label: "Spoření" }]} />
      <button className="btn tap wide fin-add" onClick={addCurrent}>
        <Icon name="i-plus" size={20} /> {tab === "vydaje" ? "Přidat výdaj" : tab === "prijmy" ? "Přidat příjem" : tab === "predplatne" ? "Přidat předplatné" : tab === "dluhy" ? "Zapsat dluh" : "Nový spořicí cíl"}
      </button>

      {tab === "vydaje" && (
        <div className="tab-panel">
          {exps.length === 0 ? <p className="empty">Žádné výdaje. Zapiš nájem, internet, energie… a uvidíš, kolik tě měsíčně stojí bydlení a provoz.</p> : (
            <>
              <ul className="list">
                {activeExps.map((e) => {
                  const due = e.period === "mesic" && e.due_day ? daysUntil(nextDue(e.due_day)) : null;
                  return (
                    <li key={e.id}>
                      <button className={`list-btn${due !== null && due <= 3 ? " soon" : ""}`} onClick={() => setSheet({ kind: "exp", item: e })}>
                        <span className="grow">
                          <b>{e.name}</b>
                          {/* měsíční částka je vpravo; tady jen to, co tam není (jiná perioda, splatnost, poznámka) */}
                          <span className="occasion-kind">
                            {[
                              e.period !== "mesic" ? `${EXPENSE_PERIODS[e.period].adj.toLowerCase()} ${formatKc(e.amount)}` : null,
                              e.due_day && e.period === "mesic" ? `platí se ${e.due_day}. · ${when(due ?? 0)}` : null,
                              e.note,
                            ].filter(Boolean).join(" · ") || "měsíčně"}
                          </span>
                        </span>
                        <span className="money">{roundKc(expenseMonthly(e))}<small>/měs</small></span>
                      </button>
                    </li>
                  );
                })}
                {exps.filter((e) => !e.active).map((e) => (
                  <li key={e.id}>
                    <button className="list-btn inactive" onClick={() => setSheet({ kind: "exp", item: e })}>
                      <span className="grow"><b>{e.name}</b><span className="occasion-kind">už neplatím</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {tab === "prijmy" && <IncomeTab list={incs} onOpen={(item) => setSheet({ kind: "inc", item })} />}

      {tab === "predplatne" && (
        <div className="tab-panel">
          {subs.length === 0 ? <p className="empty">Žádné předplatné. Přidej Netflix, Spotify, telefon… a uvidíš, kolik to dělá za rok.</p> : (
            <ul className="list">
              {upcoming.map(({ s, next }) => {
                const d = daysUntil(next);
                return (
                  <li key={s.id}>
                    <button className={`list-btn${d <= 3 ? " soon" : ""}`} onClick={() => setSheet({ kind: "sub", item: s })}>
                      <span className="grow"><b>{s.name}</b><span className="occasion-kind">{s.period !== "mesic" ? `${PERIOD_NAMES[s.period].adj.toLowerCase()} ${formatKc(s.price)} · ` : ""}obnova {formatDate(next)} · {when(d)}</span></span>
                      <span className="money">{roundKc(monthly(s))}<small>/měs</small></span>
                    </button>
                  </li>
                );
              })}
              {subs.filter((s) => !s.active).map((s) => (
                <li key={s.id}>
                  <button className="list-btn inactive" onClick={() => setSheet({ kind: "sub", item: s })}>
                    <span className="grow"><b>{s.name}</b><span className="occasion-kind">zrušené</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "dluhy" && (
        <div className="tab-panel">
          {balances.length > 0 && (
            <div className="panel">
              <h3>Kdo s kým</h3>
              <ul className="ranking">
                {balances.map((b) => (
                  <li key={b.person}>
                    <span className="grow">{b.person}</span>
                    <span className={`money ${b.balance > 0 ? "plus" : "minus"}`}>{b.balance > 0 ? "dluží mi " : "dlužím "}{formatKc(Math.abs(b.balance))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {ds.length === 0 ? <p className="empty">Nikdo nikomu nic nedluží. Zatím.</p> : (
            <ul className="list">
              {ds.map((d) => (
                <li key={d.id}>
                  <button className={`list-btn${d.settled_at ? " inactive" : ""}`} onClick={() => setSheet({ kind: "debt", item: d })}>
                    <span className="grow">
                      <b>{d.direction === "mi" ? `${d.person} → já` : `já → ${d.person}`}</b>
                      <span className="occasion-kind">{[d.note, formatDate(new Date(d.created_at)), d.settled_at ? "vyrovnáno" : null].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className={`money ${d.direction === "mi" ? "plus" : "minus"}`}>{formatKc(d.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "sporeni" && (
        <div className="tab-panel">
          {goals.length === 0 ? <p className="empty">Žádný spořicí cíl. Na co šetříš?</p> : goals.map((g) => {
            const pct = Math.min(100, (g.saved / g.target) * 100);
            return (
              <button key={g.id} className="panel goal-card" onClick={() => setSheet({ kind: "goal", item: g })}>
                <div className="row-between"><b>{g.name}</b><span className="money">{Math.round(pct)} %</span></div>
                <div className="ch-progress" style={{ "--team": MODULE.color } as CSSProperties}><i style={{ width: `${pct}%` }} /></div>
                <span className="small muted">{roundKc(g.saved)} z {roundKc(g.target)}{g.deadline ? ` · do ${formatDate(new Date(g.deadline), true)}` : ""}</span>
              </button>
            );
          })}
        </div>
      )}

      {sheet?.kind === "inc" && <IncomeSheet item={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.kind === "exp" && <ExpenseSheet item={sheet.item} existing={exps.map((e) => e.name)} onClose={() => setSheet(null)} />}
      {sheet?.kind === "sub" && <SubSheet item={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.kind === "debt" && <DebtSheet item={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.kind === "goal" && <GoalSheet item={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.kind === "beer" && (
        <AmountSheet title="Cena jednoho piva" initial={settings.beer_price} onClose={() => setSheet(null)} onSave={(v) => updateSettings({ beer_price: v })} />
      )}
    </div>
  );
}

function AmountField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} className="input" inputMode="decimal" placeholder="0" value={value} onChange={(e) => onChange(e.target.value)} />
      {value.trim() && parseAmount(value) === null && <p className="error">Napiš částku číslem.</p>}
    </>
  );
}

const show = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

function ExpenseSheet({ item, existing, onClose }: { item: Expense | null; existing: string[]; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState(show(item?.amount));
  const [period, setPeriod] = useState<ExpensePeriod>(item?.period ?? "mesic");
  const [dueDay, setDueDay] = useState(item?.due_day ? String(item.due_day) : "");
  const [note, setNote] = useState(item?.note ?? "");
  const add = expenses.useAdd();
  const update = expenses.useUpdate();
  const remove = expenses.useRemove();
  const a = parseAmount(amount);
  const day = dueDay.trim() ? Number(dueDay) : null;
  const dayOk = day === null || (Number.isInteger(day) && day >= 1 && day <= 31);
  const valid = name.trim() && a !== null && dayOk;
  const presets = EXPENSE_PRESETS.filter((p) => !existing.includes(p) || p === item?.name);

  const save = () => {
    const fields = { name: name.trim(), amount: a!, period, due_day: period === "mesic" ? day : null, note: note.trim() || null };
    if (item) update.mutate({ ...item, ...fields });
    else add.mutate({ id: crypto.randomUUID(), active: true, created_at: new Date().toISOString(), ...fields });
    onClose();
  };

  return (
    <Sheet title={item ? item.name : "Nový výdaj"} onClose={onClose}>
      <label htmlFor="exp-name" className="field-label">Co</label>
      <input id="exp-name" className="input" maxLength={100} placeholder="Nájem, internet, elektřina…" value={name} onChange={(e) => setName(e.target.value)} />
      {!item && presets.length > 0 && (
        <div className="chips">
          {presets.map((p) => <button key={p} type="button" className={`chip${name === p ? " on" : ""}`} onClick={() => setName(p)}>{p}</button>)}
        </div>
      )}
      <AmountField id="exp-amount" label="Kolik (Kč)" value={amount} onChange={setAmount} />
      <span className="field-label">Jak často</span>
      <div className="seg seg-wide" role="group" aria-label="Perioda">
        {(Object.keys(EXPENSE_PERIODS) as ExpensePeriod[]).map((k) => <button key={k} type="button" className={`seg-btn${period === k ? " on" : ""}`} aria-pressed={period === k} onClick={() => setPeriod(k)}>{EXPENSE_PERIODS[k].adj}</button>)}
      </div>
      {period === "mesic" && (
        <>
          <label htmlFor="exp-day" className="field-label">Den splatnosti (nepovinné)</label>
          <input id="exp-day" className="input" inputMode="numeric" maxLength={2} placeholder="např. 15" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ""))} />
          {!dayOk && <p className="error">Den v měsíci, 1 až 31.</p>}
        </>
      )}
      <label htmlFor="exp-note" className="field-label">Poznámka</label>
      <input id="exp-note" className="input" maxLength={500} placeholder="Záloha, trvalý příkaz, dodavatel…" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn dark tap wide" disabled={!valid} onClick={save}>{item ? "Uložit" : "Přidat"}</button>
      {item && (
        <>
          <button className="btn tap wide" onClick={() => { update.mutate({ ...item, active: !item.active }); onClose(); }}>{item.active ? "Už neplatím" : "Zase platím"}</button>
          <button className="link" onClick={async () => { if (await confirmAction(`Smazat ${item.name}?`)) { remove.mutate(item.id); onClose(); } }}>Smazat</button>
        </>
      )}
    </Sheet>
  );
}

/** Příjmy: pravidelné (v měsíčním přepočtu), pod nimi jednorázové od nejnovějších. */
function IncomeTab({ list, onOpen }: { list: Income[]; onOpen: (item: Income) => void }) {
  const regular = list.filter((i) => i.period !== "jednou" && i.active).sort((a, b) => incomeMonthly(b) - incomeMonthly(a));
  const oneOff = list.filter((i) => i.period === "jednou").sort((a, b) => (b.received_on ?? "").localeCompare(a.received_on ?? ""));
  const stopped = list.filter((i) => i.period !== "jednou" && !i.active);
  if (list.length === 0) {
    return <div className="tab-panel"><p className="empty">Žádné příjmy. Zapiš výplatu nebo pronájem a nahoře uvidíš, kolik ti měsíčně zbývá.</p></div>;
  }
  return (
    <div className="tab-panel">
      {regular.length + stopped.length > 0 && (
        <ul className="list">
          {regular.map((i) => {
            const due = i.period === "mesic" && i.due_day ? daysUntil(nextDue(i.due_day)) : null;
            return (
              <li key={i.id}>
                <button className="list-btn" onClick={() => onOpen(i)}>
                  <span className="grow">
                    <b>{i.name}</b>
                    <span className="occasion-kind">
                      {[
                        i.period !== "mesic" ? `${INCOME_PERIODS[i.period].toLowerCase()} ${formatKc(i.amount)}` : null,
                        i.due_day && i.period === "mesic" ? `chodí ${i.due_day}. · ${when(due ?? 0)}` : null,
                        i.note,
                      ].filter(Boolean).join(" · ") || "měsíčně"}
                    </span>
                  </span>
                  <span className="money plus">+{roundKc(incomeMonthly(i))}<small>/měs</small></span>
                </button>
              </li>
            );
          })}
          {stopped.map((i) => (
            <li key={i.id}>
              <button className="list-btn inactive" onClick={() => onOpen(i)}>
                <span className="grow"><b>{i.name}</b><span className="occasion-kind">už nechodí</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {oneOff.length > 0 && (
        <>
          <h3 className="fin-subhead">Jednorázové</h3>
          <ul className="list">
            {oneOff.map((i) => (
              <li key={i.id}>
                <button className="list-btn" onClick={() => onOpen(i)}>
                  <span className="grow">
                    <b>{i.name}</b>
                    <span className="occasion-kind">{[i.received_on ? formatDate(new Date(`${i.received_on}T12:00:00`), true) : null, i.note].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="money plus">+{formatKc(i.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function IncomeSheet({ item, onClose }: { item: Income | null; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState(show(item?.amount));
  const [period, setPeriod] = useState<IncomePeriod>(item?.period ?? "mesic");
  const [dueDay, setDueDay] = useState(item?.due_day ? String(item.due_day) : "");
  const [received, setReceived] = useState(item?.received_on ?? dayKey(new Date()));
  const [note, setNote] = useState(item?.note ?? "");
  const add = incomes.useAdd();
  const update = incomes.useUpdate();
  const remove = incomes.useRemove();
  const a = parseAmount(amount);
  const day = dueDay.trim() ? Number(dueDay) : null;
  const dayOk = day === null || (Number.isInteger(day) && day >= 1 && day <= 31);
  const dateOk = period !== "jednou" || /^\d{4}-\d{2}-\d{2}$/.test(received);
  const valid = name.trim() && a !== null && dayOk && dateOk;

  const save = () => {
    const fields = {
      name: name.trim(), amount: a!, period,
      due_day: period === "mesic" ? day : null,
      received_on: period === "jednou" ? received : null,
      note: note.trim() || null,
    };
    if (item) update.mutate({ ...item, ...fields });
    else add.mutate({ id: crypto.randomUUID(), active: true, created_at: new Date().toISOString(), ...fields });
    onClose();
  };

  return (
    <Sheet title={item ? item.name : "Nový příjem"} onClose={onClose}>
      <label htmlFor="inc-name" className="field-label">Co</label>
      <input id="inc-name" className="input" maxLength={100} placeholder="Výplata, pronájem, prodej…" value={name} onChange={(e) => setName(e.target.value)} />
      {!item && (
        <div className="chips">
          {INCOME_PRESETS.map((p) => <button key={p} type="button" className={`chip${name === p ? " on" : ""}`} onClick={() => setName(p)}>{p}</button>)}
        </div>
      )}
      <AmountField id="inc-amount" label="Kolik (Kč)" value={amount} onChange={setAmount} />
      <span className="field-label">Jak často</span>
      <div className="seg seg-wide seg-dense" role="group" aria-label="Perioda">
        {(Object.keys(INCOME_PERIODS) as IncomePeriod[]).map((k) => <button key={k} type="button" className={`seg-btn${period === k ? " on" : ""}`} aria-pressed={period === k} onClick={() => setPeriod(k)}>{INCOME_PERIODS[k]}</button>)}
      </div>
      {period === "jednou" && (
        <>
          <label htmlFor="inc-date" className="field-label">Kdy přišel</label>
          <input id="inc-date" className="input" type="date" value={received} onChange={(e) => setReceived(e.target.value)} />
        </>
      )}
      {period === "mesic" && (
        <>
          <label htmlFor="inc-day" className="field-label">Den v měsíci, kdy chodí (nepovinné)</label>
          <input id="inc-day" className="input" inputMode="numeric" maxLength={2} placeholder="např. 12" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ""))} />
          {!dayOk && <p className="error">Den v měsíci, 1 až 31.</p>}
        </>
      )}
      <label htmlFor="inc-note" className="field-label">Poznámka</label>
      <input id="inc-note" className="input" maxLength={500} placeholder="Od koho, za co…" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn dark tap wide" disabled={!valid} onClick={save}>{item ? "Uložit" : "Přidat"}</button>
      {item && (
        <>
          {item.period !== "jednou" && (
            <button className="btn tap wide" onClick={() => { update.mutate({ ...item, active: !item.active }); onClose(); }}>{item.active ? "Už nechodí" : "Zase chodí"}</button>
          )}
          <button className="link" onClick={async () => { if (await confirmAction(`Smazat ${item.name}?`)) { remove.mutate(item.id); onClose(); } }}>Smazat</button>
        </>
      )}
    </Sheet>
  );
}

function SubSheet({ item, onClose }: { item: Subscription | null; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(show(item?.price));
  const [period, setPeriod] = useState<Period>(item?.period ?? "mesic");
  const [next, setNext] = useState(item ? dayKey(nextRenewal(item.next_date, item.period)) : dayKey(new Date()));
  const [note, setNote] = useState(item?.note ?? "");
  const add = subscriptions.useAdd();
  const update = subscriptions.useUpdate();
  const remove = subscriptions.useRemove();
  const p = parseAmount(price);
  const valid = name.trim() && p !== null && /^\d{4}-\d{2}-\d{2}$/.test(next);

  const save = () => {
    const fields = { name: name.trim(), price: p!, period, next_date: next, note: note.trim() || null };
    if (item) update.mutate({ ...item, ...fields });
    else add.mutate({ id: crypto.randomUUID(), active: true, created_at: new Date().toISOString(), ...fields });
    onClose();
  };

  return (
    <Sheet title={item ? item.name : "Nové předplatné"} onClose={onClose}>
      <label htmlFor="sub-name" className="field-label">Co</label>
      <input id="sub-name" className="input" maxLength={100} placeholder="Netflix, Spotify, telefon…" value={name} onChange={(e) => setName(e.target.value)} />
      <AmountField id="sub-price" label="Cena v Kč" value={price} onChange={setPrice} />
      <span className="field-label">Jak často</span>
      <div className="seg seg-wide" role="group" aria-label="Perioda">
        {(Object.keys(PERIOD_NAMES) as Period[]).map((k) => <button key={k} type="button" className={`seg-btn${period === k ? " on" : ""}`} aria-pressed={period === k} onClick={() => setPeriod(k)}>{PERIOD_NAMES[k].adj}</button>)}
      </div>
      <label htmlFor="sub-next" className="field-label">Příští platba</label>
      <input id="sub-next" className="input" type="date" value={next} onChange={(e) => setNext(e.target.value)} />
      <label htmlFor="sub-note" className="field-label">Poznámka</label>
      <input id="sub-note" className="input" maxLength={500} placeholder="Platí se z karty…, sdílené s…" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn dark tap wide" disabled={!valid} onClick={save}>{item ? "Uložit" : "Přidat"}</button>
      {item && (
        <>
          <button className="btn tap wide" onClick={() => { update.mutate({ ...item, active: !item.active }); onClose(); }}>{item.active ? "Zrušil(a) jsem ho" : "Zase platím"}</button>
          <button className="link" onClick={async () => { if (await confirmAction(`Smazat ${item.name}?`)) { remove.mutate(item.id); onClose(); } }}>Smazat</button>
        </>
      )}
    </Sheet>
  );
}

function DebtSheet({ item, onClose }: { item: Debt | null; onClose: () => void }) {
  const [person, setPerson] = useState(item?.person ?? "");
  const [amount, setAmount] = useState(show(item?.amount));
  const [direction, setDirection] = useState<"mi" | "ja">(item?.direction ?? "mi");
  const [note, setNote] = useState(item?.note ?? "");
  const { data: people = [] } = usePeople();
  const add = debts.useAdd();
  const update = debts.useUpdate();
  const remove = debts.useRemove();
  const a = parseAmount(amount);
  const valid = person.trim() && a !== null && a > 0;

  const save = () => {
    const fields = { person: person.trim(), amount: a!, direction, note: note.trim() || null };
    if (item) update.mutate({ ...item, ...fields });
    else add.mutate({ id: crypto.randomUUID(), settled_at: null, created_at: new Date().toISOString(), ...fields });
    onClose();
  };

  return (
    <Sheet title={item ? "Dluh" : "Nový dluh"} onClose={onClose}>
      <div className="seg seg-wide" role="group" aria-label="Směr">
        <button type="button" className={`seg-btn${direction === "mi" ? " on" : ""}`} aria-pressed={direction === "mi"} onClick={() => setDirection("mi")}>Dluží mi</button>
        <button type="button" className={`seg-btn${direction === "ja" ? " on" : ""}`} aria-pressed={direction === "ja"} onClick={() => setDirection("ja")}>Dlužím já</button>
      </div>
      <label htmlFor="debt-person" className="field-label">Kdo</label>
      <input id="debt-person" className="input" maxLength={80} value={person} onChange={(e) => setPerson(e.target.value)} />
      {people.length > 0 && (
        <div className="chips">
          {people.slice(0, 12).map((p) => <button key={p.id} type="button" className={`chip${person === p.name ? " on" : ""}`} onClick={() => setPerson(p.name)}>{p.name}</button>)}
        </div>
      )}
      <AmountField id="debt-amount" label="Kolik (Kč)" value={amount} onChange={setAmount} />
      <label htmlFor="debt-note" className="field-label">Za co</label>
      <input id="debt-note" className="input" maxLength={500} placeholder="Lístky na koncert, oběd…" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn dark tap wide" disabled={!valid} onClick={save}>{item ? "Uložit" : "Zapsat"}</button>
      {item && (
        <>
          <button className="btn tap wide" onClick={() => { update.mutate({ ...item, settled_at: item.settled_at ? null : new Date().toISOString() }); onClose(); }}>
            {item.settled_at ? "Ještě není vyrovnáno" : "Vyrovnáno"}
          </button>
          <button className="link" onClick={async () => { if (await confirmAction("Smazat dluh?")) { remove.mutate(item.id); onClose(); } }}>Smazat</button>
        </>
      )}
    </Sheet>
  );
}

function GoalSheet({ item: opened, onClose }: { item: SavingsGoal | null; onClose: () => void }) {
  // vždy aktuální verze cíle ze seznamu – po vložení částky se hned ukáže nový stav
  // a „Uložit změny“ nepřepíše naspořenou částku starou hodnotou z otevření okna
  const { data: goals = [] } = savings.useList();
  const item = opened ? goals.find((g) => g.id === opened.id) ?? opened : null;
  const [name, setName] = useState(item?.name ?? "");
  const [target, setTarget] = useState(show(item?.target));
  const [deadline, setDeadline] = useState(item?.deadline ?? "");
  const [deposit, setDeposit] = useState("");
  const add = savings.useAdd();
  const update = savings.useUpdate();
  const remove = savings.useRemove();
  const t = parseAmount(target);
  const dep = parseAmount(deposit);
  const valid = name.trim() && t !== null && t > 0;

  const save = () => {
    const fields = { name: name.trim(), target: t!, deadline: deadline || null };
    if (item) update.mutate({ ...item, ...fields });
    else add.mutate({ id: crypto.randomUUID(), saved: 0, created_at: new Date().toISOString(), ...fields });
    onClose();
  };
  const move = (sign: 1 | -1) => {
    if (!item || dep === null) return;
    update.mutate({ ...item, saved: Math.max(0, Math.round((item.saved + sign * dep) * 100) / 100) });
    setDeposit("");
  };

  return (
    <Sheet title={item ? item.name : "Spořicí cíl"} onClose={onClose}>
      {item && (
        <div className="panel">
          <p className="challenge-num"><b>{roundKc(item.saved)}</b> z {roundKc(item.target)}</p>
          <div className="ch-progress" style={{ "--team": MODULE.color } as CSSProperties}><i style={{ width: `${Math.min(100, (item.saved / item.target) * 100)}%` }} /></div>
          <AmountField id="goal-deposit" label="Částka" value={deposit} onChange={setDeposit} />
          <div className="row2">
            <button className="btn dark tap" disabled={!dep} onClick={() => move(1)}>+ Přidat</button>
            <button className="btn tap" disabled={!dep} onClick={() => move(-1)}>− Vybrat</button>
          </div>
        </div>
      )}
      <label htmlFor="goal-name" className="field-label">Na co</label>
      <input id="goal-name" className="input" maxLength={100} placeholder="Dovolená, nový telefon…" value={name} onChange={(e) => setName(e.target.value)} />
      <AmountField id="goal-target" label="Cíl (Kč)" value={target} onChange={setTarget} />
      <label htmlFor="goal-deadline" className="field-label">Do kdy (nepovinné)</label>
      <input id="goal-deadline" className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      <button className="btn tap wide" disabled={!valid} onClick={save}>{item ? "Uložit změny" : "Vytvořit cíl"}</button>
      {item && <button className="link" onClick={async () => { if (await confirmAction(`Smazat cíl ${item.name}?`)) { remove.mutate(item.id); onClose(); } }}>Smazat</button>}
    </Sheet>
  );
}

function AmountSheet({ title, initial, onClose, onSave }: { title: string; initial: number; onClose: () => void; onSave: (v: number) => void }) {
  const [value, setValue] = useState(show(initial));
  const v = parseAmount(value);
  return (
    <Sheet title={title} onClose={onClose}>
      <AmountField id="amount" label="Kč" value={value} onChange={setValue} />
      <button className="btn dark tap wide" disabled={v === null} onClick={() => { onSave(v!); onClose(); }}>Uložit</button>
    </Sheet>
  );
}
