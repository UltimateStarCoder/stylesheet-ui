import { ForgotPasswordForm } from "@/components/ui/forgot-password-form";

export function RequestReset({ sendCode }: { sendCode: (email: string) => void }) {
  return <ForgotPasswordForm onSubmit={({ emailAddress }) => sendCode(emailAddress)} />;
}
