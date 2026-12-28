"use client";
import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Chip, LoadError, SidePanel, Skeleton } from "@ui";
import { removeAccount, removeStudent, useRecordCounts } from "./api";

/** 원장: 계정만 지우거나(user가 있을 때) 학생을 기록까지 지운다. 되돌릴 수 없다 */
export function StudentRemove({ user, student, name, onClose, onDone }: {
  user?: string; student: string | null; name: string; onClose: () => void; onDone?: () => void;
}) {
  const [whole, setWhole] = useState(!user);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sending = useRef(false);
  const q = useRecordCounts(student, whole);

  const run = async () => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setErr(null);
    const e = await (whole ? removeStudent(student!) : removeAccount(user!)).catch((x: unknown) => (x instanceof Error ? x.message : String(x)));
    sending.current = false; setBusy(false);
    if (e) setErr(e); else (onDone ?? onClose)();
  };
  return (
    <SidePanel open onClose={onClose} title={`${name} 삭제`}
      footer={<>
        {err && <span role="alert" className="mr-auto self-center text-xs text-destructive-600">{err}</span>}
        <Button onClick={onClose}>닫기</Button>
        <Button variant="danger" onClick={run} disabled={busy || (whole && !q.data)} loading={busy}><Trash2 />{whole ? "학생과 기록 삭제" : "계정 삭제"}</Button>
      </>}>
      <div className="space-y-5">
        {user && student && (
          <div className="flex gap-2">
            <Chip selected={!whole} onClick={() => setWhole(false)}>계정만</Chip>
            <Chip selected={whole} onClick={() => setWhole(true)}>학생과 기록</Chip>
          </div>
        )}
        {whole && (q.isPending ? <Skeleton rows={3} /> : !q.data ? <LoadError onRetry={() => void q.refetch()} /> : (
          <dl className="divide-y rounded-md border text-sm">
            <div className="flex px-3 py-2"><dt className="text-foreground-light">학생</dt><dd className="ml-auto text-foreground">{q.data.name}{/* link-ok */}</dd></div>
            {q.data.counts.map(([label, n]) => (
              <div key={label} className="flex px-3 py-2"><dt className="text-foreground-light">{label}</dt><dd className="tabular ml-auto text-foreground">{n}</dd></div>
            ))}
          </dl>
        ))}
      </div>
    </SidePanel>
  );
}
