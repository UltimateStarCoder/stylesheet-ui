import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function BookmarkButton() {
  const [saved, setSaved] = useState(false);

  return (
    <Button variant="secondary" onPress={() => setSaved((previous) => !previous)}>
      {saved ? "Remove bookmark" : "Bookmark"}
    </Button>
  );
}
