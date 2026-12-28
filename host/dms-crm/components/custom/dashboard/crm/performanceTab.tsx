import { useState } from "react";
import { Text, YStack } from "tamagui";
import {
  dateRange,
  fetchDashboard,
  type PerformanceBlock,
  type PerformanceFigures,
  type PerformanceReport,
} from "../../../../app/features/dashboard/crmDashboard";
import { formatDateValue, formatDay } from "../../../../app/utils/format/date";
import { Empty, FigureBlock, Figures, Section } from "./parts";

const figures = (row: PerformanceFigures) => [
  { label: "Leads", value: row.leads },
  { label: "Test drives", value: row.test_drives },
  { label: "Booked", value: row.bookings },
  { label: "Sold", value: row.deliveries },
];

const percent = (value: number | null) => (value === null ? "-" : `${value}%`);

/** Variant rows grouped under their model, keeping the server's order. */
function groupByModel(rows: PerformanceBlock["models"]) {
  const groups = new Map<
    string,
    {
      name: string;
      total: PerformanceFigures;
      variants: PerformanceBlock["models"];
    }
  >();
  for (const row of rows) {
    const key = String(row.model_id ?? "none");
    const group = groups.get(key) ?? {
      name: row.model,
      total: { leads: 0, test_drives: 0, bookings: 0, deliveries: 0 },
      variants: [],
    };
    group.total.leads += row.leads;
    group.total.test_drives += row.test_drives;
    group.total.bookings += row.bookings;
    group.total.deliveries += row.deliveries;
    group.variants.push(row);
    groups.set(key, group);
  }
  return [...groups.entries()];
}

function ModelList({
  block,
  expanded,
  onToggle,
}: {
  block: PerformanceBlock;
  expanded: string[];
  onToggle: (key: string) => void;
}) {
  if (!block.models.length) return <Empty />;
  const ratio = block.ratio_against_leads;

  return (
    <YStack gap={12}>
      {groupByModel(block.models).map(([key, group]) => {
        const open = expanded.includes(key);
        // Inquiries with no vehicle chosen have nothing to open.
        const canOpen = !(
          group.variants.length === 1 &&
          group.variants[0].variant === group.name
        );
        return (
          <FigureBlock
            key={key}
            title={canOpen ? `${group.name}  ${open ? "▾" : "▸"}` : group.name}
            items={figures(group.total)}
            onPress={canOpen ? () => onToggle(key) : undefined}
          >
            {open
              ? group.variants.map((row) => (
                  <YStack
                    key={row.variant_id ?? row.variant}
                    gap={10}
                    paddingTop={14}
                    borderTopWidth={1}
                    borderTopColor="$outline"
                  >
                    <Text fontSize={13} color="$secondaryText">
                      {row.variant}
                    </Text>
                    <Figures items={figures(row)} />
                  </YStack>
                ))
              : null}
          </FigureBlock>
        );
      })}
      <FigureBlock title="Total" items={figures(block.total)} highlight>
        <Text fontSize={13} lineHeight={20} color="$secondaryText">
          Against leads: test drives {percent(ratio.test_drives)}, booked{" "}
          {percent(ratio.bookings)}, sold {percent(ratio.deliveries)}
        </Text>
      </FigureBlock>
    </YStack>
  );
}

export function PerformanceTab({ filters }: { filters: Record<string, any> }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const range = dateRange(filters);
  const params = {
    ...(range ?? { date: formatDateValue(new Date()) }),
    dealer: filters.dealer || undefined,
    variant: filters.variant || undefined,
  };
  const toggle = (key: string) =>
    setExpanded((keys) =>
      keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key],
    );

  return (
    <Section<PerformanceReport>
      title="Performance by Model"
      caption="Tap a model to see its variants"
      load={() => fetchDashboard("performance-report", params)}
      loadKey={JSON.stringify(params)}
    >
      {(data) => (
        <YStack gap={28}>
          {[data.selected, data.mtd].map((block, index) => (
            <YStack key={index} gap={14}>
              <Text fontSize={16} fontWeight="700" color="$color">
                {index === 1
                  ? `Month to date (to ${formatDay(block.end_date)})`
                  : block.start_date === block.end_date
                    ? formatDay(block.start_date)
                    : `${formatDay(block.start_date)} to ${formatDay(block.end_date)}`}
              </Text>
              <ModelList block={block} expanded={expanded} onToggle={toggle} />
            </YStack>
          ))}
        </YStack>
      )}
    </Section>
  );
}
