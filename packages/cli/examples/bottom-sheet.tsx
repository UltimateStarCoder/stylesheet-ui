import { Text } from "react-native";
import { BottomSheet } from "@/components/ui/bottom-sheet";

// Mount this screen under the app's SafeAreaProvider.
export function ShippingSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} snapPoints={["40%", "80%"]}>
      <Text>Standard delivery takes three to five days.</Text>
    </BottomSheet>
  );
}
