import { createFileRoute, Link } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({ meta: [{ title: "Admin · CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <div className="min-h-screen container mx-auto px-4 py-10 max-w-6xl">
        <h1 className="font-display text-3xl font-bold">Admin dashboard</h1>
        <p className="text-muted-foreground mt-1">Manage reports, crews, fleet and more.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-8">
          {[
            { to: "/admin/reports", title: "Reports", desc: "Review and assign citizen reports" },
            { to: "/admin/live-map", title: "Live map", desc: "Real-time crew & report tracking" },
            { to: "/admin/crew", title: "Crew management", desc: "Create workers and assign crews" },
            { to: "/admin/users", title: "User roles", desc: "Grant or revoke citizen, worker, admin" },
            { to: "/admin/fleet", title: "Fleet", desc: "Vehicles and dispatch" },
            { to: "/admin/analytics", title: "Analytics", desc: "Trends and SLA metrics" },
            { to: "/admin/settings", title: "Settings", desc: "Zones, schedule and config" },
          ].map((c) => (
            <Link key={c.to} to={c.to} className="block">
              <Card className="h-full transition hover:border-primary">
                <CardHeader>
                  <CardTitle>{c.title}</CardTitle>
                  <CardDescription>{c.desc}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </RequireAuth>
  ),
});
