import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { RoleAwareShell } from "@/components/app/RoleAwareShell";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Inbox, MapPin, Camera, RefreshCw } from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/my-reports")({
  head: () => ({
    meta: [
      { title: "My reports — CleanCity AI" },
      { name: "description", content: "Track the status of waste reports you've submitted and watch them get resolved in real time." },
      { property: "og:title", content: "My reports — CleanCity AI" },
      { property: "og:description", content: "Track resolution of your submitted waste reports." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoleAwareShell title="My reports" description="Track resolution of reports you submitted.">
        <MyReports />
      </RoleAwareShell>
    </RequireAuth>
  ),
});

const STATUS_VARIANTS: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
  assigned: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  in_progress: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30",
  resolved: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
};

interface Row {
  id: string;
  photo_url: string;
  waste_type: string;
  status: string;
  priority: string;
  address: string | null;
  description: string | null;
  created_at: string;
  resolved_at: string | null;
}

function MyReports() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("waste_reports")
      .select("id,photo_url,waste_type,status,priority,address,description,created_at,resolved_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (!error) setRows((data ?? []) as Row[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    if (!user) return;
    const ch = supabase
      .channel("my-reports")
      .on("postgres_changes", { event: "*", schema: "public", table: "waste_reports", filter: `user_id=eq.${user.id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [user?.id]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{rows.length} report{rows.length === 1 ? "" : "s"}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw className="w-4 h-4 mr-1.5" />Refresh</Button>
          <Button size="sm" asChild><Link to="/report"><Camera className="w-4 h-4 mr-1.5" />New report</Link></Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">{[1,2,3].map(i => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <Card><CardContent className="py-12 text-center">
          <Inbox className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <h3 className="font-semibold">No reports yet</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">Submit your first waste report to see it here.</p>
          <Button asChild><Link to="/report"><Camera className="w-4 h-4 mr-1.5" />Report waste</Link></Button>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {rows.map(r => (
            <Card key={r.id}>
              <CardContent className="p-4 flex gap-4">
                {r.photo_url ? (
                  <img src={r.photo_url} alt={r.waste_type} className="w-24 h-24 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <div className="w-24 h-24 rounded-lg bg-muted flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold capitalize">{r.waste_type}</span>
                    <Badge variant="outline" className={STATUS_VARIANTS[r.status]}>{r.status.replace("_", " ")}</Badge>
                    <Badge variant="outline" className="capitalize">{r.priority}</Badge>
                  </div>
                  {r.address && <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><MapPin className="w-3 h-3" />{r.address}</div>}
                  {r.description && <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2">{r.description}</p>}
                  <div className="text-xs text-muted-foreground mt-2">
                    Submitted {format(new Date(r.created_at), "PPp")}
                    {r.resolved_at && <> · Resolved {format(new Date(r.resolved_at), "PPp")}</>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
