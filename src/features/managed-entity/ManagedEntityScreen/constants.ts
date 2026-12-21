import type { CategoryRecord, WalletRecord } from "@/features/sync/types";

export const MANAGED_TYPE = {
  WALLET: "wallet",
  CATEGORY: "category",
} as const;

export const VIEW_MODE = {
  LIST: "list",
  FORM: "form",
} as const;

export const WALLET_TYPES: readonly WalletRecord["type"][] = [
  "DEBIT",
  "CREDIT",
  "INVESTMENT",
];

export const CATEGORY_TYPES: readonly CategoryRecord["type"][] = [
  "EXPENSE",
  "INCOME",
  "TRANSFER",
];

export const DEFAULT_NAME = "";
export const DEFAULT_CURRENCY = "USD";
export const CURRENCIES = ["THB", "USD", "EUR", "GBP", "JPY"] as const;
export const DEFAULT_WALLET_TYPE: WalletRecord["type"] = "DEBIT";
export const DEFAULT_CATEGORY_TYPE: CategoryRecord["type"] = "EXPENSE";
export const NAME_MAX_LENGTH = 256;
