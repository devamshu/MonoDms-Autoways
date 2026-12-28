import { useMemo } from "react";
import { useAppSelector } from "../../../../../app/features/hooks";

/**
 * Permission checks from `/users/auth/me/`, whose `permissions` map groups
 * Django codenames (`<action>_<model>`) by model.
 *
 * Fails open when the profile carries no permission map: the server enforces
 * every rule, so hiding everything would only strand the user.
 */
const CRUD = ["view", "add", "change", "delete"];

export function useCrmPermissions() {
  const profile = useAppSelector((state) => state.crmProfile.profile);

  return useMemo(() => {
    const isAdmin = !!(
      profile?.is_superuser || profile?.authorities?.includes("SUPERUSER")
    );
    const permissions = profile?.permissions as
      Record<string, string[]> | undefined;
    const codenames = new Set(Object.values(permissions ?? {}).flat());

    const has = (codename: string) =>
      isAdmin || !permissions || codenames.has(codename);

    /**
     * `action` is a CRUD verb or a custom codename, e.g.
     * can("booking", "can_approve_booking"). As on the web, every action
     * also needs view on the model.
     */
    const can = (model: string, action: string) =>
      has(`view_${model}`) &&
      has(CRUD.includes(action) ? `${action}_${model}` : action);

    const isUpperManagement =
      isAdmin || !!profile?.employee?.is_upper_management;

    // Dashboard permissions have no `view_` codename, so `can` does not apply.
    // As on the server, the Admin role sees every dashboard.
    const canViewDashboard =
      has("can_view_crm_dashboard") || profile?.role === "admin";

    return { isAdmin, isUpperManagement, canViewDashboard, can };
  }, [profile]);
}

export type CrmPermissions = ReturnType<typeof useCrmPermissions>;
