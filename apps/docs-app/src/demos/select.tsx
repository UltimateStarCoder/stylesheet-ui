import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Select, createStyles } from "@stylesheet-ui/ui";

const useStyles = createStyles((t) => ({
  container: {
    padding: t.spacing.lg,
    gap: t.spacing.xl,
    backgroundColor: t.colors.background,
    flexGrow: 1,
  },
  section:      { gap: t.spacing.sm },
  sectionTitle: {
    fontSize: t.typography.fontSize.sm,
    fontWeight: "600",
    color: t.colors.foregroundMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  value: { color: t.colors.foregroundMuted, fontSize: t.typography.fontSize.sm },
}));

const PLAN_OPTIONS = [
  { value: "free", label: "Free", description: "For personal projects", testID: "select-option-free" },
  { value: "pro",  label: "Pro",  description: "For small teams", testID: "select-option-pro" },
  { value: "team", label: "Team", description: "For growing organizations", testID: "select-option-team" },
  { value: "ent",  label: "Enterprise", description: "Coming soon", disabled: true, testID: "select-option-ent" },
];

const REGION_OPTIONS = [
  { value: "us-east", label: "US East (N. Virginia)", testID: "select-option-us-east" },
  { value: "us-west", label: "US West (Oregon)", testID: "select-option-us-west" },
  { value: "eu",      label: "Europe (Frankfurt)", testID: "select-option-eu" },
  { value: "ap",      label: "Asia Pacific (Tokyo)", testID: "select-option-ap" },
];

export default function SelectDemo() {
  const styles = useStyles();
  const [plan, setPlan] = useState("pro");
  const [region, setRegion] = useState<string | undefined>(undefined);

  return (
    <ScrollView contentContainerStyle={styles.container} testID="screen-select">
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>With descriptions</Text>
        <Select
          title="Choose a plan"
          value={plan}
          onValueChange={setPlan}
          options={PLAN_OPTIONS}
          testID="select-plan"
        />
        <Text style={styles.value}>Selected: {plan}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>With placeholder</Text>
        <Select
          value={region}
          onValueChange={setRegion}
          options={REGION_OPTIONS}
          placeholder="Choose a region…"
          testID="select-region"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Disabled</Text>
        <Select value="free" onValueChange={() => {}} options={PLAN_OPTIONS} disabled testID="select-disabled" />
      </View>
    </ScrollView>
  );
}
