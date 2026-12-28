import type { CrmPermissions } from "../features/crm/permissions";
import { formatNpr } from "../utils/format/format";

export type ApprovalState = "pending" | "approved" | "rejected" | "all";

export type QueueKey =
  | "quotations"
  | "bookings"
  | "discount"
  | "booking-cancellation"
  | "sales-assignment"
  | "sale-cancellation"
  | "closure"
  | "lost"
  | "kind-change"
  | "deal-status";

export interface QueueField {
  label: string;
  value: (item: any) => string;
  /** Column width; a field without one is shown in the detail panel only. */
  width?: number;
}

export interface Queue {
  key: QueueKey;
  label: string;
  /** Who sees the queue; mirrors the tabs of web CRM/ApprovalRequest. */
  allowed: (perms: CrmPermissions) => boolean;
  url: string;
  /** The backend ignores `search` (and may not paginate), so both happen here. */
  clientSide?: boolean;
  params: (state: ApprovalState) => Record<string, string>;
  inquiryId: (item: any) => number;
  inquiryNo: (item: any) => string;
  customer: (item: any) => string;
  status: (item: any, state: ApprovalState) => string;
  fields: QueueField[];
  /** Absent for discount, which is decided on the Discount detail screen. */
  decision?: {
    approveUrl: (item: any) => string;
    rejectUrl: (item: any) => string;
    /** Body key of the rejection text; absent when the backend takes none. */
    reasonKey?: "reason" | "rejection_reason" | "note";
    reasonRequired?: boolean;
    /** What approving does, shown in the confirmation. */
    approveNote: string;
  };
}

export const text = (value: unknown): string =>
  value === null || value === undefined || value === "" ? "—" : String(value);

export const day = (value: unknown): string =>
  typeof value === "string" && value ? value.slice(0, 10) : "—";

export const titleCase = (value: unknown): string => {
  const raw = text(value);
  return raw === "—" ? raw : raw.charAt(0).toUpperCase() + raw.slice(1);
};

export const vehicleName = (vehicle: any): string =>
  [vehicle?.vehicle_name, vehicle?.variant_name, vehicle?.color_name]
    .filter(Boolean)
    .join(" ");

export const coverage = (inquiry: any): string =>
  [
    inquiry?.insurance_covered_by,
    inquiry?.road_tax_covered_by,
    inquiry?.route_permit_covered_by,
  ]
    .map(titleCase)
    .join(" / ");

export const quotationTotal = (quotation: any): number =>
  (quotation?.quotation_vehicles ?? []).reduce(
    (sum: number, line: any) =>
      sum +
      Math.max(
        Number(line.vehicle_price || 0) * Number(line.quantity || 1) -
          Number(line.discount || 0),
        0,
      ),
    0,
  );

const byApprovalState = (state: ApprovalState) => ({ approval_state: state });

/** Shape shared by the queues whose rows are `<X>Request` records. */
const requestRow = {
  params: byApprovalState,
  inquiryId: (item: any) => item.inquiry,
  inquiryNo: (item: any) => item.inquiry_no || `INQ-${item.inquiry}`,
  customer: (item: any) => text(item.inquiry_name),
  status: (item: any) => item.status,
};

const requestedBy: QueueField[] = [
  {
    label: "Requested By",
    value: (i) => text(i.requested_by_name),
    width: 140,
  },
  { label: "Requested On", value: (i) => day(i.created_at) },
];

const decidedBy: QueueField[] = [
  { label: "Decided By", value: (i) => text(i.decided_by_name), width: 140 },
  { label: "Decision Remarks", value: (i) => text(i.decision_remarks) },
];

/** Actions addressed by inquiry id: `/crm/inquiry/{id}/approve-<name>/`. */
const inquiryDecision = (name: string) => ({
  approveUrl: (item: any) => `/crm/inquiry/${item.inquiry}/approve-${name}/`,
  rejectUrl: (item: any) => `/crm/inquiry/${item.inquiry}/reject-${name}/`,
});

export const QUEUES: Queue[] = [
  {
    key: "quotations",
    label: "Quotations",
    allowed: (p) => p.isUpperManagement,
    url: "/crm/quotations/approval-requests/",
    ...requestRow,
    customer: (item) => text(item.customer_name),
    fields: [
      {
        label: "Quotation No.",
        value: (i) => text(i.quotation_no || `#${i.id}`),
        width: 140,
      },
      {
        label: "Vehicles",
        value: (i) =>
          text(
            (i.quotation_vehicles ?? [])
              .map(vehicleName)
              .filter(Boolean)
              .join(", "),
          ),
        width: 180,
      },
      {
        label: "Total",
        value: (i) => formatNpr(quotationTotal(i)),
        width: 130,
      },
      { label: "Signatory", value: (i) => text(i.signatory_name) },
      {
        label: "Requested Approver",
        value: (i) => text(i.requested_approver_name),
      },
      { label: "Remarks", value: (i) => text(i.remarks) },
      { label: "Approved By", value: (i) => text(i.approved_by_name) },
      { label: "Rejected By", value: (i) => text(i.rejected_by_name) },
      { label: "Rejection Reason", value: (i) => text(i.rejection_reason) },
    ],
    decision: {
      approveUrl: (i) => `/crm/quotations/${i.id}/approve/`,
      rejectUrl: (i) => `/crm/quotations/${i.id}/reject/`,
      reasonKey: "rejection_reason",
      reasonRequired: true,
      approveNote: "Are you sure you want to approve this quotation?",
    },
  },
  {
    key: "bookings",
    label: "Bookings",
    allowed: (p) => p.can("booking", "can_approve_booking"),
    url: "/crm/inquiry/booking-approval-requests/",
    params: byApprovalState,
    inquiryId: (i) => i.id,
    inquiryNo: (i) => i.inq_no || `INQ-${i.id}`,
    customer: (i) => text(i.name),
    // A row with no active booking has no status of its own; only the
    // tab being viewed says what it is.
    status: (i, state) =>
      i.booking_approval_status || (state === "all" ? "" : state),
    fields: [
      {
        label: "Deal Amount",
        value: (i) => formatNpr(i.deal_amount),
        width: 130,
      },
      {
        label: "Booking Amount",
        value: (i) => formatNpr(i.booking_amount),
        width: 140,
      },
      { label: "Insurance / Tax / Permit", value: coverage },
      { label: "Approved By", value: (i) => text(i.booking_approved_by_name) },
      { label: "Rejected By", value: (i) => text(i.booking_rejected_by_name) },
      {
        label: "Rejection Reason",
        value: (i) => text(i.booking_rejection_reason),
      },
    ],
    decision: {
      approveUrl: (i) => `/crm/inquiry/${i.id}/approve-booking/`,
      rejectUrl: (i) => `/crm/inquiry/${i.id}/reject-booking/`,
      reasonKey: "rejection_reason",
      reasonRequired: true,
      approveNote: "Are you sure you want to approve this booking?",
    },
  },
  {
    key: "discount",
    label: "Discount",
    allowed: (p) => p.can("discountrequest", "view"),
    url: "/crm/discount-request/",
    ...requestRow,
    params: (state): Record<string, string> =>
      state === "all" ? {} : { status: state },
    fields: [
      { label: "Employee", value: (i) => text(i.assigned_to_name), width: 140 },
      {
        label: "Requested Amount",
        value: (i) => formatNpr(i.requested_discount_amount),
        width: 150,
      },
      {
        label: "Given Amount",
        value: (i) =>
          i.status === "pending" ? "—" : formatNpr(i.given_discount_amount),
        width: 130,
      },
      { label: "Vehicle", value: (i) => text(i.vehicle_name) },
      { label: "Requested By", value: (i) => text(i.requested_by_name) },
      { label: "Approved By", value: (i) => text(i.approved_by_name) },
      { label: "Rejected By", value: (i) => text(i.rejected_by_name) },
      { label: "Remarks", value: (i) => text(i.remarks) },
    ],
  },
  {
    key: "booking-cancellation",
    label: "Booking Cancellation",
    allowed: (p) => p.can("booking", "can_approve_booking"),
    url: "/crm/inquiry/booking-cancellation-approval-requests/",
    ...requestRow,
    fields: [
      { label: "Reason", value: (i) => text(i.reason), width: 180 },
      {
        label: "Refund Amount",
        value: (i) => formatNpr(i.refund_amount),
        width: 130,
      },
      {
        label: "Cancellation Charge",
        value: (i) => formatNpr(i.cancellation_charge),
        width: 160,
      },
      ...requestedBy,
      ...decidedBy,
    ],
    decision: {
      ...inquiryDecision("booking-cancellation"),
      reasonKey: "reason",
      reasonRequired: true,
      approveNote:
        "Are you sure you want to approve this booking cancellation?",
    },
  },
  {
    key: "sales-assignment",
    label: "Sales",
    allowed: (p) => p.can("booking", "can_approve_booking"),
    url: "/crm/sales-assignment-request/approval-requests/",
    ...requestRow,
    fields: [
      {
        label: "Vehicle",
        value: (i) =>
          text(
            [
              i.vehicle_details?.vehicle_name,
              i.vehicle_details?.variant,
              i.vehicle_details?.color,
            ]
              .filter(Boolean)
              .join(" "),
          ),
        width: 180,
      },
      {
        label: "VIN / Chassis",
        value: (i) => text(i.vehicle_details?.chassis_number),
        width: 150,
      },
      {
        label: "Invoice Value",
        value: (i) => formatNpr(i.expected_sold_price),
        width: 130,
      },
      { label: "Sales Person", value: (i) => text(i.sales_person_name) },
      { label: "Sales Date", value: (i) => day(i.sales_date) },
      ...requestedBy,
      { label: "Approved By", value: (i) => text(i.approved_by_name) },
      { label: "Rejected By", value: (i) => text(i.rejected_by_name) },
      { label: "Rejection Reason", value: (i) => text(i.rejection_reason) },
    ],
    decision: {
      approveUrl: (i) => `/crm/sales-assignment-request/${i.id}/approve/`,
      rejectUrl: (i) => `/crm/sales-assignment-request/${i.id}/reject/`,
      reasonKey: "rejection_reason",
      reasonRequired: true,
      approveNote:
        "Approving adds this vehicle to the order invoice and reserves the VIN.",
    },
  },
  {
    key: "sale-cancellation",
    label: "Sale Cancellation",
    allowed: (p) => p.can("booking", "can_approve_booking"),
    url: "/crm/inquiry/sale-cancellation-approval-requests/",
    ...requestRow,
    fields: [
      { label: "Reason", value: (i) => text(i.reason), width: 180 },
      ...requestedBy,
      ...decidedBy,
    ],
    decision: {
      ...inquiryDecision("sale-cancellation"),
      reasonKey: "reason",
      reasonRequired: true,
      approveNote:
        "Approving releases every vehicle on this order back to stock and moves the enquiry back to Booked.",
    },
  },
  {
    key: "closure",
    label: "Closure",
    allowed: (p) => p.isUpperManagement,
    url: "/crm/inquiry/closure-approval-requests/",
    clientSide: true,
    ...requestRow,
    fields: [
      {
        label: "Close Reason",
        value: (i) => text(i.close_reason_display || i.close_reason),
        width: 130,
      },
      {
        label: "Deal Amount",
        value: (i) => formatNpr(i.deal_amount),
        width: 130,
      },
      {
        label: "Total Paid",
        value: (i) => formatNpr(i.total_payments_made),
        width: 130,
      },
      { label: "Remarks", value: (i) => text(i.remarks) },
      ...requestedBy,
      ...decidedBy,
    ],
    decision: {
      ...inquiryDecision("closure"),
      reasonKey: "reason",
      approveNote:
        "Are you sure you want to approve this request? The inquiry will be closed.",
    },
  },
  {
    key: "lost",
    label: "Lost",
    allowed: (p) => p.isUpperManagement,
    url: "/crm/inquiry/mark-lost-approval-requests/",
    ...requestRow,
    fields: [
      {
        label: "Lost Reason",
        value: (i) => text(i.lost_reason_display || i.lost_reason),
        width: 160,
      },
      { label: "Remarks", value: (i) => text(i.remarks), width: 160 },
      ...requestedBy,
      ...decidedBy,
    ],
    decision: {
      ...inquiryDecision("mark-lost"),
      reasonKey: "reason",
      reasonRequired: true,
      approveNote:
        "Are you sure you want to approve marking this inquiry as lost?",
    },
  },
  {
    key: "kind-change",
    label: "Kind Change",
    allowed: (p) => p.can("inquiry", "can_approve_inquiry_kind_change"),
    url: "/crm/inquiry/kind-change-approval-requests/",
    ...requestRow,
    fields: [
      {
        label: "Current Kind",
        value: (i) => text(i.current_kind_name),
        width: 120,
      },
      {
        label: "Requested Kind",
        value: (i) => text(i.requested_kind_name),
        width: 140,
      },
      { label: "Note", value: (i) => text(i.note), width: 160 },
      ...requestedBy,
      ...decidedBy,
    ],
    decision: {
      ...inquiryDecision("kind-change"),
      reasonKey: "note",
      reasonRequired: true,
      approveNote: "Are you sure you want to approve this kind change?",
    },
  },
  {
    key: "deal-status",
    label: "Deal Status",
    allowed: (p) => p.can("dealstatus", "approve_dealstatus"),
    url: "/crm/deal-status/approval-requests/",
    clientSide: true,
    ...requestRow,
    status: (i) =>
      i.is_approved === true
        ? "approved"
        : i.is_approved === false
          ? "rejected"
          : "pending",
    fields: [
      { label: "Status Set", value: (i) => text(i.status_name), width: 130 },
      {
        label: "Sub Status",
        value: (i) => text(i.sub_status_name),
        width: 130,
      },
      { label: "Status Date", value: (i) => day(i.status_date) },
      { label: "Remarks", value: (i) => text(i.remarks), width: 160 },
      {
        label: "Created By",
        value: (i) => text(i.created_by_name),
        width: 140,
      },
      { label: "Created At", value: (i) => day(i.created_at) },
      { label: "Decided By", value: (i) => text(i.approved_by_name) },
    ],
    decision: {
      approveUrl: (i) => `/crm/deal-status/${i.id}/approve/`,
      rejectUrl: (i) => `/crm/deal-status/${i.id}/reject/`,
      approveNote: "Are you sure you want to approve this deal status?",
    },
  },
];
