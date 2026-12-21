import { useLocalSearchParams } from "expo-router";
import { ManagedEntityScreen } from "@/features/managed-entity/ManagedEntityScreen";
import {
  MANAGED_TYPE,
  VIEW_MODE,
} from "@/features/managed-entity/ManagedEntityScreen/constants";

export default function CategoryForm() {
  const { recordId } = useLocalSearchParams<{ recordId: string }>();

  return (
    <ManagedEntityScreen
      managedType={MANAGED_TYPE.CATEGORY}
      recordId={recordId}
      routeMode={VIEW_MODE.FORM}
    />
  );
}
