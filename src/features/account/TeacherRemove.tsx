"use client";
import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Field, LoadError, Select, SidePanel, Skeleton } from "@ui";
import { termName } from "@core";
import { ClassLink, useBase } from "@entities/class";
import { removeTeacher, useTeacherLoad } from "./api";

/** 원장: 선생님 삭제. 이번 학기와 다음 학기의 담임과 수업을 다른 선생님에게 넘긴다. 이름은 지난 기록에 남는다 */
export function TeacherRemove({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const base = useBase(), staff = base?.staff.filter((t) => t.id !== id) ?? [];
  const load = useTeacherLoad(id);
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sending = useRef(false);

  const run = async () => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setErr(null);
    const e = await removeTeacher(id, next || null).catch((x: unknown) => (x instanceof Error ? x.message : String(x)));
    sending.current = false; setBusy(false);
    if (e) setErr(e); else onClose();
  };
  return (
    <SidePanel open onClose={onClose} title={`${name} 삭제`}
      footer={<>
        {err && <span role="alert" className="mr-auto self-center text-xs text-destructive-600">{err}</span>}
        <Button onClick={onClose}>닫기</Button>
        <Button variant="danger" onClick={run} disabled={!load.data || (load.data.length > 0 && !base) || busy} loading={busy}><Trash2 />삭제</Button>
      </>}>
      {load.isPending ? <Skeleton rows={3} /> : !load.data ? <LoadError onRetry={() => void load.refetch()} /> : (
        <div className="space-y-5">
          {load.data.length > 0 && <>
            <ul className="divide-y rounded-md border text-sm">
              {load.data.map((c) => (
                <li key={c.id} className="flex items-baseline gap-3 px-3 py-2">
                  <ClassLink c={c} className="text-foreground" />
                  <span className="text-xs text-foreground-lighter">{termName(c.term_id)}</span>
                  <span className="tabular ml-auto text-xs text-foreground-light">{[c.homeroom && "담임", c.slots && `수업 ${c.slots}`].filter(Boolean).join(", ")}</span>
                </li>
              ))}
            </ul>
            <Field label="넘겨받을 선생님">
              <Select value={next} onChange={(e) => setNext(e.target.value)} disabled={busy}>
                <option value="">없음</option>
                {staff.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind})</option>)}
              </Select>
            </Field>
          </>}
        </div>
      )}
    </SidePanel>
  );
}
