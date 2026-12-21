import { ManagedEntityScreen } from "@/features/managed-entity/ManagedEntityScreen";
import {
  MANAGED_TYPE,
  VIEW_MODE,
} from "@/features/managed-entity/ManagedEntityScreen/constants";

export default function Wallets() {
  return (
    <ManagedEntityScreen
      managedType={MANAGED_TYPE.WALLET}
      routeMode={VIEW_MODE.LIST}
    />
  );
}
