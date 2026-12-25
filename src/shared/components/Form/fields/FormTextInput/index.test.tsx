import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { colors } from "@/shared/theme/tokens";
import { FormTextInput } from "@/shared/components/Form/fields/FormTextInput";

describe("FormTextInput", () => {
  it("forwards value and change events", async () => {
    const onChangeText = jest.fn();
    const { getByPlaceholderText } = await render(
      <FormTextInput
        onChangeText={onChangeText}
        placeholder="Wallet name"
        value="Savings"
      />,
    );

    const input = getByPlaceholderText("Wallet name");
    expect(input.props.value).toBe("Savings");

    fireEvent.changeText(input, "Travel");

    expect(onChangeText).toHaveBeenCalledWith("Travel");
  });

  it("uses the danger border for invalid fields", async () => {
    const { getByPlaceholderText } = await render(
      <FormTextInput
        invalid
        onChangeText={jest.fn()}
        placeholder="Amount"
      />,
    );

    expect(getByPlaceholderText("Amount")).toHaveStyle({
      borderColor: colors.danger,
      borderWidth: 2,
    });
  });

  it("exposes invalid state and its associated error", async () => {
    const { getByPlaceholderText } = await render(
      <FormTextInput
        aria-errormessage="amount-error"
        invalid
        placeholder="Amount"
      />,
    );

    const input = getByPlaceholderText("Amount");
    expect(input.props["aria-invalid"]).toBe(true);
    expect(input.props["aria-errormessage"]).toBe("amount-error");
  });
});
