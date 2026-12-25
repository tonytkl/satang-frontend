import { router } from "expo-router";
import { Wallet } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getBackgroundSyncTarget } from "@/features/sync/config";
import {
  subscribeToRecordChanges,
  subscribeToSyncCommits,
} from "@/features/sync/events";
import { syncRepository } from "@/features/sync/repository";
import type {
  LocalRecord,
  TransactionRecord,
} from "@/features/sync/types";
import { TRANSACTION_TYPE_SIGNS } from "@/features/transaction/constants";
import { RecordList } from "@/shared/components/RecordList";
import {
  colors,
  iconSizes,
  padding,
  spacing,
  typography,
} from "@/shared/theme/tokens";

type TransactionLocalRecord = LocalRecord<TransactionRecord>;

function parseTransactionDate(value: string) {
  return Date.parse(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
}

function formatTransactionDate(value: string) {
  const date = new Date(parseTransactionDate(value));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function formatTransactionAmount(record: TransactionRecord) {
  const sign =
    record.amount < 0 ? "" : TRANSACTION_TYPE_SIGNS[record.type];
  return `${sign}${record.amount.toFixed(2)} ${record.currency}`;
}

export function TransactionList() {
  const { t } = useTranslation();
  const [records, setRecords] = useState<TransactionLocalRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scope = useMemo(() => {
    try {
      return getBackgroundSyncTarget().scope;
    } catch {
      return null;
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (!scope) {
        throw new Error("The app environment is not configured.");
      }
      const loaded = await syncRepository.listRecords(scope, "transaction");
      setRecords(
        loaded
          .filter(
            (item): item is TransactionLocalRecord =>
              !item.deleted &&
              item.entityType === "transaction" &&
              "amount" in item.record,
          )
          .sort((a, b) =>
            (parseTransactionDate(b.record.date) -
              parseTransactionDate(a.record.date)) ||
            (Date.parse(b.record.createdAt) - Date.parse(a.record.createdAt)) ||
            b.record.createdAt.localeCompare(a.record.createdAt),
          ),
      );
    } catch (loadError) {
      console.error("Could not load transactions.", loadError);
      setError(t("home.errors.load"));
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
        change.entityType === "transaction"
      ) {
        void Promise.resolve().then(() => loadTransactions());
      }
    });
    const unsubscribeFromSync = subscribeToSyncCommits((commit) => {
      if (
        scope &&
        commit.scope.environment === scope.environment &&
        commit.scope.accountId === scope.accountId
      ) {
        void Promise.resolve().then(() => loadTransactions());
      }
    });

    void Promise.resolve().then(() => loadTransactions());
    return () => {
      unsubscribeFromRecords();
      unsubscribeFromSync();
    };
  }, [loadTransactions, scope]);

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>{t("pageTitles.home")}</Text>
      </View>
      <RecordList
        addLabel={t("home.addTransaction")}
        emptyDescription={t("home.emptyDescription")}
        emptyIcon={
          <Wallet
            color={colors.secondary}
            size={iconSizes["2xl"]}
            strokeWidth={1.6}
          />
        }
        emptyTitle={t("home.emptyTitle")}
        error={error}
        errorTitle={t("home.errors.title")}
        getDescription={(item) => {
          const description = item.record.description?.trim();
          return [
            description ? item.record.categoryName : null,
            item.record.walletName,
            formatTransactionAmount(item.record),
            formatTransactionDate(item.record.date),
          ]
            .filter(Boolean)
            .join(" · ");
        }}
        getError={(item) => item.error ?? null}
        getKey={(item) => item.record.id}
        getTitle={(item) =>
          item.record.description?.trim() || item.record.categoryName
        }
        isLoading={isLoading}
        onAdd={() => router.push("/add")}
        onRetry={() => void loadTransactions()}
        recordIcon={
          <Wallet
            color={colors.primary}
            size={iconSizes.md}
            strokeWidth={1.8}
          />
        }
        records={records}
        retryLabel={t("home.retry")}
      />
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize["2xl"],
    lineHeight: typography.fontSize["2xl"] * typography.lineHeight.tight,
  },
});
