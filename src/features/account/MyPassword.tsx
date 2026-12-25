"use client";
import { Check, KeyRound } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Field, Input, SidePanel } from "@/components/ui";
import { WRONG, changeMyPassword, pwProblem } from "./api";

/** 위쪽 막대의 열쇠: 본인 비밀번호 바꾸기 */
export function MyPasswordButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="비밀번호 바꾸기"
        className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-md text-foreground-lighter transition-colors hover:bg-surface-300 hover:text-foreground">
        <KeyRound size={15} strokeWidth={1.5} />
      </button>
      {open && <MyPasswordPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function MyPasswordPanel({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ old: "", next: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const sending = useRef(false);
  const mismatch = f.again !== "" && f.again !== f.next;
  const problem = f.next !== "" ? pwProblem(f.next) : null;
  const ready = f.old !== "" && f.next !== "" && !problem && f.next === f.again && !busy && !done;

  const save = async () => {
    if (sending.current || !ready) return;
    sending.current = true; setBusy(true); setErr(null);
    try {
      const e = await changeMyPassword(f.old, f.next);
      if (e) return setErr(e);
      setDone(true);
      setTimeout(onClose, 900);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      sending.current = false; setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setErr(null); };

  return (
    <SidePanel open onClose={onClose} title="비밀번호 바꾸기"
      footer={<>
        {err && err !== WRONG && <span role="alert" className="mr-auto self-center text-xs text-destructive-600">{err}</span>}
        <Button onClick={onClose}>닫기</Button>
        <Button variant="primary" onClick={save} disabled={!ready} loading={busy}>
          {done ? <><Check />저장됨</> : "저장"}
        </Button>
      </>}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="지금 비밀번호" error={err === WRONG ? err : undefined}>
          <Input type="password" autoComplete="current-password" value={f.old} onChange={set("old")} disabled={busy || done} autoFocus />
        </Field>
        <Field label="새 비밀번호" error={problem ?? undefined}>
          <Input type="password" autoComplete="new-password" value={f.next} onChange={set("next")} disabled={busy || done} invalid={!!problem} />
        </Field>
        <Field label="새 비밀번호 확인" error={mismatch ? "다름" : undefined}>
          <Input type="password" autoComplete="new-password" value={f.again} onChange={set("again")} disabled={busy || done} invalid={mismatch} />
        </Field>
        <button type="submit" hidden />
      </form>
    </SidePanel>
  );
}
