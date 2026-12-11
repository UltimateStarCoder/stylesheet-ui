import { Pressable, Text } from "react-native";
import { Tooltip } from "@/components/ui/tooltip";

export function ArchiveAction({ onArchive }: { onArchive: () => void }) {
  return (
    <Tooltip label="Move this item to your archive">
      <Pressable accessibilityRole="button" onPress={onArchive}><Text>Archive</Text></Pressable>
    </Tooltip>
  );
}
