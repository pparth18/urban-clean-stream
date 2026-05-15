import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { RoleAwareShell } from "@/components/app/RoleAwareShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Medal } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard — CleanCity AI" },
      { name: "description", content: "See the top eco-citizens in your city. Climb the CleanCity AI ranks by reporting waste and earning eco-points." },
      { property: "og:title", content: "Leaderboard — CleanCity AI" },
      { property: "og:description", content: "Top eco-citizens ranked by reports and eco-points in your city." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoleAwareShell title="Leaderboard" description="Top eco-citizens in your city.">
        <Leaderboard />
      </RoleAwareShell>
    </RequireAuth>
  ),
});

interface Row { id: string; name: string; eco_points: number; reports_count: number; zone: string | null }

function Leaderboard() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id,name,eco_points,reports_count,zone")
        .order("eco_points", { ascending: false })
        .limit(50);
      setRows((data ?? []) as Row[]);
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="space-y-2">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-16" />)}</div>;
  if (!rows.length) return (
    <Card><CardContent className="py-12 text-center">
      <Trophy className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
      <p className="text-sm text-muted-foreground">No citizens on the leaderboard yet.</p>
    </CardContent></Card>
  );

  const medal = (i: number) => i === 0 ? "text-yellow-500" : i === 1 ? "text-slate-400" : i === 2 ? "text-amber-700" : "";

  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <Card key={r.id} className={cn(r.id === user?.id && "border-primary")}>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-10 text-center">
              {i < 3 ? <Medal className={cn("w-6 h-6 mx-auto", medal(i))} /> : <span className="text-muted-foreground font-semibold">#{i+1}</span>}
            </div>
            <Avatar><AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{(r.name || "?").slice(0,2).toUpperCase()}</AvatarFallback></Avatar>
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate">{r.name || "Anonymous"} {r.id === user?.id && <Badge variant="outline" className="ml-1">You</Badge>}</div>
              <div className="text-xs text-muted-foreground">{r.reports_count} reports{r.zone ? ` · ${r.zone}` : ""}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-xl font-bold">{r.eco_points}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider">pts</div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
