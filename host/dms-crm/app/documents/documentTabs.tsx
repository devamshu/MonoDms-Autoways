import { useMemo } from "react";
import { Badge, getBadgeVariant } from "../../components/custom/badge";
import { ScreenScrollView } from "../../../../components/workspace/screen-scroll-view";
import { TableMain } from "../../components/custom/table/main";
import type { Column } from "../../components/custom/table/types";
import { usePagedList } from "../features/crm/usePagedList";
import { formatNpr } from "../utils/format/format";
import {
  snColumn,
  textColumn,
} from "../../components/custom/columns/crm.columns";
import { DownloadIcon, pdfName } from "../../components/custom/crm/downloadPdf";
import { useFilters } from "../../components/custom/filter/filterContext";
import { formatDay, validDay } from "../utils/format/date";

const downloadColumn = (render: (row: any) => React.ReactNode): Column => ({
  id: "download",
  label: "PDF",
  accessor: "id",
  width: 50,
  align: "center",
  sortable: false,
  render: (_value: unknown, row: any) => render(row),
});

function DocumentList({
  url,
  params,
  columns,
  visible,
  searchPlaceholder,
  emptyMessage,
}: {
  url: string;
  params: Record<string, unknown>;
  columns: Column[];
  visible: string[];
  searchPlaceholder: string;
  emptyMessage: string;
}) {
  const { rows, count, loading, fetchData, tableRef, refresh } = usePagedList(
    url,
    params,
  );

  return (
    <ScreenScrollView onRefresh={refresh}>
      <TableMain
        // Remount on filter change so the list restarts at page 1.
        key={JSON.stringify(params)}
        ref={tableRef}
        columns={columns}
        data={rows}
        totalItems={count}
        onFetchData={fetchData}
        searchPlaceholder={searchPlaceholder}
        itemsPerPage={10}
        itemsPerPageOptions={[10, 20, 50]}
        emptyMessage={emptyMessage}
        isLoading={loading}
        defaultVisibleColumns={visible}
        showCard
      />
    </ScreenScrollView>
  );
}

export function BookingSheetTab() {
  const { activeFilters } = useFilters();

  const columns = useMemo(
    () => [
      snColumn,
      downloadColumn((row) => (
        <DownloadIcon
          path={`/crm/inquiry/${row.id}/download-booking-sheet-pdf/`}
          filename={pdfName("booking_sheet", row.booking_sheet_no || row.id)}
        />
      )),
      textColumn("booking_sheet_no", "Booking Sheet No.", 150),
      textColumn("name", "Customer", 140),
      textColumn("inq_no", "Inquiry No.", 130),
      textColumn("contact_person", "Contact Person", 140),
      textColumn("dealer", "Branch", 130, (value) => value?.name || "—"),
      textColumn(
        "assigned_to",
        "Executive",
        140,
        (value) => value?.full_name || "—",
      ),
      textColumn(
        "deal_vehicle_details",
        "Vehicle",
        140,
        (value) => value?.name || "—",
      ),
      textColumn("deal_amount", "Deal Amount", 130, (value) =>
        formatNpr(value),
      ),
      textColumn("booking_approved_at", "Approved At", 120, formatDay),
      textColumn("booking_approved_by_name", "Approved By", 140),
    ],
    [],
  );

  return (
    <DocumentList
      url="/crm/inquiry/"
      params={{
        ...activeFilters,
        is_booked: "true",
      }}
      columns={columns}
      visible={["sn", "download", "booking_sheet_no", "name", "inq_no"]}
      searchPlaceholder="Search customer, inquiry no..."
      emptyMessage="No approved bookings found"
    />
  );
}

export function QuotationTab() {
  const { activeFilters } = useFilters();
  const to = validDay(activeFilters.created_at__lte ?? "");

  const columns = useMemo<Column[]>(
    () => [
      snColumn,
      downloadColumn((row) => (
        <DownloadIcon
          path={`/crm/quotations/${row.id}/download-quotation-pdf/`}
          filename={pdfName("quotation", row.quotation_no || row.id)}
          disabled={
            !row.inquiry ||
            row.status === "pending" ||
            row.status === "rejected"
          }
        />
      )),
      textColumn("quotation_no", "Quotation No.", 160),
      textColumn("customer_name", "Customer", 140),
      {
        id: "status",
        label: "Approval Status",
        accessor: "status",
        width: 140,
        sortable: false,
        render: (value: string | null) =>
          value ? (
            <Badge
              label={value.charAt(0).toUpperCase() + value.slice(1)}
              variant={getBadgeVariant(value)}
            />
          ) : (
            "—"
          ),
      },
      textColumn("inquiry_no", "Inquiry No.", 130),
      textColumn("contact_person", "Contact Person", 140),
      textColumn("dealer_name", "Branch", 130),
      textColumn("executive_name", "Executive", 140),
      textColumn("created_at", "Date", 120, formatDay, "created_at"),
      textColumn("approved_by_name", "Approved By", 140),
      textColumn("rejection_reason", "Rejection Reason", 180),
    ],
    [],
  );

  return (
    <DocumentList
      url="/crm/quotations/"
      params={{
        ...activeFilters,
        created_at__gte: validDay(activeFilters.created_at__gte ?? ""),
        // The server compares datetimes, so include the whole end day.
        created_at__lte: to ? `${to}T23:59:59` : undefined,
      }}
      columns={columns}
      visible={["sn", "download", "quotation_no", "customer_name", "status"]}
      searchPlaceholder="Search quotation no., customer..."
      emptyMessage="No quotations found"
    />
  );
}

export function DeliverySheetTab() {
  const { activeFilters } = useFilters();

  const columns = useMemo(
    () => [
      snColumn,
      downloadColumn((row) => (
        <DownloadIcon
          path={`/crm/sales/${row.id}/download-delivery-sheet-pdf/`}
          filename={pdfName("delivery_sheet", row.delivery_sheet_no || row.id)}
        />
      )),
      textColumn("delivery_sheet_no", "Delivery Sheet No.", 160),
      textColumn("customer_name", "Customer", 140),
      textColumn("inquiry_no", "Inquiry No.", 130),
      textColumn("contact_person", "Contact Person", 140),
      textColumn("sales_person_name", "Sales Person", 140),
      textColumn("dealer_name", "Branch", 130),
      textColumn("sales_date", "Sale Date", 120, formatDay, "sales_date"),
      textColumn("total_sold_price", "Sold Price", 130, (value) =>
        formatNpr(value),
      ),
    ],
    [],
  );

  return (
    <DocumentList
      url="/crm/sales/"
      params={{
        ...activeFilters,
        sales_date__gte: validDay(activeFilters.sales_date__gte ?? ""),
        sales_date__lte: validDay(activeFilters.sales_date__lte ?? ""),
      }}
      columns={columns}
      visible={[
        "sn",
        "download",
        "delivery_sheet_no",
        "customer_name",
        "sales_date",
      ]}
      searchPlaceholder="Search customer, sales person..."
      emptyMessage="No delivery sheets found"
    />
  );
}
