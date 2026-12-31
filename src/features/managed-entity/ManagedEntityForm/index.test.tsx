import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { ManagedEntityForm } from "@/features/managed-entity/ManagedEntityForm";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  CircleAlert: () => null,
}));

const walletTypes = ["DEBIT", "CREDIT"] as const;

function renderWalletForm(
  overrides: Partial<React.ComponentProps<typeof ManagedEntityForm>> = {},
) {
  return render(
    <ManagedEntityForm
      currencyLabel="Currency"
      currencyPlaceholder="USD"
      currencies={["USD", "THB"]}
      defaultCurrency="USD"
      defaultName=""
      defaultType="DEBIT"
      error={null}
      getTypeLabel={(type) => type}
      includeCurrency
      isSaving={false}
      nameLabel="Name"
      namePlaceholder="Wallet name"
      onSubmit={jest.fn()}
      onValidationError={jest.fn()}
      submitLabel="Create wallet"
      subtitle="Add a wallet"
      typeLabel="Type"
      types={walletTypes}
      {...overrides}
    />,
  );
}

describe("ManagedEntityForm", () => {
  it("renders wallet fields and selects a currency", async () => {
    const { getAllByText, getByPlaceholderText, getByText } =
      await renderWalletForm();

    const nameInput = getByPlaceholderText("Wallet name");
    await act(async () => {
      await fireEvent.changeText(nameInput, "Everyday account");
    });
    await act(async () => {
      await fireEvent.press(getByText("USD"));
    });
    await act(async () => {
      await fireEvent.press(getByText("THB"));
    });

    expect(getByPlaceholderText("Wallet name").props.value).toBe(
      "Everyday account",
    );
    await waitFor(() => expect(getAllByText("THB")).toHaveLength(1));
  });

  it("submits selected wallet values", async () => {
    const onSubmit = jest.fn();
    const { getByPlaceholderText, getByText } = await renderWalletForm({
      onSubmit,
    });

    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText("Wallet name"),
        "Everyday account",
      );
    });
    await act(async () => {
      await fireEvent.press(getByText("CREDIT"));
    });
    await act(async () => {
      await fireEvent.press(getByText("Create wallet"));
    });

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        {
          name: "Everyday account",
          currency: "USD",
          type: "CREDIT",
        },
        undefined,
      ),
    );
  });

  it("reports validation errors without submitting", async () => {
    const onSubmit = jest.fn();
    const onValidationError = jest.fn();
    const { getByText } = await renderWalletForm({
      onSubmit,
      onValidationError,
    });

    await act(async () => {
      await fireEvent.press(getByText("Create wallet"));
    });

    await waitFor(() =>
      expect(onValidationError).toHaveBeenCalledTimes(1),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("omits the currency field for categories", async () => {
    const { queryByText, queryByPlaceholderText } = await renderWalletForm({
      includeCurrency: false,
      defaultType: "EXPENSE",
      types: ["INCOME", "EXPENSE"],
    });

    expect(queryByText("Currency")).toBeNull();
    expect(queryByPlaceholderText("USD")).toBeNull();
  });

  it("rejects whitespace-only names before submission", async () => {
    const onSubmit = jest.fn();
    const onValidationError = jest.fn();
    const { getByPlaceholderText, getByText } = await renderWalletForm({
      onSubmit,
      onValidationError,
    });

    await act(async () => {
      await fireEvent.changeText(
        getByPlaceholderText("Wallet name"),
        "   ",
      );
      await fireEvent.press(getByText("Create wallet"));
    });

    await waitFor(() =>
      expect(onValidationError).toHaveBeenCalledWith(
        expect.objectContaining({ name: expect.any(Object) }),
        undefined,
      ),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("labels the name input and accepts a persisted 256-character name", async () => {
    const onSubmit = jest.fn();
    const persistedName = "a".repeat(256);
    const { getByLabelText, getByText } = await renderWalletForm({
      defaultName: persistedName,
      onSubmit,
    });

    expect(getByLabelText("Name").props.value).toBe(persistedName);
    await act(async () => {
      await fireEvent.press(getByText("Create wallet"));
    });

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ name: persistedName }),
        undefined,
      ),
    );
  });

  it("keeps an existing unsupported currency selectable while editing", async () => {
    const onSubmit = jest.fn();
    const { getByText } = await renderWalletForm({
      defaultCurrency: "CAD",
      defaultName: "Canada account",
      onSubmit,
    });

    expect(getByText("CAD")).toBeTruthy();
    await act(async () => {
      await fireEvent.press(getByText("Create wallet"));
    });

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ currency: "CAD" }),
        undefined,
      ),
    );
  });
});
