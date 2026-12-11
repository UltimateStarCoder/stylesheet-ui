import { Pressable, Text } from "react-native";
import { Menu } from "@/components/ui/menu";

export function FileMenu({ onRename }: { onRename: () => void }) {
  return (
    <Menu
      trigger={<Pressable accessibilityRole="button"><Text>File actions</Text></Pressable>}
      items={[{ label: "Rename", onPress: onRename }]}
    />
  );
}
