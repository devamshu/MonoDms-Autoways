import { validDay } from "../../utils/format/date";
import { crmApi } from "../crm/api";

/** `/dashboard/crm/<endpoint>/`, the same reads the web CRM dashboard makes. */
export const fetchDashboard = <T>(
  endpoint: string,
  params: Record<string, unknown> = {},
) => crmApi.get<T>(`/dashboard/crm/${endpoint}/`, params);

/** Branches the user may pick; the server resolves them from their role. */
export const fetchMyBranches = () =>
  crmApi.get<{ id: number; name: string }[]>("/dashboard/my-branches/", {
    module: "crm",
  });

/** The drawer's date range, only once both ends are picked. */
export function dateRange(filters: Record<string, any>) {
  const from = validDay(filters.range?.from ?? "");
  const to = validDay(filters.range?.to ?? "");
  return from && to ? { start_date: from, end_date: to } : undefined;
}

/**
 * Query params from the header drawer. No fiscal year means the current one.
 * `vehicle` is only sent to the reads that the web sends it to.
 */
export function dashboardParams(filters: Record<string, any>) {
  const base = {
    fiscal_year: filters.fiscal_year || undefined,
    dealer: filters.dealer || undefined,
    ...dateRange(filters),
  };
  return {
    base,
    withVehicle: { ...base, vehicle: filters.vehicle || undefined },
  };
}

export type DashboardParams = ReturnType<typeof dashboardParams>;

export interface Summary {
  total_inquiries: number;
  total_bookings: number;
  total_deliveries: number;
  total_closed: number;
  total_lost: number;
  total_revenue: number;
  lead_conversion_rate: number;
  [pctChange: `${string}_pct_change`]: number | null;
}

export interface Funnel {
  total: number;
  stages: {
    key: "INQUIRY" | "TEST_DRIVE" | "BOOKING" | "DELIVERED";
    label: string;
    reached: number;
    rate_from_previous: number | null;
  }[];
  conversions: {
    key: string;
    label: string;
    from_count: number;
    to_count: number;
    rate: number | null;
    avg_days: number | null;
  }[];
  overall_rate: number | null;
  bookings_awaiting_delivery: number;
  pending_deliveries: { count: number; oldest_days: number | null };
}

export interface DueFollowup {
  followup_id: number;
  inquiry_id: number;
  customer_name: string;
  due_date: string;
  days_overdue: number;
  overdue: boolean;
  executive: string | null;
  mobile: string | null;
  vehicle: string | null;
  dealer: string | null;
}

export interface DueFollowups {
  results: DueFollowup[];
  counts: { overdue: number; today: number };
}

export interface ParticularRows {
  rows: { particulars: string; vehicle_unit: number | null }[];
}

export interface StockDelivery {
  rows: (StockFigures & { dealer_id: number; dealer_name: string })[];
  totals: StockFigures;
}

export interface StockFigures {
  stock: number;
  enquiry: number;
  walk_in: number;
  booking: number;
  delivery: number;
}

export interface TargetVsActual {
  data: { month_name: string; target: number; actual: number }[];
  summary: {
    total_target: number;
    total_actual: number;
    overall_achievement: number;
  };
}

export interface PerformanceFigures {
  leads: number;
  test_drives: number;
  bookings: number;
  deliveries: number;
}

export interface PerformanceBlock {
  start_date: string;
  end_date: string;
  models: (PerformanceFigures & {
    model_id: number | null;
    model: string;
    variant_id: number | null;
    variant: string;
  })[];
  total: PerformanceFigures;
  ratio_against_leads: {
    test_drives: number | null;
    bookings: number | null;
    deliveries: number | null;
  };
}

export interface PerformanceReport {
  selected: PerformanceBlock;
  mtd: PerformanceBlock;
}

export interface DailyModelLeads {
  days: {
    total_leads: number;
    models: {
      vehicle_id: number | null;
      vehicle_model: string;
      count: number;
    }[];
  }[];
}

export interface DealerLeads {
  dealers: {
    dealer_id: number;
    dealer_name: string;
    walk_in_leads: number;
    digital_leads: number;
    other_leads: number;
    total_leads: number;
  }[];
  totals: {
    walk_in_leads: number;
    digital_leads: number;
    other_leads: number;
  };
}

interface BrandCount {
  brand_id: number | null;
  brand: string;
  count: number;
}

export interface SalesOverview {
  series: { label: string; total_sales: number; brands: BrandCount[] }[];
  brand_totals: BrandCount[];
  total_sales: number;
  dealers: {
    dealer_id: number;
    dealer_name: string;
    total_sales: number;
    brands: BrandCount[];
    series: { total_sales: number }[];
  }[];
}
