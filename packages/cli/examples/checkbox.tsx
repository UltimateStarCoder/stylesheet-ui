import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export default function DigestPreference() {
  const [subscribed, setSubscribed] = useState(false);

  return (
    <Checkbox
      label="Email me a weekly digest"
      checked={subscribed}
      onCheckedChange={setSubscribed}
    />
  );
}
