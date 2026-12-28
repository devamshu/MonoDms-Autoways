import { useState } from "react";
import { TouchableOpacity } from "react-native";
import { Text, YStack } from "tamagui";
import { formatDateValue } from "../../../app/utils/format/date";
import { DatePicker } from "../datePicker";
import { AppInput } from "../input";

export function LinkText({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} hitSlop={8}>
      <Text fontSize="$3" fontWeight="600" color="$primary">
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Date input that, unlike the bare picker's default, allows past dates. */
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <YStack gap="$2">
      {label ? (
        <Text fontSize="$3" fontWeight="500" color="$color">
          {label}
        </Text>
      ) : null}
      <TouchableOpacity activeOpacity={0.8} onPress={() => setOpen(true)}>
        <YStack pointerEvents="none">
          <AppInput placeholder="Select date" value={value} />
        </YStack>
      </TouchableOpacity>
      <DatePicker
        visible={open}
        minDate={new Date(2000, 0, 1)}
        selectedDate={value ? new Date(value) : null}
        onClose={() => setOpen(false)}
        onDateSelect={(date) => {
          onChange(formatDateValue(date));
          setOpen(false);
        }}
      />
    </YStack>
  );
}
