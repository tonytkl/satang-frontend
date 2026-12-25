import type { TransactionRecord } from "@/features/sync/types";

export const TRANSACTION_TYPES: readonly TransactionRecord["type"][] = [
  "EXPENSE",
  "INCOME",
  "TRANSFER",
];

export const DEFAULT_TRANSACTION_TYPE: TransactionRecord["type"] = "EXPENSE";

export const TRANSACTION_TYPE_SIGNS: Record<
  TransactionRecord["type"],
  string
> = {
  INCOME: "+",
  EXPENSE: "-",
  TRANSFER: "",
};

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

export function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime()) && formatLocalDate(parsed) === value;
}
