"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Send } from "lucide-react";
import { changed, today, type Profile } from "@core";
import { Admonition, Button, LoadError, Skeleton } from "@ui";
import { submitAttempt, type Assignment } from "@features/learning";
import { Disc, hueOf, sameWord, saveListeningDraft, shapeOf, tokensOf, useListeningDraft, useListeningSet, useListeningShelf, type Draft, type ListeningSet } from "@features/listening";
import { NextUp } from "@features/todo";
import { Player, type Result, type Vals } from "./Player";

/** id는 제출마다 새로. 실패해서 다시 보낼 때만 같은 것 */
type Saved = { id: string; vals: Vals; ms: number; result?: Result };
const fresh = (vals: Vals = {}): Saved => ({ id: crypto.randomUUID(), vals, ms: 0 });
// 같은 브라우저를 여러 학생이 쓸 수 있어 로그인 사용자와 과제로 나눈다
const load = (k: string): Saved => { try { return (JSON.parse(localStorage.getItem(k) ?? "null") as Saved | null) ?? fresh(); } catch { return fresh(); } };
const keep = (k: string, s: Saved) => { try { localStorage.setItem(k, JSON.stringify(s)); } catch { /* 저장 못 해도 풀이는 계속 */ } };

/** 학생이 받아쓰기 과제를 푼다. 통과하지 못하면 맞힌 칸은 두고 이어서 채운다 */
export function Solve({ a, me }: { a: Assignment; me: Profile }) {
  const q = useListeningSet(a.activity, a.content_version);
  const open = a.opens_on <= today() && today() <= a.due_on;
  const d = useListeningDraft(a.id, me.student_id ?? "", !!me.student_id);
  if (q.isPending || d.isPending) return <Skeleton rows={4} />;
  if (q.error || d.error) return <LoadError onRetry={() => { if (q.error) void q.refetch(); if (d.error) void d.refetch(); }} />;
  if (!q.data) return <Admonition type="warning" title="과제 없음" />;
  if (!open) return <Review set={q.data} a={a} draft={d.data ?? null} />;
  return <Attempt set={q.data} a={a} draft={d.data ?? null} store={`listen:${me.user_id}:${a.id}`} student={me.student_id ?? ""} />;
}

const passOf = (a: Assignment) => (a.config as { passCorrect?: number }).passCorrect ?? 0;
/** 마감 뒤 복습: 내지는 않지만 새로 맞힌 단어로 레코드판은 자란다 */
function Review({ set, a, draft }: { set: ListeningSet; a: Assignment; draft: Draft | null }) {
  const [s, setS] = useState<Saved>(() => fresh(draft?.words));
  const { failed } = useServerDraft(set, a.id, s, draft);
  return <Player set={set} vals={s.vals} ms={0} pass={passOf(a)} unsaved={failed} onChange={(vals) => setS((x) => ({ ...x, vals }))} />;
}

const WHY: Record<string, string> = { closed: "마감됐어", not_assigned: "과제가 취소됐어" };

function Attempt({ set, a, draft, store, student }: { set: ListeningSet; a: Assignment; draft: Draft | null; store: string; student: string }) {
  // 서버에는 맞힌 칸만 있으므로 이 기기의 답 위에 덮는다
  const [s, setS] = useState<Saved>(() => { const x = load(store); return x.result ? x : { ...x, vals: { ...x.vals, ...draft?.words }, ms: Math.max(x.ms, draft?.ms ?? 0) }; });
  const { failed: unsaved, flush } = useServerDraft(set, a.id, s, draft);
  const shelf = useListeningShelf(student), mine = shelf.data?.find((x) => x.key === set.key && x.version === set.version);
  const had = shelf.data && new Set(Object.entries(mine?.words ?? {}).filter(([, day]) => day < today()).map(([i]) => Number(i)));
  const [sent, setSent] = useState<{ passed: boolean } | null>(null);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const change = useCallback((vals: Vals, ms: number) => setS((x) => { const n = { ...x, vals, ms }; keep(store, n); return n; }), [store]);
  const send = async (id: string, r: Result) => {
    setBusy(true); setErr(undefined);
    await flush(true); // 방금 맞힌 칸까지. 못 보내도 제출은 한다
    try {
      const row = await submitAttempt(id, a.id, r.score, r.maxScore, r.payload);
      if (row.passed) { try { localStorage.removeItem(store); } catch { /* 지우지 못해도 제출은 됐다 */ } }
      else keep(store, fresh(s.vals)); // 창을 닫았다 와도 이어서
      setSent({ passed: row.passed });
      void changed.records();
    } catch (e) { { const m = e instanceof Error ? e.message : String(e); setErr(WHY[m] ?? m); } }
    setBusy(false);
  };
  const again = () => { setS(fresh(s.vals)); setSent(null); };
  if (!s.result) return <Player set={set} vals={s.vals} ms={s.ms} pass={passOf(a)} unsaved={unsaved} onChange={change}
    onFinish={(r) => { const n = { ...s, id: crypto.randomUUID(), result: r }; keep(store, n); setS(n); void send(n.id, r); }} />;
  return (
    <ResultCard r={s.result} passed={sent?.passed} set={set} vals={s.vals} had={had} today={mine?.words}>
      {err && <Admonition type="destructive" title={err} />}
      {!sent ? <Button variant="primary" size="medium" loading={busy} onClick={() => void send(s.id, s.result!)} aria-label="제출"><Send size={16} /></Button>
        : <>{!sent.passed && <Again onClick={again} />}<NextUp student={student} current={`listening:${a.id}`} quiet={!sent.passed} /></>}
    </ResultCard>
  );
}

/** 맞힌 칸을 몇 초씩 모아 서버에. 화면을 떠날 때도 보낸다. 실패하면 failed */
function useServerDraft(set: ListeningSet, id: number, s: Saved, draft: Draft | null) {
  const [failed, setFailed] = useState(false);
  const [tokens] = useState(() => tokensOf(set.script));
  const sent = useRef<Vals>(draft?.words ?? {}), now = useRef(s); now.current = s;
  const flush = useCallback(async (submitting = false) => {
    const x = now.current;
    if (x.result && !submitting) return; // 제출하는 중이거나 끝났다
    const words = Object.fromEntries(Object.entries(x.vals).filter(([i, v]) => sent.current[Number(i)] === undefined && sameWord(v, tokens[Number(i)].text)));
    if (!Object.keys(words).length) return;
    try { await saveListeningDraft(id, { words, ms: x.ms }); sent.current = { ...sent.current, ...words }; setFailed(false); } catch { setFailed(true); }
  }, [id, tokens]);
  useEffect(() => { const t = setTimeout(() => void flush(), 3000); return () => clearTimeout(t); }, [s.vals, s.result, flush]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void flush(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); void flush(); };
  }, [flush]);
  return { failed, flush };
}

/** 미리보기(직원): 기록하지 않는다. 과제에서 열면 그 과제의 버전과 통과 기준 */
export function Preview({ activity, version, pass }: { activity: string; version?: number; pass?: number }) {
  const q = useListeningSet(activity, version);
  if (q.isPending) return <Skeleton rows={4} />;
  if (q.error) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <Admonition type="warning" title="회차 없음" />;
  return <PreviewRun set={q.data} pass={pass ?? Math.ceil(q.data.blanks * PASS)} />;
}

function PreviewRun({ set, pass }: { set: ListeningSet; pass: number }) {
  const [s, setS] = useState(fresh);
  const change = useCallback((vals: Vals, ms: number) => setS((x) => ({ ...x, vals, ms })), []);
  if (s.result) return <ResultCard r={s.result} passed={s.result.score >= pass} set={set} vals={s.vals} had={NONE}><Again onClick={() => setS(fresh(s.vals))} /></ResultCard>;
  return <Player set={set} vals={s.vals} ms={s.ms} pass={pass} onChange={change} onFinish={(result) => setS({ ...s, result })} />;
}
const NONE = new Set<number>();
/** 기본 통과 기준 */
export const PASS = 0.8;

const Again = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} autoFocus className="inline-flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand font-bold text-white transition hover:bg-brand-hover active:scale-[0.98]"><RotateCcw size={18} />이어서 풀기</button>
);

/** 결과: 이 회차의 레코드판과 점수. 오늘 처음 맞힌 단어가 하나씩 새겨진다. had(어제까지 맞힌 것)를 모르면 오늘 것을 따로 말하지 않는다 */
function ResultCard({ r, passed, set, vals, had, today: got, children }: { r: Result; passed?: boolean; set: ListeningSet; vals: Vals; had?: Set<number>; today?: Record<string, string>; children: React.ReactNode }) {
  const shape = useMemo(() => shapeOf(set.script), [set]);
  const right = useMemo(() => tokensOf(set.script).filter((t) => t.group && vals[t.i] !== undefined && sameWord(vals[t.i], t.text)).map((t) => t.i), [set, vals]);
  const all = new Set([...right, ...Object.keys(got ?? {}).map(Number)]), before = had ?? all, now = new Set([...all].filter((i) => !before.has(i)));
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-md flex-col items-center justify-center gap-6 big:max-w-xl">
      <div className="relative w-[min(17rem,70vw)] big:w-96">
        <Disc shape={shape} had={before} fresh={now} hue={hueOf(set.sort)} label={set.title.match(/\d+/)?.[0] ?? ""} cut className="w-full drop-shadow-xl" />
        {passed && <span className="absolute bottom-1 right-1 inline-flex size-14 items-center justify-center rounded-full border-4 border-background bg-success text-white"><Check size={28} strokeWidth={3} /></span>}
      </div>
      <div className="flex flex-col items-center gap-2">
        <p className="tabular text-6xl big:text-7xl font-semibold tracking-tight text-foreground">{r.score}<span className="text-3xl text-foreground-lighter">/{r.maxScore}</span></p>
        {now.size > 0 && <p className="tabular text-lg font-bold text-brand-600">오늘 +{now.size}</p>}
      </div>
      <div className="flex w-full flex-col items-center gap-3">{children}</div>
    </div>
  );
}
