/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { Appearance, Text } from "react-native";
import { GluestackUIProvider } from "@/components/ui/gluestack-ui-provider";
import { GluestackUIProvider as WebGluestackUIProvider } from "@/components/ui/gluestack-ui-provider/index.web";
import { script } from "@/components/ui/gluestack-ui-provider/script";

jest.mock("@/components/ui/gluestack-ui-provider/script", () => ({
  script: jest.fn(),
}));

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

  it("updates the media listener when switching between modes", async () => {
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    const media = {
      matches: true,
      addListener: jest.fn(),
      removeListener: jest.fn(),
    };

    try {
      const view = await render(
        <WebGluestackUIProvider mode="light">
          <Text>App content</Text>
        </WebGluestackUIProvider>,
      );

      jest.mocked(script).mockClear();
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: { matchMedia: jest.fn(() => media) },
      });

      await view.rerender(
        <WebGluestackUIProvider mode="system">
          <Text>App content</Text>
        </WebGluestackUIProvider>,
      );

      expect(script).toHaveBeenCalledWith("system");
      expect(media.addListener).toHaveBeenCalledTimes(1);

      await view.rerender(
        <WebGluestackUIProvider mode="light">
          <Text>App content</Text>
        </WebGluestackUIProvider>,
      );

      expect(media.removeListener).toHaveBeenCalledTimes(1);

      await view.rerender(
        <WebGluestackUIProvider mode="system">
          <Text>App content</Text>
        </WebGluestackUIProvider>,
      );

      expect(media.addListener).toHaveBeenCalledTimes(2);
    } finally {
      if (originalWindow) {
        Object.defineProperty(globalThis, "window", originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, "window");
      }
    }
  });
});
