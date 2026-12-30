"use client";
import { useState } from "react";
import { Check, RotateCcw, Send, X } from "lucide-react";
import { changed, type Profile } from "@core";
import { LoadError, Skeleton, Admonition, Button } from "@ui";
import { submitAttempt, useAssignment } from "@features/learning";
import { minutesLabel, NO_PACE, perCard, usePace } from "@features/study";
import { FocusButton } from "@apps/shell";
import { NextUp } from "@features/todo";
import { metaOf, useActivity } from "./registry";
import { drawItems, queueOf, Runner, Steps } from "./Runner";
import type { AnyActivity, Config, Result } from "./types";

/** items: 처음 낼 때 뽑은 문항. 푸는 사이에 문항이 고쳐져도 풀던 것은 그대로 이어진다 */
type Saved = { id: string; items: { id: string }[]; answers: string[]; ms?: number; result?: Result };
const fresh = (A: AnyActivity, config: Config): Saved => ({ id: crypto.randomUUID(), items: drawItems(A, config, Math.floor(Math.random() * 2 ** 31)), answers: [] });
// 같은 브라우저를 여러 학생이 쓸 수 있어 로그인 사용자와 과제로 나눈다. 제출이 끝날 때까지 결과를 지우지 않는다
const load = (k: string): Saved | null => { try { const s = JSON.parse(localStorage.getItem(k) ?? "") as Saved; return s.items?.length ? s : null; } catch { return null; } };
const keep = (k: string, s: Saved) => { try { localStorage.setItem(k, JSON.stringify(s)); } catch { /* 저장 못 해도 풀이는 계속 */ } };

/** 학생이 과제를 푼다. 끝나면 제출하고, 실패하면 같은 제출 id로 다시 보낸다 */
export function Solve({ assignmentId, me }: { assignmentId: number; me: Profile }) {
  const q = useAssignment(assignmentId);
  const act = useActivity(q.data?.activity ?? "");
  if (q.isPending || (q.data && act.isPending)) return <Skeleton rows={4} />;
  if (q.error || act.error) return <LoadError onRetry={() => void (q.error ? q.refetch() : act.refetch())} />;
  const a = q.data;
  const A = act.data;
  if (!a || !A) return <Admonition type="warning" title="과제 없음" />;
  return <Attempt key={a.id} A={A} config={a.config as Config} store={`learn:${me.user_id}:${a.id}`} assignment={a.id} student={me.student_id ?? ""} />;
}

function Attempt({ A, config, store, assignment, student }: { A: AnyActivity; config: Config; store: string; assignment: number; student: string }) {
  const [s, setS] = useState<Saved>(() => load(store) ?? fresh(A, config));
  const [sent, setSent] = useState<{ passed: boolean } | null>(null);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { items } = s;
  const pace = usePace(student).data ?? NO_PACE;
  const save = (n: Saved) => { keep(store, n); setS(n); };

  const send = async (r: Result) => {
    setBusy(true); setErr(undefined);
    try {
      const row = await submitAttempt(s.id, assignment, r.score, r.maxScore, r.payload);
      try { localStorage.removeItem(store); } catch { /* 지우지 못해도 제출은 됐다 */ }
      setSent({ passed: row.passed });
      void changed.records();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  };
  const again = () => { save(fresh(A, config)); setSent(null); };

  if (s.result) return (
    <ResultCard r={s.result} items={items} passed={sent?.passed}>
      {err && <Admonition type="destructive" title={err} />}
      {!sent ? <Button variant="primary" size="medium" loading={busy} onClick={() => void send(s.result!)} aria-label="제출"><Send size={16} /></Button>
        : <>
            {!sent.passed && <button type="button" onClick={again} autoFocus className="inline-flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white transition hover:bg-brand-hover active:scale-[0.98]"><RotateCcw size={18} />다시 풀기</button>}
            <NextUp student={student} current={`grammar:${assignment}`} quiet={!sent.passed} />
          </>}
    </ResultCard>
  );
  return <Runner activity={A} items={items} answers={s.answers} spent={s.ms ?? 0} onSpend={(ms) => save({ ...s, ms })} onAnswer={(answers) => save({ ...s, answers })}
    left={minutesLabel((queueOf(A, items, s.answers).length - s.answers.length) * perCard(`grammar:${A.key}`, pace, { ms: s.ms ?? 0, cards: s.ms ? s.answers.length : 0 }))}
    onFinish={(r) => { save({ ...s, result: r }); void send(r); }} />;
}

/** 미리보기(직원): 기록하지 않는다 */
export function Preview({ activity, config }: { activity: string; config?: Partial<Config> }) {
  const q = useActivity(activity);
  if (!activity) return <Admonition type="warning" title="활동 없음" />;
  if (q.isPending) return <Skeleton rows={4} />;
  if (q.error) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <Admonition type="warning" title="활동 없음" />;
  return <PreviewRun A={q.data} config={{ ...(metaOf(activity) ?? q.data).defaults, ...config }} />;
}

function PreviewRun({ A, config }: { A: AnyActivity; config: Config }) {
  const [s, setS] = useState(() => fresh(A, config));
  const { items } = s;
  if (s.result) return <ResultCard r={s.result} items={items} passed={s.result.score >= config.passCorrect}><Button size="medium" onClick={() => setS(fresh(A, config))} aria-label="다시 풀기"><RotateCcw size={16} /></Button></ResultCard>;
  return <Runner key={s.id} activity={A} items={items} answers={s.answers} spent={s.ms ?? 0} onSpend={(ms) => setS({ ...s, ms })} onAnswer={(answers) => setS({ ...s, answers })} onFinish={(r) => setS({ ...s, result: r })} />;
}

function ResultCard({ r, items, passed, children }: { r: Result; items: { id: string }[]; passed?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-5xl">
    <FocusButton className="absolute -right-2 top-1.5" />
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-md flex-col items-center justify-center gap-6">
      {passed !== undefined && (
        <span className={passed ? "inline-flex size-16 items-center justify-center rounded-full bg-success text-white" : "inline-flex size-16 items-center justify-center rounded-full bg-warning text-white"}>
          {passed ? <Check size={34} strokeWidth={3} /> : <X size={34} strokeWidth={3} />}
        </span>
      )}
      <p className="tabular text-6xl font-semibold tracking-tight text-foreground">{r.score}<span className="text-3xl text-foreground-lighter">/{r.maxScore}</span></p>
      <div className="w-full"><Steps marks={items.map((x) => !r.payload.wrong.includes(x.id))} /></div>
      <div className="flex w-full flex-col items-center gap-3">{children}</div>
    </div>
    </div>
  );
}
