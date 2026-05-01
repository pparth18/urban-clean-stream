import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { AppShell } from "@/components/app/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Truck, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/live-map")({
  head: () => ({ meta: [{ title: "Live map — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <LiveMapPage />
    </RequireAuth>
  ),
});

interface ReportPoint {
  id: string;
  lat: number;
  lng: number;
  status: string;
  priority: string;
  waste_type: string;
  address: string | null;
}
interface CrewPoint {
  id: string;
  name: string;
  zone: string | null;
  current_lat: number | null;
  current_lng: number | null;
  last_seen: string | null;
  active: boolean;
}

const STATUS_COLOR: Record<string, string> = {
  pending: "#eab308",
  assigned: "#3b82f6",
  in_progress: "#a855f7",
  resolved: "#22c55e",
};

function reportIcon(L: any, status: string) {
  const color = STATUS_COLOR[status] ?? "#64748b";
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};width:14px;height:14px;border-radius:9999px;border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,.2)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}
function crewIcon(L: any) {
  return L.divIcon({
    className: "",
    html: `<div style="background:#0ea5e9;color:white;width:26px;height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,.25);font-size:13px">🚛</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function LiveMapPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const [reports, setReports] = useState<ReportPoint[]>([]);
  const [crews, setCrews] = useState<CrewPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [leafletReady, setLeafletReady] = useState(false);

  const load = async () => {
    setLoading(true);
    const [r, c] = await Promise.all([
      supabase
        .from("waste_reports")
        .select("id,lat,lng,status,priority,waste_type,address")
        .neq("status", "resolved")
        .limit(500),
      supabase
        .from("crews")
        .select("id,name,zone,current_lat,current_lng,last_seen,active"),
    ]);
    if (r.error) toast.error(r.error.message);
    if (c.error) toast.error(c.error.message);
    setReports((r.data ?? []) as ReportPoint[]);
    setCrews((c.data ?? []) as CrewPoint[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel("admin-live-map")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "waste_reports" },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "crews" },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // init map
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    (async () => {
      const [{ default: L }, icon2x, icon, shadow] = await Promise.all([
        import("leaflet"),
        import("leaflet/dist/images/marker-icon-2x.png"),
        import("leaflet/dist/images/marker-icon.png"),
        import("leaflet/dist/images/marker-shadow.png"),
      ]);
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !containerRef.current || mapRef.current) return;
      // @ts-expect-error patch leaflet default icons
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: (icon2x as any).default ?? icon2x,
        iconUrl: (icon as any).default ?? icon,
        shadowUrl: (shadow as any).default ?? shadow,
      });
      const map = L.map(containerRef.current).setView([20.5937, 78.9629], 5);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);
      leafletRef.current = L;
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      setLeafletReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // render markers
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!L || !map || !layer) return;
    layer.clearLayers();
    const bounds: [number, number][] = [];

    reports.forEach((r) => {
      if (typeof r.lat !== "number" || typeof r.lng !== "number") return;
      const m = L.marker([r.lat, r.lng], { icon: reportIcon(L, r.status) }).bindPopup(
        `<div style="min-width:180px"><b>${r.waste_type}</b><br/>` +
          `Status: ${r.status}<br/>Priority: ${r.priority}<br/>` +
          `${r.address ?? ""}</div>`,
      );
      m.addTo(layer);
      bounds.push([r.lat, r.lng]);
    });

    crews.forEach((c) => {
      if (c.current_lat == null || c.current_lng == null) return;
      const m = L.marker([c.current_lat, c.current_lng], { icon: crewIcon(L) }).bindPopup(
        `<div><b>${c.name}</b><br/>Zone: ${c.zone ?? "—"}<br/>` +
          `Last seen: ${c.last_seen ? new Date(c.last_seen).toLocaleString() : "never"}</div>`,
      );
      m.addTo(layer);
      bounds.push([c.current_lat, c.current_lng]);
    });

    if (bounds.length > 0) {
      try {
        map.fitBounds(L.latLngBounds(bounds).pad(0.2), { maxZoom: 14 });
      } catch {}
    }
  }, [reports, crews, leafletReady]);

  const counts = useMemo(() => {
    const out: Record<string, number> = { pending: 0, assigned: 0, in_progress: 0 };
    reports.forEach((r) => {
      out[r.status] = (out[r.status] ?? 0) + 1;
    });
    return out;
  }, [reports]);

  return (
    <AppShell
      role="admin"
      title="Live map"
      description="Real-time crew locations and active citizen reports."
      actions={
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">Active reports</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display">{reports.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">Pending</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display flex items-center gap-2"><AlertCircle className="h-5 w-5 text-yellow-500" />{counts.pending ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">In progress</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display">{(counts.assigned ?? 0) + (counts.in_progress ?? 0)}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-xs uppercase text-muted-foreground">Crews tracked</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold font-display flex items-center gap-2"><Truck className="h-5 w-5 text-sky-500" />{crews.filter(c => c.current_lat != null).length}</CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div ref={containerRef} className="w-full h-[560px] z-0" />
      </Card>

      <div className="mt-4 flex flex-wrap gap-3 text-xs">
        {Object.entries(STATUS_COLOR).map(([k, v]) => (
          <div key={k} className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full border border-white shadow" style={{ background: v }} />
            <span className="capitalize text-muted-foreground">{k.replace("_", " ")}</span>
          </div>
        ))}
        <Badge variant="outline" className="gap-1"><Truck className="h-3 w-3" /> Crew vehicle</Badge>
      </div>
    </AppShell>
  );
}
