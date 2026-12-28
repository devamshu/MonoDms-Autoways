// components/custom/badge.tsx
import { ReactNode } from "react";
import { Text, XStack, useTheme } from "tamagui";

export interface BadgeProps {
  label?: string;
  children?: ReactNode;
  variant?: "success" | "error" | "warning" | "info" | "neutral";
  size?: "sm" | "md" | "lg";
}

const variantConfig = {
  success: {
    bg: "success",
    color: "white",
  },
  error: {
    bg: "error",
    color: "white",
  },
  warning: {
    bg: "pending",
    color: "white",
  },
  info: {
    bg: "ongoing",
    color: "white",
  },
  neutral: {
    bg: "#7C3AED",
    color: "white",
  },
} as const;

const sizeConfig = {
  sm: { px: 10, py: 3, fontSize: 11, borderRadius: 14 },
  md: { px: 14, py: 5, fontSize: 12, borderRadius: 16 },
  lg: { px: 18, py: 7, fontSize: 14, borderRadius: 20 },
} as const;

export function Badge({
  label,
  children,
  variant = "info",
  size = "sm",
}: BadgeProps) {
  const theme = useTheme();
  const { bg, color } = variantConfig[variant];
  const { px, py, fontSize, borderRadius } = sizeConfig[size];

  const displayContent = label ?? children;

  return (
    <XStack
      backgroundColor={theme[bg]?.get() ?? bg}
      paddingHorizontal={px}
      paddingVertical={py}
      borderRadius={borderRadius}
      alignSelf="flex-start"
    >
      <Text fontSize={fontSize} fontWeight="500" color={theme[color]?.get()}>
        {displayContent}
      </Text>
    </XStack>
  );
}

/** One colour per meaning, for every status and lead kind in the CRM. */
const VARIANTS: Record<string, BadgeProps["variant"]> = {
  approved: "success",
  confirmed: "success",
  paid: "success",
  active: "success",
  connected: "success",
  completed: "success",
  done: "success",
  delivered: "success",
  sold: "success",
  actual_inquiry: "success",

  rejected: "error",
  declined: "error",
  cancelled: "error",
  not_connected: "error",
  "didn't_answer": "error",
  failed: "error",
  lost: "error",
  overdue: "error",
  false_enquiry: "error",
  false_enquiries: "error",
  hot: "error",

  pending: "warning",
  pending_approval: "warning",
  initiated: "warning",
  in_progress: "warning",
  unanswered: "warning",
  booked: "warning",
  warm: "warning",

  closed: "neutral",
  frozen: "neutral",
};

/** Anything unlisted (open, ongoing, cold, ...) is blue. */
export const getBadgeVariant = (
  status: string | null | undefined,
): BadgeProps["variant"] =>
  status
    ? (VARIANTS[status.toLowerCase().replace(/\s+/g, "_")] ?? "info")
    : "neutral";

/** A status as the server spells it, shown as a tag. */
export function StatusBadge({
  status,
  label,
}: {
  status?: string | null;
  label?: string | null;
}) {
  if (!status) return <Text color="$color">—</Text>;
  const words = status.replace(/_/g, " ");
  return (
    <Badge
      label={label ?? words.charAt(0).toUpperCase() + words.slice(1)}
      variant={getBadgeVariant(status)}
    />
  );
}
