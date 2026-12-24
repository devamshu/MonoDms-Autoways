import { useState } from "react";
import { Linking } from "react-native";
import { Text, XStack, YStack } from "tamagui";
import {
  Ban,
  Calculator,
  Car,
  Eye,
  FileText,
  Package,
  User,
  Wallet,
} from "lucide-react-native";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { downloadAndShareFile } from "../../../../app/utils/downloadFile";
import { Badge } from "../../components/custom/badge";
import { ActionSections } from "../../components/custom/crm/actionMenu";
import {
  ActionButton,
  PanelBody,
  ReasonForm,
} from "../../components/custom/crm/panel";
import { HeroCard, InfoCard } from "../../components/custom/crm/detail";
import { toast } from "../../components/custom/toast";
import { BookingDetail } from "../booking/BookingDetail";
import { useInquiryScreens } from "../booking/inquiryScreens";
import { LinkText } from "../../components/custom/crm/fields";
import { formatShortDay } from "../utils/format/date";
import { pdfName } from "../../components/custom/crm/downloadPdf";
import { LoadState, useLoad } from "../features/crm/useLoad";
import { crmApi, errorText } from "../features/crm/api";
import { useCrmPermissions } from "../features/crm/permissions";
import { formatNpr } from "../utils/format/format";
import {
  emptyRegistration,
  registrationBody,
  registrationError,
  RegistrationFields,
} from "./registration";

const ITEM_STATUS: Record<string, { label: string; variant: any }> = {
  delivered: { label: "Delivered", variant: "success" },
  pending: { label: "Pending approval", variant: "warning" },
  unassigned: { label: "Awaiting assignment", variant: "default" },
};

export const deliveryBadge = (
  status: string,
  isStuck: boolean,
  delivered: number,
  total: number,
): { label: string; variant: any } => {
  if (status === "cancelled") {
    return { label: "Sale cancelled", variant: "error" };
  }
  if (status === "delivered") {
    return { label: `All ${total} delivered`, variant: "success" };
  }
  return isStuck
    ? { label: "Awaiting re-assignment", variant: "warning" }
    : { label: `${delivered} of ${total} delivered`, variant: "warning" };
};

function CancelSale({
  inquiryId,
  onDone,
}: {
  inquiryId: number;
  onDone?: () => void;
}) {
  const { close } = useSlideOpen();
  return (
    <ReasonForm
      description="Why is this sale being cancelled? The request needs approval."
      submitLabel="Request Cancellation"
      tone="danger"
      onSubmit={async ({ reason }) => {
        await crmApi.send(
          `/crm/inquiry/${inquiryId}/request-sale-cancellation/`,
          { reason },
        );
        toast.success("Sale cancellation request submitted, pending approval.");
        close();
        onDone?.();
      }}
    />
  );
}

function RegistrationForm({
  salesVehicleId,
  current,
}: {
  salesVehicleId: number;
  current: any;
}) {
  const { pop } = useSlideOpen();
  const [value, setValue] = useState(() => emptyRegistration(current));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const error = registrationError(value);
    if (error) {
      toast.error(error);
      return;
    }
    const fields = registrationBody(value);
    let body: unknown = fields;
    if (value.document) {
      const form = new FormData();
      Object.entries(fields).forEach(([key, v]) => form.append(key, v));
      form.append("registration_document", value.document as any);
      body = form;
    }
    setSaving(true);
    try {
      await crmApi.send(
        `/crm/sales-vehicle/${salesVehicleId}/update-registration/`,
        body,
        "patch",
      );
      toast.success("Registration updated");
      pop();
    } catch (e) {
      toast.error(errorText(e, "Failed to update registration"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <YStack gap="$3">
      <RegistrationFields value={value} onChange={setValue} allowDocument />
      <ActionButton label="Save" loading={saving} onPress={save} />
    </YStack>
  );
}

function RegistrationHistory({
  salesVehicleId,
  currentId,
}: {
  salesVehicleId: number;
  currentId?: number;
}) {
  const { data, error, reload } = useLoad(
    () =>
      crmApi.get<any[]>(
        `/crm/sales-vehicle/${salesVehicleId}/registration-history/`,
      ),
    String(salesVehicleId),
  );
  if (!data) return <LoadState error={error} onRetry={reload} />;
  const previous = data.filter((entry) => entry.id !== currentId);
  if (!previous.length) {
    return (
      <Text fontSize="$3" color="$secondaryText">
        No previous registrations
      </Text>
    );
  }
  return (
    <YStack gap="$2">
      {previous.map((entry) => (
        <YStack key={entry.id}>
          <Text fontSize="$3" fontWeight="600" color="$color">
            {entry.registration_number || "—"} ·{" "}
            {entry.registration_format_display}
          </Text>
          <Text fontSize="$2" color="$secondaryText">
            Recorded {formatShortDay(entry.created_at)}
            {entry.created_by_name ? ` by ${entry.created_by_name}` : ""}
          </Text>
        </YStack>
      ))}
    </YStack>
  );
}

function DeliveryInfo({ delivery }: { delivery: any }) {
  const { open } = useSlideOpen();
  const { can } = useCrmPermissions();
  const [historyId, setHistoryId] = useState<number | null>(null);

  const items: any[] = delivery.vehicle_items ?? [];
  const exchanges: any[] = delivery.exchange_vehicles ?? [];
  const payments: any[] = delivery.payments ?? [];
  const customer = delivery.customer_information ?? {};
  const cancelled = delivery.delivery_status === "cancelled";

  const exchangeTotal = exchanges.reduce(
    (sum, v) => sum + (Number(v.valuation_amount) || 0),
    0,
  );
  const received =
    payments.reduce((sum, p) => sum + Number(p.amount || 0), 0) + exchangeTotal;
  const balance = Math.max(Number(delivery.order_value || 0) - received, 0);
  const discount =
    items.reduce((sum, i) => sum + Number(i.discount_amount || 0), 0) +
    Number(delivery.unattributed_discount_amount || 0);
  // order_value is already net of discount.
  const dealPrice = Number(delivery.order_value || 0) + discount;
  const push = (node: React.ReactNode, title: string) =>
    open(<PanelBody>{node}</PanelBody>, title, { push: true });

  return (
    <YStack gap="$3">
      <HeroCard
        overline={delivery.customer_name || "N/A"}
        title={formatNpr(cancelled ? received : dealPrice)}
        caption={cancelled ? "Received · Sale cancelled" : "Deal price"}
        figures={
          cancelled
            ? []
            : [
                ["Received", formatNpr(received)],
                ["Balance", balance > 0 ? formatNpr(balance) : "Paid in full"],
              ]
        }
      />

      <InfoCard
        icon={Calculator}
        title="Summary"
        rows={
          cancelled
            ? [["Received", formatNpr(received)]]
            : [
                ["Deal price", formatNpr(dealPrice)],
                ["Discount", formatNpr(discount)],
                [
                  "Delivered",
                  `${delivery.delivered_count} of ${delivery.total_ordered_count}`,
                ],
                ...(delivery.delivery_status === "partial"
                  ? ([
                      [
                        "Delivered so far",
                        formatNpr(delivery.total_sold_price),
                      ],
                    ] as [string, string][])
                  : []),
                ["Received (incl. exchange)", formatNpr(received)],
                ["Balance", balance > 0 ? formatNpr(balance) : "Paid in full"],
              ]
        }
      />

      {items.map((item, index) => {
        const status = cancelled
          ? { label: "Cancelled", variant: "error" as const }
          : ITEM_STATUS[item.status];
        const delivered = item.status === "delivered";
        return (
          <InfoCard
            key={index}
            icon={Car}
            title={item.vehicle_name || "N/A"}
            rows={[
              ["Variant", item.variant_name],
              ["Chassis", item.chassis_number],
              ["Engine", item.engine_number],
              ["Net price", formatNpr(item.net_price)],
              ...(Number(item.discount_amount) > 0
                ? ([["Discount", formatNpr(item.discount_amount)]] as [
                    string,
                    string,
                  ][])
                : []),
              delivered
                ? [
                    "Delivered",
                    [formatShortDay(item.approved_at), item.approved_by_name]
                      .filter(Boolean)
                      .join(" · "),
                  ]
                : item.status === "pending"
                  ? [
                      "Request",
                      `#${item.request_id} · ${formatShortDay(item.requested_at)}`,
                    ]
                  : ["Request", "No pending request"],
              ...(delivered
                ? ([
                    [
                      "Registration",
                      item.registration
                        ? item.registration.registration_number ||
                          "No number yet"
                        : "Not recorded",
                    ],
                  ] as [string, string][])
                : []),
            ]}
          >
            {status ? (
              <XStack>
                <Badge
                  label={status.label}
                  size="sm"
                  variant={status.variant}
                />
              </XStack>
            ) : null}
            {delivered && item.sales_vehicle_id ? (
              <>
                <XStack gap="$4">
                  {!cancelled && can("logisticdispatchvehicle", "change") ? (
                    <LinkText
                      label="Update registration"
                      onPress={() =>
                        push(
                          <RegistrationForm
                            salesVehicleId={item.sales_vehicle_id}
                            current={item.registration}
                          />,
                          "Update Registration",
                        )
                      }
                    />
                  ) : null}
                  <LinkText
                    label={
                      historyId === item.sales_vehicle_id
                        ? "Hide history"
                        : "View history"
                    }
                    onPress={() =>
                      setHistoryId(
                        historyId === item.sales_vehicle_id
                          ? null
                          : item.sales_vehicle_id,
                      )
                    }
                  />
                </XStack>
                {historyId === item.sales_vehicle_id ? (
                  <RegistrationHistory
                    salesVehicleId={item.sales_vehicle_id}
                    currentId={item.registration?.id}
                  />
                ) : null}
              </>
            ) : null}
          </InfoCard>
        );
      })}

      <InfoCard icon={Wallet} title="Payments & receipts">
        {exchanges.map((v) => (
          <XStack key={`x-${v.id}`} justifyContent="space-between" gap="$3">
            <Text flex={1} fontSize="$3" color="$color">
              EXC-{v.id} · Exchange vehicle · {v.name}
            </Text>
            <Text fontSize="$3" fontWeight="600" color="$color">
              {formatNpr(v.valuation_amount)}
            </Text>
          </XStack>
        ))}
        {payments.map((p) => (
          <YStack key={p.id} gap="$1">
            <XStack justifyContent="space-between" gap="$3">
              <Text flex={1} fontSize="$3" color="$color">
                PMT-{p.id} ·{" "}
                {p.type_name ||
                  (p.is_booking_payment ? "Booking amount" : "Payment")}
              </Text>
              <Text fontSize="$3" fontWeight="600" color="$color">
                {formatNpr(p.amount)}
              </Text>
            </XStack>
            <XStack justifyContent="space-between">
              <Text fontSize="$2" color="$secondaryText">
                {formatShortDay(p.date)} · {p.mode_name || "—"}
              </Text>
              {p.document_url ? (
                <LinkText
                  label="Receipt"
                  onPress={() =>
                    Linking.openURL(p.document_url).catch(() => {})
                  }
                />
              ) : null}
            </XStack>
          </YStack>
        ))}
        {!exchanges.length && !payments.length ? (
          <Text fontSize="$3" color="$secondaryText">
            No payments recorded yet.
          </Text>
        ) : null}
      </InfoCard>

      <InfoCard
        icon={User}
        title="Customer & booking"
        rows={[
          [
            "Contact",
            [customer.contact_person, delivery.contact_address?.phone]
              .filter(Boolean)
              .join(" · "),
          ],
          ["Sales person", delivery.sales_person_name],
          ["Inquiry", customer.inquiry_no ?? delivery.inquiry_no],
          [
            "Booking",
            delivery.booking_id
              ? delivery.booking_sheet_no || `Booking #${delivery.booking_id}`
              : null,
          ],
          [
            "Exchange",
            exchanges
              .map((v) => `${v.name} · ${v.registration_number}`)
              .join("; "),
          ],
        ]}
      >
        {delivery.booking_id && can("booking", "view") ? (
          <LinkText
            label="View booking"
            onPress={() =>
              push(
                <BookingDetail id={delivery.booking_id} />,
                "Booking Details",
              )
            }
          />
        ) : null}
      </InfoCard>
    </YStack>
  );
}

type Action = "details" | "cancel" | "payments" | "stock" | "sheet";

export function DeliveryDetail({
  id,
  inquiryStatus,
  onChanged,
}: {
  id: number | string;
  /** From the list row; the detail read doesn't carry it. */
  inquiryStatus?: string | null;
  onChanged?: () => void;
}) {
  const { open } = useSlideOpen();
  const screens = useInquiryScreens();
  const { can } = useCrmPermissions();
  const {
    data: delivery,
    error,
    reload,
  } = useLoad(() => crmApi.get<any>(`/crm/sales/${id}/`), String(id));
  const [downloading, setDownloading] = useState(false);

  if (!delivery) return <LoadState error={error} onRetry={reload} />;

  const cancelled = delivery.delivery_status === "cancelled";
  const inquiryId = String(delivery.inquiry);
  const badge = deliveryBadge(
    delivery.delivery_status,
    delivery.is_stuck,
    delivery.delivered_count,
    delivery.total_ordered_count,
  );
  const cancellation = delivery.pending_sale_cancellation?.status;
  const canCancel =
    delivery.status === "active" &&
    (inquiryStatus === undefined || inquiryStatus === "sold");

  const downloadSheet = async () => {
    setDownloading(true);
    const res = await downloadAndShareFile(
      `/crm/sales/${delivery.id}/download-delivery-sheet-pdf/`,
      pdfName("delivery_sheet", delivery.inquiry_no ?? delivery.id),
    );
    setDownloading(false);
    if (!res.success)
      toast.error(res.message || "Failed to load delivery sheet");
  };

  const push = (node: React.ReactNode, title: string) =>
    open(<PanelBody>{node}</PanelBody>, title, { push: true });

  const action = (key: Action, label: string, Icon: typeof Eye) => ({
    key,
    label,
    Icon,
    enabled: true,
  });
  const sections = [
    { title: "Delivery", items: [action("details", "View Details", Eye)] },
    {
      title: "Pipeline",
      items:
        canCancel && cancellation !== "pending"
          ? [action("cancel", "Request Sale Cancellation", Ban)]
          : [],
    },
    {
      title: "Payments",
      items: cancelled
        ? []
        : [
            ...(can("paymentprocess", "view")
              ? [action("payments", "Payments", Wallet)]
              : []),
            ...(delivery.delivery_status === "partial"
              ? [action("stock", "Stock Sales", Package)]
              : []),
          ],
    },
    {
      title: "Records",
      items: [
        {
          ...action("sheet", "Delivery Sheet", FileText),
          enabled: !downloading,
          info: downloading ? "Preparing the PDF..." : undefined,
        },
      ],
    },
  ];

  const handleAction = (key: Action) => {
    switch (key) {
      case "details":
        push(<DeliveryInfo delivery={delivery} />, "Delivery Details");
        return;
      case "cancel":
        push(
          <CancelSale inquiryId={delivery.inquiry} onDone={onChanged} />,
          "Cancel Sale",
        );
        return;
      case "payments":
        screens.payments(inquiryId);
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
            {delivery.customer_name || "N/A"}
          </Text>
          <Text fontSize="$3" color="$secondaryText">
            {delivery.total_ordered_count} vehicle
            {delivery.total_ordered_count === 1 ? "" : "s"}
          </Text>
        </YStack>
        <Badge label={badge.label} size="sm" variant={badge.variant} />
      </XStack>

      {cancellation === "pending" ? (
        <Text fontSize="$3" fontWeight="600" color="$error">
          Cancellation pending approval
        </Text>
      ) : cancellation === "rejected" && !cancelled ? (
        <Text fontSize="$3" color="$error">
          The last cancellation request was rejected.
        </Text>
      ) : null}

      <ActionSections sections={sections} onPress={handleAction} />
    </YStack>
  );
}
