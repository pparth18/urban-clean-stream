import { createFileRoute, Link } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { AppShell } from "@/components/app/AppShell";
import { Camera, ListChecks, Trophy, Sparkles, Calendar } from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="citizen">
      <Dashboard />
    </RequireAuth>
  ),
});

function Dashboard() {
  const { profile } = useAuth();
  return (
    <AppShell role="citizen">
      <div className="bg-[image:var(--gradient-hero)] rounded-2xl p-6 text-primary-foreground shadow-[var(--shadow-soft)]">
          <p className="text-sm opacity-90">Welcome back</p>
          <h1 className="font-display text-3xl font-bold mt-1">{profile?.name || "Citizen"}</h1>
          <div className="mt-4 flex gap-6">
            <div><div className="text-3xl font-bold font-display">{profile?.eco_points ?? 0}</div><div className="text-xs opacity-80 uppercase tracking-wider">Eco Points</div></div>
            <div><div className="text-3xl font-bold font-display">{profile?.reports_count ?? 0}</div><div className="text-xs opacity-80 uppercase tracking-wider">Reports</div></div>
          </div>
        </div>

        <div className="mt-6 grid sm:grid-cols-2 gap-4">
          {[
            { to: "/report", icon: Camera, title: "Report waste", desc: "Snap, classify, pin" },
            { to: "/my-reports", icon: ListChecks, title: "My reports", desc: "Track resolution" },
            { to: "/schedule", icon: Calendar, title: "Pickup schedule", desc: "Local pickup days" },
            { to: "/leaderboard", icon: Trophy, title: "Leaderboard", desc: "Climb the ranks" },
            { to: "/eco-tips", icon: Sparkles, title: "Eco tips", desc: "Sustainable habits" },
          ].map((c) => (
            <Link key={c.to} to={c.to}>
              <Card className="hover:shadow-[var(--shadow-soft)] transition-shadow cursor-pointer h-full">
                <CardContent className="p-5 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><c.icon className="w-5 h-5 text-primary" /></div>
                  <div>
                    <div className="font-semibold">{c.title}</div>
                    <div className="text-sm text-muted-foreground">{c.desc}</div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
    </AppShell>
  );
}
