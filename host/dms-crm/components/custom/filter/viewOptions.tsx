import { TouchableOpacity } from "react-native";
import { Text, XStack, YStack } from "tamagui";
import type { ViewGroup } from "./filterContext";

export function ViewOptions({
  group,
  value,
  onChange,
}: {
  group: ViewGroup;
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <YStack gap="$2">
      <Text fontSize="$3" fontWeight="600" color="$color">
        {group.label}
      </Text>
      <XStack flexWrap="wrap" gap="$2">
        {group.options.map((option) => {
          const active = option.key === value;
          return (
            <TouchableOpacity
              key={option.key}
              onPress={() => onChange(option.key)}
            >
              <YStack
                paddingHorizontal={14}
                paddingVertical={8}
                borderRadius={20}
                borderWidth={1}
                borderColor={active ? "$primary" : "$outline"}
                backgroundColor={active ? "$primary" : "transparent"}
              >
                <Text
                  fontSize="$3"
                  fontWeight="600"
                  color={active ? "white" : option.urgent ? "$error" : "$color"}
                >
                  {option.label}
                </Text>
              </YStack>
            </TouchableOpacity>
          );
        })}
      </XStack>
    </YStack>
  );
}
