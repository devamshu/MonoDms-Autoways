import { masterApi } from "../../../app/features/master/api/master.api";
import { apiClient } from "../../../../../app/services/axios";
import { crmApi } from "../../../app/features/crm/api";
import { fetchMyBranches } from "../../../app/features/dashboard/crmDashboard";
import type { FilterField } from "./filter";
import { FilterConfigBuilder } from "./filterConfigBuilder";

export const usersFilterConfig = new FilterConfigBuilder("Filter Users")
  .addSelectFilter(
    "role",
    "Role",
    [
      { label: "Admin", value: "Admin" },
      { label: "Manager", value: "Manager" },
      { label: "User", value: "User" },
      { label: "Support", value: "Support" },
    ],
    { defaultValue: "" },
  )

  .build();

// Mirrors the web Customer page's All/Booked/Sold status Select. The id is
// UI-only and never sent to the API — customers.tsx translates it to is_sold.
export const customersFilterConfig = new FilterConfigBuilder("Filter Customers")
  .addSelectFilter(
    "customer_status",
    "Status",
    [
      { label: "All", value: "all" },
      { label: "Booked", value: "booked" },
      { label: "Sold", value: "sold" },
    ],
    { defaultValue: "all" },
  )

  .build();

// Mirrors the web Inquiry FilterDrawer
// (src/pages/CRM/Inquiry/FilterDrawer.tsx). Field ids match the /crm/inquiry/
// query params exactly, so applied values are spread straight into the list
// fetch. is_booked is fixed by the screen, not offered here.
const masterOptions = (rows?: { id: number; name: string }[]) =>
  (rows ?? []).map((row) => ({ label: row.name, value: String(row.id) }));

interface EmployeeRow {
  id: number;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  name?: string;
}

export const inquiryFilterConfig = new FilterConfigBuilder("Filter Inquiry")
  .addCustomFilter({
    id: "kind",
    label: "Inquiry Kind",
    type: "select",
    placeholder: "Any",
    optionsLoader: async () =>
      masterOptions((await masterApi.fetchInquiryKinds()).data),
  })
  // Web shows Branch to admins only; mobile keeps it ungated (server scopes the
  // list anyway), matching the drawer's fail-open permission handling.
  .addCustomFilter({
    id: "dealer_id",
    label: "Branch",
    type: "select",
    placeholder: "Any",
    optionsLoader: async () =>
      masterOptions((await masterApi.fetchDealers()).data),
  })
  .addCustomFilter({
    id: "inquiry_source_id",
    label: "Inquiry Source",
    type: "select",
    placeholder: "Any",
    optionsLoader: async () =>
      masterOptions((await masterApi.fetchSourceTypes()).data),
  })
  .addCustomFilter({
    id: "brand_id",
    label: "Brand",
    type: "select",
    placeholder: "Any",
    optionsLoader: async () =>
      masterOptions((await masterApi.fetchBrands()).data),
  })
  .addCustomFilter({
    id: "assigned_to_id",
    label: "Sales Executive",
    type: "search-select",
    placeholder: "Any",
    // One page, searched client-side in the picker (the modal's paged loader
    // swaps pages instead of appending them).
    optionsLoader: async () => {
      const response = await apiClient.get<{ results: EmployeeRow[] }>(
        "/master-employee/",
        { params: { page: 1, page_size: 200 } },
      );
      const rows =
        response.success && response.data ? response.data.results : [];
      return rows.map((e) => ({
        label:
          [e.first_name, e.middle_name, e.last_name]
            .filter(Boolean)
            .join(" ")
            .trim() ||
          e.name ||
          `Employee ${e.id}`,
        value: String(e.id),
      }));
    },
  })
  .addCustomFilter({
    id: "is_converted_to_deal",
    label: "Converted to Deal",
    type: "select",
    placeholder: "Any",
    options: [
      { label: "Yes", value: "true" },
      { label: "No", value: "false" },
    ],
  })
  .addCustomFilter({
    id: "is_reviewed",
    label: "Review Status",
    type: "select",
    placeholder: "Any",
    options: [
      { label: "Reviewed", value: "true" },
      { label: "Not Reviewed", value: "false" },
    ],
  })
  .addCustomFilter({
    id: "date_from",
    label: "Date From",
    type: "text",
    placeholder: "YYYY-MM-DD",
  })
  .addCustomFilter({
    id: "date_to",
    label: "Date To",
    type: "text",
    placeholder: "YYYY-MM-DD",
  })

  .build();

// Mirrors the web Followup FilterDrawer (src/pages/CRM/Followup/
// FollowupFilterDrawer.tsx). Field ids are the /crm/followup/ query params.
// The Executive filter is admin-only on web (non-admins are already scoped to
// their own followups server-side), so the config is built per viewer.
const FOLLOWUP_CONTACT_TYPES = [
  "Call",
  "Viber/WhatsApp",
  "Showroom visit",
  "Home visit",
  "SMS",
  "Email",
  "Meeting",
];

export const getFollowupFilterConfig = (isAdmin: boolean) => {
  const builder = new FilterConfigBuilder("Filter Followups")
    .addCustomFilter({
      id: "inquiry__kind__id",
      label: "Inquiry Kind",
      type: "select",
      placeholder: "Any",
      optionsLoader: async () =>
        masterOptions((await masterApi.fetchInquiryKinds()).data),
    })
    .addCustomFilter({
      id: "contact_type",
      label: "Contact Type",
      type: "select",
      placeholder: "Any",
      options: FOLLOWUP_CONTACT_TYPES.map((t) => ({ label: t, value: t })),
    })
    .addCustomFilter({
      id: "overdue",
      label: "Overdue only",
      type: "select",
      placeholder: "Any",
      options: [{ label: "Overdue pending follow-ups only", value: "true" }],
    })
    .addCustomFilter({
      id: "inquiry__id",
      label: "Customer",
      type: "search-select",
      placeholder: "Search by customer name or inquiry number",
      // One page, searched client-side in the picker.
      optionsLoader: async () => {
        const response = await apiClient.get<{ results: any[] }>(
          "/crm/inquiry/",
          { params: { page: 1, page_size: 100 } },
        );
        const rows =
          response.success && response.data ? response.data.results : [];
        return rows.map((i) => ({
          label: i.inq_no ? `${i.inq_no} — ${i.name}` : i.name,
          value: String(i.id),
        }));
      },
    });

  if (isAdmin) {
    builder.addCustomFilter({
      id: "executive__id",
      label: "Executive",
      type: "search-select",
      placeholder: "Any",
      optionsLoader: async () => {
        const response = await apiClient.get<{ results: EmployeeRow[] }>(
          "/master-employee/",
          { params: { page: 1, page_size: 200 } },
        );
        const rows =
          response.success && response.data ? response.data.results : [];
        return rows.map((e) => ({
          label:
            [e.first_name, e.middle_name, e.last_name]
              .filter(Boolean)
              .join(" ")
              .trim() ||
            e.name ||
            `Employee ${e.id}`,
          value: String(e.id),
        }));
      },
    });
  }

  return builder.build();
};

// Structure for undersatnding whtas the process

//   components/custom/filter/
// ├── filter.ts                    # ✅ Types (FilterField, FilterConfig, etc.)
// ├── filterConfigBuilder.ts       # ✅ Builder pattern for creating filters
// ├── filter.config.ts             # ✅ All page configurations (users, dealers, orders, parts)
// ├── filterContext.tsx            # ✅ Global filter state with persistence
// ├── GenericFilterModal.tsx       # ✅ Reusable modal component
// └── useTableFilters.ts           # ✅ Optional hook for table integration

// app/_layout.tsx                  # ✅ Wrapped with FilterProvider
// app/users/index.tsx              # ✅ Uses useFilters() hook
// app/dealer/index.tsx             # ✅ Uses useFilters() hook

// Exchange Vehicle and Documents. Field ids are the query params of each list.
const branchField = (id: string): FilterField => ({
  id,
  label: "Branch",
  type: "select",
  placeholder: "All Branches",
  optionsLoader: async () =>
    masterOptions(
      (await crmApi.list<any>("/master-dealer/", { page_size: 200 })).results,
    ),
});

const brandField: FilterField = {
  id: "brand_id",
  label: "Brand",
  type: "select",
  placeholder: "All Brands",
  optionsLoader: async () =>
    masterOptions((await masterApi.fetchBrands()).data),
};

const personField = (id: string, label: string): FilterField => ({
  id,
  label,
  type: "search-select",
  placeholder: "Any",
  optionsLoader: async () => {
    const { results } = await crmApi.list<EmployeeRow>("/master-employee/", {
      page_size: 200,
    });
    return results.map((e) => ({
      label:
        [e.first_name, e.middle_name, e.last_name].filter(Boolean).join(" ") ||
        e.name ||
        `Employee ${e.id}`,
      value: String(e.id),
    }));
  },
});

const dateField = (id: string, label: string): FilterField => ({
  id,
  label,
  type: "text",
  placeholder: "YYYY-MM-DD",
});

export const exchangeFilterConfig = new FilterConfigBuilder(
  "Filter Exchange Vehicles",
)
  .addCustomFilter(branchField("booking__inquiry__dealer__id"))
  .addCustomFilter(
    personField("booking__inquiry__assigned_to__id", "Sales Executive"),
  )
  .build();

export const bookingSheetFilterConfig = new FilterConfigBuilder(
  "Filter Booking Sheets",
)
  .addCustomFilter(branchField("dealer_id"))
  .addCustomFilter(personField("assigned_to_id", "Sales Executive"))
  .addCustomFilter(brandField)
  .build();

export const quotationFilterConfig = new FilterConfigBuilder(
  "Filter Quotations",
)
  .addCustomFilter(branchField("inquiry__dealer"))
  // No "Not Required" option: those rows have a null status, which the
  // server's exact-match filter cannot select.
  .addSelectFilter(
    "approval_status",
    "Approval Status",
    [
      { label: "Pending Approval", value: "pending" },
      { label: "Approved", value: "approved" },
      { label: "Rejected", value: "rejected" },
    ],
    { placeholder: "All Approval Statuses" },
  )
  .addCustomFilter(brandField)
  .addCustomFilter(dateField("created_at__gte", "Date From"))
  .addCustomFilter(dateField("created_at__lte", "Date To"))
  .build();

export const deliverySheetFilterConfig = new FilterConfigBuilder(
  "Filter Delivery Sheets",
)
  .addCustomFilter(branchField("inquiry__dealer__id"))
  .addCustomFilter(personField("sales_person__id", "Sales Person"))
  .addCustomFilter(brandField)
  .addCustomFilter(dateField("sales_date__gte", "Date From"))
  .addCustomFilter(dateField("sales_date__lte", "Date To"))
  .build();

const branchSelect: FilterField = {
  id: "dealer",
  label: "Branch",
  type: "select",
  placeholder: "All branches",
  optionsLoader: async () => masterOptions(await fetchMyBranches()),
};

const vehicleSelect: FilterField = {
  id: "vehicle",
  label: "Vehicle Model",
  type: "select",
  placeholder: "All models",
  optionsLoader: async () =>
    masterOptions((await masterApi.fetchVehicles()).data as any),
};

export const crmDashboardFilterConfig = new FilterConfigBuilder("CRM Dashboard")
  .addCustomFilter({
    id: "fiscal_year",
    label: "Fiscal Year",
    type: "select",
    placeholder: "Current fiscal year",
    optionsLoader: async () =>
      ((await masterApi.fetchFiscalYears()).data ?? []).map((year: any) => ({
        label: year.status ? `${year.text} (Active)` : year.text,
        value: String(year.id),
      })),
  })
  .addCustomFilter(branchSelect)
  .addCustomFilter(vehicleSelect)
  .addCustomFilter({ id: "range", label: "Date Range", type: "date-range" })
  .build();

/** Without a date range the report shows today beside the month to date. */
export const performanceFilterConfig = new FilterConfigBuilder("Performance")
  .addCustomFilter({ id: "range", label: "Date Range", type: "date-range" })
  .addCustomFilter(branchSelect)
  .addCustomFilter({
    id: "variant",
    label: "Variant",
    type: "select",
    placeholder: "All variants",
    optionsLoader: async () =>
      masterOptions((await masterApi.fetchVariants()).data as any),
  })
  .build();

export const analyticsFilterConfig = new FilterConfigBuilder("Analytics")
  .addCustomFilter(branchSelect)
  .addCustomFilter({ id: "day", label: "Daily leads on", type: "date" })
  .addCustomFilter(vehicleSelect)
  .addCustomFilter({
    id: "range",
    label: "Branch leads between",
    type: "date-range",
  })
  .addCustomFilter({ ...brandField, id: "brand", label: "Sales brand" })
  .build();
