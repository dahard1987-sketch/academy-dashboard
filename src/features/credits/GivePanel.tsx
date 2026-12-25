"use client";
import { useRef, useState } from "react";
import clsx from "clsx";
import { BookOpen, BookX, Clock, EyeOff, Gift, Hand, Heart, Plus, RotateCw, Sparkles, Star, ThumbsUp, VolumeX } from "lucide-react";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge, Button, Field, Input, SidePanel, Tabs } from "@/components/ui";
import type { CreditReason } from "@/lib/data";
import { SAME_REASON, type Grant, type GrantResult, type useReasons } from "./api";

const ICONS: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  book: BookOpen, "book-x": BookX, hand: Hand, heart: Heart, star: Star, "volume-x": VolumeX, clock: Clock, sparkles: Sparkles, thumbs: ThumbsUp,
};
const int = (v: string) => (Number.isInteger(Number(v)) ? Math.abs(Number(v)) : 0);

/** 크레딧 주기와 쓰기. 실패하면 닫지 않고 같은 지급을 다시 시도할 수 있게 남긴다 */
export function GivePanel({ ids, title, reasons, give, onGiven, onClose }: {
  ids: string[]; title: string; reasons: ReturnType<typeof useReasons>;
  give: (g: Grant) => Promise<GrantResult>; onGiven: (ids: string[], points: number) => void; onClose: (failed?: Grant) => void;
}) {
  const [tab, setTab] = useState<"plus" | "minus" | "use">("plus");
  const [use, setUse] = useState({ points: "", note: "" });
  const [adding, setAdding] = useState({ name: "", points: "" });
  const [addErr, setAddErr] = useState<string>();
  const [hideErr, setHideErr] = useState<Record<number, string>>({});
  const [failed, setFailed] = useState<{ g: Grant; error: string; stop?: boolean }>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false); // 화면이 다시 그려지기 전의 연타까지 막는다
  const once = async (f: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    await f();
    lock.current = false; setBusy(false);
  };

  const send = (g: Grant) => once(async () => {
    const r = await give(g);
    if (r.ok) onGiven(g.ids, g.points);
    else setFailed({ g: { ...g, unsure: g.unsure || r.unsure }, error: r.error, stop: r.stop });
  });
  const start = (points: number, reason_id: number | null, note: string) => void send({ ids: [...new Set(ids)], points, reason_id, note, created_at: new Date().toISOString() });
  const list = (reasons.data ?? []).filter((r) => !r.hidden && (tab === "plus" ? r.points > 0 : r.points < 0));
  const name = adding.name.trim(), point = int(adding.points);
  const add = () => once(async () => {
    const e = await reasons.add(name, tab === "minus" ? -point : point);
    setAddErr(e); if (!e) setAdding({ name: "", points: "" });
  });
  const hide = async (r: CreditReason) => {
    const e = await reasons.hide(r.id);
    setHideErr(({ [r.id]: _, ...x }) => (e ? { ...x, [r.id]: e } : x));
  };
  const off = busy || !!failed;
  const close = () => { if (!lock.current) onClose(failed?.g); }; // 보내는 중에 닫으면 실패를 알릴 곳이 없다

  return (
    <SidePanel open onClose={close} title={title}>
      {failed && (
        <div role="alert" title={failed.error} className="mb-4 flex items-center gap-2 rounded-md bg-destructive-200 px-3 py-2 text-sm text-destructive-600">
          <span className="min-w-0 flex-1 truncate">{failed.stop ? failed.error : "저장 안 됨"}: {failed.g.note} {failed.g.points > 0 ? "+" : ""}{failed.g.points}</span>
          {!failed.stop && <Button onClick={() => void send(failed.g)} loading={busy}><RotateCw />다시 시도</Button>}
          <Button onClick={close} disabled={busy}>닫기</Button>
        </div>
      )}
      <Tabs value={tab} onChange={setTab} items={[{ value: "plus", label: "칭찬" }, { value: "minus", label: "개선 필요" }, { value: "use", label: "사용" }]} />
      {tab === "use" ? (
        <div className="mt-4 space-y-4">
          <Field label="사용할 포인트"><Input type="number" min={1} value={use.points} onChange={(e) => setUse({ ...use, points: e.target.value })} /></Field>
          <Field label="사용처"><Input value={use.note} placeholder="예: 간식 교환" onChange={(e) => setUse({ ...use, note: e.target.value })} /></Field>
          <Button variant="primary" block loading={busy} disabled={off || !int(use.points)} onClick={() => start(-int(use.points), null, `사용: ${use.note.trim() || "포인트 사용"}`)}><Gift />차감</Button>
          <Badge>잔액은 모든 내역의 합계</Badge>
        </div>
      ) : reasons.isPending ? <div className="mt-4"><Skeleton rows={4} /></div> : !reasons.data ? <LoadError onRetry={() => void reasons.refetch()} /> : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {list.map((r) => {
              const I = ICONS[r.icon ?? ""] ?? Sparkles;
              return (
                <div key={r.id} className="group relative">
                  <button disabled={off} onClick={() => start(r.points, r.id, r.name)}
                    className={clsx("flex w-full flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition-transform active:scale-95 disabled:opacity-50",
                      r.points > 0 ? "bg-success-200 hover:border-success-500" : "bg-destructive-200 hover:border-destructive-500")}>
                    <span className={clsx("flex h-10 w-10 items-center justify-center rounded-full", r.points > 0 ? "bg-success/20 text-success-600" : "bg-destructive/15 text-destructive-600")}><I size={20} strokeWidth={1.75} /></span>
                    <span className="text-center text-xs text-foreground">{r.name}{/* link-ok */}</span>
                    <span className={clsx("tabular text-xs", r.points > 0 ? "text-success-600" : "text-destructive-600")}>{r.points > 0 ? "+" : ""}{r.points}</span>
                    {hideErr[r.id] && <span role="alert" title={hideErr[r.id]} className="text-[11px] text-destructive-600">숨기지 못함</span>}
                  </button>
                  {r.class_id && (
                    <button onClick={() => void hide(r)} aria-label={`${r.name} 숨기기`} className="absolute right-1 top-1 rounded p-0.5 text-foreground-lighter opacity-0 hover:bg-surface-300 focus:opacity-100 group-hover:opacity-100"><EyeOff size={12} /></button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-2 rounded-md border border-dashed p-3">
            <Field label="이 반 사유 추가"><Input value={adding.name} placeholder="사유" onChange={(e) => setAdding({ ...adding, name: e.target.value })} className="h-[26px] text-xs" /></Field>
            <Input type="number" aria-label="점수" value={adding.points} placeholder="점수" onChange={(e) => setAdding({ ...adding, points: e.target.value })} className="h-[26px] w-16 text-xs" />
            <Button onClick={() => void add()} disabled={busy || !name || !point}><Plus />추가</Button>
            {addErr && <p role="alert" title={addErr} className="w-full text-xs text-destructive-600">{addErr === SAME_REASON ? addErr : "추가 안 됨"}</p>}
          </div>
        </>
      )}
    </SidePanel>
  );
}
