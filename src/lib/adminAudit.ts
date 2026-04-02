import { supabase } from "@/integrations/supabase/client";

export async function logAdminAction(
  adminProfileId: string,
  action: string,
  targetType: string,
  targetId?: string,
  details?: Record<string, unknown>
) {
  try {
    await supabase.from("admin_audit_log").insert({
      admin_id: adminProfileId,
      action,
      target_type: targetType,
      target_id: targetId ?? null,
      details: details ?? null,
    });
  } catch {
    // Never let audit logging break the main action
  }
}
