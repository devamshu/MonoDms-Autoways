import { Text } from "tamagui";
import type { Column } from "../table/types";

export const textColumn = (
  id: string,
  label: string,
  width: number,
  format?: (value: any, row: any) => string,
  sortKey?: string,
): Column => ({
  id,
  label,
  accessor: id,
  width,
  sortable: !!sortKey,
  sortKey,
  render: (value: unknown, row: any) => (
    <Text numberOfLines={1} color="$color">
      {format ? format(value, row) : (value as string) || "—"}
    </Text>
  ),
});

export const linkColumn = (
  id: string,
  label: string,
  width: number,
  onPress: (row: any) => void,
): Column => ({
  id,
  label,
  accessor: id,
  width,
  sortable: false,
  render: (value: string | null, row: any) => (
    <Text
      color="$primary"
      fontWeight="500"
      numberOfLines={1}
      onPress={() => onPress(row)}
    >
      {value || `#${row.id}`}
    </Text>
  ),
});

export const snColumn: Column = {
  id: "sn",
  label: "SN",
  accessor: "id",
  width: 60,
  align: "center",
  render: (_value: unknown, _row: any, index?: number) => (
    <Text fontWeight="500" numberOfLines={1}>
      {index != null ? index + 1 : "—"}
    </Text>
  ),
};
