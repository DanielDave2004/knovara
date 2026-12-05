import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { Navigate, Outlet } from "react-router-dom";
type AuthState = {
  session: Session | null;
  loading: boolean;
  error: string;
  recovery: boolean;
};
const Context = createContext<AuthState>({
  session: null,
  loading: true,
  error: "",
  recovery: false,
});
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    loading: true,
    error: "",
    recovery: false,
  });
  useEffect(() => {
    if (!supabase) {
      setState({
        session: null,
        loading: false,
        error: "Supabase is not configured.",
        recovery: false,
      });
      return;
    }
    let active = true;
    let changed = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      changed = true;
      setState((prev) => ({
        session,
        loading: false,
        error: "",
        recovery:
          event === "PASSWORD_RECOVERY" ||
          (prev.recovery && event !== "SIGNED_OUT"),
      }));
    });
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (active && !changed)
          setState({
            session: data.session,
            loading: false,
            error: error?.message ?? "",
            recovery: false,
          });
      })
      .catch(() => {
        if (active && !changed)
          setState({
            session: null,
            loading: false,
            error: "Unable to load session.",
            recovery: false,
          });
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export const useAuth = () => useContext(Context);
export function Protected() {
  const { session, loading, recovery } = useAuth();
  if (loading)
    return (
      <main className="mx-auto max-w-4xl p-4">
        <LoadingSkeleton label="Loading your workspace…" variant="detail" />
      </main>
    );
  if (recovery) return <Navigate to="/reset-password" replace />;
  return session ? <Outlet /> : <Navigate to="/login" replace />;
}
