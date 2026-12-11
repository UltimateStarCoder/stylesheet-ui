import type { ReactNode } from "react";
import { ThemeProvider } from "@/theme";

export function AppTheme({ children }: { children: ReactNode }) {
  return <ThemeProvider defaultScheme="system">{children}</ThemeProvider>;
}
