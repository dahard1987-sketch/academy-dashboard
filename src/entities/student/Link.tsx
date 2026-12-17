"use client";
import Link from "next/link";
import clsx from "clsx";
import { openPeek, to, type StudentTab } from "@core";

/**
 * 화면에 찍는 학생 이름. 누르면 옆 패널 미리보기, Ctrl이나 Cmd와 함께 누르면 새 탭에 학생 화면.
 * tab을 주면 미리보기 없이 그 탭으로 바로 간다. 직원 화면에서만 쓴다.
 */
export function StudentLink({ s, tab, className, children }: { s: { id: string; name_ko: string }; tab?: StudentTab; className?: string; children?: React.ReactNode }) {
  return (
    <Link href={to.student(s.id, tab)} prefetch={false} className={clsx("rounded-sm underline-offset-2 hover:underline", className)}
      onClick={(e) => {
        if (tab || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault(); openPeek("student", s.id);
      }}>{children ?? s.name_ko}</Link>
  );
}
