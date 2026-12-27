"use client";
import { ThemeProvider as NextThemes } from "next-themes";
import { QueryProvider } from "@core";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryProvider>{children}</QueryProvider>
    </NextThemes>
  );
}
