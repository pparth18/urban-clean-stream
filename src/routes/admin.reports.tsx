import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";

export const Route = createFileRoute("/admin/reports")({
  head: () => ({ meta: [{ title: "Reports — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <AppShell role="admin" title="Reports" description="Review and assign citizen reports.">
        <p className="text-muted-foreground text-sm">Admin section under construction.</p>
      </AppShell>
    </RequireAuth>
  ),
});
