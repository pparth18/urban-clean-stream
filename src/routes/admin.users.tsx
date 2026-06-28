import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RequireAuth } from "@/lib/guards";
import { Input } from "@/components/ui/input";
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
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app/AppShell";
import {
  listUsersWithRoles,
  grantUserRole,
  revokeUserRole,
} from "@/lib/admin-users.functions";

export const Route = createFileRoute("/admin/users")({
  head: () => ({ meta: [{ title: "User roles — CleanCity AI" }] }),
  component: () => (
    <RequireAuth role="admin" redirectTo="/admin-login">
      <UsersAdminPage />
    </RequireAuth>
  ),
});

type Role = "citizen" | "worker" | "admin";
interface UserRow {
  id: string;
  name: string;
  email: string;
  zone: string | null;
  created_at: string;
  roles: string[];
}

const ROLE_VARIANTS: Record<Role, "default" | "secondary" | "outline"> = {
  admin: "default",
  worker: "secondary",
  citizen: "outline",
};

function UsersAdminPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const listFn = useServerFn(listUsersWithRoles);
  const grantFn = useServerFn(grantUserRole);
  const revokeFn = useServerFn(revokeUserRole);

  const authHeaders = async (): Promise<Record<string, string>> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const load = async () => {
    setLoading(true);
    const res = await listFn({ headers: await authHeaders() });
    if (!res.ok) {
      toast.error(res.error);
      setLoading(false);
      return;
    }
    setUsers(res.users as UserRow[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleGrant = async (u: UserRow, role: Role) => {
    if (u.roles.includes(role)) {
      toast.info(`Already has ${role} role`);
      return;
    }
    setBusy(u.id);
    const res = await grantFn({ data: { user_id: u.id, role }, headers: await authHeaders() });
    setBusy(null);
    if (!res.ok) return toast.error(res.error);
    toast.success(`Granted ${role}`);
    void load();
  };

  const handleRevoke = async (u: UserRow, role: Role) => {
    setBusy(u.id);
    const res = await revokeFn({ data: { user_id: u.id, role }, headers: await authHeaders() });
    setBusy(null);
    if (!res.ok) return toast.error(res.error);
    toast.success(`Removed ${role}`);
    void load();
  };

  const filtered = users.filter((u) => {
    if (roleFilter !== "all" && !u.roles.includes(roleFilter)) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <AppShell
      role="admin"
      title="User roles"
      description="Grant or revoke citizen, worker, and admin roles. Existing access is preserved when adding roles."
    >
      <Card>
        <CardHeader>
          <CardTitle>All users</CardTitle>
          <CardDescription>
            {loading ? "Loading…" : `${filtered.length} of ${users.length} users`}
          </CardDescription>
          <div className="flex flex-col sm:flex-row gap-3 pt-3">
            <Input
              placeholder="Search by name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sm:max-w-xs"
            />
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="admin">Admins</SelectItem>
                <SelectItem value="worker">Workers</SelectItem>
                <SelectItem value="citizen">Citizens</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground text-sm">No users match the filters.</p>
          ) : (
            <div className="divide-y">
              {filtered.map((u) => (
                <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{u.name || "—"}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {u.email}{u.zone ? ` · ${u.zone}` : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {u.roles.length === 0 ? (
                      <Badge variant="outline">No roles</Badge>
                    ) : (
                      u.roles.map((r) => (
                        <Badge
                          key={r}
                          variant={ROLE_VARIANTS[r as Role] ?? "outline"}
                          className="gap-1 pr-1"
                        >
                          {r}
                          <button
                            type="button"
                            disabled={busy === u.id}
                            onClick={() => handleRevoke(u, r as Role)}
                            aria-label={`Remove ${r} role`}
                            className="ml-0.5 rounded-sm p-0.5 hover:bg-background/40 disabled:opacity-50"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))
                    )}
                    <Select
                      value=""
                      onValueChange={(v) => handleGrant(u, v as Role)}
                      disabled={busy === u.id}
                    >
                      <SelectTrigger className="w-36 h-8 text-xs">
                        <SelectValue placeholder="+ Add role" />
                      </SelectTrigger>
                      <SelectContent>
                        {(["citizen", "worker", "admin"] as Role[])
                          .filter((r) => !u.roles.includes(r))
                          .map((r) => (
                            <SelectItem key={r} value={r}>{r}</SelectItem>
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
    </AppShell>
  );
}