"use client";
import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Field, Input, Select, SidePanel } from "@ui";
import { useBase } from "@entities/class";
import { addTeacher, idProblem, pwProblem, tempPassword, type NewTeacher } from "./api";
import { PwField } from "./PwField";

/** 원장: 선생님과 로그인 계정을 함께 만든다 */
export function TeacherAdd({ onClose }: { onClose: () => void }) {
  const base = useBase();
  const [f, setF] = useState<NewTeacher>({ id: "", name: "", kind: "KT", room_id: null, honorific: null });
  const [pw, setPw] = useState(tempPassword);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const sending = useRef(false);
  const set = (p: Partial<NewTeacher>) => { setF((x) => ({ ...x, ...p })); setErr(null); };
  const badId = f.id ? idProblem(f.id) : null;
  const ready = !!f.name.trim() && !!f.id && !badId && !pwProblem(pw);
  const locked = busy || saved !== null;

  const save = async () => {
    if (sending.current || !ready || saved) return;
    sending.current = true; setBusy(true); setErr(null);
    const e = await addTeacher(f, pw).catch((x: unknown) => (x instanceof Error ? x.message : String(x)));
    if (e) setErr(e); else setSaved(pw);
    sending.current = false; setBusy(false);
  };
  return (
    <SidePanel open onClose={onClose} title="선생님 추가"
      footer={<>
        {err && <span role="alert" className="mr-auto self-center text-xs text-destructive-600">{err}</span>}
        <Button onClick={onClose}>닫기</Button>
        <Button variant="primary" onClick={save} disabled={!ready || locked} loading={busy}>{saved ? <><Check />추가됨</> : "추가"}</Button>
      </>}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="이름"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} disabled={locked} autoFocus /></Field>
        <Field label="아이디" error={badId ?? undefined}>
          <Input value={f.id} onChange={(e) => set({ id: e.target.value.trim().toLowerCase() })} invalid={!!badId} disabled={locked} autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="구분">
          <Select value={f.kind} onChange={(e) => set({ kind: e.target.value as NewTeacher["kind"], honorific: null })} disabled={locked}>
            <option value="KT">KT</option><option value="FT">FT</option>
          </Select>
        </Field>
        {f.kind === "FT" && <Field label="호칭">
          <Select value={f.honorific ?? ""} onChange={(e) => set({ honorific: (e.target.value || null) as NewTeacher["honorific"] })} disabled={locked}>
            <option value="">없음</option><option value="Mr.">Mr.</option><option value="Ms.">Ms.</option>
          </Select>
        </Field>}
        <Field label="교실">
          <Select value={f.room_id ?? ""} onChange={(e) => set({ room_id: e.target.value || null })} disabled={locked}>
            <option value="">없음</option>
            {base?.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <PwField label="비밀번호" loginId={f.id} pw={pw} saved={saved} busy={locked} onChange={(v) => { setPw(v); setErr(null); }} />
        <button type="submit" hidden />
      </form>
    </SidePanel>
  );
}
