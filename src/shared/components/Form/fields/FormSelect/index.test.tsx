import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render } from "@testing-library/react-native";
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
    await act(() => {
      fireEvent.press(getByText("USD"));
    });
    expect(getByText("THB")).toBeTruthy();

    await act(() => {
      fireEvent.press(getByText("THB"));
    });

    expect(onChange).toHaveBeenCalledWith("THB");
    expect(queryByText("THB")).toBeNull();
  });
});
