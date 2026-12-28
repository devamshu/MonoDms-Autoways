import { useSlideOpen } from "@/components/auth/slideOpen";
import { router } from "expo-router";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Banknote,
  CalendarCheck,
  CircleQuestionMark,
  TrendingUp,
  Truck,
  XCircle,
  type LucideIcon,
} from "lucide-react-native";
import { PieChart } from "react-native-gifted-charts";
import { Text, useTheme, XStack, YStack } from "tamagui";
import { CustomerDetailScreen } from "../../../../app/customer/viewDetail/CustomerDetailScreen";
import { useCrmPermissions } from "../../../../app/features/crm/permissions";
import {
  fetchDashboard,
  type DashboardParams,
  type DueFollowup,
  type DueFollowups,
  type Funnel,
  type Summary,
} from "../../../../app/features/dashboard/crmDashboard";
import { LoadState } from "../../../../app/features/crm/useLoad";
import { formatDay } from "../../../../app/utils/format/date";
import { formatNpr } from "../../../../app/utils/format/format";
import { LinkText } from "../../crm/fields";
import { Bar, Empty, Section, useSectionLoad } from "./parts";

const STATS = [
  ["total_inquiries", "Total Inquiries", CircleQuestionMark, "#6362E7"],
  ["total_bookings", "Total Bookings", CalendarCheck, "#16a34a"],
  ["total_deliveries", "Sold / Delivered", Truck, "#f59e0b"],
  ["total_closed", "Closed", Archive, "#0891b2"],
  ["total_lost", "Lost", XCircle, "#f97316"],
  ["total_revenue", "Total Revenue", Banknote, "#dc2626"],
] as const;

const STAGE_COLORS = {
  INQUIRY: "#6362E7",
  TEST_DRIVE: "#722ED1",
  BOOKING: "#FF8819",
  DELIVERED: "#52C41A",
};

const percent = (value: number | null) => (value === null ? "-" : `${value}%`);

function Stat({
  label,
  value,
  icon: Icon,
  color,
  change = null,
  caption,
  wide = false,
}: {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  color: string;
  change?: number | null;
  caption?: string;
  /** Takes the whole row, for long figures such as money. */
  wide?: boolean;
}) {
  const up = (change ?? 0) >= 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  const theme = useTheme();

  return (
    <YStack
      flexGrow={1}
      flexBasis={wide ? "100%" : "44%"}
      gap={8}
      padding={18}
      borderRadius={18}
      borderWidth={1}
      borderColor="$outline"
      backgroundColor="$background"
    >
      {Icon ? (
        <YStack
          width={42}
          height={42}
          marginBottom={6}
          borderRadius={12}
          alignItems="center"
          justifyContent="center"
          backgroundColor={`${color}1A` as any}
        >
          <Icon size={22} color={color} />
        </YStack>
      ) : null}
      <Text
        fontSize={28}
        lineHeight={34}
        fontWeight="700"
        color="$color"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text fontSize={14} lineHeight={19} color="$secondaryText">
        {label}
      </Text>
      {change !== null ? (
        <XStack alignItems="center" gap={4}>
          <Arrow size={13} color={up ? theme.success?.val : theme.error?.val} />
          <Text fontSize={12} color={up ? "$success" : "$error"}>
            {Math.abs(change)}% vs last year
          </Text>
        </XStack>
      ) : null}
      {caption ? (
        <Text fontSize={12} lineHeight={17} color="$secondaryText">
          {caption}
        </Text>
      ) : null}
    </YStack>
  );
}

function SummaryCards({ params }: { params: DashboardParams }) {
  const { data, error, reload } = useSectionLoad(
    () => fetchDashboard<Summary>("summary", params.withVehicle),
    JSON.stringify(params.withVehicle),
  );
  if (!data || error) return <LoadState error={error} onRetry={reload} />;

  return (
    <XStack flexWrap="wrap" gap={14}>
      <Stat
        label="Lead Conversion"
        icon={TrendingUp}
        color="#13C2C2"
        value={`${data.lead_conversion_rate}%`}
        change={data.lead_conversion_rate_pct_change}
      />
      {STATS.map(([key, label, icon, color]) => (
        <Stat
          key={key}
          label={label}
          icon={icon}
          color={color}
          value={
            key === "total_revenue"
              ? formatNpr(data[key])
              : data[key].toLocaleString()
          }
          change={data[`${key}_pct_change`]}
          wide={key === "total_revenue"}
        />
      ))}
    </XStack>
  );
}

const dueLabel = (row: DueFollowup) => {
  if (row.days_overdue > 0) {
    return `${row.days_overdue} day${row.days_overdue === 1 ? "" : "s"} overdue`;
  }
  return row.overdue ? "Overdue today" : "Due today";
};

function FollowupsDue({ params }: { params: DashboardParams }) {
  const { open } = useSlideOpen();
  const { can } = useCrmPermissions();

  return (
    <Section<DueFollowups>
      title="Follow-ups Due"
      caption={(data) =>
        `Overdue ${data.counts.overdue} · Due today ${data.counts.today}`
      }
      load={() => fetchDashboard("recent-followups", params.base)}
      loadKey={JSON.stringify(params.base)}
    >
      {(data) => (
        <YStack gap={12}>
          {data.results.length ? null : (
            <Empty text="Nothing is due right now" />
          )}
          {data.results.map((row) => (
            <YStack
              key={row.followup_id}
              gap={6}
              padding={14}
              borderRadius={14}
              borderWidth={1}
              borderColor="$outline"
              borderLeftWidth={4}
              borderLeftColor={row.days_overdue > 5 ? "$error" : "#f59e0b"}
              pressStyle={{ opacity: 0.7 }}
              onPress={
                can("inquiry", "view")
                  ? () =>
                      open(
                        <CustomerDetailScreen id={String(row.inquiry_id)} />,
                        "Inquiry Details",
                      )
                  : undefined
              }
            >
              <XStack justifyContent="space-between" gap="$3">
                <Text flex={1} fontSize={16} fontWeight="700" color="$color">
                  {row.customer_name}
                </Text>
                <Text
                  fontSize={13}
                  fontWeight="700"
                  color={row.overdue ? "$error" : "#d97706"}
                >
                  {dueLabel(row)}
                </Text>
              </XStack>
              {row.vehicle ? (
                <Text fontSize={14} color="$color">
                  {row.vehicle}
                </Text>
              ) : null}
              <Text fontSize={13} color="$secondaryText">
                {[
                  formatDay(row.due_date),
                  row.mobile,
                  row.executive,
                  row.dealer,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </YStack>
          ))}
          {can("followup", "view") ? (
            <XStack justifyContent="flex-end">
              <LinkText
                label="View all follow-ups"
                onPress={() => router.push("/followup" as any)}
              />
            </XStack>
          ) : null}
        </YStack>
      )}
    </Section>
  );
}

function Conversion({ params }: { params: DashboardParams }) {
  const theme = useTheme();

  return (
    <Section<Funnel>
      title="Conversion & Pending Deliveries"
      caption={(data) =>
        `How inquiries move on to a test drive, a booking and a sale (${data.total} in view)`
      }
      load={() => fetchDashboard("funnel", params.withVehicle)}
      loadKey={JSON.stringify(params.withVehicle)}
    >
      {(data) => (
        <YStack gap={20}>
          <XStack flexWrap="wrap" gap={14}>
            <Stat
              label="Bookings Awaiting Delivery"
              value={data.bookings_awaiting_delivery}
              color="#FF8819"
              caption={
                data.pending_deliveries.count
                  ? `Oldest ${data.pending_deliveries.oldest_days ?? "-"} days`
                  : "Every booking is delivered"
              }
            />
            <Stat
              label="Overall Conversion"
              value={percent(data.overall_rate ?? 0)}
              color="#13C2C2"
              caption="Inquiry to sold / delivered"
            />
          </XStack>

          {data.stages.map((stage) => (
            <YStack key={stage.key} gap={8}>
              <XStack justifyContent="space-between" gap="$3">
                <Text flex={1} fontSize={14} color="$color">
                  {stage.label}
                </Text>
                {stage.rate_from_previous === null ? null : (
                  <Text fontSize={12} color="$secondaryText">
                    {stage.rate_from_previous}% of previous
                  </Text>
                )}
                <Text fontSize={14} fontWeight="700" color="$color">
                  {stage.reached}
                </Text>
              </XStack>
              <Bar
                segments={[
                  { value: stage.reached, color: STAGE_COLORS[stage.key] },
                ]}
                max={data.total}
              />
            </YStack>
          ))}

          <XStack gap="$2">
            {data.conversions.map((step) => (
              <YStack key={step.key} flex={1} alignItems="center" gap="$2">
                <PieChart
                  data={[
                    { value: step.rate ?? 0, color: "#52C41A" },
                    {
                      value: Math.max(100 - (step.rate ?? 0), 0),
                      color: theme.backgroundSecondary?.val,
                    },
                  ]}
                  donut
                  radius={38}
                  innerRadius={28}
                  innerCircleColor={theme.background?.val}
                  centerLabelComponent={() => (
                    <Text
                      textAlign="center"
                      fontSize={12}
                      fontWeight="700"
                      color="$color"
                    >
                      {percent(step.rate)}
                    </Text>
                  )}
                />
                <Text textAlign="center" fontSize={12} color="$color">
                  {step.label}
                </Text>
                <Text textAlign="center" fontSize={11} color="$secondaryText">
                  {step.to_count} of {step.from_count}
                  {step.avg_days === null ? "" : ` · avg ${step.avg_days}d`}
                </Text>
              </YStack>
            ))}
          </XStack>
        </YStack>
      )}
    </Section>
  );
}

export function OverviewTab({ params }: { params: DashboardParams }) {
  return (
    <>
      <SummaryCards params={params} />
      <FollowupsDue params={params} />
      <Conversion params={params} />
    </>
  );
}
