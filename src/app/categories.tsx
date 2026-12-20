import { ManagedEntityScreen } from "@/features/managed-entity/ManagedEntityScreen";
import { MANAGED_TYPE } from "@/features/managed-entity/ManagedEntityScreen/constants";

export default function Categories() {
  return <ManagedEntityScreen managedType={MANAGED_TYPE.CATEGORY} />;
}
