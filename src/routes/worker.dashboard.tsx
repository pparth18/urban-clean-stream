import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";

export const Route = createFileRoute("/worker/dashboard")({
  head: () => ({ meta: [{ title: "Worker — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="worker">
      <AppShell role="worker" title="My jobs" description="Assigned reports for your crew.">
        <p className="text-muted-foreground text-sm">Worker view under construction.</p>
      </AppShell>
    </RequireAuth>
  ),
});
