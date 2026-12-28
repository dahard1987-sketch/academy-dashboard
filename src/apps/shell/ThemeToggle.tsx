"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

/** 지금 어두운 화면인가, 바꾸기, 테마를 알 수 있게 됐나 */
export function useDark(): [dark: boolean, flip: () => void, mounted: boolean] {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return [dark, () => setTheme(dark ? "light" : "dark"), mounted];
}

export function ThemeToggle() {
  const [dark, flip, mounted] = useDark();
  return (
    <button type="button" onClick={flip}
      className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-md text-foreground-lighter transition-colors hover:bg-surface-300 hover:text-foreground"
      aria-label={dark ? "라이트 모드로 전환" : "다크 모드로 전환"}>
      {mounted ? (dark ? <Sun size={15} strokeWidth={1.5} /> : <Moon size={15} strokeWidth={1.5} />) : <span className="h-4 w-4" />}
    </button>
  );
}
