import { ReactNode, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from "react-native";
import { Button, ScrollView, Text, XStack, YStack } from "tamagui";
import { errorText } from "../../../app/features/crm/api";
import { Dropdown, type DropdownOption } from "../dropdown";
import { AppInput } from "../input";
import { toast } from "../toast";

const FLEX = { flex: 1 } as const;
const CONTENT = { padding: 16, paddingBottom: 48 } as const;

// A slide-over panel supplies only the header, so screens bring their own scrolling.
export function PanelBody({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={FLEX}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        flex={1}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={CONTENT}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <YStack gap="$3">{children}</YStack>
        </TouchableWithoutFeedback>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function ActionButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  tone = "primary",
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  tone?: "primary" | "danger" | "outline";
}) {
  const outline = tone === "outline";
  return (
    <Button
      onPress={onPress}
      disabled={loading || disabled}
      opacity={disabled ? 0.5 : 1}
      backgroundColor={
        outline ? "transparent" : tone === "danger" ? "$error" : "$primary"
      }
      borderWidth={outline ? 1 : 0}
      borderColor="$primary"
      height={46}
      borderRadius={12}
      pressStyle={{ opacity: 0.8 }}
    >
      <Text color={outline ? "$primary" : "white"} fontWeight="600">
        {loading ? "Please wait..." : label}
      </Text>
    </Button>
  );
}

/** `onSubmit` must throw on failure so the typed reason is kept. */
export function ReasonForm({
  description,
  label = "Reason",
  required = true,
  options,
  optionsLabel = "Reason",
  submitLabel,
  tone = "primary",
  onSubmit,
}: {
  description?: string;
  label?: string;
  required?: boolean;
  /** When given, a required select is shown above the text field. */
  options?: DropdownOption[];
  optionsLabel?: string;
  submitLabel: string;
  tone?: "primary" | "danger";
  onSubmit: (values: { reason: string; option: string }) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [option, setOption] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (options && !option) {
      toast.error(`${optionsLabel} is required`);
      return;
    }
    if (required && !reason.trim()) {
      toast.error(`${label} is required`);
      return;
    }
    setLoading(true);
    try {
      await onSubmit({ reason: reason.trim(), option });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <YStack gap="$3">
      {description ? (
        <Text fontSize="$3" color="$secondaryText">
          {description}
        </Text>
      ) : null}
      {options ? (
        <Dropdown
          label={optionsLabel}
          required
          placeholder={`Select ${optionsLabel.toLowerCase()}`}
          options={options}
          value={option}
          onChange={setOption}
        />
      ) : null}
      <YStack gap="$2">
        <Text fontSize="$3" fontWeight="500" color="$color">
          {label}
          {required ? " *" : " (optional)"}
        </Text>
        <AppInput
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={4}
          height={100}
        />
      </YStack>
      <ActionButton
        label={submitLabel}
        tone={tone}
        loading={loading}
        onPress={submit}
      />
    </YStack>
  );
}

export function StatusTabs({
  tabs,
  value,
  onChange,
}: {
  /** `urgent` reddens an unselected tab that needs attention. */
  tabs: { key: string; label: string; urgent?: boolean }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      flexGrow={0}
      flexShrink={0}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12 }}
    >
      <XStack gap="$2">
        {tabs.map((tab) => {
          const active = tab.key === value;
          return (
            <TouchableOpacity key={tab.key} onPress={() => onChange(tab.key)}>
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
                  color={active ? "white" : tab.urgent ? "$error" : "$color"}
                >
                  {tab.label}
                </Text>
              </YStack>
            </TouchableOpacity>
          );
        })}
      </XStack>
    </ScrollView>
  );
}
