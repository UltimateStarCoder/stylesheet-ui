import { SocialAuthButtons } from "@/components/ui/social-auth-buttons";

export function ProviderPicker({ startLogin }: { startLogin: (key: string) => void }) {
  return (
    <SocialAuthButtons
      providers={[{ key: "google", label: "Continue with Google" }]}
      onSelect={startLogin}
    />
  );
}
