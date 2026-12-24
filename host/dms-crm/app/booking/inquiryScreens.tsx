import type { ReactNode } from "react";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { useAppDispatch } from "../../../../app/features/hooks";
import { PanelBody } from "../../components/custom/crm/panel";
import {
  AddPaymentForm,
  BookForm,
  ReviewForm,
} from "../customer/viewDetail/forms";
import {
  DiscountView,
  PaymentView,
  StockSalesView,
} from "../customer/viewDetail/views";
import { crmApi } from "../features/crm/api";
import { clearCustomerResources } from "../features/customer/store/customer.slice";
import type { Customer } from "../features/customer/types";
import { LoadState, useLoad } from "../features/crm/useLoad";

// Inquiry-level screens (shared with the customer action menu) opened from a
// booking or delivery, where only the inquiry id is known.

function WithInquiry({
  inquiryId,
  children,
}: {
  inquiryId: string;
  children: (customer: Customer) => ReactNode;
}) {
  const { data, error, reload } = useLoad(
    () => crmApi.get<Customer>(`/crm/inquiry/${inquiryId}/`),
    inquiryId,
  );
  return data ? children(data) : <LoadState error={error} onRetry={reload} />;
}

// Each pushed form reads `pop` from its own context: a captured one is stale.
function BookScreen({
  inquiryId,
  onDone,
}: {
  inquiryId: string;
  onDone?: () => void;
}) {
  const { pop } = useSlideOpen();
  return (
    <BookForm
      inquiryId={inquiryId}
      onDone={() => {
        pop();
        onDone?.();
      }}
    />
  );
}

function AddPaymentScreen({ inquiryId }: { inquiryId: string }) {
  const { pop } = useSlideOpen();
  return <AddPaymentForm inquiryId={inquiryId} onDone={pop} />;
}

function PaymentsScreen({ inquiryId }: { inquiryId: string }) {
  const { open } = useSlideOpen();
  return (
    <WithInquiry inquiryId={inquiryId}>
      {(customer) => (
        <PaymentView
          inquiryId={inquiryId}
          customer={customer}
          onAdd={() =>
            open(
              <PanelBody>
                <AddPaymentScreen inquiryId={inquiryId} />
              </PanelBody>,
              "Add Payment",
              { push: true },
            )
          }
        />
      )}
    </WithInquiry>
  );
}

export function useInquiryScreens() {
  const { open } = useSlideOpen();
  const dispatch = useAppDispatch();

  const push = (node: ReactNode, title: string) => {
    // The sub-lists are cached per key, not per inquiry.
    dispatch(clearCustomerResources());
    open(<PanelBody>{node}</PanelBody>, title, { push: true });
  };

  return {
    book: (inquiryId: string, title: string, onDone?: () => void) =>
      push(<BookScreen inquiryId={inquiryId} onDone={onDone} />, title),
    review: (inquiryId: string) =>
      push(
        <WithInquiry inquiryId={inquiryId}>
          {(customer) => (
            <ReviewForm inquiryId={inquiryId} customer={customer} />
          )}
        </WithInquiry>,
        "Review",
      ),
    payments: (inquiryId: string) =>
      push(<PaymentsScreen inquiryId={inquiryId} />, "Payments"),
    discount: (inquiryId: string) =>
      push(<DiscountView inquiryId={inquiryId} />, "Discount"),
    stockSales: (inquiryId: string) =>
      push(
        <WithInquiry inquiryId={inquiryId}>
          {(customer) => (
            <StockSalesView inquiryId={inquiryId} customer={customer} />
          )}
        </WithInquiry>,
        "Stock Sales",
      ),
  };
}
