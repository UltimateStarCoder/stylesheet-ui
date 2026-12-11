import { Text, View } from "react-native";
import { Divider } from "@/components/ui/divider";
import { useTheme } from "@/theme";

export default function Receipt() {
  const { colors, spacing } = useTheme();

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={{ color: colors.foreground }}>Coffee and bagel</Text>
      <Divider />
      <Text style={{ color: colors.foreground }}>Total $8.50</Text>
    </View>
  );
}
