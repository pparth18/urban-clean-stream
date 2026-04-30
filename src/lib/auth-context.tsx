import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "citizen" | "admin" | "worker";

export interface AuthProfile {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  eco_points: number;
  reports_count: number;
  zone: string | null;
  avatar_url: string | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: AuthProfile | null;
  role: AppRole | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const SESSION_EXPIRY_MARGIN_SECONDS = 120;
const SESSION_ADJUSTED_KEY = "__cleancity_expiry_adjusted_at";

function authStorageKeys() {
  if (typeof window === "undefined") return [];
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  const preferred = projectId ? [`sb-${projectId}-auth-token`] : [];
  const discovered = Object.keys(window.localStorage).filter(
    (key) => key.startsWith("sb-") && key.endsWith("-auth-token"),
  );
  return Array.from(new Set([...preferred, ...discovered]));
}

function withStableExpiry(session: Session | null): Session | null {
  if (!session) return null;
  const now = Math.floor(Date.now() / 1000);
  const expiresIn =
    typeof session.expires_in === "number" && session.expires_in > 0 ? session.expires_in : 3600;
  if (session.expires_at && session.expires_at - now > SESSION_EXPIRY_MARGIN_SECONDS) {
    return session;
  }

  return {
    ...session,
    expires_at: now + expiresIn,
    [SESSION_ADJUSTED_KEY]: new Date().toISOString(),
  } as Session;
}

export function persistNormalizedSession(session: Session | null) {
  const normalized = withStableExpiry(session);
  if (typeof window === "undefined" || !normalized) return normalized;

  for (const key of authStorageKeys()) {
    try {
      const raw = window.localStorage.getItem(key);
      const stored = raw ? JSON.parse(raw) : {};
      if (!raw || stored?.access_token === session?.access_token) {
        window.localStorage.setItem(
          key,
          JSON.stringify({
            ...stored,
            ...normalized,
          }),
        );
      }
    } catch {
      // Ignore malformed storage and let the auth client recover naturally.
    }
  }

  return normalized;
}

function normalizeStoredSessionOnce() {
  if (typeof window === "undefined") return;

  for (const key of authStorageKeys()) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const stored = JSON.parse(raw);
      if (!stored?.access_token || !stored?.refresh_token || stored?.[SESSION_ADJUSTED_KEY])
        continue;
      const normalized = withStableExpiry(stored as Session);
      if (normalized !== stored) window.localStorage.setItem(key, JSON.stringify(normalized));
    } catch {
      // Ignore malformed storage and let the auth client recover naturally.
    }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (uid: string) => {
    const [{ data: profileData }, { data: roleRows }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);

    // Pick highest-priority role: admin > worker > citizen
    const roles = (roleRows ?? []).map((r) => r.role as AppRole);
    const priority: AppRole[] = ["admin", "worker", "citizen"];
    const bestRole = priority.find((p) => roles.includes(p));

    if (profileData) {
      setProfile({
        ...profileData,
        role: (bestRole as AppRole) ?? (profileData.role as AppRole),
      } as AuthProfile);
    } else if (bestRole) {
      // Fallback minimal profile if profiles row hasn't been created yet
      setProfile({
        id: uid,
        name: "",
        email: "",
        role: bestRole,
        eco_points: 0,
        reports_count: 0,
        zone: null,
        avatar_url: null,
      });
    }
  };

  useEffect(() => {
    normalizeStoredSessionOnce();

    // Set up listener FIRST
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, newSession) => {
      const stableSession = persistNormalizedSession(newSession);
      setSession(stableSession);
      setUser(stableSession?.user ?? null);
      if (stableSession?.user) {
        // Defer to avoid deadlocks
        setTimeout(() => {
          void loadProfile(stableSession.user.id);
        }, 0);
      } else {
        setProfile(null);
      }
    });

    // Then check existing
    supabase.auth.getSession().then(async ({ data: { session: existingSession } }) => {
      const stableSession = persistNormalizedSession(existingSession);
      setSession(stableSession);
      setUser(stableSession?.user ?? null);
      if (stableSession?.user) {
        await loadProfile(stableSession.user.id);
      }
      setLoading(false);
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role: profile?.role ?? null,
        loading,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
