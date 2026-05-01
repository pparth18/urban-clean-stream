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
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RefreshCw, MapPin, Search, CheckCircle2, Star, Upload, Loader2 } from "lucide-react";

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
  resolution_photo_url: string | null;
  rating: number | null;
  resolved_at: string | null;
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
const PRIORITY_VARIANTS: Record<string, string> = {
  low: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  high: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
};

function AdminReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [resolving, setResolving] = useState<ReportRow | null>(null);

  const load = async () => {
    setLoading(true);
    const [r, c] = await Promise.all([
      supabase
        .from("waste_reports")
        .select("id,user_id,photo_url,waste_type,status,priority,address,description,lat,lng,created_at,assigned_crew,resolution_photo_url,rating,resolved_at,profiles:user_id(name,email)")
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
    const { error } = await supabase.from("waste_reports").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status.replace("_", " ")}`);
    void load();
  };

  const updatePriority = async (id: string, priority: string) => {
    const { error } = await supabase.from("waste_reports").update({ priority }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Priority set to ${priority}`);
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
                  <div className="shrink-0 sm:w-48 grid grid-cols-2 sm:grid-cols-1 gap-1 bg-muted">
                    <a href={r.photo_url} target="_blank" rel="noreferrer" className="block aspect-square sm:aspect-video bg-background">
                      <img src={r.photo_url} alt={r.waste_type} className="w-full h-full object-cover" />
                    </a>
                    {r.resolution_photo_url && (
                      <a href={r.resolution_photo_url} target="_blank" rel="noreferrer" className="block aspect-square sm:aspect-video bg-background relative">
                        <img src={r.resolution_photo_url} alt="After" className="w-full h-full object-cover" />
                        <span className="absolute bottom-1 left-1 text-[10px] bg-green-600 text-white px-1.5 py-0.5 rounded">After</span>
                      </a>
                    )}
                  </div>
                  <div className="flex-1 p-4 space-y-3 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold capitalize">{r.waste_type}</span>
                          <Badge variant="outline" className={STATUS_VARIANTS[r.status] ?? ""}>{r.status.replace("_", " ")}</Badge>
                          <Badge variant="outline" className={PRIORITY_VARIANTS[r.priority] ?? ""}>{r.priority}</Badge>
                          {r.rating != null && (
                            <span className="inline-flex items-center gap-0.5 text-xs text-amber-600">
                              <Star className="h-3.5 w-3.5 fill-amber-500 stroke-amber-500" />{r.rating}/5
                            </span>
                          )}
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
                      <Select value={r.priority} onValueChange={(v) => updatePriority(r.id, v)}>
                        <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low priority</SelectItem>
                          <SelectItem value="medium">Medium priority</SelectItem>
                          <SelectItem value="high">High priority</SelectItem>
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
                      <Button size="sm" variant={r.status === "resolved" ? "outline" : "default"} className="h-8 text-xs" onClick={() => setResolving(r)}>
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                        {r.status === "resolved" ? "Edit resolution" : "Resolve"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ResolveDialog
        report={resolving}
        userId={user?.id ?? null}
        onClose={() => setResolving(null)}
        onSaved={() => { setResolving(null); void load(); }}
      />
    </AppShell>
  );
}

function ResolveDialog({
  report, userId, onClose, onSaved,
}: { report: ReportRow | null; userId: string | null; onClose: () => void; onSaved: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [existingUrl, setExistingUrl] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!report) return;
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setExistingUrl(report.resolution_photo_url);
    setRating(report.rating ?? 5);
    setNotes("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report?.id]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const onPick = (f: File) => {
    if (!f.type.startsWith("image/")) return toast.error("Choose an image");
    if (f.size > 8 * 1024 * 1024) return toast.error("Image must be under 8 MB");
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const save = async () => {
    if (!report || !userId) return;
    setSaving(true);
    try {
      let url = existingUrl;
      if (file) {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/resolutions/${report.id}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("waste-photos")
          .upload(path, file, { upsert: false, contentType: file.type });
        if (upErr) throw upErr;
        url = supabase.storage.from("waste-photos").getPublicUrl(path).data.publicUrl;
      }
      const patch: any = {
        status: "resolved",
        resolved_at: new Date().toISOString(),
        rating,
        resolution_photo_url: url,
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Resolve report</DialogTitle>
          <DialogDescription>Upload an after photo and rate the cleanup quality.</DialogDescription>
        </DialogHeader>

        {report && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs text-muted-foreground">Before</Label>
                <div className="aspect-video mt-1 rounded-md overflow-hidden border bg-muted">
                  <img src={report.photo_url} alt="Before" className="w-full h-full object-cover" />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">After</Label>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="aspect-video mt-1 rounded-md overflow-hidden border-2 border-dashed bg-muted/40 w-full flex items-center justify-center text-xs text-muted-foreground hover:border-primary/50 transition"
                >
                  {preview ? (
                    <img src={preview} alt="After preview" className="w-full h-full object-cover" />
                  ) : existingUrl ? (
                    <img src={existingUrl} alt="Existing after" className="w-full h-full object-cover" />
                  ) : (
                    <span className="flex flex-col items-center gap-1"><Upload className="h-4 w-4" />Tap to upload</span>
                  )}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Resolution rating</Label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="p-1 hover:scale-110 transition"
                    aria-label={`Rate ${n}`}
                  >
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
