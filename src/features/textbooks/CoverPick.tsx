"use client";
import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { changed } from "@core";
import { Button, SaveFailed } from "@ui";
import { saveCover, useCover } from "./covers";

/** 교재 표지 고르기. 같은 제목의 교재는 표지를 함께 쓴다. 고르면 바로 저장된다 */
export function CoverPick({ title }: { title: string }) {
  const q = useCover(title);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ error: string; file: File; title: string }>();
  const save = async (file: File, title: string) => {
    setBusy(true); setFailed(undefined);
    try { await saveCover(title, file); await changed.textbooks(); } catch (e) { setFailed({ error: e instanceof Error ? e.message : String(e), file, title }); }
    setBusy(false);
  };
  return (
    <div className="flex items-center gap-3">
      <div className="h-14 w-10 shrink-0 overflow-hidden rounded border bg-surface-200">{q.data && <img src={q.data} alt="" className="h-full w-full object-cover" />}</div>
      <input ref={input} type="file" accept="image/*" hidden aria-label="표지 파일" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void save(f, title); }} />
      <Button type="button" onClick={() => input.current?.click()} loading={busy} disabled={!title} aria-label="표지 고르기"><ImagePlus /></Button>
      {failed?.title === title && <SaveFailed error={failed.error} label="표지" onRetry={() => void save(failed.file, title)} />}
    </div>
  );
}
