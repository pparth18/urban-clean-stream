import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";

export const Route = createFileRoute("/eco-tips")({
  head: () => ({ meta: [{ title: "Eco tips — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="citizen">
      <AppShell role="citizen" title="Eco tips" description="Sustainable habits for everyday life.">
        <p className="text-muted-foreground text-sm">This section is being built. Check back shortly.</p>
      </AppShell>
    </RequireAuth>
  ),
});
