"use client";
import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Field, Input, SidePanel } from "@ui";
import { pwProblem, resetPassword, tempPassword, type Account } from "./api";
import { PwField } from "./PwField";

/** 원장: 한 계정의 비밀번호를 새로 정한다. 저장된 값만 복사할 수 있다 */
export function ResetPanel({ account, onClose }: { account: Account; onClose: () => void }) {
  const [pw, setPw] = useState(tempPassword);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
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
        <PwField label="새 비밀번호" loginId={account.login_id} pw={pw} saved={saved} busy={busy} onChange={edit} />
        <button type="submit" hidden />
      </form>
    </SidePanel>
  );
}
