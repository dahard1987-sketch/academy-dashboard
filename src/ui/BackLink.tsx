"use client";
import Link from "next/link";
import { backTo } from "@core";

/** 나온 화면으로 돌아가는 링크. 앞 기록에 있으면 거기로, 없으면 지금 화면을 대신한다 */
export function BackLink({ href, className, children, ...rest }: { href: string; className?: string; children: React.ReactNode; "aria-label"?: string }) {
  return (
    <Link prefetch={false} replace href={href} className={className} {...rest}
      onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && backTo(e.currentTarget.href)) e.preventDefault(); }}>{children}</Link>
  );
}
