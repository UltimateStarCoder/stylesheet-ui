import { SignUpForm, type SignUpValues } from "@/components/ui/sign-up-form";

export function Register({ createAccount }: { createAccount: (values: SignUpValues) => void }) {
  return <SignUpForm nameFields requireConfirm onSubmit={createAccount} />;
}
