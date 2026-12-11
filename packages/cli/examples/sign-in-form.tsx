import { SignInForm, type SignInValues } from "@/components/ui/sign-in-form";

type Props = { signIn: (values: SignInValues) => void; loading: boolean; error?: string };

export function Login({ signIn, loading, error }: Props) {
  return <SignInForm onSubmit={signIn} loading={loading} error={error} />;
}
