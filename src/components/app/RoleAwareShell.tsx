import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "./AppShell";

/**
 * Wraps children in AppShell using the signed-in user's actual role
 * for sidebar navigation. Use this for pages shared across roles
 * (e.g. eco tips, leaderboard, schedule).
 */
export function RoleAwareShell({
  title,
  description,
  actions,
  children,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { role } = useAuth();
  return (
    <AppShell role={role ?? "citizen"} title={title} description={description} actions={actions}>
      {children}
    </AppShell>
  );
}