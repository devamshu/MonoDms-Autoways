import { CCDFollowupScreen } from "@/host/dms-crm/app/ccd/ccd-followup";
import { useCrmPermissions } from "@/host/dms-crm/app/features/crm/permissions";
import { NoAccess } from "@/host/dms-crm/components/custom/crm/noAccess";

export default function FollowupScreen() {
  const { can } = useCrmPermissions();
  if (!can("followup", "view")) return <NoAccess />;
  return <CCDFollowupScreen />;
}
