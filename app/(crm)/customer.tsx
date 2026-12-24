import { useAppDispatch, useAppSelector } from "@/app/features/hooks";
import { useSlideOpen } from "@/components/auth/slideOpen";
import { ScreenScrollView } from "@/components/workspace/screen-scroll-view";
import { AddCustomerForm } from "@/host/dms-crm/app/customer/AddForm/add-customer-form";
import { CustomerActionScreen } from "@/host/dms-crm/app/customer/viewDetail/CustomerActionScreen";
import { useCrmPermissions } from "@/host/dms-crm/app/features/crm/permissions";
import { NoAccess } from "@/host/dms-crm/components/custom/crm/noAccess";
import { fetchCustomers } from "@/host/dms-crm/app/features/customer/store/customer.thunks";
import { AddFormButton } from "@/host/dms-crm/components/custom/buttons/addFormButton";
import { StatusTabs } from "@/host/dms-crm/components/custom/crm/panel";
import { getCustomerColumns } from "@/host/dms-crm/components/custom/columns/customer.columns";
import { useFilters } from "@/host/dms-crm/components/custom/filter/filterContext";
import { buildTableApiParams } from "@/host/dms-crm/components/custom/table/buildFetchParams";
import { TableMain } from "@/host/dms-crm/components/custom/table/main";
import { FetchParams } from "@/host/dms-crm/components/custom/table/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { YStack } from "tamagui";

const keyExtractor = (item: any) =>
  item?.id?.toString() ?? Math.random().toString();

// Web CRM/Inquiry splits the list by lifecycle status.
const STATUS_TABS = [
  { key: "open", label: "Open" },
  { key: "booked", label: "Booked" },
  { key: "sold", label: "Sold" },
  { key: "closed", label: "Closed" },
  { key: "lost", label: "Lost" },
];

export default function CustomerScreen() {
  const [status, setStatus] = useState("open");
  const dispatch = useAppDispatch();
  const { customers, count, loading } = useAppSelector(
    (state) => state.crmCustomer,
  );

  const { activeFilters } = useFilters();
  const { open } = useSlideOpen();
  const tableRef = useRef<any>(null);
  const { can } = useCrmPermissions();

  const handleCustomerPress = useCallback(
    (id: string) => {
      const row = customers.find((c) => String(c.id) === id);
      if (!row) return;
      open(
        <CustomerActionScreen
          customer={row}
          onChanged={() => tableRef.current?.refresh()}
        />,
        row.name ?? "Customer",
      );
    },
    [customers, open],
  );

  const columns = useMemo(
    () => getCustomerColumns(handleCustomerPress),
    [handleCustomerPress],
  );

  const fetchData = useCallback(
    async (params: FetchParams) => {
      dispatch(
        fetchCustomers({
          ...buildTableApiParams(params, activeFilters),
          status,
        }),
      );
    },
    [dispatch, activeFilters, status],
  );


  const previousFiltersJson = useRef<string | null>(null);
  useEffect(() => {
    const json = JSON.stringify([activeFilters, status]);
    if (previousFiltersJson.current === null) {
      previousFiltersJson.current = json;
      return;
    }
    if (previousFiltersJson.current === json) return;
    previousFiltersJson.current = json;
    tableRef.current?.refresh();
  }, [activeFilters, status]);

  if (!can("inquiry", "view")) return <NoAccess />;

  return (
    <YStack flex={1} backgroundColor="$background">
      <StatusTabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
      <ScreenScrollView onRefresh={() => tableRef.current?.refresh()}>
        <TableMain
          ref={tableRef}
          columns={columns}
          data={customers}
          totalItems={count}
          onFetchData={fetchData}
          enableSearch
          enablePagination
          enableColumnManagement
          enableSorting
          searchPlaceholder="Search Inquiry..."
          itemsPerPage={10}
          itemsPerPageOptions={[10, 25, 50]}
          keyExtractor={keyExtractor}
          emptyMessage="No customers found"
          isLoading={loading}
          defaultVisibleColumns={[
            "sn",
            "inq_no",
            "name",
            "contact",
            "contact_person",
            "inquiry_date",
            "kind_name",
            "status",
            "assigned_to_name",
          ]}
          showCard
        />
      </ScreenScrollView>
      {can("inquiry", "add") && (
        <AddFormButton component={<AddCustomerForm />} title="Add Inquiry" />
      )}
    </YStack>
  );
}
