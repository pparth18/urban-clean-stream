import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RefreshCw, MapPin, Search } from "lucide-react";

export const Route = createFileRoute("/admin/reports")({
  head: () => ({ meta: [{ title: "Reports — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <AdminReportsPage />
    </RequireAuth>
  ),
});

interface ReportRow {
  id: string;
  user_id: string;
  photo_url: string;
  waste_type: string;
  status: string;
  priority: string;
  address: string | null;
  description: string | null;
  lat: number;
  lng: number;
  created_at: string;
  assigned_crew: string | null;
  reporter_name?: string | null;
  reporter_email?: string | null;
}
interface Crew { id: string; name: string; zone: string | null }

const STATUS_VARIANTS: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
  assigned: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  in_progress: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30",
  resolved: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
};

function AdminReportsPage() {
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [r, c] = await Promise.all([
      supabase
        .from("waste_reports")
        .select("id,user_id,photo_url,waste_type,status,priority,address,description,lat,lng,created_at,assigned_crew,profiles:user_id(name,email)")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("crews").select("id,name,zone").order("name"),
    ]);
    if (r.error) toast.error(r.error.message);
    if (c.error) toast.error(c.error.message);
    const rows = (r.data ?? []).map((row: any) => ({
      ...row,
      reporter_name: row.profiles?.name ?? null,
      reporter_email: row.profiles?.email ?? null,
    }));
    setReports(rows as ReportRow[]);
    setCrews((c.data ?? []) as Crew[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    const channel = supabase
      .channel("admin-reports")
      .on("postgres_changes", { event: "*", schema: "public", table: "waste_reports" }, () => void load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const updateStatus = async (id: string, status: string) => {
    const patch: any = { status };
    if (status === "resolved") patch.resolved_at = new Date().toISOString();
    const { error } = await supabase.from("waste_reports").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status.replace("_", " ")}`);
    void load();
  };

  const assignCrew = async (id: string, crewId: string) => {
    const value = crewId === "none" ? null : crewId;
    const patch: any = { assigned_crew: value };
    if (value) patch.status = "assigned";
    const { error } = await supabase.from("waste_reports").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(value ? "Crew assigned" : "Crew unassigned");
    void load();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.waste_type.toLowerCase().includes(q) ||
        (r.address ?? "").toLowerCase().includes(q) ||
        (r.reporter_name ?? "").toLowerCase().includes(q) ||
        (r.reporter_email ?? "").toLowerCase().includes(q)
      );
    });
  }, [reports, statusFilter, search]);

  const counts = useMemo(() => {
    const out = { all: reports.length, pending: 0, assigned: 0, in_progress: 0, resolved: 0 } as Record<string, number>;
    reports.forEach((r) => { out[r.status] = (out[r.status] ?? 0) + 1; });
    return out;
  }, [reports]);

  return (
    <AppShell
      role="admin"
      title="Reports"
      description="Review citizen waste reports, assign crews, update status."
      actions={
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search type, address, reporter…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All ({counts.all ?? 0})</SelectItem>
            <SelectItem value="pending">Pending ({counts.pending ?? 0})</SelectItem>
            <SelectItem value="assigned">Assigned ({counts.assigned ?? 0})</SelectItem>
            <SelectItem value="in_progress">In progress ({counts.in_progress ?? 0})</SelectItem>
            <SelectItem value="resolved">Resolved ({counts.resolved ?? 0})</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading && reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Loading reports…</p>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No reports match your filters.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((r) => (
            <Card key={r.id} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col sm:flex-row gap-4">
                  <a href={r.photo_url} target="_blank" rel="noreferrer" className="shrink-0 sm:w-40 h-40 bg-muted">
                    <img src={r.photo_url} alt={r.waste_type} className="w-full h-full object-cover" />
                  </a>
                  <div className="flex-1 p-4 space-y-3 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold capitalize">{r.waste_type}</span>
                          <Badge variant="outline" className={STATUS_VARIANTS[r.status] ?? ""}>{r.status.replace("_", " ")}</Badge>
                          <Badge variant="secondary" className="capitalize">{r.priority}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 truncate">
                          {r.reporter_name ?? "Citizen"} · {r.reporter_email ?? "—"} · {new Date(r.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {r.description && <p className="text-sm text-muted-foreground line-clamp-2">{r.description}</p>}

                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      <span className="truncate">{r.address ?? `${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}`}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Select value={r.assigned_crew ?? "none"} onValueChange={(v) => assignCrew(r.id, v)}>
                        <SelectTrigger className="w-[200px] h-8 text-xs"><SelectValue placeholder="Assign crew" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No crew</SelectItem>
                          {crews.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}{c.zone ? ` · ${c.zone}` : ""}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={r.status} onValueChange={(v) => updateStatus(r.id, v)}>
                        <SelectTrigger className="w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="assigned">Assigned</SelectItem>
                          <SelectItem value="in_progress">In progress</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
