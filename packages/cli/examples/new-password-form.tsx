import { NewPasswordForm } from "@/components/ui/new-password-form";

export function ResetPassword({ reset }: { reset: (password: string) => void }) {
  return <NewPasswordForm requireConfirm onSubmit={({ password }) => reset(password)} />;
}
