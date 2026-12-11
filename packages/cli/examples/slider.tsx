import { useState } from "react";
import { Slider } from "@/components/ui/slider";

export default function VolumeControl() {
  const [volume, setVolume] = useState(40);

  return (
    <Slider
      accessibilityLabel="Volume"
      accessibilityValue={{ text: `${volume} percent` }}
      min={0}
      max={100}
      step={5}
      value={volume}
      onValueChange={setVolume}
    />
  );
}
