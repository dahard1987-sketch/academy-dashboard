"use client";
import { Check, Copy, Dices } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input } from "@ui";
import { pwProblem, tempPassword } from "./api";

/** 임시 비밀번호 칸: 새로 만들기, 저장된 값만 아이디와 함께 복사 */
export function PwField({ label, loginId, pw, saved, busy, onChange }: {
  label: string; loginId: string; pw: string; saved: string | null; busy: boolean; onChange: (v: string) => void;
}) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const problem = pwProblem(pw);
  const copy = async () => {
    if (!saved) return;
    const ok = await navigator.clipboard?.writeText(`${loginId} / ${saved}`).then(() => true, () => false);
    setCopied(!!ok);
    setTimeout(() => setCopied(null), 1200);
  };
  return (
    <Field label={label} error={problem ?? (copied === false ? "복사 못 함" : undefined)}>
      <span className="flex gap-2">
        <Input value={pw} onChange={(e) => onChange(e.target.value)} invalid={!!problem} disabled={busy}
          autoComplete="off" spellCheck={false} className="tabular font-mono" />
        <Button type="button" size="small" onClick={() => onChange(tempPassword())} disabled={busy} aria-label="새로 만들기"><Dices /></Button>
        <Button type="button" size="small" onClick={copy} disabled={saved !== pw} aria-label="복사">{copied ? <Check /> : <Copy />}</Button>
      </span>
    </Field>
  );
}
