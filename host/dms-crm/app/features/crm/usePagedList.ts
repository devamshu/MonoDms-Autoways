import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "../../../components/custom/toast";
import type { TableMainHandle } from "../../../components/custom/table/main";
import { appendRows } from "../../../components/custom/table/appendRows";
import { buildTableApiParams } from "../../../components/custom/table/buildFetchParams";
import type { FetchParams } from "../../../components/custom/table/types";
import { crmApi, errorText } from "./api";

/**
 * Data source for `TableMain` over a paginated CRM endpoint. `filters` are
 * extra query params; the table reloads when they change.
 */
export function usePagedList<T = any>(
  url: string,
  filters: Record<string, unknown> = {},
) {
  const [rows, setRows] = useState<T[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const tableRef = useRef<TableMainHandle>(null);
  const request = useRef(0);
  const filtersJson = JSON.stringify(filters);

  const fetchData = useCallback(
    async (params: FetchParams) => {
      const current = ++request.current;
      setLoading(true);
      try {
        const page = await crmApi.list<T>(
          url,
          buildTableApiParams(
            params,
            JSON.parse(filtersJson),
          ) as unknown as Record<string, unknown>,
        );
        if (current !== request.current) return;
        setRows((shown) =>
          params.page > 1
            ? (appendRows(
                shown as { id?: unknown }[],
                page.results as any[],
              ) as T[])
            : page.results,
        );
        setCount(page.count);
      } catch (error) {
        if (current === request.current) toast.error(errorText(error));
      } finally {
        if (current === request.current) setLoading(false);
      }
    },
    [url, filtersJson],
  );

  const refresh = useCallback(() => tableRef.current?.refresh(), []);

  const previous = useRef(filtersJson);
  useEffect(() => {
    if (previous.current === filtersJson) return;
    previous.current = filtersJson;
    tableRef.current?.refresh();
  }, [filtersJson]);

  return { rows, count, loading, fetchData, tableRef, refresh };
}
