import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, RefreshCw, Calendar, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Settings — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <SettingsPage />
    </RequireAuth>
  ),
});

interface ScheduleRow {
  id: string;
  zone: string;
  day_of_week: number;
  waste_type: string;
  pickup_time: string | null;
}
interface TipRow {
  id: string;
  title: string;
  body: string;
  category: string | null;
  created_at: string;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WASTE_TYPES = ["organic", "recyclable", "hazardous", "mixed", "e-waste"];

function SettingsPage() {
  return (
    <AppShell role="admin" title="Settings" description="Configure pickup schedules and eco tips.">
      <Tabs defaultValue="schedule" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="schedule"><Calendar className="h-4 w-4 mr-2" />Pickup schedule</TabsTrigger>
          <TabsTrigger value="tips"><Sparkles className="h-4 w-4 mr-2" />Eco tips</TabsTrigger>
        </TabsList>
        <TabsContent value="schedule"><ScheduleManager /></TabsContent>
        <TabsContent value="tips"><TipsManager /></TabsContent>
      </Tabs>
    </AppShell>
  );
}

function ScheduleManager() {
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [zone, setZone] = useState("");
  const [day, setDay] = useState("1");
  const [type, setType] = useState("organic");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("pickup_schedule")
      .select("id,zone,day_of_week,waste_type,pickup_time")
      .order("zone").order("day_of_week");
    if (error) toast.error(error.message);
    setRows((data ?? []) as ScheduleRow[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!zone.trim()) { toast.error("Zone required"); return; }
    setBusy(true);
    const { error } = await supabase.from("pickup_schedule").insert({
      zone: zone.trim(),
      day_of_week: Number(day),
      waste_type: type,
      pickup_time: time || null,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Schedule entry added");
    setZone(""); setTime("");
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this entry?")) return;
    const { error } = await supabase.from("pickup_schedule").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Removed");
    load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between">
        <div>
          <CardTitle className="text-base">Pickup schedule</CardTitle>
          <CardDescription>When each zone gets which waste type collected.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 md:grid-cols-5 mb-6">
          <div><Label>Zone</Label><Input placeholder="Sector 12" value={zone} onChange={(e) => setZone(e.target.value)} /></div>
          <div><Label>Day</Label>
            <Select value={day} onValueChange={setDay}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DAYS.map((d, i) => <SelectItem key={i} value={String(i)}>{d}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Waste type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{WASTE_TYPES.map(w => <SelectItem key={w} value={w} className="capitalize">{w}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Time</Label><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
          <div className="flex items-end"><Button onClick={add} disabled={busy} className="w-full"><Plus className="h-4 w-4 mr-2" />Add</Button></div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Zone</TableHead>
              <TableHead>Day</TableHead>
              <TableHead>Waste type</TableHead>
              <TableHead>Time</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No schedule entries.</TableCell></TableRow>
            )}
            {rows.map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.zone}</TableCell>
                <TableCell>{DAYS[r.day_of_week] ?? r.day_of_week}</TableCell>
                <TableCell className="capitalize">{r.waste_type}</TableCell>
                <TableCell>{r.pickup_time ?? "—"}</TableCell>
                <TableCell><Button variant="ghost" size="icon" onClick={() => remove(r.id)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function TipsManager() {
  const [tips, setTips] = useState<TipRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("eco_tips")
      .select("id,title,body,category,created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setTips((data ?? []) as TipRow[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!title.trim() || !body.trim()) { toast.error("Title and body required"); return; }
    setBusy(true);
    const { error } = await supabase.from("eco_tips").insert({
      title: title.trim(), body: body.trim(), category: category.trim() || null,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Tip published");
    setTitle(""); setBody(""); setCategory("");
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this tip?")) return;
    const { error } = await supabase.from("eco_tips").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Tip removed");
    load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between">
        <div>
          <CardTitle className="text-base">Eco tips</CardTitle>
          <CardDescription>Educational tips shown to citizens.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label>Title</Label><Input placeholder="Compost food scraps" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>Category</Label><Input placeholder="Composting" value={category} onChange={(e) => setCategory(e.target.value)} /></div>
          <div className="md:col-span-2"><Label>Body</Label><Textarea rows={4} placeholder="Write the tip..." value={body} onChange={(e) => setBody(e.target.value)} /></div>
          <div className="md:col-span-2"><Button onClick={add} disabled={busy}><Plus className="h-4 w-4 mr-2" />Publish tip</Button></div>
        </div>

        <div className="grid gap-3">
          {tips.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No tips yet.</p>}
          {tips.map(t => (
            <div key={t.id} className="border rounded-lg p-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-semibold">{t.title}</h4>
                  {t.category && <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{t.category}</span>}
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{t.body}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => remove(t.id)} className="text-destructive hover:text-destructive shrink-0"><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
