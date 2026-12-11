import { Text } from "react-native";
import { List } from "@/components/ui/list";
import { useTheme } from "@/theme";

export default function PackingList() {
  const { colors, spacing } = useTheme();

  return (
    <List inset="lg">
      {["Passport", "Boarding pass", "Charger"].map((item) => (
        <Text key={item} style={{ color: colors.foreground, padding: spacing.lg }}>
          {item}
        </Text>
      ))}
    </List>
  );
}
