import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Plus, RefreshCw, Trash2, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/fleet")({
  head: () => ({ meta: [{ title: "Fleet — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <FleetPage />
    </RequireAuth>
  ),
});

interface Vehicle {
  id: string;
  vehicle_name: string;
  plate: string;
  status: string;
  crew_id: string | null;
}
interface Crew { id: string; name: string; zone: string | null }

const STATUSES = ["idle", "active", "maintenance", "offline"] as const;
const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  idle: "secondary",
  active: "default",
  maintenance: "outline",
  offline: "destructive",
};

function FleetPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [crewId, setCrewId] = useState<string>("none");
  const [status, setStatus] = useState<string>("idle");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const [v, c] = await Promise.all([
      supabase.from("fleet").select("id,vehicle_name,plate,status,crew_id").order("created_at", { ascending: false }),
      supabase.from("crews").select("id,name,zone").order("name"),
    ]);
    if (v.error) toast.error(v.error.message);
    if (c.error) toast.error(c.error.message);
    setVehicles((v.data ?? []) as Vehicle[]);
    setCrews((c.data ?? []) as Crew[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const addVehicle = async () => {
    if (!name.trim() || !plate.trim()) {
      toast.error("Name and plate are required");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("fleet").insert({
      vehicle_name: name.trim(),
      plate: plate.trim().toUpperCase(),
      status,
      crew_id: crewId === "none" ? null : crewId,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Vehicle added");
    setName(""); setPlate(""); setCrewId("none"); setStatus("idle");
    load();
  };

  const updateVehicle = async (id: string, patch: Partial<Vehicle>) => {
    const normalized = { ...patch, crew_id: patch.crew_id === "none" as any ? null : patch.crew_id };
    const { error } = await supabase.from("fleet").update(normalized).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Updated");
    load();
  };

  const removeVehicle = async (id: string) => {
    if (!confirm("Remove this vehicle?")) return;
    const { error } = await supabase.from("fleet").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Vehicle removed");
    load();
  };

  const crewName = (id: string | null) => crews.find((c) => c.id === id)?.name ?? "—";

  return (
    <AppShell
      role="admin"
      title="Fleet"
      description="Manage vehicles and assign them to crews."
      actions={
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Card><CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">Total vehicles</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display flex items-center gap-2"><Truck className="h-5 w-5 text-primary" />{vehicles.length}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">Active</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display">{vehicles.filter(v => v.status === "active").length}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">Maintenance</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display">{vehicles.filter(v => v.status === "maintenance").length}</CardContent></Card>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Add vehicle</CardTitle>
          <CardDescription>Register a truck or van and optionally assign a crew.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-5">
            <div className="md:col-span-1"><Label>Name</Label><Input placeholder="Truck 01" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="md:col-span-1"><Label>Plate</Label><Input placeholder="MH-12-AB-1234" value={plate} onChange={(e) => setPlate(e.target.value)} /></div>
            <div className="md:col-span-1"><Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="md:col-span-1"><Label>Crew</Label>
              <Select value={crewId} onValueChange={setCrewId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {crews.map(c => <SelectItem key={c.id} value={c.id}>{c.name}{c.zone ? ` · ${c.zone}` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-1 flex items-end">
              <Button onClick={addVehicle} disabled={busy} className="w-full"><Plus className="h-4 w-4 mr-2" />Add</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Vehicles</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vehicle</TableHead>
                <TableHead>Plate</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Crew</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No vehicles yet.</TableCell></TableRow>
              )}
              {vehicles.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">{v.vehicle_name}</TableCell>
                  <TableCell><code className="text-xs">{v.plate}</code></TableCell>
                  <TableCell>
                    <Select value={v.status} onValueChange={(val) => updateVehicle(v.id, { status: val })}>
                      <SelectTrigger className="h-8 w-36">
                        <SelectValue>
                          <Badge variant={STATUS_VARIANT[v.status] ?? "secondary"} className="capitalize">{v.status}</Badge>
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select value={v.crew_id ?? "none"} onValueChange={(val) => updateVehicle(v.id, { crew_id: (val === "none" ? null : val) as any })}>
                      <SelectTrigger className="h-8 w-44"><SelectValue>{crewName(v.crew_id)}</SelectValue></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Unassigned</SelectItem>
                        {crews.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell><Button variant="ghost" size="icon" onClick={() => removeVehicle(v.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}
