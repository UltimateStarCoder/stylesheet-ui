import { useState } from "react";
import { Switch } from "react-native";
import { SettingsRow } from "@/components/ui/settings-row";

export default function NotificationPreference() {
  const [enabled, setEnabled] = useState(true);

  return (
    <SettingsRow
      title="Push notifications"
      description="Show updates on this device."
      right={<Switch accessibilityLabel="Push notifications" value={enabled} onValueChange={setEnabled} />}
    />
  );
}
