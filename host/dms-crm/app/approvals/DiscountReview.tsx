import { useEffect } from "react";
import { YStack } from "tamagui";
import { useAppDispatch } from "../../../../app/features/hooks";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { ActionButton, PanelBody } from "../../components/custom/crm/panel";
import { DiscountDetailScreen } from "../discount/viewDetail/DiscountDetailScreen";
import { clearDiscounts } from "../features/discount/store/discount.slice";
import { fetchDiscountById } from "../features/discount/store/discount.thunks";
import { InquiryContext } from "./InquiryContext";

/**
 * The existing discount detail screen, loaded for this request (it reads the
 * store and fetches nothing itself), plus a way into the order behind it.
 */
export function DiscountReview({
  id,
  inquiryId,
}: {
  id: number;
  inquiryId: number;
}) {
  const dispatch = useAppDispatch();
  const { open } = useSlideOpen();

  useEffect(() => {
    // A row left in the store by the Discount screen would win over the fetch.
    dispatch(clearDiscounts());
    dispatch(fetchDiscountById(String(id)));
  }, [dispatch, id]);

  return (
    <YStack flex={1}>
      <YStack paddingHorizontal="$4" paddingVertical="$3">
        <ActionButton
          label="View inquiry & payments"
          tone="outline"
          onPress={() =>
            open(
              <PanelBody>
                <InquiryContext inquiryId={inquiryId} queue="discount" />
              </PanelBody>,
              "Inquiry Details",
              { push: true },
            )
          }
        />
      </YStack>
      <DiscountDetailScreen id={String(id)} />
    </YStack>
  );
}
