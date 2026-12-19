import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

interface AuthState {
  session: Session | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: supabase !== null });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setState({ session, loading: false }));
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export async function signIn(email: string, password: string) {
  if (!supabase) return null;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error;
}

export async function signOut() {
  await supabase?.auth.signOut();
}

export const MIN_PASSWORD = 8;

/** Změna hesla přihlášeného uživatele. Vrací chybu česky, nebo null. */
export async function changePassword(password: string): Promise<string | null> {
  if (!supabase) return "V ukázkovém režimu heslo není.";
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return null;
  if (error.code === "same_password") return "Tohle heslo už máš, zvol jiné.";
  if (error.code === "weak_password") return "Heslo je moc slabé, přidej délku nebo čísla.";
  if (error.code === "reauthentication_needed") return "Kvůli bezpečnosti se odhlas, znovu přihlas a zkus to hned potom.";
  return "Heslo se nepodařilo změnit. Zkontroluj připojení a zkus to znovu.";
}
