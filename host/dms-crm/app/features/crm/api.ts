import { apiClient } from "../../../../../app/services/axios";

/** `['Reason']` (a stringified DRF ValidationError) → `Reason`. */
const cleanMessage = (message: string): string =>
  message.replace(/^\[\s*['"]/, "").replace(/['"]\s*\]$/, "");

const unwrap = <T>(
  response: { success: boolean; data?: T; message?: string },
  fallback: string,
): T => {
  if (!response.success) {
    throw new Error(cleanMessage(response.message || fallback));
  }
  return response.data as T;
};

export interface Paged<T> {
  count: number;
  results: T[];
}

/** Server envelope of CRM detail reads and action POSTs. */
export interface Envelope<T = any> {
  data: T;
  message?: string;
}

export const errorText = (error: unknown, fallback = "Something went wrong") =>
  error instanceof Error && error.message ? error.message : fallback;

export const crmApi = {
  /** Always paginated: without `page` the backend returns every row. */
  async list<T = any>(
    url: string,
    params: Record<string, unknown> = {},
  ): Promise<Paged<T>> {
    const body = unwrap<any>(
      await apiClient.get(url, {
        params: { page: 1, page_size: 100, ...params },
      }),
      "Failed to load",
    );
    const paged = Array.isArray(body?.results) ? body : body?.data;
    if (Array.isArray(paged)) return { count: paged.length, results: paged };
    return { count: paged?.count ?? 0, results: paged?.results ?? [] };
  },

  async get<T = any>(
    url: string,
    params?: Record<string, unknown>,
  ): Promise<T> {
    const body = unwrap<any>(
      await apiClient.get(url, { params }),
      "Failed to load",
    );
    return (
      body && typeof body === "object" && "data" in body ? body.data : body
    ) as T;
  },

  /** POST/PATCH; a FormData body is sent as multipart. */
  async send<T = any>(
    url: string,
    body: unknown = {},
    method: "post" | "patch" = "post",
  ): Promise<Envelope<T>> {
    const config =
      body instanceof FormData
        ? { headers: { "Content-Type": "multipart/form-data" } }
        : undefined;
    return unwrap<Envelope<T>>(
      await apiClient[method](url, body, config),
      "Action failed",
    );
  },

  async remove(url: string): Promise<void> {
    unwrap(await apiClient.delete(url), "Delete failed");
  },
};
