import {
  ComponentRef,
  createContext,
  ReactNode,
  RefObject,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dimensions, ScrollView, ScrollViewProps, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { YStack } from "tamagui";
import { useScreenRefresh } from "./useScreenRefresh";
import { TAB_BAR_HEIGHT } from "./workspace-layout";

const TAB_BAR_CLEARANCE = TAB_BAR_HEIGHT + 10;

/** How far below the screen a list's end may be before more of it is wanted. */
const END_DISTANCE = 200;

const ScrollContext = createContext<Set<() => void> | null>(null);

/**
 * Calls `onEnd` when the view `end` is on, or near, the screen: as the
 * surrounding ScreenScrollView is scrolled, and after `version` changes.
 */
export function useScrollEnd(
  end: RefObject<ComponentRef<typeof View> | null>,
  onEnd: () => void,
  version: unknown,
) {
  const listeners = useContext(ScrollContext);
  const latest = useRef(onEnd);
  useEffect(() => {
    latest.current = onEnd;
  });

  const check = useCallback(() => {
    end.current?.measureInWindow((_x, y, width) => {
      // A hidden screen measures as zero.
      if (width > 0 && y < Dimensions.get("window").height + END_DISTANCE) {
        latest.current();
      }
    });
  }, [end]);

  useEffect(() => {
    if (!listeners) return;
    listeners.add(check);
    return () => {
      listeners.delete(check);
    };
  }, [listeners, check]);

  useEffect(() => {
    // Wait for the new rows to be laid out.
    const timer = setTimeout(check, 300);
    return () => clearTimeout(timer);
  }, [check, version]);
}

interface Props extends ScrollViewProps {
  children: ReactNode;
  padded?: boolean;
  extraBottomSpace?: number;
  // Pull-to-refresh handler. When provided, a swipe-down refresh with a themed
  // spinner is wired up; the gesture is auth-gated (see useScreenRefresh).
  onRefresh?: () => Promise<unknown> | unknown;
}

export function ScreenScrollView({
  children,
  padded = true,
  extraBottomSpace = 0,
  onRefresh,
  contentContainerStyle,
  ...rest
}: Props) {
  const insets = useSafeAreaInsets();
  const { refreshControl } = useScreenRefresh(onRefresh);
  const [listeners] = useState(() => new Set<() => void>());

  return (
    <ScrollContext.Provider value={listeners}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        {...rest}
        refreshControl={refreshControl}
        scrollEventThrottle={100}
        onScroll={() => listeners.forEach((check) => check())}
        contentContainerStyle={[
          {
            flexGrow: 1,
            paddingBottom: TAB_BAR_CLEARANCE + extraBottomSpace + insets.bottom,
          },
          contentContainerStyle,
        ]}
      >
        {padded ? <YStack padding="$4">{children}</YStack> : children}
      </ScrollView>
    </ScrollContext.Provider>
  );
}
