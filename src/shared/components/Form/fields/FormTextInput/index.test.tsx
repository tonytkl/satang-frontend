import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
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
});
