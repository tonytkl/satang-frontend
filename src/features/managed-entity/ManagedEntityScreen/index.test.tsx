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
import {
  MANAGED_TYPE,
  VIEW_MODE,
} from "@/features/managed-entity/ManagedEntityScreen/constants";
import { syncRepository } from "@/features/sync/repository";
import { router } from "expo-router";
import { BackHandler } from "react-native";

const mockT = (key: string) => key;
let mockRecordChangeListener:
  | ((change: {
      scope: { environment: string; accountId: string };
      entityType: "wallet" | "category" | "transaction";
      id: string;
    }) => void)
  | undefined;
let mockSyncCommitListener:
  | ((commit: {
      scope: { environment: string; accountId: string };
    }) => void)
  | undefined;

jest.mock("expo-crypto", () => ({
  randomUUID: () => "new-wallet-id",
}));

jest.mock("expo-router", () => ({
  router: {
    back: jest.fn(),
    navigate: jest.fn(),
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
  subscribeToRecordChanges: jest.fn(
    (listener: typeof mockRecordChangeListener) => {
      mockRecordChangeListener = listener;
      return () => {
        mockRecordChangeListener = undefined;
      };
    },
  ),
  subscribeToSyncCommits: jest.fn(
    (listener: typeof mockSyncCommitListener) => {
      mockSyncCommitListener = listener;
      return () => {
        mockSyncCommitListener = undefined;
      };
    },
  ),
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
    jest.mocked(router.back).mockReset();
    jest.mocked(router.navigate).mockReset();
    jest.mocked(router.push).mockReset();
    mockRecordChangeListener = undefined;
    mockSyncCommitListener = undefined;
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
    await act(async () => {
      await fireEvent.press(getByText("more.addNew"));
    });
    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText("more.walletNamePlaceholder"),
        "Everyday account",
      );
    });
    await act(async () => {
      await fireEvent.press(getByText("more.createWallet"));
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

    await act(async () => {
      await fireEvent.press(getByLabelText("more.back"));
    });

    expect(router.back).toHaveBeenCalledTimes(1);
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
    await act(async () => {
      await fireEvent.press(getByText("Savings"));
    });

    await waitFor(() =>
      expect(
        getByPlaceholderText("more.walletNamePlaceholder").props.value,
      ).toBe("Savings"),
    );
    expect(getByText("THB")).toBeTruthy();
    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText("more.walletNamePlaceholder"),
        "Long-term savings",
      );
    });
    await act(async () => {
      await fireEvent.press(getByText("more.saveChanges"));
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

  it("reloads the current list after a sync page commits", async () => {
    const { getByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );
    await waitFor(() => expect(listRecords).toHaveBeenCalledTimes(1));

    listRecords.mockResolvedValue([
      {
        entityType: "wallet",
        record: {
          id: "remote-wallet",
          name: "Synced wallet",
          currency: "USD",
          type: "DEBIT",
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        updatedAt: "2026-01-01T00:00:00.000Z",
        deleted: false,
      },
    ]);
    await act(async () => {
      mockSyncCommitListener?.({
        scope: { environment: "test", accountId: "local-user" },
      });
    });

    await waitFor(() => expect(getByText("Synced wallet")).toBeTruthy());
    expect(listRecords).toHaveBeenCalledTimes(2);
  });

  it("does not replace form feedback with a list refresh failure", async () => {
    const { getByPlaceholderText, getByText, queryByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );
    await waitFor(() => expect(getByText("more.emptyWallets")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("more.addNew"));
    });
    await waitFor(() =>
      expect(
        getByPlaceholderText("more.walletNamePlaceholder"),
      ).toBeTruthy(),
    );
    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText("more.walletNamePlaceholder"),
        "Everyday account",
      );
    });
    saveRecord.mockRejectedValueOnce(new Error("database unavailable"));
    await act(async () => {
      await fireEvent.press(getByText("more.createWallet"));
    });
    await waitFor(() => expect(getByText("more.errors.save")).toBeTruthy());

    listRecords.mockRejectedValueOnce(new Error("load failed"));
    await act(async () => {
      mockRecordChangeListener?.({
        scope: { environment: "test", accountId: "local-user" },
        entityType: "wallet",
        id: "wallet-1",
      });
    });

    await waitFor(() => expect(listRecords).toHaveBeenCalledTimes(2));
    expect(getByText("more.errors.save")).toBeTruthy();
    expect(queryByText("more.errors.load")).toBeNull();
  });

  it("handles Android Back from the form without leaving the screen", async () => {
    const addListener = jest.spyOn(BackHandler, "addEventListener");
    const { getByText, getByLabelText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );
    await waitFor(() => expect(getByText("more.emptyWallets")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("more.addNew"));
    });

    const listener =
      addListener.mock.calls.find(([event]) => event === "hardwareBackPress")?.[1];
    await act(async () => {
      expect(listener?.({} as never)).toBe(true);
    });
    await waitFor(() => expect(getByText("more.emptyWallets")).toBeTruthy());
    expect(getByLabelText("more.back")).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
    addListener.mockRestore();
  });

  it("pushes a real stack route when opening a form from the list", async () => {
    const { getByText } = await render(
      <ManagedEntityScreen
        managedType={MANAGED_TYPE.WALLET}
        routeMode={VIEW_MODE.LIST}
      />,
    );
    await waitFor(() => expect(getByText("more.emptyWallets")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("more.addNew"));
    });

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/wallets/[recordId]",
      params: { recordId: "new" },
    });
    expect(router.back).not.toHaveBeenCalled();
  });

  it("pushes the selected record onto the wallet stack", async () => {
    listRecords.mockResolvedValue([
      {
        entityType: "wallet",
        record: {
          id: "wallet-1",
          name: "Everyday account",
          currency: "USD",
          type: "DEBIT",
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        updatedAt: "2026-01-01T00:00:00.000Z",
        deleted: false,
      },
    ]);
    const { getByText } = await render(
      <ManagedEntityScreen
        managedType={MANAGED_TYPE.WALLET}
        routeMode={VIEW_MODE.LIST}
      />,
    );
    await waitFor(() => expect(getByText("Everyday account")).toBeTruthy());

    fireEvent.press(getByText("Everyday account"));

    expect(router.push).toHaveBeenCalledWith({
      pathname: "/wallets/[recordId]",
      params: { recordId: "wallet-1" },
    });
  });

  it("prevents Back from closing a form while its save is pending", async () => {
    let finishSave: (() => void) | undefined;
    saveRecord.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const { getByLabelText, getByPlaceholderText, getByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );
    await waitFor(() => expect(getByText("more.emptyWallets")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("more.addNew"));
    });
    await waitFor(() =>
      expect(
        getByPlaceholderText("more.walletNamePlaceholder"),
      ).toBeTruthy(),
    );
    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText("more.walletNamePlaceholder"),
        "Pending wallet",
      );
      await fireEvent.press(getByText("more.createWallet"));
    });

    const backButton = getByLabelText("more.back");
    expect(backButton.props.accessibilityState).toEqual({ disabled: true });
    await act(async () => {
      await fireEvent.press(backButton);
    });
    expect(getByPlaceholderText("more.walletNamePlaceholder")).toBeTruthy();

    await act(async () => {
      finishSave?.();
    });
  });

  it.each([
    ["wallet", MANAGED_TYPE.WALLET],
    ["category", MANAGED_TYPE.CATEGORY],
  ])("preserves inactive state when editing a %s", async (_name, managedType) => {
    const isWallet = managedType === MANAGED_TYPE.WALLET;
    listRecords.mockResolvedValue([
      {
        entityType: managedType,
        record: {
          id: "inactive-record",
          name: "Inactive record",
          ...(isWallet ? { currency: "USD" } : {}),
          type: isWallet ? "DEBIT" : "EXPENSE",
          isActive: false,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        updatedAt: "2026-01-01T00:00:00.000Z",
        deleted: false,
      } as never,
    ]);
    const { getByPlaceholderText, getByText } = await render(
      <ManagedEntityScreen managedType={managedType} />,
    );
    await waitFor(() => expect(getByText("Inactive record")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("Inactive record"));
    });
    await waitFor(() =>
      expect(
        getByPlaceholderText(
          isWallet
            ? "more.walletNamePlaceholder"
            : "more.categoryNamePlaceholder",
        ),
      ).toBeTruthy(),
    );
    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText(
          isWallet
            ? "more.walletNamePlaceholder"
            : "more.categoryNamePlaceholder",
        ),
        "Renamed record",
      );
      await fireEvent.press(getByText("more.saveChanges"));
    });

    await waitFor(() =>
      expect(saveRecord).toHaveBeenCalledWith(
        expect.any(Object),
        managedType,
        expect.objectContaining({ isActive: false }),
        expect.any(String),
      ),
    );
  });

  it("reports a category name error without mentioning currency", async () => {
    const { getByText, queryByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.CATEGORY} />,
    );
    await waitFor(() => expect(getByText("more.addNew")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("more.addNew"));
    });
    await waitFor(() =>
      expect(getByText("more.createCategory")).toBeTruthy(),
    );
    await act(async () => {
      await fireEvent.press(getByText("more.createCategory"));
    });

    await waitFor(() =>
      expect(getByText("more.errors.nameValidation")).toBeTruthy(),
    );
    expect(queryByText("more.errors.currencyValidation")).toBeNull();
  });

  it("shows a stored sync rejection on the affected row", async () => {
    listRecords.mockResolvedValue([
      {
        entityType: "wallet",
        record: {
          id: "rejected-wallet",
          name: "Rejected wallet",
          currency: "CAD",
          type: "DEBIT",
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
        updatedAt: "2026-01-01T00:00:00.000Z",
        deleted: false,
        error: "Currency CAD is not supported.",
      },
    ]);
    const { getByText } = await render(
      <ManagedEntityScreen managedType={MANAGED_TYPE.WALLET} />,
    );

    await waitFor(() =>
      expect(getByText("Currency CAD is not supported.")).toBeTruthy(),
    );
  });
});
