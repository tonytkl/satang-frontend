import React from "react";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { Animated } from "react-native";
import { FormDatePicker } from "@/shared/components/Form/fields/FormDatePicker/index.ios";

jest.mock("@expo/ui/swift-ui", () => {
  const ReactModule =
    jest.requireActual<typeof import("react")>("react");
  const ReactNative =
    jest.requireActual<typeof import("react-native")>("react-native");

  return {
    DatePicker: ({
      onDateChange,
    }: {
      onDateChange: (date: Date) => void;
    }) =>
      ReactModule.createElement(
        ReactNative.Pressable,
        {
          onPress: () => onDateChange(new Date(2026, 11, 22, 12)),
          testID: "native-date-picker",
        },
        ReactModule.createElement(
          ReactNative.Text,
          null,
          "Native date picker",
        ),
      ),
    Host: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(ReactNative.View, null, children),
  };
});

jest.mock("@expo/ui/swift-ui/modifiers", () => ({
  datePickerStyle: jest.fn(),
}));

jest.mock("lucide-react-native", () => ({
  CalendarDays: () => null,
  X: () => null,
}));

afterEach(() => {
  jest.restoreAllMocks();
});

describe("FormDatePicker on iOS", () => {
  it("opens the native picker and returns a local ISO date", async () => {
    const onChange = jest.fn();
    jest.spyOn(Animated, "parallel").mockImplementation(
      () =>
        ({
          start: (callback?: (result: { finished: boolean }) => void) =>
            callback?.({ finished: true }),
        }) as Animated.CompositeAnimation,
    );
    const { getByLabelText, getByTestId, queryByTestId } = await render(
      <FormDatePicker
        accessibilityLabel="Date"
        dismissLabel="Close date picker"
        onChange={onChange}
        value="2026-12-21"
      />,
    );

    expect(queryByTestId("native-date-picker")).toBeNull();
    expect(getByLabelText("Date").props.accessibilityValue).toEqual({
      text: new Date(2026, 11, 21).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    });

    await act(async () => {
      await fireEvent.press(getByLabelText("Date"));
    });

    expect(getByTestId("native-date-picker")).toBeTruthy();
    await act(async () => {
      await fireEvent.press(getByTestId("native-date-picker"));
    });

    expect(onChange).toHaveBeenCalledWith("2026-12-22");
  });

  it("closes the sheet from its dismiss control after animating", async () => {
    jest.spyOn(Animated, "parallel").mockImplementation(
      () =>
        ({
          start: (callback?: (result: { finished: boolean }) => void) =>
            callback?.({ finished: true }),
        }) as Animated.CompositeAnimation,
    );
    const { getAllByLabelText, getByLabelText, queryByTestId } =
      await render(
        <FormDatePicker
          accessibilityLabel="Date"
          dismissLabel="Close date picker"
          onChange={jest.fn()}
          value="2026-12-21"
        />,
      );

    await act(async () => {
      await fireEvent.press(getByLabelText("Date"));
    });
    const dismissControls = getAllByLabelText("Close date picker");

    await act(async () => {
      await fireEvent.press(dismissControls.at(-1)!);
    });

    await waitFor(() =>
      expect(queryByTestId("native-date-picker")).toBeNull(),
    );
  });
});
