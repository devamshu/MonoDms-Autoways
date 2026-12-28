import { Car, ClipboardList, FileText, Package } from "lucide-react-native";
import { useState } from "react";
import { Text, XStack, YStack } from "tamagui";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { DetailCard } from "../../components/custom/card/detailCard";
import {
  ActionButton,
  PanelBody,
  ReasonForm,
} from "../../components/custom/crm/panel";
import { HeroCard } from "../../components/custom/crm/detail";
import { GenericModal } from "../../components/custom/model/genericModal";
import { toast } from "../../components/custom/toast";
import { Images } from "../../constants/image";
import { crmApi, errorText } from "../features/crm/api";
import { formatNpr } from "../utils/format/format";
import { InfoRows, InquiryContext, PdfButton } from "./InquiryContext";
import { day, text, titleCase, vehicleName, type Queue } from "./queues";
import { StatusBadge } from "../../components/custom/badge";

function SalesRequestCards({ item }: { item: any }) {
  const vehicle = item.vehicle_details;
  const line = item.deal_line_item_details;
  const registration = item.registration_data;

  return (
    <>
      <DetailCard icon={Package} title="Assigned Stock">
        <InfoRows
          rows={[
            ["Model Year", text(vehicle?.manufacturing_year)],
            ["Engine No.", text(vehicle?.engine_no)],
            ["Stock Location", text(vehicle?.stock_location)],
            ["Days in Stock", text(vehicle?.days_in_stock)],
            ["Customer Price", formatNpr(line?.unit_price)],
            ["Discount / Unit", formatNpr(line?.discount_per_unit)],
          ]}
        />
      </DetailCard>
      <DetailCard icon={FileText} title="Registration">
        {registration?.registration_format ? (
          <InfoRows
            rows={[
              ["Format", titleCase(registration.registration_format)],
              ["Number", text(registration.registration_number)],
              ["Status", <StatusBadge key="s" status={registration.status} />],
              ["Registered On", day(registration.registered_date)],
              ["Remarks", text(registration.remarks)],
            ]}
          />
        ) : (
          <Text fontSize="$3" color="$secondaryText">
            Not recorded
          </Text>
        )}
      </DetailCard>
    </>
  );
}

export function ApprovalDetail({
  queue,
  item,
  status,
  onDecided,
}: {
  queue: Queue;
  item: any;
  status: string;
  onDecided: () => void;
}) {
  const { close } = useSlideOpen();
  const { decision } = queue;
  const [confirming, setConfirming] = useState<"approve" | "reject" | null>(
    null,
  );
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Throws on failure; the panel stays open so the reviewer can retry. */
  const decide = async (url: string, body: Record<string, string> = {}) => {
    const response = await crmApi.send(url, body);
    toast.success(response.message || "Request updated");
    close();
    onDecided();
  };

  const confirm = async () => {
    if (!decision) return;
    const url =
      confirming === "approve"
        ? decision.approveUrl(item)
        : decision.rejectUrl(item);
    // The modal is painted above the toast, so it goes first.
    setConfirming(null);
    setBusy(true);
    try {
      await decide(url);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const startReject = () =>
    decision?.reasonKey ? setRejecting(true) : setConfirming("reject");

  return (
    <PanelBody>
      <HeroCard
        overline={`${queue.label} request`}
        title={queue.customer(item)}
        badge={status ? <StatusBadge status={status} /> : null}
        caption={[queue.inquiryNo(item)].filter(Boolean).join(" · ")}
      />

      <DetailCard icon={ClipboardList} title="Request">
        <InfoRows
          rows={queue.fields.map((field) => [field.label, field.value(item)])}
        />
      </DetailCard>

      {queue.key === "quotations" ? (
        <>
          <DetailCard icon={Car} title="Quoted Vehicles">
            {(item.quotation_vehicles ?? []).map((line: any) => (
              <InfoRows
                key={line.id}
                rows={[
                  ["Vehicle", text(vehicleName(line))],
                  ["Model Year", text(line.model_year)],
                  ["Price", formatNpr(line.vehicle_price)],
                  ["Quantity", text(line.quantity)],
                  ["Discount", formatNpr(line.discount)],
                ]}
              />
            ))}
          </DetailCard>
          <PdfButton
            label="Quotation PDF"
            url={`/crm/quotations/${item.id}/download-quotation-pdf/`}
            filename={`quotation-${item.id}.pdf`}
          />
        </>
      ) : null}

      {queue.key === "sales-assignment" ? (
        <SalesRequestCards item={item} />
      ) : null}
      {queue.key === "sale-cancellation" && item.sales ? (
        <PdfButton
          label="Delivery Sheet"
          url={`/crm/sales/${item.sales}/download-delivery-sheet-pdf/`}
          filename={`delivery-sheet-${item.sales}.pdf`}
        />
      ) : null}

      <InquiryContext inquiryId={queue.inquiryId(item)} queue={queue.key} />

      {decision && status === "pending" ? (
        rejecting && decision.reasonKey ? (
          <YStack gap="$3">
            <ReasonForm
              label="Rejection reason"
              required={!!decision.reasonRequired}
              submitLabel="Reject"
              tone="danger"
              onSubmit={({ reason }) =>
                decide(
                  decision.rejectUrl(item),
                  reason ? { [decision.reasonKey!]: reason } : {},
                )
              }
            />
            <ActionButton
              label="Back"
              tone="outline"
              onPress={() => setRejecting(false)}
            />
          </YStack>
        ) : (
          <XStack gap="$3">
            <YStack flex={1}>
              <ActionButton
                label="Reject"
                tone="danger"
                disabled={busy}
                onPress={startReject}
              />
            </YStack>
            <YStack flex={1}>
              <ActionButton
                label="Approve"
                loading={busy}
                onPress={() => setConfirming("approve")}
              />
            </YStack>
          </XStack>
        )
      ) : null}

      <GenericModal
        isOpen={confirming !== null}
        variant="confirmCancel"
        title={
          confirming === "reject" ? "Confirm Rejection" : "Confirm Approval"
        }
        description={
          confirming === "reject"
            ? "Are you sure you want to reject this request?"
            : decision?.approveNote
        }
        imageSource={Images.confirmation}
        cancelText="Cancel"
        confirmText="Proceed"
        onCancel={() => setConfirming(null)}
        onConfirm={confirm}
      />
    </PanelBody>
  );
}
