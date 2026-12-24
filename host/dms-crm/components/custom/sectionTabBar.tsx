import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import { Platform, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text, useTheme, YStack } from "tamagui";
import { TAB_BAR_HEIGHT } from "../../../../components/workspace/workspace-layout";
import { useCrmPermissions } from "../../app/features/crm/permissions";
import { CRM_PAGES, INCENTIVE_PAGES } from "./crmMenu";

const SECTIONS = [CRM_PAGES, INCENTIVE_PAGES];
const ITEM_WIDTH = 78;

const stripGroup = (path: string) => path.replace("/(crm)", "") || "/";

export function SectionTabBar({ pathname }: { pathname: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});

  const perms = useCrmPermissions();
  const current = stripGroup(pathname);
  const pages = SECTIONS.find((section) =>
    section.some((page) => stripGroup(page.path) === current),
  )?.filter((page) => page.allowed(perms));

  // Keep the open page in view, with one neighbour showing to its left.
  const reveal = (x: number) =>
    scroll.current?.scrollTo({
      x: Math.max(0, x - ITEM_WIDTH),
      animated: true,
    });

  useEffect(() => {
    const x = offsets.current[current];
    if (x !== undefined) reveal(x);
  }, [current]);

  if (!pages?.length) return null;

  return (
    // The wrapper shows behind the rounded corners instead of the layout's purple.
    <YStack backgroundColor="$background">
      <YStack
        backgroundColor="$background"
        borderTopLeftRadius={24}
        borderTopRightRadius={24}
        height={
          TAB_BAR_HEIGHT +
          (Platform.OS === "ios" ? insets.bottom / 2 : insets.bottom)
        }
        paddingTop={10}
        shadowColor="$black"
        shadowOffset={{ width: 0, height: -4 }}
        shadowOpacity={0.08}
        shadowRadius={10}
        elevation={12}
      >
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {pages.map(({ id, short, title, path, Icon }) => {
            const route = stripGroup(path);
            const active = route === current;
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityLabel={title}
                accessibilityState={{ selected: active }}
                // replace, so Back does not walk through every tab visited
                onPress={() => !active && router.replace(path as any)}
                onLayout={(event) => {
                  offsets.current[route] = event.nativeEvent.layout.x;
                  if (active) reveal(event.nativeEvent.layout.x);
                }}
                style={{
                  flexGrow: 1,
                  minWidth: ITEM_WIDTH,
                  alignItems: "center",
                  gap: 6,
                  paddingTop: 4,
                }}
              >
                <Icon
                  size={24}
                  color={active ? theme.primary?.val : theme.secondaryText?.val}
                />
                <Text
                  fontSize={11}
                  fontWeight={active ? "600" : "500"}
                  color={active ? "$primary" : "$foreground"}
                  numberOfLines={1}
                >
                  {short}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </YStack>
    </YStack>
  );
}
