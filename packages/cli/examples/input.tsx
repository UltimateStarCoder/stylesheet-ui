import { useState } from "react";
import { Input } from "@/components/ui/input";

export default function ContactEmail() {
  const [email, setEmail] = useState("");

  return (
    <Input
      label="Contact email"
      accessibilityLabel="Contact email"
      placeholder="you@example.com"
      keyboardType="email-address"
      autoComplete="email"
      autoCapitalize="none"
      value={email}
      onChangeText={setEmail}
    />
  );
}
