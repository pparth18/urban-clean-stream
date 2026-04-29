import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";

export const Route = createFileRoute("/schedule")({
  head: () => ({ meta: [{ title: "Pickup schedule — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="citizen">
      <AppShell role="citizen" title="Pickup schedule" description="Local waste collection days for your zone.">
        <p className="text-muted-foreground text-sm">This section is being built. Check back shortly.</p>
      </AppShell>
    </RequireAuth>
  ),
});
