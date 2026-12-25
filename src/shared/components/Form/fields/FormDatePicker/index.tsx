import { FormTextInput } from "@/shared/components/Form/fields/FormTextInput";

export type FormDatePickerProps = {
  accessibilityLabel: string;
  dismissLabel?: string;
  value: string;
  onChange: (value: string) => void;
};

export function FormDatePicker({
  accessibilityLabel,
  value,
  onChange,
}: FormDatePickerProps) {
  return (
    <FormTextInput
      accessibilityLabel={accessibilityLabel}
      onChangeText={onChange}
      placeholder="YYYY-MM-DD"
      value={value}
    />
  );
}
