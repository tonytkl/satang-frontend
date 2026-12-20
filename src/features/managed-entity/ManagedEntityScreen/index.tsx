import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import {
  ArrowLeft,
  Plus,
  Tags,
  Wallet,
} from "lucide-react-native";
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
import { subscribeToRecordChanges } from "@/features/sync/events";
import { syncRepository } from "@/features/sync/repository";
import {
  ManagedEntityForm,
  type ManagedEntityFormValues,
} from "@/features/managed-entity/ManagedEntityForm";
import {
  CATEGORY_TYPES,
  CURRENCIES,
  DEFAULT_CATEGORY_TYPE,
  DEFAULT_CURRENCY,
  DEFAULT_NAME,
  DEFAULT_WALLET_TYPE,
  MANAGED_TYPE,
  WALLET_TYPES,
} from "@/features/managed-entity/ManagedEntityScreen/constants";
import type {
  CategoryRecord,
  LocalRecord,
  WalletRecord,
} from "@/features/sync/types";
import { RecordList } from "@/shared/components/RecordList";
import {
  colors,
  iconSizes,
  padding,
  radii,
  spacing,
  typography,
} from "@/shared/theme/tokens";

type ManagedType = (typeof MANAGED_TYPE)[keyof typeof MANAGED_TYPE];
type ViewMode = "list" | "form";
type ManagedRecord =
  | LocalRecord<WalletRecord>
  | LocalRecord<CategoryRecord>;

type ManagedEntityScreenProps = {
  managedType: ManagedType;
};

export function ManagedEntityScreen({
  managedType,
}: ManagedEntityScreenProps) {
  const { t } = useTranslation();
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [records, setRecords] = useState<ManagedRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<ManagedRecord | null>(
    null,
  );

  const scope = useMemo(() => {
    try {
      return getBackgroundSyncTarget().scope;
    } catch {
      return null;
    }
  }, []);

  const loadRecords = useCallback(
    async (type: ManagedType) => {
      setIsLoading(true);
      setError(null);
      try {
        if (!scope) {
          throw new Error("The app environment is not configured.");
        }
        const loaded = await syncRepository.listRecords(scope, type);
        setRecords(
          loaded.filter(
            (item): item is ManagedRecord =>
              !item.deleted &&
              item.entityType === type &&
              "name" in item.record,
          ),
        );
      } catch (loadError) {
        console.error(`Could not load ${type} records.`, loadError);
        setError(t("more.errors.load"));
      } finally {
        setIsLoading(false);
      }
    },
    [scope, t],
  );

  useEffect(() => {
    const unsubscribe = subscribeToRecordChanges((change) => {
      if (
        scope &&
        change.scope.environment === scope.environment &&
        change.scope.accountId === scope.accountId &&
        change.entityType === managedType
      ) {
        void loadRecords(managedType);
      }
    });

    void Promise.resolve().then(() => loadRecords(managedType));
    return unsubscribe;
  }, [loadRecords, managedType, scope]);

  const openForm = () => {
    setEditingRecord(null);
    setError(null);
    setViewMode("form");
  };

  const openEditForm = (record: ManagedRecord) => {
    setEditingRecord(record);
    setError(null);
    setViewMode("form");
  };

  const goBack = () => {
    setError(null);
    if (viewMode === "form") {
      setViewMode("list");
      return;
    }
    router.navigate("/more");
  };

  const saveRecord = async (
    values: ManagedEntityFormValues,
  ) => {
    const trimmedName = values.name.trim();
    const normalizedCurrency = values.currency.trim().toUpperCase();
    if (!scope) {
      setError(t("more.errors.validation"));
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const updatedAt = new Date().toISOString();
      const createdAt = editingRecord?.record.createdAt ?? updatedAt;
      const id = editingRecord?.record.id ?? randomUUID();
      if (managedType === MANAGED_TYPE.WALLET) {
        const wallet: WalletRecord = {
          id,
          name: trimmedName,
          currency: normalizedCurrency,
          type: values.type as WalletRecord["type"],
          isActive: true,
          createdAt,
        };
        await syncRepository.saveRecord(
          scope,
          MANAGED_TYPE.WALLET,
          wallet,
          updatedAt,
        );
      } else {
        const category: CategoryRecord = {
          id,
          name: trimmedName,
          type: values.type as CategoryRecord["type"],
          isActive: true,
          createdAt,
        };
        await syncRepository.saveRecord(
          scope,
          MANAGED_TYPE.CATEGORY,
          category,
          updatedAt,
        );
      }
      setViewMode("list");
    } catch (saveError) {
      console.error(
        `Could not ${editingRecord ? "update" : "create"} ${managedType}.`,
        saveError,
      );
      setError(t("more.errors.save"));
    } finally {
      setIsSaving(false);
    }
  };

  const title =
    managedType === MANAGED_TYPE.WALLET
      ? t("more.wallets")
      : t("more.categories");

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.safeArea}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityLabel={t("more.back")}
            accessibilityRole="button"
            hitSlop={spacing.md}
            onPress={goBack}
            style={styles.backButton}
          >
            <ArrowLeft
              color={colors.text}
              size={iconSizes.md}
              strokeWidth={2.2}
            />
          </Pressable>
          <Text style={styles.title}>{title}</Text>
          {viewMode === "list" && (
            <Pressable
              accessibilityLabel={t("more.addNew")}
              accessibilityRole="button"
              onPress={openForm}
              style={styles.headerAddButton}
            >
              <Plus
                color={colors.onPrimary}
                size={iconSizes.sm}
                strokeWidth={2.5}
              />
            </Pressable>
          )}
        </View>

        {viewMode === "form" ? (
          <ManagedEntityForm
            currencyLabel={t("more.currency")}
            currencyPlaceholder={t("more.currencyPlaceholder")}
            currencies={CURRENCIES}
            defaultCurrency={
              editingRecord &&
              "currency" in editingRecord.record
                ? editingRecord.record.currency
                : DEFAULT_CURRENCY
            }
            defaultName={editingRecord?.record.name ?? DEFAULT_NAME}
            defaultType={
              editingRecord?.record.type ??
              (managedType === MANAGED_TYPE.WALLET
                ? DEFAULT_WALLET_TYPE
                : DEFAULT_CATEGORY_TYPE)
            }
            error={error}
            getTypeLabel={(type) =>
              t(`more.types.${type.toLowerCase()}`)
            }
            isSaving={isSaving}
            nameLabel={t("more.name")}
            namePlaceholder={
              managedType === MANAGED_TYPE.WALLET
                ? t("more.walletNamePlaceholder")
                : t("more.categoryNamePlaceholder")
            }
            includeCurrency={managedType === MANAGED_TYPE.WALLET}
            onSubmit={(values) => void saveRecord(values)}
            onValidationError={() => setError(t("more.errors.validation"))}
            types={
              managedType === MANAGED_TYPE.WALLET
                ? WALLET_TYPES
                : CATEGORY_TYPES
            }
            submitLabel={
              editingRecord
                ? t("more.saveChanges")
                : managedType === MANAGED_TYPE.WALLET
                  ? t("more.createWallet")
                  : t("more.createCategory")
            }
            subtitle={
              editingRecord
                ? t("more.editFormSubtitle")
                : managedType === MANAGED_TYPE.WALLET
                  ? t("more.walletFormSubtitle")
                  : t("more.categoryFormSubtitle")
            }
            typeLabel={t("more.type")}
          />
        ) : (
          <RecordList
            addLabel={t("more.addNew")}
            emptyDescription={
              managedType === MANAGED_TYPE.WALLET
                ? t("more.emptyWalletsDescription")
                : t("more.emptyCategoriesDescription")
            }
            emptyIcon={
              managedType === MANAGED_TYPE.WALLET ? (
                <Wallet
                  color={colors.secondary}
                  size={iconSizes["2xl"]}
                  strokeWidth={1.6}
                />
              ) : (
                <Tags
                  color={colors.secondary}
                  size={iconSizes["2xl"]}
                  strokeWidth={1.6}
                />
              )
            }
            emptyTitle={
              managedType === MANAGED_TYPE.WALLET
                ? t("more.emptyWallets")
                : t("more.emptyCategories")
            }
            error={error}
            errorTitle={t("more.errors.title")}
            getDescription={(item) =>
              "currency" in item.record
                ? `${item.record.currency} · ${t(`more.types.${item.record.type.toLowerCase()}`)}`
                : t(`more.types.${item.record.type.toLowerCase()}`)
            }
            getKey={(item) => item.record.id}
            getTitle={(item) => item.record.name}
            isLoading={isLoading}
            onAdd={openForm}
            onPress={openEditForm}
            onRetry={() => void loadRecords(managedType)}
            recordIcon={
              managedType === MANAGED_TYPE.WALLET ? (
                <Wallet
                  color={colors.primary}
                  size={iconSizes.md}
                  strokeWidth={1.8}
                />
              ) : (
                <Tags
                  color={colors.secondary}
                  size={iconSizes.md}
                  strokeWidth={1.8}
                />
              )
            }
            records={records}
            retryLabel={t("more.retry")}
          />
        )}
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
    flex: 1,
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize["2xl"],
    lineHeight: typography.fontSize["2xl"] * typography.lineHeight.tight,
    textAlign: "center",
  },
  backButton: {
    position: "absolute",
    zIndex: 1,
    left: padding.screenHorizontal,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAddButton: {
    position: "absolute",
    right: padding.screenHorizontal,
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
});
