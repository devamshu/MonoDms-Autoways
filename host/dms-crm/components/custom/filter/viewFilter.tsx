import { useFocusEffect } from "expo-router";
import { ChevronDown } from "lucide-react-native";
import { useCallback, useEffect, useRef } from "react";
import { TouchableOpacity } from "react-native";
import { Text, useTheme, XStack } from "tamagui";
import { useFilters, type ViewGroup } from "./filterContext";

/**
 * Puts the screen's views in the header filter drawer and shows, in one line,
 * which are selected. Tapping the line opens the drawer.
 */
export function ViewFilter({ groups }: { groups: ViewGroup[] }) {
  const theme = useTheme();
  const { setViews, openCurrentFilters } = useFilters();
  const latest = useRef(groups);
  useEffect(() => {
    latest.current = groups;
  });
  // Publish only when what is shown changes; `onChange` is read when called.
  const signature = JSON.stringify(groups);

  useFocusEffect(
    useCallback(() => {
      const published: Omit<ViewGroup, "onChange">[] = JSON.parse(signature);
      setViews(
        published.map((group) => ({
          ...group,
          onChange: (key) =>
            latest.current.find((item) => item.id === group.id)?.onChange(key),
        })),
      );
      return () => setViews([]);
    }, [signature, setViews]),
  );

  const selected = groups
    .map((g) => g.options.find((option) => option.key === g.value)?.label)
    .filter(Boolean)
    .join(" · ");

  return (
    <TouchableOpacity onPress={openCurrentFilters}>
      <XStack
        alignItems="center"
        gap={6}
        paddingHorizontal={16}
        paddingTop={16}
        paddingBottom={4}
      >
        <Text fontSize="$5" fontWeight="700" color="$color">
          {selected}
        </Text>
        <ChevronDown size={16} color={theme.secondaryText?.val} />
      </XStack>
    </TouchableOpacity>
  );
}
