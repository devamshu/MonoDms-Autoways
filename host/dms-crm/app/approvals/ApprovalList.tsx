import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text } from "tamagui";
import { useAppDispatch, useAppSelector } from "../../../../app/features/hooks";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { ScreenScrollView } from "../../../../components/workspace/screen-scroll-view";
import { Badge, getBadgeVariant } from "../../components/custom/badge";
import { appendRows } from "../../components/custom/table/appendRows";
import { buildTableApiParams } from "../../components/custom/table/buildFetchParams";
import {
  TableMain,
  type TableMainHandle,
} from "../../components/custom/table/main";
import type { Column, FetchParams } from "../../components/custom/table/types";
import { useCrmPermissions } from "../features/crm/permissions";
import { crmApi, errorText } from "../features/crm/api";
import { clearActionSuccess } from "../features/discount/store/discount.slice";
import { ApprovalDetail } from "./ApprovalDetail";
import { snColumn } from "../../components/custom/columns/crm.columns";
import { DiscountReview } from "./DiscountReview";
import { titleCase, type ApprovalState, type Queue } from "./queues";

const keyExtractor = (item: any) => item.id.toString();

/** Every row of an endpoint the server won't search. */
async function fetchAll(url: string, params: Record<string, unknown>) {
  const rows: any[] = [];
  for (let page = 1; ; page++) {
    const batch = await crmApi.list(url, { ...params, page });
    rows.push(...batch.results);
    if (!batch.results.length || rows.length >= batch.count) return rows;
  }
}

/** One approval queue at one state. Remount (`key`) to switch either. */
export function ApprovalList({
  queue,
  state,
}: {
  queue: Queue;
  state: ApprovalState;
}) {
  const { open } = useSlideOpen();
  const { can } = useCrmPermissions();
  const dispatch = useAppDispatch();
  const [rows, setRows] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const tableRef = useRef<TableMainHandle>(null);
  const request = useRef(0);

  const fetchData = useCallback(
    async (params: FetchParams) => {
      const current = ++request.current;
      setLoading(true);
      setError("");
      try {
        let results: any[];
        let total: number;
        if (queue.clientSide) {
          const term = params.search?.trim().toLowerCase() ?? "";
          const all = (await fetchAll(queue.url, queue.params(state))).filter(
            (item) =>
              !term ||
              `${queue.customer(item)} ${queue.inquiryNo(item)}`
                .toLowerCase()
                .includes(term),
          );
          const start = (params.page - 1) * params.limit;
          results = all.slice(start, start + params.limit);
          total = all.length;
        } else {
          const page = await crmApi.list(
            queue.url,
            buildTableApiParams(params, queue.params(state)),
          );
          results = page.results;
          total = page.count;
        }
        if (current !== request.current) return;
        setRows((shown) =>
          params.page > 1 ? appendRows(shown, results) : results,
        );
        setCount(total);
      } catch (e) {
        if (current !== request.current) return;
        // A failed further page leaves the loaded rows in place.
        if (params.page === 1) {
          setRows([]);
          setCount(0);
        }
        setError(errorText(e, "Failed to load"));
      } finally {
        if (current === request.current) setLoading(false);
      }
    },
    [queue, state],
  );

  const refresh = useCallback(() => tableRef.current?.refresh(), []);

  // The discount screen reports its decisions through the store.
  const discountDone = useAppSelector((s) => s.crmDiscount.actionSuccess);
  useEffect(() => {
    if (queue.key !== "discount" || !discountDone) return;
    dispatch(clearActionSuccess());
    refresh();
  }, [queue.key, discountDone, dispatch, refresh]);

  const canDecideDiscount = can(
    "discountrequest",
    "can_approve_discountrequest",
  );

  const openDetail = useCallback(
    (item: any) => {
      const title = `${queue.label} Request`;
      if (queue.key === "discount" && canDecideDiscount) {
        open(<DiscountReview id={item.id} inquiryId={item.inquiry} />, title);
        return;
      }
      open(
        <ApprovalDetail
          queue={queue}
          item={item}
          status={queue.status(item, state)}
          onDecided={refresh}
        />,
        title,
      );
    },
    [queue, state, canDecideDiscount, open, refresh],
  );

  const columns = useMemo<Column[]>(() => {
    const cell = (value: string) => (
      <Text color="$color" numberOfLines={1}>
        {value}
      </Text>
    );
    return [
      snColumn,
      {
        id: "inquiry",
        label: "Inquiry No.",
        accessor: "id",
        width: 130,
        render: (_v, item) => (
          <Text color="$primary" fontWeight="500" numberOfLines={1}>
            {queue.inquiryNo(item)}
          </Text>
        ),
      },
      {
        id: "customer",
        label: "Customer",
        accessor: "id",
        width: 140,
        render: (_v, item) => cell(queue.customer(item)),
      },
      {
        id: "status",
        label: "Status",
        accessor: "id",
        width: 110,
        render: (_v, item) => {
          const status = queue.status(item, state);
          return status ? (
            <Badge
              label={titleCase(status)}
              variant={getBadgeVariant(status)}
            />
          ) : (
            cell("—")
          );
        },
      },
      ...queue.fields
        .filter((field) => field.width)
        .map<Column>((field) => ({
          id: field.label,
          label: field.label,
          accessor: "id",
          width: field.width,
          render: (_v, item) => cell(field.value(item)),
        })),
    ];
  }, [queue, state]);

  return (
    <ScreenScrollView onRefresh={refresh}>
      {error ? (
        <Text color="$error" padding="$3" onPress={refresh}>
          {error} — tap to retry
        </Text>
      ) : null}
      <TableMain
        ref={tableRef}
        columns={columns}
        data={rows}
        totalItems={count}
        onFetchData={fetchData}
        enableSorting={false}
        searchPlaceholder="Search requests..."
        itemsPerPage={10}
        itemsPerPageOptions={[10, 25, 50]}
        keyExtractor={keyExtractor}
        onRowPress={openDetail}
        emptyMessage={
          error
            ? "Could not load requests"
            : `No ${queue.label.toLowerCase()} requests`
        }
        isLoading={loading}
        showCard
      />
    </ScreenScrollView>
  );
}
