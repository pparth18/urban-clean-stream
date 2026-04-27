import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";

export const Route = createFileRoute("/worker/dashboard")({
  head: () => ({ meta: [{ title: "Worker — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="worker">
      <div className="min-h-screen container mx-auto px-4 py-12 max-w-3xl">
        <h1 className="font-display text-3xl font-bold">Worker dashboard</h1>
        <p className="text-muted-foreground mt-3">Worker view under construction.</p>
      </div>
    </RequireAuth>
  ),
});
