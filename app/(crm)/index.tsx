import { useAppSelector } from "@/app/features/hooks";
import { useSlideOpen } from "@/components/auth/slideOpen";
import { useScreenRefresh } from "@/components/workspace/useScreenRefresh";
import { CustomerDetailScreen } from "@/host/dms-crm/app/customer/viewDetail/CustomerDetailScreen";
import { useCrmPermissions } from "@/host/dms-crm/app/features/crm/permissions";
import { customerApi } from "@/host/dms-crm/app/features/customer/api/customer.api";
import { dashboardParams } from "@/host/dms-crm/app/features/dashboard/crmDashboard";
import { getCustomerColumns } from "@/host/dms-crm/components/custom/columns/customer.columns";
import { NoAccess } from "@/host/dms-crm/components/custom/crm/noAccess";
import {
  AnalyticsTab,
  SALES_PERIODS,
} from "@/host/dms-crm/components/custom/dashboard/crm/analyticsTab";
import { ChartsTab } from "@/host/dms-crm/components/custom/dashboard/crm/chartsTab";
import { OverviewTab } from "@/host/dms-crm/components/custom/dashboard/crm/overviewTab";
import { ReloadContext } from "@/host/dms-crm/components/custom/dashboard/crm/parts";
import { PerformanceTab } from "@/host/dms-crm/components/custom/dashboard/crm/performanceTab";
import {
  ReportsTab,
  STOCK_PERIODS,
} from "@/host/dms-crm/components/custom/dashboard/crm/reportsTab";
import { SectionHeader } from "@/host/dms-crm/components/custom/dashboard/sectionHeader";
import {
  analyticsFilterConfig,
  crmDashboardFilterConfig,
  performanceFilterConfig,
} from "@/host/dms-crm/components/custom/filter/filter.config";
import { useFilters } from "@/host/dms-crm/components/custom/filter/filterContext";
import { ViewFilter } from "@/host/dms-crm/components/custom/filter/viewFilter";
import { TableMain } from "@/host/dms-crm/components/custom/table/main";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator } from "react-native";
import { ScrollView, YStack } from "tamagui";

const VIEWS = [
  { key: "overview", label: "Overview" },
  { key: "performance", label: "Performance" },
  { key: "reports", label: "Reports" },
  { key: "charts", label: "Charts" },
  { key: "analytics", label: "Analytics" },
];

const viewFilters = (view: string) => {
  if (view === "performance") return performanceFilterConfig;
  if (view === "analytics") return analyticsFilterConfig;
  return crmDashboardFilterConfig;
};

function RecentCustomers({
  reloaders,
}: {
  reloaders: Set<() => Promise<void>>;
}) {
  const { open } = useSlideOpen();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const search = useRef<string | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerApi.fetchCustomers({
        page: 1,
        page_size: 5,
        search: search.current,
      });
      setCustomers(res.success && res.data ? res.data.results : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reloaders.add(load);
      return () => {
        reloaders.delete(load);
      };
    }, [reloaders, load]),
  );

  const columns = getCustomerColumns((id) =>
    open(<CustomerDetailScreen id={id} />, "Customer Details"),
  );
  const shown = customers.slice(0, 5);

  return (
    <>
      <SectionHeader
        title="Recent Customer"
        onViewAll={() => router.push("/customer" as any)}
      />
      <TableMain
        columns={columns}
        data={shown}
        totalItems={shown.length}
        onFetchData={async (params: any) => {
          search.current = params.search;
          await load();
        }}
        enableSearch
        enablePagination={false}
        enableColumnManagement
        enableSorting
        keyExtractor={(item) => item.id.toString()}
        emptyMessage="No customers found"
        isLoading={loading}
        showCard
      />
    </>
  );
}

export default function HomeScreen() {
  const { canViewDashboard, can } = useCrmPermissions();
  const profile = useAppSelector((state) => state.crmProfile.profile);
  const profileLoaded = useAppSelector((state) => state.crmProfile.hasLoaded);
  const { activeFilters, setScreenFilterConfig, clearAllFilters } =
    useFilters();
  const [view, setView] = useState("overview");
  const [stockPeriod, setStockPeriod] = useState("current_month");
  const [salesPeriod, setSalesPeriod] = useState("monthly");
  const [reloaders] = useState(() => new Set<() => Promise<void>>());

  const filterConfig = canViewDashboard ? viewFilters(view) : null;
  useFocusEffect(
    useCallback(() => {
      setScreenFilterConfig(filterConfig);
      return () => setScreenFilterConfig(null);
    }, [filterConfig, setScreenFilterConfig]),
  );

  const { refreshControl } = useScreenRefresh(() =>
    Promise.all([...reloaders].map((reload) => reload())),
  );

  // Wait for the permissions so no dashboard read is made without them.
  if (!profile && !profileLoaded) {
    return (
      <YStack flex={1} justifyContent="center" backgroundColor="$background">
        <ActivityIndicator size="large" color="#888" />
      </YStack>
    );
  }

  const showCustomers = can("inquiry", "view");
  if (!canViewDashboard && !showCustomers) return <NoAccess />;

  const params = dashboardParams(activeFilters);
  const groups = [
    {
      id: "view",
      label: "Show",
      options: VIEWS,
      value: view,
      defaultValue: "overview",
      resetsFilters: true,
      onChange: (key: string) => {
        clearAllFilters();
        setView(key);
      },
    },
    ...(view === "reports"
      ? [
          {
            id: "stock",
            label: "Stock / Delivery period",
            options: STOCK_PERIODS,
            value: stockPeriod,
            defaultValue: "current_month",
            onChange: setStockPeriod,
          },
        ]
      : []),
    ...(view === "analytics"
      ? [
          {
            id: "sales",
            label: "Sales overview by",
            options: SALES_PERIODS,
            value: salesPeriod,
            defaultValue: "monthly",
            onChange: setSalesPeriod,
          },
        ]
      : []),
  ];

  return (
    <YStack flex={1} backgroundColor="$background">
      {canViewDashboard ? <ViewFilter groups={groups} /> : null}
      <ReloadContext.Provider value={reloaders}>
        <ScrollView
          key={view}
          flex={1}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          contentContainerStyle={{ padding: 16, paddingBottom: 90, gap: 20 }}
        >
          {!canViewDashboard ? (
            <RecentCustomers reloaders={reloaders} />
          ) : view === "overview" ? (
            <OverviewTab params={params} />
          ) : view === "performance" ? (
            <PerformanceTab filters={activeFilters} />
          ) : view === "reports" ? (
            <ReportsTab params={params} period={stockPeriod} />
          ) : view === "charts" ? (
            <ChartsTab params={params} />
          ) : (
            <AnalyticsTab filters={activeFilters} period={salesPeriod} />
          )}
        </ScrollView>
      </ReloadContext.Provider>
    </YStack>
  );
}
