/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import { MainTabBar } from "@/shared/components/MainTabBar";

jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
  },
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, ...props }: React.PropsWithChildren<object>) => {
    // Jest mock factories cannot reference imports declared outside the factory.
    const ReactModule = require("react");
    const { View } = require("react-native");
    return ReactModule.createElement(View, props, children);
  },
}));

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: React.PropsWithChildren<object>) => {
    const ReactModule = require("react");
    const { Pressable } = require("react-native");
    return ReactModule.createElement(Pressable, props, children);
  },
  ButtonText: ({ children, ...props }: React.PropsWithChildren<object>) => {
    const ReactModule = require("react");
    const { Text } = require("react-native");
    return ReactModule.createElement(Text, props, children);
  },
}));

jest.mock("lucide-react-native", () => ({
  ChartPie: () => null,
  Ellipsis: () => null,
  House: () => null,
  PiggyBank: () => null,
  Plus: () => null,
}));

const routeNames = ["index", "dashboard", "budget", "more"];

function createProps(defaultPrevented = false) {
  const state = {
    index: 0,
    key: "tab-state",
    routeNames,
    routes: routeNames.map((name, index) => ({
      key: `${name}-key`,
      name,
      params: undefined,
    })),
    history: [],
    stale: false,
    type: "tab",
  };

  const descriptors = Object.fromEntries(
    state.routes.map((route) => [
      route.key,
      {
        route,
        options: { tabBarAccessibilityLabel: undefined },
        navigation: {},
        render: jest.fn(),
      },
    ]),
  );

  const emitter = {
    emit: jest.fn(() => ({ defaultPrevented })),
  };
  const navigateToTab = jest.fn();

  return {
    state,
    descriptors,
    navigation: {},
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    emitter,
    navigateToTab,
  } as any;
}

describe("MainTabBar", () => {
  beforeEach(() => {
    jest.mocked(router.push).mockReset();
  });

  it("renders the four configured tabs and the add action", async () => {
    const { getByLabelText, getByText } = await render(
      <MainTabBar {...createProps()} />,
    );

    expect(getByText("Home")).toBeTruthy();
    expect(getByText("Dashboard")).toBeTruthy();
    expect(getByText("Budget")).toBeTruthy();
    expect(getByText("More")).toBeTruthy();
    expect(getByLabelText("Add transaction")).toBeTruthy();
    expect(getByLabelText("Add transaction").props.role).toBe("button");
    expect(getByLabelText("Dashboard").props.role).toBe("tab");
  });

  it("emits a tab press and navigates when no listener prevents it", async () => {
    const props = createProps();
    const { getByLabelText } = await render(<MainTabBar {...props} />);

    fireEvent.press(getByLabelText("Dashboard"));

    expect(props.emitter.emit).toHaveBeenCalledWith({
      type: "tabPress",
      target: "dashboard-key",
      canPreventDefault: true,
    });
    expect(props.navigateToTab).toHaveBeenCalledWith("dashboard-key");
  });

  it("pushes the add screen on the root stack", async () => {
    const { getByLabelText } = await render(
      <MainTabBar {...createProps()} />,
    );

    fireEvent.press(getByLabelText("Add transaction"));

    expect(router.push).toHaveBeenCalledWith("/add");
  });

  it("does not navigate when a tab press is prevented", async () => {
    const props = createProps(true);
    const { getByLabelText } = await render(<MainTabBar {...props} />);

    fireEvent.press(getByLabelText("Dashboard"));

    expect(props.navigateToTab).not.toHaveBeenCalled();
  });
});
