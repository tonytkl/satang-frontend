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
  BackHandler,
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
  VIEW_MODE,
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
type ViewMode = (typeof VIEW_MODE)[keyof typeof VIEW_MODE];
type ManagedRecord =
  | LocalRecord<WalletRecord>
  | LocalRecord<CategoryRecord>;

type ManagedEntityScreenProps = {
  managedType: ManagedType;
  routeMode?: ViewMode;
  recordId?: string;
};

export function ManagedEntityScreen({
  managedType,
  routeMode,
  recordId,
}: ManagedEntityScreenProps) {
  const { t } = useTranslation();
  const [localViewMode, setViewMode] = useState<ViewMode>(VIEW_MODE.LIST);
  const [records, setRecords] = useState<ManagedRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<ManagedRecord | null>(
    null,
  );
  const viewMode = routeMode ?? localViewMode;
  const routedEditingRecord =
    recordId && recordId !== "new"
      ? records.find((record) => record.record.id === recordId) ?? null
      : null;
  const activeEditingRecord = routeMode ? routedEditingRecord : editingRecord;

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
      setListError(null);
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
        setListError(t("more.errors.load"));
      } finally {
        setIsLoading(false);
      }
    },
    [scope, t],
  );

  useEffect(() => {
    const unsubscribeFromRecords = subscribeToRecordChanges((change) => {
      if (
        scope &&
        change.scope.environment === scope.environment &&
        change.scope.accountId === scope.accountId &&
        change.entityType === managedType
      ) {
        void loadRecords(managedType);
      }
    });
    const unsubscribeFromSync = subscribeToSyncCommits((commit) => {
      if (
        scope &&
        commit.scope.environment === scope.environment &&
        commit.scope.accountId === scope.accountId
      ) {
        void loadRecords(managedType);
      }
    });

    void Promise.resolve().then(() => loadRecords(managedType));
    return () => {
      unsubscribeFromRecords();
      unsubscribeFromSync();
    };
  }, [loadRecords, managedType, scope]);

  const openForm = () => {
    if (routeMode) {
      router.push(
        managedType === MANAGED_TYPE.WALLET
          ? {
              pathname: "/wallets/[recordId]",
              params: { recordId: "new" },
            }
          : {
              pathname: "/categories/[recordId]",
              params: { recordId: "new" },
            },
      );
      return;
    }
    setEditingRecord(null);
    setFormError(null);
    setViewMode(VIEW_MODE.FORM);
  };

  const openEditForm = (record: ManagedRecord) => {
    if (routeMode) {
      router.push(
        managedType === MANAGED_TYPE.WALLET
          ? {
              pathname: "/wallets/[recordId]",
              params: { recordId: record.record.id },
            }
          : {
              pathname: "/categories/[recordId]",
              params: { recordId: record.record.id },
            },
      );
      return;
    }
    setEditingRecord(record);
    setFormError(null);
    setViewMode(VIEW_MODE.FORM);
  };

  const goBack = () => {
    if (!routeMode && viewMode === VIEW_MODE.FORM) {
      if (isSaving) {
        return;
      }
      setFormError(null);
      setViewMode(VIEW_MODE.LIST);
      return;
    }
    router.back();
  };

  useEffect(() => {
    if (routeMode || viewMode !== VIEW_MODE.FORM) {
      return;
    }
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!isSaving) {
          setFormError(null);
          setViewMode(VIEW_MODE.LIST);
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [isSaving, routeMode, viewMode]);

  const saveRecord = async (
    values: ManagedEntityFormValues,
  ) => {
    const trimmedName = values.name.trim();
    const normalizedCurrency = values.currency.trim().toUpperCase();
    if (!scope) {
      setFormError(t("more.errors.validation"));
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const updatedAt = new Date().toISOString();
      const createdAt = activeEditingRecord?.record.createdAt ?? updatedAt;
      const id = activeEditingRecord?.record.id ?? randomUUID();
      if (managedType === MANAGED_TYPE.WALLET) {
        const wallet: WalletRecord = {
          id,
          name: trimmedName,
          currency: normalizedCurrency,
          type: values.type as WalletRecord["type"],
          isActive: activeEditingRecord?.record.isActive ?? true,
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
          isActive: activeEditingRecord?.record.isActive ?? true,
          createdAt,
        };
        await syncRepository.saveRecord(
          scope,
          MANAGED_TYPE.CATEGORY,
          category,
          updatedAt,
        );
      }
      if (routeMode) {
        router.back();
      } else {
        setViewMode(VIEW_MODE.LIST);
      }
    } catch (saveError) {
      console.error(
        `Could not ${activeEditingRecord ? "update" : "create"} ${managedType}.`,
        saveError,
      );
      setFormError(t("more.errors.save"));
    } finally {
      setIsSaving(false);
    }
  };

  const title =
    managedType === MANAGED_TYPE.WALLET
      ? t("more.wallets")
      : t("more.categories");
  if (routeMode === VIEW_MODE.FORM && recordId !== "new" && !activeEditingRecord) {
    return null;
  }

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
            accessibilityState={{
              disabled: viewMode === VIEW_MODE.FORM && isSaving,
            }}
            disabled={viewMode === VIEW_MODE.FORM && isSaving}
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
          {viewMode === VIEW_MODE.LIST && (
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

        {viewMode === VIEW_MODE.FORM ? (
          <ManagedEntityForm
            currencyLabel={t("more.currency")}
            currencyPlaceholder={t("more.currencyPlaceholder")}
            currencyDismissLabel={t("more.closeCurrencyPicker")}
            currencies={CURRENCIES}
            defaultCurrency={
              activeEditingRecord &&
              "currency" in activeEditingRecord.record
                ? activeEditingRecord.record.currency
                : DEFAULT_CURRENCY
            }
            defaultName={activeEditingRecord?.record.name ?? DEFAULT_NAME}
            defaultType={
              activeEditingRecord?.record.type ??
              (managedType === MANAGED_TYPE.WALLET
                ? DEFAULT_WALLET_TYPE
                : DEFAULT_CATEGORY_TYPE)
            }
            error={formError}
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
            onValidationError={(validationErrors) =>
              setFormError(
                validationErrors.name
                  ? t("more.errors.nameValidation")
                  : t("more.errors.currencyValidation"),
              )
            }
            types={
              managedType === MANAGED_TYPE.WALLET
                ? WALLET_TYPES
                : CATEGORY_TYPES
            }
            submitLabel={
              activeEditingRecord
                ? t("more.saveChanges")
                : managedType === MANAGED_TYPE.WALLET
                  ? t("more.createWallet")
                  : t("more.createCategory")
            }
            subtitle={
              activeEditingRecord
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
            error={listError}
            errorTitle={t("more.errors.title")}
            getDescription={(item) =>
              "currency" in item.record
                ? `${item.record.currency} · ${t(`more.types.${item.record.type.toLowerCase()}`)}`
                : t(`more.types.${item.record.type.toLowerCase()}`)
            }
            getError={(item) => item.error ?? null}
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
