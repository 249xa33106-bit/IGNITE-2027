import { NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "./supabase/server";
import type { AdminUser } from "./types";

/**
 * Verify that the incoming request is from an authenticated, active administrator.
 * Returns the AdminUser record or null.
 */
export async function getAuthenticatedAdmin(): Promise<AdminUser | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    const adminClient = createSupabaseAdminClient();
    const { data: adminRecord } = await adminClient
      .from("admins")
      .select("id, email, full_name, role, is_active")
      .eq("id", user.id)
      .eq("is_active", true)
      .single();

    if (!adminRecord) return null;
    return adminRecord as AdminUser;
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<
  { admin: AdminUser; errorResponse: null } | { admin: null; errorResponse: NextResponse }
> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: "Unauthorized. Administrator access required." },
        { status: 401 }
      ),
    };
  }
  return { admin, errorResponse: null };
}

export async function logAdminAction(params: {
  admin: AdminUser;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const adminClient = createSupabaseAdminClient();
    await adminClient.from("audit_logs").insert({
      admin_id: params.admin.id,
      admin_email: params.admin.email,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      metadata: params.metadata ?? {},
    });
  } catch (err) {
    console.error("[audit_logs] Failed to record admin action:", err);
  }
}
