"use client";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Home } from "lucide-react";
import { to } from "@core";
import { BackLink } from "@ui";
import { minutesLabel } from "@features/study";
import { useTodo } from "./api";
import { DueChip } from "./due";

/** 활동을 끝낸 화면의 갈 곳: 다음으로 급한 활동 하나와 홈. 남은 활동이 없으면 홈만. quiet면 둘 다 보조 버튼, homeOnly면 홈만 */
export function NextUp({ student, current, quiet, homeOnly }: { student: string; current: string; quiet?: boolean; homeOnly?: boolean }) {
  const q = useTodo(student);
  const next = homeOnly ? undefined : q.open.find((x) => x.key !== current);
  const main = quiet ? "border border-default bg-surface-100 text-foreground hover:bg-surface-200" : "bg-brand text-white hover:bg-brand-hover";
  if (q.pending && !homeOnly) return <div className="h-16 w-full animate-pulse rounded-2xl bg-surface-200" />;
  return (
    <>
      {next && (
        <Link prefetch={false} replace href={next.href} className={clsx("flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 transition active:scale-[0.98]", main)}>
          <DueChip due={next.due} className={quiet ? undefined : "!bg-white !text-brand dark:!text-[#613F80]"} />
          <span className="min-w-0 flex-1 truncate text-left text-base font-bold">{next.title}</span>
          <span className="tabular shrink-0 text-sm opacity-80">{minutesLabel(next.left)}</span><ArrowRight size={20} className="shrink-0" />
        </Link>
      )}
      <BackLink href={to.studentHome()} className={clsx("inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl font-bold transition active:scale-[0.98]",
        next || quiet ? "border border-default bg-surface-100 text-foreground-light hover:bg-surface-200" : "bg-brand text-white hover:bg-brand-hover")}><Home size={18} />홈</BackLink>
    </>
  );
}
