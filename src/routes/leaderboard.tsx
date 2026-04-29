import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Leaderboard — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="citizen">
      <AppShell role="citizen" title="Leaderboard" description="Top eco-citizens in your city.">
        <p className="text-muted-foreground text-sm">This section is being built. Check back shortly.</p>
      </AppShell>
    </RequireAuth>
  ),
});
