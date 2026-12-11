import { useState } from "react";
import { Alert } from "@/components/ui/alert";

export default function OfflineNotice() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <Alert
      variant="warning"
      title="Working offline"
      description="Reconnect to sync your changes."
      onClose={() => setVisible(false)}
    />
  );
}
