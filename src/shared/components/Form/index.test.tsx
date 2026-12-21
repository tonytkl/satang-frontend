import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import {
  act,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react-native";
import { useForm } from "react-hook-form";
import { Form } from "@/shared/components/Form";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  CircleAlert: () => null,
}));

type TestValues = {
  name: string;
};

function TestForm({
  children,
  isSubmitting = false,
  onSubmit,
  error,
  subtitle,
  onInvalid,
}: {
  children: React.ReactNode;
  isSubmitting?: boolean;
  onSubmit: (values: TestValues) => void;
  error?: string | null;
  subtitle?: string;
  onInvalid?: () => void;
}) {
  const form = useForm<TestValues>({ defaultValues: { name: "" } });
  return (
    <Form
      error={error}
      form={form}
      isSubmitting={isSubmitting}
      onInvalid={onInvalid}
      onSubmit={onSubmit}
      submitLabel="Create"
      subtitle={subtitle}
    >
      {children}
    </Form>
  );
}

describe("Form", () => {
  it("renders its content and submits", async () => {
    const onSubmit = jest.fn();
    const { getByText } = await render(
      <TestForm onSubmit={onSubmit}>
        <></>
      </TestForm>,
    );

    await act(async () => {
      await fireEvent.press(getByText("Create"));
    });
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { name: "" },
        undefined,
      ),
    );
  });

  it("does not submit while submitting", async () => {
    const onSubmit = jest.fn();
    const { getByTestId, getByText } = await render(
      <TestForm isSubmitting onSubmit={onSubmit}>
        <></>
      </TestForm>,
    );

    await act(async () => {
      await fireEvent.press(getByTestId("form-submit"));
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(getByText("Create")).toBeTruthy();
    expect(getByTestId("form-submit").props.accessibilityState).toEqual({
      busy: true,
      disabled: true,
    });
  });

  it("renders subtitle and validation error", async () => {
    const { getByText } = await render(
      <TestForm
        error="Enter a valid name."
        onSubmit={jest.fn()}
        subtitle="Add a new item"
      >
        <></>
      </TestForm>,
    );

    expect(getByText("Add a new item")).toBeTruthy();
    expect(getByText("Enter a valid name.")).toBeTruthy();
  });
});
