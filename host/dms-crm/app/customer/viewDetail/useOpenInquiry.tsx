import { useCallback } from "react";
import { useSlideOpen } from "../../../../../components/auth/slideOpen";
import { toast } from "../../../components/custom/toast";
import { crmApi, errorText } from "../../features/crm/api";
import { CustomerActionScreen } from "./CustomerActionScreen";

export function useOpenInquiry() {
  const { open } = useSlideOpen();
  return useCallback(
    async (resolveId: () => Promise<number | null | undefined>) => {
      try {
        const id = await resolveId();
        if (!id) {
          toast.error("No inquiry is linked to this record");
          return;
        }
        const customer = await crmApi.get(`/crm/inquiry/${id}/`);
        open(
          <CustomerActionScreen customer={customer} />,
          customer?.name ?? "Customer",
          { push: true },
        );
      } catch (error) {
        toast.error(errorText(error));
      }
    },
    [open],
  );
}
