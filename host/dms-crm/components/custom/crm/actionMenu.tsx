import { TouchableOpacity } from "react-native";
import { ChevronRight, type Eye } from "lucide-react-native";
import { Text, XStack, YStack, useTheme } from "tamagui";

export interface ActionItem<K extends string = string> {
  key: K;
  label: string;
  Icon: typeof Eye;
  enabled: boolean;
  info?: string;
}

const ROW_ENABLED_STYLE = { opacity: 1 } as const;
const ROW_DISABLED_STYLE = { opacity: 0.45 } as const;

export function ActionRow<K extends string>({
  item,
  onPress,
}: {
  item: ActionItem<K>;
  onPress: (key: K) => void;
}) {
  const theme = useTheme();
  const color = item.enabled ? theme.color?.val : theme.secondaryText?.val;
  const Icon = item.Icon;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      disabled={!item.enabled}
      onPress={() => onPress(item.key)}
      style={item.enabled ? ROW_ENABLED_STYLE : ROW_DISABLED_STYLE}
    >
      <XStack alignItems="center" gap="$3" paddingVertical={14}>
        <Icon size={20} color={color} />
        <YStack flex={1}>
          <Text fontSize="$4" color="$color" fontWeight="500">
            {item.label}
          </Text>
          {item.info ? (
            <Text fontSize="$2" color="$secondaryText">
              {item.info}
            </Text>
          ) : null}
        </YStack>
        {item.enabled ? (
          <ChevronRight size={20} color={theme.secondaryText?.val} />
        ) : null}
      </XStack>
    </TouchableOpacity>
  );
}

export function ActionSections<K extends string>({
  sections,
  onPress,
}: {
  sections: { title: string; items: ActionItem<K>[] }[];
  onPress: (key: K) => void;
}) {
  return sections
    .filter((section) => section.items.length)
    .map((section) => (
      <YStack key={section.title} marginBottom="$2">
        <Text
          fontSize="$2"
          fontWeight="700"
          color="$secondaryText"
          textTransform="uppercase"
          marginBottom="$1"
        >
          {section.title}
        </Text>
        {section.items.map((item) => (
          <ActionRow key={item.key} item={item} onPress={onPress} />
        ))}
      </YStack>
    ));
}
