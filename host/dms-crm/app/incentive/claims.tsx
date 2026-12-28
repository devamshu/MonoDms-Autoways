import { Coins } from "lucide-react-native";
import { useState } from "react";
import { Card, Text, YStack } from "tamagui";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { Badge, getBadgeVariant } from "../../components/custom/badge";
import { DetailCard } from "../../components/custom/card/detailCard";
import {
  ActionButton,
  PanelBody,
  ReasonForm,
} from "../../components/custom/crm/panel";
import { HeroCard } from "../../components/custom/crm/detail";
import { GenericModal } from "../../components/custom/model/genericModal";
import { toast } from "../../components/custom/toast";
import { crmApi, errorText } from "../features/crm/api";
import { useCrmPermissions } from "../features/crm/permissions";
import { formatNpr } from "../utils/format/format";
import { downloadPdf, pdfName } from "../../components/custom/crm/downloadPdf";
import { formatDay } from "../utils/format/date";
import { useOpenInquiry } from "../customer/viewDetail/useOpenInquiry";

export interface ClaimEntry {
  id: number;
  sales: number;
  inquiry: number | null;
  inquiry_no: string | null;
  customer_name: string | null;
  vehicle_summary?: string | null;
  delivery_date: string | null;
  deal_amount: number;
  incentive_amount: number;
}

export interface IncentiveClaim {
  id: number;
  claim_number: string | null;
  sales_person_name: string | null;
  total_incentive: number;
  entries: ClaimEntry[];
  status: "pending" | "approved" | "rejected" | "paid";
  approved_by_name: string | null;
  rejected_by_name: string | null;
  paid_by_name: string | null;
  paid_at: string | null;
  remarks: string | null;
  created_at: string;
}

export const STATUS_LABEL: Record<IncentiveClaim["status"], string> = {
  pending: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  paid: "Paid",
};

export const claimNumber = (claim: IncentiveClaim) =>
  claim.claim_number || `#${claim.id}`;

export const claimType = (claim: IncentiveClaim) =>
  claim.entries.length > 1 ? "Bulk" : "Individual";

export const claimSales = (claim: IncentiveClaim) =>
  claim.entries.map((e) => e.inquiry_no || `Sale #${e.sales}`).join(", ");

export function ClaimStatusBadge({
  status,
}: {
  status: IncentiveClaim["status"];
}) {
  return (
    <Badge label={STATUS_LABEL[status]} variant={getBadgeVariant(status)} />
  );
}

/**
 * Claim breakdown and its actions. `review` turns on the approver / accounts
 * actions; the salesperson's own page shows only the voucher.
 */
export function ClaimDetail({
  claim,
  review = false,
  onChanged,
}: {
  claim: IncentiveClaim;
  review?: boolean;
  onChanged?: () => void;
}) {
  const { open, close } = useSlideOpen();
  const { can } = useCrmPermissions();
  const openInquiry = useOpenInquiry();
  const [confirm, setConfirm] = useState<"approve" | "mark-paid" | null>(null);
  const [downloading, setDownloading] = useState(false);

  const canApprove =
    review && claim.status === "pending" && can("incentiveclaim", "can_approve_incentiveclaim");
  const canPay =
    review &&
    claim.status === "approved" &&
    can("incentiveclaim", "can_mark_incentiveclaim_paid");
  const hasVoucher = claim.status === "approved" || claim.status === "paid";
  const base = `/crm/incentive-claim/${claim.id}`;

  const finish = (message: string) => {
    toast.success(message);
    onChanged?.();
    close();
  };

  const runConfirmed = async () => {
    try {
      await crmApi.send(`${base}/${confirm}/`);
      finish(
        confirm === "approve"
          ? "Incentive claim approved"
          : "Incentive claim marked as paid",
      );
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setConfirm(null);
    }
  };

  const reject = () =>
    open(
      <PanelBody>
        <ReasonForm
          description={`Reject claim ${claimNumber(claim)}?`}
          required={false}
          submitLabel="Reject Claim"
          tone="danger"
          onSubmit={async ({ reason }) => {
            await crmApi.send(`${base}/reject/`, reason ? { reason } : {});
            finish("Incentive claim rejected");
          }}
        />
      </PanelBody>,
      "Reject Claim",
      { push: true },
    );

  const summary = [
    ...(review
      ? [{ label: "Sales Person", value: claim.sales_person_name || "—" }]
      : []),
    { label: "Claim Type", value: claimType(claim) },
    { label: "Submitted On", value: formatDay(claim.created_at) },
    ...(claim.approved_by_name
      ? [{ label: "Approved By", value: claim.approved_by_name }]
      : []),
    ...(claim.status === "rejected"
      ? [{ label: "Rejected By", value: claim.rejected_by_name || "—" }]
      : []),
    ...(claim.status === "paid"
      ? [
          { label: "Paid By", value: claim.paid_by_name || "—" },
          { label: "Paid At", value: formatDay(claim.paid_at) },
        ]
      : []),
    { label: "Total Incentive", value: formatNpr(claim.total_incentive) },
  ];

  return (
    <PanelBody>
      <HeroCard
        overline={claimNumber(claim)}
        title={formatNpr(claim.total_incentive)}
        caption={`Total incentive · ${STATUS_LABEL[claim.status]}`}
      />

      <DetailCard icon={Coins} title="Claim" rows={summary}>
        {claim.remarks?.trim() ? (
          <YStack gap="$1">
            <Text fontSize="$3" color="$secondaryText">
              Remarks
            </Text>
            <Text fontSize="$3" color="$color">
              {claim.remarks.trim()}
            </Text>
          </YStack>
        ) : null}
      </DetailCard>

      <Text fontSize="$4" fontWeight="700" color="$color">
        Orders
      </Text>
      {claim.entries.map((entry) => (
        <Card
          key={entry.id}
          padding="$3"
          borderWidth={1}
          borderColor="$outline"
        >
          <YStack gap="$1">
            <Text
              fontWeight="600"
              color={review && entry.inquiry ? "$primary" : "$color"}
              onPress={
                review && entry.inquiry
                  ? () => openInquiry(async () => entry.inquiry)
                  : undefined
              }
            >
              {entry.customer_name ||
                entry.inquiry_no ||
                `Sale #${entry.sales}`}
            </Text>
            {entry.vehicle_summary ? (
              <Text fontSize="$3" color="$secondaryText">
                {entry.vehicle_summary}
              </Text>
            ) : null}
            <Text fontSize="$3" color="$secondaryText">
              Delivered {formatDay(entry.delivery_date)} · Deal{" "}
              {formatNpr(entry.deal_amount)}
            </Text>
            <Text fontSize="$3" fontWeight="600" color="$color">
              Claim {formatNpr(entry.incentive_amount)}
            </Text>
          </YStack>
        </Card>
      ))}

      {hasVoucher ? (
        <ActionButton
          label="Download Voucher"
          tone={canPay ? "outline" : "primary"}
          loading={downloading}
          onPress={async () => {
            setDownloading(true);
            await downloadPdf(
              `${base}/download-voucher-pdf/`,
              pdfName("incentive_voucher", claim.claim_number || claim.id),
            );
            setDownloading(false);
          }}
        />
      ) : null}
      {canApprove ? (
        <>
          <ActionButton label="Approve" onPress={() => setConfirm("approve")} />
          <ActionButton label="Reject" tone="danger" onPress={reject} />
        </>
      ) : null}
      {canPay ? (
        <ActionButton
          label="Mark Paid"
          onPress={() => setConfirm("mark-paid")}
        />
      ) : null}

      <GenericModal
        isOpen={!!confirm}
        variant="confirmCancel"
        title={
          confirm === "approve" ? "Confirm Approval" : "Mark Claim as Paid"
        }
        paragraph={
          confirm === "approve"
            ? "Are you sure you want to approve this incentive claim?"
            : "Confirm the money has been handed over against the signed voucher?"
        }
        confirmText={confirm === "approve" ? "Approve" : "Mark Paid"}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirmed}
      />
    </PanelBody>
  );
}
