"use client";
import { Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Chip, Input, PageContainer, PageHeader, Table, LoadError, Skeleton } from "@ui";
import { StudentLink } from "@entities/student";
import { TeacherLink } from "@entities/teacher";
import { useAccounts, type Account } from "./api";
import { ResetPanel } from "./ResetPanel";
import { StudentRemove } from "./StudentRemove";
import { TeacherAdd } from "./TeacherAdd";
import { TeacherRemove } from "./TeacherRemove";

const ROLE: Record<string, string> = { director: "원장", teacher: "선생님", student: "학생", parent: "학부모" };
const FILTERS = [["all", "전체"], ["staff", "직원"], ["student", "학생"], ["parent", "학부모"]] as const;
type Filter = (typeof FILTERS)[number][0];
const pass = (f: Filter, r: string) => f === "all" || (f === "staff" ? r === "director" || r === "teacher" : r === f);

/** 원장: 계정 목록, 비밀번호 초기화, 추가(선생님)와 삭제 */
export function AccountsBoard() {
  const q = useAccounts();
  const [filter, setFilter] = useState<Filter>("all");
  const [text, setText] = useState("");
  const [target, setTarget] = useState<Account | null>(null);
  const [leaving, setLeaving] = useState<Account | null>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (q.data ?? []).filter((a) => pass(filter, a.role) && (!t || a.display_name.toLowerCase().includes(t) || a.login_id.toLowerCase().includes(t)));
  }, [q.data, filter, text]);

  return (
    <>
    <PageHeader title="계정" />
    <PageContainer className="py-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map(([v, l]) => <Chip key={v} selected={filter === v} onClick={() => setFilter(v)}>{l}</Chip>)}
        <div className="relative ml-auto w-56">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-lighter" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="이름, 아이디" className="pl-8" aria-label="계정 검색" />
        </div>
        <Button variant="primary" size="small" onClick={() => setAdding(true)}><Plus />선생님</Button>
      </div>
      {q.isError ? <LoadError onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton rows={6} /> : (
        <div className="rounded-md border bg-surface-100">
          <Table>
            <thead><tr><th>이름</th><th>아이디</th><th>역할</th><th className="w-px" /></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.user_id}>
                  <td className="whitespace-nowrap"><Name a={a} /></td>
                  <td className="tabular text-foreground-light">{a.login_id}</td>
                  <td><Badge tone={a.role === "director" ? "brand" : "default"}>{ROLE[a.role] ?? a.role}</Badge></td>
                  <td className="whitespace-nowrap text-right">
                    {a.role === "teacher" && a.teacher_id && (
                      <Button variant="text" className="mr-1 text-foreground-light hover:text-destructive" aria-label={`${a.display_name} 삭제`}
                        onClick={() => setRemoving({ id: a.teacher_id!, name: a.display_name })}><Trash2 /></Button>
                    )}
                    {(a.role === "student" || a.role === "parent") && (
                      <Button variant="text" className="mr-1 text-foreground-light hover:text-destructive" aria-label={`${a.display_name} 삭제`} onClick={() => setLeaving(a)}><Trash2 /></Button>
                    )}
                    <Button onClick={() => setTarget(a)}><RotateCcw />초기화</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
      {target && <ResetPanel account={target} onClose={() => setTarget(null)} />}
      {adding && <TeacherAdd onClose={() => setAdding(false)} />}
      {leaving && <StudentRemove user={leaving.user_id} student={leaving.role === "student" ? leaving.student_id : null} name={leaving.display_name} onClose={() => setLeaving(null)} />}
      {removing && <TeacherRemove {...removing} onClose={() => setRemoving(null)} />}
    </PageContainer>
    </>
  );
}

function Name({ a }: { a: Account }) {
  if (a.student_id) return <StudentLink s={{ id: a.student_id, name_ko: a.display_name }} />;
  if (a.teacher_id) return <TeacherLink t={{ id: a.teacher_id, name: a.display_name }} />;
  return <span>{a.display_name}{/* link-ok */}</span>;
}
