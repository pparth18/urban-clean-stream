import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RequireAuth } from "@/lib/guards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  createWorkerAccount,
  createCrew,
  assignWorkerToCrew,
  removeWorkerFromCrew,
} from "@/server/admin-users";

export const Route = createFileRoute("/admin/crew")({
  head: () => ({ meta: [{ title: "Admin crew — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <CrewAdminPage />
    </RequireAuth>
  ),
});

interface Crew {
  id: string;
  name: string;
  zone: string | null;
  active: boolean;
}
interface WorkerRow {
  id: string;
  name: string;
  email: string;
  zone: string | null;
  crew_id: string | null;
  crew_name: string | null;
}

function CrewAdminPage() {
  const [crews, setCrews] = useState<Crew[]>([]);
  const [workers, setWorkers] = useState<WorkerRow[]>([]);
  const [loading, setLoading] = useState(true);

  const createWorkerFn = useServerFn(createWorkerAccount);
  const createCrewFn = useServerFn(createCrew);
  const assignFn = useServerFn(assignWorkerToCrew);
  const removeFn = useServerFn(removeWorkerFromCrew);

  const authHeaders = async (): Promise<Record<string, string>> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // New worker form
  const [wName, setWName] = useState("");
  const [wEmail, setWEmail] = useState("");
  const [wPassword, setWPassword] = useState("");
  const [wZone, setWZone] = useState("");
  const [wCrew, setWCrew] = useState<string>("none");
  const [submittingW, setSubmittingW] = useState(false);

  // New crew form
  const [cName, setCName] = useState("");
  const [cZone, setCZone] = useState("");
  const [submittingC, setSubmittingC] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    const [{ data: crewRows }, { data: workerProfiles }, { data: members }] = await Promise.all([
      supabase.from("crews").select("id,name,zone,active").order("name"),
      supabase.from("user_roles").select("user_id, profiles!inner(id,name,email,zone)").eq("role", "worker"),
      supabase.from("crew_members").select("user_id, crew_id, crews(name)"),
    ]);

    const memberMap = new Map<string, { crew_id: string; crew_name: string | null }>();
    (members ?? []).forEach((m: any) => {
      memberMap.set(m.user_id, { crew_id: m.crew_id, crew_name: m.crews?.name ?? null });
    });

    const rows: WorkerRow[] = (workerProfiles ?? []).map((r: any) => {
      const p = r.profiles;
      const m = memberMap.get(p.id);
      return {
        id: p.id,
        name: p.name,
        email: p.email,
        zone: p.zone,
        crew_id: m?.crew_id ?? null,
        crew_name: m?.crew_name ?? null,
      };
    });

    setCrews((crewRows ?? []) as Crew[]);
    setWorkers(rows);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateCrew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    setSubmittingC(true);
    const res = await createCrewFn({ data: { name: cName.trim(), zone: cZone.trim() || null }, headers: await authHeaders() });
    setSubmittingC(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Crew created");
    setCName("");
    setCZone("");
    void loadAll();
  };

  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingW(true);
    const res = await createWorkerFn({
      data: {
        name: wName.trim(),
        email: wEmail.trim(),
        password: wPassword,
        role: "worker",
        zone: wZone.trim() || null,
        crew_id: wCrew === "none" ? null : wCrew,
      },
      headers: await authHeaders(),
    });
    setSubmittingW(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if ("warning" in res && res.warning) toast.warning(res.warning);
    toast.success("Worker account created");
    setWName("");
    setWEmail("");
    setWPassword("");
    setWZone("");
    setWCrew("none");
    void loadAll();
  };

  const handleAssign = async (worker: WorkerRow, newCrewId: string) => {
    if (newCrewId === "none") {
      if (!worker.crew_id) return;
      const res = await removeFn({ data: { user_id: worker.id, crew_id: worker.crew_id }, headers: await authHeaders() });
      if (!res.ok) return toast.error(res.error);
      toast.success("Worker removed from crew");
      void loadAll();
      return;
    }
    const res = await assignFn({ data: { user_id: worker.id, crew_id: newCrewId }, headers: await authHeaders() });
    if (!res.ok) return toast.error(res.error);
    toast.success("Crew assigned");
    void loadAll();
  };

  return (
    <div className="min-h-screen container mx-auto px-4 py-10 max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold">Crew management</h1>
          <p className="text-muted-foreground mt-1">Create crews, add field workers, and assign them.</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/admin/dashboard">Admin home</Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Create crew</CardTitle>
            <CardDescription>Group workers by zone or shift.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCrew} className="space-y-4">
              <div>
                <Label htmlFor="cname">Crew name</Label>
                <Input id="cname" value={cName} onChange={(e) => setCName(e.target.value)} required maxLength={100} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="czone">Zone (optional)</Label>
                <Input id="czone" value={cZone} onChange={(e) => setCZone(e.target.value)} maxLength={100} className="mt-1.5" />
              </div>
              <Button type="submit" disabled={submittingC}>{submittingC ? "Creating..." : "Create crew"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add field worker</CardTitle>
            <CardDescription>Creates a confirmed account with the worker role.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateWorker} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="wname">Full name</Label>
                  <Input id="wname" value={wName} onChange={(e) => setWName(e.target.value)} required maxLength={100} className="mt-1.5" />
                </div>
                <div>
                  <Label htmlFor="wzone">Zone</Label>
                  <Input id="wzone" value={wZone} onChange={(e) => setWZone(e.target.value)} maxLength={100} className="mt-1.5" />
                </div>
              </div>
              <div>
                <Label htmlFor="wemail">Email</Label>
                <Input id="wemail" type="email" value={wEmail} onChange={(e) => setWEmail(e.target.value)} required maxLength={255} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="wpw">Temporary password</Label>
                <Input id="wpw" type="text" value={wPassword} onChange={(e) => setWPassword(e.target.value)} required minLength={8} maxLength={128} className="mt-1.5" />
                <p className="text-xs text-muted-foreground mt-1">Min 8 characters. Share securely with the worker.</p>
              </div>
              <div>
                <Label>Assign to crew</Label>
                <Select value={wCrew} onValueChange={setWCrew}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No crew</SelectItem>
                    {crews.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}{c.zone ? ` · ${c.zone}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={submittingW}>{submittingW ? "Creating..." : "Create worker"}</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Workers</CardTitle>
          <CardDescription>{workers.length} worker{workers.length === 1 ? "" : "s"}</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : workers.length === 0 ? (
            <p className="text-muted-foreground text-sm">No workers yet. Create one above.</p>
          ) : (
            <div className="divide-y">
              {workers.map((w) => (
                <div key={w.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{w.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{w.email}{w.zone ? ` · ${w.zone}` : ""}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    {w.crew_name ? (
                      <Badge variant="secondary">{w.crew_name}</Badge>
                    ) : (
                      <Badge variant="outline">Unassigned</Badge>
                    )}
                    <Select value={w.crew_id ?? "none"} onValueChange={(v) => handleAssign(w, v)}>
                      <SelectTrigger className="w-48"><SelectValue placeholder="Assign crew" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No crew</SelectItem>
                        {crews.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Crews</CardTitle>
        </CardHeader>
        <CardContent>
          {crews.length === 0 ? (
            <p className="text-muted-foreground text-sm">No crews yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {crews.map((c) => {
                const count = workers.filter((w) => w.crew_id === c.id).length;
                return (
                  <div key={c.id} className="rounded-lg border p-4 flex items-center justify-between">
                    <div>
                      <div className="font-medium">{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.zone ?? "—"} · {count} member{count === 1 ? "" : "s"}</div>
                    </div>
                    <Badge variant={c.active ? "default" : "outline"}>{c.active ? "Active" : "Inactive"}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
