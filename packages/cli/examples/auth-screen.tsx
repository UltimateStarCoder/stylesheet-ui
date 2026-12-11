import type { ReactNode } from "react";
import { AuthScreen } from "@/components/ui/auth-screen";

export function LoginLayout({ children }: { children: ReactNode }) {
  return <AuthScreen title="Welcome back" subtitle="Sign in to your account">{children}</AuthScreen>;
}
