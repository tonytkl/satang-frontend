import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { FormError } from "@/shared/components/Form/fields/FormError";

jest.mock("lucide-react-native", () => ({
  CircleAlert: () => null,
}));

describe("FormError", () => {
  it("renders the error message", async () => {
    const { getByText } = await render(
      <FormError message="Enter a valid name." />,
    );

    const message = getByText("Enter a valid name.");
    expect(message).toBeTruthy();
    expect(message.parent?.props.accessibilityLiveRegion).toBe("polite");
    expect(message.parent?.props.accessibilityRole).toBe("alert");
  });
});
