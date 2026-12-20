/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  act,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react-native";
import { ManagedEntityScreen } from "@/features/managed-entity/ManagedEntityScreen";
import { MANAGED_TYPE } from "@/features/managed-entity/ManagedEntityScreen/constants";
import { syncRepository } from "@/features/sync/repository";
import { router } from "expo-router";

const mockT = (key: string) => key;

jest.mock("expo-crypto", () => ({
  randomUUID: () => "new-wallet-id",
}));

jest.mock("expo-router", () => ({
  router: {
    navigate: jest.fn(),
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
  ArrowLeft: () => null,
  ChevronRight: () => null,
  CircleAlert: () => null,
  Check: () => null,
  ChevronDown: () => null,
  Plus: () => null,
  Tags: () => null,
  Wallet: () => null,
}));

jest.mock("@/features/sync/config", () => ({
  getBackgroundSyncTarget: () => ({
    scope: { environment: "test", accountId: "local-user" },
  }),
}));

jest.mock("@/features/sync/events", () => ({
  subscribeToRecordChanges: () => jest.fn(),
}));

jest.mock("@/features/sync/repository", () => ({
  syncRepository: {
    listRecords: jest.fn(),
    saveRecord: jest.fn(),
  },
}));

const listRecords = jest.mocked(syncRepository.listRecords);
const saveRecord = jest.mocked(syncRepository.saveRecord);

describe("ManagedEntityScreen", () => {
  beforeEach(() => {
    listRecords.mockReset();
    saveRecord.mockReset();
    listRecords.mockResolvedValue([]);
    saveRecord.mockResolvedValue();
  });

  it("loads wallets and shows an actionable empty state", async () => {
    const { getByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );

    await waitFor(() =>
      expect(listRecords).toHaveBeenCalledWith(
        { environment: "test", accountId: "local-user" },
        "wallet",
      ),
    );
    expect(getByText("more.emptyWallets")).toBeTruthy();
    expect(getByText("more.addNew")).toBeTruthy();
  });

  it("creates a wallet through the sync repository", async () => {
    const { getByPlaceholderText, getByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );
    await waitFor(() => expect(getByText("more.emptyWallets")).toBeTruthy());
    await act(() => {
      fireEvent.press(getByText("more.addNew"));
    });
    await act(() => {
      fireEvent.changeText(
        getByPlaceholderText("more.walletNamePlaceholder"),
        "Everyday account",
      );
    });
    await act(() => {
      fireEvent.press(getByText("more.createWallet"));
    });

    await waitFor(() =>
      expect(saveRecord).toHaveBeenCalledWith(
        { environment: "test", accountId: "local-user" },
        "wallet",
        expect.objectContaining({
          id: "new-wallet-id",
          name: "Everyday account",
          currency: "USD",
          type: "DEBIT",
          isActive: true,
        }),
        expect.any(String),
      ),
    );
  });

  it("returns to More from the list view", async () => {
    const { getByLabelText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );

    fireEvent.press(getByLabelText("more.back"));

    expect(router.navigate).toHaveBeenCalledWith("/more");
  });

  it("prefills and updates a selected wallet", async () => {
    listRecords.mockResolvedValue([
      {
        entityType: "wallet",
        record: {
          id: "existing-wallet",
          name: "Savings",
          currency: "THB",
          type: "INVESTMENT",
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        updatedAt: "2026-01-01T00:00:00.000Z",
        deleted: false,
      },
    ]);
    const { getByPlaceholderText, getByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );

    await waitFor(() => expect(getByText("Savings")).toBeTruthy());
    await act(() => {
      fireEvent.press(getByText("Savings"));
    });

    await waitFor(() =>
      expect(
        getByPlaceholderText("more.walletNamePlaceholder").props.value,
      ).toBe("Savings"),
    );
    expect(getByText("THB")).toBeTruthy();
    await act(() => {
      fireEvent.changeText(
        getByPlaceholderText("more.walletNamePlaceholder"),
        "Long-term savings",
      );
    });
    await act(() => {
      fireEvent.press(getByText("more.saveChanges"));
    });

    await waitFor(() =>
      expect(saveRecord).toHaveBeenCalledWith(
        { environment: "test", accountId: "local-user" },
        "wallet",
        {
          id: "existing-wallet",
          name: "Long-term savings",
          currency: "THB",
          type: "INVESTMENT",
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        expect.any(String),
      ),
    );
  });
});
