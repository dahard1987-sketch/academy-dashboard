"use client";
import { Check, Copy, Dices } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Field, Input, SidePanel } from "@/components/ui";
import { pwProblem, resetPassword, tempPassword, type Account } from "./api";

/** 원장: 한 계정의 비밀번호를 새로 정한다. 저장된 값만 복사할 수 있다 */
export function ResetPanel({ account, onClose }: { account: Account; onClose: () => void }) {
  const [pw, setPw] = useState(tempPassword);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const sending = useRef(false);
  const problem = pwProblem(pw);
  const done = saved === pw;

  const save = async () => {
    if (sending.current || problem || done) return;
    sending.current = true; setBusy(true); setErr(null);
    const value = pw;
    try {
      const e = await resetPassword(account.user_id, value);
      if (e) setErr(e); else setSaved(value);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      sending.current = false; setBusy(false);
    }
  };
  const copy = async () => {
    if (!saved) return;
    const ok = await navigator.clipboard?.writeText(`${account.login_id} / ${saved}`).then(() => true, () => false);
    setCopied(!!ok);
    setTimeout(() => setCopied(null), 1200);
  };
  const edit = (v: string) => { setPw(v); setErr(null); };

  return (
    <SidePanel open onClose={onClose} title={`${account.display_name} 비밀번호`}
      footer={<>
        {err && <span role="alert" className="mr-auto self-center text-xs text-destructive-600">{err}</span>}
        <Button onClick={onClose}>닫기</Button>
        <Button variant="primary" onClick={save} disabled={!!problem || busy || done} loading={busy}>
          {done ? <><Check />저장됨</> : "저장"}
        </Button>
      </>}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="아이디"><Input value={account.login_id} readOnly className="text-foreground-light" /></Field>
        <Field label="새 비밀번호" error={problem ?? (copied === false ? "복사 못 함" : undefined)}>
          <span className="flex gap-2">
            <Input value={pw} onChange={(e) => edit(e.target.value)} invalid={!!problem} disabled={busy}
              autoComplete="off" spellCheck={false} className="tabular font-mono" />
            <Button type="button" size="small" onClick={() => edit(tempPassword())} disabled={busy} aria-label="새로 만들기"><Dices /></Button>
            <Button type="button" size="small" onClick={copy} disabled={!done} aria-label="복사">{copied ? <Check /> : <Copy />}</Button>
          </span>
        </Field>
        <button type="submit" hidden />
      </form>
    </SidePanel>
  );
}
