import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { TransactionForm } from "@/features/transaction/TransactionForm";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
}));

jest.mock(
  "@/shared/components/Form/fields/FormDatePicker",
  () => ({
    FormDatePicker: () => null,
  }),
);

jest.mock(
  "@/shared/components/Form/fields/FormSegmentedControl",
  () => {
    const ReactModule =
      jest.requireActual<typeof import("react")>("react");
    const ReactNative =
      jest.requireActual<typeof import("react-native")>("react-native");

    return {
      FormSegmentedControl: ({
        options,
        value,
        getLabel,
        onChange,
      }: {
        options: readonly string[];
        value: string;
        getLabel: (option: string) => string;
        onChange: (option: string) => void;
      }) =>
        ReactModule.createElement(
          ReactModule.Fragment,
          null,
          options.map((option) =>
            ReactModule.createElement(
              ReactNative.Pressable,
              {
                accessibilityState: { selected: option === value },
                key: option,
                onPress: () => onChange(option),
              },
              ReactModule.createElement(
                ReactNative.Text,
                null,
                getLabel(option),
              ),
            ),
          ),
        ),
    };
  },
);

const labels: React.ComponentProps<typeof TransactionForm>["labels"] = {
  amount: "Transaction amount",
  amountPlaceholder: "0.00",
  amountValidation:
    "Enter a positive amount with up to two decimal places.",
  category: "Category",
  categoryPlaceholder: "Select a category",
  currency: "Currency",
  date: "Date",
  description: "Description",
  descriptionPlaceholder: "Add a note",
  dismissPicker: "Close picker",
  getTypeLabel: (type) => type,
  more: "More",
  noMatchingCategories: "No categories for this type",
  submit: "Create transaction",
  type: "Type",
  wallet: "Wallet",
  walletPlaceholder: "Select a wallet",
};

const wallets = [
  {
    id: "wallet-1",
    name: "Everyday",
    currency: "THB",
    type: "DEBIT" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const categories = [
  {
    id: "category-expense",
    name: "Food",
    type: "EXPENSE" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "category-income",
    name: "Salary",
    type: "INCOME" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

async function renderForm(
  onSubmit = jest.fn(),
  onValidationError = jest.fn(),
) {
  return await render(
    <TransactionForm
      categories={categories}
      error={null}
      isLoading={false}
      isSaving={false}
      labels={labels}
      onSubmit={onSubmit}
      onValidationError={onValidationError}
      wallets={wallets}
    />,
  );
}

describe("TransactionForm", () => {
  it("keeps optional fields collapsed until More is pressed", async () => {
    const { getByText, queryByText } = await renderForm();

    expect(queryByText("Description")).toBeNull();
    expect(queryByText("Currency")).toBeNull();

    await act(async () => {
      await fireEvent.press(getByText("More"));
    });

    expect(getByText("Description")).toBeTruthy();
    expect(getByText("Currency")).toBeTruthy();
  });

  it("updates the category lookup when the transaction type changes", async () => {
    const { getAllByText, getByText, queryByText } = await renderForm();

    expect(getByText("Select a category")).toBeTruthy();

    await act(async () => {
      await fireEvent.press(getByText("INCOME"));
    });

    await waitFor(() =>
      expect(getByText("Select a category")).toBeTruthy(),
    );
    expect(queryByText("Food")).toBeNull();

    await act(async () => {
      await fireEvent.press(getByText("Select a category"));
    });
    await waitFor(() => expect(getByText("Salary")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("Salary"));
    });

    await waitFor(() => expect(getAllByText("Salary")).toHaveLength(1));
  });

  it("submits wallet, category, currency, and amount values", async () => {
    const onSubmit = jest.fn();
    const { getByLabelText, getByText } = await renderForm(onSubmit);

    await act(async () => {
      await fireEvent.changeText(
        getByLabelText("Transaction amount"),
        "42.5",
      );
    });
    await act(async () => {
      await fireEvent.press(getByText("Select a wallet"));
    });
    await waitFor(() => expect(getByText("Everyday")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("Everyday"));
    });
    await act(async () => {
      await fireEvent.press(getByText("Select a category"));
    });
    await waitFor(() => expect(getByText("Food")).toBeTruthy());
    await act(async () => {
      await fireEvent.press(getByText("Food"));
    });
    await act(async () => {
      await fireEvent.press(getByText("Create transaction"));
    });

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: "42.5",
          categoryId: "category-expense",
          currency: "THB",
          type: "EXPENSE",
          walletId: "wallet-1",
        }),
        undefined,
      ),
    );
  });

  it("starts with no wallet selected", async () => {
    const { getByText, queryByText } = await renderForm();

    expect(getByText("Select a wallet")).toBeTruthy();
    expect(queryByText("Everyday")).toBeNull();
  });

  it("rejects a second decimal point and marks the amount field invalid", async () => {
    const onSubmit = jest.fn();
    const { getByLabelText, getByText } = await renderForm(onSubmit);
    const amountInput = getByLabelText("Transaction amount");

    await act(async () => {
      await fireEvent.changeText(amountInput, "85.88");
      await fireEvent.changeText(amountInput, "85.88.66");
    });

    expect(getByLabelText("Transaction amount").props.value).toBe("85.88");
    expect(
      getByText(
        "Enter a positive amount with up to two decimal places.",
      ),
    ).toBeTruthy();

    await act(async () => {
      await fireEvent.press(getByText("Create transaction"));
    });

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("blocks amounts with more than two decimal places", async () => {
    const { getByLabelText, getByText } = await renderForm();
    const amountInput = getByLabelText("Transaction amount");

    await act(async () => {
      await fireEvent.changeText(amountInput, "85.88");
      await fireEvent.changeText(amountInput, "85.889");
    });

    expect(getByLabelText("Transaction amount").props.value).toBe("85.88");
    expect(
      getByText(
        "Enter a positive amount with up to two decimal places.",
      ),
    ).toBeTruthy();
  });

  it("blocks amounts that cannot be represented safely", async () => {
    const { getByLabelText, getByText } = await renderForm();

    await act(async () => {
      await fireEvent.changeText(
        getByLabelText("Transaction amount"),
        "90071992547409.93",
      );
    });

    expect(getByLabelText("Transaction amount").props.value).toBe("");
    expect(
      getByText(
        "Enter a positive amount with up to two decimal places.",
      ),
    ).toBeTruthy();
  });

  it("preserves a currency override when equivalent wallets reload", async () => {
    const onSubmit = jest.fn();
    const view = await renderForm(onSubmit);

    await act(async () => {
      await fireEvent.changeText(
        view.getByLabelText("Transaction amount"),
        "42.5",
      );
      await fireEvent.press(view.getByText("Select a wallet"));
    });
    await act(async () => {
      await fireEvent.press(view.getByText("Everyday"));
    });
    await act(async () => {
      await fireEvent.press(view.getByText("More"));
    });
    await act(async () => {
      await fireEvent.press(view.getAllByText("THB")[0]);
    });
    await act(async () => {
      await fireEvent.press(view.getByText("USD"));
    });
    await view.rerender(
      <TransactionForm
        categories={categories}
        error={null}
        isLoading={false}
        isSaving={false}
        labels={labels}
        onSubmit={onSubmit}
        onValidationError={jest.fn()}
        wallets={wallets.map((wallet) => ({ ...wallet }))}
      />,
    );
    await act(async () => {
      await fireEvent.press(view.getByText("Select a category"));
    });
    await act(async () => {
      await fireEvent.press(view.getByText("Food"));
    });
    await act(async () => {
      await fireEvent.press(view.getByText("Create transaction"));
    });

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ currency: "USD" }),
        undefined,
      ),
    );
  });
});
