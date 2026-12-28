import { ArrowLeftRight, FileText } from "lucide-react-native";
import { useCallback, useMemo } from "react";
import { Image, Linking } from "react-native";
import { YStack } from "tamagui";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { ScreenScrollView } from "../../../../components/workspace/screen-scroll-view";
import { getImageUrl } from "../../../../app/utils/image";
import { DetailCard } from "../../components/custom/card/detailCard";
import { ActionButton, PanelBody } from "../../components/custom/crm/panel";
import { HeroCard } from "../../components/custom/crm/detail";
import { TableMain } from "../../components/custom/table/main";
import { crmApi } from "../features/crm/api";
import { useCrmPermissions } from "../features/crm/permissions";
import { usePagedList } from "../features/crm/usePagedList";
import { formatNpr } from "../utils/format/format";
import {
  linkColumn,
  snColumn,
  textColumn,
} from "../../components/custom/columns/crm.columns";
import { NoAccess } from "../../components/custom/crm/noAccess";
import { useFilters } from "../../components/custom/filter/filterContext";
import { formatDay } from "../utils/format/date";
import { useOpenInquiry } from "../customer/viewDetail/useOpenInquiry";

const phoneText = (phone: any[] | undefined) => {
  const entry = phone?.find((p) => p.category === "mobile") ?? phone?.[0];
  return [entry?.country_code, entry?.phone].filter(Boolean).join(" ") || "—";
};

function ExchangeVehicleDetail({ vehicle }: { vehicle: any }) {
  const openInquiry = useOpenInquiry();
  const { can } = useCrmPermissions();
  const image = getImageUrl(vehicle.bluebook_image);
  const rows = [
    ["Vehicle Name", vehicle.name],
    ["Model Year", vehicle.model_year],
    ["Registration No.", vehicle.registration_number],
    ["Valuation Amount", formatNpr(vehicle.valuation_amount)],
    ["Customer", vehicle.customer_name],
    ["Phone", phoneText(vehicle.phone)],
    ["Inquiry No.", vehicle.inq_no],
    ["Deal Amount", formatNpr(vehicle.deal_amount)],
    ["Branch", vehicle.dealer_name],
    ["Sales Executive", vehicle.assigned_to_name],
    ["Recorded At", formatDay(vehicle.created_at)],
  ].map(([label, value]) => ({ label, value: value || "—" }));

  return (
    <PanelBody>
      <HeroCard
        overline={vehicle.name || "Exchange vehicle"}
        title={formatNpr(vehicle.valuation_amount)}
        caption={["Valuation", vehicle.registration_number]
          .filter(Boolean)
          .join(" · ")}
      />
      <DetailCard icon={ArrowLeftRight} title="Exchange Vehicle" rows={rows} />
      {image ? (
        <DetailCard icon={FileText} title="Bluebook">
          <Image
            source={{ uri: image }}
            style={{ width: "100%", height: 220, borderRadius: 8 }}
            resizeMode="contain"
          />
          <ActionButton
            label="Open Bluebook Image"
            tone="outline"
            onPress={() => Linking.openURL(image)}
          />
        </DetailCard>
      ) : null}
      {can("inquiry", "view") && vehicle.booking ? (
        <ActionButton
          label="View Inquiry"
          onPress={() =>
            // The list row only carries the booking id.
            openInquiry(async () => {
              const booking = await crmApi.get(
                `/crm/booking/${vehicle.booking}/`,
              );
              return booking?.inquiry;
            })
          }
        />
      ) : null}
    </PanelBody>
  );
}

export function ExchangeVehicleScreen() {
  const { can } = useCrmPermissions();
  const { open } = useSlideOpen();
  const { activeFilters: params } = useFilters();
  const { rows, count, loading, fetchData, tableRef, refresh } = usePagedList(
    "/crm/exchange-vehicles/",
    params,
  );

  const openDetail = useCallback(
    (row: any) =>
      open(<ExchangeVehicleDetail vehicle={row} />, "Exchange Vehicle"),
    [open],
  );

  const columns = useMemo(
    () => [
      snColumn,
      linkColumn("name", "Vehicle Name", 150, openDetail),
      textColumn("model_year", "Model Year", 100),
      textColumn(
        "valuation_amount",
        "Valuation",
        130,
        (value) => formatNpr(value),
        "valuation_amount",
      ),
      textColumn("registration_number", "Registration No.", 140),
      textColumn("customer_name", "Customer", 140),
      textColumn("inq_no", "Inquiry No.", 130),
      textColumn("dealer_name", "Branch", 130),
      textColumn("assigned_to_name", "Sales Executive", 140),
      textColumn("created_at", "Recorded At", 120, formatDay, "created_at"),
    ],
    [openDetail],
  );

  if (!can("exchangevehicle", "view")) return <NoAccess />;

  return (
    <YStack flex={1} backgroundColor="$background">
      <ScreenScrollView onRefresh={refresh}>
        <TableMain
          // Remount on filter change so the list restarts at page 1.
          key={JSON.stringify(params)}
          ref={tableRef}
          columns={columns}
          data={rows}
          totalItems={count}
          onFetchData={fetchData}
          searchPlaceholder="Search vehicle, reg. no., customer..."
          itemsPerPage={10}
          itemsPerPageOptions={[10, 20, 50]}
          emptyMessage="No exchange vehicles found"
          isLoading={loading}
          defaultVisibleColumns={[
            "sn",
            "name",
            "valuation_amount",
            "registration_number",
            "customer_name",
          ]}
          showCard
        />
      </ScreenScrollView>
    </YStack>
  );
}
