import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import { BarChart, PieChart } from "react-native-gifted-charts";
import { Text, useTheme, XStack, YStack } from "tamagui";
import { LoadState, useLoad } from "../../../../app/features/crm/useLoad";

export const CHART_COLORS = [
  "#2563eb",
  "#16a34a",
  "#f59e0b",
  "#9333ea",
  "#dc2626",
  "#0891b2",
  "#64748b",
];

type Reload = () => Promise<void>;

/** Sections on screen register here so pull-to-refresh can reload them. */
export const ReloadContext = createContext<Set<Reload>>(new Set());

export function useSectionLoad<T>(load: () => Promise<T>, key: string) {
  const state = useLoad(load, key);
  const sections = useContext(ReloadContext);
  const { reload } = state;

  useEffect(() => {
    sections.add(reload);
    return () => {
      sections.delete(reload);
    };
  }, [sections, reload]);

  return state;
}

export function Card({
  title,
  caption,
  children,
}: {
  title?: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <YStack
      gap={16}
      padding={18}
      borderRadius={18}
      borderWidth={1}
      borderColor="$outline"
      backgroundColor="$background"
    >
      {title ? (
        <YStack gap={6}>
          <Text fontSize={18} fontWeight="700" color="$color">
            {title}
          </Text>
          {caption ? (
            <Text fontSize={13} lineHeight={18} color="$secondaryText">
              {caption}
            </Text>
          ) : null}
        </YStack>
      ) : null}
      {children}
    </YStack>
  );
}

/**
 * A card with its own request, so one failing read leaves the others up.
 * `bare` drops the card for use inside one.
 */
export function Section<T>({
  title,
  caption,
  load,
  loadKey,
  bare = false,
  children,
}: {
  title?: string;
  caption?: string | ((data: T) => string);
  load: () => Promise<T>;
  loadKey: string;
  bare?: boolean;
  children: (data: T) => ReactNode;
}) {
  const { data, error, reload } = useSectionLoad(load, loadKey);
  const text =
    typeof caption === "function" ? (data ? caption(data) : "") : caption;

  const body =
    data && !error ? (
      children(data)
    ) : (
      <LoadState error={error} onRetry={reload} />
    );

  if (bare) {
    return (
      <YStack gap="$3">
        {text ? (
          <Text fontSize={13} color="$secondaryText">
            {text}
          </Text>
        ) : null}
        {body}
      </YStack>
    );
  }
  return (
    <Card title={title} caption={text}>
      {body}
    </Card>
  );
}

export function Empty({ text = "No data for the selected filters" }) {
  return (
    <Text
      paddingVertical={32}
      textAlign="center"
      fontSize={14}
      color="$secondaryText"
    >
      {text}
    </Text>
  );
}

export function Legend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  return (
    <XStack flexWrap="wrap" columnGap={18} rowGap={10} paddingTop={4}>
      {items.map((item) => (
        <XStack key={item.label} alignItems="center" gap={8}>
          <YStack
            width={12}
            height={12}
            borderRadius={6}
            backgroundColor={item.color as any}
          />
          <Text fontSize={13} color="$secondaryText">
            {item.label}
          </Text>
        </XStack>
      ))}
    </XStack>
  );
}

export interface Slice {
  label: string;
  value: number;
}

export function Donut({ data }: { data: Slice[] }) {
  const theme = useTheme();
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (!total) return <Empty />;
  const slices = data.map((item, index) => ({
    ...item,
    color: CHART_COLORS[index % CHART_COLORS.length],
  }));

  return (
    <YStack alignItems="center" gap={24} paddingVertical={8}>
      <PieChart
        data={slices.filter((slice) => slice.value > 0)}
        donut
        radius={90}
        innerRadius={58}
        innerCircleColor={theme.background?.val}
        centerLabelComponent={() => (
          <YStack alignItems="center">
            <Text fontSize="$7" fontWeight="700" color="$color">
              {total}
            </Text>
            <Text fontSize="$2" color="$secondaryText">
              Total
            </Text>
          </YStack>
        )}
      />
      <Legend
        items={slices.map((slice) => ({
          label: `${slice.label} ${slice.value}`,
          color: slice.color,
        }))}
      />
    </YStack>
  );
}

/** Horizontal bars: readable on a phone however long the labels are. */
export function BarList({ data }: { data: Slice[] }) {
  const max = Math.max(0, ...data.map((item) => item.value));
  if (!max) return <Empty />;

  return (
    <YStack gap={20}>
      {data.map((item, index) => (
        <YStack key={`${item.label}-${index}`} gap={10}>
          <XStack justifyContent="space-between" gap={12}>
            <Text flex={1} fontSize={14} color="$color">
              {item.label}
            </Text>
            <Text fontSize={16} fontWeight="700" color="$color">
              {item.value}
            </Text>
          </XStack>
          <Bar
            segments={[{ value: item.value, color: "$primary" }]}
            max={max}
          />
        </YStack>
      ))}
    </YStack>
  );
}

export function Bar({
  segments,
  max,
}: {
  segments: { value: number; color: string }[];
  max: number;
}) {
  return (
    <XStack
      height={10}
      borderRadius={5}
      overflow="hidden"
      backgroundColor="$backgroundSecondary"
    >
      {segments.map((segment, index) => (
        <YStack
          key={index}
          width={`${max ? (segment.value / max) * 100 : 0}%`}
          backgroundColor={segment.color as any}
        />
      ))}
    </XStack>
  );
}

function useAxisProps() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const text = { color: theme.secondaryText?.val, fontSize: 10 };
  return {
    width: width - 132,
    height: 200,
    noOfSections: 4,
    yAxisTextStyle: text,
    xAxisLabelTextStyle: text,
    xAxisColor: theme.outline?.val,
    yAxisColor: "transparent",
    rulesColor: theme.outline?.val,
    initialSpacing: 10,
    disablePress: true,
  };
}

/**
 * The first to last index holding a value. A fiscal year is mostly empty months,
 * which would push the figures off a phone screen.
 */
function activeRange(totals: number[]): [number, number] {
  const first = totals.findIndex((total) => total > 0);
  const last = totals.length - [...totals].reverse().findIndex((t) => t > 0);
  return [first, last];
}

/** Keeps the y axis on whole numbers for small counts. */
const axisMax = (value: number) => Math.max(4, Math.ceil(value / 4) * 4);

export function GroupedBars({
  labels,
  series,
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
}) {
  const axis = useAxisProps();
  const max = Math.max(0, ...series.flatMap((item) => item.values));
  if (!max) return <Empty />;

  const [first, last] = activeRange(
    labels.map((_, i) => series.reduce((n, item) => n + item.values[i], 0)),
  );
  const data = labels.slice(first, last).flatMap((label, month) =>
    series.map((item, index) => ({
      value: item.values[first + month] ?? 0,
      frontColor: item.color,
      spacing: index === series.length - 1 ? 18 : 2,
      ...(index === 0 ? { label, labelWidth: 14 * series.length + 14 } : {}),
    })),
  );

  return (
    <YStack gap={20}>
      <BarChart {...axis} data={data} barWidth={12} maxValue={axisMax(max)} />
      <Legend
        items={series.map((item) => ({ label: item.name, color: item.color }))}
      />
    </YStack>
  );
}

export function StackedBars({
  data,
  names,
}: {
  data: { label: string; values: number[] }[];
  names: string[];
}) {
  const axis = useAxisProps();
  const totals = data.map((item) => item.values.reduce((a, b) => a + b, 0));
  const max = Math.max(0, ...totals);
  if (!max) return <Empty />;
  const color = (index: number) => CHART_COLORS[index % CHART_COLORS.length];

  return (
    <YStack gap={20}>
      <BarChart
        {...axis}
        stackData={data.slice(...activeRange(totals)).map((item) => ({
          label: item.label,
          stacks: item.values.map((value, index) => ({
            value,
            color: color(index),
          })),
        }))}
        barWidth={20}
        spacing={22}
        maxValue={axisMax(max)}
      />
      <Legend
        items={names.map((label, index) => ({ label, color: color(index) }))}
      />
    </YStack>
  );
}

export function DataTable({
  columns,
  rows,
  firstWidth,
  width = 64,
}: {
  columns: string[];
  /** The first cell is the row label. `bold` marks total rows. */
  rows: {
    key: string;
    cells: (string | number)[];
    bold?: boolean;
    onPress?: () => void;
  }[];
  /** Fixed label width; omit to let the label fill the row. */
  firstWidth?: number;
  width?: number;
}) {
  const line = (
    key: string,
    cells: (string | number)[],
    header: boolean,
    bold?: boolean,
    onPress?: () => void,
  ) => (
    <XStack
      key={key}
      alignItems="center"
      gap={10}
      paddingVertical={14}
      borderBottomWidth={1}
      borderBottomColor="$outline"
      onPress={onPress}
    >
      {cells.map((cell, index) => (
        <Text
          key={index}
          {...(index === 0
            ? firstWidth
              ? { width: firstWidth }
              : { flex: 1 }
            : { width, textAlign: "right" as const })}
          fontSize={header ? 13 : 15}
          fontWeight={header || bold ? "700" : "400"}
          color={header ? "$secondaryText" : "$color"}
        >
          {cell}
        </Text>
      ))}
    </XStack>
  );

  return (
    <YStack>
      {line("header", columns, true)}
      {rows.map((row) =>
        line(row.key, row.cells, false, row.bold, row.onPress),
      )}
    </YStack>
  );
}

/** Labelled numbers, three to a row unless there are four. */
export function Figures({
  items,
}: {
  items: { label: string; value: string | number }[];
}) {
  const basis = items.length === 4 ? "22%" : "30%";
  return (
    <XStack flexWrap="wrap" rowGap={16} columnGap={8}>
      {items.map((item) => (
        <YStack key={item.label} flexGrow={1} flexBasis={basis} gap={2}>
          <Text fontSize={22} fontWeight="700" color="$color">
            {item.value}
          </Text>
          <Text fontSize={12} color="$secondaryText">
            {item.label}
          </Text>
        </YStack>
      ))}
    </XStack>
  );
}

/** A named set of figures: a model, a branch, a total. */
export function FigureBlock({
  title,
  items,
  highlight = false,
  onPress,
  children,
}: {
  title: string;
  items: { label: string; value: string | number }[];
  highlight?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <YStack
      gap={14}
      padding={16}
      borderRadius={14}
      backgroundColor={highlight ? "$backgroundSecondary" : "transparent"}
      borderWidth={1}
      borderColor="$outline"
      onPress={onPress}
    >
      <Text fontSize={15} fontWeight="700" color="$color">
        {title}
      </Text>
      <Figures items={items} />
      {children}
    </YStack>
  );
}
