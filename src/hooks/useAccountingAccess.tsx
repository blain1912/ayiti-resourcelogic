import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolvePayrollAccess, type PayrollAccess } from "@/lib/accountingAccess";

export interface AccountingAccess extends PayrollAccess {
  organizationId: string | null;
  profileId: string | null;
}

/** Droits de l'utilisateur connecté sur la paie et la Comptabilité de son institution. */
export const useAccountingAccess = () =>
  useQuery({
    queryKey: ["accounting-access"],
    queryFn: async (): Promise<AccountingAccess | null> => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) return null;

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, organization_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (!profile?.organization_id) {
        return { ...resolvePayrollAccess({ moduleEnabled: false, roles: [] }), organizationId: null, profileId: profile?.id ?? null };
      }

      const [settings, roles, staff] = await Promise.all([
        supabase.from("accounting_module_settings").select("enabled").eq("organization_id", profile.organization_id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id).eq("organization_id", profile.organization_id),
        supabase
          .from("accounting_staff")
          .select("is_active, can_register_cheques, can_deliver_cheques")
          .eq("organization_id", profile.organization_id)
          .eq("profile_id", profile.id)
          .maybeSingle(),
      ]);
      if (settings.error) throw settings.error;
      if (roles.error) throw roles.error;
      if (staff.error) throw staff.error;

      return {
        ...resolvePayrollAccess({
          moduleEnabled: !!settings.data?.enabled,
          roles: (roles.data || []).map((r) => r.role as string),
          staff: staff.data,
        }),
        organizationId: profile.organization_id,
        profileId: profile.id,
      };
    },
  });
