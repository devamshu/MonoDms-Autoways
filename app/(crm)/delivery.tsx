import { useCallback, useMemo, useState } from "react";
import { Text, YStack } from "tamagui";
import { useSlideOpen } from "@/components/auth/slideOpen";
import { ScreenScrollView } from "@/components/workspace/screen-scroll-view";
import { formatShortDay } from "@/host/dms-crm/app/utils/format/date";
import { useLoad } from "@/host/dms-crm/app/features/crm/useLoad";
import {
  DeliveryDetail,
  deliveryBadge,
} from "@/host/dms-crm/app/delivery/DeliveryDetail";
import { crmApi } from "@/host/dms-crm/app/features/crm/api";
import { useCrmPermissions } from "@/host/dms-crm/app/features/crm/permissions";
import { usePagedList } from "@/host/dms-crm/app/features/crm/usePagedList";
import { formatNpr } from "@/host/dms-crm/app/utils/format/format";
import { Badge } from "@/host/dms-crm/components/custom/badge";
import { PanelBody } from "@/host/dms-crm/components/custom/crm/panel";
import { ViewFilter } from "@/host/dms-crm/components/custom/filter/viewFilter";
import { TableMain } from "@/host/dms-crm/components/custom/table/main";
import type { Column } from "@/host/dms-crm/components/custom/table/types";
import { snColumn } from "@/host/dms-crm/components/custom/columns/crm.columns";

const TABS = [
  { key: "all", label: "All", count: "all_orders" },
  {
    key: "partial",
    label: "Partially delivered",
    count: "partially_delivered_orders",
  },
  {
    key: "delivered",
    label: "Delivered · invoiced",
    count: "delivered_orders",
  },
  { key: "cancelled", label: "Cancelled", count: "cancelled_orders" },
];

const keyExtractor = (item: any) => String(item.id);

const cell = (value: unknown) => (
  <Text numberOfLines={1} color="$color">
    {value ? String(value) : "—"}
  </Text>
);

export default function DeliveryScreen() {
  const { open } = useSlideOpen();
  const { can } = useCrmPermissions();
  const [tab, setTab] = useState("all");
  const { rows, count, loading, fetchData, tableRef, refresh } = usePagedList(
    "/crm/sales/",
    tab === "all" ? {} : { delivery_status: tab },
  );
  // Tab counts; a failure only leaves the tabs unnumbered.
  const stats = useLoad(
    () => crmApi.get<Record<string, number>>("/crm/sales/stats/"),
    "stats",
  );
  const reloadStats = stats.reload;

  const reloadAll = useCallback(() => {
    refresh();
    reloadStats();
  }, [refresh, reloadStats]);

  const openDetail = useCallback(
    (row: any) =>
      open(
        <PanelBody>
          <DeliveryDetail
            id={row.id}
            inquiryStatus={row.inquiry_status}
            onChanged={reloadAll}
          />
        </PanelBody>,
        row.customer_name || "Delivery",
      ),
    [open, reloadAll],
  );

  const columns = useMemo<Column[]>(
    () => [
      snColumn,
      {
        id: "customer_name",
        label: "Customer",
        accessor: "customer_name",
        width: 150,
        render: (value, row) => (
          <Text
            color="$primary"
            fontWeight="500"
            numberOfLines={1}
            onPress={() => openDetail(row)}
          >
            {value || "N/A"}
          </Text>
        ),
      },
      {
        id: "progress",
        label: "Delivery",
        accessor: "delivery_status",
        width: 190,
        render: (value, row) => {
          const badge = deliveryBadge(
            value,
            row.is_stuck,
            row.delivered_count,
            row.total_ordered_count,
          );
          return (
            <Badge label={badge.label} size="sm" variant={badge.variant} />
          );
        },
      },
      {
        id: "vehicle_summary",
        label: "Vehicles",
        accessor: "vehicle_summary",
        width: 180,
        render: cell,
      },
      {
        id: "total_sold_price",
        label: "Sold Price",
        accessor: "total_sold_price",
        width: 130,
        // A cancelled sale's total nets out to zero or below; it isn't a price.
        render: (value, row) =>
          cell(row.delivery_status === "cancelled" ? null : formatNpr(value)),
      },
      {
        id: "sales_person_name",
        label: "Sales Person",
        accessor: "sales_person_name",
        width: 130,
        render: cell,
      },
      {
        id: "dealer_name",
        label: "Branch",
        accessor: "dealer_name",
        width: 130,
        render: cell,
      },
      {
        id: "inquiry_no",
        label: "Inquiry No.",
        accessor: "inquiry_no",
        width: 130,
        render: cell,
      },
      {
        id: "last_delivery_at",
        label: "Delivery Date",
        accessor: "last_delivery_at",
        width: 130,
        render: (value) => cell(formatShortDay(value)),
      },
    ],
    [openDetail],
  );

  if (!can("sales", "view")) {
    return (
      <YStack flex={1} alignItems="center" justifyContent="center">
        <Text color="$secondaryText">
          You do not have permission to view deliveries.
        </Text>
      </YStack>
    );
  }

  return (
    <YStack flex={1} backgroundColor="$background">
      <ViewFilter
        groups={[
          {
            id: "view",
            label: "Status",
            options: TABS.map((t) => ({
              key: t.key,
              label: stats.data
                ? `${t.label} (${stats.data[t.count] ?? 0})`
                : t.label,
            })),
            value: tab,
            defaultValue: "all",
            onChange: setTab,
          },
        ]}
      />
      <ScreenScrollView onRefresh={reloadAll}>
        {/* Remount per tab so the page number resets with the filter. */}
        <TableMain
          key={tab}
          ref={tableRef}
          columns={columns}
          data={rows}
          totalItems={count}
          onFetchData={fetchData}
          enableSorting={false}
          searchPlaceholder="Search deliveries..."
          keyExtractor={keyExtractor}
          onRowPress={openDetail}
          emptyMessage="No deliveries found"
          isLoading={loading}
          defaultVisibleColumns={[
            "sn",
            "customer_name",
            "progress",
            "vehicle_summary",
            "total_sold_price",
            "last_delivery_at",
          ]}
          showCard
        />
      </ScreenScrollView>
    </YStack>
  );
}
