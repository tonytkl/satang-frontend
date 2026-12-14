/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { Appearance, Text } from "react-native";
import { GluestackUIProvider } from "@/components/ui/gluestack-ui-provider";

jest.mock("@gluestack-ui/core/overlay/creator", () => ({
  OverlayProvider: ({ children }: React.PropsWithChildren) => {
    const ReactModule = require("react");
    const { View } = require("react-native");
    return ReactModule.createElement(
      View,
      { testID: "overlay-provider" },
      children,
    );
  },
}));

jest.mock("@gluestack-ui/core/toast/creator", () => ({
  ToastProvider: ({ children }: React.PropsWithChildren) => {
    const ReactModule = require("react");
    const { View } = require("react-native");
    return ReactModule.createElement(
      View,
      { testID: "toast-provider" },
      children,
    );
  },
}));

describe("GluestackUIProvider", () => {
  it("sets the requested appearance mode", async () => {
    const setColorScheme = jest.spyOn(Appearance, "setColorScheme");

    await render(
      <GluestackUIProvider mode="dark">
        <Text>App content</Text>
      </GluestackUIProvider>,
    );

    expect(setColorScheme).toHaveBeenCalledWith("dark");
    setColorScheme.mockRestore();
  });

  it("renders children within overlay and toast providers", async () => {
    const setColorScheme = jest.spyOn(Appearance, "setColorScheme");
    const view = await render(
      <GluestackUIProvider mode="light">
        <Text>App content</Text>
      </GluestackUIProvider>,
    );

    expect(view.getByTestId("overlay-provider")).toBeTruthy();
    expect(view.getByTestId("toast-provider")).toBeTruthy();
    expect(view.getByText("App content")).toBeTruthy();
    setColorScheme.mockRestore();
  });

  it("defaults to system appearance mode", async () => {
    const setColorScheme = jest.spyOn(Appearance, "setColorScheme");

    await render(
      <GluestackUIProvider>
        <Text>App content</Text>
      </GluestackUIProvider>,
    );

    expect(setColorScheme).toHaveBeenCalledWith("unspecified");
    setColorScheme.mockRestore();
  });
});
