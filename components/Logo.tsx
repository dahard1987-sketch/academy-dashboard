import clsx from "clsx";

/** 첨부 로고(겹친 보라 십자)를 벡터로 옮긴 마크 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" className={clsx("shrink-0", className)} aria-hidden="true">
      <rect x="34" y="34" width="32" height="94" fill="#4B2F6B" />
      <rect x="44" y="22" width="22" height="44" fill="#6E4C96" />
      <rect x="94" y="20" width="24" height="52" fill="#5A3C7E" />
      <rect x="94" y="94" width="24" height="44" fill="#4B2F6B" />
      <rect x="66" y="8" width="28" height="144" fill="#ECE6F5" />
      <polygon points="18,68 140,62 140,90 18,96" fill="#7C52B0" />
      <polygon points="18,96 140,90 140,98 18,105" fill="#563883" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2", className)}>
      <LogoMark className="h-6 w-6" />
      {!compact && <span className="text-[15px] font-semibold tracking-tight text-foreground">M-Pick</span>}
    </span>
  );
}
