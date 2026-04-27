import { createFileRoute, Link } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Admin settings — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <div className="min-h-screen container mx-auto px-4 py-12 max-w-5xl">
        <h1 className="font-display text-3xl font-bold capitalize">Admin · settings</h1>
        <p className="text-muted-foreground mt-3">Admin section under construction.</p>
        <Button asChild className="mt-6" variant="outline"><Link to="/admin/dashboard">Admin home</Link></Button>
      </div>
    </RequireAuth>
  ),
});
