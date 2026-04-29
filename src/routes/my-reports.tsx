import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/guards";
import { RoleAwareShell } from "@/components/app/RoleAwareShell";

export const Route = createFileRoute("/my-reports")({
  head: () => ({ meta: [{ title: "My reports — CleanCity AI" }] }),
  component: () => (
    <RequireAuth>
      <RoleAwareShell title="My reports" description="Track resolution of reports you submitted.">
        <p className="text-muted-foreground text-sm">This section is being built. Check back shortly.</p>
      </RoleAwareShell>
    </RequireAuth>
  ),
});
