import { useState } from "react";
import { Radio, RadioGroup } from "@/components/ui/radio";

export default function DigestFrequency() {
  const [frequency, setFrequency] = useState("weekly");

  return (
    <RadioGroup accessibilityLabel="Digest frequency" value={frequency} onValueChange={setFrequency}>
      <Radio value="daily" label="Every day" />
      <Radio value="weekly" label="Every week" />
    </RadioGroup>
  );
}
