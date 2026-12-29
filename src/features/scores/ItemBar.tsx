import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Eraser } from "lucide-react";
import { Input, SaveFailed } from "@ui";
import { circled, type Answer, type ExamItem, type Mark } from "./grade";

const MARKS: { mark: Mark; label: string; name: string; on: string }[] = [
  { mark: "right", label: "O", name: "맞음", on: "border-success bg-success-200 text-success-600" },
  { mark: "partial", label: "△", name: "부분", on: "border-warning bg-warning-200 text-warning-600" },
  { mark: "wrong", label: "X", name: "틀림", on: "border-destructive bg-destructive-200 text-destructive-600" },
];
const BTN = "inline-flex size-9 shrink-0 items-center justify-center rounded-md border text-base font-semibold transition-colors";
const OFF = "border-control bg-control text-foreground-light hover:border-stronger";

/** 고른 칸 하나: 정답과 버튼. 서술형은 학생이 쓴 답과 부분 점수까지 */
export function ItemBar({ item, name, a, error, onSave, onPick }: {
  item: ExamItem; name: string; a?: Answer; error?: string;
  onSave: (a?: Answer | null) => void;
  /** 버튼으로 답을 넣었다(다음 칸으로) */
  onPick: (a: Answer) => void;
}) {
  const written = item.kind === "written";
  return (
    <div className="flex min-h-[7rem] flex-wrap content-start items-center gap-x-4 gap-y-2 border-b bg-surface-75 px-4 py-3 sm:min-h-[6.5rem] sm:px-6">
      <span className="w-32 shrink-0 truncate text-sm text-foreground">{name} <b className="tabular font-semibold">{item.no}</b></span>
      <span className="min-w-0 flex-1 basis-60 text-sm text-foreground-light">{written ? item.answer : circled(item.answer)}</span>
      <div className="flex w-full items-center gap-1.5">
        {written ? MARKS.map((m) => (
          <button key={m.mark} type="button" aria-label={m.name} aria-pressed={a?.mark === m.mark} onClick={() => onPick({ response: a?.response ?? null, mark: m.mark, points: null })} className={clsx(BTN, a?.mark === m.mark ? m.on : OFF)}>{m.label}</button>
        )) : ["1", "2", "3", "4", "5"].map((n) => (
          <button key={n} type="button" aria-pressed={a?.response === n} onClick={() => onPick({ response: n, mark: null, points: null })} className={clsx(BTN, a?.response === n ? "border-brand bg-surface-300 text-brand-600" : OFF)}>{circled(n)}</button>
        ))}
        {!written && <button type="button" aria-label="무응답" aria-pressed={!!a && a.response === null} onClick={() => onPick({ response: null, mark: null, points: null })} className={clsx(BTN, a && a.response === null ? "border-brand bg-surface-300 text-brand-600" : OFF)}>-</button>}
        <button type="button" aria-label="지우기" disabled={!a} onClick={() => onSave(null)} className={clsx(BTN, OFF, "disabled:opacity-30")}><Eraser size={16} /></button>
        {written && <>
          <Typed label="부분 점수" value={a?.points?.toString() ?? ""} number disabled={a?.mark !== "partial"} className="w-16 text-right"
            onSave={(v) => { const n = Number(v); if (a && (!v || (n > 0 && n < item.points))) onSave({ ...a, points: v ? n : null }); else return false; }} />
          <Typed label="학생 답" value={a?.response ?? ""} className="w-full max-w-md" onSave={(v) => onSave({ mark: a?.mark ?? null, points: a?.points ?? null, response: v || null })} />
        </>}
        {error && <SaveFailed error={error} onRetry={() => onSave()} label={`${name} ${item.no}번`} />}
      </div>
    </div>
  );
}

/** 칸을 벗어나거나 Enter면 저장. onSave가 false면 받지 않고 되돌린다 */
function Typed({ label, value, number, disabled, className, onSave }: { label: string; value: string; number?: boolean; disabled?: boolean; className: string; onSave: (v: string) => void | false }) {
  const [v, setV] = useState(value);
  const last = useRef(value);
  useEffect(() => { if (last.current !== value) { last.current = value; setV(value); } }, [value]);
  const done = () => { const x = v.trim(); if (x === value) return; if (onSave(x) === false) setV(value); };
  return <Input aria-label={label} type={number ? "number" : "text"} step={number ? 0.5 : undefined} min={number ? 0.5 : undefined} inputMode={number ? "decimal" : undefined} value={v} disabled={disabled} maxLength={500}
    onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} className={className} />;
}
