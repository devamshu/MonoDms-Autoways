import { ComponentProps, ReactNode, useEffect, useMemo, useState } from "react";
import { Text, XStack, YStack } from "tamagui";
import {
  Calendar,
  CalendarCheck,
  Car,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  Ban,
  Lock,
  LockOpen,
  ThumbsDown,
  MessageSquare,
  Package,
  Pencil,
  Shuffle,
  StickyNote,
  Tag,
  Truck,
  XCircle,
  Wallet,
  List,
} from "lucide-react-native";
import { Badge, getBadgeVariant } from "../../../components/custom/badge";
import {
  ActionSections,
  type ActionItem,
} from "../../../components/custom/crm/actionMenu";
import { CustomerDetailScreen } from "./CustomerDetailScreen";
import {
  DiscountView,
  DocumentView,
  NotesView,
  PaymentView,
  QuotationView,
  StatusView,
  StockSalesView,
  TestDriveView,
} from "./views";
import {
  AddDealStatusForm,
  AddNoteForm,
  AddPaymentForm,
  AddQuotationForm,
  AddSalesDocumentForm,
  AddTestDriveForm,
  BookForm,
  ChangeKindForm,
  EditCustomerForm,
  ReviewForm,
} from "./forms";
import { GenericModal } from "../../../components/custom/model/genericModal";
import { cancelInquiryKindChange } from "../../features/customer/store/customer.thunks";
import { crmApi, errorText } from "../../features/crm/api";
import {
  useCrmPermissions,
  type CrmPermissions,
} from "../../features/crm/permissions";
import { PanelBody, ReasonForm } from "../../../components/custom/crm/panel";
import { LeadFollowups, ReopenForm } from "./leadActions";
import { BookingDetail } from "../../booking/BookingDetail";
import { DeliveryDetail } from "../../delivery/DeliveryDetail";
import { toast } from "../../../components/custom/toast";
import { formatNpr } from "../../utils/format/format";
import { clearCustomerResources } from "../../features/customer/store/customer.slice";
import { useAppDispatch } from "../../../../../app/features/hooks";
import { useSlideOpen } from "../../../../../components/auth/slideOpen";
import type { Customer } from "../../features/customer/types";

const LOST_REASONS = [
  { label: "Not Interested", value: "not_interested" },
  { label: "Price Too High", value: "price_too_high" },
  { label: "Bought Elsewhere", value: "bought_elsewhere" },
  { label: "Unresponsive", value: "unresponsive" },
  { label: "Missed Lost", value: "missed_lost" },
  { label: "Other", value: "other" },
];

const CLOSE_REASONS = [
  { label: "Invalid", value: "invalid" },
  { label: "Duplicate", value: "duplicate" },
  { label: "Fake Inquiry", value: "fake_inquiry" },
];

const resolveStatus = (customer: Customer): string =>
  (customer.status ?? "open").toLowerCase();

const titleCase = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

const PENDING = "Pending approval";
const retry = (rejected: boolean) =>
  rejected ? "Last request was rejected" : undefined;

type ConfirmKey = "closure" | "cancelKind";

type ActionKey =
  | ConfirmKey
  | "details"
  | "edit"
  | "activity"
  | "notes"
  | "status"
  | "testDrive"
  | "quotation"
  | "documents"
  | "review"
  | "book"
  | "viewBooking"
  | "viewDelivery"
  | "cancelBooking"
  | "payment"
  | "discount"
  | "salesDocuments"
  | "stockSales"
  | "markLost"
  | "closeLead"
  | "cancelSale"
  | "reopen"
  | "changeKind";

interface ActionSection {
  title: string;
  items: ActionItem<ActionKey>[];
}

interface InquiryPermissions {
  isAdmin: boolean;
  can: CrmPermissions["can"];
}

function buildSections(
  customer: Customer,
  perms: InquiryPermissions,
): ActionSection[] {
  const status = resolveStatus(customer);
  const isDead = status === "closed" || status === "lost";
  const bookingApproval = customer.booking_approval_status ?? null;
  const canView = perms.can("inquiry", "view");
  const canAct = perms.isAdmin || canView;

  const item = (
    key: ActionKey,
    label: string,
    Icon: typeof Eye,
    info?: string,
    enabled = true,
  ): ActionItem<ActionKey> => ({ key, label, Icon, info, enabled });

  /** A request action that is inert while an earlier request is pending. */
  const request = (
    key: ActionKey,
    label: string,
    Icon: typeof Eye,
    state?: { status: string } | null,
  ) =>
    state?.status === "pending"
      ? item(key, label, Icon, PENDING, false)
      : item(key, label, Icon, retry(state?.status === "rejected"));

  const lead = [item("details", "View Details", Eye)];
  if (
    !isDead &&
    (perms.isAdmin || perms.can("inquiry", "change")) &&
    status !== "sold" &&
    (perms.isAdmin || status !== "booked")
  ) {
    lead.push(item("edit", "Edit Customer", Pencil));
  }
  if (isDead && (perms.isAdmin || perms.can("inquiry", "can_reopen_inquiry"))) {
    lead.push(item("reopen", "Reopen Inquiry", LockOpen));
  }

  // Order and conditions match the row icons in web CRM/Inquiry.
  const pipeline: ActionItem<ActionKey>[] = [];
  const bookingId = customer.active_booking_detail?.id;
  const isBooked = !!customer.is_booked;

  if (!isDead) {
    pipeline.push(item("review", "Write Review", MessageSquare));

    if (!isBooked) {
      if (bookingApproval === "pending") {
        // Edit and withdraw live on the booking itself.
        if (bookingId != null) {
          pipeline.push(
            item("viewBooking", "Booking Pending Approval", Calendar),
          );
        }
      } else if (bookingApproval == null || bookingApproval === "rejected") {
        pipeline.push(
          item(
            "book",
            "Perform Booking",
            Calendar,
            bookingApproval === "rejected"
              ? `Rejected${customer.booking_rejection_reason ? `: ${customer.booking_rejection_reason}` : ""}`
              : undefined,
          ),
        );
      }
    }

    if (status === "sold" && canAct) {
      const deal =
        customer.deal_amount != null ? Number(customer.deal_amount) : null;
      if (deal != null && Number(customer.total_payments_made ?? 0) >= deal) {
        pipeline.push(
          request("closure", "Request Closure", Lock, customer.pending_closure),
        );
      }
    }

    if (status === "open" && canAct) {
      pipeline.push(
        request(
          "markLost",
          "Mark as Lost",
          ThumbsDown,
          customer.pending_mark_lost,
        ),
        request(
          "closeLead",
          "Close Inquiry",
          XCircle,
          customer.pending_closure,
        ),
      );
    }

    if (status === "booked") {
      if (bookingId != null) {
        pipeline.push(item("viewBooking", "View Booking", CalendarCheck));
      }
      if (canAct) {
        pipeline.push(
          request(
            "cancelBooking",
            "Cancel Booking",
            Ban,
            customer.pending_booking_cancellation,
          ),
        );
      }
    }

    if (status === "sold") {
      if (customer.sales_id != null) {
        pipeline.push(item("viewDelivery", "View Delivery", Truck));
      }
      if (canAct) {
        pipeline.push(
          request(
            "cancelSale",
            "Request Sale Cancellation",
            Ban,
            customer.pending_sale_cancellation,
          ),
        );
      }
    }
  }

  // On the web the kind is changed from its column, on every tab but Sold.
  if (status !== "sold" && canView) {
    pipeline.push(
      customer.pending_kind_change?.status === "pending"
        ? item("cancelKind", "Cancel Kind Change", Shuffle, PENDING)
        : item(
            "changeKind",
            "Change Kind",
            Shuffle,
            retry(customer.pending_kind_change?.status === "rejected"),
          ),
    );
  }

  const sections: ActionSection[] = [{ title: "Customer", items: lead }];
  if (pipeline.length) sections.push({ title: "Pipeline", items: pipeline });

  // Record and payment entries follow the web's tab permissions.
  const viewable = (entries: [string | null, ActionItem<ActionKey>][]) =>
    entries
      .filter(([model]) => !model || perms.can(model, "view"))
      .map(([, entry]) => entry);

  if (!isDead && isBooked) {
    sections.push({
      title: "Payments",
      items: viewable([
        ["paymentprocess", item("payment", "Payments", Wallet)],
        ["discountrequest", item("discount", "Discount", Tag)],
        [null, item("salesDocuments", "Documents", FolderOpen)],
        ["sales", item("stockSales", "Stock Sales", Package)],
      ]),
    });
  }

  sections.push({
    title: "Records",
    items: viewable([
      ["followup", item("activity", "Follow-ups", Calendar)],
      ["inquirynote", item("notes", "Notes", StickyNote)],
      ["dealstatus", item("status", "Deal Status", List)],
      ["testdrives", item("testDrive", "Test Drive", Car)],
      ["quotation", item("quotation", "Quotation", FileText)],
      [null, item("documents", "Documents", Folder)],
    ]),
  });

  return sections;
}

const CONFIRM: Record<
  ConfirmKey,
  { title: string; text: string; button: string }
> = {
  closure: {
    title: "Request Inquiry Closure",
    text: "Closure applies at once if you can approve closures, otherwise it waits for approval.",
    button: "Request Close",
  },
  cancelKind: {
    title: "Cancel Kind Change",
    text: "This will discard the pending kind change request for this inquiry.",
    button: "Cancel Request",
  },
};

// The action menu and everything it opens live on the shared slide-over stack,
// so each sub-view slides in on top and the header back-arrow returns to the
// menu (or the list it came from) with no per-view bookkeeping.
export function CustomerActionScreen({
  customer,
  onChanged,
}: {
  customer: Customer;
  onChanged?: () => void;
}) {
  const dispatch = useAppDispatch();
  const { open, close, pop } = useSlideOpen();
  const [confirmAction, setConfirmAction] = useState<ConfirmKey | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Fresh reads for each customer the menu is opened for.
  useEffect(() => {
    dispatch(clearCustomerResources());
  }, [customer.id, dispatch]);

  const perms = useCrmPermissions();

  const sections = buildSections(customer, perms);

  const status = resolveStatus(customer);

  const id = String(customer.id);
  // Stable across re-renders: the test-drive form reloads stock when it changes.
  const dmsVehicleIds = useMemo(
    () => (customer.vehicle_details ?? []).map((v) => v.id),
    [customer.vehicle_details],
  );

  // Push a scrolling sub-view on top of the menu.
  const push = (node: ReactNode, title: string) =>
    open(<PanelBody>{node}</PanelBody>, title, { push: true });

  // A write that changes the row closes the whole flow and refreshes the list;
  // a write that only appends to a list steps back to that list (`pop`).
  const finish = () => {
    onChanged?.();
    close();
  };

  // Request actions that only need a reason. The server's message says whether
  // it applied at once or now waits for approval.
  const pushReason = (
    title: string,
    path: string,
    {
      body,
      ...form
    }: Omit<ComponentProps<typeof ReasonForm>, "onSubmit"> & {
      body: (values: { reason: string; option: string }) => object;
    },
  ) =>
    push(
      <ReasonForm
        {...form}
        onSubmit={async (values) => {
          const result = await crmApi.send(
            `/crm/inquiry/${id}/${path}/`,
            body(values),
          );
          toast.success(result.message ?? "Request submitted");
          finish();
        }}
      />,
      title,
    );

  const handleAction = (key: ActionKey) => {
    switch (key) {
      case "details":
        open(<CustomerDetailScreen id={id} />, "Customer Details", {
          push: true,
        });
        return;
      case "edit":
        push(
          <EditCustomerForm
            inquiryId={id}
            customer={customer}
            onDone={finish}
          />,
          "Edit Customer",
        );
        return;
      case "activity":
        push(<LeadFollowups customer={customer} />, "Follow-ups");
        return;
      case "notes":
        push(
          <NotesView
            inquiryId={id}
            onAdd={() =>
              push(<AddNoteForm inquiryId={id} onDone={pop} />, "Add Note")
            }
          />,
          "Notes",
        );
        return;
      case "status":
        push(
          <StatusView
            inquiryId={id}
            onAdd={() =>
              push(
                <AddDealStatusForm inquiryId={id} onDone={pop} />,
                "Add Deal Status",
              )
            }
          />,
          "Deal Status",
        );
        return;
      case "testDrive":
        push(
          <TestDriveView
            inquiryId={id}
            onAdd={() =>
              push(
                <AddTestDriveForm
                  inquiryId={id}
                  dealerId={customer.dealer}
                  dmsVehicleIds={dmsVehicleIds}
                  onDone={pop}
                />,
                "Schedule Test Drive",
              )
            }
          />,
          "Test Drive",
        );
        return;
      case "quotation":
        push(
          <QuotationView
            inquiryId={id}
            onAdd={() =>
              push(
                <AddQuotationForm inquiryId={id} onDone={pop} />,
                "Add Quotation",
              )
            }
          />,
          "Quotation",
        );
        return;
      case "documents":
        push(
          <DocumentView
            inquiryId={id}
            onAdd={() =>
              push(
                <AddSalesDocumentForm
                  inquiryId={id}
                  onDone={pop}
                  defaultIsSalesDocument={false}
                />,
                "Add Document",
              )
            }
          />,
          "Documents",
        );
        return;
      case "payment":
        push(
          <PaymentView
            inquiryId={id}
            customer={customer}
            onAdd={() =>
              push(
                <AddPaymentForm inquiryId={id} onDone={pop} />,
                "Add Payment",
              )
            }
          />,
          "Payments",
        );
        return;
      case "discount":
        push(<DiscountView inquiryId={id} />, "Discount");
        return;
      case "salesDocuments":
        push(
          <DocumentView
            inquiryId={id}
            resourceKey="salesDocuments"
            onAdd={() =>
              push(
                <AddSalesDocumentForm inquiryId={id} onDone={pop} />,
                "Add Document",
              )
            }
          />,
          "Sales Documents",
        );
        return;
      case "stockSales":
        push(
          <StockSalesView inquiryId={id} customer={customer} />,
          "Stock Sales",
        );
        return;
      case "review":
        push(<ReviewForm inquiryId={id} customer={customer} />, "Write Review");
        return;
      case "changeKind":
        push(
          <ChangeKindForm inquiryId={id} customer={customer} onDone={finish} />,
          "Change Kind",
        );
        return;
      case "book":
        push(<BookForm inquiryId={id} onDone={finish} />, "Perform Booking");
        return;
      case "viewBooking":
        open(
          <PanelBody>
            <BookingDetail
              id={customer.active_booking_detail!.id}
              onChanged={onChanged}
            />
          </PanelBody>,
          "Booking Details",
          { push: true },
        );
        return;
      case "viewDelivery":
        open(
          <PanelBody>
            <DeliveryDetail
              id={customer.sales_id!}
              inquiryStatus="sold"
              onChanged={onChanged}
            />
          </PanelBody>,
          "Delivery Details",
          { push: true },
        );
        return;
      case "reopen":
        push(
          <ReopenForm inquiryId={customer.id} onDone={finish} />,
          "Reopen Inquiry",
        );
        return;
      case "markLost":
        pushReason("Mark as Lost", "request-mark-lost", {
          submitLabel: "Mark as Lost",
          optionsLabel: "Lost Reason",
          options: LOST_REASONS,
          label: "Remarks",
          body: ({ option, reason }) => ({
            lost_reason: option,
            remarks: reason,
          }),
        });
        return;
      case "closeLead":
        pushReason("Close Inquiry", "request-closure", {
          submitLabel: "Close Inquiry",
          optionsLabel: "Close Reason",
          options: CLOSE_REASONS,
          label: "Remarks",
          required: false,
          body: ({ option, reason }) => ({
            close_reason: option,
            ...(reason ? { remarks: reason } : {}),
          }),
        });
        return;
      case "cancelBooking":
        pushReason("Cancel Booking", "request-booking-cancellation", {
          submitLabel: "Request Cancellation",
          body: ({ reason }) => ({ reason }),
        });
        return;
      case "cancelSale":
        pushReason("Cancel Sale", "request-sale-cancellation", {
          submitLabel: "Request Cancellation",
          body: ({ reason }) => ({ reason }),
        });
        return;
      case "closure":
      case "cancelKind":
        setConfirmAction(key);
        return;
    }
  };

  const runConfirmAction = async () => {
    setConfirmLoading(true);
    try {
      if (confirmAction === "cancelKind") {
        await dispatch(
          cancelInquiryKindChange({ inquiryId: customer.id }),
        ).unwrap();
        toast.success("Kind change request cancelled");
        setConfirmAction(null);
        finish();
        return;
      }
      const result = await crmApi.send(`/crm/inquiry/${id}/request-closure/`, {
        close_reason: "completed",
      });
      toast.success(result.message ?? "Done");
      setConfirmAction(null);
      finish();
    } catch (error) {
      toast.error(
        typeof error === "string" && error ? error : errorText(error),
      );
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <>
      <PanelBody>
        <YStack
          gap="$2"
          paddingBottom="$3"
          marginBottom="$2"
          borderBottomWidth={1}
          borderBottomColor="$outline"
        >
          <Text fontSize="$3" color="$secondaryText">
            {customer.inq_no ? `Inquiry ${customer.inq_no}` : "Inquiry"}
          </Text>
          <XStack gap="$2" alignItems="center" flexWrap="wrap">
            {customer.kind_name ? (
              <Badge
                label={customer.kind_name}
                variant={getBadgeVariant(customer.kind_name)}
              />
            ) : null}
            <Badge
              label={titleCase(status)}
              size="sm"
              variant={getBadgeVariant(status)}
            />
          </XStack>
        </YStack>

        <ActionSections sections={sections} onPress={handleAction} />
      </PanelBody>

      <GenericModal
        isOpen={confirmAction !== null}
        variant="confirmCancel"
        title={confirmAction ? CONFIRM[confirmAction].title : ""}
        description={
          confirmAction === "closure"
            ? `Deal Amount: ${formatNpr(customer.deal_amount)}\nTotal Paid: ${formatNpr(customer.total_payments_made ?? 0)}\n\n${CONFIRM.closure.text}`
            : confirmAction
              ? CONFIRM[confirmAction].text
              : ""
        }
        confirmText={confirmAction ? CONFIRM[confirmAction].button : "Confirm"}
        loading={confirmLoading}
        onCancel={() => setConfirmAction(null)}
        onConfirm={runConfirmAction}
      />
    </>
  );
}
