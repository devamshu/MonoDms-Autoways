import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, TouchableOpacity } from "react-native";
import { Text, XStack, YStack } from "tamagui";
import {
  useAppDispatch,
  useAppSelector,
} from "../../../../../app/features/hooks";
import { Badge } from "../../../components/custom/badge";
import { ActionButton } from "../../../components/custom/crm/panel";
import { DatePicker } from "../../../components/custom/datePicker";
import { AppInput } from "../../../components/custom/input";
import { toast } from "../../../components/custom/toast";
import {
  LogFollowupDrawer,
  RescheduleDrawer,
} from "../../ccd/followup/followup-drawers";
import {
  logFollowup,
  rescheduleFollowup,
} from "../../features/ccd/store/ccd.thunks";
import type {
  Followup,
  LogFollowupPayload,
  RescheduleFollowupPayload,
} from "../../features/ccd/types";
import { crmApi, errorText } from "../../features/crm/api";
import type { Customer } from "../../features/customer/types";
import { fetchMasterInquiryKinds } from "../../features/master/store/master.thunks";
import { formatDate, formatDateValue } from "../../utils/format/date";
import { Field } from "./fileField";

const failure = (error: unknown) =>
  typeof error === "string" && error ? error : errorText(error);

export function LeadFollowups({ customer }: { customer: Customer }) {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.crmProfile.profile);
  const kinds = useAppSelector((state) => state.crmMaster.inquiryKinds);
  const [items, setItems] = useState<Followup[] | null>(null);
  const [error, setError] = useState("");
  const [logOpen, setLogOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setError("");
    crmApi
      .get<Followup[]>(`/crm/inquiry/${customer.id}/activities/`)
      .then((data) => setItems(data ?? []))
      .catch((e) => setError(errorText(e)));
  }, [customer.id]);

  useEffect(load, [load]);
  useEffect(() => {
    if (!kinds.length) dispatch(fetchMasterInquiryKinds());
  }, [dispatch, kinds.length]);

  const pending = items?.find((f) => f.status === "pending");
  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    profile?.username ||
    "You";

  const save = async (run: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try {
      await run();
      toast.success(done);
    } catch (e) {
      toast.error(failure(e));
    } finally {
      setSaving(false);
      setLogOpen(false);
      setRescheduleOpen(false);
      // A failed save can still have changed data, so reload either way.
      load();
    }
  };

  if (!items) {
    return (
      <YStack paddingVertical="$10" alignItems="center" gap="$2">
        {error ? (
          <>
            <Text color="$secondaryText">{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text color="$color" fontWeight="600">
                Retry
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <ActivityIndicator size="large" color="#888" />
        )}
      </YStack>
    );
  }

  return (
    <YStack gap="$3">
      <ActionButton label="Log Follow-up" onPress={() => setLogOpen(true)} />
      {pending ? (
        <ActionButton
          label="Reschedule"
          tone="outline"
          onPress={() => setRescheduleOpen(true)}
        />
      ) : null}
      {!items.length ? (
        <Text color="$secondaryText" textAlign="center" paddingVertical="$6">
          No follow-ups yet
        </Text>
      ) : null}
      {items.map((item) => (
        <YStack
          key={item.id}
          gap="$1"
          padding="$3"
          borderWidth={1}
          borderColor="$outline"
          borderRadius={12}
        >
          <XStack justifyContent="space-between" alignItems="center">
            <Text fontWeight="600" color="$color">
              {item.contact_type || "Follow-up"}
            </Text>
            <Badge
              label={item.status}
              size="sm"
              variant={item.status === "pending" ? "warning" : "default"}
            />
          </XStack>
          <Text fontSize="$2" color="$secondaryText">
            {item.due_date ? formatDate(item.due_date) : "—"}
            {item.executive_name ? ` · ${item.executive_name}` : ""}
          </Text>
          {item.followup_details ? (
            <Text fontSize="$3" color="$color">
              {item.followup_details}
            </Text>
          ) : null}
        </YStack>
      ))}

      <LogFollowupDrawer
        open={logOpen}
        target={{
          inquiryId: customer.id,
          inquiryName: customer.name,
          inquiryKindId: customer.kind,
          pending: pending
            ? {
                due_date: pending.due_date,
                contact_type: pending.contact_type ?? "—",
                is_overdue: pending.is_overdue,
              }
            : null,
        }}
        kinds={kinds}
        userName={userName}
        loading={saving}
        onClose={() => setLogOpen(false)}
        onSubmit={(payload: LogFollowupPayload) =>
          save(
            () => dispatch(logFollowup(payload)).unwrap(),
            "Follow-up logged.",
          )
        }
      />
      <RescheduleDrawer
        open={rescheduleOpen}
        target={
          pending
            ? {
                id: pending.id,
                inquiryId: customer.id,
                inquiryName: customer.name,
                inquiryNo: customer.inq_no,
                dueDate: pending.due_date,
                contactType: pending.contact_type ?? "—",
              }
            : null
        }
        loading={saving}
        onClose={() => setRescheduleOpen(false)}
        onSubmit={(payload: RescheduleFollowupPayload) =>
          save(
            () => dispatch(rescheduleFollowup(payload)).unwrap(),
            "Follow-up rescheduled.",
          )
        }
      />
    </YStack>
  );
}

export function ReopenForm({
  inquiryId,
  onDone,
}: {
  inquiryId: number;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [date, setDate] = useState<Date | null>(null);
  const [picking, setPicking] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      await crmApi.send(`/crm/inquiry/${inquiryId}/reopen/`, {
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(date ? { next_follow_up_date: formatDateValue(date) } : {}),
      });
      toast.success("Inquiry reopened.");
      onDone();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <YStack gap="$3">
      <Field label="Reason (optional)">
        <AppInput
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={4}
          height={100}
        />
      </Field>
      <Field label="Next Follow-up Date (optional)">
        <ActionButton
          tone="outline"
          label={date ? formatDateValue(date) : "Choose date"}
          onPress={() => setPicking(true)}
        />
      </Field>
      <DatePicker
        visible={picking}
        selectedDate={date}
        minDate={new Date()}
        onDateSelect={(value) => {
          setDate(value);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
      <ActionButton label="Reopen" loading={loading} onPress={submit} />
    </YStack>
  );
}
