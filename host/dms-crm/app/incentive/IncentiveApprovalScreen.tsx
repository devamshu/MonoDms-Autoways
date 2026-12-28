import { useCallback, useMemo, useState } from "react";
import { YStack } from "tamagui";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { ScreenScrollView } from "../../../../components/workspace/screen-scroll-view";
import { ViewFilter } from "../../components/custom/filter/viewFilter";
import { TableMain } from "../../components/custom/table/main";
import type { Column } from "../../components/custom/table/types";
import { useCrmPermissions } from "../features/crm/permissions";
import { usePagedList } from "../features/crm/usePagedList";
import { formatNpr } from "../utils/format/format";
import {
  ClaimDetail,
  ClaimStatusBadge,
  claimSales,
  claimType,
  type IncentiveClaim,
} from "./claims";
import {
  linkColumn,
  snColumn,
  textColumn,
} from "../../components/custom/columns/crm.columns";
import { NoAccess } from "../../components/custom/crm/noAccess";
import { formatDay } from "../utils/format/date";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "paid", label: "Paid" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

export function IncentiveApprovalScreen() {
  const { can } = useCrmPermissions();
  const { open } = useSlideOpen();
  const [status, setStatus] = useState("pending");
  const params = { status: status === "all" ? undefined : status };
  const { rows, count, loading, fetchData, tableRef, refresh } =
    usePagedList<IncentiveClaim>("/crm/incentive-claim/", params);

  const openClaim = useCallback(
    (claim: IncentiveClaim) =>
      open(
        <ClaimDetail claim={claim} review onChanged={refresh} />,
        "Incentive Claim",
      ),
    [open, refresh],
  );

  const columns = useMemo<Column[]>(
    () => [
      snColumn,
      linkColumn("claim_number", "Claim #", 130, openClaim),
      textColumn("sales_person_name", "Sales Person", 140),
      textColumn(
        "total_incentive",
        "Amount",
        130,
        (value) => formatNpr(value),
        "total_incentive",
      ),
      {
        id: "status",
        label: "Status",
        accessor: "status",
        width: 140,
        sortable: true,
        render: (value: IncentiveClaim["status"]) => (
          <ClaimStatusBadge status={value} />
        ),
      },
      textColumn("type", "Claim Type", 100, (_, row) => claimType(row)),
      textColumn("entries", "Sales", 180, (_, row) => claimSales(row)),
      textColumn("created_at", "Submitted On", 120, formatDay, "created_at"),
      textColumn(
        "decided_by",
        "Approved/Rejected By",
        170,
        (_, row) =>
          (row.status === "rejected"
            ? row.rejected_by_name
            : row.approved_by_name) || "—",
      ),
      textColumn("paid_by_name", "Paid By", 130),
    ],
    [openClaim],
  );

  if (
    !can("incentiveclaim", "can_approve_incentiveclaim") &&
    !can("incentiveclaim", "can_mark_incentiveclaim_paid")
  ) {
    return <NoAccess />;
  }

  return (
    <YStack flex={1} backgroundColor="$background">
      <ViewFilter
        groups={[
          {
            id: "view",
            label: "Status",
            options: TABS,
            value: status,
            defaultValue: "pending",
            onChange: setStatus,
          },
        ]}
      />
      <ScreenScrollView onRefresh={refresh}>
        <TableMain
          key={status}
          ref={tableRef}
          columns={columns}
          data={rows}
          totalItems={count}
          onFetchData={fetchData}
          searchPlaceholder="Search customer, inquiry no..."
          itemsPerPage={10}
          itemsPerPageOptions={[10, 25, 50]}
          emptyMessage="No incentive claims found"
          isLoading={loading}
          defaultVisibleColumns={[
            "sn",
            "claim_number",
            "sales_person_name",
            "total_incentive",
            "status",
          ]}
          showCard
        />
      </ScreenScrollView>
    </YStack>
  );
}
