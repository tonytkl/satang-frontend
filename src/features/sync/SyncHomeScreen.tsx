import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import {
  getBackendMode,
  resolveBackendScope,
} from "@/shared/config/config";
import {
  syncCoordinator,
  type SyncCoordinatorPort,
} from "@/features/sync/coordinator";
import {
  syncRepository,
  type SyncRepositoryPort,
} from "@/features/sync/repository";
import {
  createSampleData,
  deleteLocalRecord,
  editLocalRecord,
} from "@/features/sync/service";
import { getTestAccountId } from "@/features/sync/testCredentials";
import { colors, padding, radii, spacing, typography } from "@/shared/theme/tokens";
import type {
  EntityType,
  LocalRecord,
  RejectedOperation,
  SyncScope,
} from "@/features/sync/types";

type RecordLists = Record<EntityType, LocalRecord[]>;

type SyncHomeScreenProps = {
  repository?: SyncRepositoryPort;
  coordinator?: SyncCoordinatorPort;
};

const emptyRecords: RecordLists = {
  wallet: [],
  category: [],
  transaction: [],
};

function getScopeKey(scope: SyncScope): string {
  return `${scope.environment}\u0000${scope.accountId}`;
}

function getRecordLabel(record: LocalRecord): string {
  if ("name" in record.record) {
    return record.record.name;
  }
  return `${record.record.amount} ${record.record.currency} - ${record.record.description ?? ""}`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function RecordList({
  entityType,
  records,
  scope,
  busy,
  onEdit,
  onDelete,
  t,
}: {
  entityType: EntityType;
  records: LocalRecord[];
  scope: SyncScope;
  busy: boolean;
  onEdit: (scope: SyncScope, entityType: EntityType, id: string) => void;
  onDelete: (scope: SyncScope, entityType: EntityType, id: string) => void;
  t: (key: string) => string;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t(`sync.entities.${entityType}`)}</Text>
      {records.map((item) => (
        <View key={item.record.id} style={styles.record}>
          <Text style={styles.bodyText}>{getRecordLabel(item)}</Text>
          <View style={styles.recordActions}>
            {!item.deleted ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => onEdit(scope, entityType, item.record.id)}
                style={[styles.smallButton, busy && styles.disabled]}
              >
                <Text style={styles.secondaryButtonText}>{t("sync.edit")}</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onDelete(scope, entityType, item.record.id)}
              style={[styles.smallButton, busy && styles.disabled]}
            >
              <Text style={styles.deleteText}>
                {t(item.deleted ? "sync.retryDelete" : "sync.delete")}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

// TODO: Remove this prototype screen, its tests, and its UI strings when the real app is ready.
// TODO: Add periodic sync separately.
export function SyncHomeScreen({
  repository = syncRepository,
  coordinator = syncCoordinator,
}: SyncHomeScreenProps) {
  const { t } = useTranslation();
  const [baseUrl, setBaseUrl] = useState(
    process.env.EXPO_PUBLIC_BASE_API_URL ?? "",
  );
  const [token, setToken] = useState("");
  const [records, setRecords] = useState<RecordLists>(emptyRecords);
  const [loadedScopeKey, setLoadedScopeKey] = useState("");
  const [rejected, setRejected] = useState<RejectedOperation[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorScopeKey, setErrorScopeKey] = useState("");
  const [status, setStatus] = useState("");
  const [statusScopeKey, setStatusScopeKey] = useState("");

  const modeResult = useMemo(() => {
    try {
      return { mode: getBackendMode(), error: "" };
    } catch (modeError) {
      return { mode: undefined, error: getErrorMessage(modeError) };
    }
  }, []);
  const mode = modeResult.mode;

  const scopeResult = useMemo(() => {
    if (!mode) {
      return { scope: undefined, error: "" };
    }
    try {
      const accountId =
        mode === "local" ? "local-user" : getTestAccountId(token);
      if (!accountId) {
        throw new Error("Enter a Cognito ID token with a valid sub claim.");
      }
      return { scope: resolveBackendScope(mode, baseUrl, accountId), error: "" };
    } catch (scopeError) {
      return { scope: undefined, error: getErrorMessage(scopeError) };
    }
  }, [baseUrl, mode, token]);
  const activeScopeKey = scopeResult.scope
    ? getScopeKey(scopeResult.scope)
    : "";
  const scopeReady = Boolean(activeScopeKey && loadedScopeKey === activeScopeKey);
  const visibleRecords = scopeReady ? records : emptyRecords;
  const visibleRejected = scopeReady ? rejected : [];

  async function refresh(scope: SyncScope): Promise<void> {
    const [localRecords, rejectedOperations, outboxCount] = await Promise.all([
      repository.listRecords(scope),
      repository.getRejectedOperations(scope),
      repository.getOutboxCount(scope),
    ]);
    setRecords({
      wallet: localRecords.filter((item) => item.entityType === "wallet"),
      category: localRecords.filter((item) => item.entityType === "category"),
      transaction: localRecords.filter(
        (item) => item.entityType === "transaction",
      ),
    });
    setRejected(rejectedOperations);
    setPendingCount(outboxCount);
    setLoadedScopeKey(getScopeKey(scope));
  }

  useEffect(() => {
    let active = true;
    const scope = scopeResult.scope;
    async function loadRecords(selectedScope: SyncScope): Promise<void> {
      try {
        const [localRecords, rejectedOperations, outboxCount] = await Promise.all([
          repository.listRecords(selectedScope),
          repository.getRejectedOperations(selectedScope),
          repository.getOutboxCount(selectedScope),
        ]);
        if (!active) {
          return;
        }
        setRecords({
          wallet: localRecords.filter(
            (item) => item.entityType === "wallet",
          ),
          category: localRecords.filter(
            (item) => item.entityType === "category",
          ),
          transaction: localRecords.filter(
            (item) => item.entityType === "transaction",
          ),
        });
        setRejected(rejectedOperations);
        setPendingCount(outboxCount);
        setLoadedScopeKey(getScopeKey(selectedScope));
      } catch (loadError) {
        if (active) {
          setError(getErrorMessage(loadError));
          setErrorScopeKey(getScopeKey(selectedScope));
        }
      }
    }

    if (scope) {
      void loadRecords(scope);
    }

    return () => {
      active = false;
    };
  }, [repository, scopeResult.scope]);

  async function perform(
    action: (scope: SyncScope) => Promise<void>,
  ): Promise<void> {
    const scope = scopeResult.scope;
    if (!scope || busy) {
      return;
    }
    setBusy(true);
    setError("");
    setErrorScopeKey(getScopeKey(scope));
    setStatus("");
    try {
      await action(scope);
      await refresh(scope);
    } catch (actionError) {
      setError(getErrorMessage(actionError));
      setErrorScopeKey(getScopeKey(scope));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        testID="sync-content"
      >
        <Text style={styles.title}>{t("sync.title")}</Text>
        <Text style={styles.secondaryText}>{t("sync.temporaryNote")}</Text>
        {mode ? (
          <Text style={styles.environment}>{t("sync.environment", { mode })}</Text>
        ) : null}
        {mode === "prod" ? (
          <Text style={styles.warning}>{t("sync.productionWarning")}</Text>
        ) : null}
        <Text style={styles.label}>{t("sync.apiBaseUrl")}</Text>
        <TextInput
          accessibilityLabel={t("sync.apiBaseUrl")}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setBaseUrl}
          placeholder={t("sync.apiBaseUrl")}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          value={baseUrl}
        />
        {mode && mode !== "local" ? (
          <>
            <Text style={styles.label}>{t("sync.idToken")}</Text>
            <TextInput
              accessibilityLabel={t("sync.idToken")}
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setToken}
              placeholder={t("sync.idToken")}
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={styles.input}
              value={token}
            />
          </>
        ) : null}
        {modeResult.error ? (
          <Text style={styles.error}>{modeResult.error}</Text>
        ) : null}
        {scopeResult.error ? (
          <Text style={styles.error}>{scopeResult.error}</Text>
        ) : null}
        {scopeResult.scope ? (
          <>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !scopeReady}
                onPress={() => {
                  void perform((scope) =>
                    createSampleData(repository, scope),
                  );
                }}
                style={[
                  styles.button,
                  styles.secondaryButton,
                  (busy || !scopeReady) && styles.disabled,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t("sync.addSampleData")}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy || !scopeReady}
                onPress={() => {
                  void perform(async (scope) => {
                    const summary = await coordinator.sync(
                      scope,
                      baseUrl,
                      mode === "local" ? "" : token,
                    );
                    setStatus(
                      t("sync.complete", {
                        accepted: summary.accepted,
                        conflicts: summary.conflicts,
                        rejected: summary.rejected,
                      }),
                    );
                    setStatusScopeKey(getScopeKey(scope));
                  });
                }}
                style={[
                  styles.button,
                  styles.primaryButton,
                  (busy || !scopeReady) && styles.disabled,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {busy ? t("sync.working") : t("sync.syncNow")}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  void perform(async () => undefined);
                }}
                style={[
                  styles.button,
                  styles.secondaryButton,
                  busy && styles.disabled,
                ]}
              >
                <Text style={styles.secondaryButtonText}>{t("sync.refresh")}</Text>
              </Pressable>
            </View>
            <RecordList
              busy={busy}
              entityType="wallet"
              onDelete={(scope, entityType, id) => {
                void perform(() =>
                  deleteLocalRecord(repository, scope, entityType, id),
                );
              }}
              onEdit={(scope, entityType, id) => {
                void perform(() =>
                  editLocalRecord(repository, scope, entityType, id),
                );
              }}
              records={visibleRecords.wallet}
              scope={scopeResult.scope}
              t={t}
            />
            <RecordList
              busy={busy}
              entityType="category"
              onDelete={(scope, entityType, id) => {
                void perform(() =>
                  deleteLocalRecord(repository, scope, entityType, id),
                );
              }}
              onEdit={(scope, entityType, id) => {
                void perform(() =>
                  editLocalRecord(repository, scope, entityType, id),
                );
              }}
              records={visibleRecords.category}
              scope={scopeResult.scope}
              t={t}
            />
            <RecordList
              busy={busy}
              entityType="transaction"
              onDelete={(scope, entityType, id) => {
                void perform(() =>
                  deleteLocalRecord(repository, scope, entityType, id),
                );
              }}
              onEdit={(scope, entityType, id) => {
                void perform(() =>
                  editLocalRecord(repository, scope, entityType, id),
                );
              }}
              records={visibleRecords.transaction}
              scope={scopeResult.scope}
              t={t}
            />
            {visibleRejected.map((item) => (
              <Text key={item.operationId} style={styles.error}>
                {t("sync.recordError", {
                  type: t(`sync.entities.${item.entityType}`),
                  id: item.id,
                  message: item.message,
                })}
              </Text>
            ))}
            {scopeReady ? (
              <Text style={styles.secondaryText}>
                {t("sync.pendingCount", { count: pendingCount })}
              </Text>
            ) : null}
          </>
        ) : null}
        {scopeReady && statusScopeKey === activeScopeKey ? (
          <Text style={styles.bodyText}>{status}</Text>
        ) : null}
        {scopeResult.scope && errorScopeKey === activeScopeKey && error ? (
          <Text style={styles.error}>{error}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: padding.screenHorizontal,
    paddingVertical: padding.screenVertical,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize["2xl"],
  },
  bodyText: {
    color: colors.text,
    fontSize: typography.fontSize.md,
  },
  secondaryText: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.sm,
    lineHeight: 20,
  },
  environment: {
    color: colors.text,
    fontSize: typography.fontSize.sm,
    fontWeight: "600",
  },
  warning: {
    color: colors.danger,
    fontSize: typography.fontSize.md,
    fontWeight: "600",
  },
  label: {
    color: colors.text,
    fontSize: typography.fontSize.sm,
    fontWeight: "600",
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSize.md,
  },
  actions: {
    gap: spacing.sm,
  },
  button: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  primaryButtonText: {
    color: colors.onPrimary,
    fontSize: typography.fontSize.md,
    fontWeight: "600",
    textAlign: "center",
  },
  secondaryButtonText: {
    color: colors.text,
    fontSize: typography.fontSize.md,
    fontWeight: "600",
    textAlign: "center",
  },
  disabled: {
    opacity: 0.5,
  },
  section: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.fontSize.lg,
    fontWeight: "600",
  },
  record: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    padding: padding.card,
    gap: spacing.sm,
  },
  recordActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  smallButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  deleteText: {
    color: colors.danger,
    fontSize: typography.fontSize.md,
    fontWeight: "600",
  },
  error: {
    color: colors.danger,
    fontSize: typography.fontSize.sm,
    lineHeight: 20,
  },
});
