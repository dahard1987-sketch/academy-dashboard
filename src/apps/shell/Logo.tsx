"use client";
import clsx from "clsx";
import { LogoMark } from "@ui";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark className="h-6 w-6" />
      {!compact && <span className="text-[15px] font-semibold tracking-tight text-foreground">M-Pick</span>}
    </span>
  );
}
