import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/app/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  RefreshCw, MapPin, Search, CheckCircle2, Star, Upload, Loader2, Filter,
  CalendarIcon, Trash2, ZoomIn, History, AlertTriangle, Clock, X, Inbox,
} from "lucide-react";
import { format, formatDistanceToNowStrict, isAfter, differenceInMinutes } from "date-fns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/reports")({
  head: () => ({ meta: [{ title: "Reports — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <AdminReportsPage />
    </RequireAuth>
  ),
});

type Status = "pending" | "assigned" | "in_progress" | "resolved";
type Priority = "low" | "medium" | "high";

interface ReportRow {
  id: string;
  user_id: string;
  photo_url: string;
  photos: string[];
  resolution_photos: string[];
  waste_type: string;
  status: Status;
  priority: Priority;
  address: string | null;
  description: string | null;
  lat: number;
  lng: number;
  created_at: string;
  assigned_crew: string | null;
  resolution_photo_url: string | null;
  rating: number | null;
  resolved_at: string | null;
  sla_deadline: string | null;
  reporter_name?: string | null;
  reporter_email?: string | null;
}
interface Crew { id: string; name: string; zone: string | null }
interface AuditEntry {
  id: string;
  report_id: string;
  actor_name: string | null;
  actor_email: string | null;
  field: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

const STATUS_VARIANTS: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
  assigned: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  in_progress: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30",
  resolved: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
};
const PRIORITY_VARIANTS: Record<string, string> = {
  low: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  high: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
};

function slaInfo(report: ReportRow, now: Date) {
  if (!report.sla_deadline || report.status === "resolved") return null;
  const deadline = new Date(report.sla_deadline);
  const minutes = differenceInMinutes(deadline, now);
  const breached = minutes < 0;
  const approaching = !breached && minutes <= 120;
  return {
    deadline,
    minutes,
    breached,
    approaching,
    label: breached
      ? `Overdue by ${formatDistanceToNowStrict(deadline)}`
      : `${formatDistanceToNowStrict(deadline)} left`,
  };
}

function AdminReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [wasteTypeFilter, setWasteTypeFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [search, setSearch] = useState("");
  const [resolving, setResolving] = useState<ReportRow | null>(null);
  const [auditing, setAuditing] = useState<ReportRow | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  // tick every 30s for SLA labels
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    setLoading(true);
    const [r, c] = await Promise.all([
      supabase
        .from("waste_reports")
        .select("id,user_id,photo_url,photos,resolution_photos,waste_type,status,priority,address,description,lat,lng,created_at,assigned_crew,resolution_photo_url,rating,resolved_at,sla_deadline")
        .order("created_at", { ascending: false })
        .limit(500),
      supabase.from("crews").select("id,name,zone").order("name"),
    ]);
    if (r.error) toast.error(r.error.message);
    if (c.error) toast.error(c.error.message);
    const userIds = Array.from(new Set((r.data ?? []).map((row: any) => row.user_id).filter(Boolean)));
    let profileMap = new Map<string, { name: string | null; email: string | null }>();
    if (userIds.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id,name,email")
        .in("id", userIds);
      (profs ?? []).forEach((p: any) => profileMap.set(p.id, { name: p.name, email: p.email }));
    }
    const rows = (r.data ?? []).map((row: any) => ({
      ...row,
      photos: row.photos ?? [],
      resolution_photos: row.resolution_photos ?? [],
      reporter_name: profileMap.get(row.user_id)?.name ?? null,
      reporter_email: profileMap.get(row.user_id)?.email ?? null,
    }));
    setReports(rows as ReportRow[]);
    setCrews((c.data ?? []) as Crew[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    const channel = supabase
      .channel("admin-reports-rt")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "waste_reports" }, () => {
        toast.info("New report submitted");
        void load();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "waste_reports" }, () => void load())
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "waste_reports" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  const updateStatus = async (id: string, status: Status) => {
    const { error } = await supabase.from("waste_reports").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status.replace("_", " ")}`);
  };
  const updatePriority = async (id: string, priority: Priority) => {
    const { error } = await supabase.from("waste_reports").update({ priority }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Priority set to ${priority}`);
  };
  const assignCrew = async (id: string, crewId: string) => {
    const value = crewId === "none" ? null : crewId;
    const patch: { assigned_crew: string | null; status?: Status } = { assigned_crew: value };
    if (value) patch.status = "assigned";
    const { error } = await supabase.from("waste_reports").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(value ? "Crew assigned" : "Crew unassigned");
  };

  const wasteTypes = useMemo(() => {
    const set = new Set<string>();
    reports.forEach((r) => set.add(r.waste_type));
    return Array.from(set).sort();
  }, [reports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (priorityFilter !== "all" && r.priority !== priorityFilter) return false;
      if (wasteTypeFilter !== "all" && r.waste_type !== wasteTypeFilter) return false;
      const created = new Date(r.created_at);
      if (dateFrom && isAfter(dateFrom, created)) return false;
      if (dateTo) {
        const end = new Date(dateTo); end.setHours(23, 59, 59, 999);
        if (isAfter(created, end)) return false;
      }
      if (!q) return true;
      return (
        r.waste_type.toLowerCase().includes(q) ||
        (r.address ?? "").toLowerCase().includes(q) ||
        (r.reporter_name ?? "").toLowerCase().includes(q) ||
        (r.reporter_email ?? "").toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [reports, statusFilter, priorityFilter, wasteTypeFilter, dateFrom, dateTo, search]);

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: reports.length, pending: 0, assigned: 0, in_progress: 0, resolved: 0 };
    reports.forEach((r) => { out[r.status] = (out[r.status] ?? 0) + 1; });
    return out;
  }, [reports]);

  const slaCounts = useMemo(() => {
    let breached = 0, approaching = 0;
    reports.forEach((r) => {
      const s = slaInfo(r, now);
      if (!s) return;
      if (s.breached) breached++; else if (s.approaching) approaching++;
    });
    return { breached, approaching };
  }, [reports, now]);

  const filtersActive =
    statusFilter !== "all" || priorityFilter !== "all" || wasteTypeFilter !== "all" || !!dateFrom || !!dateTo || !!search.trim();
  const clearFilters = () => {
    setStatusFilter("all"); setPriorityFilter("all"); setWasteTypeFilter("all");
    setDateFrom(undefined); setDateTo(undefined); setSearch("");
  };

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
      {(slaCounts.breached > 0 || slaCounts.approaching > 0) && (
        <div className="mb-4 flex flex-wrap gap-2">
          {slaCounts.breached > 0 && (
            <Badge className="bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30 border gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />{slaCounts.breached} SLA breached
            </Badge>
          )}
          {slaCounts.approaching > 0 && (
            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 border gap-1.5">
              <Clock className="h-3.5 w-3.5" />{slaCounts.approaching} approaching SLA
            </Badge>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search id, type, address, reporter…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status ({counts.all ?? 0})</SelectItem>
            <SelectItem value="pending">Pending ({counts.pending ?? 0})</SelectItem>
            <SelectItem value="assigned">Assigned ({counts.assigned ?? 0})</SelectItem>
            <SelectItem value="in_progress">In progress ({counts.in_progress ?? 0})</SelectItem>
            <SelectItem value="resolved">Resolved ({counts.resolved ?? 0})</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priority</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={wasteTypeFilter} onValueChange={setWasteTypeFilter}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Waste type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {wasteTypes.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("gap-2", (dateFrom || dateTo) && "border-primary text-primary")}>
              <CalendarIcon className="h-4 w-4" />
              {dateFrom || dateTo
                ? `${dateFrom ? format(dateFrom, "MMM d") : "…"} – ${dateTo ? format(dateTo, "MMM d") : "…"}`
                : "Date range"}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <div className="flex flex-col sm:flex-row">
              <div className="p-2">
                <Label className="text-xs text-muted-foreground px-2">From</Label>
                <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} className={cn("p-3 pointer-events-auto")} />
              </div>
              <div className="p-2 border-t sm:border-t-0 sm:border-l">
                <Label className="text-xs text-muted-foreground px-2">To</Label>
                <Calendar mode="single" selected={dateTo} onSelect={setDateTo} className={cn("p-3 pointer-events-auto")} />
              </div>
            </div>
            <div className="flex justify-between p-2 border-t">
              <Button variant="ghost" size="sm" onClick={() => { setDateFrom(undefined); setDateTo(undefined); }}>Clear</Button>
            </div>
          </PopoverContent>
        </Popover>
        {filtersActive && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1">
            <X className="h-4 w-4" />Reset
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent className="p-4 flex gap-4">
              <Skeleton className="h-32 w-48 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-8 w-full" />
              </div>
            </CardContent></Card>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card><CardContent className="p-10 text-center space-y-2">
          <Inbox className="h-10 w-10 mx-auto text-muted-foreground" />
          <p className="font-medium">No citizen reports yet</p>
          <p className="text-sm text-muted-foreground">When citizens submit waste reports they will appear here in real time.</p>
        </CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="p-10 text-center space-y-3">
          <Filter className="h-10 w-10 mx-auto text-muted-foreground" />
          <p className="font-medium">No reports match your filters</p>
          <p className="text-sm text-muted-foreground">
            Watching {reports.length} report{reports.length === 1 ? "" : "s"} in real time —
            results update the moment a matching report arrives.
          </p>
          {filtersActive && (
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {search.trim() && (
                <Badge variant="outline" className="gap-1">
                  Search: “{search.trim()}”
                  <button onClick={() => setSearch("")} aria-label="Clear search"><X className="h-3 w-3" /></button>
                </Badge>
              )}
              {statusFilter !== "all" && (
                <Badge variant="outline" className="gap-1 capitalize">
                  Status: {statusFilter.replace("_", " ")}
                  <button onClick={() => setStatusFilter("all")} aria-label="Clear status"><X className="h-3 w-3" /></button>
                </Badge>
              )}
              {priorityFilter !== "all" && (
                <Badge variant="outline" className="gap-1 capitalize">
                  Priority: {priorityFilter}
                  <button onClick={() => setPriorityFilter("all")} aria-label="Clear priority"><X className="h-3 w-3" /></button>
                </Badge>
              )}
              {wasteTypeFilter !== "all" && (
                <Badge variant="outline" className="gap-1 capitalize">
                  Type: {wasteTypeFilter}
                  <button onClick={() => setWasteTypeFilter("all")} aria-label="Clear type"><X className="h-3 w-3" /></button>
                </Badge>
              )}
              {(dateFrom || dateTo) && (
                <Badge variant="outline" className="gap-1">
                  Date: {dateFrom ? format(dateFrom, "MMM d") : "…"} – {dateTo ? format(dateTo, "MMM d") : "…"}
                  <button onClick={() => { setDateFrom(undefined); setDateTo(undefined); }} aria-label="Clear date"><X className="h-3 w-3" /></button>
                </Badge>
              )}
            </div>
          )}
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground pt-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
            </span>
            Live · last checked {format(now, "p")}
          </div>
          <Button variant="outline" size="sm" onClick={clearFilters}>Reset filters</Button>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((r) => {
            const sla = slaInfo(r, now);
            const beforePhotos = r.photos.length ? r.photos : [r.photo_url];
            const afterPhotos = r.resolution_photos.length
              ? r.resolution_photos
              : r.resolution_photo_url ? [r.resolution_photo_url] : [];
            return (
              <Card key={r.id} className={cn("overflow-hidden", sla?.breached && "border-red-500/40")}>
                <CardContent className="p-0">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="shrink-0 sm:w-48 grid grid-cols-2 sm:grid-cols-1 gap-1 bg-muted">
                      <button onClick={() => setZoomImg(beforePhotos[0])} className="block aspect-square sm:aspect-video bg-background overflow-hidden">
                        <img src={beforePhotos[0]} alt={r.waste_type} className="w-full h-full object-cover hover:scale-105 transition" />
                      </button>
                      {afterPhotos[0] && (
                        <button onClick={() => setZoomImg(afterPhotos[0])} className="block aspect-square sm:aspect-video bg-background relative overflow-hidden">
                          <img src={afterPhotos[0]} alt="After" className="w-full h-full object-cover hover:scale-105 transition" />
                          <span className="absolute bottom-1 left-1 text-[10px] bg-green-600 text-white px-1.5 py-0.5 rounded">After</span>
                        </button>
                      )}
                    </div>
                    <div className="flex-1 p-4 space-y-3 min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold capitalize">{r.waste_type}</span>
                            <Badge variant="outline" className={STATUS_VARIANTS[r.status]}>{r.status.replace("_", " ")}</Badge>
                            <Badge variant="outline" className={PRIORITY_VARIANTS[r.priority]}>{r.priority}</Badge>
                            {sla && (
                              <Badge
                                variant="outline"
                                className={cn(
                                  "gap-1",
                                  sla.breached && "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30 animate-pulse",
                                  sla.approaching && "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
                                  !sla.breached && !sla.approaching && "bg-muted text-muted-foreground",
                                )}
                                title={`SLA: ${format(sla.deadline, "PPp")}`}
                              >
                                {sla.breached ? <AlertTriangle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                                {sla.label}
                              </Badge>
                            )}
                            {r.rating != null && (
                              <span className="inline-flex items-center gap-0.5 text-xs text-amber-600">
                                <Star className="h-3.5 w-3.5 fill-amber-500 stroke-amber-500" />{r.rating}/5
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 truncate">
                            {r.reporter_name ?? "Citizen"} · {r.reporter_email ?? "—"} · {format(new Date(r.created_at), "PPp")}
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
                        <Select value={r.priority} onValueChange={(v) => updatePriority(r.id, v as Priority)}>
                          <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low priority</SelectItem>
                            <SelectItem value="medium">Medium priority</SelectItem>
                            <SelectItem value="high">High priority</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={r.status} onValueChange={(v) => updateStatus(r.id, v as Status)}>
                          <SelectTrigger className="w-[150px] h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="assigned">Assigned</SelectItem>
                            <SelectItem value="in_progress">In progress</SelectItem>
                            <SelectItem value="resolved">Resolved</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant={r.status === "resolved" ? "outline" : "default"} className="h-8 text-xs" onClick={() => setResolving(r)}>
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                          {r.status === "resolved" ? "Edit resolution" : "Resolve"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setAuditing(r)}>
                          <History className="h-3.5 w-3.5 mr-1.5" />Audit
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ResolveDialog
        report={resolving}
        userId={user?.id ?? null}
        onClose={() => setResolving(null)}
        onSaved={() => { setResolving(null); void load(); }}
        onZoom={(u) => setZoomImg(u)}
      />
      <AuditDialog report={auditing} onClose={() => setAuditing(null)} />
      <ZoomDialog url={zoomImg} onClose={() => setZoomImg(null)} />
    </AppShell>
  );
}

function ZoomDialog({ url, onClose }: { url: string | null; onClose: () => void }) {
  return (
    <Dialog open={!!url} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl p-2">
        <DialogHeader className="sr-only"><DialogTitle>Photo</DialogTitle></DialogHeader>
        {url && <img src={url} alt="Zoom" className="w-full h-auto max-h-[80vh] object-contain rounded" />}
      </DialogContent>
    </Dialog>
  );
}

function AuditDialog({ report, onClose }: { report: ReportRow | null; onClose: () => void }) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!report) return;
    setLoading(true);
    void supabase
      .from("report_audit_log")
      .select("*")
      .eq("report_id", report.id)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        setEntries((data ?? []) as AuditEntry[]);
        setLoading(false);
      });

    const ch = supabase
      .channel(`audit-${report.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "report_audit_log", filter: `report_id=eq.${report.id}` }, (payload) => {
        setEntries((prev) => [payload.new as AuditEntry, ...prev]);
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [report?.id]);

  return (
    <Dialog open={!!report} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Audit log</DialogTitle>
          <DialogDescription>Every change made to this report.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-auto space-y-2">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No changes recorded yet.</p>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="rounded border p-2.5 text-sm space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium capitalize">{e.field.replace("_", " ")}</span>
                  <span className="text-xs text-muted-foreground">{format(new Date(e.created_at), "PPp")}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  <span className="line-through opacity-70">{e.old_value ?? "—"}</span>
                  <span className="mx-2">→</span>
                  <span className="text-foreground font-medium">{e.new_value ?? "—"}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  by {e.actor_name ?? e.actor_email ?? "system"}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ResolveDialog({
  report, userId, onClose, onSaved, onZoom,
}: {
  report: ReportRow | null;
  userId: string | null;
  onClose: () => void;
  onSaved: () => void;
  onZoom: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [beforePhotos, setBeforePhotos] = useState<string[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [pending, setPending] = useState<{ file: File; preview: string }[]>([]);
  const [rating, setRating] = useState<number>(5);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!report) return;
    setBeforePhotos(report.photos.length ? report.photos : [report.photo_url]);
    setAfterPhotos(
      report.resolution_photos.length
        ? report.resolution_photos
        : report.resolution_photo_url ? [report.resolution_photo_url] : []
    );
    setPending((prev) => { prev.forEach((p) => URL.revokeObjectURL(p.preview)); return []; });
    setRating(report.rating ?? 5);
    setNotes("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report?.id]);

  useEffect(() => () => { pending.forEach((p) => URL.revokeObjectURL(p.preview)); }, [pending]);

  const onPick = (files: FileList) => {
    const adds: { file: File; preview: string }[] = [];
    Array.from(files).forEach((f) => {
      if (!f.type.startsWith("image/")) return toast.error(`${f.name}: not an image`);
      if (f.size > 8 * 1024 * 1024) return toast.error(`${f.name}: over 8 MB`);
      adds.push({ file: f, preview: URL.createObjectURL(f) });
    });
    setPending((prev) => [...prev, ...adds]);
  };

  const removeExistingAfter = (url: string) => setAfterPhotos((prev) => prev.filter((u) => u !== url));
  const removePending = (idx: number) => setPending((prev) => {
    const item = prev[idx]; if (item) URL.revokeObjectURL(item.preview);
    return prev.filter((_, i) => i !== idx);
  });

  const save = async () => {
    if (!report || !userId) return;
    setSaving(true);
    try {
      const uploaded: string[] = [];
      for (const p of pending) {
        const ext = p.file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/resolutions/${report.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("waste-photos")
          .upload(path, p.file, { upsert: false, contentType: p.file.type });
        if (upErr) throw upErr;
        uploaded.push(supabase.storage.from("waste-photos").getPublicUrl(path).data.publicUrl);
      }
      const finalAfter = [...afterPhotos, ...uploaded];
      const patch: {
        status: "resolved";
        resolved_at: string;
        rating: number;
        resolution_photos: string[];
        resolution_photo_url: string | null;
        description?: string;
      } = {
        status: "resolved",
        resolved_at: new Date().toISOString(),
        rating,
        resolution_photos: finalAfter,
        resolution_photo_url: finalAfter[0] ?? null,
      };
      if (notes.trim()) {
        patch.description = (report.description ? report.description + "\n\n" : "") + `[Resolution] ${notes.trim()}`;
      }
      const { error } = await supabase.from("waste_reports").update(patch).eq("id", report.id);
      if (error) throw error;
      toast.success("Report resolved");
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!report} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Resolve report</DialogTitle>
          <DialogDescription>Manage before/after photo galleries and rate the cleanup quality.</DialogDescription>
        </DialogHeader>

        {report && (
          <div className="space-y-5">
            <div>
              <Label className="text-xs text-muted-foreground">Before ({beforePhotos.length})</Label>
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {beforePhotos.map((u, i) => (
                  <div key={i} className="relative group aspect-square rounded-md overflow-hidden border bg-muted">
                    <img src={u} alt={`Before ${i + 1}`} className="w-full h-full object-cover" />
                    <button type="button" onClick={() => onZoom(u)} className="absolute inset-0 bg-black/0 hover:bg-black/40 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <ZoomIn className="h-5 w-5 text-white" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">After ({afterPhotos.length + pending.length})</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()} className="h-7 text-xs">
                  <Upload className="h-3.5 w-3.5 mr-1.5" />Add photos
                </Button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                className="hidden"
                onChange={(e) => { if (e.target.files?.length) onPick(e.target.files); e.target.value = ""; }}
              />
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {afterPhotos.map((u, i) => (
                  <div key={`a-${i}`} className="relative group aspect-square rounded-md overflow-hidden border bg-muted">
                    <img src={u} alt={`After ${i + 1}`} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                      <button type="button" onClick={() => onZoom(u)} className="p-1.5 bg-white/90 rounded text-black hover:bg-white">
                        <ZoomIn className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => removeExistingAfter(u)} className="p-1.5 bg-red-600 rounded text-white hover:bg-red-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                {pending.map((p, i) => (
                  <div key={`p-${i}`} className="relative group aspect-square rounded-md overflow-hidden border-2 border-dashed border-primary/40 bg-muted">
                    <img src={p.preview} alt={`Pending ${i + 1}`} className="w-full h-full object-cover" />
                    <span className="absolute top-1 left-1 text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded">New</span>
                    <button type="button" onClick={() => removePending(i)} className="absolute top-1 right-1 p-1 bg-red-600 rounded text-white opacity-0 group-hover:opacity-100 transition">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {afterPhotos.length === 0 && pending.length === 0 && (
                  <button type="button" onClick={() => fileRef.current?.click()} className="aspect-square rounded-md border-2 border-dashed bg-muted/40 flex flex-col items-center justify-center text-xs text-muted-foreground hover:border-primary/50 transition col-span-3">
                    <Upload className="h-5 w-5 mb-1" />Tap to upload after photos
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Resolution rating</Label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setRating(n)} className="p-1 hover:scale-110 transition" aria-label={`Rate ${n}`}>
                    <Star className={`h-6 w-6 ${n <= rating ? "fill-amber-500 stroke-amber-500" : "stroke-muted-foreground"}`} />
                  </button>
                ))}
                <span className="ml-2 text-sm text-muted-foreground">{rating}/5</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was done?" maxLength={500} />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save resolution
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
