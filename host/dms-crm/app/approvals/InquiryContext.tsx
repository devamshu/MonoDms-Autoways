import { isValidElement, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Calculator,
  Car,
  Package,
  User,
  Wallet,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";
import { Spinner, Text, XStack, YStack } from "tamagui";
import { downloadAndShareFile } from "../../../../app/utils/downloadFile";
import { DetailCard } from "../../components/custom/card/detailCard";
import { ActionButton } from "../../components/custom/crm/panel";
import { toast } from "../../components/custom/toast";
import { crmApi, errorText } from "../features/crm/api";
import { formatNpr } from "../utils/format/format";
import { coverage, day, text, vehicleName, type QueueKey } from "./queues";
import { StatusBadge } from "../../components/custom/badge";

export function InfoRows({
  rows,
}: {
  rows: [label: string, value: ReactNode][];
}) {
  return (
    <YStack gap="$3">
      {rows.map(([label, value], index) => (
        <XStack
          key={`${label}-${index}`}
          justifyContent="space-between"
          gap="$4"
          paddingVertical="$1"
        >
          <Text fontSize="$3" color="$secondaryText">
            {label}
          </Text>
          {isValidElement(value) ? (
            <XStack flex={1} justifyContent="flex-end">
              {value}
            </XStack>
          ) : (
            <Text
              flex={1}
              textAlign="right"
              fontSize="$3"
              fontWeight="600"
              color="$color"
            >
              {value}
            </Text>
          )}
        </XStack>
      ))}
    </YStack>
  );
}

export function PdfButton({
  label,
  url,
  filename,
}: {
  label: string;
  url: string;
  filename: string;
}) {
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    const result = await downloadAndShareFile(url, filename);
    setLoading(false);
    if (!result.success) toast.error(result.message || "Download failed");
  };

  return (
    <ActionButton
      label={label}
      tone="outline"
      loading={loading}
      onPress={download}
    />
  );
}

interface Context {
  inquiry: any;
  payments: any[] | null;
  discounts: any[] | null;
  accessories: number | null;
  sale: any;
}

// Only the inquiry is required: a missing permission elsewhere must not block the decision.
export function InquiryContext({
  inquiryId,
  queue,
}: {
  inquiryId: number;
  queue: QueueKey;
}) {
  const withSale =
    queue === "sales-assignment" || queue === "sale-cancellation";
  const [data, setData] = useState<Context | null>(null);
  const [error, setError] = useState("");

  const [attempt, setAttempt] = useState(0);

  const load = useCallback(async () => {
    const list = (url: string, params?: Record<string, unknown>) =>
      crmApi.list(url, params).then((page) => page.results);
    const [inquiry, payments, discounts, accessories, sales] =
      await Promise.allSettled([
        crmApi.get(`/crm/inquiry/${inquiryId}/`),
        list(`/crm/inquiry/${inquiryId}/payment_process/`),
        list("/crm/discount-request/", { inquiry: inquiryId }),
        withSale
          ? crmApi.list(`/crm/inquiry/${inquiryId}/assign_accessories/`)
          : Promise.resolve(null),
        withSale
          ? list("/crm/sales/", { inquiry__id: inquiryId, page_size: 1 })
          : Promise.resolve(null),
      ]);
    if (inquiry.status === "rejected") {
      setError(errorText(inquiry.reason, "Failed to load inquiry"));
      return;
    }
    const value = <T,>(result: PromiseSettledResult<T>) =>
      result.status === "fulfilled" ? result.value : null;
    setData({
      inquiry: inquiry.value,
      payments: value(payments),
      discounts: value(discounts),
      accessories: value(accessories)?.count ?? null,
      sale: value(sales)?.[0] ?? null,
    });
  }, [inquiryId, withSale]);

  useEffect(() => {
    // Every state write in `load` comes after its first await.
    Promise.resolve().then(load);
  }, [load, attempt]);

  const retry = () => {
    setError("");
    setAttempt((n) => n + 1);
  };

  if (error) {
    return (
      <YStack gap="$3">
        <Text color="$error">{error}</Text>
        <ActionButton label="Retry" tone="outline" onPress={retry} />
      </YStack>
    );
  }
  if (!data) return <Spinner size="large" color="$primary" />;

  const { inquiry, payments, discounts, sale } = data;
  const approved = discounts?.find((d) => d.status === "approved");
  const discount = Number(
    approved?.given_discount_amount || approved?.requested_discount_amount || 0,
  );
  const amount =
    queue === "sale-cancellation"
      ? sale?.total_sold_price
      : inquiry.deal_amount;
  const paid = Number(inquiry.total_payments_made ?? 0);
  const soldVehicles = (sale?.sales_vehicles ?? []).filter(
    (v: any) => !v.is_cancelled,
  );
  const lines: any[] = inquiry.deal_line_items ?? [];
  const exchanges: any[] = inquiry.exchange_vehicles ?? [];
  const ordered = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);

  return (
    <YStack gap="$3">
      <DetailCard icon={User} title="Inquiry">
        <InfoRows
          rows={[
            ["Inquiry No.", text(inquiry.inq_no)],
            ["Customer", text(inquiry.name)],
            [
              "Phone",
              text(
                (inquiry.phone ?? [])
                  .map((p: any) => p.phone)
                  .filter(Boolean)
                  .join(", "),
              ),
            ],
            ["Kind", text(inquiry.kind?.name)],
            ["Status", <StatusBadge key="s" status={inquiry.status} />],
            ["Executive", text(inquiry.assigned_to?.full_name)],
            ["Dealer", text(inquiry.dealer?.name)],
          ]}
        />
      </DetailCard>

      <DetailCard icon={Calculator} title="Amounts">
        <InfoRows
          rows={[
            ["Deal Amount", formatNpr(inquiry.deal_amount)],
            ...(queue === "sale-cancellation"
              ? ([["Sold Amount", formatNpr(amount)]] as [string, string][])
              : []),
            ["Booking Amount", formatNpr(inquiry.booking_amount)],
            ["Approved Discount", discount ? formatNpr(discount) : "—"],
            ["Paid", formatNpr(paid)],
            [
              "Remaining",
              amount === null || amount === undefined
                ? "—"
                : formatNpr(Math.max(Number(amount) - discount - paid, 0)),
            ],
            ["Insurance / Tax / Permit", coverage(inquiry)],
            ["Credit Period (days)", text(inquiry.credit_period_days)],
          ]}
        />
      </DetailCard>

      {lines.length ? (
        <DetailCard icon={Car} title="Vehicles in Order">
          {lines.map((line) => (
            <InfoRows
              key={line.id}
              rows={[
                ["Vehicle", text(vehicleName(line))],
                ["Quantity", text(line.quantity)],
                ["Unit Price", formatNpr(line.unit_price)],
                ["Discount / Unit", formatNpr(line.discount_per_unit)],
              ]}
            />
          ))}
        </DetailCard>
      ) : null}

      {withSale ? (
        <DetailCard
          icon={Package}
          title={
            queue === "sale-cancellation"
              ? "Vehicles Being Cancelled"
              : "Sale So Far"
          }
        >
          <InfoRows
            rows={[
              [
                "Sold",
                ordered
                  ? `${soldVehicles.length} of ${ordered} vehicles`
                  : `${soldVehicles.length} vehicles`,
              ],
              ["Sales Person", text(sale?.sales_person_name)],
              ["Sales Date", day(sale?.sales_date)],
              [
                "Accessories",
                data.accessories === null
                  ? "—"
                  : `${data.accessories} assigned`,
              ],
            ]}
          />
          {soldVehicles.map((vehicle: any) => (
            <InfoRows
              key={vehicle.id}
              rows={[
                [
                  "Vehicle",
                  text(
                    [
                      vehicle.vehicle_details?.vehicle_name,
                      vehicle.vehicle_details?.variant,
                      vehicle.vehicle_details?.color,
                    ]
                      .filter(Boolean)
                      .join(" "),
                  ),
                ],
                ["Sold Price", formatNpr(vehicle.sold_price)],
                [
                  "VIN / Chassis",
                  text(vehicle.vehicle_details?.chassis_number),
                ],
                ["Engine No.", text(vehicle.vehicle_details?.engine_number)],
              ]}
            />
          ))}
        </DetailCard>
      ) : null}

      {exchanges.length ? (
        <DetailCard icon={ArrowLeftRight} title="Exchange Vehicles">
          {exchanges.map((vehicle) => (
            <InfoRows
              key={vehicle.id}
              rows={[
                ["Vehicle", text(vehicle.name)],
                ["Model Year", text(vehicle.model_year)],
                ["Registration", text(vehicle.registration_number)],
                ["Valuation", formatNpr(vehicle.valuation_amount)],
              ]}
            />
          ))}
        </DetailCard>
      ) : null}

      <DetailCard icon={Wallet} title="Payments">
        {!payments?.length ? (
          <Text fontSize="$3" color="$secondaryText">
            {payments ? "No payments recorded" : "Payments unavailable"}
          </Text>
        ) : (
          payments.map((payment) => (
            <YStack key={payment.id} gap="$2">
              <InfoRows
                rows={[
                  ["Amount", formatNpr(payment.amount)],
                  ["Type", text(payment.payment_type_name)],
                  ["Mode", text(payment.payment_mode_name)],
                  ["Receipt Date", day(payment.receipt_date)],
                ]}
              />
              {payment.document ? (
                <Text
                  fontSize="$3"
                  fontWeight="600"
                  color="$primary"
                  textAlign="right"
                  onPress={() =>
                    Linking.openURL(payment.document).catch(() =>
                      toast.error("Could not open the payment proof"),
                    )
                  }
                >
                  View payment proof
                </Text>
              ) : null}
            </YStack>
          ))
        )}
      </DetailCard>

      {queue === "bookings" || queue === "sales-assignment" ? (
        <PdfButton
          label="Booking Sheet"
          url={`/crm/inquiry/${inquiryId}/download-booking-sheet-pdf/`}
          filename={`booking-sheet-${inquiryId}.pdf`}
        />
      ) : null}
    </YStack>
  );
}
