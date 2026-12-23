import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, UNAUTHORIZED_EVENT } from "@/lib/api";
import type { Role, User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const ME_KEY = ["auth", "me"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();

  // The session lives in an httpOnly cookie; we only ask the server who we are.
  const { data, isLoading } = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return (await api.get<{ user: User }>("/auth/me")).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: Infinity,
    // A sleeping API host can answer 502/503 or drop the request while it boots:
    // keep trying for about a minute instead of bouncing to the login page.
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 6,
    retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 15000),
  });

  useEffect(() => {
    const onUnauthorized = () => {
      qc.setQueryData(ME_KEY, null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [qc]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { user } = await api.post<{ user: User }>("/auth/login", { email, password });
      qc.setQueryData(ME_KEY, user);
    },
    [qc],
  );

  const logout = useCallback(async () => {
    await api.post("/auth/logout").catch(() => undefined);
    // Update the observed "me" query in place (qc.clear() would detach the active observer,
    // so the UI would never see the logout), then drop all other cached data.
    qc.setQueryData(ME_KEY, null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
  }, [qc]);

  const value = useMemo<AuthContextValue>(() => {
    const user = data ?? null;
    return { user, isLoading, login, logout, hasRole: (...roles) => !!user && roles.includes(user.role) };
  }, [data, isLoading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
