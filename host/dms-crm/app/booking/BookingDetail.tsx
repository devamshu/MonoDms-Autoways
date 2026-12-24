import { useState, type ReactNode } from "react";
import { Linking, TouchableOpacity } from "react-native";
import { Text, XStack, YStack, useTheme } from "tamagui";
import {
  ArrowLeftRight,
  Ban,
  Calculator,
  Car,
  Eye,
  FileText,
  List,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Tag,
  Undo2,
  User,
  Wallet,
} from "lucide-react-native";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { downloadAndShareFile } from "../../../../app/utils/downloadFile";
import { Badge, getBadgeVariant } from "../../components/custom/badge";
import { ActionSections } from "../../components/custom/crm/actionMenu";
import { PanelBody, ReasonForm } from "../../components/custom/crm/panel";
import { GenericModal } from "../../components/custom/model/genericModal";
import { toast } from "../../components/custom/toast";
import {
  Chip,
  HeroCard,
  InfoCard,
  TotalRow,
} from "../../components/custom/crm/detail";
import { crmApi, errorText } from "../features/crm/api";
import { useCrmPermissions } from "../features/crm/permissions";
import { formatNpr } from "../utils/format/format";
import { useInquiryScreens } from "./inquiryScreens";
import { LinkText } from "../../components/custom/crm/fields";
import { formatShortDay } from "../utils/format/date";
import { pdfName } from "../../components/custom/crm/downloadPdf";
import { LoadState, useLoad } from "../features/crm/useLoad";

/** A `GET /crm/booking/` row; the detail read lacks the pipeline fields. */
export interface BookingRow {
  id: number;
  inquiry: number;
  inquiry_no: string | null;
  inquiry_name: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled" | null;
  inquiry_status: string | null;
  sales_id: number | null;
  is_actionable: boolean;
  pending_booking_cancellation: { status: "pending" | "rejected" } | null;
  [key: string]: any;
}

export const bookingStatusLabel = (status?: string | null): string =>
  status
    ? status === "pending"
      ? "Pending Approval"
      : status[0].toUpperCase() + status.slice(1)
    : "No status";

const covered = (value?: string | null, company?: string | null): string => {
  if (!value) return "—";
  const label = value[0].toUpperCase() + value.slice(1);
  return value === "company" && company ? `${label} · ${company}` : label;
};

const deduction = (value: unknown): string =>
  Number(value) > 0 ? `− ${formatNpr(value)}` : formatNpr(value);

function CancelBooking({
  inquiryId,
  onDone,
}: {
  inquiryId: number;
  onDone?: () => void;
}) {
  const { close } = useSlideOpen();
  return (
    <ReasonForm
      description="Why is this booking being cancelled? The request needs approval."
      submitLabel="Request Cancellation"
      tone="danger"
      onSubmit={async ({ reason }) => {
        await crmApi.send(
          `/crm/inquiry/${inquiryId}/request-booking-cancellation/`,
          { reason },
        );
        toast.success(
          "Booking cancellation request submitted, pending approval.",
        );
        close();
        onDone?.();
      }}
    />
  );
}

function BookingInfo({ booking }: { booking: any }) {
  const theme = useTheme();
  const lines: any[] = booking.deal_line_items ?? [];
  const exchanges: any[] = booking.exchange_vehicles ?? [];
  const customer = booking.customer_information ?? {};
  const contact = booking.contact_address ?? {};
  const inquired: any[] = booking.inquired_vehicles ?? [];
  const address = [
    contact.address,
    contact.address2,
    contact.district_name,
    contact.country_name,
    contact.zip_code,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <YStack gap="$3">
      <HeroCard
        overline={[booking.inquiry_name, booking.inquiry_no]
          .filter(Boolean)
          .join(" · ")}
        title={formatNpr(booking.deal_amount)}
        caption={`Deal amount · ${bookingStatusLabel(booking.status)}`}
        figures={[
          ["Booking amount", formatNpr(booking.booking_amount)],
          ["Remaining", formatNpr(booking.remaining_amount)],
        ]}
      />

      {lines.map((line, index) => (
        <InfoCard
          key={line.id}
          icon={Car}
          title={line.vehicle_name || "N/A"}
          subtitle={`Vehicle ${index + 1} of ${lines.length}`}
          hideEmpty
          rows={[
            ["Unit price", formatNpr(line.unit_price)],
            ["Discount / unit", formatNpr(line.discount_per_unit)],
          ]}
        >
          <XStack gap="$2" flexWrap="wrap">
            {[
              line.variant_name,
              line.color_name,
              line.manufacturing_year,
              `Qty ${line.quantity}`,
            ]
              .filter(Boolean)
              .map((label) => (
                <Chip key={String(label)} label={String(label)} />
              ))}
          </XStack>
          <TotalRow label="Line total" value={formatNpr(line.line_total)} />
        </InfoCard>
      ))}

      <InfoCard
        icon={Calculator}
        title="Price breakdown"
        rows={[
          ["Gross", formatNpr(booking.gross_amount)],
          ["Discount", deduction(booking.discount_total)],
          ["Deal amount", formatNpr(booking.deal_amount)],
          ["Exchange valuation", deduction(booking.exchange_valuation_total)],
          ["Booking amount", deduction(booking.booking_amount)],
        ]}
      >
        <TotalRow
          label="Remaining"
          value={formatNpr(booking.remaining_amount)}
        />
      </InfoCard>

      <InfoCard
        icon={Wallet}
        title="Payment & coverage"
        hideEmpty
        rows={[
          ["Payment mode", booking.payment_mode_name],
          [
            "Credit period",
            booking.credit_period_days != null
              ? `${booking.credit_period_days} days`
              : null,
          ],
          ["PAN/VAT no.", booking.pan_vat_no],
          [
            "Insurance",
            covered(
              booking.insurance_covered_by,
              booking.insurance_company_name,
            ),
          ],
          ["Road tax", covered(booking.road_tax_covered_by)],
          ["Route permit", covered(booking.route_permit_covered_by)],
          ["Submitted", formatShortDay(booking.created_at)],
          ["Submitted by", booking.created_by_name],
          ["Note", booking.booking_note],
        ]}
      />

      {exchanges.map((vehicle) => (
        <InfoCard
          key={vehicle.id}
          icon={ArrowLeftRight}
          title={vehicle.name || "Exchange vehicle"}
          subtitle="Exchange vehicle"
          hideEmpty
          rows={[
            ["Model year", vehicle.model_year],
            ["Registration no.", vehicle.registration_number],
            ["Valuation", formatNpr(vehicle.valuation_amount)],
          ]}
        >
          {vehicle.bluebook_image ? (
            <LinkText
              label="View bluebook"
              onPress={() =>
                Linking.openURL(vehicle.bluebook_image).catch(() => {})
              }
            />
          ) : null}
        </InfoCard>
      ))}

      <InfoCard
        icon={User}
        title="Customer"
        hideEmpty
        rows={[
          ["Phone", contact.phone],
          ["Email", contact.email],
          ["Address", address],
          ["Contact person", customer.contact_person],
          ["Gender", customer.gender],
          ["Occupation", customer.occupation_name],
          ["Source type", customer.source_type_name],
          ["Executive", customer.executive_name],
          ["Inquiry date", formatShortDay(customer.inquiry_date)],
          ["Remarks", customer.remarks],
        ]}
      >
        {contact.phone ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              Linking.openURL(`tel:${contact.phone}`).catch(() => {})
            }
          >
            <XStack
              height={44}
              borderRadius={12}
              borderWidth={1}
              borderColor="$primary"
              alignItems="center"
              justifyContent="center"
              gap="$2"
            >
              <Phone size={16} color={theme.primary?.val} />
              <Text fontWeight="600" color="$primary">
                Call customer
              </Text>
            </XStack>
          </TouchableOpacity>
        ) : null}
      </InfoCard>

      {inquired.length ? (
        <InfoCard
          icon={List}
          title="Inquired vehicles"
          subtitle="As asked for at inquiry"
          rows={inquired.map((v, i) => [
            `Vehicle ${i + 1}`,
            [v.vehicle_name, v.variant_name, v.color_name]
              .filter(Boolean)
              .join(" · "),
          ])}
        />
      ) : null}
    </YStack>
  );
}

type Action =
  | "details"
  | "edit"
  | "review"
  | "withdraw"
  | "cancel"
  | "payments"
  | "discount"
  | "stock"
  | "sheet";

export function BookingDetail({
  id,
  row,
  onChanged,
}: {
  id: number | string;
  row?: BookingRow;
  onChanged?: () => void;
}) {
  const { open, close } = useSlideOpen();
  const screens = useInquiryScreens();
  const { isAdmin, can } = useCrmPermissions();
  const {
    data: booking,
    error,
    reload,
  } = useLoad(() => crmApi.get<any>(`/crm/booking/${id}/`), String(id));
  const [downloading, setDownloading] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  if (!booking) return <LoadState error={error} onRetry={reload} />;

  const inquiryId = String(booking.inquiry);
  const status: BookingRow["status"] = booking.status;

  // Mirrors InquiryViewset.book's guard. A superseded row is never editable:
  // book() would change the newer booking instead.
  const actionable = row ? row.is_actionable : true;
  const canEdit =
    actionable &&
    (status === "pending" ||
      (status === "approved" && isAdmin && !booking.is_sold));
  const canResubmit = status === "rejected" && !!row?.is_actionable;
  const live = !!row && row.is_actionable;
  const cancellation = row?.pending_booking_cancellation?.status;
  const canCancel =
    live && status === "approved" && row?.inquiry_status === "booked";

  const downloadSheet = async () => {
    setDownloading(true);
    const res = await downloadAndShareFile(
      `/crm/inquiry/${inquiryId}/download-booking-sheet-pdf/`,
      pdfName("booking_sheet", booking.inquiry_no ?? inquiryId),
    );
    setDownloading(false);
    if (!res.success)
      toast.error(res.message || "Failed to load booking sheet");
  };

  const withdraw = async () => {
    setWithdrawing(true);
    try {
      await crmApi.send(`/crm/inquiry/${inquiryId}/withdraw-booking/`);
      toast.success("Booking withdrawn.");
      setConfirmWithdraw(false);
      close();
      onChanged?.();
    } catch (e) {
      toast.error(errorText(e, "Failed to withdraw booking"));
    } finally {
      setWithdrawing(false);
    }
  };

  const edited = () => {
    reload();
    onChanged?.();
  };

  const push = (node: ReactNode, title: string) =>
    open(<PanelBody>{node}</PanelBody>, title, { push: true });

  const action = <K extends Action>(
    key: K,
    label: string,
    Icon: typeof Eye,
  ) => ({
    key,
    label,
    Icon,
    enabled: true,
  });
  const approvedAndLive = live && status === "approved";
  const sections = [
    {
      title: "Booking",
      items: [
        action("details", "View Details", Eye),
        ...(canEdit || canResubmit
          ? [
              action(
                "edit",
                canResubmit ? "Resubmit Booking" : "Edit Booking",
                Pencil,
              ),
            ]
          : []),
      ],
    },
    {
      title: "Pipeline",
      items: [
        ...(live && status !== "cancelled"
          ? [action("review", "Write Review", MessageSquare)]
          : []),
        ...(status === "pending" && actionable
          ? [action("withdraw", "Withdraw Booking", Undo2)]
          : []),
        ...(canCancel && cancellation !== "pending"
          ? [action("cancel", "Cancel Booking", Ban)]
          : []),
      ],
    },
    {
      title: "Payments",
      items: [
        ...(approvedAndLive && can("paymentprocess", "view")
          ? [action("payments", "Payments", Wallet)]
          : []),
        ...(approvedAndLive && can("discountrequest", "view")
          ? [action("discount", "Discount", Tag)]
          : []),
        ...(approvedAndLive && can("sales", "view")
          ? [action("stock", "Stock Sales", Package)]
          : []),
      ],
    },
    {
      title: "Records",
      items:
        status === "approved"
          ? [
              {
                ...action("sheet", "Booking Sheet", FileText),
                enabled: !downloading,
                info: downloading ? "Preparing the PDF..." : undefined,
              },
            ]
          : [],
    },
  ];

  const handleAction = (key: Action) => {
    switch (key) {
      case "details":
        push(<BookingInfo booking={booking} />, "Booking Details");
        return;
      case "edit": {
        const title = canResubmit ? "Resubmit Booking" : "Edit Booking";
        screens.book(inquiryId, title, edited);
        return;
      }
      case "review":
        screens.review(inquiryId);
        return;
      case "withdraw":
        setConfirmWithdraw(true);
        return;
      case "cancel":
        push(
          <CancelBooking inquiryId={booking.inquiry} onDone={onChanged} />,
          "Cancel Booking",
        );
        return;
      case "payments":
        screens.payments(inquiryId);
        return;
      case "discount":
        screens.discount(inquiryId);
        return;
      case "stock":
        screens.stockSales(inquiryId);
        return;
      case "sheet":
        downloadSheet();
        return;
    }
  };

  return (
    <YStack gap="$3">
      <XStack justifyContent="space-between" alignItems="center" gap="$2">
        <YStack flex={1}>
          <Text fontSize="$6" fontWeight="700" color="$color">
            {booking.inquiry_name || "N/A"}
          </Text>
          <Text fontSize="$3" color="$secondaryText">
            {[booking.inquiry_no, booking.kind_name]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </YStack>
        <Badge
          label={bookingStatusLabel(status)}
          size="sm"
          variant={getBadgeVariant(status)}
        />
      </XStack>

      {status === "rejected" ? (
        <Text fontSize="$3" color="$error">
          Rejected
          {booking.rejected_by_name ? ` by ${booking.rejected_by_name}` : ""}.
          {booking.rejection_reason ? ` ${booking.rejection_reason}` : ""}
        </Text>
      ) : status === "approved" ? (
        <Text fontSize="$3" color="$secondaryText">
          Approved {formatShortDay(booking.approved_at)}
          {booking.approved_by_name ? ` by ${booking.approved_by_name}` : ""}.
        </Text>
      ) : status === "pending" ? (
        <Text fontSize="$3" color="$secondaryText">
          Pending approval. Discounts are approved together with this booking.
        </Text>
      ) : null}

      {cancellation === "pending" ? (
        <Text fontSize="$3" fontWeight="600" color="$error">
          Booking cancellation pending approval
        </Text>
      ) : cancellation === "rejected" ? (
        <Text fontSize="$3" color="$error">
          The last cancellation request was rejected.
        </Text>
      ) : null}

      <ActionSections sections={sections} onPress={handleAction} />

      <GenericModal
        isOpen={confirmWithdraw}
        variant="confirmCancel"
        title="Withdraw Booking"
        description="Are you sure you want to withdraw this booking before it's reviewed?"
        confirmText="Withdraw"
        loading={withdrawing}
        onCancel={() => setConfirmWithdraw(false)}
        onConfirm={withdraw}
      />
    </YStack>
  );
}
