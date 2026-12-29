"use client";
import { useState } from "react";
import { mdLabel } from "@core";
import { Chip, EmptyState, LoadError, Skeleton, Tabs } from "@ui";
import { useStudentIndex } from "@entities/student";
import { useAnswers, useExams, type Exam } from "./api";
import { Result } from "./Result";
import { ScoreGrid, type Pupil } from "./ScoreGrid";

/** 반의 평가를 골라 과목별로 입력하고 결과를 본다 */
export function ScoreBoard({ classId, students, focus }: { classId: string; students: Pupil[]; focus?: number }) {
  const q = useExams(classId);
  const [id, setId] = useState(focus);
  if (q.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (!q.data) return <LoadError onRetry={() => void q.refetch()} />;
  const exam = q.data.find((e) => e.id === id) ?? q.data[q.data.length - 1];
  if (!exam) return <div className="p-6"><EmptyState title="평가 없음" /></div>;
  return (
    <div className="pb-10">
      <div className="flex flex-wrap gap-1.5 px-4 py-3 sm:px-6">
        {q.data.map((e) => <Chip key={e.id} selected={e.id === exam.id} onClick={() => setId(e.id)}>{e.title} <span className="tabular">{mdLabel(e.date)}</span></Chip>)}
      </div>
      <Sheet key={exam.id} exam={exam} students={students} />
    </div>
  );
}

function Sheet({ exam, students }: { exam: Exam; students: Pupil[] }) {
  const answers = useAnswers(exam);
  const index = useStudentIndex().data;
  const [tab, setTab] = useState(String(exam.papers[0].id));
  if (answers.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (!answers.data) return <LoadError onRetry={() => void answers.refetch()} />;
  const moved = answers.students.filter((id) => !students.some((s) => s.id === id)).flatMap((id) => index?.find((s) => s.id === id) ?? []);
  const pupils = [...students, ...moved];
  const paper = exam.papers.find((p) => String(p.id) === tab);
  if (!pupils.length) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  return (
    <>
      <Tabs items={[...exam.papers.map((p) => ({ value: String(p.id), label: p.subject })), { value: "result", label: "결과" }]} value={tab} onChange={setTab} className="px-4 sm:px-6" />
      {paper ? <ScoreGrid key={paper.id} paper={paper} pupils={pupils} answers={answers} /> : <Result exam={exam} pupils={pupils} answers={answers} />}
    </>
  );
}
