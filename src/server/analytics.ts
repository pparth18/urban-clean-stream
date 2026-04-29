import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!data) throw new Error("Forbidden: admin role required");
}

export const getAdminAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const since = new Date();
    since.setDate(since.getDate() - 30);
    const sinceIso = since.toISOString();

    const { data: reports, error } = await supabaseAdmin
      .from("waste_reports")
      .select("id, status, priority, waste_type, created_at, resolved_at, sla_deadline, assigned_crew, rating")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    const rows = reports ?? [];

    const now = Date.now();

    // KPIs
    const total = rows.length;
    const open = rows.filter((r) => r.status !== "resolved" && r.status !== "rejected").length;
    const resolved = rows.filter((r) => r.status === "resolved").length;
    const breached = rows.filter((r) => {
      if (!r.sla_deadline) return false;
      const deadline = new Date(r.sla_deadline).getTime();
      if (r.status === "resolved" && r.resolved_at) {
        return new Date(r.resolved_at).getTime() > deadline;
      }
      return r.status !== "resolved" && r.status !== "rejected" && deadline < now;
    }).length;

    // Avg response time (hours) for resolved reports
    const resolvedWithTimes = rows.filter((r) => r.status === "resolved" && r.resolved_at);
    const avgResponseHours =
      resolvedWithTimes.length === 0
        ? 0
        : resolvedWithTimes.reduce((sum, r) => {
            const created = new Date(r.created_at).getTime();
            const done = new Date(r.resolved_at!).getTime();
            return sum + (done - created) / 36e5;
          }, 0) / resolvedWithTimes.length;

    const ratings = rows.filter((r) => typeof r.rating === "number");
    const avgRating =
      ratings.length === 0 ? 0 : ratings.reduce((s, r) => s + (r.rating ?? 0), 0) / ratings.length;

    // Status distribution
    const statusCounts = new Map<string, number>();
    for (const r of rows) statusCounts.set(r.status, (statusCounts.get(r.status) ?? 0) + 1);
    const byStatus = Array.from(statusCounts.entries()).map(([status, count]) => ({ status, count }));

    // Priority distribution
    const priorityCounts = new Map<string, number>();
    for (const r of rows) priorityCounts.set(r.priority, (priorityCounts.get(r.priority) ?? 0) + 1);
    const byPriority = Array.from(priorityCounts.entries()).map(([priority, count]) => ({ priority, count }));

    // Waste type distribution
    const typeCounts = new Map<string, number>();
    for (const r of rows) typeCounts.set(r.waste_type, (typeCounts.get(r.waste_type) ?? 0) + 1);
    const byType = Array.from(typeCounts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Daily trend (last 30 days): created vs resolved vs breached
    const dayBuckets = new Map<string, { date: string; created: number; resolved: number; breached: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, { date: key, created: 0, resolved: 0, breached: 0 });
    }
    for (const r of rows) {
      const ck = new Date(r.created_at).toISOString().slice(0, 10);
      const cb = dayBuckets.get(ck);
      if (cb) cb.created += 1;
      if (r.resolved_at) {
        const rk = new Date(r.resolved_at).toISOString().slice(0, 10);
        const rb = dayBuckets.get(rk);
        if (rb) rb.resolved += 1;
        if (r.sla_deadline && new Date(r.resolved_at).getTime() > new Date(r.sla_deadline).getTime()) {
          if (rb) rb.breached += 1;
        }
      }
    }
    const trend = Array.from(dayBuckets.values());

    // Response time histogram buckets (hours)
    const buckets = [
      { label: "<6h", min: 0, max: 6, count: 0 },
      { label: "6–12h", min: 6, max: 12, count: 0 },
      { label: "12–24h", min: 12, max: 24, count: 0 },
      { label: "24–48h", min: 24, max: 48, count: 0 },
      { label: ">48h", min: 48, max: Infinity, count: 0 },
    ];
    for (const r of resolvedWithTimes) {
      const hrs = (new Date(r.resolved_at!).getTime() - new Date(r.created_at).getTime()) / 36e5;
      const b = buckets.find((b) => hrs >= b.min && hrs < b.max);
      if (b) b.count += 1;
    }
    const responseHistogram = buckets.map(({ label, count }) => ({ label, count }));

    return {
      kpis: {
        total,
        open,
        resolved,
        breached,
        avgResponseHours: Number(avgResponseHours.toFixed(1)),
        avgRating: Number(avgRating.toFixed(2)),
      },
      byStatus,
      byPriority,
      byType,
      trend,
      responseHistogram,
    };
  });