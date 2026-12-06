import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Slider, Text, createStyles } from "@stylesheet-ui/ui";

const useStyles = createStyles((t) => ({
  container: {
    padding: t.spacing.lg,
    gap: t.spacing.xl,
    backgroundColor: t.colors.background,
    flexGrow: 1,
  },
  section: { gap: t.spacing.sm },
  label: {
    fontSize: t.typography.fontSize.sm,
    fontWeight: "600",
    color: t.colors.foregroundMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  value: { color: t.colors.foreground, fontSize: t.typography.fontSize.sm },
}));

export default function SliderDemo() {
  const styles = useStyles();
  const [volume, setVolume] = useState(40);
  const [stepped, setStepped] = useState(3);

  return (
    <ScrollView contentContainerStyle={styles.container} testID="screen-slider">
      <View style={styles.section}>
        <Text style={styles.label}>Continuous (0–100)</Text>
        <Slider
          accessibilityLabel="Continuous value"
          value={volume}
          onValueChange={setVolume}
          min={0}
          max={100}
          testID="slider-continuous"
        />
        <Text style={styles.value}>value = {Math.round(volume)}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Stepped (step=1, range 1–5)</Text>
        <Slider
          accessibilityLabel="Stepped value"
          value={stepped}
          onValueChange={setStepped}
          min={1}
          max={5}
          step={1}
          testID="slider-stepped"
        />
        <Text style={styles.value}>value = {stepped}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Disabled</Text>
        <Slider accessibilityLabel="Disabled value" value={60} onValueChange={() => {}} disabled testID="slider-disabled" />
      </View>
    </ScrollView>
  );
}
