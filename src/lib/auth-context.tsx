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

function fallbackProfile(user: User): AuthProfile {
  const metadataName = user.user_metadata["name"];
  return {
    id: user.id,
    name:
      typeof metadataName === "string"
        ? metadataName
        : (user.email?.split("@")[0] ?? ""),
    email: user.email ?? "",
    role: "citizen",
    eco_points: 0,
    reports_count: 0,
    zone: null,
    avatar_url: null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (authUser: User): Promise<AuthProfile> => {
    const [{ data: profileData }, { data: roleRows }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", authUser.id),
    ]);

    // Pick highest-priority role: admin > worker > citizen
    const roles = (roleRows ?? []).map((r) => r.role as AppRole);
    const priority: AppRole[] = ["admin", "worker", "citizen"];
    const bestRole = priority.find((candidate) => roles.includes(candidate));

    if (profileData) {
      return {
        ...profileData,
        role: (bestRole as AppRole) ?? (profileData.role as AppRole),
      } as AuthProfile;
    }

    // Keep an authenticated user out of a permanent loading state if a legacy
    // account is missing its profile row. This fallback grants no elevated role.
    return bestRole ? { ...fallbackProfile(authUser), role: bestRole } : fallbackProfile(authUser);
  };

  useEffect(() => {
    let active = true;
    let authEventVersion = 0;
    let profileLoadVersion = 0;

    const applySession = (nextSession: Session | null) => {
      const currentLoadVersion = ++profileLoadVersion;
      const nextUser = nextSession?.user ?? null;
      setSession(nextSession);
      setUser(nextUser);
      setProfile(null);

      if (!nextUser) {
        setLoading(false);
        return;
      }

      setLoading(true);
      // Supabase auth callbacks must not await other Supabase requests.
      setTimeout(() => {
        if (!active || profileLoadVersion !== currentLoadVersion) return;
        void loadProfile(nextUser)
          .catch(() => fallbackProfile(nextUser))
          .then((nextProfile) => {
            if (!active || profileLoadVersion !== currentLoadVersion) return;
            setProfile(nextProfile);
            setLoading(false);
          });
      }, 0);
    };

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventVersion += 1;
      applySession(nextSession);
    });

    const initialAuthEventVersion = authEventVersion;
    void supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      if (!active || authEventVersion !== initialAuthEventVersion) return;
      applySession(existingSession);
    }).catch(() => {
      if (active && authEventVersion === initialAuthEventVersion) {
        setLoading(false);
      }
    });

    return () => {
      active = false;
      profileLoadVersion += 1;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (user) setProfile(await loadProfile(user));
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
