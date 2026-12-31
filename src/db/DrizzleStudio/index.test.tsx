import { afterAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import { openDatabaseSync } from "expo-sqlite";
import { DrizzleStudio } from "@/db/DrizzleStudio";

jest.mock("expo-drizzle-studio-plugin", () => ({
  useDrizzleStudio: jest.fn(),
}));
jest.mock("expo-sqlite", () => ({
  openDatabaseSync: jest.fn(() => "database"),
}));

describe("DrizzleStudio", () => {
  const originalEnvironment = process.env.EXPO_PUBLIC_ENVIRONMENT;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_ENVIRONMENT = originalEnvironment;
  });

  it("connects the app database in the local environment", async () => {
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";

    await render(<DrizzleStudio />);

    expect(openDatabaseSync).toHaveBeenCalledWith("satang-sync.db");
    expect(jest.mocked(useDrizzleStudio).mock.calls[0]?.[0]).toBe("database");
  });

  it.each(["staging", "prod"])("stays disabled in %s", async (environment) => {
    process.env.EXPO_PUBLIC_ENVIRONMENT = environment;

    await render(<DrizzleStudio />);

    expect(openDatabaseSync).not.toHaveBeenCalled();
    expect(useDrizzleStudio).not.toHaveBeenCalled();
  });
});
