"use client";
import Link from "next/link";
import clsx from "clsx";
import { to, type ClassTab } from "@core";

/** 화면에 찍는 반 이름. 누르면 반 화면 */
export function ClassLink({ c, tab, className, children }: { c: { id: string; name: string }; tab?: ClassTab; className?: string; children?: React.ReactNode }) {
  return (
    <Link href={to.class(c.id, { tab })} prefetch={false} className={clsx("rounded-sm underline-offset-2 hover:underline", className)}>
      {children ?? c.name}
    </Link>
  );
}
