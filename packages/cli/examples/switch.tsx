import { useState } from "react";
import { Switch } from "@/components/ui/switch";

export default function NotificationSwitch() {
  const [enabled, setEnabled] = useState(true);

  return (
    <Switch accessibilityLabel="Push notifications" value={enabled} onValueChange={setEnabled} />
  );
}
