import type { ReactNode } from "react";
import {
  FormProvider,
  type FieldValues,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormReturn,
} from "react-hook-form";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";
import { FormError } from "@/shared/components/Form/fields/FormError";
import {
  colors,
  layout,
  padding,
  radii,
  spacing,
  typography,
} from "@/shared/theme/tokens";
export { FormField } from "@/shared/components/Form/fields/FormField";
export { FormDatePicker } from "@/shared/components/Form/fields/FormDatePicker";
export { FormError } from "@/shared/components/Form/fields/FormError";
export { FormSelect } from "@/shared/components/Form/fields/FormSelect";
export { FormSegmentedControl } from "@/shared/components/Form/fields/FormSegmentedControl";
export { FormTextInput } from "@/shared/components/Form/fields/FormTextInput";

type FormProps<TFieldValues extends FieldValues> = {
  form: UseFormReturn<TFieldValues>;
  children: ReactNode;
  subtitle?: string;
  error?: string | null;
  submitLabel: string;
  isSubmitting: boolean;
  onSubmit: SubmitHandler<TFieldValues>;
  onInvalid?: SubmitErrorHandler<TFieldValues>;
};

export function Form<TFieldValues extends FieldValues>({
  form,
  children,
  subtitle,
  error,
  submitLabel,
  isSubmitting,
  onSubmit,
  onInvalid,
}: FormProps<TFieldValues>) {
  return (
    <FormProvider {...form}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        {children}
        {error && <FormError message={error} />}
        <Pressable
          accessibilityLabel={submitLabel}
          accessibilityRole="button"
          accessibilityState={{ busy: isSubmitting, disabled: isSubmitting }}
          disabled={isSubmitting}
          onPress={() => void form.handleSubmit(onSubmit, onInvalid)()}
          testID="form-submit"
          style={({ pressed }) => [
            styles.submitButton,
            (pressed || isSubmitting) && styles.submitButtonPressed,
          ]}
        >
          {isSubmitting && (
            <ActivityIndicator color={colors.onPrimary} />
          )}
          <Text style={styles.submitButtonText}>{submitLabel}</Text>
        </Pressable>
      </ScrollView>
    </FormProvider>
  );
}

const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: padding.screenVertical,
    gap: layout.sectionGap,
  },
  subtitle: {
    color: colors.textSecondary,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
    lineHeight: typography.fontSize.md * typography.lineHeight.normal,
  },
  submitButton: {
    minHeight: 50,
    paddingHorizontal: padding.controlHorizontal,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  submitButtonPressed: {
    opacity: 0.82,
  },
  submitButtonText: {
    color: colors.onPrimary,
    fontFamily: typography.fontFamily.body.semibold,
    fontSize: typography.fontSize.md,
  },
});
