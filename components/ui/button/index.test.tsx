/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Button, ButtonText } from "@/components/ui/button";

jest.mock("@gluestack-ui/core/button/creator", () => ({
  createButton: jest.fn((config: object) => {
    const ReactModule = require("react");
    const ButtonComponent = ({
      children,
      onPress,
      ...props
    }: React.PropsWithChildren<{
      onPress?: () => void;
      accessibilityLabel?: string;
    }>) =>
      ReactModule.createElement(
        "Pressable",
        { ...props, onPress, testID: "button-root" },
        children,
      );

    ButtonComponent.Text = ({
      children,
      ...props
    }: React.PropsWithChildren<object>) =>
      ReactModule.createElement(
        "Text",
        { ...props, testID: "button-text" },
        children,
      );

    void config;
    return ButtonComponent;
  }),
}));

describe("Button", () => {
  it("creates a Gluestack button with React Native primitives", () => {
    const { createButton } = jest.requireMock(
      "@gluestack-ui/core/button/creator",
    ) as { createButton: jest.Mock };

    expect(createButton).toHaveBeenCalledWith({
      Root: Pressable,
      Text,
      Group: View,
      Spinner: ActivityIndicator,
      Icon: View,
    });
  });

  it("renders Button and ButtonText and handles press events", async () => {
    const onPress = jest.fn();
    const view = await render(
      <Button accessibilityLabel="Save" onPress={onPress}>
        <ButtonText>Save</ButtonText>
      </Button>,
    );

    expect(view.getByTestId("button-root")).toBeTruthy();
    expect(view.getByTestId("button-text")).toBeTruthy();

    fireEvent.press(view.getByTestId("button-root"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
