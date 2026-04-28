import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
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
    const { data: row, error } = await supabaseAdmin
      .from("crews")
      .insert({ name: data.name, zone: data.zone ?? null, active: true })
      .select("id")
      .single();
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, crewId: row.id };
  });