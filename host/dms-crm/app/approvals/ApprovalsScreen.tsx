import { useState } from "react";
import { Text, YStack } from "tamagui";
import { StatusTabs } from "../../components/custom/crm/panel";
import { useCrmPermissions } from "../features/crm/permissions";
import { ApprovalList } from "./ApprovalList";
import { QUEUES, type ApprovalState } from "./queues";

const STATES: { key: ApprovalState; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

export function ApprovalsScreen() {
  const perms = useCrmPermissions();
  const [selected, setSelected] = useState("");
  const [state, setState] = useState<ApprovalState>("pending");

  const queues = QUEUES.filter((queue) => queue.allowed(perms));
  const queue = queues.find((q) => q.key === selected) ?? queues[0];

  if (!queue) {
    return (
      <YStack
        flex={1}
        alignItems="center"
        justifyContent="center"
        padding="$4"
        backgroundColor="$background"
      >
        <Text color="$secondaryText" textAlign="center">
          You do not have permission to review approval requests.
        </Text>
      </YStack>
    );
  }

  return (
    <YStack flex={1} backgroundColor="$background">
      <StatusTabs tabs={queues} value={queue.key} onChange={setSelected} />
      <StatusTabs
        tabs={STATES}
        value={state}
        onChange={(key) => setState(key as ApprovalState)}
      />
      <ApprovalList key={`${queue.key}-${state}`} queue={queue} state={state} />
    </YStack>
  );
}
