/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { TransactionList } from "@/features/transaction/TransactionList";
import { syncRepository } from "@/features/sync/repository";

let recordChangeListener:
  | ((change: {
      scope: { environment: string; accountId: string };
      entityType: "wallet" | "category" | "transaction";
      id: string;
    }) => void)
  | undefined;
const mockT = (key: string) => key;

jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
  },
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: mockT,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, ...props }: React.PropsWithChildren<object>) => {
    const ReactModule = require("react");
    const { View } = require("react-native");
    return ReactModule.createElement(View, props, children);
  },
}));

jest.mock("lucide-react-native", () => ({
  CircleAlert: () => null,
  Plus: () => null,
  Wallet: () => null,
}));

jest.mock("@/features/sync/config", () => ({
  getBackgroundSyncTarget: () => ({
    scope: { environment: "test", accountId: "local-user" },
  }),
}));

jest.mock("@/features/sync/events", () => ({
  subscribeToRecordChanges: jest.fn(
    (listener: typeof recordChangeListener) => {
      recordChangeListener = listener;
      return () => {
        recordChangeListener = undefined;
      };
    },
  ),
  subscribeToSyncCommits: jest.fn(() => jest.fn()),
}));

jest.mock("@/features/sync/repository", () => ({
  syncRepository: {
    listRecords: jest.fn(),
  },
}));

const listRecords = jest.mocked(syncRepository.listRecords);

describe("TransactionList", () => {
  beforeEach(() => {
    listRecords.mockReset();
    jest.mocked(router.push).mockReset();
    recordChangeListener = undefined;
    listRecords.mockResolvedValue([]);
  });

  it("loads transaction records with their details and sync errors", async () => {
    listRecords.mockResolvedValue([
      {
        entityType: "transaction",
        record: {
          id: "transaction-1",
          walletId: "wallet-1",
          walletName: "Everyday account",
          type: "EXPENSE",
          amount: 42.5,
          currency: "THB",
          categoryId: "category-1",
          categoryName: "Groceries",
          description: "Weekly shop",
          date: "2026-12-20",
          createdAt: "2026-12-20T10:00:00.000Z",
        },
        updatedAt: "2026-12-20T10:00:00.000Z",
        deleted: false,
        error: "The transaction was rejected.",
      },
    ]);

    const { getByText } = await render(<TransactionList />);

    await waitFor(() =>
      expect(listRecords).toHaveBeenCalledWith(
        { environment: "test", accountId: "local-user" },
        "transaction",
      ),
    );
    expect(getByText("Weekly shop")).toBeTruthy();
    expect(
      getByText(/Groceries · Everyday account · -42\.50 THB/),
    ).toBeTruthy();
    expect(getByText("The transaction was rejected.")).toBeTruthy();
  });

  it("opens the add transaction screen from the empty state", async () => {
    const { getByText } = await render(<TransactionList />);

    await waitFor(() =>
      expect(getByText("home.emptyTitle")).toBeTruthy(),
    );
    fireEvent.press(getByText("home.addTransaction"));

    expect(router.push).toHaveBeenCalledWith("/add");
  });

  it("reloads when a transaction changes", async () => {
    await render(<TransactionList />);
    await waitFor(() => expect(listRecords).toHaveBeenCalledTimes(1));

    await act(async () => {
      recordChangeListener?.({
        scope: { environment: "test", accountId: "local-user" },
        entityType: "transaction",
        id: "transaction-1",
      });
    });

    await waitFor(() => expect(listRecords).toHaveBeenCalledTimes(2));
  });

  it("formats timestamp dates and avoids doubling negative signs", async () => {
    const timestamp = "2026-12-20T10:00:00.000Z";
    listRecords.mockResolvedValue([
      {
        entityType: "transaction",
        record: {
          id: "transaction-1",
          walletId: "wallet-1",
          walletName: "Everyday account",
          type: "EXPENSE",
          amount: -42.5,
          currency: "THB",
          categoryId: "category-1",
          categoryName: "Groceries",
          date: timestamp,
          createdAt: timestamp,
        },
        updatedAt: timestamp,
        deleted: false,
      },
    ]);

    const { getByText, queryByText } = await render(<TransactionList />);

    await waitFor(() =>
      expect(getByText(/-42\.50 THB/)).toBeTruthy(),
    );
    expect(getByText(new RegExp(new Date(timestamp).toLocaleDateString()))).toBeTruthy();
    expect(queryByText("--42.50 THB")).toBeNull();
    expect(queryByText(timestamp)).toBeNull();
  });

  it("sorts equivalent timestamps by their parsed creation time", async () => {
    listRecords.mockResolvedValue(
      [
        {
          title: "Older",
          createdAt: "2026-12-20T10:00:00Z",
        },
        {
          title: "Newer",
          createdAt: "2026-12-20T10:00:00.001Z",
        },
      ].map(({ title, createdAt }) => ({
        entityType: "transaction" as const,
        record: {
          id: title,
          walletId: "wallet-1",
          walletName: "Everyday account",
          type: "EXPENSE" as const,
          amount: 42.5,
          currency: "THB",
          categoryId: "category-1",
          categoryName: title,
          date: "2026-12-20T10:00:00Z",
          createdAt,
        },
        updatedAt: createdAt,
        deleted: false,
      })),
    );

    const { getAllByText } = await render(<TransactionList />);

    await waitFor(() =>
      expect(
        getAllByText(/^(Older|Newer)$/).map((item) => item.props.children),
      ).toEqual(["Newer", "Older"]),
    );
  });
});
