"use client";
import { useState } from "react";
import clsx from "clsx";
import { ClassLink } from "@entities/class";
import { StudentLink, type StudentIndexRow } from "@entities/student";
import type { ClassRow, StudentStatus } from "@core";

const GROUPS: { label: string; has: (s: StudentStatus) => boolean }[] = [
  { label: "재원생", has: (s) => s !== "on_leave" }, { label: "신규", has: (s) => s === "new" }, { label: "반 이동", has: (s) => s === "moving" },
  { label: "퇴원 예정", has: (s) => s === "leaving" }, { label: "휴원", has: (s) => s === "on_leave" },
];

/** 상태별 학생 수. 숫자를 누르면 그 학생들과 반이 아래에 펼쳐진다 */
export function StudentCounts({ students, classOf, loading }: { students: StudentIndexRow[]; classOf: (id: string) => ClassRow | undefined; loading: boolean }) {
  const [open, setOpen] = useState<string>();
  const group = GROUPS.find((g) => g.label === open);
  const rows = group && !loading ? students.filter((s) => group.has(s.status)).sort((a, b) => a.name_ko.localeCompare(b.name_ko, "ko")) : [];
  return (
    <>
      <div className="grid grid-cols-2 divide-x divide-y sm:grid-cols-5 sm:divide-y-0">
        {GROUPS.map((g) => {
          const n = students.filter((s) => g.has(s.status)).length;
          return (
            <button key={g.label} type="button" disabled={loading || !n} aria-expanded={open === g.label} onClick={() => setOpen(open === g.label ? undefined : g.label)}
              className={clsx("px-5 py-4 text-left enabled:hover:bg-surface-200", open === g.label && "bg-surface-200")}>
              <span className="block text-xs text-foreground-lighter">{g.label}</span>
              <span className="tabular mt-1.5 block text-2xl text-foreground">{loading ? "…" : n}</span>
            </button>
          );
        })}
      </div>
      {rows.length > 0 && (
        <ul className="grid max-h-80 grid-cols-2 gap-x-6 gap-y-1.5 overflow-y-auto border-t px-5 py-4 text-sm sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((s) => {
            const c = classOf(s.id);
            return <li key={s.id} className="truncate text-foreground"><StudentLink s={s} />{c && <ClassLink c={c} className="ml-2 text-xs text-foreground-lighter" />}</li>;
          })}
        </ul>
      )}
    </>
  );
}
