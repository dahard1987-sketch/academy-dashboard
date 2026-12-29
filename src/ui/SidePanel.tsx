"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLayer } from "@core";

/** 패널이나 검색 창이 떠 있음: 뒤 화면의 단축키는 쉰다 */
export const panelOpen = () => !!document.querySelector('[role="dialog"]');

/** 겹쳐 뜬 패널: Esc는 맨 위 하나만 닫는다 */
const opened: symbol[] = [];

/* ───────── SidePanel — Supabase SidePanel (오른쪽 시트) ───────── */
export function SidePanel({ open, onClose, title, description, children, footer, inUrl = false }: { /** 주소로 열리는 패널: 뒤로가기는 주소가 맡는다 */ inUrl?: boolean; open: boolean; onClose: () => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  useLayer(open && !inUrl, onClose);
  const [me] = useState(() => Symbol());
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && opened.at(-1) === me && close.current();
    opened.push(me);
    window.addEventListener("keydown", onKey);
    return () => { opened.splice(opened.indexOf(me), 1); window.removeEventListener("keydown", onKey); };
  }, [open, me]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label={title}
        className="absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col border-l bg-background-alternative shadow-overlay">
        <header className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div>
            <h2 className="text-base text-foreground">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-foreground-lighter">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-foreground-lighter hover:bg-surface-300 hover:text-foreground" aria-label="닫기"><X size={16} /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t px-6 pt-4 pb-[calc(1rem+var(--safe-b))]">{footer}</footer>}
      </aside>
    </div>
  );
}

