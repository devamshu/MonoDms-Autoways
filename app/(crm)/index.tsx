import { useAppDispatch, useAppSelector } from "@/app/features/hooks";
import { useSlideOpen } from "@/components/auth/slideOpen";
import { useScreenRefresh } from "@/components/workspace/useScreenRefresh";
import { CustomerDetailScreen } from "@/host/dms-crm/app/customer/viewDetail/CustomerDetailScreen";
import { customerApi } from "@/host/dms-crm/app/features/customer/api/customer.api";
import { fetchCrmSummary } from "@/host/dms-crm/app/features/dashboard/store/dashboard.thunk";
import { getCustomerColumns } from "@/host/dms-crm/components/custom/columns/customer.columns";
import { SectionHeader } from "@/host/dms-crm/components/custom/dashboard/sectionHeader";
import { StatsCard } from "@/host/dms-crm/components/custom/dashboard/statsCard";
import { TableMain } from "@/host/dms-crm/components/custom/table/main";
import { router } from "expo-router";
import { Users } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, useTheme, YStack } from "tamagui";

export default function HomeScreen() {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { open } = useSlideOpen();

  const { crmSummary } = useAppSelector((state) => state.crmDashboard);

  const [customers, setCustomers] = useState<any[]>([]);
  const [customerLoading, setCustomerLoading] = useState(true);

  const customerSearchRef = useRef<string | undefined>(undefined);

  const loadCustomers = useCallback(async (search?: string) => {
    setCustomerLoading(true);
    try {
      const res = await customerApi.fetchCustomers({
        page: 1,
        page_size: 5,
        search,
      });
      setCustomers(res.success && res.data ? res.data.results : []);
    } catch (e) {
      console.error("Failed to load customer preview", e);
      setCustomers([]);
    } finally {
      setCustomerLoading(false);
    }
  }, []);

  useEffect(() => {
    dispatch(fetchCrmSummary());
  }, [dispatch]);

  const handleCustomerPress = useCallback(
    (id: string) => open(<CustomerDetailScreen id={id} />, "Customer Details"),
    [open],
  );
  const customerColumns = getCustomerColumns(handleCustomerPress);

  const fetchCustomerData = useCallback(
    async (params: any) => {
      customerSearchRef.current = params.search;
      await loadCustomers(params.search);
    },
    [loadCustomers],
  );

  const getTrend = (pctChange: number | null) => ({
    type:
      pctChange !== null && pctChange >= 0
        ? ("increase" as const)
        : ("decrease" as const),
    percentage: pctChange !== null ? Math.abs(pctChange) : 0,
    comparisonText: "vs last month",
  });

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      dispatch(fetchCrmSummary()),
      loadCustomers(customerSearchRef.current),
    ]);
  }, [dispatch, loadCustomers]);

  const { refreshControl } = useScreenRefresh(handleRefresh);

  return (
    <YStack flex={1} backgroundColor="$background">
      <YStack
        flex={1}
        backgroundColor="$background"
        borderTopLeftRadius={24}
        borderTopRightRadius={24}
        overflow="hidden"
      >
        <ScrollView
          flex={1}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: 90,
            gap: 16,
          }}
        >
          <StatsCard
            title="Total Leads"
            value={crmSummary?.total_leads ?? 0}
            icon={<Users size={24} color={theme?.statIconIndigo?.val} />}
            iconBg={theme?.statIconBackgroundIndigo?.val}
            trend={getTrend(crmSummary?.total_leads_pct_change ?? null)}
          />

          <SectionHeader
            title="Recent Customer"
            onViewAll={() => router.push("/customer" as any)}
          />
          <TableMain
            columns={customerColumns}
            data={customers.slice(0, 5)}
            totalItems={customers.slice(0, 5).length}
            onFetchData={fetchCustomerData}
            enableSearch
            enablePagination={false}
            enableColumnManagement
            enableSorting
            keyExtractor={(item) => item.id.toString()}
            emptyMessage="No customers found"
            isLoading={customerLoading}
            showCard
          />
        </ScrollView>
      </YStack>
    </YStack>
  );
}
