import { useCallback, useMemo, useState } from "react";
import { Text, YStack } from "tamagui";
import { useSlideOpen } from "@/components/auth/slideOpen";
import { ScreenScrollView } from "@/components/workspace/screen-scroll-view";
import {
  BookingDetail,
  bookingStatusLabel,
  type BookingRow,
} from "@/host/dms-crm/app/booking/BookingDetail";
import { formatShortDay } from "@/host/dms-crm/app/utils/format/date";
import { useCrmPermissions } from "@/host/dms-crm/app/features/crm/permissions";
import { usePagedList } from "@/host/dms-crm/app/features/crm/usePagedList";
import { formatNpr } from "@/host/dms-crm/app/utils/format/format";
import { Badge, getBadgeVariant } from "@/host/dms-crm/components/custom/badge";
import { PanelBody } from "@/host/dms-crm/components/custom/crm/panel";
import { ViewFilter } from "@/host/dms-crm/components/custom/filter/viewFilter";
import { TableMain } from "@/host/dms-crm/components/custom/table/main";
import type { Column } from "@/host/dms-crm/components/custom/table/types";
import { snColumn } from "@/host/dms-crm/components/custom/columns/crm.columns";

const TABS = [
  { key: "all", label: "All" },
  { key: "approved", label: "Approved" },
  { key: "pending", label: "Pending" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
];

const keyExtractor = (item: BookingRow) => String(item.id);

const cell = (value: unknown) => (
  <Text numberOfLines={1} color="$color">
    {value ? String(value) : "—"}
  </Text>
);

export default function BookingScreen() {
  const { open } = useSlideOpen();
  const { can } = useCrmPermissions();
  const [tab, setTab] = useState("all");
  // "All" sends no status: the server then returns one row per inquiry.
  const { rows, count, loading, fetchData, tableRef, refresh } =
    usePagedList<BookingRow>(
      "/crm/booking/",
      tab === "all" ? {} : { status: tab },
    );

  const openDetail = useCallback(
    (row: BookingRow) =>
      open(
        <PanelBody>
          <BookingDetail id={row.id} row={row} onChanged={refresh} />
        </PanelBody>,
        row.inquiry_name || "Booking",
      ),
    [open, refresh],
  );

  const columns = useMemo<Column[]>(
    () => [
      snColumn,
      {
        id: "inquiry_name",
        label: "Customer",
        accessor: "inquiry_name",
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
        id: "status",
        label: "Status",
        accessor: "status",
        width: 150,
        render: (value) => (
          <Badge
            label={bookingStatusLabel(value)}
            size="sm"
            variant={getBadgeVariant(value)}
          />
        ),
      },
      {
        id: "vehicle",
        label: "Vehicle",
        accessor: "vehicle",
        width: 170,
        render: (value) =>
          cell(
            [value?.vehicle_name, value?.variant_name]
              .filter(Boolean)
              .join(" "),
          ),
      },
      {
        id: "deal_amount",
        label: "Deal Amount",
        accessor: "deal_amount",
        width: 130,
        render: (value) => cell(formatNpr(value)),
      },
      {
        id: "booking_amount",
        label: "Booking Amount",
        accessor: "booking_amount",
        width: 140,
        render: (value) => cell(formatNpr(value)),
      },
      {
        id: "inquiry_no",
        label: "Inquiry No.",
        accessor: "inquiry_no",
        width: 130,
        render: cell,
      },
      {
        id: "executive_name",
        label: "Executive",
        accessor: "executive_name",
        width: 130,
        render: cell,
      },
      {
        id: "dealer_name",
        label: "Dealer",
        accessor: "dealer_name",
        width: 130,
        render: cell,
      },
      {
        id: "created_at",
        label: "Booked On",
        accessor: "created_at",
        width: 120,
        render: (value) => cell(formatShortDay(value)),
      },
    ],
    [openDetail],
  );

  if (!can("booking", "view")) {
    return (
      <YStack flex={1} alignItems="center" justifyContent="center">
        <Text color="$secondaryText">
          You do not have permission to view bookings.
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
            options: TABS,
            value: tab,
            defaultValue: "all",
            onChange: setTab,
          },
        ]}
      />
      <ScreenScrollView onRefresh={refresh}>
        {/* Remount per tab so the page number resets with the filter. */}
        <TableMain
          key={tab}
          ref={tableRef}
          columns={columns}
          data={rows}
          totalItems={count}
          onFetchData={fetchData}
          enableSorting={false}
          searchPlaceholder="Search bookings..."
          keyExtractor={keyExtractor}
          onRowPress={openDetail}
          emptyMessage="No bookings found"
          isLoading={loading}
          defaultVisibleColumns={[
            "sn",
            "inquiry_name",
            "status",
            "vehicle",
            "deal_amount",
            "booking_amount",
          ]}
          showCard
        />
      </ScreenScrollView>
    </YStack>
  );
}
