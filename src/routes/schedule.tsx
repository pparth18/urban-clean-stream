import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { RoleAwareShell } from "@/components/app/RoleAwareShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/schedule")({
  head: () => ({
    meta: [
      { title: "Pickup schedule — CleanCity AI" },
      { name: "description", content: "Your local waste pickup days and recycling schedule, updated in real time." },
      { property: "og:title", content: "Pickup schedule — CleanCity AI" },
      { property: "og:description", content: "Local pickup days and recycling schedule for your zone." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoleAwareShell title="Pickup schedule" description="Local waste collection days for your zone.">
        <Schedule />
      </RoleAwareShell>
    </RequireAuth>
  ),
});

interface Row { id: string; zone: string; day_of_week: number; waste_type: string; pickup_time: string | null }
const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const TYPE_VARIANT: Record<string,string> = {
  general: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  recyclable: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  organic: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
};

function Schedule() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [zone, setZone] = useState<string>("");

  const reload = async () => {
    const { data } = await supabase.from("pickup_schedule").select("*").order("day_of_week");
    setRows((data ?? []) as Row[]);
  };

  useEffect(() => {
    void (async () => {
      await reload();
      setLoading(false);
    })();
    const ch = supabase
      .channel("pickup-schedule-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "pickup_schedule" }, async () => {
        await reload();
        toast("Pickup schedule updated", { description: "Latest collection days loaded." });
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, []);

  // Pick a sensible default zone once data is loaded
  useEffect(() => {
    if (zone || !rows.length) return;
    const initial = profile?.zone && rows.some(r => r.zone === profile.zone) ? profile.zone : rows[0].zone;
    setZone(initial);
  }, [rows, profile?.zone, zone]);

  const zones = useMemo(() => Array.from(new Set(rows.map(r => r.zone))).sort(), [rows]);
  const filtered = useMemo(() => rows.filter(r => r.zone === zone), [rows, zone]);

  if (loading) return <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-16" />)}</div>;
  if (!rows.length) return (
    <Card><CardContent className="py-12 text-center">
      <Calendar className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
      <p className="text-sm text-muted-foreground">No pickup schedule published yet.</p>
    </CardContent></Card>
  );

  const byDay: Record<number, Row[]> = {};
  filtered.forEach(r => { (byDay[r.day_of_week] ??= []).push(r); });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Zone</span>
        <Select value={zone} onValueChange={setZone}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {zones.map(z => <SelectItem key={z} value={z}>{z}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        {DAYS.map((label, idx) => {
          const items = byDay[idx] ?? [];
          return (
            <Card key={idx} className={items.length ? "" : "opacity-60"}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-28 font-semibold">{label}</div>
                <div className="flex-1 flex flex-wrap gap-2">
                  {items.length === 0 ? (
                    <span className="text-sm text-muted-foreground">No pickup</span>
                  ) : items.map(it => (
                    <div key={it.id} className="flex items-center gap-2">
                      <Badge variant="outline" className={TYPE_VARIANT[it.waste_type] ?? ""}>{it.waste_type}</Badge>
                      {it.pickup_time && <span className="text-xs text-muted-foreground">{it.pickup_time}</span>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
