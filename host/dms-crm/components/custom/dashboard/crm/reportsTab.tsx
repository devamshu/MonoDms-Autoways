import { YStack } from "tamagui";
import {
  fetchDashboard,
  type DashboardParams,
  type ParticularRows,
  type StockDelivery,
  type StockFigures,
} from "../../../../app/features/dashboard/crmDashboard";
import { Card, DataTable, Empty, FigureBlock, Section } from "./parts";

export const STOCK_PERIODS = [
  { key: "current_month", label: "Current Month" },
  { key: "ytd", label: "Year to Date" },
];

const stockFigures = (row: StockFigures) => [
  { label: "Stock", value: row.stock },
  { label: "Inquiry", value: row.enquiry },
  { label: "Walk in", value: row.walk_in },
  { label: "Booking", value: row.booking },
  { label: "Delivery", value: row.delivery },
];

function ParticularsTable({
  title,
  endpoint,
  params,
}: {
  title: string;
  endpoint: string;
  params: Record<string, unknown>;
}) {
  return (
    <Section<ParticularRows>
      title={title}
      load={() => fetchDashboard(endpoint, params)}
      loadKey={JSON.stringify(params)}
    >
      {(data) => (
        <DataTable
          columns={["Particulars", "Units"]}
          rows={data.rows.map((row) => ({
            key: row.particulars,
            cells: [row.particulars, row.vehicle_unit ?? "—"],
          }))}
        />
      )}
    </Section>
  );
}

function Stock({
  params,
  period,
}: {
  params: DashboardParams;
  period: string;
}) {
  const { fiscal_year, dealer } = params.base;
  const query = { fiscal_year, dealer, period };

  return (
    <Card
      title="Stock / Delivery"
      caption={STOCK_PERIODS.find((item) => item.key === period)?.label}
    >
      <Section<StockDelivery>
        bare
        load={() => fetchDashboard("stock-delivery", query)}
        loadKey={JSON.stringify(query)}
      >
        {(data) =>
          data.rows.length ? (
            <YStack gap={12}>
              {data.rows.map((row) => (
                <FigureBlock
                  key={row.dealer_id}
                  title={row.dealer_name}
                  items={stockFigures(row)}
                />
              ))}
              {data.rows.length > 1 ? (
                <FigureBlock
                  title="Total"
                  items={stockFigures(data.totals)}
                  highlight
                />
              ) : null}
            </YStack>
          ) : (
            <Empty />
          )
        }
      </Section>
    </Card>
  );
}

export function ReportsTab({
  params,
  period,
}: {
  params: DashboardParams;
  period: string;
}) {
  const { fiscal_year, dealer } = params.base;

  return (
    <>
      <ParticularsTable
        title="Basic Data - Retails"
        endpoint="basic-data-retails"
        params={params.base}
      />
      <Stock params={params} period={period} />
      <ParticularsTable
        title="Basic Data - Branch Sales"
        endpoint="basic-data-dealer-sales"
        params={{ fiscal_year, dealer }}
      />
      <ParticularsTable
        title="Cancellation / Closed"
        endpoint="cancellation-closed"
        params={params.base}
      />
    </>
  );
}
