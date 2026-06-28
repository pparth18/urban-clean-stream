import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RoleEnum = z.enum(["worker", "admin", "citizen"]);

const CreateInput = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(100),
  role: RoleEnum.default("worker"),
  zone: z.string().trim().max(100).optional().nullable(),
  crew_id: z.string().uuid().optional().nullable(),
});

async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error || !data) {
    throw new Error("Forbidden: admin role required");
  }
}

export const createWorkerAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Create the auth user (auto-confirmed for staff accounts)
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name },
    });
    if (createErr || !created.user) {
      return { ok: false as const, error: createErr?.message ?? "Failed to create user" };
    }

    const newId = created.user.id;

    // Profile is auto-created by handle_new_user trigger as 'citizen'.
    // Update profile with name/zone and set role.
    await supabaseAdmin
      .from("profiles")
      .update({ name: data.name, zone: data.zone ?? null, role: data.role })
      .eq("id", newId);

    // Replace default role with requested role
    await supabaseAdmin.from("user_roles").delete().eq("user_id", newId);
    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: newId, role: data.role });
    if (roleErr) {
      return { ok: false as const, error: `Role assignment failed: ${roleErr.message}` };
    }

    // Optionally assign to a crew
    if (data.crew_id && data.role === "worker") {
      const { error: cmErr } = await supabaseAdmin
        .from("crew_members")
        .insert({ user_id: newId, crew_id: data.crew_id });
      if (cmErr) {
        return { ok: true as const, userId: newId, warning: `User created but crew assignment failed: ${cmErr.message}` };
      }
    }

    return { ok: true as const, userId: newId };
  });

const AssignInput = z.object({
  user_id: z.string().uuid(),
  crew_id: z.string().uuid(),
});

export const assignWorkerToCrew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AssignInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Remove existing memberships for this user, then insert new one
    await supabaseAdmin.from("crew_members").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin
      .from("crew_members")
      .insert({ user_id: data.user_id, crew_id: data.crew_id });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

const RemoveInput = z.object({ user_id: z.string().uuid(), crew_id: z.string().uuid() });

export const removeWorkerFromCrew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RemoveInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("crew_members")
      .delete()
      .eq("user_id", data.user_id)
      .eq("crew_id", data.crew_id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

const CreateCrewInput = z.object({
  name: z.string().trim().min(1).max(100),
  zone: z.string().trim().max(100).optional().nullable(),
});

export const createCrew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateCrewInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("crews")
      .insert({ name: data.name, zone: data.zone ?? null, active: true })
      .select("id")
      .single();
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, crewId: row.id };
  });

const RoleMutationInput = z.object({
  user_id: z.string().uuid(),
  role: RoleEnum,
});

/** Grant a role to a user. Idempotent — existing roles are preserved. */
export const grantUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RoleMutationInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Check if already present
    const { data: existing } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", data.user_id)
      .eq("role", data.role)
      .maybeSingle();
    if (existing) return { ok: true as const, alreadyAssigned: true };

    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.user_id, role: data.role });
    if (error) return { ok: false as const, error: error.message };

    // Mirror the highest-priority role onto profiles for UI hints
    await supabaseAdmin.from("profiles").update({ role: data.role }).eq("id", data.user_id);
    return { ok: true as const };
  });

/**
 * Remove a single role from a user.
 * Safety rules to preserve access:
 *  - Refuses to remove the last admin in the system.
 *  - Refuses to remove a role if it would leave the user with zero roles.
 */
export const revokeUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RoleMutationInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Load the user's current roles
    const { data: roles, error: rolesErr } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user_id);
    if (rolesErr) return { ok: false as const, error: rolesErr.message };

    const has = (roles ?? []).some((r) => r.role === data.role);
    if (!has) return { ok: true as const, notAssigned: true };

    if ((roles ?? []).length <= 1) {
      return {
        ok: false as const,
        error: "Cannot remove the user's only role. Assign another role first.",
      };
    }

    if (data.role === "admin") {
      const { count, error: countErr } = await supabaseAdmin
        .from("user_roles")
        .select("user_id", { count: "exact", head: true })
        .eq("role", "admin");
      if (countErr) return { ok: false as const, error: countErr.message };
      if ((count ?? 0) <= 1) {
        return { ok: false as const, error: "Cannot remove the last admin." };
      }
    }

    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.user_id)
      .eq("role", data.role);
    if (error) return { ok: false as const, error: error.message };

    // Update profile.role to a remaining role (admin > worker > citizen priority)
    const remaining = (roles ?? []).filter((r) => r.role !== data.role).map((r) => r.role);
    const priority = ["admin", "worker", "citizen"] as const;
    const next = priority.find((p) => remaining.includes(p)) ?? "citizen";
    await supabaseAdmin.from("profiles").update({ role: next }).eq("id", data.user_id);

    return { ok: true as const };
  });

/** List all users with their profiles + roles, for admin UI. */
export const listUsersWithRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: profiles, error: pErr }, { data: roleRows, error: rErr }] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id,name,email,zone,created_at")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("user_roles").select("user_id,role"),
    ]);
    if (pErr) return { ok: false as const, error: pErr.message };
    if (rErr) return { ok: false as const, error: rErr.message };

    const roleMap = new Map<string, string[]>();
    (roleRows ?? []).forEach((r: any) => {
      const list = roleMap.get(r.user_id) ?? [];
      list.push(r.role);
      roleMap.set(r.user_id, list);
    });

    const users = (profiles ?? []).map((p: any) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      zone: p.zone,
      created_at: p.created_at,
      roles: roleMap.get(p.id) ?? [],
    }));

    return { ok: true as const, users };
  });