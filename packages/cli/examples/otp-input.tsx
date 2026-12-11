import { useState } from "react";
import { OtpInput } from "@/components/ui/otp-input";

export function VerifyCode({ verify }: { verify: (code: string) => void }) {
  const [code, setCode] = useState("");
  return <OtpInput value={code} onChange={setCode} onComplete={verify} />;
}
