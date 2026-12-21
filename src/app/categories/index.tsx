import { ManagedEntityScreen } from "@/features/managed-entity/ManagedEntityScreen";
import {
  MANAGED_TYPE,
  VIEW_MODE,
} from "@/features/managed-entity/ManagedEntityScreen/constants";

export default function Categories() {
  return (
    <ManagedEntityScreen
      managedType={MANAGED_TYPE.CATEGORY}
      routeMode={VIEW_MODE.LIST}
    />
  );
}
