import { Text } from "react-native";
import { Card } from "@/components/ui/card";
import { useTheme } from "@/theme";

export default function PickupCard() {
  const { colors } = useTheme();

  return (
    <Card surface="muted" padding="lg">
      <Text style={{ color: colors.foreground }}>Ready for pickup at the front desk.</Text>
    </Card>
  );
}
