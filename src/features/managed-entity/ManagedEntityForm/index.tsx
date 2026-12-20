import { Controller, useForm } from "react-hook-form";
import {
  Form,
  FormField,
  FormSelect,
  FormSegmentedControl,
  FormTextInput,
} from "@/shared/components/Form";
import { NAME_MAX_LENGTH } from "@/features/managed-entity/ManagedEntityScreen/constants";
import type { CategoryRecord, WalletRecord } from "@/features/sync/types";

type ManagedEntityType = WalletRecord["type"] | CategoryRecord["type"];

export type ManagedEntityFormValues = {
  name: string;
  currency: string;
  type: ManagedEntityType;
};

type ManagedEntityFormProps = {
  subtitle: string;
  nameLabel: string;
  namePlaceholder: string;
  defaultName: string;
  includeCurrency: boolean;
  defaultCurrency: string;
  currencyLabel?: string;
  currencyPlaceholder?: string;
  currencies: readonly string[];
  typeLabel: string;
  types: readonly ManagedEntityType[];
  defaultType: ManagedEntityType;
  getTypeLabel: (type: ManagedEntityType) => string;
  error: string | null;
  submitLabel: string;
  isSaving: boolean;
  onSubmit: (values: ManagedEntityFormValues) => void;
  onValidationError: () => void;
};

export function ManagedEntityForm({
  subtitle,
  nameLabel,
  namePlaceholder,
  defaultName,
  includeCurrency,
  defaultCurrency,
  currencyLabel,
  currencyPlaceholder,
  currencies,
  typeLabel,
  types,
  defaultType,
  getTypeLabel,
  error,
  submitLabel,
  isSaving,
  onSubmit,
  onValidationError,
}: ManagedEntityFormProps) {
  const form = useForm<ManagedEntityFormValues>({
    defaultValues: {
      name: defaultName,
      currency: defaultCurrency,
      type: defaultType,
    },
  });

  return (
    <Form
      error={error}
      form={form}
      isSubmitting={isSaving}
      onInvalid={onValidationError}
      onSubmit={onSubmit}
      submitLabel={submitLabel}
      subtitle={subtitle}
    >
      <Controller
        control={form.control}
        name="name"
        rules={{ required: true, maxLength: NAME_MAX_LENGTH }}
        render={({ field: { onBlur, onChange, value } }) => (
          <FormField label={nameLabel}>
            <FormTextInput
              autoCapitalize="sentences"
              autoFocus
              maxLength={NAME_MAX_LENGTH}
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder={namePlaceholder}
              returnKeyType="done"
              value={value}
            />
          </FormField>
        )}
      />

      {includeCurrency &&
        currencyLabel &&
        currencyPlaceholder && (
          <Controller
            control={form.control}
            name="currency"
            rules={{
              required: true,
              validate: (currency) => currencies.includes(currency),
            }}
            render={({ field: { onChange, value } }) => (
              <FormField label={currencyLabel}>
                <FormSelect
                  onChange={onChange}
                  options={currencies}
                  placeholder={currencyPlaceholder}
                  value={value}
                />
              </FormField>
            )}
          />
        )}

      <Controller
        control={form.control}
        name="type"
        render={({ field: { onChange, value } }) => (
          <FormField label={typeLabel}>
            <FormSegmentedControl
              getLabel={getTypeLabel}
              onChange={onChange}
              options={types}
              value={value}
            />
          </FormField>
        )}
      />
    </Form>
  );
}
