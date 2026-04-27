import { createFileRoute, Link } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "leaderboard — CleanCity AI" }] }),
  component: () => (
    <RequireAuth>
      <div className="min-h-screen container mx-auto px-4 py-12 max-w-3xl">
        <h1 className="font-display text-3xl font-bold capitalize">leaderboard</h1>
        <p className="text-muted-foreground mt-3">This section is being built. Check back shortly.</p>
        <Button asChild className="mt-6"><Link to="/dashboard">Back to dashboard</Link></Button>
      </div>
    </RequireAuth>
  ),
});
