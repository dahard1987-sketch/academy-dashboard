"use client";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { Badge, Button, Field, Input, Select, SidePanel } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { RETEST_LABEL, WordResult, WordTest, mdLabel, passScore, today, useQuery } from "@/lib/data";
import type { TabProps } from "./types";

export function WordsTab({ cls, students }: TabProps) {
  const tests = useQuery<WordTest[]>(() => supabase.from("word_tests").select("*").eq("class_id", cls.id).order("date").returns<WordTest[]>(), [cls.id]);
  const t = today();
  const [sel, setSel] = useState<number>();
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (!tests.data?.length) return;
    const past = tests.data.filter((x) => x.date <= t);
    setSel((s) => s ?? (past[past.length - 1] ?? tests.data![0]).id);
  }, [tests.data, t]);
  const test = tests.data?.find((x) => x.id === sel);

  if (tests.loading) return <div className="p-6"><Skeleton rows={6} /></div>;
  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <aside className="border-b lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between border-b px-4 py-2">
          <span className="text-xs text-foreground-lighter">시험 {tests.data?.length ?? 0}개</span>
          <Button onClick={() => setAdding(true)}><Plus />추가</Button>
        </div>
        <ul className="max-h-56 overflow-y-auto lg:max-h-none">
          {(tests.data ?? []).map((x) => (
            <li key={x.id}>
              <button onClick={() => setSel(x.id)} className={clsx("block w-full px-4 py-2 text-left", x.id === sel ? "bg-surface-300" : "hover:bg-surface-200")}>
                <span className={clsx("tabular text-sm", x.date === t ? "text-brand-600" : "text-foreground")}>{mdLabel(x.date)}</span>
                <span className="block truncate text-xs text-foreground-lighter">{x.range ?? "-"}</span>
              </button>
            </li>
          ))}
          {(tests.data ?? []).length === 0 && <li className="px-4 py-6 text-center text-sm text-foreground-lighter">시험 없음</li>}
        </ul>
      </aside>
      <div className="min-w-0 flex-1">
        {test ? <TestDetail key={test.id} test={test} students={students} onChange={tests.reload} /> : null}
      </div>
      <AddTest open={adding} classId={cls.id} onClose={(id) => { setAdding(false); if (id) { setSel(id); tests.reload(); } }} />
    </div>
  );
}

function TestDetail({ test, students, onChange }: { test: WordTest; students: TabProps["students"]; onChange: () => void }) {
  const res = useQuery<WordResult[]>(() => supabase.from("word_test_results").select("*").eq("test_id", test.id).returns<WordResult[]>(), [test.id]);
  const [max, setMax] = useState(test.max_score?.toString() ?? "");
  const [pass, setPass] = useState(test.pass_score?.toString() ?? "");
  const eff = passScore({ max_score: max === "" ? null : Number(max), pass_score: pass === "" ? null : Number(pass) });
  const saveMeta = async () => {
    await supabase.from("word_tests").update({ max_score: max === "" ? null : Number(max), pass_score: pass === "" ? null : Number(pass) }).eq("id", test.id);
    onChange();
  };
  const upsert = async (sid: string, patch: Partial<WordResult>) => {
    const cur = (res.data ?? []).find((r) => r.student_id === sid) ?? { test_id: test.id, student_id: sid, score: null, retest_result: null, retest_score: null };
    const next = { ...cur, ...patch };
    res.setData((d) => [...(d ?? []).filter((r) => r.student_id !== sid), next]);
    await supabase.from("word_test_results").upsert({ test_id: test.id, student_id: sid, ...patch, updated_at: new Date().toISOString() });
  };
  const stats = useMemo(() => {
    const scored = (res.data ?? []).filter((r) => r.score != null);
    const failed = eff == null ? [] : scored.filter((r) => (r.score as number) < eff);
    return { scored: scored.length, failed: failed.length };
  }, [res.data, eff]);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-4 border-b px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="tabular text-sm text-foreground">{mdLabel(test.date)}</p>
          <p className="truncate text-xs text-foreground-lighter">{test.range}</p>
        </div>
        <Field label="만점"><Input type="number" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} onBlur={saveMeta} className="h-[26px] w-20 text-right text-xs" /></Field>
        <Field label="통과 기준"><Input type="number" inputMode="decimal" value={pass} placeholder={eff != null ? String(eff) : "자동"} onChange={(e) => setPass(e.target.value)} onBlur={saveMeta} className="h-[26px] w-20 text-right text-xs" /></Field>
        <span className="tabular pb-1 text-xs text-foreground-lighter">입력 {stats.scored}/{students.length} · 재시험 {stats.failed}</span>
      </div>
      {res.loading ? <div className="p-6"><Skeleton /></div> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-foreground-lighter">
            <th className="h-9 border-b px-4 font-normal sm:px-6">학생</th><th className="h-9 border-b px-2 font-normal">점수</th>
            <th className="h-9 border-b px-2 font-normal">결과</th><th className="h-9 border-b px-4 font-normal sm:px-6">재시험</th></tr></thead>
          <tbody>
            {students.map((s) => {
              const r = (res.data ?? []).find((x) => x.student_id === s.id);
              const failed = r?.score != null && eff != null && r.score < eff;
              return (
                <tr key={s.id} className="hover:bg-surface-75">
                  <td className="border-b px-4 py-2 text-foreground sm:px-6">{s.name_ko}</td>
                  <td className="border-b px-2 py-1.5">
                    <Input aria-label={`${s.name_ko} 점수`} type="number" inputMode="decimal" key={`${s.id}-${r?.score}`} defaultValue={r?.score ?? ""}
                      onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== (r?.score ?? null)) upsert(s.id, { score: v, ...(v != null && eff != null && v >= eff ? { retest_result: null, retest_score: null } : {}) }); }}
                      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="h-[26px] w-20 text-right text-xs" />
                  </td>
                  <td className="border-b px-2 py-2">{r?.score == null ? <span className="text-xs text-foreground-muted">-</span> : failed ? <Badge tone="warning">재시험 대상</Badge> : <Badge tone="success">통과</Badge>}</td>
                  <td className="border-b px-4 py-1.5 sm:px-6">
                    {failed && (
                      <span className="flex items-center gap-2">
                        <Select aria-label={`${s.name_ko} 재시험 결과`} value={r?.retest_result ?? ""} onChange={(e) => upsert(s.id, { retest_result: (e.target.value || null) as WordResult["retest_result"], retest_score: e.target.value === "pass" ? r?.retest_score ?? null : null })} className="h-[26px] w-28 text-xs">
                          <option value="">미정</option>
                          {(Object.keys(RETEST_LABEL) as (keyof typeof RETEST_LABEL)[]).map((k) => <option key={k} value={k}>{RETEST_LABEL[k]}</option>)}
                        </Select>
                        {r?.retest_result === "pass" && (
                          <Input aria-label={`${s.name_ko} 재시험 점수`} type="number" inputMode="decimal" placeholder="점수" key={`${s.id}-rt-${r?.retest_score}`} defaultValue={r?.retest_score ?? ""}
                            onBlur={(e) => upsert(s.id, { retest_score: e.target.value === "" ? null : Number(e.target.value) })} className="h-[26px] w-20 text-right text-xs" />
                        )}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function AddTest({ open, classId, onClose }: { open: boolean; classId: string; onClose: (id?: number) => void }) {
  const [f, setF] = useState({ date: today(), range: "", max: "" });
  const [err, setErr] = useState<string>();
  const save = async () => {
    const { data, error } = await supabase.from("word_tests").insert({ class_id: classId, date: f.date, range: f.range || null, max_score: f.max ? Number(f.max) : null }).select("id").single();
    if (error) { setErr(error.code === "23505" ? "그 날짜에 이미 시험이 있습니다" : error.message); return; }
    setF({ date: today(), range: "", max: "" }); onClose(data.id);
  };
  return (
    <SidePanel open={open} onClose={() => onClose()} title="단어시험 추가"
      footer={<><Button onClick={() => onClose()}>취소</Button><Button variant="primary" onClick={save} disabled={!f.date}>저장</Button></>}>
      <div className="space-y-4">
        <Field label="날짜"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="범위"><Input value={f.range} onChange={(e) => setF({ ...f, range: e.target.value })} /></Field>
        <Field label="만점"><Input type="number" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} /></Field>
        {err && <p className="text-sm text-destructive-600">{err}</p>}
      </div>
    </SidePanel>
  );
}
