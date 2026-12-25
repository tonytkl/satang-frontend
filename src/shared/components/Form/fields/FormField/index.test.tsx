import React from "react";
import { describe, expect, it } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { Text } from "react-native";
import { FormField } from "@/shared/components/Form/fields/FormField";

describe("FormField", () => {
  it("renders its label and content", async () => {
    const { getByText } = await render(
      <FormField label="Name">
        <Text>Field content</Text>
      </FormField>,
    );

    expect(getByText("Name")).toBeTruthy();
    expect(getByText("Field content")).toBeTruthy();
  });

  it("identifies a visible validation error", async () => {
    const { getByText } = await render(
      <FormField error="Required" errorId="name-error" label="Name">
        <Text>Field content</Text>
      </FormField>,
    );

    expect(getByText("Required").props.nativeID).toBe("name-error");
  });
});
