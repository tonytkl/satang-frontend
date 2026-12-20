/* eslint-disable @typescript-eslint/no-require-imports */
import React from "react";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import { MoreScreen } from "@/features/more/MoreScreen";

jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
  },
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, ...props }: React.PropsWithChildren<object>) => {
    const ReactModule = require("react");
    const { View } = require("react-native");
    return ReactModule.createElement(View, props, children);
  },
}));

jest.mock("lucide-react-native", () => ({
  ChevronRight: () => null,
  Tags: () => null,
  Wallet: () => null,
}));

describe("MoreScreen", () => {
  beforeEach(() => {
    jest.mocked(router.push).mockReset();
  });

  it("navigates to the wallet route", async () => {
    const { getByText } = await render(<MoreScreen />);

    fireEvent.press(getByText("more.wallets"));

    expect(router.push).toHaveBeenCalledWith("/wallets");
  });

  it("navigates to the category route", async () => {
    const { getByText } = await render(<MoreScreen />);

    fireEvent.press(getByText("more.categories"));

    expect(router.push).toHaveBeenCalledWith("/categories");
  });
});
