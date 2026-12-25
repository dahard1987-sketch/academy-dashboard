"use client";
import { useEffect, useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { mdLabel, to, today } from "@core";
import { Button, Field, Input, SidePanel, buttonClass } from "@/components/ui";
import { passScore, type WordTest } from "@/lib/data";
import { DaysPicker } from "@features/vocab";
import type { useWords } from "./api";

/** 시험 추가·수정 (날짜·범위·만점·통과 기준) */
export function TestPanel({ test, onClose, w, classId }: { test?: WordTest | "new"; onClose: () => void; w: ReturnType<typeof useWords>; classId: string }) {
  const isNew = test === "new";
  const [f, setF] = useState({ date: today(), range: "", max: "", pass: "" });
  const [err, setErr] = useState<string>();
  useEffect(() => {
    setErr(undefined);
    if (test && test !== "new") setF({ date: test.date, range: test.range ?? "", max: test.max_score?.toString() ?? "", pass: test.pass_score?.toString() ?? "" });
    else setF({ date: today(), range: "", max: "", pass: "" });
  }, [test]);
  const num = (v: string) => (v === "" ? null : Number(v));
  const auto = passScore({ max_score: num(f.max), pass_score: null });

  const save = async () => {
    const e = isNew ? await w.addTest(f.date, f.range, num(f.max))
      : await w.saveTest((test as WordTest).id, { date: f.date, range: f.range || null, max_score: num(f.max), pass_score: num(f.pass) });
    if (e) setErr(e); else onClose();
  };
  const remove = async () => {
    const t = test as WordTest;
    const n = (w.data?.results ?? []).filter((r) => r.test_id === t.id && (r.score != null || r.override)).length;
    if (!confirm(`${mdLabel(t.date)} 단어시험 삭제${n ? `\n입력한 결과 ${n}명도 함께 삭제됩니다` : ""}`)) return;
    const e = await w.removeTest(t.id);
    if (e) setErr(e); else onClose();
  };
  return (
    <SidePanel open={!!test} onClose={onClose} title={isNew ? "단어시험 추가" : "단어시험"}
      footer={<>
        {!isNew && test && <Button variant="danger" onClick={remove} className="mr-auto"><Trash2 />삭제</Button>}
        <Button onClick={onClose}>취소</Button><Button variant="primary" onClick={save} disabled={!f.date}>저장</Button>
      </>}>
      <div className="space-y-4">
        <Field label="날짜"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="범위"><Input value={f.range} onChange={(e) => setF({ ...f, range: e.target.value })} /></Field>
        <Field label="만점"><Input type="number" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} /></Field>
        {!isNew && <Field label="통과 기준"><Input type="number" value={f.pass} placeholder={auto != null ? String(auto) : ""} onChange={(e) => setF({ ...f, pass: e.target.value })} /></Field>}
        {!isNew && test && <Field label="학습 Day"><DaysPicker classId={classId} test={test.id} /></Field>}
        {!isNew && test && <Link href={to.wordSheet(test.id)} className={buttonClass("default", "small")}><FileText />시험지</Link>}
        {err && <p className="text-sm text-destructive-600">{err}</p>}
      </div>
    </SidePanel>
  );
}
