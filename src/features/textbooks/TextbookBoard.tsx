"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { currentTermId, termName, termRange, termShift, to } from "@core";
import { ClassLink } from "@entities/class";
import { StudentLink } from "@entities/student";
import { TeacherLink } from "@entities/teacher";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge, Button, EmptyState, PageContainer, PageHeader, Select, Table } from "@/components/ui";
import {
  bookKeys, listBookClasses, listBookStudents, listBookTeachers, listBookTitles, listTextbookUses, listVocabBooks,
  type BookFilters, type BookTeacher, type TextbookUse,
} from "./api";
import { BookSelect, TextbookPanel, type BookOptions } from "./TextbookPanel";

const cols = ["기간", "교재", "반", "학생", "선생님", "메모"];

export function TextbookBoard({ filters, me, baseTeachers }: { filters: BookFilters; me: string; baseTeachers: BookTeacher[] | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [panel, setPanel] = useState<TextbookUse | null>();
  const uses = useQuery({ queryKey: [...bookKeys.uses, filters], queryFn: () => listTextbookUses(filters) });
  const classes = useQuery({ queryKey: bookKeys.classes, queryFn: listBookClasses });
  const students = useQuery({ queryKey: bookKeys.students, queryFn: listBookStudents });
  const useTeacherFallback = baseTeachers?.length === 0 || (baseTeachers?.length ?? 0) >= 1000;
  const teachers = useQuery({ queryKey: bookKeys.teachers, queryFn: listBookTeachers, enabled: useTeacherFallback });
  const titles = useQuery({ queryKey: bookKeys.titles, queryFn: listBookTitles, enabled: panel !== undefined });
  const vocab = useQuery({ queryKey: bookKeys.vocab, queryFn: listVocabBooks, enabled: panel !== undefined, staleTime: 5 * 60_000 });

  const teacherList = useTeacherFallback ? teachers.data : baseTeachers;
  const options: BookOptions = {
    classes: (classes.data ?? []).map((c) => ({ id: c.id, label: `${c.name} (${termName(c.term_id)})` })),
    students: (students.data ?? []).map((s) => ({ id: s.id, label: s.name_en ? `${s.name_ko} (${s.name_en})` : s.name_ko })),
    teachers: (teacherList ?? []).map((t) => ({ id: t.id, label: t.name })),
    vocab: (vocab.data ?? []).map((b) => ({ id: String(b.id), label: b.title })),
  };
  const classById = new Map(classes.data?.map((c) => [c.id, c]));
  const studentById = new Map(students.data?.map((s) => [s.id, s]));
  const teacherById = new Map(teacherList?.map((t) => [t.id, t]));
  const ready = !!(classes.data && students.data && teacherList);
  const failed = [uses, classes, students, ...(useTeacherFallback ? [teachers] : [])].filter((q) => q.isError);
  const change = (patch: Partial<BookFilters>) => router.push(to.books({ ...filters, ...patch }), { scroll: false });
  const saved = () => {
    setPanel(undefined);
    void qc.invalidateQueries({ queryKey: bookKeys.uses });
    void qc.invalidateQueries({ queryKey: bookKeys.titles });
  };

  const current = currentTermId();
  const activeTerm = filters.term === "all" ? current : filters.term;
  const terms = [...new Set([current, activeTerm, ...(classes.data ?? []).map((c) => c.term_id)])]
    .sort((a, b) => termRange(b).start.localeCompare(termRange(a).start));

  return (
    <>
      <PageHeader title="교재 사용 이력" actions={<Button variant="primary" disabled={!ready} onClick={() => setPanel(null)}><Plus />추가</Button>} />
      <PageContainer size="full" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button aria-label="이전 학기" onClick={() => change({ term: termShift(activeTerm, -1) })}><ChevronLeft /></Button>
            <Select aria-label="학기" value={filters.term} className="w-auto" onChange={(e) => change({ term: e.target.value })}>
              <option value="all">전체</option>
              {terms.map((term) => <option key={term} value={term}>{termName(term)}</option>)}
            </Select>
            <Button aria-label="다음 학기" onClick={() => change({ term: termShift(activeTerm, 1) })}><ChevronRight /></Button>
          </div>
          <BookSelect label="반" className="w-auto max-w-full" empty="전체 반" options={options.classes} value={filters.class}
            onChange={(value) => change({ class: value || undefined })} />
          <BookSelect label="학생" className="w-auto max-w-full" empty="전체 학생" options={options.students} value={filters.student}
            onChange={(value) => change({ student: value || undefined })} />
          <BookSelect label="선생님" className="w-auto max-w-full" empty="전체 선생님" options={options.teachers} value={filters.teacher}
            onChange={(value) => change({ teacher: value || undefined })} />
        </div>
        {failed.length > 0 && <LoadError onRetry={() => { for (const q of failed) void q.refetch(); }} />}
        {failed.length === 0 && (!ready || uses.isPending) && <Skeleton rows={6} />}
        {ready && uses.data && (
          <div className="rounded-md border">
            <Table>
              <thead><tr>{cols.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
              <tbody>
                {uses.data.map((row) => {
                  const c = row.class_id && classById.get(row.class_id);
                  const s = row.student_id && studentById.get(row.student_id);
                  const t = row.teacher_id && teacherById.get(row.teacher_id);
                  return (
                    <tr key={row.id} className="cursor-pointer" onClick={(e) => {
                      if (!(e.target instanceof Element && e.target.closest("a,button"))) setPanel(row);
                    }}>
                      <td className="whitespace-nowrap tabular"><time dateTime={row.start_date}>{row.start_date}</time>{" – "}
                        {row.end_date ? <time dateTime={row.end_date}>{row.end_date}</time> : "사용 중"}</td>
                      <td><button type="button" className="mr-2 text-left hover:underline" onClick={() => setPanel(row)}>{row.title}</button><Badge>{row.kind}</Badge></td>
                      <td>{c ? <ClassLink c={c} /> : row.historical_class_name ?? row.class_id ?? "—"}</td>
                      <td>{s ? <StudentLink s={s} /> : row.student_id ?? "—"}</td>
                      <td>{t ? <TeacherLink t={t} /> : row.teacher_id ?? "—"}</td>
                      <td className="whitespace-pre-wrap break-words">{row.note ?? "—"}</td>
                    </tr>
                  );
                })}
                {!uses.data.length && !uses.isError && <tr><td colSpan={cols.length}><EmptyState title="교재 사용 이력 없음" /></td></tr>}
              </tbody>
            </Table>
          </div>
        )}
      </PageContainer>
      {panel !== undefined && <TextbookPanel key={panel?.id ?? "new"} row={panel} filters={filters} me={me} options={options}
        titles={titles.data ?? []} retryTitles={titles.isError ? () => void titles.refetch() : undefined}
        onClose={() => setPanel(undefined)} onSaved={saved} />}
    </>
  );
}
