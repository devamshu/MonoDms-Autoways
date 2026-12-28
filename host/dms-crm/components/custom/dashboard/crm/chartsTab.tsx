import { Text } from "tamagui";
import {
  fetchDashboard,
  type DashboardParams,
  type TargetVsActual,
} from "../../../../app/features/dashboard/crmDashboard";
import { BarList, Donut, GroupedBars, Section, type Slice } from "./parts";

const shortMonth = (label: string) => {
  const [month, year] = label.split(" ");
  return `${month.slice(0, 3)} ${year?.slice(2) ?? ""}`;
};

function Breakdown({
  title,
  endpoint,
  params,
  slices,
  as: Chart,
}: {
  title: string;
  endpoint: string;
  params: Record<string, unknown>;
  slices: (data: any) => Slice[];
  as: typeof Donut;
}) {
  return (
    <Section<any>
      title={title}
      load={() => fetchDashboard(endpoint, params)}
      loadKey={JSON.stringify(params)}
    >
      {(data) => <Chart data={slices(data)} />}
    </Section>
  );
}

function Targets({
  title,
  endpoint,
  params,
}: {
  title: string;
  endpoint: string;
  params: Record<string, unknown>;
}) {
  return (
    <Section<TargetVsActual>
      title={title}
      caption={({ summary }) =>
        `Target ${summary.total_target} · Actual ${summary.total_actual} · ${summary.overall_achievement}% achieved`
      }
      load={() => fetchDashboard(endpoint, params)}
      loadKey={JSON.stringify(params)}
    >
      {({ data }) => (
        <GroupedBars
          labels={data.map((row) => shortMonth(row.month_name))}
          series={[
            {
              name: "Target",
              color: "#f59e0b",
              values: data.map((row) => row.target),
            },
            {
              name: "Actual",
              color: "#16a34a",
              values: data.map((row) => row.actual),
            },
          ]}
        />
      )}
    </Section>
  );
}

export function ChartsTab({ params }: { params: DashboardParams }) {
  const { base, withVehicle } = params;

  return (
    <>
      <Breakdown
        title="Inquiries by Source Type"
        endpoint="inquiry-source-type"
        params={base}
        as={Donut}
        slices={(data) => data.source_types}
      />
      <Breakdown
        title="Sales by Vehicle Model"
        endpoint="vehicle-model-sales"
        params={base}
        as={BarList}
        slices={(data) =>
          data.vehicle_models.map((row: any) => ({
            label: row.vehicle_model,
            value: row.count,
          }))
        }
      />

      <Section<{
        months: string[];
        leads: number[];
        deals: number[];
        conversion_rate: number[];
      }>
        title="Inquiry to Deal Conversion (Monthly)"
        load={() => fetchDashboard("monthly-lead-deal-conversion", withVehicle)}
        loadKey={JSON.stringify(withVehicle)}
      >
        {(data) => {
          const active = data.months
            .map((month, index) => ({ month, index }))
            .filter(({ index }) => data.leads[index] || data.deals[index]);
          return (
            <>
              <GroupedBars
                labels={data.months.map(shortMonth)}
                series={[
                  { name: "Inquiries", color: "#0891b2", values: data.leads },
                  { name: "Deals", color: "#16a34a", values: data.deals },
                ]}
              />
              {active.map(({ month, index }) => (
                <Text key={month} fontSize={13} color="$secondaryText">
                  {month}: {data.conversion_rate[index]}% converted
                </Text>
              ))}
            </>
          );
        }}
      </Section>

      <Breakdown
        title="Inquiry Status"
        endpoint="inquiry-status"
        params={withVehicle}
        as={BarList}
        slices={(data) =>
          data.inquiry_status_count.map((row: any) => ({
            label: row.status,
            value: row.count,
          }))
        }
      />
      <Breakdown
        title="Inquiry Kinds"
        endpoint="inquiry-kind"
        params={base}
        as={Donut}
        slices={(data) =>
          data.inquiry_kind_count.map((row: any) => ({
            label: row.kind,
            value: row.count,
          }))
        }
      />
      <Breakdown
        title="Payment Methods"
        endpoint="payment-mode"
        params={base}
        as={Donut}
        slices={(data) =>
          data.payment_mode_count.map((row: any) => ({
            label: row.payment_mode,
            value: row.count,
          }))
        }
      />
      <Targets
        title="Retail Target vs Actual"
        endpoint="retail-target-vs-actual"
        params={withVehicle}
      />
      <Targets
        title="Billing Target vs Actual"
        endpoint="billing-target-vs-actual"
        params={withVehicle}
      />
    </>
  );
}
