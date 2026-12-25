"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Check, RotateCcw, Send, X } from "lucide-react";
import { homeOf, type Profile } from "@core";
import { LoadError } from "@ui";
import { submitAttempt, useAssignment } from "@features/learning";
import { Skeleton } from "@/components/common";
import { Admonition, Button, Card, buttonClass } from "@/components/ui";
import { activityOf } from "./registry";
import { Runner } from "./Runner";
import type { AnyActivity, Config, Result } from "./types";

type Saved = { id: string; seed: number; answers: string[]; result?: Result };
const fresh = (): Saved => ({ id: crypto.randomUUID(), seed: Math.floor(Math.random() * 2 ** 31), answers: [] });
// 같은 브라우저를 여러 학생이 쓸 수 있어 로그인 사용자와 과제로 나눈다. 제출이 끝날 때까지 결과를 지우지 않는다
const load = (k: string): Saved => { try { return JSON.parse(localStorage.getItem(k) ?? "") as Saved; } catch { return fresh(); } };
const keep = (k: string, s: Saved) => { try { localStorage.setItem(k, JSON.stringify(s)); } catch { /* 저장 못 해도 풀이는 계속 */ } };

/** 학생이 과제를 푼다. 끝나면 제출하고, 실패하면 같은 제출 id로 다시 보낸다 */
export function Solve({ assignmentId, me }: { assignmentId: number; me: Profile }) {
  const q = useAssignment(assignmentId);
  if (q.isPending) return <Skeleton rows={4} />;
  if (q.error) return <LoadError onRetry={() => void q.refetch()} />;
  const a = q.data;
  const A = a && activityOf(a.activity);
  if (!a || !A) return <Admonition type="warning" title="과제 없음" />;
  return <Attempt key={a.id} A={A} config={a.config as Config} store={`learn:${me.user_id}:${a.id}`} assignment={a.id} home={homeOf(me.role)} />;
}

function Attempt({ A, config, store, assignment, home }: { A: AnyActivity; config: Config; store: string; assignment: number; home: string }) {
  const qc = useQueryClient();
  const [s, setS] = useState<Saved>(() => load(store));
  const [sent, setSent] = useState<{ passed: boolean } | null>(null);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const items = useMemo(() => A.prepare(config, s.seed), [A, config, s.seed]);
  const save = (n: Saved) => { keep(store, n); setS(n); };

  const send = async (r: Result) => {
    setBusy(true); setErr(undefined);
    try {
      const row = await submitAttempt(s.id, assignment, r.score, r.maxScore, r.payload);
      try { localStorage.removeItem(store); } catch { /* 지우지 못해도 제출은 됐다 */ }
      setSent({ passed: row.passed });
      void qc.invalidateQueries({ queryKey: ["student"] });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  };
  const again = () => { const n = fresh(); save(n); setSent(null); };

  if (s.result) return (
    <ResultCard r={s.result} passed={sent?.passed}>
      {err && <Admonition type="destructive" title={err} />}
      {!sent ? <Button variant="primary" size="medium" loading={busy} onClick={() => void send(s.result!)} aria-label="제출"><Send size={16} /></Button>
        : <span className="flex gap-2">
            <Button size="medium" onClick={again} aria-label="다시 풀기"><RotateCcw size={16} /></Button>
            <Link href={home} className={buttonClass("primary", "medium")}>홈</Link>
          </span>}
    </ResultCard>
  );
  return <Runner activity={A} items={items} answers={s.answers} onAnswer={(answers) => save({ ...s, answers })}
    onFinish={(r) => { save({ ...s, result: r }); void send(r); }} />;
}

/** 미리보기(직원): 기록하지 않는다 */
export function Preview({ activity }: { activity: string }) {
  const A = activityOf(activity);
  const [s, setS] = useState(fresh);
  const items = useMemo(() => A?.prepare(A.defaults, s.seed) ?? [], [A, s.seed]);
  if (!A) return <Admonition type="warning" title="활동 없음" />;
  if (s.result) return <ResultCard r={s.result} passed={s.result.score >= A.defaults.passCorrect}><Button size="medium" onClick={() => setS(fresh())} aria-label="다시 풀기"><RotateCcw size={16} /></Button></ResultCard>;
  return <Runner key={s.id} activity={A} items={items} answers={s.answers} onAnswer={(answers) => setS({ ...s, answers })} onFinish={(r) => setS({ ...s, result: r })} />;
}

function ResultCard({ r, passed, children }: { r: Result; passed?: boolean; children: React.ReactNode }) {
  return (
    <Card className="mx-auto flex w-full max-w-md flex-col items-center gap-5 p-8">
      {passed !== undefined && (passed ? <Check size={40} className="text-success-600" /> : <X size={40} className="text-warning-600" />)}
      <p className="tabular text-4xl text-foreground">{r.score}<span className="text-xl text-foreground-lighter">/{r.maxScore}</span></p>
      {children}
    </Card>
  );
}
