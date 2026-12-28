import { isValidElement, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react-native";
import { Text, XStack, YStack, useTheme } from "tamagui";

export type InfoRow = [label: string, value: ReactNode, color?: string];

const isBlank = (value: ReactNode) =>
  value === null || value === undefined || value === "" || value === "—";

export function InfoCard({
  title,
  subtitle,
  icon: Icon,
  rows = [],
  hideEmpty = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  rows?: InfoRow[];
  hideEmpty?: boolean;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const shown = hideEmpty ? rows.filter(([, value]) => !isBlank(value)) : rows;
  if (hideEmpty && !shown.length && !children) return null;

  return (
    <YStack
      gap="$3"
      padding="$4"
      borderRadius={16}
      borderWidth={1}
      borderColor="$outline"
      backgroundColor="$background"
    >
      {title ? (
        <XStack
          alignItems="center"
          gap="$3"
          paddingBottom="$3"
          borderBottomWidth={1}
          borderBottomColor="$outline"
        >
          {Icon ? (
            <YStack
              width={36}
              height={36}
              borderRadius={10}
              alignItems="center"
              justifyContent="center"
              backgroundColor="$backgroundSecondary"
            >
              <Icon size={18} color={theme.primary?.val} />
            </YStack>
          ) : null}
          <YStack flex={1}>
            <Text fontSize="$4" fontWeight="700" color="$color">
              {title}
            </Text>
            {subtitle ? (
              <Text fontSize="$2" color="$secondaryText">
                {subtitle}
              </Text>
            ) : null}
          </YStack>
        </XStack>
      ) : null}
      {shown.map(([label, value, color], index) => (
        <XStack
          key={`${label}-${index}`}
          justifyContent="space-between"
          alignItems="flex-start"
          gap="$4"
          paddingVertical="$1"
        >
          <Text fontSize="$3" color="$secondaryText">
            {label}
          </Text>
          {isValidElement(value) ? (
            <XStack flex={1} justifyContent="flex-end">
              {value}
            </XStack>
          ) : (
            <Text
              flex={1}
              textAlign="right"
              fontSize="$3"
              fontWeight="600"
              color={(color ?? "$color") as any}
            >
              {isBlank(value) ? "—" : value}
            </Text>
          )}
        </XStack>
      ))}
      {children}
    </YStack>
  );
}

export function Chip({ label }: { label: string }) {
  return (
    <YStack
      paddingHorizontal="$3"
      paddingVertical="$1.5"
      borderRadius={20}
      backgroundColor="$backgroundSecondary"
    >
      <Text fontSize="$2" fontWeight="600" color="$color">
        {label}
      </Text>
    </YStack>
  );
}

export function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <XStack
      justifyContent="space-between"
      alignItems="center"
      paddingTop="$3"
      borderTopWidth={1}
      borderTopColor="$outline"
    >
      <Text fontSize="$4" fontWeight="700" color="$color">
        {label}
      </Text>
      <Text fontSize="$5" fontWeight="700" color="$primary">
        {value}
      </Text>
    </XStack>
  );
}

export function HeroCard({
  overline,
  title,
  caption,
  badge,
  figures = [],
}: {
  overline?: string;
  title: string;
  caption?: string;
  badge?: ReactNode;
  figures?: [label: string, value: string][];
}) {
  return (
    <YStack gap="$4" padding="$4" borderRadius={20} backgroundColor="$primary">
      <YStack gap="$1">
        {overline ? (
          <Text fontSize="$3" color="white" opacity={0.8}>
            {overline}
          </Text>
        ) : null}
        <Text fontSize="$8" fontWeight="700" color="white">
          {title}
        </Text>
        {caption ? (
          <Text fontSize="$2" color="white" opacity={0.8}>
            {caption}
          </Text>
        ) : null}
        {badge}
      </YStack>
      {figures.length ? (
        <XStack gap="$3">
          {figures.map(([label, value]) => (
            <YStack key={label} flex={1} gap="$1">
              <Text fontSize="$2" color="white" opacity={0.8}>
                {label}
              </Text>
              <Text fontSize="$4" fontWeight="700" color="white">
                {value}
              </Text>
            </YStack>
          ))}
        </XStack>
      ) : null}
    </YStack>
  );
}
