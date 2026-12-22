"use client";
import Link from "next/link";
import clsx from "clsx";
import { to } from "@core";

/** 화면에 찍는 교실 이름. 누르면 교실 화면(/r) */
export function RoomLink({ r, className, children }: { r: { id: string; name?: string | null }; className?: string; children?: React.ReactNode }) {
  return (
    <Link href={to.room(r.id)} prefetch={false} className={clsx("rounded-sm underline-offset-2 hover:underline", className)}>
      {children ?? r.name ?? r.id}
    </Link>
  );
}
