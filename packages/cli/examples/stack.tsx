import { Text } from "react-native";
import { HStack } from "@/components/ui/stack";
import { useTheme } from "@/theme";

export default function OrderTotal() {
  const { colors } = useTheme();

  return (
    <HStack align="center" justify="between" gap="md">
      <Text style={{ color: colors.foreground }}>Total</Text>
      <Text style={{ color: colors.foreground }}>$24.00</Text>
    </HStack>
  );
}
