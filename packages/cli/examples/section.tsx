import { useState } from "react";
import { Switch } from "react-native";
import { Section } from "@/components/ui/section";

export default function ReminderPreferences() {
  const [enabled, setEnabled] = useState(false);

  return (
    <Section title="Daily reminder" description="Show a reminder each morning.">
      <Switch accessibilityLabel="Daily reminder" value={enabled} onValueChange={setEnabled} />
    </Section>
  );
}
