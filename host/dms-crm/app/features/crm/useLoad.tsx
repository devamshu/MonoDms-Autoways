import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ActivityIndicator } from "react-native";
import { Text, YStack } from "tamagui";
import { errorText } from "./api";
import { LinkText } from "../../../components/custom/crm/fields";

/**
 * One-shot read with loading / error state. `key` identifies the request: the
 * loader runs again when it changes, or on `reload()`.
 */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loader = useRef(load);
  loader.current = load;
  const request = useRef(0);

  const reload = useCallback(async () => {
    const current = ++request.current;
    setError(null);
    try {
      const result = await loader.current();
      if (current === request.current) setData(result);
    } catch (e) {
      if (current === request.current) setError(errorText(e, "Failed to load"));
    }
  }, []);

  useEffect(() => {
    setData(null);
    reload();
  }, [key, reload]);

  return { data, error, reload };
}

/** Placeholder to render while `useLoad` has no data yet. */
export function LoadState({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry: () => void;
}): ReactNode {
  return (
    <YStack paddingVertical="$10" alignItems="center" gap="$2">
      {error ? (
        <>
          <Text color="$secondaryText" textAlign="center">
            {error}
          </Text>
          <LinkText label="Retry" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator size="large" color="#888" />
      )}
    </YStack>
  );
}
