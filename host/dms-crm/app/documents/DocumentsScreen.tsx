import { useEffect, useState } from "react";
import { YStack } from "tamagui";
import {
  bookingSheetFilterConfig,
  deliverySheetFilterConfig,
  quotationFilterConfig,
} from "../../components/custom/filter/filter.config";
import { useFilters } from "../../components/custom/filter/filterContext";
import { StatusTabs } from "../../components/custom/crm/panel";
import { useCrmPermissions } from "../features/crm/permissions";
import {
  BookingSheetTab,
  DeliverySheetTab,
  QuotationTab,
} from "./documentTabs";
import { NoAccess } from "../../components/custom/crm/noAccess";

const TABS = [
  {
    key: "booking-sheet",
    label: "Booking Sheet",
    model: "inquiry",
    Component: BookingSheetTab,
    filters: bookingSheetFilterConfig,
  },
  {
    key: "quotation",
    label: "Quotation",
    model: "quotation",
    Component: QuotationTab,
    filters: quotationFilterConfig,
  },
  {
    key: "delivery-sheet",
    label: "Delivery Sheet",
    model: "sales",
    Component: DeliverySheetTab,
    filters: deliverySheetFilterConfig,
  },
];

export function DocumentsScreen() {
  const { can } = useCrmPermissions();
  const [active, setActive] = useState("");
  const allowed = TABS.filter((tab) => can(tab.model, "view"));
  const current = allowed.find((tab) => tab.key === active) ?? allowed[0];

  // Hand the open tab's filters to the header's filter icon.
  const { setScreenFilterConfig, clearAllFilters } = useFilters();
  const filters = current?.filters;
  useEffect(() => {
    setScreenFilterConfig(filters ?? null);
    return () => setScreenFilterConfig(null);
  }, [filters, setScreenFilterConfig]);

  if (!current) return <NoAccess />;

  return (
    <YStack flex={1} backgroundColor="$background">
      <StatusTabs
        tabs={allowed}
        value={current.key}
        onChange={(key) => {
          // One tab's filters mean nothing to the next one's list.
          clearAllFilters();
          setActive(key);
        }}
      />
      <current.Component key={current.key} />
    </YStack>
  );
}
