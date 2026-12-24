import { Alert, TouchableOpacity } from "react-native";
import { Button, Text, XStack, YStack } from "tamagui";
import type { ReactNode } from "react";
import { RequiredLabel } from "../../../components/custom/requiredLabel";
import type { UploadFile } from "../../features/customer/types";

export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <YStack gap="$2">
      {required ? (
        <RequiredLabel>{label}</RequiredLabel>
      ) : (
        <Text fontSize="$3" fontWeight="500" color="$color">
          {label}
        </Text>
      )}
      {children}
    </YStack>
  );
}

export async function pickImage(): Promise<UploadFile | null> {
  try {
    const ImagePicker = await import("expo-image-picker");
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission required", "Gallery permission is required.");
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return null;
    const asset = result.assets[0];
    return {
      uri: asset.uri,
      name: asset.fileName ?? asset.uri.split("/").pop() ?? "upload.jpg",
      type: asset.mimeType ?? "image/jpeg",
    };
  } catch {
    Alert.alert("Error", "Failed to pick an image. Please try again.");
    return null;
  }
}

export function FileField({
  label,
  value,
  required,
  onPick,
  onClear,
}: {
  label: string;
  value: UploadFile | null;
  required?: boolean;
  onPick: () => void;
  onClear: () => void;
}) {
  return (
    <Field label={label} required={required}>
      <XStack gap="$2" alignItems="center">
        <Button
          flex={1}
          onPress={onPick}
          backgroundColor="$inputBackground"
          borderWidth={1}
          borderColor="$inputBorderColor"
          height={46}
          borderRadius={12}
          pressStyle={{ opacity: 0.8 }}
        >
          <Text numberOfLines={1} color="$descriptionText" fontSize="$3">
            {value ? value.name : "Choose image"}
          </Text>
        </Button>
        {value ? (
          <TouchableOpacity onPress={onClear} hitSlop={8}>
            <Text color="$error" fontSize="$3" fontWeight="600">
              Remove
            </Text>
          </TouchableOpacity>
        ) : null}
      </XStack>
    </Field>
  );
}
