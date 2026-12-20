import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { FormSegmentedControl } from "@/shared/components/Form/fields/FormSegmentedControl";

describe("FormSegmentedControl", () => {
  it("shows the selected option and changes selection", async () => {
    const onChange = jest.fn();
    const { getByTestId, getByText } = await render(
      <FormSegmentedControl
        getLabel={(value) => value}
        onChange={onChange}
        options={["Income", "Expense"]}
        value="Expense"
      />,
    );

    fireEvent.press(getByText("Income"));

    expect(onChange).toHaveBeenCalledWith("Income");
    expect(getByTestId("segmented-selection-indicator")).toBeTruthy();
    expect(getByText("Expense").parent?.props.accessibilityState).toEqual({
      selected: true,
    });
  });
});
