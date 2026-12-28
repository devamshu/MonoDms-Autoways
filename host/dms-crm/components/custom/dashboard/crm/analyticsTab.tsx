import { Check } from "lucide-react-native";
import { useState } from "react";
import { Text, useTheme, XStack, YStack } from "tamagui";
import {
  dateRange,
  fetchDashboard,
  type DailyModelLeads,
  type DealerLeads,
  type SalesOverview,
} from "../../../../app/features/dashboard/crmDashboard";
import {
  formatDateValue,
  formatDay,
  validDay,
} from "../../../../app/utils/format/date";
import {
  Bar,
  Card,
  CHART_COLORS,
  DataTable,
  Empty,
  GroupedBars,
  Legend,
  Section,
  StackedBars,
} from "./parts";

export const SALES_PERIODS = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
];

const CHANNELS = [
  { key: "walk_in_leads", label: "Walk-in", color: CHART_COLORS[0] },
  { key: "digital_leads", label: "Digital", color: CHART_COLORS[1] },
  { key: "other_leads", label: "Other", color: CHART_COLORS[6] },
] as const;

/** `2026-12-28 (week)` / `2026-12-28` / `Dec 2026` → a short axis label. */
const shortLabel = (label: string) =>
  /^\d{4}-/.test(label) ? label.slice(5, 10) : label.replace(" 20", " ");

function DailyLeads({
  dealer,
  date,
  model,
}: {
  dealer?: string;
  date: string;
  model?: string;
}) {
  const params = { date, dealer };

  return (
    <Section<DailyModelLeads>
      title="Daily Leads by Model"
      caption={formatDay(date)}
      load={() => fetchDashboard("daily-model-leads", params)}
      loadKey={JSON.stringify(params)}
    >
      {(data) => {
        const day = data.days[0];
        const shown = (day?.models ?? []).filter(
          (row) => !model || String(row.vehicle_id) === model,
        );
        if (!shown.length) return <Empty text="No leads on this day" />;
        return (
          <YStack gap={16}>
            <DataTable
              columns={["Model", "Leads"]}
              rows={shown.map((row) => ({
                key: String(row.vehicle_id),
                cells: [row.vehicle_model, row.count],
              }))}
            />
            <Text fontSize={13} color="$secondaryText">
              {day.total_leads} leads on this day
            </Text>
          </YStack>
        );
      }}
    </Section>
  );
}

function BranchLeads({
  params,
}: {
  params: Record<string, string | undefined>;
}) {
  return (
    <Section<DealerLeads>
      title="Branch-wise Leads: Walk-in vs Digital"
      caption={({ totals }) =>
        `Walk-in ${totals.walk_in_leads} · Digital ${totals.digital_leads} · Other ${totals.other_leads}`
      }
      load={() => fetchDashboard("dealer-leads", params)}
      loadKey={JSON.stringify(params)}
    >
      {(data) => {
        const rows = data.dealers.filter(
          (row) => row.total_leads > 0 || params.dealer,
        );
        if (!rows.length) return <Empty />;
        const max = Math.max(...rows.map((row) => row.total_leads));
        return (
          <YStack gap={20}>
            {rows.map((row) => (
              <YStack key={row.dealer_id} gap={10}>
                <XStack justifyContent="space-between">
                  <Text fontSize={14} color="$color">
                    {row.dealer_name}
                  </Text>
                  <Text fontSize={16} fontWeight="700" color="$color">
                    {row.total_leads}
                  </Text>
                </XStack>
                <Bar
                  max={max}
                  segments={CHANNELS.map((channel) => ({
                    value: row[channel.key],
                    color: channel.color,
                  }))}
                />
              </YStack>
            ))}
            <Legend items={[...CHANNELS]} />
          </YStack>
        );
      }}
    </Section>
  );
}

function Sales({
  dealer,
  period,
  brand,
}: {
  dealer?: string;
  period: string;
  brand?: string;
}) {
  const theme = useTheme();
  const [compare, setCompare] = useState<number[]>([]);
  const params = { period, dealer, brand };

  const toggle = (id: number) =>
    setCompare((ids) =>
      ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    );

  return (
    <Card
      title="Sales Overview"
      caption={SALES_PERIODS.find((item) => item.key === period)?.label}
    >
      <Section<SalesOverview>
        bare
        caption={(data) => `${data.total_sales} vehicles sold in the period`}
        load={() => fetchDashboard("sales-overview", params)}
        loadKey={JSON.stringify(params)}
      >
        {(data) => {
          const names = data.brand_totals.map((item) => item.brand);
          const branches = data.dealers.filter(
            (row) => row.total_sales > 0 || dealer,
          );
          const compared = data.dealers.filter((row) =>
            compare.includes(row.dealer_id),
          );
          return (
            <YStack gap={20}>
              <StackedBars
                names={names}
                data={data.series.map((bucket) => ({
                  label: shortLabel(bucket.label),
                  values: names.map(
                    (name) =>
                      bucket.brands.find((item) => item.brand === name)
                        ?.count ?? 0,
                  ),
                }))}
              />

              <Text fontSize={16} fontWeight="700" color="$color">
                By Branch
              </Text>
              {branches.length ? null : <Empty />}
              {branches.map((row) => {
                const checked = compare.includes(row.dealer_id);
                return (
                  <XStack
                    key={row.dealer_id}
                    alignItems="center"
                    gap={14}
                    paddingVertical={10}
                    onPress={() => toggle(row.dealer_id)}
                  >
                    <YStack
                      width={24}
                      height={24}
                      borderRadius={6}
                      borderWidth={1}
                      borderColor={checked ? "$primary" : "$outline"}
                      alignItems="center"
                      justifyContent="center"
                    >
                      {checked ? (
                        <Check size={14} color={theme.primary?.val} />
                      ) : null}
                    </YStack>
                    <YStack flex={1} gap={4}>
                      <Text fontSize={14} color="$color">
                        {row.dealer_name}
                      </Text>
                      <Text fontSize={13} color="$secondaryText">
                        {row.brands
                          .map((item) => `${item.brand} ${item.count}`)
                          .join(" · ") || "—"}
                      </Text>
                    </YStack>
                    <Text fontSize={16} fontWeight="700" color="$color">
                      {row.total_sales}
                    </Text>
                  </XStack>
                );
              })}

              {compared.length > 1 ? (
                <>
                  <Text fontSize={16} fontWeight="700" color="$color">
                    Comparison
                  </Text>
                  <GroupedBars
                    labels={data.series.map((b) => shortLabel(b.label))}
                    series={compared.map((row, index) => ({
                      name: row.dealer_name,
                      color: CHART_COLORS[index % CHART_COLORS.length],
                      values: row.series.map((bucket) => bucket.total_sales),
                    }))}
                  />
                </>
              ) : branches.length > 1 ? (
                <Text fontSize={13} color="$secondaryText">
                  Tick at least two branches to compare them.
                </Text>
              ) : null}
            </YStack>
          );
        }}
      </Section>
    </Card>
  );
}

export function AnalyticsTab({
  filters,
  period,
}: {
  filters: Record<string, any>;
  period: string;
}) {
  const dealer = filters.dealer || undefined;
  const range = dateRange(filters);

  return (
    <>
      <DailyLeads
        dealer={dealer}
        date={validDay(filters.day ?? "") || formatDateValue(new Date())}
        model={filters.vehicle || undefined}
      />
      {/* Without a range the server takes the last 30 days. */}
      <BranchLeads params={{ dealer, ...range }} />
      <Sales
        dealer={dealer}
        period={period}
        brand={filters.brand || undefined}
      />
    </>
  );
}
