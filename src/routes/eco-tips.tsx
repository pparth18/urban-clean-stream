import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { RoleAwareShell } from "@/components/app/RoleAwareShell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/eco-tips")({
  head: () => ({
    meta: [
      { title: "Eco tips — CleanCity AI" },
      { name: "description", content: "Practical, sustainable habits for everyday life — recycling, composting, and reducing waste at home." },
      { property: "og:title", content: "Eco tips — CleanCity AI" },
      { property: "og:description", content: "Sustainable everyday habits curated by CleanCity AI." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <RoleAwareShell title="Eco tips" description="Sustainable habits for everyday life.">
        <EcoTips />
      </RoleAwareShell>
    </RequireAuth>
  ),
});

interface Tip { id: string; title: string; body: string; category: string | null }

function EcoTips() {
  const [tips, setTips] = useState<Tip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.from("eco_tips").select("*").order("created_at", { ascending: false });
      setTips((data ?? []) as Tip[]);
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="grid gap-3 sm:grid-cols-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-32" />)}</div>;
  if (!tips.length) return (
    <Card><CardContent className="py-12 text-center">
      <Sparkles className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
      <p className="text-sm text-muted-foreground">No tips published yet.</p>
    </CardContent></Card>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {tips.map(t => (
        <Card key={t.id}>
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold">{t.title}</h3>
                  {t.category && <Badge variant="outline" className="capitalize">{t.category}</Badge>}
                </div>
                <p className="text-sm text-muted-foreground mt-1.5">{t.body}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
