import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import {
  act,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react-native";
import { FormSelect } from "@/shared/components/Form/fields/FormSelect";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
}));

describe("FormSelect", () => {
  it("opens and selects an option", async () => {
    const onChange = jest.fn();
    const { getByText, queryByText } = await render(
      <FormSelect
        onChange={onChange}
        options={["USD", "THB"]}
        value="USD"
      />,
    );

    expect(queryByText("THB")).toBeNull();
    await act(async () => {
      await fireEvent.press(getByText("USD"));
    });
    expect(getByText("THB")).toBeTruthy();

    await act(async () => {
      await fireEvent.press(getByText("THB"));
    });

    expect(onChange).toHaveBeenCalledWith("THB");
    await waitFor(() => expect(queryByText("THB")).toBeNull());
  });

  it("keeps the dismiss control behind options and exposes selection", async () => {
    const { getAllByText, getByTestId, getByText } = await render(
      <FormSelect
        dismissLabel="Close currency picker"
        onChange={jest.fn()}
        options={["USD", "THB"]}
        value="USD"
      />,
    );

    await act(async () => {
      await fireEvent.press(getByText("USD"));
    });

    const dismissButton = getByTestId("form-select-dismiss", {
      includeHiddenElements: true,
    });
    const selectedOption = getAllByText("USD")[1].parent;
    expect(dismissButton.props.accessibilityLabel).toBe(
      "Close currency picker",
    );
    expect(selectedOption?.props.accessibilityState).toEqual({
      selected: true,
    });
  });
});
