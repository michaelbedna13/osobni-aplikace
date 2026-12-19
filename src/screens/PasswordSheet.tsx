import { useState, type FormEvent } from "react";
import { Sheet } from "../components/Sheet";
import { changePassword, MIN_PASSWORD } from "../lib/auth";

/** Změna hesla: nové heslo dvakrát, aspoň 8 znaků. */
export function PasswordSheet({ email, onClose, onDone }: { email?: string; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const short = password.length > 0 && password.length < MIN_PASSWORD;
  const mismatch = again.length > 0 && again !== password;
  const valid = password.length >= MIN_PASSWORD && again === password;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const err = await changePassword(password);
    setSaving(false);
    if (err) setError(err);
    else onDone();
  };

  return (
    <Sheet title="Změnit heslo" onClose={onClose}>
      <form onSubmit={submit}>
        {/* pro správce hesel v iPhonu: ke kterému účtu nové heslo patří */}
        <input className="sr-only" type="email" autoComplete="username" value={email ?? ""} readOnly tabIndex={-1} aria-hidden="true" />
        <label htmlFor="pw-new" className="field-label">Nové heslo</label>
        <input id="pw-new" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="small muted">{short ? `Ještě ${MIN_PASSWORD - password.length} ${MIN_PASSWORD - password.length === 1 ? "znak" : MIN_PASSWORD - password.length < 5 ? "znaky" : "znaků"}.` : `Aspoň ${MIN_PASSWORD} znaků. Nejlíp pár slov nebo s čísly.`}</p>
        <label htmlFor="pw-again" className="field-label">Nové heslo znovu</label>
        <input id="pw-again" className="input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        {mismatch && <p className="small muted">Hesla se zatím neshodují.</p>}
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn dark tap wide" disabled={!valid || saving}>{saving ? "Ukládám…" : "Uložit heslo"}</button>
      </form>
    </Sheet>
  );
}
