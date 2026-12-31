import { useState } from "react";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import { openDatabaseSync } from "expo-sqlite";
import { DB_NAME } from "@/db/database";

export function DrizzleStudio() {
  if (process.env.EXPO_PUBLIC_ENVIRONMENT !== "local") {
    return null;
  }

  return <DrizzleStudioConnection />;
}

function DrizzleStudioConnection() {
  const [database] = useState(() => openDatabaseSync(DB_NAME));
  useDrizzleStudio(database);

  return null;
}
