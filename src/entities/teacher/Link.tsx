"use client";
import Link from "next/link";
import clsx from "clsx";
import { to } from "@core";

/** 화면에 찍는 선생님 이름. 누르면 선생님 화면(/t) */
export function TeacherLink({ t, className, children }: { t: { id: string; name: string }; className?: string; children?: React.ReactNode }) {
  return (
    <Link href={to.teacher(t.id)} prefetch={false} className={clsx("rounded-sm underline-offset-2 hover:underline", className)}>
      {children ?? t.name}
    </Link>
  );
}
