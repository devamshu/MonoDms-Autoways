import { Column } from "../table/types";
import { Text, YStack } from "tamagui";
import { Badge, getBadgeVariant, StatusBadge } from "../badge";
import { contactLabel, textCell } from "./customer.columns";

/** Booked and Sold leads this old in their stage are flagged, as on the web. */
const STALLED_DAYS = 7;

const note = (value?: string | null) =>
  value ? (
    <Text fontSize="$2" color="$secondaryText" numberOfLines={1}>
      {value}
    </Text>
  ) : null;

const day = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-GB") : "—";

/** The web Inquiry table's columns; its row actions open from the name. */
export const getInquiryColumns = (
  onPress: (id: string) => void,
  showExecutive: boolean,
): Column[] => {
  const columns: Column[] = [
    {
      id: "sn",
      label: "SN",
      accessor: "id",
      width: 50,
      align: "center",
      render: (_value, _row, index) => textCell((index ?? 0) + 1),
    },
    {
      id: "name",
      label: "Customer",
      accessor: "name",
      sortable: true,
      width: 170,
      render: (value: string, row: any) => {
        const kind = row.kind?.name ?? row.kind_name;
        const pending =
          row.pending_kind_change?.status === "pending"
            ? row.pending_kind_change.requested_kind_name
            : null;
        return (
          <YStack gap="$1">
            <Text
              color="$primary"
              fontWeight="500"
              numberOfLines={1}
              onPress={() => onPress(String(row.id))}
            >
              {value || "—"}
            </Text>
            {note(row.inq_no)}
            {pending ? (
              <Badge label={`Pending: ${pending}`} variant="warning" />
            ) : kind ? (
              <Badge label={kind} variant={getBadgeVariant(kind)} />
            ) : null}
          </YStack>
        );
      },
    },
    {
      id: "contact",
      label: "Contact",
      accessor: "contact_person",
      sortable: true,
      width: 160,
      render: (value: string | null, row: any) => (
        <YStack gap="$1">
          {textCell(value || contactLabel(row))}
          {value ? note(contactLabel(row)) : null}
        </YStack>
      ),
    },
    {
      id: "vehicle",
      label: "Vehicle",
      accessor: "vehicle_details",
      width: 160,
      render: (value: any[]) => {
        const vehicle = value?.[0];
        if (!vehicle) return textCell(null);
        return (
          <YStack gap="$1">
            {textCell(vehicle.vehicle_name)}
            {note(vehicle.variant_name)}
            {note(
              [vehicle.color_name, vehicle.manufacturing_year]
                .filter(Boolean)
                .join(" · "),
            )}
          </YStack>
        );
      },
    },
    {
      id: "inquiry_date",
      label: "Inquiry Date",
      accessor: "inquiry_date",
      sortable: true,
      width: 110,
      render: textCell,
    },
    {
      id: "status",
      label: "Status",
      accessor: "status",
      sortable: true,
      width: 150,
      render: (value: string, row: any) => {
        const staged = value === "booked" || value === "sold";
        const days =
          staged && row.entered_status_at
            ? Math.floor(
                (Date.now() - new Date(row.entered_status_at).getTime()) /
                  86400000,
              )
            : null;
        return (
          <YStack gap="$1">
            <StatusBadge status={value} />
            {note(row.sub_status)}
            {days === null ? null : (
              <Text
                fontSize="$2"
                color={days >= STALLED_DAYS ? "$pending" : "$secondaryText"}
                numberOfLines={1}
              >
                {days} {days === 1 ? "day" : "days"} in {value}
              </Text>
            )}
          </YStack>
        );
      },
    },
    {
      id: "pending_followup_due_date",
      label: "Next Follow-up",
      accessor: "pending_followup_due_date",
      width: 120,
      render: (value: string | null) => textCell(day(value)),
    },
  ];
  if (showExecutive) {
    columns.push({
      id: "executive",
      label: "Executive",
      accessor: "assigned_to",
      sortable: true,
      sortKey: "assigned_to",
      width: 140,
      render: (value: any, row: any) =>
        textCell(value?.full_name ?? row.assigned_to_name),
    });
  }
  return columns;
};
