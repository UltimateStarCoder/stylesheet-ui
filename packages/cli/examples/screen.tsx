import { Text } from "react-native";
import { Screen } from "@/components/ui/screen";
import { useTheme } from "@/theme";

export default function SavedPlaces() {
  const { colors, spacing } = useTheme();

  return (
    <Screen padding={spacing.lg} edges={["top", "bottom"]}>
      <Text style={{ color: colors.foreground }}>Your saved places will appear here.</Text>
    </Screen>
  );
}
