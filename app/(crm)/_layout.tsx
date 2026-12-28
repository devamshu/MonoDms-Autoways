import { useAppSelector } from "@/app/features/hooks";
import { persistor, store } from "@/host/dms-crm/app/features/store";
import {
  customersFilterConfig,
  exchangeFilterConfig,
  getFollowupFilterConfig,
  inquiryFilterConfig,
  usersFilterConfig,
} from "@/host/dms-crm/components/custom/filter/filter.config";
import {
  FilterProvider,
  useFilters,
} from "@/host/dms-crm/components/custom/filter/filterContext";
import { GenericFilterModal } from "@/host/dms-crm/components/custom/filter/GenericFilterModal";
import { Navbar } from "@/host/dms-crm/components/custom/navbar";
import { SectionTabBar } from "@/host/dms-crm/components/custom/sectionTabBar";
import Sidebar from "@/host/dms-crm/components/custom/sideBar";
import { SidebarProvider } from "@/host/dms-crm/components/custom/sideBarContext";
import { ToastProvider } from "@/host/dms-crm/components/custom/toast";
import { Slot, usePathname, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { YStack } from "tamagui";

const FULLSCREEN_ROUTES = ["/auth", "/modal"];

/** Drawer of a screen that has views but no filter fields. */
const VIEWS_ONLY = { title: "Filters", fields: [] };

const ROUTE_FILTER_CONFIGS: Record<string, any> = {
  "/users": usersFilterConfig,
  "/customers": customersFilterConfig,
  "/customer": inquiryFilterConfig,
  "/exchange": exchangeFilterConfig,
};

function AppContent() {
  const pathname = usePathname();
  const router = useRouter();
  const prevPathnameRef = useRef(pathname);

  const {
    activeFilterCount,
    openFilters,
    isFilterVisible,
    closeFilters,
    activeFilters,
    currentFilterConfig,
    applyFilters,
    resetFilters,
    clearAllFilters,
    screenFilterConfig,
    views,
    registerOpener,
  } = useFilters();

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      clearAllFilters();
      prevPathnameRef.current = pathname;
    }
  }, [pathname, clearAllFilters]);

  // Executive filtering is admin-only (non-admins are server-scoped to their
  // own followups), so this one config depends on who is viewing.
  const profile = useAppSelector((state) => state.crmProfile.profile);
  const isAdmin = !!(
    profile?.is_superuser || profile?.authorities?.includes("SUPERUSER")
  );
  const followupFilterConfig = useMemo(
    () => getFollowupFilterConfig(isAdmin),
    [isAdmin],
  );

  const filterConfig =
    screenFilterConfig ??
    (pathname === "/followup"
      ? followupFilterConfig
      : ROUTE_FILTER_CONFIGS[pathname]);
  const shouldShowFilter = !!filterConfig || views.length > 0;
  const openDrawer = useCallback(
    () => openFilters(filterConfig ?? VIEWS_ONLY),
    [openFilters, filterConfig],
  );
  useEffect(() => registerOpener(openDrawer), [registerOpener, openDrawer]);
  const changedViews = views.filter((v) => v.value !== v.defaultValue).length;
  const isFullscreen = FULLSCREEN_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(r + "/"),
  );

  return (
    <YStack flex={1} backgroundColor="$primary">
      {!isFullscreen && (
        <Navbar
          showFilter={shouldShowFilter}
          onFilterPress={openDrawer}
          activeFilterCount={activeFilterCount + changedViews}
        />
      )}

      <YStack
        flex={1}
        backgroundColor="$background"
        borderTopLeftRadius={isFullscreen ? 0 : 24}
        borderTopRightRadius={isFullscreen ? 0 : 24}
        marginTop={isFullscreen ? 0 : -20}
        overflow="hidden"
      >
        <Slot />
      </YStack>

      {!isFullscreen && <SectionTabBar pathname={pathname} />}

      <Sidebar
        activeRoute={pathname}
        onNavigate={(path) => router.push(path as any)}
      />

      {currentFilterConfig && (
        <GenericFilterModal
          visible={isFilterVisible}
          onClose={closeFilters}
          title={currentFilterConfig.title}
          fields={currentFilterConfig.fields}
          initialValues={activeFilters}
          onApply={applyFilters}
          onReset={resetFilters}
          views={views}
        />
      )}
    </YStack>
  );
}

export default function CrmLayout() {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <ToastProvider>
          <SidebarProvider>
            <FilterProvider>
              <AppContent />
            </FilterProvider>
          </SidebarProvider>
        </ToastProvider>
      </PersistGate>
    </Provider>
  );
}
