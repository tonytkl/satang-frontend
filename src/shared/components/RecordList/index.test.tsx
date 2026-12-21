import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { RecordList } from "@/shared/components/RecordList";

jest.mock("lucide-react-native", () => ({
  CircleAlert: () => null,
  Plus: () => null,
}));

type RecordItem = {
  id: string;
  name: string;
  subtitle?: string;
};

const records: RecordItem[] = [
  { id: "wallet-1", name: "Everyday account", subtitle: "USD · Debit" },
  { id: "wallet-2", name: "Savings" },
];

function renderList(
  overrides: Partial<React.ComponentProps<typeof RecordList<RecordItem>>> = {},
) {
  return render(
    <RecordList
      addLabel="Add new"
      emptyDescription="Create your first item."
      emptyIcon={<></>}
      emptyTitle="No items yet"
      error={null}
      errorTitle="Could not load"
      getDescription={(record) => record.subtitle ?? null}
      getKey={(record) => record.id}
      getTitle={(record) => record.name}
      isLoading={false}
      onAdd={jest.fn()}
      onRetry={jest.fn()}
      recordIcon={<></>}
      records={records}
      retryLabel="Try again"
      {...overrides}
    />,
  );
}

describe("RecordList", () => {
  it("renders a loading indicator while initial records are loading", async () => {
    const { getByTestId } = await renderList({
      isLoading: true,
      records: [],
    });

    expect(getByTestId("record-list-loading")).toBeTruthy();
  });

  it("renders the error state and retries loading", async () => {
    const onRetry = jest.fn();
    const { getByText } = await renderList({
      error: "The server is unavailable.",
      onRetry,
    });

    fireEvent.press(getByText("Try again"));

    expect(getByText("Could not load")).toBeTruthy();
    expect(getByText("The server is unavailable.")).toBeTruthy();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders an actionable empty state", async () => {
    const onAdd = jest.fn();
    const { getByText } = await renderList({ records: [], onAdd });

    fireEvent.press(getByText("Add new"));

    expect(getByText("No items yet")).toBeTruthy();
    expect(getByText("Create your first item.")).toBeTruthy();
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("renders generic records with optional descriptions", async () => {
    const onPress = jest.fn();
    const { getByText, queryByText } = await renderList({ onPress });

    expect(getByText("Everyday account")).toBeTruthy();
    expect(getByText("USD · Debit")).toBeTruthy();
    expect(getByText("Savings")).toBeTruthy();
    expect(queryByText("undefined")).toBeNull();
    fireEvent.press(getByText("Everyday account"));
    expect(onPress).toHaveBeenCalledWith(records[0]);
  });

  it("renders a stored rejection reason on its record", async () => {
    const { getByText } = await renderList({
      getError: (record) =>
        record.id === "wallet-1" ? "Currency is not supported." : null,
    });

    expect(getByText("Currency is not supported.")).toBeTruthy();
  });
});
