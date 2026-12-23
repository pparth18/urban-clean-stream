import { Navigate } from "@tanstack/react-router";
import { useAuth, type AppRole } from "./auth-context";
import type { ReactNode } from "react";

export function RequireAuth({
  children,
  role,
  redirectTo = "/login",
}: {
  children: ReactNode;
  role?: AppRole | AppRole[];
  redirectTo?: string;
}) {
  const { user, loading, profile, role: userRole } = useAuth();
  // Wait until both auth and profile (when a user exists) have loaded,
  // otherwise role checks race ahead of profile fetch and cause redirect loops.
  if (loading || (user && !profile)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to={redirectTo} replace />;
  if (role) {
    const allowed = Array.isArray(role) ? role : [role];
    if (!userRole || !allowed.includes(userRole)) {
      const dest = userRole === "admin" ? "/admin/dashboard" : userRole === "worker" ? "/worker/dashboard" : "/dashboard";
      // Prevent redirect loop when the destination is the same as the current target
      if (typeof window !== "undefined" && window.location.pathname === dest) {
        return <>{children}</>;
      }
      return <Navigate to={dest} replace />;
    }
  }
  return <>{children}</>;
}
