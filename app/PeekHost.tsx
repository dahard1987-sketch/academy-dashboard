"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { closePeek, parsePeek, useProfile } from "@core";
import { StudentPeek } from "@entities/student";
import { StudentVocab } from "@features/vocab";
import { StudentWords } from "@features/words";

/** 주소의 &peek=를 보고 어느 화면에서든 옆 패널을 띄운다 */
export function PeekHost() {
  return <Suspense fallback={null}><Host /></Suspense>;
}

function Host() {
  const p = parsePeek(useSearchParams().get("peek"));
  return p?.kind === "student" ? <Student key={p.id} id={p.id} /> : null;
}

function Student({ id }: { id: string }) {
  const me = useProfile();
  if (me?.role !== "teacher" && me?.role !== "director") return null;
  return (
    <StudentPeek id={id} onClose={closePeek}>
      <div className="overflow-hidden rounded-md border bg-surface-100"><StudentVocab id={id} staff /><StudentWords studentId={id} staff limit={4} /></div>
    </StudentPeek>
  );
}
