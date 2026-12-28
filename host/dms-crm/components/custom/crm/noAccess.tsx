import { Text, YStack } from "tamagui";

export function NoAccess() {
  return (
    <YStack
      flex={1}
      alignItems="center"
      justifyContent="center"
      padding="$8"
      backgroundColor="$background"
    >
      <Text color="$secondaryText" textAlign="center">
        You don&apos;t have permission to view this page.
      </Text>
    </YStack>
  );
}
