import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getBackgroundSyncTarget } from "@/features/sync/config";
import {
  subscribeToRecordChanges,
  subscribeToSyncCommits,
} from "@/features/sync/events";
import { syncRepository } from "@/features/sync/repository";
import type {
  CategoryRecord,
  TransactionRecord,
  WalletRecord,
} from "@/features/sync/types";
import {
  TransactionForm,
  type TransactionFormValues,
} from "@/features/transaction/TransactionForm";
import {
  colors,
  iconSizes,
  padding,
  spacing,
  typography,
} from "@/shared/theme/tokens";

export default function AddTransaction() {
  const { t } = useTranslation();
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const scope = useMemo(() => {
    try {
      return getBackgroundSyncTarget().scope;
    } catch {
      return null;
    }
  }, []);

  const loadOptions = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      if (!scope) {
        throw new Error("The app environment is not configured.");
      }
      const [loadedWallets, loadedCategories] = await Promise.all([
        syncRepository.listRecords(scope, "wallet"),
        syncRepository.listRecords(scope, "category"),
      ]);
      setWallets(
        loadedWallets.flatMap((item) =>
          !item.deleted &&
          item.entityType === "wallet" &&
          "currency" in item.record &&
          "isActive" in item.record &&
          item.record.isActive
            ? [item.record as WalletRecord]
            : [],
        ),
      );
      setCategories(
        loadedCategories.flatMap((item) =>
          !item.deleted &&
          item.entityType === "category" &&
          "name" in item.record &&
          !("currency" in item.record) &&
          item.record.isActive
            ? [item.record as CategoryRecord]
            : [],
        ),
      );
    } catch (loadError) {
      console.error("Could not load transaction options.", loadError);
      setLoadError(t("transaction.errors.load"));
    } finally {
      setIsLoading(false);
    }
  }, [scope, t]);

  useEffect(() => {
    const unsubscribeFromRecords = subscribeToRecordChanges((change) => {
      if (
        scope &&
        change.scope.environment === scope.environment &&
        change.scope.accountId === scope.accountId &&
        (change.entityType === "wallet" || change.entityType === "category")
      ) {
        void Promise.resolve().then(() => loadOptions());
      }
    });
    const unsubscribeFromSync = subscribeToSyncCommits((commit) => {
      if (
        scope &&
        commit.scope.environment === scope.environment &&
        commit.scope.accountId === scope.accountId
      ) {
        void Promise.resolve().then(() => loadOptions());
      }
    });

    void Promise.resolve().then(() => loadOptions());
    return () => {
      unsubscribeFromRecords();
      unsubscribeFromSync();
    };
  }, [loadOptions, scope]);

  const saveTransaction = async (values: TransactionFormValues) => {
    setSubmissionError(null);
    if (!scope) {
      setSubmissionError(t("transaction.errors.validation"));
      return;
    }
    const wallet = wallets.find((item) => item.id === values.walletId);
    const category = categories.find((item) =>
      item.id === values.categoryId && item.type === values.type
    );
    const amount = Number(values.amount);
    if (!wallet || !category || !Number.isFinite(amount) || amount <= 0) {
      setSubmissionError(t("transaction.errors.validation"));
      return;
    }

    setIsSaving(true);
    try {
      const timestamp = new Date().toISOString();
      const transaction: TransactionRecord = {
        id: randomUUID(),
        walletId: wallet.id,
        walletName: wallet.name,
        type: values.type,
        amount,
        currency: values.currency.trim().toUpperCase(),
        categoryId: category.id,
        categoryName: category.name,
        date: values.date,
        createdAt: timestamp,
        ...(values.description.trim()
          ? { description: values.description.trim() }
          : {}),
      };
      await syncRepository.saveRecord(
        scope,
        "transaction",
        transaction,
        timestamp,
      );
      router.back();
    } catch (saveError) {
      console.error("Could not save the transaction.", saveError);
      setSubmissionError(t("transaction.errors.save"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.safeArea}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityLabel={t("transaction.back")}
            accessibilityRole="button"
            disabled={isSaving}
            hitSlop={spacing.md}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <ArrowLeft
              color={colors.text}
              size={iconSizes.md}
              strokeWidth={2.2}
            />
          </Pressable>
          <Text style={styles.title}>
            {t("pageTitles.addTransaction")}
          </Text>
        </View>

        <TransactionForm
          categories={categories}
          error={submissionError ?? loadError}
          isLoading={isLoading}
          isSaving={isSaving}
          labels={{
            amount: t("transaction.amount"),
            amountPlaceholder: t("transaction.amountPlaceholder"),
            amountValidation: t("transaction.amountValidation"),
            category: t("transaction.category"),
            categoryPlaceholder: t("transaction.categoryPlaceholder"),
            currency: t("transaction.currency"),
            date: t("transaction.date"),
            description: t("transaction.description"),
            descriptionPlaceholder: t(
              "transaction.descriptionPlaceholder",
            ),
            dismissPicker: t("transaction.dismissPicker"),
            more: t("transaction.more"),
            noMatchingCategories: t(
              "transaction.noMatchingCategories",
            ),
            submit: t("transaction.submit"),
            type: t("transaction.type"),
            wallet: t("transaction.wallet"),
            walletPlaceholder: t("transaction.walletPlaceholder"),
            getTypeLabel: (type) =>
              t(`transaction.types.${type.toLowerCase()}`),
          }}
          onSubmit={(values) => void saveTransaction(values)}
          onValidationError={() =>
            setSubmissionError(t("transaction.errors.validation"))
          }
          wallets={wallets}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    minHeight: 72,
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize["2xl"],
    lineHeight: typography.fontSize["2xl"] * typography.lineHeight.tight,
  },
  backButton: {
    position: "absolute",
    left: padding.screenHorizontal,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
