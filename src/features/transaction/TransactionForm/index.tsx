import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  Controller,
  type SubmitErrorHandler,
  useForm,
  useWatch,
} from "react-hook-form";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CURRENCIES } from "@/features/managed-entity/ManagedEntityScreen/constants";
import type {
  CategoryRecord,
  TransactionRecord,
  WalletRecord,
} from "@/features/sync/types";
import {
  DEFAULT_TRANSACTION_TYPE,
  TRANSACTION_TYPES,
  formatLocalDate,
  isValidLocalDate,
} from "@/features/transaction/constants";
import {
  Form,
  FormDatePicker,
  FormField,
  FormSegmentedControl,
  FormSelect,
  FormTextInput,
} from "@/shared/components/Form";
import {
  colors,
  iconSizes,
  padding,
  spacing,
  typography,
} from "@/shared/theme/tokens";

const MAX_SAFE_AMOUNT_CENTS = BigInt(Number.MAX_SAFE_INTEGER);

export function isValidTransactionAmount(value: string) {
  if (!/^\d*(?:\.\d{0,2})?$/.test(value)) {
    return false;
  }
  const [whole = "", fraction = ""] = value.split(".");
  const normalizedWhole = whole.replace(/^0+/, "") || "0";
  if (normalizedWhole.length > 14) {
    return false;
  }
  const cents = BigInt(normalizedWhole) * BigInt(100) +
    BigInt(fraction.padEnd(2, "0") || "0");
  const amount = Number(value);
  const [representedWhole = "0", representedFraction = ""] =
    amount.toString().split(".");
  const representedCents =
    BigInt(representedWhole) * BigInt(100) +
    BigInt(representedFraction.padEnd(2, "0") || "0");
  return (
    cents > BigInt(0) &&
    cents <= MAX_SAFE_AMOUNT_CENTS &&
    Number.isFinite(amount) &&
    cents === representedCents
  );
}

export type TransactionFormValues = {
  amount: string;
  date: string;
  type: TransactionRecord["type"];
  walletId: string;
  categoryId: string;
  description: string;
  currency: string;
};

type TransactionFormProps = {
  wallets: WalletRecord[];
  categories: CategoryRecord[];
  error: string | null;
  isLoading: boolean;
  isSaving: boolean;
  labels: {
    amount: string;
    date: string;
    type: string;
    wallet: string;
    category: string;
    description: string;
    currency: string;
    more: string;
    submit: string;
    walletPlaceholder: string;
    categoryPlaceholder: string;
    amountPlaceholder: string;
    amountValidation: string;
    descriptionPlaceholder: string;
    dismissPicker: string;
    noMatchingCategories: string;
    getTypeLabel: (type: TransactionRecord["type"]) => string;
  };
  onSubmit: (values: TransactionFormValues) => void;
  onValidationError: SubmitErrorHandler<TransactionFormValues>;
};

export function TransactionForm({
  wallets,
  categories,
  error,
  isLoading,
  isSaving,
  labels,
  onSubmit,
  onValidationError,
}: TransactionFormProps) {
  const [isMoreExpanded, setIsMoreExpanded] = useState(false);
  const [hasInvalidAmountInput, setHasInvalidAmountInput] = useState(false);
  const form = useForm<TransactionFormValues>({
    defaultValues: {
      amount: "",
      date: formatLocalDate(new Date()),
      type: DEFAULT_TRANSACTION_TYPE,
      walletId: "",
      categoryId: "",
      description: "",
      currency: CURRENCIES[0],
    },
  });
  const selectedType = useWatch({
    control: form.control,
    name: "type",
  });
  const selectedWalletId = useWatch({
    control: form.control,
    name: "walletId",
  });
  const selectedCategoryId = useWatch({
    control: form.control,
    name: "categoryId",
  });
  const matchingCategories = useMemo(
    () => categories.filter((category) => category.type === selectedType),
    [categories, selectedType],
  );
  const walletIds = useMemo(
    () => wallets.map((wallet) => wallet.id),
    [wallets],
  );
  const categoryIds = useMemo(
    () => matchingCategories.map((category) => category.id),
    [matchingCategories],
  );
  const walletNames = useMemo(
    () => Object.fromEntries(wallets.map((wallet) => [wallet.id, wallet.name])),
    [wallets],
  );
  const categoryNames = useMemo(
    () =>
      Object.fromEntries(
        matchingCategories.map((category) => [category.id, category.name]),
      ),
    [matchingCategories],
  );
  const selectedWallet = wallets.find(
    (wallet) => wallet.id === selectedWalletId,
  );
  const selectedWalletCurrency = selectedWallet?.currency;
  const currencies: readonly string[] = selectedWallet &&
    !CURRENCIES.includes(
      selectedWallet.currency as (typeof CURRENCIES)[number],
    )
    ? [selectedWallet.currency, ...CURRENCIES]
    : CURRENCIES;

  const changeAmount = (value: string, onChange: (value: string) => void) => {
    const normalized = value.replace(",", ".");
    if (
      /^\d*(?:\.\d{0,2})?$/.test(normalized) &&
      (normalized === "" ||
        normalized === "." ||
        isValidTransactionAmount(normalized))
    ) {
      setHasInvalidAmountInput(false);
      form.clearErrors("amount");
      onChange(normalized);
      return;
    }
    setHasInvalidAmountInput(true);
    form.setError("amount", {
      type: "validate",
      message: labels.amountValidation,
    });
  };

  useEffect(() => {
    if (selectedWalletCurrency) {
      form.setValue("currency", selectedWalletCurrency);
    }
  }, [form, selectedWalletCurrency, selectedWalletId]);

  useEffect(() => {
    if (
      selectedCategoryId &&
      !categoryIds.includes(selectedCategoryId)
    ) {
      form.setValue("categoryId", "");
    }
  }, [categoryIds, form, selectedCategoryId]);

  useEffect(() => {
    if (
      selectedWalletId &&
      !walletIds.includes(selectedWalletId)
    ) {
      form.setValue("walletId", "");
    }
  }, [form, selectedWalletId, walletIds]);

  return (
    <Form
      error={error}
      form={form}
      isSubmitting={isLoading || isSaving}
      onInvalid={onValidationError}
      onSubmit={onSubmit}
      submitLabel={labels.submit}
    >
      <Controller
        control={form.control}
        name="amount"
        rules={{
          required: true,
          validate: (value) =>
            !hasInvalidAmountInput &&
            isValidTransactionAmount(value),
        }}
        render={({
          field: { onBlur, onChange, value },
          fieldState: { error: amountError },
        }) => (
          <FormField
            error={amountError ? labels.amountValidation : undefined}
            errorId="transaction-amount-error"
            label={labels.amount}
          >
            <FormTextInput
              aria-errormessage={
                amountError ? "transaction-amount-error" : undefined
              }
              aria-invalid={amountError ? true : undefined}
              accessibilityLabel={labels.amount}
              accessibilityHint={
                amountError ? labels.amountValidation : undefined
              }
              autoFocus
              inputMode="decimal"
              invalid={Boolean(amountError)}
              onBlur={onBlur}
              onChangeText={(nextValue) =>
                changeAmount(nextValue, onChange)
              }
              placeholder={labels.amountPlaceholder}
              value={value}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="date"
        rules={{
          required: true,
          validate: isValidLocalDate,
        }}
        render={({ field: { onChange, value } }) => (
          <FormField label={labels.date}>
            <FormDatePicker
              accessibilityLabel={labels.date}
              dismissLabel={labels.dismissPicker}
              onChange={onChange}
              value={value}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="type"
        render={({ field: { onChange, value } }) => (
          <FormField label={labels.type}>
            <FormSegmentedControl
              getLabel={labels.getTypeLabel}
              onChange={(type) => {
                form.setValue("categoryId", "");
                onChange(type);
              }}
              options={TRANSACTION_TYPES}
              value={value}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="walletId"
        rules={{ required: true, validate: (id) => walletIds.includes(id) }}
        render={({ field: { onChange, value } }) => (
          <FormField label={labels.wallet}>
            <FormSelect
              dismissLabel={labels.dismissPicker}
              getLabel={(id) => walletNames[id] ?? id}
              onChange={onChange}
              options={walletIds}
              placeholder={labels.walletPlaceholder}
              value={value}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="categoryId"
        rules={{ required: true, validate: (id) => categoryIds.includes(id) }}
        render={({ field: { onChange, value } }) => (
          <FormField label={labels.category}>
            <FormSelect
              dismissLabel={labels.dismissPicker}
              getLabel={(id) => categoryNames[id] ?? id}
              onChange={onChange}
              options={categoryIds}
              placeholder={
                categoryIds.length > 0
                  ? labels.categoryPlaceholder
                  : labels.noMatchingCategories
              }
              value={value}
            />
          </FormField>
        )}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isMoreExpanded }}
        onPress={() => setIsMoreExpanded((expanded) => !expanded)}
        style={styles.moreButton}
      >
        <View style={styles.moreDivider} />
        <View style={styles.moreContent}>
          <Text style={styles.moreLabel}>{labels.more}</Text>
          {isMoreExpanded ? (
            <ChevronUp color={colors.textSecondary} size={iconSizes.sm} />
          ) : (
            <ChevronDown color={colors.textSecondary} size={iconSizes.sm} />
          )}
        </View>
        <View style={styles.moreDivider} />
      </Pressable>

      {isMoreExpanded && (
        <View style={styles.moreFields}>
          <Controller
            control={form.control}
            name="description"
            render={({ field: { onBlur, onChange, value } }) => (
              <FormField label={labels.description}>
                <FormTextInput
                  accessibilityLabel={labels.description}
                  multiline
                  onBlur={onBlur}
                  onChangeText={onChange}
                  placeholder={labels.descriptionPlaceholder}
                  style={styles.description}
                  textAlignVertical="top"
                  value={value}
                />
              </FormField>
            )}
          />

          <Controller
            control={form.control}
            name="currency"
            rules={{
              required: true,
              validate: (currency) => currencies.includes(currency),
            }}
            render={({ field: { onChange, value } }) => (
              <FormField label={labels.currency}>
                <FormSelect
                  dismissLabel={labels.dismissPicker}
                  onChange={onChange}
                  options={currencies}
                  value={value}
                />
              </FormField>
            )}
          />
        </View>
      )}
    </Form>
  );
}

const styles = StyleSheet.create({
  moreButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  moreDivider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  moreContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  moreLabel: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.medium,
    fontSize: typography.fontSize.md,
  },
  moreFields: {
    gap: spacing.xl,
  },
  description: {
    height: 96,
    paddingVertical: padding.controlVertical,
  },
});
