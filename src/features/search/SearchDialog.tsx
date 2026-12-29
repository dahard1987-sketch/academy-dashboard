"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { BookOpen, DoorOpen, GraduationCap, Search, Table2, User } from "lucide-react";
import { isHere, leaveLayer, to, useLayer } from "@core";
import { useStudentIndex } from "@entities/student";
import { useBase } from "@entities/class";
import { useBookTitles } from "@features/textbooks";

type Hit = { key: string; label: string; sub?: string; href: string; icon: typeof User };
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/** Ctrl(⌘)+K 검색: 학생(한글, 영어 이름), 지금 학기 반, 선생님, 교실, 교재 제목. 창은 여는 단추가 사라져도 남게 틀에 한 번만 둔다 */
export function SearchHost({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); onOpen(); } };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onOpen]);
  return open ? <Dialog onClose={onClose} /> : null;
}

function Dialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const base = useBase();
  const students = useStudentIndex();
  const books = useBookTitles();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const hits = useMemo<Hit[]>(() => {
    const k = norm(q);
    if (!k) return [];
    const has = (...xs: (string | null | undefined)[]) => xs.some((x) => x && norm(x).includes(k));
    return [
      ...(students.data ?? []).filter((s) => has(s.name_ko, s.name_en)).map((s) => ({ key: `s${s.id}`, label: s.name_ko, sub: s.name_en ?? undefined, href: to.student(s.id), icon: User })),
      ...(base?.classes ?? []).filter((c) => has(c.name)).map((c) => ({ key: `c${c.id}`, label: c.name, href: to.class(c.id), icon: Table2 })),
      ...(base?.staff ?? []).filter((t) => has(t.name)).map((t) => ({ key: `t${t.id}`, label: t.name, sub: t.kind, href: to.teacher(t.id), icon: GraduationCap })),
      ...(base?.rooms ?? []).filter((r) => has(r.name, r.id)).map((r) => ({ key: `r${r.id}`, label: r.name, href: to.room(r.id), icon: DoorOpen })),
      ...(books.data ?? []).filter((b) => has(b)).map((b) => ({ key: `b${b}`, label: b, href: to.books({ term: "all", title: b }), icon: BookOpen })),
    ].slice(0, 30);
  }, [q, students.data, base, books.data]);

  useLayer(true, onClose);
  // 창 안 어디에 있든 Esc는 이 창만 닫는다. 뒤에 깔린 패널은 그대로
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  const go = (h?: Hit) => { if (!h) return; if (isHere(h.href)) return onClose(); leaveLayer(); onClose(); router.push(h.href); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(i + 1, hits.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") go(hits[at]);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/40 px-4 pt-[12vh] touch:pt-4" onMouseDown={onClose}>
      <div role="dialog" aria-label="검색" className="w-full max-w-lg overflow-hidden rounded-lg border bg-surface-100 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b px-3">
          <Search size={16} className="text-foreground-lighter" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={key} aria-label="검색어"
            className="h-11 flex-1 bg-transparent text-sm text-foreground outline-none" />
        </div>
        {hits.length > 0 && (
          <ul className="max-h-[50vh] touch:max-h-[calc(var(--screen,60vh)-6rem)] overflow-y-auto py-1">
            {hits.map((h, i) => (
              <li key={h.key}>
                <button onMouseEnter={() => setAt(i)} onClick={() => go(h)}
                  className={clsx("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm", i === at ? "bg-surface-300 text-foreground" : "text-foreground-light")}>
                  <h.icon size={14} className="shrink-0 text-foreground-lighter" />
                  <span className="truncate">{h.label}{/* link-ok */}</span>
                  {h.sub && <span className="truncate text-xs text-foreground-lighter">{h.sub}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
