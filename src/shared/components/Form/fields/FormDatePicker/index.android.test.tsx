import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render } from "@testing-library/react-native";
import { FormDatePicker } from "@/shared/components/Form/fields/FormDatePicker/index.android";

jest.mock("@expo/ui/jetpack-compose", () => {
  const ReactModule =
    jest.requireActual<typeof import("react")>("react");
  const ReactNative =
    jest.requireActual<typeof import("react-native")>("react-native");

  return {
    DatePickerDialog: ({
      initialDate,
      onDateSelected,
    }: {
      initialDate: string;
      onDateSelected: (date: Date) => void;
    }) =>
      ReactModule.createElement(
        ReactNative.Pressable,
        {
          onPress: () =>
            onDateSelected(new Date("2026-12-22T00:00:00.000Z")),
          testID: initialDate,
        },
        ReactModule.createElement(ReactNative.Text, null, "Date picker"),
      ),
    Host: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(ReactNative.View, null, children),
  };
});

jest.mock("lucide-react-native", () => ({
  CalendarDays: () => null,
}));

describe("FormDatePicker on Android", () => {
  it("uses UTC calendar dates at the native picker boundary", async () => {
    const onChange = jest.fn();
    const { getByLabelText, getByTestId } = await render(
      <FormDatePicker
        accessibilityLabel="Date"
        onChange={onChange}
        value="2026-12-21"
      />,
    );
    expect(getByLabelText("Date").props.accessibilityValue).toEqual({
      text: "2026-12-21",
    });

    await act(async () => {
      await fireEvent.press(getByLabelText("Date"));
    });
    await act(async () => {
      await fireEvent.press(
        getByTestId("2026-12-21T00:00:00.000Z"),
      );
    });

    expect(onChange).toHaveBeenCalledWith("2026-12-22");
  });
});
