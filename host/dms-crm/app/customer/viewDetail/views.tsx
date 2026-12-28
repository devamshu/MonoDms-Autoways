import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ActivityIndicator, Linking, TouchableOpacity } from "react-native";
import { Download, Plus } from "lucide-react-native";
import { Button, Text, XStack, YStack } from "tamagui";
import { toast } from "../../../components/custom/toast";
import { AppInput } from "../../../components/custom/input";
import {
  Dropdown,
  type DropdownOption,
} from "../../../components/custom/dropdown";
import { GenericModal } from "../../../components/custom/model/genericModal";
import { useEmployees } from "../../../hooks/useEmployees";
import { customerApi } from "../../features/customer/api/customer.api";
import { masterApi } from "../../features/master/api/master.api";
import {
  useAppDispatch,
  useAppSelector,
} from "../../../../../app/features/hooks";
import type {
  ActivityItem,
  Customer,
  CustomerResourceKey,
  DealStatusItem,
  DiscountRequestItem,
  DocumentItem,
  NoteItem,
  PaymentItem,
  QuotationItem,
  QuotationLineItem,
  TestDriveItem,
} from "../../features/customer/types";
import type { MasterSparePart } from "../../features/master/types";
import {
  createInquiryDiscount,
  fetchInquiryResource,
  updateInquiryDiscount,
} from "../../features/customer/store/customer.thunks";
import { UserDetailCard } from "../../../components/custom/users/userDetailCard";
import { InfoCard } from "../../../components/custom/crm/detail";
import { formatNpr } from "../../utils/format/format";
import {
  formatDate,
  formatDateValue,
  formatShortDay,
} from "../../utils/format/date";
import { downloadAndShareFile } from "../../../../../app/utils/downloadFile";
import { ActionButton } from "../../../components/custom/crm/panel";
import { crmApi, errorText as apiError } from "../../features/crm/api";
import { useCrmPermissions } from "../../features/crm/permissions";
import { DateField } from "../../../components/custom/crm/fields";
import { pdfName } from "../../../components/custom/crm/downloadPdf";
import { LoadState, useLoad } from "../../features/crm/useLoad";
import {
  emptyRegistration,
  registrationBody,
  registrationError,
  RegistrationFields,
} from "../../delivery/registration";
import { StatusBadge } from "../../../components/custom/badge";

const dash = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
};

const date = (value?: string | null): string =>
  value ? formatDate(value) : "—";

/** One sub-list of the drawer. The drawer itself owns the scroll container. */
function useResource<T>(inquiryId: string, key: CustomerResourceKey) {
  const dispatch = useAppDispatch();
  const state = useAppSelector((s) => s.crmCustomer.resources[key]);

  const onRetry = useCallback(
    () => dispatch(fetchInquiryResource({ inquiryId, key })),
    [dispatch, inquiryId, key],
  );

  useEffect(() => {
    if (!state.loaded) dispatch(fetchInquiryResource({ inquiryId, key }));
  }, [dispatch, inquiryId, key, state.loaded]);

  return {
    items: state.items as T[],
    loaded: state.loaded,
    loading: state.loading,
    error: state.error,
    onRetry,
  };
}

function ResourceList({
  loaded,
  loading,
  error,
  empty,
  emptyText,
  onRetry,
  children,
}: {
  loaded: boolean;
  loading: boolean;
  error: string | null;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (!loaded && (loading || !error)) {
    return (
      <YStack paddingVertical="$10" alignItems="center">
        <ActivityIndicator size="large" color="#888" />
      </YStack>
    );
  }

  if (!loaded && error) {
    return (
      <YStack paddingVertical="$10" alignItems="center" gap="$2">
        <Text color="$secondaryText">{error}</Text>
        <TouchableOpacity onPress={onRetry}>
          <Text color="$color" fontWeight="600">
            Retry
          </Text>
        </TouchableOpacity>
      </YStack>
    );
  }

  if (empty) {
    return (
      <YStack paddingVertical="$10" alignItems="center">
        <Text color="$secondaryText">{emptyText}</Text>
      </YStack>
    );
  }

  return <YStack gap="$3">{children}</YStack>;
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button
      height={48}
      backgroundColor="$primary"
      borderRadius={12}
      pressStyle={{ opacity: 0.8 }}
      onPress={onPress}
      icon={<Plus size={16} color="white" />}
    >
      <Text color="white" fontWeight="600">
        {label}
      </Text>
    </Button>
  );
}

export function ActivityView({
  inquiryId,
  onAdd,
}: {
  inquiryId: string;
  onAdd: () => void;
}) {
  const { items, ...state } = useResource<ActivityItem>(
    inquiryId,
    "activities",
  );

  return (
    <YStack gap="$3">
      <AddButton label="Add Activity" onPress={onAdd} />
      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No activities yet"
      >
        {items.map((item) => (
          <UserDetailCard
            key={item.id}
            title={
              item.followup_type ||
              (item.is_activity ? "Activity" : "Follow-up")
            }
            rows={[
              { label: "Date", value: date(item.followup_date) },
              { label: "Time", value: dash(item.time) },
              { label: "Priority", value: dash(item.priority) },
              { label: "Executive", value: dash(item.executive_name) },
            ]}
          >
            {item.followup_details ? (
              <Text fontSize="$3" color="$color">
                {item.followup_details}
              </Text>
            ) : null}
          </UserDetailCard>
        ))}
      </ResourceList>
    </YStack>
  );
}

export function NotesView({
  inquiryId,
  onAdd,
}: {
  inquiryId: string;
  onAdd: () => void;
}) {
  const { items, ...state } = useResource<NoteItem>(inquiryId, "notes");

  return (
    <YStack gap="$3">
      <AddButton label="Add Note" onPress={onAdd} />
      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No notes yet"
      >
        {items.map((note) => (
          <UserDetailCard
            key={note.id}
            title={date(note.created_at)}
            rows={
              note.created_by_name
                ? [{ label: "By", value: note.created_by_name }]
                : undefined
            }
          >
            <Text fontSize="$3" color="$color">
              {note.note}
            </Text>
          </UserDetailCard>
        ))}
      </ResourceList>
    </YStack>
  );
}

export function StatusView({
  inquiryId,
  onAdd,
}: {
  inquiryId: string;
  onAdd: () => void;
}) {
  const { items, ...state } = useResource<DealStatusItem>(
    inquiryId,
    "statuses",
  );

  return (
    <YStack gap="$3">
      <AddButton label="Add Deal Status" onPress={onAdd} />
      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No deal status yet"
      >
        {items.map((item) => (
          <UserDetailCard
            key={item.id}
            title={item.status_name || `Status #${item.id}`}
            rows={[
              { label: "Sub-status", value: dash(item.sub_status_name) },
              { label: "Date", value: date(item.status_date) },
              { label: "By", value: dash(item.created_by_name) },
            ]}
          >
            {item.remarks ? (
              <Text fontSize="$3" color="$color">
                {item.remarks}
              </Text>
            ) : null}
          </UserDetailCard>
        ))}
      </ResourceList>
    </YStack>
  );
}

export function TestDriveView({
  inquiryId,
  onAdd,
}: {
  inquiryId: string;
  onAdd: () => void;
}) {
  const { items, ...state } = useResource<TestDriveItem>(
    inquiryId,
    "testDrives",
  );

  return (
    <YStack gap="$3">
      <AddButton label="Schedule Test Drive" onPress={onAdd} />
      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No test drives yet"
      >
        {items.map((drive) => (
          <UserDetailCard
            key={drive.id}
            title={drive.test_drive_status || `Test Drive #${drive.id}`}
            rows={[
              {
                label: "Vehicle",
                value: drive.vehicle ? `Vehicle #${drive.vehicle}` : "—",
              },
              { label: "Scheduled", value: date(drive.scheduled_date) },
              { label: "End", value: date(drive.end_time) },
              { label: "KMs", value: dash(drive.kms) },
            ]}
          >
            {drive.feedback ? (
              <Text fontSize="$3" color="$color">
                {drive.feedback}
              </Text>
            ) : null}
          </UserDetailCard>
        ))}
      </ResourceList>
    </YStack>
  );
}

// Matches the web totals table: line = price × qty − discount, floored at 0.
const quotationLineTotal = (line: QuotationLineItem): number =>
  Math.max(
    Number(line.vehicle_price || 0) * Number(line.quantity || 1) -
      Number(line.discount || 0),
    0,
  );

const APPROVAL_LABEL: Record<string, string> = {
  not_required: "Not Required",
  pending: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
};

// Web counterpart disables the PDF until approval is resolved (approved or
// not required); mirror that gate.
function QuotationDownloadButton({
  id,
  disabled,
}: {
  id: number;
  disabled: boolean;
}) {
  const [loading, setLoading] = useState(false);

  const onPress = async () => {
    setLoading(true);
    try {
      const res = await customerApi.downloadQuotationPdf(id);
      if (res.success) toast.success("Quotation downloaded");
      else toast.error(res.message || "Failed to download quotation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      height={42}
      borderRadius={10}
      borderWidth={1}
      borderColor="$inputBorderColor"
      backgroundColor="transparent"
      pressStyle={{ opacity: 0.8 }}
      disabled={disabled || loading}
      opacity={disabled ? 0.5 : 1}
      onPress={onPress}
      icon={<Download size={16} color="#4b5563" />}
    >
      <Text fontSize="$3" fontWeight="600" color="$color">
        {loading ? "Downloading..." : "Download PDF"}
      </Text>
    </Button>
  );
}

export function QuotationView({
  inquiryId,
  onAdd,
}: {
  inquiryId: string;
  onAdd: () => void;
}) {
  const { items, ...state } = useResource<QuotationItem>(
    inquiryId,
    "quotations",
  );

  return (
    <YStack gap="$3">
      <AddButton label="Add Quotation" onPress={onAdd} />
      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No quotations yet"
      >
        {items.map((quotation) => {
          const status = quotation.approval_status ?? "";
          const total = (quotation.quotation_vehicles ?? []).reduce(
            (sum, line) => sum + quotationLineTotal(line),
            0,
          );
          const rows = [
            {
              label: "Status",
              value: (
                <StatusBadge status={status} label={APPROVAL_LABEL[status]} />
              ),
            },
            { label: "Total", value: money(total) },
            { label: "Signatory", value: dash(quotation.signatory_name) },
            { label: "Bank", value: dash(quotation.customer_display_name) },
            {
              label: "Vehicles",
              value: String(quotation.quotation_vehicles?.length ?? 0),
            },
            { label: "Created", value: date(quotation.created_at) },
            ...(status === "pending" && quotation.requested_approver_name
              ? [
                  {
                    label: "Requested",
                    value: quotation.requested_approver_name,
                  },
                ]
              : []),
            ...(status === "approved" && quotation.approved_by_name
              ? [{ label: "Approved By", value: quotation.approved_by_name }]
              : []),
          ];

          return (
            <UserDetailCard
              key={quotation.id}
              title={quotation.quotation_no || `Quotation #${quotation.id}`}
              rows={rows}
            >
              <YStack gap="$1">
                <Text fontSize="$3" fontWeight="600" color="$secondaryText">
                  Vehicles
                </Text>
                {(quotation.quotation_vehicles ?? []).map((line) => (
                  <Text key={line.id} fontSize="$3" color="$color">
                    {[
                      line.vehicle_name,
                      line.variant_name,
                      line.color_name,
                      line.model_year,
                    ]
                      .filter(Boolean)
                      .join(" ") || `Vehicle #${line.id}`}
                    {`  ·  ${money(line.vehicle_price)} × ${line.quantity ?? 1}`}
                    {Number(line.discount || 0)
                      ? `  −  ${money(line.discount)}`
                      : ""}
                  </Text>
                ))}
              </YStack>

              {quotation.terms_and_conditions ? (
                <YStack gap="$1">
                  <Text fontSize="$3" fontWeight="600" color="$secondaryText">
                    Terms & Conditions
                  </Text>
                  <Text fontSize="$3" color="$color">
                    {quotation.terms_and_conditions}
                  </Text>
                </YStack>
              ) : null}

              {quotation.remarks ? (
                <YStack gap="$1">
                  <Text fontSize="$3" fontWeight="600" color="$secondaryText">
                    Remarks
                  </Text>
                  <Text fontSize="$3" color="$color">
                    {quotation.remarks}
                  </Text>
                </YStack>
              ) : null}

              {quotation.rejection_reason ? (
                <YStack gap="$1">
                  <Text fontSize="$3" fontWeight="600" color="$secondaryText">
                    Rejection Reason
                  </Text>
                  <Text fontSize="$3" color="$color">
                    {quotation.rejection_reason}
                  </Text>
                </YStack>
              ) : null}

              <QuotationDownloadButton
                id={quotation.id}
                disabled={status !== "approved" && status !== "not_required"}
              />
            </UserDetailCard>
          );
        })}
      </ResourceList>
    </YStack>
  );
}

export function DocumentView({
  inquiryId,
  resourceKey = "documents",
  onAdd,
}: {
  inquiryId: string;
  resourceKey?: CustomerResourceKey;
  onAdd?: () => void;
}) {
  const { items, ...state } = useResource<DocumentItem>(inquiryId, resourceKey);

  return (
    <YStack gap="$3">
      {onAdd ? <AddButton label="Add Document" onPress={onAdd} /> : null}
      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No documents yet"
      >
        {items.map((doc) => {
          const filename = doc.doc
            ? doc.doc.split("/").pop() || `Document #${doc.id}`
            : `Document #${doc.id}`;
          return (
            <UserDetailCard
              key={doc.id}
              title={filename}
              rows={[
                {
                  label: "Type",
                  value: doc.is_sales_document ? "Sales document" : "Document",
                },
              ]}
            >
              {doc.doc ? (
                <TouchableOpacity
                  onPress={() =>
                    Linking.openURL(String(doc.doc)).catch(() => {})
                  }
                >
                  <Text fontSize="$3" color="$color" fontWeight="600">
                    Open document
                  </Text>
                </TouchableOpacity>
              ) : null}
            </UserDetailCard>
          );
        })}
      </ResourceList>
    </YStack>
  );
}

const money = (value: unknown): string => formatNpr(value);

const errorText = (error: unknown, fallback: string): string =>
  typeof error === "string" && error ? error : fallback;

const statusLabel = (status: string): string =>
  status ? status[0].toUpperCase() + status.slice(1) : "—";

// The customer row the drawer captured goes stale, so amounts are read fresh.
export function PaymentView({
  inquiryId,
  customer,
  onAdd,
}: {
  inquiryId: string;
  customer: Customer;
  onAdd: () => void;
}) {
  const { can } = useCrmPermissions();
  // The add form refreshes this redux sub-list; reload when it changes.
  const added = useResource<PaymentItem>(inquiryId, "payments");
  const { data, error, reload } = useLoad(async () => {
    const [inquiry, receipts] = await Promise.all([
      crmApi.get<Customer>(`/crm/inquiry/${inquiryId}/`),
      crmApi.list<PaymentItem>("/crm/payment-process/", {
        inquiry__id: inquiryId,
        page_size: 1000,
      }),
    ]);
    return { inquiry, items: receipts.results };
  }, inquiryId);

  const first = useRef(added.items);
  useEffect(() => {
    if (first.current === added.items) return;
    first.current = added.items;
    reload();
  }, [added.items, reload]);

  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { inquiry, items } = data;
  const deal = Number(inquiry.deal_amount ?? customer.deal_amount ?? 0);
  const paid = Number(inquiry.total_payments_made ?? 0);
  // deal_amount is already net of any discount.
  const remaining = Math.max(deal - paid, 0);
  const approved = inquiry.booking_approval_status === "approved";

  return (
    <YStack gap="$3">
      <UserDetailCard
        title="Payment Summary"
        rows={[
          { label: "Deal Amount", value: money(deal) },
          { label: "Total Paid", value: money(paid) },
          { label: "Remaining", value: money(remaining) },
          ...(paid > deal && deal > 0
            ? [{ label: "Unused Credit", value: money(paid - deal) }]
            : []),
        ]}
      />
      {!approved ? (
        <Text fontSize="$3" color="$secondaryText">
          Receipts can be added once the booking is approved.
        </Text>
      ) : can("paymentprocess", "add") ? (
        <AddButton label="Add Payment" onPress={onAdd} />
      ) : null}
      {items.length === 0 ? (
        <YStack paddingVertical="$10" alignItems="center">
          <Text color="$secondaryText">No payments yet</Text>
        </YStack>
      ) : null}
      {items.map((payment) => (
        <UserDetailCard
          key={payment.id}
          title={`${payment.payment_type_name || `Payment #${payment.id}`} · ${money(payment.amount)}`}
          rows={[
            { label: "Receipt Date", value: date(payment.receipt_date) },
            { label: "Mode", value: dash(payment.payment_mode_name) },
            { label: "Reference", value: dash(payment.payment_information) },
          ]}
        >
          {payment.description ? (
            <Text fontSize="$3" color="$secondaryText">
              {payment.description}
            </Text>
          ) : null}
          {payment.document ? (
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(String(payment.document)).catch(() => {})
              }
            >
              <Text fontSize="$3" color="$color" fontWeight="600">
                Open receipt
              </Text>
            </TouchableOpacity>
          ) : null}
        </UserDetailCard>
      ))}
    </YStack>
  );
}

// ─── Discount (web CRM/Inquiry/PaymentTabs/DiscountTabs) ──────────────────────
// One card: latest-request status + an amount field. A pending request is
// updated in place; otherwise a new one is raised (backend applies it straight
// away when the user may approve, else it pends).
export function DiscountView({ inquiryId }: { inquiryId: string }) {
  const dispatch = useAppDispatch();
  const { items, ...state } = useResource<DiscountRequestItem>(
    inquiryId,
    "discounts",
  );
  const [amount, setAmount] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const latest = items[0] ?? null;
  const status = latest?.status ?? null;
  const applied = status === "approved";

  useEffect(() => {
    if (state.loaded && !initialized) {
      setInitialized(true);
      if (latest) setAmount(String(latest.requested_discount_amount ?? ""));
    }
  }, [state.loaded, initialized, latest]);

  const submit = () => {
    const value = Number(amount);
    if (!amount.trim() || Number.isNaN(value) || value <= 0) {
      toast.error("Enter a valid discount amount");
      return;
    }
    setConfirmOpen(true);
  };

  const confirm = async () => {
    const value = Number(amount);
    setLoading(true);
    try {
      if (status === "pending" && latest) {
        await dispatch(
          updateInquiryDiscount({
            inquiryId,
            requestId: latest.id,
            amount: value,
          }),
        ).unwrap();
        toast.success("Discount amount updated");
      } else {
        const result = await dispatch(
          createInquiryDiscount({ inquiryId, amount: value }),
        ).unwrap();
        toast.success(
          result.applied
            ? "Discount applied successfully"
            : "Discount request submitted for approval",
        );
      }
      setConfirmOpen(false);
    } catch (error) {
      toast.error(errorText(error, "Failed to submit discount"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <YStack gap="$3">
      <UserDetailCard
        title="Discount"
        rows={[
          {
            label: "Status",
            value: status ? <StatusBadge status={status} /> : "No request",
          },
          {
            label: "Requested",
            value: latest ? money(latest.requested_discount_amount) : "—",
          },
          {
            label: "Approved",
            value: latest ? money(latest.given_discount_amount) : "—",
          },
        ]}
      />

      {!applied ? (
        <YStack gap="$2">
          <Text fontSize="$3" fontWeight="500" color="$color">
            Discount Amount
          </Text>
          <AppInput
            placeholder="Enter discount amount (NPR)"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <Button
            height={48}
            backgroundColor="$primary"
            borderRadius={12}
            pressStyle={{ opacity: 0.8 }}
            onPress={submit}
          >
            <Text color="white" fontWeight="600">
              {status === "pending" ? "Update Discount" : "Request Discount"}
            </Text>
          </Button>
        </YStack>
      ) : null}

      <ResourceList
        {...state}
        empty={items.length === 0}
        emptyText="No discount requests yet"
      >
        {items.map((item) => (
          <UserDetailCard
            key={item.id}
            title={statusLabel(item.status)}
            rows={[
              {
                label: "Requested",
                value: money(item.requested_discount_amount),
              },
              { label: "Approved", value: money(item.given_discount_amount) },
              { label: "Date", value: date(item.created_at) },
            ]}
          >
            {item.remarks ? (
              <Text fontSize="$3" color="$secondaryText">
                {item.remarks}
              </Text>
            ) : null}
          </UserDetailCard>
        ))}
      </ResourceList>

      <GenericModal
        isOpen={confirmOpen}
        variant="confirmCancel"
        title={status === "pending" ? "Update Discount" : "Request Discount"}
        description={
          status === "pending"
            ? `Update the requested discount to ${money(Number(amount))}?`
            : `Request a discount of ${money(Number(amount))}? It applies immediately if you can approve discounts, otherwise it needs approval first.`
        }
        confirmText={status === "pending" ? "Update" : "Request"}
        loading={loading}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirm}
      />
    </YStack>
  );
}

// ─── Stock Sales (web CRM/Inquiry/PaymentTabs/StockSalesTabs) ─────────────────
// One slot per ordered unit. Pick matching stock for a unit, add accessories,
// then submit a sales-assignment request (approval delivers the unit).
interface UnitSlot {
  key: string;
  line: any;
  number: number;
  state: "delivered" | "pending" | "unassigned";
  salesVehicle: any;
  request: any;
}

function buildUnitSlots(
  lines: any[],
  salesVehicles: any[],
  pending: any[],
): UnitSlot[] {
  const slots: UnitSlot[] = [];
  for (const line of lines) {
    const sold = salesVehicles.filter(
      (v) => v.deal_line_item === line.id && !v.is_cancelled,
    );
    const waiting = pending.filter((r) => r.deal_line_item === line.id);
    for (let i = 0; i < line.quantity; i++) {
      const salesVehicle = sold[i] ?? null;
      const request = salesVehicle ? null : (waiting[i - sold.length] ?? null);
      slots.push({
        key: `${line.id}-${i + 1}`,
        line,
        number: slots.length + 1,
        state: salesVehicle ? "delivered" : request ? "pending" : "unassigned",
        salesVehicle,
        request,
      });
    }
  }
  return slots;
}

const UNIT_STATE = {
  delivered: "Delivered",
  pending: "Pending approval",
  unassigned: "Unassigned",
};

async function loadOrder(inquiryId: string) {
  const [inquiry, sales, requests, accessories, discounts] = await Promise.all([
    crmApi.get<any>(`/crm/inquiry/${inquiryId}/`),
    crmApi.list<any>("/crm/sales/", { inquiry__id: inquiryId }),
    crmApi.list<any>("/crm/sales-assignment-request/", {
      inquiry: inquiryId,
      ordering: "-created_at",
    }),
    // The filter is `inquiry__id`; a plain `inquiry` param is ignored.
    crmApi.list<any>("/crm/sales-accessory/", {
      inquiry__id: inquiryId,
      page_size: 1000,
    }),
    crmApi.get<any[]>(`/crm/inquiry/${inquiryId}/discount_requests/`),
  ]);
  return {
    inquiry,
    sale: sales.results.find((s) => s.status !== "cancelled") ?? null,
    requests: requests.results,
    accessories: accessories.results,
    discount:
      Number(
        (discounts ?? []).find((d) => d.status === "approved")
          ?.given_discount_amount,
      ) || 0,
  };
}

export function StockSalesView({
  inquiryId,
}: {
  inquiryId: string;
  customer: Customer;
}) {
  const { can } = useCrmPermissions();
  const { data, error, reload } = useLoad(
    () => loadOrder(inquiryId),
    inquiryId,
  );
  const [slotKey, setSlotKey] = useState<string | null>(null);

  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { inquiry, sale, requests, accessories, discount } = data;
  const slots = buildUnitSlots(
    inquiry.deal_line_items ?? [],
    sale?.sales_vehicles ?? [],
    requests.filter((r) => r.status === "pending"),
  );
  const slot =
    slots.find((s) => s.key === slotKey) ??
    slots.find((s) => s.state === "unassigned") ??
    slots[0] ??
    null;
  // Newest first, so this is the latest rejection.
  const rejected = requests.find((r) => r.status === "rejected");
  const deal = Number(inquiry.deal_amount ?? 0);
  const paid = Number(inquiry.total_payments_made ?? 0);
  const approved = inquiry.booking_approval_status === "approved";

  return (
    <YStack gap="$3">
      <InfoCard
        title="Order summary"
        rows={[
          ["Deal amount", money(deal)],
          ["Discount", money(discount)],
          ["Paid", money(paid)],
          // deal_amount is already net of the discount.
          ["Remaining", money(Math.max(deal - paid, 0))],
          ...(paid > deal && deal > 0
            ? ([["Unused credit", money(paid - deal)]] as [string, string][])
            : []),
          [
            "Delivered",
            `${slots.filter((s) => s.state === "delivered").length} of ${slots.length}`,
          ],
        ]}
      />

      {slots.length === 0 ? (
        <Text color="$secondaryText" textAlign="center">
          No vehicle lines on this booking.
        </Text>
      ) : null}
      {slots.map((s) => (
        <TouchableOpacity key={s.key} onPress={() => setSlotKey(s.key)}>
          <YStack
            padding="$3"
            gap="$1"
            borderRadius="$4"
            borderWidth={1}
            borderColor={s.key === slot?.key ? "$primary" : "$outline"}
          >
            <Text fontSize="$3" fontWeight="700" color="$color">
              Unit {s.number} · {s.line.vehicle_name ?? "N/A"}
            </Text>
            <Text fontSize="$2" color="$secondaryText">
              {[s.line.variant_name, s.line.color_name]
                .filter(Boolean)
                .join(" · ")}
              {"  —  "}
              {UNIT_STATE[s.state]}
            </Text>
          </YStack>
        </TouchableOpacity>
      ))}

      {rejected && slot?.state === "unassigned" ? (
        <Text fontSize="$3" color="$error">
          A previous sales assignment was rejected
          {rejected.rejection_reason ? `: ${rejected.rejection_reason}` : "."}
        </Text>
      ) : null}

      {slot?.state === "delivered" ? (
        <InfoCard
          title="Stock information"
          rows={[
            ...vehicleRows(slot.salesVehicle.vehicle_details),
            ["Customer Price", money(slot.salesVehicle.actual_price)],
            ["Discount", money(slot.salesVehicle.discount_amount)],
            ["Delivered on", formatShortDay(slot.salesVehicle.created_at)],
          ]}
        />
      ) : slot?.state === "pending" ? (
        <InfoCard
          title="Pending approval"
          rows={[
            ...vehicleRows(slot.request.vehicle_details),
            ["Customer Price", money(slot.line.unit_price)],
            ["Discount", money(slot.line.discount_per_unit ?? 0)],
            [
              "Registration Number",
              slot.request.registration_data?.registration_number ||
                "Not recorded",
            ],
            ["Sales Person", slot.request.sales_person_name],
            ["Sales Date", slot.request.sales_date],
          ]}
        />
      ) : slot && !approved ? (
        <Text fontSize="$3" color="$secondaryText">
          Stock can be assigned once the booking is approved.
        </Text>
      ) : slot ? (
        <AssignUnit
          key={slot.key}
          inquiryId={inquiryId}
          dealerId={inquiry.dealer?.id ?? inquiry.dealer}
          line={slot.line}
          canAssign={can("sales", "add")}
          onDone={reload}
        />
      ) : null}

      {sale ? (
        <UserDetailCard title="Accessories & Documents">
          {accessories.length > 0 ? (
            accessories.map((a) => (
              <Text key={a.id} fontSize="$3" color="$color">
                {a.sparepart_name ?? `Accessory #${a.id}`}
                {a.part_code ? ` (${a.part_code})` : ""}
              </Text>
            ))
          ) : (
            <Text fontSize="$3" color="$secondaryText">
              No accessories assigned
            </Text>
          )}
          <DeliverySheetButton saleId={sale.id} name={inquiry.inq_no} />
        </UserDetailCard>
      ) : null}
    </YStack>
  );
}

const vehicleRows = (details: any): [string, string][] => [
  ["Vehicle", dash(details?.vehicle_name)],
  ["Variant", dash(details?.variant)],
  ["Color", dash(details?.color)],
  ["Chassis No", dash(details?.chassis_number)],
  ["Manufacturing Year", dash(details?.manufacturing_year)],
  ["Vehicle Type", dash(details?.vehicle_type)],
];

function DeliverySheetButton({
  saleId,
  name,
}: {
  saleId: number;
  name?: string | null;
}) {
  const [loading, setLoading] = useState(false);
  const download = async () => {
    setLoading(true);
    const res = await downloadAndShareFile(
      `/crm/sales/${saleId}/download-delivery-sheet-pdf/`,
      pdfName("delivery_sheet", name ?? saleId),
    );
    setLoading(false);
    if (!res.success)
      toast.error(res.message || "Failed to load delivery sheet");
  };
  return (
    <ActionButton
      label="Delivery Sheet"
      tone="outline"
      loading={loading}
      onPress={download}
    />
  );
}

function AssignUnit({
  inquiryId,
  dealerId,
  line,
  canAssign,
  onDone,
}: {
  inquiryId: string;
  dealerId: number | null;
  line: any;
  canAssign: boolean;
  onDone: () => void;
}) {
  // Stock matching this unit's booked spec only.
  const stock = useLoad(async () => {
    if (!dealerId || line.vehicle == null) return [];
    const page = await crmApi.list<any>("/available-dealer-stock/", {
      status: "STOCK",
      dealer_id: dealerId,
      dms_vehicle: line.vehicle,
    });
    return page.results;
  }, `${dealerId}-${line.vehicle}`);

  const [spareParts, setSpareParts] = useState<MasterSparePart[]>([]);
  const [stockId, setStockId] = useState("");
  const [rows, setRows] = useState([{ rowId: 1, sparepart: "" }]);
  const rowCounter = useRef(1);
  const [salesPersonId, setSalesPersonId] = useState("");
  const [salesDate, setSalesDate] = useState(() => formatDateValue(new Date()));
  const [registration, setRegistration] = useState(() => emptyRegistration());
  const [showRegistration, setShowRegistration] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const employees = useEmployees(true);

  useEffect(() => {
    let active = true;
    masterApi.fetchSpareParts().then((res) => {
      if (active && res.success && res.data) setSpareParts(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const selected = (stock.data ?? []).find((s) => String(s.id) === stockId);
  const vehicle = selected?.dms_vehicle;
  const price = vehicle?.vehicle_price?.[0];

  const stockOptions: DropdownOption[] = (stock.data ?? []).map((s) => {
    const type = (
      s.vehicle_type ||
      s.dms_vehicle?.vehicle_type ||
      ""
    ).toUpperCase();
    const id =
      type === "EV" ? s.frame_no || s.chassis_no : s.chassis_no || s.frame_no;
    return { value: String(s.id), label: id || `Stock #${s.id}` };
  });

  const submit = () => {
    if (!stockId) return toast.error("Select a stock");
    if (!salesPersonId) return toast.error("Select a sales person");
    if (showRegistration) {
      const problem = registrationError(registration);
      if (problem) return toast.error(problem);
    }
    setConfirmOpen(true);
  };

  const confirm = async () => {
    setSubmitting(true);
    try {
      // No discount_request: the unit's discount comes from its booking line.
      await crmApi.send("/crm/sales-assignment-request/", {
        inquiry: Number(inquiryId),
        dealer_stock_vehicle: Number(stockId),
        sales_person: Number(salesPersonId),
        sales_date: salesDate,
        deal_line_item: line.id,
        ...(showRegistration
          ? {
              registration_info: JSON.stringify(registrationBody(registration)),
            }
          : {}),
      });
      // The request's `accessories` field takes dealer inventory, not spare
      // parts, so these are saved separately once the request has succeeded.
      const results = await Promise.allSettled(
        rows
          .filter((r) => r.sparepart)
          .map((r) =>
            crmApi.send("/crm/sales-accessory/", {
              inquiry: Number(inquiryId),
              sparepart: Number(r.sparepart),
            }),
          ),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed) {
        toast.error(
          `Assignment submitted, but ${failed} accessory(ies) could not be saved`,
        );
      } else {
        toast.success("Sales assignment submitted — pending approval");
      }
      setConfirmOpen(false);
      onDone();
    } catch (e) {
      setConfirmOpen(false);
      toast.error(apiError(e, "Failed to submit sales assignment"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <YStack gap="$3">
      <Dropdown
        label="Delivery Stock"
        required
        placeholder={stock.data ? "Select stock" : "Loading stock..."}
        options={stockOptions}
        value={stockId}
        onChange={setStockId}
        loading={!stock.data && !stock.error}
      />
      {stock.error ? (
        <LoadState error={stock.error} onRetry={stock.reload} />
      ) : stock.data && !stock.data.length ? (
        <Text fontSize="$3" color="$secondaryText">
          No stock matches{" "}
          {[
            line.vehicle_name,
            line.variant_name,
            line.color_name,
            line.manufacturing_year,
          ]
            .filter(Boolean)
            .join(" · ")}
          .
        </Text>
      ) : null}

      {selected ? (
        <InfoCard
          title="Stock information"
          rows={[
            ["Vehicle", vehicle?.vehicle?.name],
            ["Variant", vehicle?.variant?.name],
            ["Color", vehicle?.color?.name],
            ["Manufacturing Year", vehicle?.manufacturing_year],
            ["Vehicle Type", vehicle?.vehicle_type ?? selected.vehicle_type],
            ["Dealer Price", money(price?.dealer_price)],
            ["Customer Price", money(price?.customer_price ?? line.unit_price)],
            ...(line.discount_per_unit
              ? ([["Discount", `- ${money(line.discount_per_unit)}`]] as [
                  string,
                  string,
                ][])
              : []),
          ]}
        />
      ) : null}

      <UserDetailCard title="Assign Accessories">
        <YStack gap="$2">
          {rows.map((row) => (
            <XStack key={row.rowId} gap="$2" alignItems="center">
              <YStack flex={1}>
                <Dropdown
                  placeholder="Select spare part"
                  options={spareParts.map((sp) => ({
                    label: `${sp.name} | ${sp.part_code}`,
                    value: String(sp.id),
                  }))}
                  value={row.sparepart}
                  onChange={(value) =>
                    setRows((prev) =>
                      prev.map((r) =>
                        r.rowId === row.rowId ? { ...r, sparepart: value } : r,
                      ),
                    )
                  }
                />
              </YStack>
              <TouchableOpacity
                disabled={rows.length === 1}
                onPress={() =>
                  setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))
                }
                hitSlop={8}
              >
                <Text
                  color={rows.length === 1 ? "$secondaryText" : "$error"}
                  fontWeight="600"
                >
                  Remove
                </Text>
              </TouchableOpacity>
            </XStack>
          ))}
          <TouchableOpacity
            onPress={() =>
              setRows((prev) => [
                ...prev,
                { rowId: ++rowCounter.current, sparepart: "" },
              ])
            }
          >
            <Text color="$primary" fontWeight="600">
              + Add Row
            </Text>
          </TouchableOpacity>
        </YStack>
      </UserDetailCard>

      <TouchableOpacity onPress={() => setShowRegistration((v) => !v)}>
        <Text color="$primary" fontWeight="600">
          {showRegistration
            ? "Remove registration"
            : "+ Record registration (optional)"}
        </Text>
      </TouchableOpacity>
      {showRegistration ? (
        <RegistrationFields value={registration} onChange={setRegistration} />
      ) : null}

      <Dropdown
        label="Sales Person"
        required
        placeholder={employees.loading ? "Loading..." : "Select sales person"}
        options={employees.options}
        value={salesPersonId}
        onChange={setSalesPersonId}
        disabled={employees.loading}
        loading={employees.loading}
        loadingMore={employees.loadingMore}
        onEndReached={employees.loadMore}
      />
      <DateField label="Sales Date" value={salesDate} onChange={setSalesDate} />

      {canAssign ? (
        <ActionButton
          label="Assign Stock"
          loading={submitting}
          onPress={submit}
        />
      ) : null}

      <GenericModal
        isOpen={confirmOpen}
        variant="confirmCancel"
        title="Assign Stock"
        description={
          line.discount_per_unit
            ? `This unit has an approved discount of ${money(line.discount_per_unit)}. It will be applied to this sale.`
            : "This submits the stock assignment for approval."
        }
        confirmText="Assign Stock"
        loading={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirm}
      />
    </YStack>
  );
}
