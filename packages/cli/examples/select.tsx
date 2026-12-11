import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Select } from "@/components/ui/select";

export default function PlanPicker() {
  const [plan, setPlan] = useState("free");

  return (
    <SafeAreaProvider>
      <Select
        title="Choose a plan"
        accessibilityLabel="Choose a plan"
        value={plan}
        onValueChange={setPlan}
        options={[
          { value: "free", label: "Free", description: "For personal projects" },
          { value: "team", label: "Team", description: "For shared projects" },
        ]}
      />
    </SafeAreaProvider>
  );
}
