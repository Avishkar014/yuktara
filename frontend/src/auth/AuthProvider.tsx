/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  hasPermission as checkPermission,
  type AuthUser,
  loginSession,
  logoutSession,
  refreshSession,
} from "./session";
import { tokenStore } from "./tokenStore";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  hasPermission: (permissions: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    const handleExpired = () => {
      tokenStore.clear();
      setUser(null);
      setStatus("unauthenticated");
    };

    window.addEventListener("yuktara-auth-expired", handleExpired);

    refreshSession()
      .then((session) => {
        if (active) {
          setUser(session.user);
          setStatus("authenticated");
        }
      })
      .catch(() => {
        if (active) {
          tokenStore.clear();
          setUser(null);
          setStatus("unauthenticated");
        }
      });

    return () => {
      active = false;
      window.removeEventListener("yuktara-auth-expired", handleExpired);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await loginSession(email, password);
    setUser(session.user);
    setStatus("authenticated");
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutSession();
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      login,
      logout,
      hasPermission: (permissions) => checkPermission(user, permissions),
    }),
    [login, logout, status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
